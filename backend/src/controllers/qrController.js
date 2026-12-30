const { QRCode, PaymentRequest, User, Classes, Attendance } = require('../models');
const sequelize = require('../config/database');
const { Op } = require('sequelize');
const crypto = require('crypto');
const { evaluateClassScheduleForScan } = require('./physicalClassQRController');

// Generate QR code for student
const generateQRCode = async (req, res) => {
    try {
        const { payment_request_id } = req.params;
        const student_id = req.user.id;

        // Check if payment request exists and is approved
        const paymentRequest = await PaymentRequest.findOne({
            where: {
                id: payment_request_id,
                student_id,
                status: 'approved'
            },
            include: [
                {
                    model: User,
                    as: 'student',
                    attributes: ['id', 'name', 'email']
                },
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name']
                }
            ]
        });

        if (!paymentRequest) {
            return res.status(404).json({
                success: false,
                message: 'Payment request not found or not approved'
            });
        }

        // Check if QR code already exists and is still valid
        const existingQRCode = await QRCode.findOne({
            where: {
                payment_request_id,
                is_used: false,
                expires_at: {
                    [Op.gt]: new Date()
                }
            }
        });

        if (existingQRCode) {
            return res.json({
                success: true,
                message: 'QR code already exists',
                data: {
                    qr_data: existingQRCode.qr_data,
                    qr_hash: existingQRCode.qr_hash,
                    expires_at: existingQRCode.expires_at
                }
            });
        }

        // Generate new QR code data
        const qrData = {
            student_id: paymentRequest.student_id,
            student_name: paymentRequest.student.name,
            class_id: paymentRequest.class_id,
            class_name: paymentRequest.class.class_name,
            month: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
            payment_request_id: paymentRequest.id,
            expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days from now
        };

        const qrCode = await QRCode.create({
            student_id: paymentRequest.student_id,
            class_id: paymentRequest.class_id,
            payment_request_id: paymentRequest.id,
            qr_data: JSON.stringify(qrData),
            expires_at: qrData.expires_at
        });

        res.json({
            success: true,
            message: 'QR code generated successfully',
            data: {
                qr_data: qrCode.qr_data,
                qr_hash: qrCode.qr_hash,
                expires_at: qrCode.expires_at
            }
        });

    } catch (error) {
        console.error('Error generating QR code:', error);
        res.status(500).json({
            success: false,
            message: 'Error generating QR code',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get student's active QR codes
const getStudentQRCodes = async (req, res) => {
    try {
        const student_id = req.user.id;

        const qrCodes = await QRCode.findAll({
            where: {
                student_id,
                is_used: false,
                expires_at: {
                    [Op.gt]: new Date()
                }
            },
            include: [
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name']
                },
                {
                    model: PaymentRequest,
                    as: 'paymentRequest',
                    attributes: ['id', 'amount', 'payment_method']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        res.json({
            success: true,
            data: qrCodes
        });

    } catch (error) {
        console.error('Error fetching student QR codes:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching QR codes',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Validate QR code and mark attendance
const validateQRCode = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const { qr_hash, class_id } = req.body;
        const teacher_admin_id = req.user.id;

        if (!qr_hash || !class_id) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'QR hash and class ID are required'
            });
        }

        // Find QR code
        const qrCode = await QRCode.findOne({
            where: {
                qr_hash,
                is_used: false,
                expires_at: {
                    [Op.gt]: new Date()
                }
            },
            include: [
                {
                    model: User,
                    as: 'student',
                    attributes: ['id', 'name', 'email', 'status']
                },
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name', 'teacher_admin_id', 'schedule']
                }
            ]
        });

        if (!qrCode) {
            await transaction.rollback();
            return res.status(404).json({
                success: false,
                message: 'QR code not found, expired, or already used'
            });
        }

        if (qrCode.student && (qrCode.student.status === 'blocked' || qrCode.student.status === 'inactive')) {
            await transaction.rollback();
            return res.status(403).json({
                success: false,
                blocked: true,
                message: `Access denied: ${qrCode.student.name} is blocked from the system and cannot attend any class.`
            });
        }

        // Verify class matches
        if (qrCode.class_id !== class_id) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                wrong_qr: true,
                wrong_qr_reason: 'different_class',
                message: `Wrong QR Code: This QR belongs to "${qrCode.class?.class_name || qrCode.class_id}", not this class.`
            });
        }

        // Verify class is scheduled today and within the 2-hour schedule window
        const scheduleCheck = evaluateClassScheduleForScan(qrCode.class, new Date());
        if (!scheduleCheck.valid) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                wrong_qr: true,
                wrong_qr_reason: scheduleCheck.reason,
                schedule_check: scheduleCheck,
                message: scheduleCheck.message
            });
        }

        // Check if teacher admin has access to this class
        if (qrCode.class.teacher_admin_id !== teacher_admin_id) {
            await transaction.rollback();
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to scan QR codes for this class'
            });
        }

        // Mark QR code as used
        await qrCode.update({
            is_used: true,
            used_at: new Date(),
            used_by: teacher_admin_id
        }, { transaction });

        // Mark attendance
        const attendance_date = new Date().toISOString().split('T')[0];
        
        // Check if attendance already exists for today
        const existingAttendance = await Attendance.findOne({
            where: {
                class_id,
                student_id: qrCode.student_id,
                attendance_date
            }
        });

        if (existingAttendance) {
            // Update existing attendance
            await existingAttendance.update({
                status: 'present',
                check_in_time: new Date(),
                updated_at: new Date()
            }, { transaction });
        } else {
            // Create new attendance record
            await Attendance.create({
                class_id,
                student_id: qrCode.student_id,
                teacher_admin_id,
                attendance_date,
                status: 'present',
                check_in_time: new Date()
            }, { transaction });
        }

        await transaction.commit();

        res.json({
            success: true,
            message: 'QR code validated and attendance marked successfully',
            data: {
                student: {
                    id: qrCode.student.id,
                    name: qrCode.student.name
                },
                class: {
                    id: qrCode.class.class_id,
                    name: qrCode.class.class_name
                },
                qr_hash: qrCode.qr_hash,
                scanned_at: new Date()
            }
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error validating QR code:', error);
        res.status(500).json({
            success: false,
            message: 'Error validating QR code',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get QR code usage history for teacher admin
const getQRCodeHistory = async (req, res) => {
    try {
        const teacher_admin_id = req.user.id;
        const { class_id } = req.query;

        const whereClause = {
            is_used: true,
            used_by: teacher_admin_id
        };

        if (class_id) {
            whereClause.class_id = class_id;
        }

        const qrCodes = await QRCode.findAll({
            where: whereClause,
            include: [
                {
                    model: User,
                    as: 'student',
                    attributes: ['id', 'name', 'email']
                },
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name']
                }
            ],
            order: [['used_at', 'DESC']]
        });

        res.json({
            success: true,
            data: qrCodes
        });

    } catch (error) {
        console.error('Error fetching QR code history:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching QR code history',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

module.exports = {
    generateQRCode,
    getStudentQRCodes,
    validateQRCode,
    getQRCodeHistory
}; 