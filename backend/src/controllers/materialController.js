const { ClassMaterial, ClassLmsSection, Classes, User, StudentDetail, MaterialPurchase, FinancialTransaction } = require('../models');
const { Op } = require('sequelize');
const sequelize = require('../config/database');
const path = require('path');
const fs = require('fs').promises;
const TeacherAdminNotificationService = require('../services/teacherAdminNotificationService');
const { hasAccessToClass, getManagedClassesForTeacherAdmin } = require('../utils/teacherAdminScope');

const getStudentType = async (studentId) => {
    if (!studentId || !StudentDetail) return 'physical';
    const sd = await StudentDetail.findOne({
        where: { user_id: String(studentId) },
        attributes: ['student_type'],
        raw: true,
    });
    return sd?.student_type === 'online' ? 'online' : 'physical';
};

const normalizeClassAccessMode = (val, fallback = 'view') => {
    const v = String(val || '').trim().toLowerCase();
    if (v === 'none' || v === 'view' || v === 'download') return v;
    return fallback;
};

const normalizeMaterialAccessOverride = (val) => {
    const v = String(val || '').trim().toLowerCase();
    if (v === 'none' || v === 'view' || v === 'download' || v === 'class_default') return v;
    return 'class_default';
};

const resolveMaterialAccessMode = ({ material, section, classRecord, purchase, studentType }) => {
    const isOnline = studentType === 'online';
    const granted = String(purchase?.granted_access || '').trim().toLowerCase();
    if (granted === 'none' || granted === 'view' || granted === 'download') return granted;

    const matMode = String(
        isOnline ? material?.online_access_mode : material?.physical_access_mode
    ).trim().toLowerCase();
    if (matMode === 'none' || matMode === 'view' || matMode === 'download') return matMode;

    const secMode = String(
        isOnline ? section?.online_access_mode : section?.physical_access_mode
    ).trim().toLowerCase();
    if (secMode === 'none' || secMode === 'view' || secMode === 'download') return secMode;

    const clsMode = String(
        isOnline ? classRecord?.online_material_access : classRecord?.physical_material_access
    ).trim().toLowerCase();
    if (clsMode === 'none' || clsMode === 'view' || clsMode === 'download') return clsMode;

    return isOnline ? 'download' : 'view';
};

/**
 * Pick the highest-priority purchase covering a material (either a direct material purchase
 * OR a section-bundle purchase covering material.section_id).
 * Priority: approved > pending > rejected.
 */
const pickEffectivePurchase = (directPurchase, sectionPurchase) => {
    const candidates = [directPurchase, sectionPurchase].filter(Boolean);
    if (candidates.length === 0) return null;
    const rank = (p) => {
        const st = String(p.approval_status || 'pending').toLowerCase();
        if (st === 'approved') return 3;
        if (st === 'pending') return 2;
        return 1;
    };
    candidates.sort((a, b) => rank(b) - rank(a));
    return candidates[0];
};

const findEffectiveStudentPurchase = async (studentId, material) => {
    if (!MaterialPurchase || !studentId || !material) return null;
    const isSectionVideo = material.material_type === 'video' && Boolean(material.section_id);
    const orConds = isSectionVideo
        ? [{ section_id: material.section_id, item_scope: 'section' }]
        : [
            { material_id: material.id },
            ...(material.section_id ? [{ section_id: material.section_id, item_scope: 'section' }] : []),
        ];
    const rows = await MaterialPurchase.findAll({
        where: {
            student_id: String(studentId),
            [Op.or]: orConds,
        },
        order: [['purchased_at', 'DESC']],
        raw: true,
    });
    if (!rows.length) return null;
    if (isSectionVideo) {
        return rows.find((r) => String(r.approval_status || '').toLowerCase() === 'approved') || rows[0];
    }
    const direct = rows.find((r) => Number(r.material_id) === Number(material.id)) || null;
    const sec = material.section_id
        ? rows.find((r) => r.item_scope === 'section' && Number(r.section_id) === Number(material.section_id)) || null
        : null;
    return pickEffectivePurchase(direct, sec);
};

// Upload class material
const uploadMaterial = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const {
            class_id,
            title,
            description,
            material_type,
            section_id,
            topic,
            material_date,
            price,
            online_access_mode,
            physical_access_mode,
            is_public = true,
            isMCQ,
            mcqQuestions
        } = req.body;
        
        const teacher_admin_id = req.user.id;

        // Validate required fields
        if (!class_id || !title || !material_type) {
            await transaction.rollback();
            return res.status(400).json({
                message: 'Class ID, title, and material type are required'
            });
        }

        // Check if class exists and user has access
        const classExists = await hasAccessToClass(req.user, class_id);

        if (!classExists) {
            await transaction.rollback();
            return res.status(403).json({
                message: 'You do not have access to this class'
            });
        }

        // Handle file upload & optional cover image
        const uploadedFile = (req.files && req.files.file && req.files.file[0]) || req.file || null;
        const uploadedCover = (req.files && req.files.cover_image && req.files.cover_image[0]) || null;

        let file_path = null;
        let file_name = null;
        let file_size = null;
        let file_type = null;
        let cover_image = req.body.cover_image || null;

        if (uploadedFile) {
            file_path = `/uploads/${uploadedFile.filename}`;
            file_name = uploadedFile.originalname;
            file_size = uploadedFile.size;
            file_type = uploadedFile.mimetype;
        }
        if (uploadedCover) {
            cover_image = `/uploads/${uploadedCover.filename}`;
        }

        // Resolve section_id / topic / material_date
        let resolvedSectionId = section_id ? Number(section_id) : null;
        let resolvedTopic = topic ? String(topic).trim() : null;
        let resolvedDate = material_date ? String(material_date).trim() : null;

        if (resolvedSectionId) {
            const { ClassLmsSection } = require('../models');
            const sec = await ClassLmsSection.findOne({
                where: { id: resolvedSectionId, class_id },
                transaction
            });
            if (sec) {
                if (!resolvedTopic) resolvedTopic = sec.topic;
                if (!resolvedDate && sec.section_date) resolvedDate = sec.section_date;
            } else {
                resolvedSectionId = null;
            }
        }

        const parsedPrice = price !== undefined && price !== '' && !Number.isNaN(Number(price))
            ? Math.max(0, Number(price))
            : 0;

        // Prepare material data
        const materialData = {
            class_id,
            section_id: resolvedSectionId,
            topic: resolvedTopic || null,
            material_date: resolvedDate || null,
            teacher_admin_id,
            title,
            description,
            material_type,
            file_path,
            file_name,
            file_size,
            file_type,
            cover_image,
            price: parsedPrice,
            online_access_mode: normalizeMaterialAccessOverride(online_access_mode),
            physical_access_mode: normalizeMaterialAccessOverride(physical_access_mode),
            is_public: is_public === false || is_public === 'false' ? false : true
        };

        // Add MCQ specific data
        if (material_type === 'mcq' && mcqQuestions) {
            try {
                const parsedQuestions = JSON.parse(mcqQuestions);
                materialData.mcq_questions = parsedQuestions;
                materialData.is_mcq = true;
                materialData.time_limit = 3600; // Default 1 hour
            } catch (error) {
                console.error('Error parsing MCQ questions:', error);
                await transaction.rollback();
                return res.status(400).json({
                    message: 'Invalid MCQ questions format'
                });
            }
        }

        // Create material record
        const material = await ClassMaterial.create(materialData, { transaction });

        // Send notification to Teacher Admin
        if (classExists && classExists.teacher_admin_id && req.user) {
            const uploaderName = req.user.name || req.user.username || 'Unknown';
            await TeacherAdminNotificationService.notifyMaterialUpload(
                class_id,
                material.id,
                classExists.teacher_admin_id,
                uploaderName
            );
        }

        // Log the activity (with safety check for req.user)
        const ActivityService = require('../services/activityService');
        if (req.user) {
            await ActivityService.logMaterialUpload(
                req.user.id,
                req.user.name,
                req.user.role,
                material.id,
                material.title,
                classExists.class_name,
                req.ip,
                req.get('User-Agent')
            );
        } else {
            // Fallback for when user info is not available
            await ActivityService.logMaterialUpload(
                'system',
                'System',
                'system',
                material.id,
                material.title,
                classExists.class_name,
                req.ip,
                req.get('User-Agent')
            );
        }

        await transaction.commit();

        res.status(201).json({
            message: 'Material uploaded successfully',
            material
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error uploading material:', error);
        res.status(500).json({
            message: 'Error uploading material',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get materials for a specific class
const getClassMaterials = async (req, res) => {
    try {
        const { class_id } = req.params;
        const teacher_admin_id = req.user.id;

        // Validate that user has access to this class
        const classExists = await hasAccessToClass(req.user, class_id);

        if (!classExists) {
            return res.status(403).json({
                message: 'You do not have access to this class'
            });
        }

        const materials = await ClassMaterial.findAll({
            where: {
                class_id,
                status: 'active'
            },
            include: [
                {
                    model: User,
                    as: 'teacherAdmin',
                    attributes: ['id', 'name']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        res.json(materials);

    } catch (error) {
        console.error('Error fetching materials:', error);
        res.status(500).json({
            message: 'Error fetching materials',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get all materials for teacher admin or teacher (shared class scope)
const getTeacherAdminMaterials = async (req, res) => {
    try {
        const teacher_admin_id = req.user.id;
        const { material_type, status = 'active' } = req.query;

        const managedClasses = req.user.role === 'teacher'
            ? await Classes.findAll({
                where: { teacher_id: teacher_admin_id },
                attributes: ['class_id']
            })
            : await getManagedClassesForTeacherAdmin(teacher_admin_id, {
                attributes: ['class_id']
            });
        const managedClassIds = managedClasses.map(c => c.class_id);

        const whereClause = {
            status,
            [Op.or]: [
                { teacher_admin_id },
                ...(managedClassIds.length > 0 ? [{ class_id: { [Op.in]: managedClassIds } }] : [])
            ]
        };

        if (material_type) {
            whereClause.material_type = material_type;
        }

        const materials = await ClassMaterial.findAll({
            where: whereClause,
            include: [
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name', 'subject']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        res.json(materials);

    } catch (error) {
        console.error('Error fetching teacher admin materials:', error);
        res.status(500).json({
            message: 'Error fetching materials',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Update material
const updateMaterial = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const { id } = req.params;
        const {
            title,
            description,
            material_type,
            section_id,
            topic,
            material_date,
            is_public,
            status,
            remove_cover_image
        } = req.body;
        
        const teacher_admin_id = req.user.id;

        const material = await ClassMaterial.findOne({
            where: { id },
            include: [
                {
                    model: Classes,
                    as: 'class'
                },
                ...(ClassLmsSection ? [{ model: ClassLmsSection, as: 'section' }] : [])
            ]
        });

        if (!material || !(await hasAccessToClass(req.user, material.class_id))) {
            await transaction.rollback();
            return res.status(404).json({
                message: 'Material not found or you do not have access'
            });
        }

        const updateData = {};
        if (title) updateData.title = title;
        if (description !== undefined) updateData.description = description;
        if (material_type) updateData.material_type = material_type;
        if (section_id !== undefined) {
            const nextSecId = section_id ? Number(section_id) : null;
            updateData.section_id = nextSecId;
            if (nextSecId) {
                const { ClassLmsSection } = require('../models');
                const sec = await ClassLmsSection.findOne({
                    where: { id: nextSecId, class_id: material.class_id },
                    transaction
                });
                if (sec) {
                    if (topic === undefined) updateData.topic = sec.topic;
                    if (material_date === undefined && sec.section_date) updateData.material_date = sec.section_date;
                }
            }
        }
        if (topic !== undefined) updateData.topic = topic ? String(topic).trim() : null;
        if (material_date !== undefined) updateData.material_date = material_date ? String(material_date).trim() : null;
        if (req.body.price !== undefined && req.body.price !== '' && !Number.isNaN(Number(req.body.price))) {
            updateData.price = Math.max(0, Number(req.body.price));
        }
        if (req.body.online_access_mode !== undefined) {
            updateData.online_access_mode = normalizeMaterialAccessOverride(req.body.online_access_mode);
        }
        if (req.body.physical_access_mode !== undefined) {
            updateData.physical_access_mode = normalizeMaterialAccessOverride(req.body.physical_access_mode);
        }
        if (is_public !== undefined) {
            updateData.is_public = is_public === false || is_public === 'false' ? false : Boolean(is_public);
        }
        if (status) updateData.status = status;
        if (req.file) {
            updateData.cover_image = `/uploads/${req.file.filename}`;
        } else if (remove_cover_image === true || remove_cover_image === 'true') {
            updateData.cover_image = null;
        }

        await material.update(updateData, { transaction });

        await transaction.commit();

        res.json({
            message: 'Material updated successfully',
            material
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error updating material:', error);
        res.status(500).json({
            message: 'Error updating material',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Resolve a stored material file_path (supports root uploads/ as well as nested uploads/recordings/... paths)
const resolveMaterialDiskPath = (storedPath) => {
    const fsSync = require('fs');
    const uploadsDir = path.resolve(__dirname, '..', '..', 'uploads');
    if (!storedPath) return '';

    const normalized = String(storedPath).trim();
    // 1. Direct existing path inside uploadsDir (e.g. absolute path)
    if (path.isAbsolute(normalized) && fsSync.existsSync(normalized)) {
        const resolvedAbs = path.resolve(normalized);
        if (resolvedAbs.startsWith(uploadsDir)) return resolvedAbs;
    }

    // 2. Relative URL or path under /uploads/... (decode URI components safely)
    const stripped = normalized
        .replace(/^https?:\/\/[^/]+/i, '')
        .replace(/^\/?uploads[\\/]/i, '');
    try {
        const decoded = decodeURIComponent(stripped);
        const nestedCandidate = path.resolve(uploadsDir, decoded);
        if (nestedCandidate.startsWith(uploadsDir) && fsSync.existsSync(nestedCandidate)) {
            return nestedCandidate;
        }
    } catch {
        // ignore decode error
    }

    // 3. Legacy fallback: flat file inside uploads/
    return path.join(uploadsDir, path.basename(normalized));
};

// Delete material
const deleteMaterial = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const { id } = req.params;
        const teacher_admin_id = req.user.id;

        const material = await ClassMaterial.findOne({
            where: { id },
            include: [
                {
                    model: Classes,
                    as: 'class'
                },
                ...(ClassLmsSection ? [{ model: ClassLmsSection, as: 'section' }] : [])
            ]
        });

        if (!material || !(await hasAccessToClass(req.user, material.class_id))) {
            await transaction.rollback();
            return res.status(404).json({
                message: 'Material not found or you do not have access'
            });
        }

        // Delete file if it exists
        if (material.file_path) {
            try {
                const filePath = resolveMaterialDiskPath(material.file_path);
                if (filePath) await fs.unlink(filePath);
            } catch (fileError) {
                console.error('Error deleting file:', fileError);
                // Continue with deletion even if file doesn't exist
            }
        }

        await material.destroy({ transaction });

        await transaction.commit();

        res.json({
            message: 'Material deleted successfully'
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error deleting material:', error);
        res.status(500).json({
            message: 'Error deleting material',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Download material (increment download count)
const downloadMaterial = async (req, res) => {
    try {
        const { id } = req.params;
        const teacher_admin_id = req.user.id;

        const material = await ClassMaterial.findOne({
            where: { id },
            include: [
                {
                    model: Classes,
                    as: 'class'
                },
                ...(ClassLmsSection ? [{ model: ClassLmsSection, as: 'section' }] : [])
            ]
        });

        if (!material) {
            return res.status(404).json({
                message: 'Material not found'
            });
        }

        const adminHasAccess = await hasAccessToClass(req.user, material.class_id);
        if (!adminHasAccess) {
            if (req.user.role === 'student' && material.is_public) {
                const { StudentEnrollment } = require('../models');
                const enrollment = await StudentEnrollment.findOne({
                    where: {
                        student_id: req.user.id.toString(),
                        class_id: material.class_id,
                        enrollment_status: 'active'
                    }
                });
                if (!enrollment) {
                    return res.status(403).json({
                        message: 'You do not have access to this material'
                    });
                }

                // Both Online & Physical students require an APPROVED purchase (individual material OR section bundle)
                // AND their resolved access mode (purchase/material/section/class setting) must be 'download'
                const studentType = await getStudentType(req.user.id);

                const purchase = await findEffectiveStudentPurchase(req.user.id, material);

                if (!purchase) {
                    return res.status(403).json({
                        success: false,
                        purchaseRequired: true,
                        student_type: studentType,
                        price: Number(material.price || 0),
                        message: 'Please purchase this material or its section first. Access unlocks once Sub-Admin approves your payment.'
                    });
                }

                const approvalState = String(purchase.approval_status || 'pending').toLowerCase();
                if (approvalState === 'pending') {
                    return res.status(403).json({
                        success: false,
                        pendingApproval: true,
                        student_type: studentType,
                        message: 'Your material/section purchase request is awaiting Sub-Admin review of your payment/slip. Access will unlock once approved.'
                    });
                }
                if (approvalState === 'rejected') {
                    return res.status(403).json({
                        success: false,
                        rejected: true,
                        purchaseRequired: true,
                        student_type: studentType,
                        rejection_reason: purchase.rejection_reason || null,
                        message: purchase.rejection_reason
                            ? `Your previous purchase request was rejected (${purchase.rejection_reason}). Please re-submit with a valid bank slip or payment.`
                            : 'Your previous purchase request was rejected. Please re-submit with a valid bank slip or payment.'
                    });
                }

                const effectiveAccessMode = resolveMaterialAccessMode({
                    material,
                    section: material.section || null,
                    classRecord: material.class,
                    purchase,
                    studentType,
                });
                if (effectiveAccessMode === 'none') {
                    return res.status(403).json({
                        success: false,
                        accessDisabled: true,
                        student_type: studentType,
                        effective_access_mode: 'none',
                        message: `Both view and download access to this material are currently disabled for ${studentType} students by your instructor/administrator.`
                    });
                }
                if (effectiveAccessMode !== 'download') {
                    return res.status(403).json({
                        success: false,
                        viewOnly: true,
                        student_type: studentType,
                        effective_access_mode: 'view',
                        message: `This material is configured as View Only for ${studentType} students. Downloading is disabled by your instructor/administrator.`
                    });
                }
            } else {
                return res.status(403).json({
                    message: 'You do not have access to this material'
                });
            }
        }

        if (!material.file_path) {
            return res.status(404).json({
                message: 'No file associated with this material'
            });
        }

        // Increment download count
        await material.increment('download_count');

        // Send file
        const filePath = resolveMaterialDiskPath(material.file_path);
        res.download(filePath, material.file_name || 'material');

    } catch (error) {
        console.error('Error downloading material:', error);
        res.status(500).json({
            message: 'Error downloading material',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Preview material (for reading/viewing in browser)
const previewMaterial = async (req, res) => {
    try {
        const { id } = req.params;
        const student_id = req.user.id;
        
        console.log('Preview request:', {
            material_id: id,
            student_id: student_id,
            student_id_type: typeof student_id,
            user: req.user
        });

        // Find the material
        const material = await ClassMaterial.findOne({
            where: { id },
            include: [
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name', 'subject', 'al_year', 'class_type', 'online_material_access', 'physical_material_access']
                },
                ...(ClassLmsSection
                    ? [{ model: ClassLmsSection, as: 'section', attributes: ['id', 'topic', 'price', 'online_access_mode', 'physical_access_mode'] }]
                    : [])
            ]
        });

        if (!material) {
            return res.status(404).json({
                message: 'Material not found'
            });
        }

        // Allow admins/teachers who manage the class, or students enrolled in the class
        const adminHasAccess = await hasAccessToClass(req.user, material.class_id);
        if (!adminHasAccess) {
            const { StudentEnrollment } = require('../models');
            const enrollment = await StudentEnrollment.findOne({
                where: {
                    student_id: student_id.toString(),
                    class_id: material.class_id,
                    enrollment_status: 'active'
                }
            });

            if (!enrollment) {
                return res.status(403).json({
                    message: 'You do not have access to this material'
                });
            }

            // Require an approved purchase before viewing:
            // - Videos inside a section require an approved Full Section package purchase
            // - Standalone videos & other materials require an approved individual material OR section purchase
            if (req.user.role === 'student') {
                const isSectionVideo = material.material_type === 'video' && Boolean(material.section_id);
                const studentType = await getStudentType(student_id);
                const purchase = await findEffectiveStudentPurchase(student_id, material);

                if (!purchase) {
                    return res.status(403).json({
                        success: false,
                        purchaseRequired: true,
                        sectionPurchaseRequired: isSectionVideo,
                        student_type: studentType,
                        price: Number(isSectionVideo ? material.section?.price : material.price || 0),
                        message: isSectionVideo
                            ? 'You must buy the Full Section package to watch this video. Access unlocks once Sub-Admin approves your request.'
                            : 'Please purchase this material or its section first. View access will unlock once Sub-Admin approves your request.'
                    });
                }

                const approvalState = String(purchase.approval_status || 'pending').toLowerCase();
                if (approvalState === 'pending') {
                    return res.status(403).json({
                        success: false,
                        pendingApproval: true,
                        student_type: studentType,
                        message: isSectionVideo
                            ? 'Your Full Section purchase request is awaiting Sub-Admin approval. Video access will unlock once approved.'
                            : 'Your material/section purchase request is awaiting Sub-Admin approval. Access will unlock once approved.'
                    });
                }
                if (approvalState === 'rejected') {
                    return res.status(403).json({
                        success: false,
                        rejected: true,
                        purchaseRequired: true,
                        sectionPurchaseRequired: isSectionVideo,
                        student_type: studentType,
                        rejection_reason: purchase.rejection_reason || null,
                        message: purchase.rejection_reason
                            ? `Your previous purchase request was rejected (${purchase.rejection_reason}). Please re-submit with a valid slip or payment.`
                            : 'Your previous purchase request was rejected. Please re-submit with a valid slip or payment.'
                    });
                }

                const effectiveAccessMode = resolveMaterialAccessMode({
                    material,
                    section: material.section || null,
                    classRecord: material.class,
                    purchase,
                    studentType,
                });
                if (effectiveAccessMode === 'none') {
                    return res.status(403).json({
                        success: false,
                        accessDisabled: true,
                        student_type: studentType,
                        effective_access_mode: 'none',
                        message: `Both view and download access to this material are currently disabled for ${studentType} students by your instructor/administrator.`
                    });
                }
            }
        }

        // Check if material has a file
        if (!material.file_path) {
            return res.status(404).json({
                message: 'No file associated with this material'
            });
        }

        // Construct file path (supports nested uploads/recordings/... as well as root uploads/)
        const filePath = resolveMaterialDiskPath(material.file_path);

        // Check if file exists
        try {
            await fs.access(filePath);
        } catch (error) {
            console.error('File not found:', filePath);
            return res.status(404).json({
                message: 'File not found on server'
            });
        }

        // Get file stats
        const stats = await fs.stat(filePath);

        // Set headers for preview (no download disposition)
        res.setHeader('Content-Type', material.file_type || 'application/octet-stream');
        res.setHeader('Content-Length', stats.size);
        res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour

        // Stream the file for preview
        const fileStream = require('fs').createReadStream(filePath);
        fileStream.pipe(res);

        // Note: We don't increment download count for previews

    } catch (error) {
        console.error('Error previewing material:', error);
        res.status(500).json({
            message: 'Error previewing material',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get material statistics
const getMaterialStats = async (req, res) => {
    try {
        const teacher_admin_id = req.user.id;

        const stats = await ClassMaterial.findAll({
            where: { teacher_admin_id },
            attributes: [
                'material_type',
                [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
                [sequelize.fn('SUM', sequelize.col('download_count')), 'total_downloads']
            ],
            group: ['material_type']
        });

        const totalMaterials = await ClassMaterial.count({
            where: { teacher_admin_id }
        });

        const totalDownloads = await ClassMaterial.sum('download_count', {
            where: { teacher_admin_id }
        });

        res.json({
            stats,
            summary: {
                totalMaterials,
                totalDownloads: totalDownloads || 0
            }
        });

    } catch (error) {
        console.error('Error fetching material stats:', error);
        res.status(500).json({
            message: 'Error fetching material statistics',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get all materials for students based on their enrollments
const getStudentMaterials = async (req, res) => {
    try {
        const student_id = req.user.id;

        // Get student's enrolled classes using the new enrollment system
        const { StudentEnrollment } = require('../models');
        const enrollments = await StudentEnrollment.findAll({
            where: {
                student_id: student_id,
                enrollment_status: 'active'
            },
            include: [{
                model: Classes,
                as: 'class',
                attributes: ['class_id', 'class_name', 'subject', 'al_year', 'class_type']
            }],
            order: [['enrollment_date', 'DESC']]
        });

        if (enrollments.length === 0) {
            return res.json([]);
        }

        // Get class IDs from enrollments
        const classIds = enrollments.map(enrollment => enrollment.class.class_id);

        // Get materials for enrolled classes
        const materials = await ClassMaterial.findAll({
            where: {
                class_id: { [Op.in]: classIds },
                status: 'active',
                is_public: true
            },
            include: [
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name', 'subject', 'al_year', 'class_type', 'online_material_access', 'physical_material_access']
                },
                {
                    model: User,
                    as: 'teacherAdmin',
                    attributes: ['id', 'name']
                },
                ...(ClassLmsSection
                    ? [{ model: ClassLmsSection, as: 'section', attributes: ['id', 'topic', 'price', 'online_access_mode', 'physical_access_mode'] }]
                    : [])
            ],
            order: [['created_at', 'DESC']]
        });

        // Resolve student mode & existing purchases (both direct material purchases AND section bundle purchases)
        const studentType = await getStudentType(student_id);
        const purchases = MaterialPurchase
            ? await MaterialPurchase.findAll({
                where: { student_id: String(student_id) },
                order: [['purchased_at', 'DESC']],
                raw: true,
            })
            : [];
        const purchaseByMaterialId = new Map();
        const purchaseBySectionId = new Map();
        purchases.forEach((p) => {
            if (p.item_scope === 'section' && p.section_id) {
                const sid = Number(p.section_id);
                if (!purchaseBySectionId.has(sid)) {
                    purchaseBySectionId.set(sid, p);
                }
            } else if (p.material_id) {
                const mid = Number(p.material_id);
                if (!purchaseByMaterialId.has(mid)) {
                    purchaseByMaterialId.set(mid, p);
                }
            }
        });

        // Format materials with class information & purchase/view/download permissions
        const formattedMaterials = materials.map(material => {
            const isVideo = material.material_type === 'video';
            const isSectionVideo = isVideo && Boolean(material.section_id);
            const directPurchase = purchaseByMaterialId.get(Number(material.id)) || null;
            const sectionPurchase = material.section_id ? (purchaseBySectionId.get(Number(material.section_id)) || null) : null;
            const purchase = isSectionVideo
                ? sectionPurchase
                : pickEffectivePurchase(directPurchase, sectionPurchase);
            const approvalStatus = purchase ? String(purchase.approval_status || 'pending').toLowerCase() : null;
            const isApproved = approvalStatus === 'approved';
            const isPendingApproval = approvalStatus === 'pending';
            const isRejected = approvalStatus === 'rejected';
            const effectiveAccessMode = resolveMaterialAccessMode({
                material,
                section: material.section || null,
                classRecord: material.class,
                purchase,
                studentType,
            });
            return {
                id: material.id,
                title: material.title,
                description: material.description,
                material_type: material.material_type,
                section_id: material.section_id || null,
                section_topic: material.section?.topic || null,
                section_price: parseFloat(material.section?.price) || 0,
                topic: material.topic || null,
                material_date: material.material_date || null,
                class_id: material.class.class_id,
                class_name: material.class.class_name,
                subject: material.class.subject,
                al_year: material.class.al_year,
                class_type: material.class.class_type,
                teacher_admin_name: material.teacherAdmin ? material.teacherAdmin.name : 'Unknown',
                file_path: material.file_path,
                file_name: material.file_name,
                file_size: material.file_size,
                file_type: material.file_type,
                cover_image: material.cover_image || null,
                download_count: material.download_count,
                price: parseFloat(material.price) || 0,
                online_access_mode: material.online_access_mode || 'class_default',
                physical_access_mode: material.physical_access_mode || 'class_default',
                class_online_material_access: material.class?.online_material_access || 'download',
                class_physical_material_access: material.class?.physical_material_access || 'view',
                effective_access_mode: effectiveAccessMode,
                student_type: studentType,
                requires_full_section: isSectionVideo,
                is_purchased: isApproved,
                unlocked_via_section: Boolean(isApproved && purchase?.item_scope === 'section'),
                is_pending_approval: isPendingApproval,
                is_rejected: isRejected,
                purchase_approval_status: approvalStatus,
                purchase,
                can_buy: !isApproved && !isPendingApproval,
                can_view: isApproved && effectiveAccessMode !== 'none',
                can_download: !isVideo && isApproved && effectiveAccessMode === 'download',
                is_access_disabled: effectiveAccessMode === 'none',
                created_at: material.created_at,
                updated_at: material.updated_at
            };
        });

        res.json(formattedMaterials);

    } catch (error) {
        console.error('Error fetching student materials:', error);
        res.status(500).json({
            message: 'Error fetching materials',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get MCQ materials for students
const getStudentMCQMaterials = async (req, res) => {
    try {
        const student_id = req.user.id;

        // Get classes where student is enrolled
        const studentClasses = await Classes.findAll({
            include: [
                {
                    model: User,
                    as: 'students',
                    where: { id: student_id },
                    attributes: []
                }
            ],
            attributes: ['class_id']
        });

        const classIds = studentClasses.map(cls => cls.class_id);

        const mcqMaterials = await ClassMaterial.findAll({
            where: {
                class_id: { [Op.in]: classIds },
                material_type: 'mcq',
                status: 'active',
                is_public: true
            },
            include: [
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name', 'subject']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        res.json(mcqMaterials);

    } catch (error) {
        console.error('Error fetching student MCQ materials:', error);
        res.status(500).json({
            message: 'Error fetching MCQ materials',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Submit MCQ quiz answers
const submitMCQQuiz = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const { materialId, answers, timeTaken } = req.body;
        const student_id = req.user.id;

        // Get the MCQ material
        const material = await ClassMaterial.findOne({
            where: { id: materialId, material_type: 'mcq' },
            include: [
                {
                    model: Classes,
                    as: 'class',
                    include: [
                        {
                            model: User,
                            as: 'students',
                            where: { id: student_id }
                        }
                    ]
                }
            ]
        });

        if (!material) {
            await transaction.rollback();
            return res.status(404).json({
                message: 'MCQ material not found or you do not have access'
            });
        }

        // Check if student already submitted this quiz
        const existingSubmission = await MCQSubmission.findOne({
            where: {
                material_id: materialId,
                student_id
            }
        });

        if (existingSubmission) {
            await transaction.rollback();
            return res.status(400).json({
                message: 'You have already submitted this quiz'
            });
        }

        // Calculate results
        const questions = material.mcq_questions || [];
        let correctAnswers = 0;
        let wrongAnswers = 0;

        questions.forEach(question => {
            const studentAnswer = answers[question.id];
            if (studentAnswer === question.correctAnswer) {
                correctAnswers++;
            } else if (studentAnswer) {
                wrongAnswers++;
            }
        });

        const totalQuestions = questions.length;
        const score = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;

        // Save submission
        const submission = await MCQSubmission.create({
            material_id: materialId,
            student_id,
            answers: answers,
            correct_answers: correctAnswers,
            wrong_answers: wrongAnswers,
            score: score,
            time_taken: timeTaken,
            total_questions: totalQuestions
        }, { transaction });

        await transaction.commit();

        res.json({
            message: 'Quiz submitted successfully',
            results: {
                correctAnswers,
                wrongAnswers,
                unanswered: totalQuestions - correctAnswers - wrongAnswers,
                score,
                timeTaken,
                totalQuestions
            },
            submission
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error submitting MCQ quiz:', error);
        res.status(500).json({
            message: 'Error submitting quiz',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get MCQ quiz results for student
const getMCQResults = async (req, res) => {
    try {
        const student_id = req.user.id;
        const { materialId } = req.params;

        const submission = await MCQSubmission.findOne({
            where: {
                material_id: materialId,
                student_id
            },
            include: [
                {
                    model: ClassMaterial,
                    as: 'material',
                    attributes: ['title', 'description']
                }
            ]
        });

        if (!submission) {
            return res.status(404).json({
                message: 'Quiz submission not found'
            });
        }

        res.json(submission);

    } catch (error) {
        console.error('Error fetching MCQ results:', error);
        res.status(500).json({
            message: 'Error fetching results',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get all MCQ results for a student
const getStudentMCQResults = async (req, res) => {
    try {
        const student_id = req.user.id;

        // For now, return mock data since the MCQ submission system might not be fully implemented
        const mockResults = [
            {
                id: 1,
                material_title: 'Mathematics Quiz 1',
                class_name: 'Advanced Level Mathematics',
                score: 85,
                correct_answers: 17,
                wrong_answers: 3,
                total_questions: 20,
                time_taken: 1800,
                submitted_at: '2024-01-15T14:30:00Z'
            },
            {
                id: 2,
                material_title: 'Physics Quiz 1',
                class_name: 'Advanced Level Physics',
                score: 92,
                correct_answers: 23,
                wrong_answers: 2,
                total_questions: 25,
                time_taken: 2100,
                submitted_at: '2024-01-14T16:45:00Z'
            },
            {
                id: 3,
                material_title: 'Chemistry Quiz 1',
                class_name: 'Advanced Level Chemistry',
                score: 78,
                correct_answers: 15,
                wrong_answers: 4,
                total_questions: 19,
                time_taken: 1500,
                submitted_at: '2024-01-13T11:20:00Z'
            }
        ];

        res.json(mockResults);

    } catch (error) {
        console.error('Error fetching student MCQ results:', error);
        res.status(500).json({
            message: 'Error fetching results',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

/**
 * POST /api/materials/:id/purchase
 * Both Online and Physical enrolled students can submit a purchase request for a material.
 * Sub-Admin reviews & approves, after which access (View Only vs View & Download) follows the
 * class/material settings configured for Online vs Physical students.
 */
const purchaseMaterial = async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        if (req.user.role !== 'student') {
            await transaction.rollback();
            return res.status(403).json({
                success: false,
                message: 'Only student accounts can purchase materials.',
            });
        }

        const studentId = String(req.user.id);
        const studentType = await getStudentType(studentId);

        const materialId = Number(req.params.id);
        const material = await ClassMaterial.findOne({
            where: { id: materialId, status: 'active', is_public: true },
            include: [{
                model: Classes,
                as: 'class',
                attributes: ['class_id', 'class_name', 'subject', 'teacher_name', 'online_material_access', 'physical_material_access']
            }],
            transaction,
        });

        if (!material) {
            await transaction.rollback();
            return res.status(404).json({
                success: false,
                message: 'Material not found.',
            });
        }

        const { StudentEnrollment } = require('../models');
        const enrollment = await StudentEnrollment.findOne({
            where: {
                student_id: studentId,
                class_id: material.class_id,
                enrollment_status: 'active',
            },
            transaction,
        });

        if (!enrollment) {
            await transaction.rollback();
            return res.status(403).json({
                success: false,
                message: 'You must be enrolled in this class to buy its materials.',
            });
        }

        const purchaseType = req.body.purchase_type === 'printed_tute' ? 'printed_tute' : 'softcopy';
        const paymentMethod = String(req.body.payment_method || 'online_card').trim();
        const paymentReference =
            String(req.body.payment_reference || '').trim() ||
            `MAT-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const deliveryAddress = req.body.delivery_address ? String(req.body.delivery_address).trim() : null;
        const contactPhone = req.body.contact_phone ? String(req.body.contact_phone).trim() : null;
        const notes = req.body.notes ? String(req.body.notes).trim() : null;
        const bankSlipPath = req.body.bank_slip_path ? String(req.body.bank_slip_path).trim() : null;
        const bankSlipName = req.body.bank_slip_name ? String(req.body.bank_slip_name).trim() : null;

        if (purchaseType === 'printed_tute' && !deliveryAddress) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Delivery address is required when ordering a printed tute.',
            });
        }

        const amount = parseFloat(material.price) || 0;

        // Check existing purchase
        const existing = await MaterialPurchase.findOne({
            where: {
                student_id: studentId,
                material_id: material.id,
            },
            order: [['purchased_at', 'DESC']],
            transaction,
        });

        const existingApproval = existing ? String(existing.approval_status || 'pending').toLowerCase() : null;
        if (existing && existingApproval === 'approved' && existing.purchase_type === purchaseType) {
            await transaction.commit();
            return res.json({
                success: true,
                already_purchased: true,
                message: 'You already have approved access to this material.',
                purchase: existing,
            });
        }

        if (existing && existingApproval === 'pending') {
            await transaction.commit();
            return res.json({
                success: true,
                pending_approval: true,
                message: 'Your purchase request is already submitted and awaiting Sub-Admin review.',
                purchase: existing,
            });
        }

        let purchaseRecord;
        if (existing && existingApproval === 'rejected') {
            purchaseRecord = await existing.update(
                {
                    purchase_type: purchaseType,
                    amount,
                    payment_method: paymentMethod,
                    payment_reference: paymentReference,
                    bank_slip_path: bankSlipPath || existing.bank_slip_path,
                    bank_slip_name: bankSlipName || existing.bank_slip_name,
                    delivery_address: deliveryAddress,
                    contact_phone: contactPhone,
                    status: 'pending_approval',
                    approval_status: 'pending',
                    approved_by: null,
                    approved_by_name: null,
                    approved_at: null,
                    rejection_reason: null,
                    notes,
                    purchased_at: new Date(),
                    updated_at: new Date(),
                },
                { transaction }
            );
        } else if (existing && existingApproval === 'approved' && purchaseType === 'printed_tute') {
            purchaseRecord = await existing.update(
                {
                    purchase_type: 'printed_tute',
                    payment_method: paymentMethod,
                    payment_reference: paymentReference,
                    delivery_address: deliveryAddress,
                    contact_phone: contactPhone,
                    notes: notes || existing.notes,
                    bank_slip_path: bankSlipPath || existing.bank_slip_path,
                    bank_slip_name: bankSlipName || existing.bank_slip_name,
                    status: 'pending_approval',
                    approval_status: 'pending',
                    approved_by: null,
                    approved_by_name: null,
                    approved_at: null,
                    rejection_reason: null,
                    updated_at: new Date(),
                },
                { transaction }
            );
        } else {
            purchaseRecord = await MaterialPurchase.create(
                {
                    student_id: studentId,
                    material_id: material.id,
                    class_id: material.class_id,
                    purchase_type: purchaseType,
                    amount,
                    payment_method: paymentMethod,
                    payment_reference: paymentReference,
                    bank_slip_path: bankSlipPath,
                    bank_slip_name: bankSlipName,
                    delivery_address: deliveryAddress,
                    contact_phone: contactPhone,
                    status: 'pending_approval',
                    approval_status: 'pending',
                    notes,
                    purchased_at: new Date(),
                },
                { transaction }
            );
        }

        await transaction.commit();

        const effectiveAccessMode = resolveMaterialAccessMode({
            material,
            classRecord: material.class,
            purchase: purchaseRecord,
            studentType,
        });

        // Notify Sub-Admins & Super Admins that a new material purchase request awaits review
        try {
            const { Notification } = require('../models');
            if (Notification) {
                const reviewers = await User.findAll({
                    where: { role: { [Op.in]: ['subAdmin', 'sub_admin', 'superAdmin', 'super_admin'] } },
                    attributes: ['id'],
                    raw: true,
                });
                const studentUser = await User.findByPk(studentId, { attributes: ['name', 'email'], raw: true });
                const modeTag = studentType === 'online' ? 'Online Student' : 'Physical Student';
                const accessTag =
                    effectiveAccessMode === 'download'
                        ? 'View & Download'
                        : effectiveAccessMode === 'view'
                            ? 'View Only'
                            : 'View & Download Disabled';
                await Promise.all(
                    reviewers.map((rev) =>
                        Notification.create({
                            user_id: rev.id,
                            sender_id: studentId,
                            sender_email: studentUser?.email || null,
                            title: 'New Material Purchase Request',
                            message: `${studentUser?.name || studentId} (${modeTag}) requested "${material.title}" (${purchaseType === 'printed_tute' ? 'Printed Tute' : 'Digital Material'}, LKR ${amount.toLocaleString()}, Policy: ${accessTag}) via ${paymentMethod.replace(/_/g, ' ')}. Review in Payments → Material Requests.`,
                            type: 'payment',
                            read_status: false,
                        }).catch(() => null)
                    )
                );
            }
        } catch (notifErr) {
            console.warn('Note notifying sub-admins of material purchase request:', notifErr.message);
        }

        return res.status(201).json({
            success: true,
            pending_approval: true,
            student_type: studentType,
            effective_access_mode: effectiveAccessMode,
            message:
                effectiveAccessMode === 'none'
                    ? `Purchase request submitted for "${material.title}"! Sub-Admin will review your slip/payment shortly.`
                    : `Purchase request submitted for "${material.title}"! Sub-Admin will review your slip/payment and grant ${effectiveAccessMode === 'download' ? 'View & Download' : 'View Only'} access shortly.`,
            purchase: purchaseRecord,
        });
    } catch (error) {
        if (!transaction.finished) {
            await transaction.rollback();
        }
        console.error('Error purchasing material:', error);
        return res.status(500).json({
            success: false,
            message: error.message || 'Failed to complete material purchase',
        });
    }
};

/**
 * POST /api/materials/sections/:sectionId/purchase
 * Enrolled students (Online or Physical) submit a purchase request for an entire LMS Section bundle.
 * Sub-Admin reviews & approves before unlocking all materials inside the section.
 */
const purchaseSection = async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        if (req.user.role !== 'student') {
            await transaction.rollback();
            return res.status(403).json({
                success: false,
                message: 'Only student accounts can purchase class sections.',
            });
        }

        const studentId = String(req.user.id);
        const studentType = await getStudentType(studentId);
        const sectionId = Number(req.params.sectionId);
        if (!sectionId) {
            await transaction.rollback();
            return res.status(400).json({ success: false, message: 'Invalid section ID.' });
        }

        const section = await ClassLmsSection.findByPk(sectionId, {
            include: [
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name', 'subject', 'teacher_name', 'online_material_access', 'physical_material_access'],
                },
            ],
            transaction,
        });

        if (!section) {
            await transaction.rollback();
            return res.status(404).json({ success: false, message: 'LMS section not found.' });
        }

        const { StudentEnrollment } = require('../models');
        const enrollment = await StudentEnrollment.findOne({
            where: {
                student_id: studentId,
                class_id: section.class_id,
                enrollment_status: 'active',
            },
            transaction,
        });

        if (!enrollment) {
            await transaction.rollback();
            return res.status(403).json({
                success: false,
                message: 'You must be enrolled in this class to buy its sections.',
            });
        }

        const purchaseType = req.body.purchase_type === 'printed_tute' ? 'printed_tute' : 'softcopy';
        const paymentMethod = String(req.body.payment_method || 'online_card').trim();
        const paymentReference =
            String(req.body.payment_reference || '').trim() ||
            `SEC-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const deliveryAddress = req.body.delivery_address ? String(req.body.delivery_address).trim() : null;
        const contactPhone = req.body.contact_phone ? String(req.body.contact_phone).trim() : null;
        const notes = req.body.notes ? String(req.body.notes).trim() : null;
        const bankSlipPath = req.body.bank_slip_path ? String(req.body.bank_slip_path).trim() : null;
        const bankSlipName = req.body.bank_slip_name ? String(req.body.bank_slip_name).trim() : null;

        if (purchaseType === 'printed_tute' && !deliveryAddress) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Delivery address is required when ordering a printed tute pack.',
            });
        }

        const amount = parseFloat(section.price) || 0;

        const existing = await MaterialPurchase.findOne({
            where: {
                student_id: studentId,
                section_id: section.id,
                item_scope: 'section',
            },
            order: [['purchased_at', 'DESC']],
            transaction,
        });

        const existingApproval = existing ? String(existing.approval_status || 'pending').toLowerCase() : null;
        if (existing && existingApproval === 'approved' && existing.purchase_type === purchaseType) {
            await transaction.commit();
            return res.json({
                success: true,
                already_purchased: true,
                message: 'You already have approved access to this section.',
                purchase: existing,
            });
        }

        if (existing && existingApproval === 'pending') {
            await transaction.commit();
            return res.json({
                success: true,
                pending_approval: true,
                message: 'Your section purchase request is already submitted and awaiting Sub-Admin review.',
                purchase: existing,
            });
        }

        let purchaseRecord;
        if (existing && existingApproval === 'rejected') {
            purchaseRecord = await existing.update(
                {
                    purchase_type: purchaseType,
                    amount,
                    payment_method: paymentMethod,
                    payment_reference: paymentReference,
                    bank_slip_path: bankSlipPath || existing.bank_slip_path,
                    bank_slip_name: bankSlipName || existing.bank_slip_name,
                    delivery_address: deliveryAddress,
                    contact_phone: contactPhone,
                    status: 'pending_approval',
                    approval_status: 'pending',
                    granted_access: null,
                    approved_by: null,
                    approved_by_name: null,
                    approved_at: null,
                    rejection_reason: null,
                    notes,
                    purchased_at: new Date(),
                    updated_at: new Date(),
                },
                { transaction }
            );
        } else {
            purchaseRecord = await MaterialPurchase.create(
                {
                    student_id: studentId,
                    material_id: null,
                    section_id: section.id,
                    item_scope: 'section',
                    class_id: section.class_id,
                    purchase_type: purchaseType,
                    amount,
                    payment_method: paymentMethod,
                    payment_reference: paymentReference,
                    bank_slip_path: bankSlipPath,
                    bank_slip_name: bankSlipName,
                    delivery_address: deliveryAddress,
                    contact_phone: contactPhone,
                    status: 'pending_approval',
                    approval_status: 'pending',
                    notes,
                    purchased_at: new Date(),
                },
                { transaction }
            );
        }

        await transaction.commit();

        const effectiveAccessMode = resolveMaterialAccessMode({
            material: null,
            section,
            classRecord: section.class,
            purchase: purchaseRecord,
            studentType,
        });

        try {
            const { Notification } = require('../models');
            if (Notification) {
                const reviewers = await User.findAll({
                    where: { role: { [Op.in]: ['subAdmin', 'sub_admin', 'superAdmin', 'super_admin'] } },
                    attributes: ['id'],
                    raw: true,
                });
                const studentUser = await User.findByPk(studentId, { attributes: ['name', 'email'], raw: true });
                const modeTag = studentType === 'online' ? 'Online Student' : 'Physical Student';
                const accessTag =
                    effectiveAccessMode === 'download'
                        ? 'View & Download'
                        : effectiveAccessMode === 'view'
                            ? 'View Only'
                            : 'View & Download Disabled';
                await Promise.all(
                    reviewers.map((rev) =>
                        Notification.create({
                            user_id: rev.id,
                            sender_id: studentId,
                            sender_email: studentUser?.email || null,
                            title: 'New Section Bundle Purchase Request',
                            message: `${studentUser?.name || studentId} (${modeTag}) requested full section "${section.topic}" (${purchaseType === 'printed_tute' ? 'Printed Tute Pack' : 'Digital Section Bundle'}, LKR ${amount.toLocaleString()}, Policy: ${accessTag}). Review in Payments → Material Requests.`,
                            type: 'payment',
                            read_status: false,
                        }).catch(() => null)
                    )
                );
            }
        } catch (notifErr) {
            console.warn('Note notifying sub-admins of section purchase request:', notifErr.message);
        }

        return res.status(201).json({
            success: true,
            pending_approval: true,
            item_scope: 'section',
            student_type: studentType,
            effective_access_mode: effectiveAccessMode,
            message: `Section purchase request submitted for "${section.topic}"! Sub-Admin will review your slip/payment and unlock this section shortly.`,
            purchase: purchaseRecord,
        });
    } catch (error) {
        if (!transaction.finished) {
            await transaction.rollback();
        }
        console.error('Error purchasing section:', error);
        return res.status(500).json({
            success: false,
            message: error.message || 'Failed to submit section purchase request',
        });
    }
};

/**
 * GET /api/materials/purchases/my
 * Returns the logged-in student's student_type and material purchases/orders with tracking details.
 */
const getStudentMaterialPurchases = async (req, res) => {
    try {
        const studentId = String(req.user.id);
        const studentType = await getStudentType(studentId);
        const purchases = MaterialPurchase
            ? await MaterialPurchase.findAll({
                where: { student_id: studentId },
                include: [
                    {
                        model: ClassMaterial,
                        as: 'material',
                        attributes: ['id', 'title', 'description', 'topic', 'material_type', 'price', 'file_name', 'file_type', 'online_access_mode', 'physical_access_mode'],
                        required: false,
                    },
                    ...(ClassLmsSection
                        ? [{
                            model: ClassLmsSection,
                            as: 'section',
                            attributes: ['id', 'topic', 'section_date', 'description', 'price', 'online_access_mode', 'physical_access_mode'],
                            required: false,
                        }]
                        : []),
                    {
                        model: Classes,
                        as: 'class',
                        attributes: ['class_id', 'class_name', 'subject', 'teacher_name', 'online_material_access', 'physical_material_access'],
                    },
                ],
                order: [['purchased_at', 'DESC']],
            })
            : [];

        const enrichedPurchases = purchases.map((p) => {
            const plain = typeof p.toJSON === 'function' ? p.toJSON() : p;
            const approvalState = String(plain.approval_status || 'pending').toLowerCase();
            const isApproved = approvalState === 'approved';
            const effectiveAccessMode = resolveMaterialAccessMode({
                material: plain.material,
                section: plain.section || null,
                classRecord: plain.class,
                purchase: plain,
                studentType,
            });
            return {
                ...plain,
                student_type: studentType,
                effective_access_mode: effectiveAccessMode,
                can_view: isApproved && effectiveAccessMode !== 'none',
                can_download: isApproved && effectiveAccessMode === 'download',
                is_access_disabled: effectiveAccessMode === 'none',
            };
        });

        return res.json({
            success: true,
            student_type: studentType,
            purchases: enrichedPurchases,
        });
    } catch (error) {
        console.error('Error loading student material purchases:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to load material purchases',
        });
    }
};

/**
 * GET /api/materials/purchases/manage
 * Returns student material orders for staff (Super Admin, Sub Admin, Teacher's Admin, Teacher)
 * so delivery tracking status, courier & tracking number can be updated.
 */
const getManageMaterialPurchases = async (req, res) => {
    try {
        const role = String(req.user?.role || '');
        const allowedRoles = ['superAdmin', 'super_admin', 'subAdmin', 'sub_admin', 'teachersAdmin', 'teacher_admin', 'teacher'];
        if (!allowedRoles.includes(role)) {
            return res.status(403).json({ success: false, message: 'Access denied.' });
        }

        const whereClause = {};
        if (role === 'teachersAdmin' || role === 'teacher_admin' || role === 'teacher') {
            const managed = await getManagedClassesForTeacherAdmin(req.user);
            const classIds = (managed || []).map((c) => c.class_id).filter(Boolean);
            if (classIds.length === 0) {
                return res.json({ success: true, purchases: [] });
            }
            whereClause.class_id = { [Op.in]: classIds };
        }

        const purchases = MaterialPurchase
            ? await MaterialPurchase.findAll({
                where: whereClause,
                include: [
                    {
                        model: User,
                        as: 'student',
                        attributes: ['id', 'name', 'email', 'phone'],
                    },
                    {
                        model: ClassMaterial,
                        as: 'material',
                        attributes: ['id', 'title', 'material_type', 'price', 'file_name', 'online_access_mode', 'physical_access_mode'],
                        required: false,
                    },
                    ...(ClassLmsSection
                        ? [{
                            model: ClassLmsSection,
                            as: 'section',
                            attributes: ['id', 'topic', 'section_date', 'price', 'online_access_mode', 'physical_access_mode'],
                            required: false,
                        }]
                        : []),
                    {
                        model: Classes,
                        as: 'class',
                        attributes: ['class_id', 'class_name', 'subject', 'online_material_access', 'physical_material_access'],
                    },
                ],
                order: [['purchased_at', 'DESC']],
            })
            : [];

        const studentIds = [...new Set(purchases.map((p) => String(p.student_id)).filter(Boolean))];
        const studentDetails = studentIds.length && StudentDetail
            ? await StudentDetail.findAll({
                where: { user_id: { [Op.in]: studentIds } },
                attributes: ['user_id', 'student_type'],
                raw: true,
            })
            : [];
        const studentTypeById = new Map(
            studentDetails.map((sd) => [String(sd.user_id), sd.student_type === 'online' ? 'online' : 'physical'])
        );

        const enrichedPurchases = purchases.map((p) => {
            const plain = typeof p.toJSON === 'function' ? p.toJSON() : p;
            const stType = studentTypeById.get(String(plain.student_id)) || 'physical';
            const policyAccessMode = resolveMaterialAccessMode({
                material: plain.material,
                section: plain.section || null,
                classRecord: plain.class,
                purchase: null,
                studentType: stType,
            });
            const effectiveAccessMode = resolveMaterialAccessMode({
                material: plain.material,
                section: plain.section || null,
                classRecord: plain.class,
                purchase: plain,
                studentType: stType,
            });
            return {
                ...plain,
                student_type: stType,
                policy_access_mode: policyAccessMode,
                effective_access_mode: effectiveAccessMode,
            };
        });

        return res.json({ success: true, purchases: enrichedPurchases });
    } catch (error) {
        console.error('Error loading managed material purchases:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to load material orders',
        });
    }
};

/**
 * PATCH /api/materials/purchases/:purchaseId/tracking
 * Staff updates delivery tracking status (ordered -> packed -> dispatched -> delivered),
 * courier_name, tracking_number, and tracking_note.
 */
const updateMaterialPurchaseTracking = async (req, res) => {
    try {
        const role = String(req.user?.role || '');
        const allowedRoles = ['superAdmin', 'super_admin', 'subAdmin', 'sub_admin', 'teachersAdmin', 'teacher_admin', 'teacher'];
        if (!allowedRoles.includes(role)) {
            return res.status(403).json({ success: false, message: 'Access denied.' });
        }

        const purchaseId = parseInt(req.params.purchaseId, 10);
        if (!purchaseId) {
            return res.status(400).json({ success: false, message: 'Invalid purchase ID' });
        }

        const purchase = await MaterialPurchase.findByPk(purchaseId);
        if (!purchase) {
            return res.status(404).json({ success: false, message: 'Material order not found' });
        }

        if (role === 'teachersAdmin' || role === 'teacher_admin' || role === 'teacher') {
            const canAccess = await hasAccessToClass(req.user, purchase.class_id);
            if (!canAccess) {
                return res.status(403).json({ success: false, message: 'No permission for this class order' });
            }
        }

        const allowedStatuses = ['ordered', 'packed', 'dispatched', 'delivered', 'completed'];
        const nextStatus = req.body.status ? String(req.body.status).trim().toLowerCase() : purchase.status;
        if (!allowedStatuses.includes(nextStatus)) {
            return res.status(400).json({ success: false, message: 'Invalid tracking status' });
        }

        const now = new Date();
        const updates = {
            status: nextStatus,
            courier_name: req.body.courier_name !== undefined ? String(req.body.courier_name || '').trim() || null : purchase.courier_name,
            tracking_number: req.body.tracking_number !== undefined ? String(req.body.tracking_number || '').trim() || null : purchase.tracking_number,
            tracking_note: req.body.tracking_note !== undefined ? String(req.body.tracking_note || '').trim() || null : purchase.tracking_note,
            updated_at: now,
        };

        if (nextStatus === 'packed' && !purchase.packed_at) updates.packed_at = now;
        if (nextStatus === 'dispatched') {
            if (!purchase.packed_at) updates.packed_at = now;
            if (!purchase.dispatched_at) updates.dispatched_at = now;
        }
        if (nextStatus === 'delivered') {
            if (!purchase.packed_at) updates.packed_at = now;
            if (!purchase.dispatched_at) updates.dispatched_at = now;
            if (!purchase.delivered_at) updates.delivered_at = now;
        }

        await purchase.update(updates);

        return res.json({
            success: true,
            message: 'Delivery tracking updated successfully.',
            purchase,
        });
    } catch (error) {
        console.error('Error updating material tracking:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to update material tracking',
        });
    }
};

/**
 * PATCH /api/materials/purchases/:purchaseId/confirm-delivery
 * Allows the online student who placed a printed tute order to confirm receipt once dispatched.
 */
const confirmMaterialDelivery = async (req, res) => {
    try {
        const studentId = String(req.user.id);
        const purchaseId = parseInt(req.params.purchaseId, 10);
        if (!purchaseId) {
            return res.status(400).json({ success: false, message: 'Invalid purchase ID' });
        }

        const purchase = await MaterialPurchase.findOne({
            where: { id: purchaseId, student_id: studentId },
        });
        if (!purchase) {
            return res.status(404).json({ success: false, message: 'Order not found' });
        }

        const now = new Date();
        await purchase.update({
            status: 'delivered',
            packed_at: purchase.packed_at || now,
            dispatched_at: purchase.dispatched_at || now,
            delivered_at: purchase.delivered_at || now,
            tracking_note: purchase.tracking_note || 'Delivery confirmed by student',
            updated_at: now,
        });

        return res.json({
            success: true,
            message: 'Thank you! Delivery marked as received.',
            purchase,
        });
    } catch (error) {
        console.error('Error confirming delivery:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to confirm delivery',
        });
    }
};

/**
 * POST /api/materials/upload-bank-slip
 * Uploads a student's bank transfer slip PDF or image so it can be attached to an order
 * and shared via WhatsApp link + verified by staff in Material Orders.
 */
const uploadBankSlip = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'Please choose a bank slip PDF or image file.',
            });
        }

        const relativePath = `/uploads/bank-slips/${req.file.filename}`;
        const hostBase = `${req.protocol}://${req.get('host')}`;
        const publicUrl = `${hostBase}${relativePath}`;

        return res.status(201).json({
            success: true,
            bank_slip_path: relativePath,
            bank_slip_name: req.file.originalname || req.file.filename,
            bank_slip_url: publicUrl,
        });
    } catch (error) {
        console.error('Error uploading bank slip:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to upload bank slip file.',
        });
    }
};

/**
 * PATCH /api/materials/purchases/:purchaseId/approve
 * Sub-Admin / Super Admin reviews the payment/bank slip and grants material access.
 */
const approveMaterialPurchase = async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const role = String(req.user?.role || '');
        if (!['subAdmin', 'sub_admin', 'superAdmin', 'super_admin'].includes(role)) {
            await transaction.rollback();
            return res.status(403).json({
                success: false,
                message: 'Only Sub-Admin or Super Admin can approve material access requests.',
            });
        }

        const purchaseId = parseInt(req.params.purchaseId, 10);
        if (!purchaseId) {
            await transaction.rollback();
            return res.status(400).json({ success: false, message: 'Invalid purchase ID' });
        }

        const purchase = await MaterialPurchase.findByPk(purchaseId, {
            include: [
                { model: ClassMaterial, as: 'material', attributes: ['id', 'title', 'class_id', 'online_access_mode', 'physical_access_mode'], required: false },
                ...(ClassLmsSection
                    ? [{ model: ClassLmsSection, as: 'section', attributes: ['id', 'topic', 'class_id', 'online_access_mode', 'physical_access_mode'], required: false }]
                    : []),
                { model: Classes, as: 'class', attributes: ['class_id', 'class_name', 'online_material_access', 'physical_material_access'] },
            ],
            transaction,
        });
        if (!purchase) {
            await transaction.rollback();
            return res.status(404).json({ success: false, message: 'Material purchase request not found' });
        }

        const now = new Date();
        const nextStatus = purchase.purchase_type === 'printed_tute' ? 'ordered' : 'completed';
        const rawGranted = String(req.body?.granted_access || '').trim().toLowerCase();
        const nextGrantedAccess = ['none', 'view', 'download'].includes(rawGranted) ? rawGranted : null;

        await purchase.update(
            {
                approval_status: 'approved',
                status: nextStatus,
                granted_access: nextGrantedAccess,
                approved_by: String(req.user.id),
                approved_by_name: req.user.name || req.user.email || role,
                approved_at: now,
                rejection_reason: null,
                updated_at: now,
            },
            { transaction }
        );

        const amt = parseFloat(purchase.amount) || 0;
        if (amt > 0 && FinancialTransaction) {
            try {
                const { TransactionCategory } = require('../models');
                const txId = purchase.payment_reference || `MAT-${purchase.id}`;
                const existingTx = await FinancialTransaction.findOne({
                    where: { transaction_id: txId },
                    transaction,
                });
                if (!existingTx) {
                    let revCat = TransactionCategory
                        ? await TransactionCategory.findOne({ where: { type: 'revenue' }, order: [['id', 'ASC']], transaction })
                        : null;
                    if (!revCat && TransactionCategory) {
                        revCat = await TransactionCategory.create(
                            { name: 'Material Sales', type: 'revenue', description: 'Student study material sales' },
                            { transaction }
                        );
                    }
                    const isSecBundle = purchase.item_scope === 'section' || Boolean(purchase.section_id && !purchase.material_id);
                    const targetLabel = isSecBundle
                        ? `Section Bundle (${purchase.purchase_type === 'printed_tute' ? 'Printed Tute Pack' : 'Digital'}): ${purchase.section?.topic || `Section #${purchase.section_id}`}`
                        : `Material Purchase (${purchase.purchase_type === 'printed_tute' ? 'Printed Tute' : 'Softcopy'}): ${purchase.material?.title || `Material #${purchase.material_id}`}`;
                    await FinancialTransaction.create(
                        {
                            category_id: revCat?.id || 1,
                            transaction_id: txId,
                            student_id: String(purchase.student_id),
                            class_id: purchase.class_id,
                            amount: amt,
                            transaction_type: 'revenue',
                            payment_method: purchase.payment_method || 'bank_transfer',
                            status: 'completed',
                            date: now,
                            source: 'material_purchase',
                            description: targetLabel,
                        },
                        { transaction }
                    );
                }
            } catch (finErr) {
                console.warn('Note recording approved material FinancialTransaction:', finErr.message);
            }
        }

        await transaction.commit();

        const studentType = await getStudentType(purchase.student_id);
        const isSecBundle = purchase.item_scope === 'section' || Boolean(purchase.section_id && !purchase.material_id);
        const itemName = isSecBundle
            ? (purchase.section?.topic || `Section #${purchase.section_id}`)
            : (purchase.material?.title || 'Class Material');
        const effectiveAccessMode = resolveMaterialAccessMode({
            material: purchase.material,
            section: purchase.section || null,
            classRecord: purchase.class,
            purchase,
            studentType,
        });
        const accessPhrase =
            effectiveAccessMode === 'download'
                ? (isSecBundle ? 'You can now view and download all materials in this section.' : 'You can now view and download this material.')
                : effectiveAccessMode === 'view'
                    ? (isSecBundle ? 'You can now view (View Only) all materials in this section.' : 'You can now view (View Only) this material.')
                    : 'Your order is approved (digital view & download are currently disabled by class settings).';

        try {
            const { Notification } = require('../models');
            if (Notification) {
                await Notification.create({
                    user_id: String(purchase.student_id),
                    sender_id: String(req.user.id),
                    title: isSecBundle ? 'Section Access Approved!' : 'Material Access Approved!',
                    message: `Your purchase request for ${isSecBundle ? 'section' : 'material'} "${itemName}" has been approved by ${req.user.name || 'Sub-Admin'}. ${accessPhrase}`,
                    type: 'payment',
                    read_status: false,
                });
            }
        } catch (notifErr) {
            console.warn('Note notifying student of material approval:', notifErr.message);
        }

        const grantLabel =
            effectiveAccessMode === 'download'
                ? 'View & Download'
                : effectiveAccessMode === 'view'
                    ? 'View Only'
                    : 'Approved (View & Download Disabled)';

        return res.json({
            success: true,
            effective_access_mode: effectiveAccessMode,
            message: `Approved! ${grantLabel} set for "${itemName}".`,
            purchase,
        });
    } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        console.error('Error approving material purchase:', error);
        return res.status(500).json({ success: false, message: 'Failed to approve material request' });
    }
};

/**
 * PATCH /api/materials/purchases/:purchaseId/reject
 * Sub-Admin / Super Admin rejects an invalid slip or unpaid material request.
 */
const rejectMaterialPurchase = async (req, res) => {
    try {
        const role = String(req.user?.role || '');
        if (!['subAdmin', 'sub_admin', 'superAdmin', 'super_admin'].includes(role)) {
            return res.status(403).json({
                success: false,
                message: 'Only Sub-Admin or Super Admin can reject material access requests.',
            });
        }

        const purchaseId = parseInt(req.params.purchaseId, 10);
        if (!purchaseId) {
            return res.status(400).json({ success: false, message: 'Invalid purchase ID' });
        }

        const purchase = await MaterialPurchase.findByPk(purchaseId, {
            include: [
                { model: ClassMaterial, as: 'material', attributes: ['id', 'title'], required: false },
                ...(ClassLmsSection ? [{ model: ClassLmsSection, as: 'section', attributes: ['id', 'topic'], required: false }] : []),
            ],
        });
        if (!purchase) {
            return res.status(404).json({ success: false, message: 'Material purchase request not found' });
        }

        const reason = String(req.body?.reason || '').trim() || 'Payment / bank slip could not be verified';
        const now = new Date();
        const isSecBundle = purchase.item_scope === 'section' || Boolean(purchase.section_id && !purchase.material_id);
        const itemName = isSecBundle
            ? (purchase.section?.topic || `Section #${purchase.section_id}`)
            : (purchase.material?.title || 'Class Material');

        await purchase.update({
            approval_status: 'rejected',
            status: 'rejected',
            approved_by: String(req.user.id),
            approved_by_name: req.user.name || req.user.email || role,
            approved_at: now,
            rejection_reason: reason,
            updated_at: now,
        });

        try {
            const { Notification } = require('../models');
            if (Notification) {
                await Notification.create({
                    user_id: String(purchase.student_id),
                    sender_id: String(req.user.id),
                    title: isSecBundle ? 'Section Purchase Request Rejected' : 'Material Purchase Request Rejected',
                    message: `Your purchase request for ${isSecBundle ? 'section' : 'material'} "${itemName}" was rejected. Reason: ${reason}. You may upload a valid slip and re-submit.`,
                    type: 'payment',
                    read_status: false,
                });
            }
        } catch (notifErr) {
            console.warn('Note notifying student of material rejection:', notifErr.message);
        }

        return res.json({
            success: true,
            message: 'Material purchase request rejected.',
            purchase,
        });
    } catch (error) {
        console.error('Error rejecting material purchase:', error);
        return res.status(500).json({ success: false, message: 'Failed to reject material request' });
    }
};

module.exports = {
    uploadMaterial,
    uploadBankSlip,
    getClassMaterials,
    getTeacherAdminMaterials,
    updateMaterial,
    deleteMaterial,
    downloadMaterial,
    previewMaterial,
    purchaseMaterial,
    purchaseSection,
    approveMaterialPurchase,
    rejectMaterialPurchase,
    getStudentMaterialPurchases,
    getManageMaterialPurchases,
    updateMaterialPurchaseTracking,
    confirmMaterialDelivery,
    getMaterialStats,
    getStudentMaterials,
    getStudentMCQMaterials,
    submitMCQQuiz,
    getMCQResults,
    getStudentMCQResults,
    getStudentType,
    normalizeClassAccessMode,
    normalizeMaterialAccessOverride,
    resolveMaterialAccessMode,
    pickEffectivePurchase,
    findEffectiveStudentPurchase,
}; 