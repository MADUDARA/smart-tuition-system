const { ClassMaterial, Classes, User, MCQTestResult, StudentEnrollment, AdminTeacherRelationship, McqAiTrainingSample } = require('../models');
const { Op } = require('sequelize');
const sequelize = require('../config/database');
const path = require('path');
const fs = require('fs').promises;
const pdf = require('pdf-parse');
const ocrService = require('../services/ocrService');
const {
    mcqAiModelService,
    parseAnswerKey,
    normalizeOptionNumber,
    normalizeAnswerKeyValue,
    isStudentAnswerCorrect,
    formatAnswerKeyMap,
    sanitizeSvg,
    extractSyntaxCorrectionPairs
} = require('../services/mcqAiModelService');
const { hasAccessToClass, getManagedClassesForTeacherAdmin } = require('../utils/teacherAdminScope');
const iconv = require('iconv-lite');
const unidecode = require('unidecode');

// Upload and process Sri Lankan A/L MCQ question paper (Sinhala / English) using Hybrid Trainable Engine
// Note: Do NOT hold an open PostgreSQL transaction during long Vision/OCR extraction (prevents idle-in-transaction connection drops!)
const uploadQuestionPaper = async (req, res) => {
    try {
        const {
            class_id,
            title,
            description,
            subject,
            year,
            language = 'sinhala',
            answer_key = '',
            question_count = 50
        } = req.body;
        
        const teacher_admin_id = req.user.id;

        // Validate required fields
        if (!class_id || !title) {
            return res.status(400).json({
                message: 'Class ID and title are required'
            });
        }

        // Verify class & access across Teacher's Admin, Teacher, Sub Admin, Super Admin
        const classExists = await hasAccessToClass(req.user, class_id);
        if (!classExists) {
            return res.status(403).json({
                message: 'Class not found or you do not have access to this class'
            });
        }

        // Handle file upload
        if (!req.file) {
            return res.status(400).json({
                message: 'PDF or image file is required'
            });
        }

        const resolvedSubject = (subject && String(subject).trim()) || classExists.subject || 'General';
        const resolvedYear = year || classExists.al_year || new Date().getFullYear();

        const file_path = `/uploads/${req.file.filename}`;
        const file_name = req.file.originalname;
        const file_size = req.file.size;
        const file_type = req.file.mimetype;

        // Process PDF/image using our Hybrid Trainable Sri Lankan A/L AI Model (Sinhala & English)
        const extraction = await mcqAiModelService.extractPaper(req.file.path, {
            language,
            subject: resolvedSubject,
            answerKey: answer_key,
            fallbackQuestionCount: Number(question_count) || 50
        });

        const normalizedQuestions = (extraction.questions || []).map((q, index) => ({
            question_number: q.question_number || q.questionNumber || index + 1,
            question_text: q.question_text || q.questionText || q.text || `Question ${index + 1}`,
            option_headers: Array.isArray(q.option_headers) && q.option_headers.length >= 2 ? q.option_headers : null,
            question_image: q.question_image || null,
            stem_image: q.stem_image || null,
            diagram_image: q.diagram_image || null,
            diagram_svg: sanitizeSvg(q.diagram_svg || null),
            digitized_mode: q.digitized_mode || (q.source === 'vision_typed_latex_svg' ? 'typed_latex_svg' : 'hybrid_ocr'),
            has_graph_options: Boolean(q.has_graph_options || (Array.isArray(q.options) && q.options.some((o) => Boolean(o.option_image)))),
            page: q.page || null,
            image_width: q.image_width || null,
            image_height: q.image_height || null,
            options_in_diagram: Boolean(q.options_in_diagram),
            options: Array.isArray(q.options) && q.options.length > 0
                ? q.options.map((opt, oi) => ({
                      option_number: normalizeOptionNumber(opt.option_number || opt.optionNumber || oi + 1),
                      text: String(opt.text || opt.optionText || `Option (${oi + 1})`).trim(),
                      option_svg: sanitizeSvg(opt.option_svg || null),
                      option_image: opt.option_image || null
                  }))
                : mcqAiModelService.buildDefaultOptions(5),
            unit: q.unit || q.unitName || resolvedSubject,
            unitName: q.unit || q.unitName || resolvedSubject,
            correct_answer: q.correct_answer || q.correctAnswer || '',
            correctAnswer: q.correct_answer || q.correctAnswer || '',
            ai_confidence: q.ai_confidence || 0.75,
            question_type: 'MCQ',
            language,
            has_diagram: Boolean(q.has_diagram),
            has_table: false,
            has_math: false,
            difficulty: 'MEDIUM',
            source: q.source || extraction.engineUsed
        }));

        // Create material record
        const materialData = {
            class_id,
            teacher_admin_id,
            title: String(title).trim(),
            description: description ? String(description).trim() : `${language === 'sinhala' ? 'Sinhala' : language === 'english' ? 'English' : 'Bilingual'} A/L MCQ Paper (${resolvedYear})`,
            material_type: 'mcq_paper',
            topic: 'MCQ Question Papers',
            material_date: new Date().toISOString().split('T')[0],
            file_path,
            file_name,
            file_size,
            file_type,
            is_public: true,
            status: 'active',
            extracted_questions: normalizedQuestions,
            question_count: normalizedQuestions.length
        };

        const material = await ClassMaterial.create(materialData);

        res.status(201).json({
            success: true,
            message: extraction.isScannedFallback
                ? `PDF uploaded! Scanned/legacy font PDF detected — generated ${normalizedQuestions.length}-question interactive PDF Answer Sheet. You can review or edit questions anytime.`
                : `Extracted ${normalizedQuestions.length} ${language} MCQ question(s) successfully!`,
            engineUsed: extraction.engineUsed,
            isScannedFallback: extraction.isScannedFallback,
            aiModelMetrics: mcqAiModelService.getModelMetrics(),
            material: {
                id: material.id,
                class_id: material.class_id,
                title: material.title,
                description: material.description,
                subject: resolvedSubject,
                year: resolvedYear,
                language,
                file_path: material.file_path,
                file_name: material.file_name,
                question_count: material.question_count,
                extracted_questions: material.extracted_questions
            }
        });

    } catch (error) {
        console.error('Error uploading question paper:', error);
        res.status(500).json({
            message: 'Error uploading question paper',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Process PDF and extract questions
const processQuestionPaper = async (filePath, language) => {
    try {
        const fileExt = path.extname(filePath).toLowerCase();
        
        if (['.jpg', '.jpeg', '.png', '.bmp', '.tiff'].includes(fileExt)) {
            // Use OCR for image files
            const questions = await ocrService.extractQuestions(filePath);
            return questions.map(q => ({
                question_number: q.questionNumber,
                question_text: q.questionText,
                options: q.options.map(opt => ({
                    option_number: opt.optionNumber,
                    text: opt.optionText
                })),
                unit: q.unitName,
                correct_answer: q.correctAnswer,
                question_type: 'MCQ',
                language: language,
                has_diagram: false,
                has_table: false,
                has_math: false,
                difficulty: 'MEDIUM'
            }));
        } else if (fileExt === '.pdf') {
            // For Sinhala language, try OCR first as PDF text extraction often fails with Sinhala
            if (language === 'sinhala') {
                console.log('Sinhala language detected, trying OCR extraction first...');
                try {
                    // Convert PDF pages to images and use OCR
                    const ocrQuestions = await ocrService.extractQuestionsFromPDF(filePath);
                    if (ocrQuestions && ocrQuestions.length > 0) {
                        console.log('OCR extraction successful, found', ocrQuestions.length, 'questions');
                        return ocrQuestions;
                    }
                } catch (ocrError) {
                    console.log('OCR extraction failed, falling back to PDF text extraction:', ocrError.message);
                }
            }
            
            // Fallback to standard PDF text extraction
            const dataBuffer = await fs.readFile(filePath);
            
            // For Sinhala, try multiple encoding approaches
            let text = '';
            if (language === 'sinhala') {
                try {
                    // Try UTF-8 first
                    const pdfData = await pdf(dataBuffer);
                    text = pdfData.text;
                    
                    // If text seems corrupted or empty, try different encoding
                    if (text.length < 50 || text.includes('�') || text.includes('?')) {
                        console.log('UTF-8 extraction seems problematic, trying alternative approaches...');
                        
                        // Try converting buffer with different encodings
                        const utf8Text = iconv.decode(dataBuffer, 'utf8');
                        const latinText = iconv.decode(dataBuffer, 'latin1');
                        
                        // Use the one with more readable content
                        if (utf8Text.length > text.length) text = utf8Text;
                        if (latinText.length > text.length) text = latinText;
                    }
                } catch (pdfError) {
                    console.log('Standard PDF parsing failed:', pdfError.message);
                    text = '';
                }
            } else {
                const pdfData = await pdf(dataBuffer);
                text = pdfData.text;
            }
            
            console.log('PDF text extraction completed, text length:', text.length);
            
            // For Sinhala, ensure proper Unicode handling
            if (language === 'sinhala') {
                // Normalize Unicode and fix common PDF extraction issues with Sinhala
                text = text.normalize('NFC');
                console.log('Unicode normalized for Sinhala text');
            }

            // Extract questions using the [UnitName, CorrectAnswer] format
            const questions = extractQuestionsFromText(text, language);
            
            return questions;
        } else {
            throw new Error('Unsupported file format. Please upload JPG, PNG, or PDF.');
        }
    } catch (error) {
        console.error('Error processing file:', error);
        throw new Error('Failed to process file');
    }
};

// Extract questions from text using [UnitName, CorrectAnswer] format
const extractQuestionsFromText = (text, language) => {
    console.log('=== STARTING QUESTION EXTRACTION ===');
    console.log('Language:', language);
    console.log('Total text length:', text.length);
    
    // Enhanced Unicode handling for Sinhala
    if (language === 'sinhala') {
        // Normalize Unicode for Sinhala text
        text = text.normalize('NFC');
        
        // Fix common OCR issues with Sinhala punctuation
        text = text.replace(/['']/g, "'"); // Normalize quotes
        text = text.replace(/[""]/g, '"'); // Normalize double quotes
        text = text.replace(/[‌‍]/g, ''); // Remove zero-width characters
        text = text.replace(/[\u200B-\u200D\uFEFF]/g, ''); // Remove zero-width spaces
        
        console.log('Unicode normalization applied for Sinhala text');
    }
    
    console.log('First 500 characters of processed text:');
    console.log(text.substring(0, 500));
    
    const questions = [];
    const lines = text.split('\n');
    console.log('Total lines in PDF:', lines.length);
    
    let currentQuestion = null;
    let currentUnit = null;
    let currentAnswer = null;
    
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        
        // Log every few lines to see what we're processing
        if (i % 10 === 0 || line.includes('[')) {
            console.log(`Line ${i}: "${line}"`);
        }
        
        // Check for [UnitName, CorrectAnswer] format - Enhanced for Sinhala text
        // Handle Sinhala Unicode characters and various bracket types
        let unitAnswerMatch = line.match(/[\[\［]\s*([^,\]\］]+)\s*[,，]\s*([A-E1-5])\s*[\]\］]/);
        
        // If not found, try more permissive patterns for Sinhala text
        if (!unitAnswerMatch) {
            // Try with any answer format (not just A-E, 1-5)
            unitAnswerMatch = line.match(/[\[\［]\s*([^,\]\］]+)\s*[,，]\s*([^\]\］]+)\s*[\]\］]/);
        }
        
        // Additional pattern for cases where brackets might be misrecognized
        if (!unitAnswerMatch) {
            // Sometimes [ ] might be recognized as other characters in Sinhala OCR
            unitAnswerMatch = line.match(/[(\[]\s*([^,)\]]+)\s*[,，]\s*([^\)\]]+)\s*[)\]]/);
        }
        if (unitAnswerMatch) {
            console.log('✓ Found unit/answer pattern:', unitAnswerMatch[0]);
            console.log('  Unit:', unitAnswerMatch[1].trim());
            console.log('  Answer:', unitAnswerMatch[2].trim());
            
            // Save previous question if exists
            if (currentQuestion) {
                console.log('  Saving previous question:', currentQuestion.question_number);
                questions.push({
                    ...currentQuestion,
                    unit: currentUnit,
                    correct_answer: currentAnswer
                });
            }
            
            // Start new question
            currentUnit = unitAnswerMatch[1].trim();
            currentAnswer = unitAnswerMatch[2].trim();
            currentQuestion = {
                question_number: null,
                question_text: '',
                options: [],
                question_type: 'MCQ',
                language: language,
                has_diagram: false,
                has_table: false,
                has_math: false,
                difficulty: 'MEDIUM'
            };
            console.log('  Started new question for unit:', currentUnit);
            continue;
        }
        
        // Check for question number - Enhanced for Sinhala text
        // Handle various number formats and spacing issues in Sinhala documents
        let questionNumberMatch = line.match(/^(\d+)[\.\。\)]\s*(.*)$/);
        if (!questionNumberMatch) {
            // Try with Sinhala numbers or mixed formats
            questionNumberMatch = line.match(/^[\(（]?(\d+)[\)）]?\s*[\.\。]?\s*(.*)$/);
        }
        if (questionNumberMatch && currentQuestion) {
            const questionNum = parseInt(questionNumberMatch[1]);
            currentQuestion.question_number = questionNum;
            // Extract question text after the number
            const questionText = questionNumberMatch[2].trim();
            if (questionText) {
                currentQuestion.question_text = questionText;
            }
            console.log('✓ Found question number:', questionNum, 'Text:', questionText);
            continue;
        }
        
        // Check for options - Enhanced for Sinhala text
        // Handle various bracket types and both alphabetic and numeric formats
        let optionMatch = line.match(/^[\(（]\s*([A-E1-5])\s*[\)）]\s*(.+)/);
        if (!optionMatch) {
            // Try alternative formats - support both A) B) C) and 1) 2) 3) formats
            optionMatch = line.match(/^([A-E1-5])[\)\.\。]\s*(.+)/);
        }
        if (!optionMatch) {
            // Try with spaces and different bracket styles
            optionMatch = line.match(/^[\(（]?\s*([A-E1-5])\s*[\)）]?\s*[\.\।]?\s*(.+)/);
        }
        if (optionMatch && currentQuestion) {
            const option = {
                option_number: optionMatch[1],
                text: optionMatch[2].trim()
            };
            currentQuestion.options.push(option);
            console.log('✓ Found option:', optionMatch[1], '-', optionMatch[2].trim());
            console.log('✓ Option object:', JSON.stringify(option));
            console.log('✓ Current options array length:', currentQuestion.options.length);
            continue;
        }
        
        // Continue question text if no option found and not empty
        if (currentQuestion && line && !line.match(/^\([1-5]\)/) && line.trim()) {
            // Don't add unit identifiers to question text
            if (!line.match(/^\[[^,\]]+,\d+\]/)) {
                // Don't add if it's a new question number
                if (!line.match(/^\d+\./)) {
                    if (currentQuestion.question_text) {
                        currentQuestion.question_text += ' ' + line;
                    } else {
                        currentQuestion.question_text = line;
                    }
                }
            }
        }
        
        // Check for special content types
        if (currentQuestion) {
            if (line.includes('රූපය') || line.includes('diagram') || line.includes('figure')) {
                currentQuestion.has_diagram = true;
            }
            if (line.includes('වගුව') || line.includes('table')) {
                currentQuestion.has_table = true;
            }
            if (line.match(/[+\-*/=√∫∑π]/) || line.match(/\d+[+\-*/]\d+/)) {
                currentQuestion.has_math = true;
            }
        }
    }
    
    // Add the last question
    if (currentQuestion) {
        console.log('  Saving final question:', currentQuestion.question_number);
        questions.push({
            ...currentQuestion,
            unit: currentUnit,
            correct_answer: currentAnswer
        });
    }
    
    console.log('=== EXTRACTION COMPLETE ===');
    console.log('Total questions extracted:', questions.length);
    questions.forEach((q, index) => {
        console.log(`Question ${index + 1}:`, {
            number: q.question_number,
            unit: q.unit,
            correct_answer: q.correct_answer,
            text_preview: q.question_text?.substring(0, 50) + '...',
            options_count: q.options?.length || 0
        });
    });
    
    return questions;
};

// Get all question papers for teacher admin, teacher, or admin (scoped to shared accessible classes)
const getQuestionPapers = async (req, res) => {
    try {
        const userId = req.user.id;
        const { class_id, subject, year } = req.query;

        const whereClause = {
            material_type: 'mcq_paper'
        };

        if (req.user.role === 'teacher') {
            const teacherClasses = await Classes.findAll({
                where: { teacher_id: userId },
                attributes: ['class_id']
            });
            const classIds = teacherClasses.map(c => c.class_id);
            whereClause[Op.or] = [
                { teacher_admin_id: userId },
                ...(classIds.length > 0 ? [{ class_id: { [Op.in]: classIds } }] : [])
            ];
        } else if (req.user.role === 'teachersAdmin' || req.user.role === 'teacher_admin') {
            const managedClasses = await getManagedClassesForTeacherAdmin(userId, {
                attributes: ['class_id']
            });
            const classIds = managedClasses.map(c => c.class_id);
            whereClause[Op.or] = [
                { teacher_admin_id: userId },
                ...(classIds.length > 0 ? [{ class_id: { [Op.in]: classIds } }] : [])
            ];
        } else if (req.user.role !== 'superAdmin' && req.user.role !== 'subAdmin') {
            whereClause.teacher_admin_id = userId;
        }

        if (class_id) whereClause.class_id = class_id;
        if (subject) whereClause.subject = subject;
        if (year) whereClause.year = year;

        const questionPapers = await ClassMaterial.findAll({
            where: whereClause,
            include: [
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name', 'subject', 'teacher_name', 'allow_student_screenshots', 'allow_student_recording']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        res.json(questionPapers);

    } catch (error) {
        console.error('Error fetching question papers:', error);
        res.status(500).json({
            message: 'Error fetching question papers',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get question paper details with extracted questions (shared access for Teacher & Teacher's Admin)
const getQuestionPaperDetails = async (req, res) => {
    try {
        const { id } = req.params;

        const questionPaper = await ClassMaterial.findOne({
            where: {
                id,
                material_type: 'mcq_paper'
            },
            include: [
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name', 'subject', 'teacher_name', 'allow_student_screenshots', 'allow_student_recording']
                }
            ]
        });

        if (!questionPaper) {
            return res.status(404).json({
                message: 'Question paper not found'
            });
        }

        const isOwner = String(questionPaper.teacher_admin_id) === String(req.user.id);
        const allowed = isOwner || Boolean(await hasAccessToClass(req.user, questionPaper.class_id));
        if (!allowed) {
            return res.status(403).json({
                message: 'You do not have access to this question paper'
            });
        }

        res.json(questionPaper);

    } catch (error) {
        console.error('Error fetching question paper details:', error);
        res.status(500).json({
            message: 'Error fetching question paper details',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Create quiz from question paper (shared access for Teacher & Teacher's Admin)
const createQuizFromQuestionPaper = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const {
            question_paper_id,
            title,
            description,
            selected_questions,
            time_limit = 3600,
            passing_marks = 50,
            start_date,
            end_date,
            shuffle_questions = false,
            shuffle_options = false
        } = req.body;

        const teacher_admin_id = req.user.id;

        // Get question paper
        const questionPaper = await ClassMaterial.findOne({
            where: {
                id: question_paper_id,
                material_type: 'mcq_paper'
            }
        });

        if (!questionPaper) {
            await transaction.rollback();
            return res.status(404).json({
                message: 'Question paper not found'
            });
        }

        const isOwner = String(questionPaper.teacher_admin_id) === String(req.user.id);
        const allowed = isOwner || Boolean(await hasAccessToClass(req.user, questionPaper.class_id));
        if (!allowed) {
            await transaction.rollback();
            return res.status(403).json({
                message: 'You do not have permission to create a quiz from this question paper'
            });
        }

        // Filter selected questions
        const questions = questionPaper.extracted_questions.filter(q => 
            selected_questions.includes(q.question_number)
        );

        // Create quiz material
        const quizData = {
            class_id: questionPaper.class_id,
            teacher_admin_id,
            title,
            description,
            material_type: 'quiz',
            is_public: true,
            subject: questionPaper.subject,
            year: questionPaper.year,
            language: questionPaper.language,
            mcq_questions: questions,
            question_count: questions.length,
            time_limit,
            passing_marks,
            start_date,
            end_date,
            shuffle_questions,
            shuffle_options,
            source_paper_id: question_paper_id
        };

        const quiz = await ClassMaterial.create(quizData, { transaction });

        await transaction.commit();

        res.status(201).json({
            message: 'Quiz created successfully',
            quiz: {
                id: quiz.id,
                title: quiz.title,
                question_count: quiz.question_count,
                time_limit: quiz.time_limit,
                passing_marks: quiz.passing_marks
            }
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error creating quiz:', error);
        res.status(500).json({
            message: 'Error creating quiz',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get question papers for students
const getStudentQuestionPapers = async (req, res) => {
    try {
        const student_id = req.user.id;

        // Get classes where student is enrolled using StudentEnrollment
        const studentEnrollments = await StudentEnrollment.findAll({
            where: { 
                student_id: student_id,
                enrollment_status: 'active'
            },
            attributes: ['class_id']
        });

        const classIds = studentEnrollments.map(enrollment => enrollment.class_id);

        const questionPapers = await ClassMaterial.findAll({
            where: {
                class_id: { [Op.in]: classIds },
                material_type: 'mcq_paper',
                status: 'active',
                is_public: true
            },
            include: [
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name', 'subject', 'teacher_name', 'allow_student_screenshots', 'allow_student_recording']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        // Clean question text for students (remove unit identifiers)
        const cleanedPapers = questionPapers.map(paper => {
            if (paper.extracted_questions && Array.isArray(paper.extracted_questions)) {
                const cleanedQuestions = paper.extracted_questions.map(q => ({
                    ...q,
                    question_text: ocrService.cleanQuestionTextForStudent(q.question_text || '')
                }));
                return {
                    ...paper.toJSON(),
                    extracted_questions: cleanedQuestions
                };
            }
            return paper;
        });

        res.json(cleanedPapers);

    } catch (error) {
        console.error('Error fetching student question papers:', error);
        res.status(500).json({
            message: 'Error fetching question papers',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Submit MCQ test results and get unit-based analytics
const submitMCQTestResults = async (req, res) => {
    try {
        const { 
            paper_id, 
            answers, 
            time_taken, 
            start_time, 
            end_time 
        } = req.body;
        
        const student_id = req.user.id;

        // Get the original paper with unit information
        const questionPaper = await ClassMaterial.findOne({
            where: {
                id: paper_id,
                material_type: 'mcq_paper'
            }
        });

        if (!questionPaper) {
            return res.status(404).json({
                message: 'MCQ paper not found'
            });
        }

        // Calculate results by unit with points (safe against empty answer keys & 1-5 / A-E normalization)
        const unitResults = {};
        const questionReviews = [];
        let totalCorrect = 0;
        let totalQuestions = 0;
        let totalPoints = 0;
        let earnedPoints = 0;

        (questionPaper.extracted_questions || []).forEach((question, index) => {
            const qNum = question.questionNumber || question.question_number || index + 1;
            const rawStudentAns = answers?.[index] ?? answers?.[String(index)] ?? answers?.[qNum] ?? answers?.[String(qNum)] ?? '';
            const studentAnswer = normalizeOptionNumber(rawStudentAns);
            const rawCorrect = question.correctAnswer || question.correct_answer || '';
            const correctAnswer = normalizeAnswerKeyValue(rawCorrect);
            const hasKey = Boolean(correctAnswer);
            const isCorrect = hasKey && isStudentAnswerCorrect(studentAnswer, correctAnswer);
            const unitName = question.unitName || question.unit || 'General';
            
            // Get points for this question
            const questionPoints = question.questionPoints || question.unitPoints || 1; // Default 1 point

            if (!unitResults[unitName]) {
                unitResults[unitName] = {
                    total: 0,
                    correct: 0,
                    totalPoints: 0,
                    earnedPoints: 0,
                    questions: []
                };
            }

            const reviewItem = {
                question_number: qNum,
                question_text: question.question_text || question.questionText || `Question ${qNum}`,
                options: question.options || [],
                unit: unitName,
                student_answer: studentAnswer,
                correct_answer: correctAnswer,
                has_answer_key: hasKey,
                is_correct: isCorrect,
                points: questionPoints,
                earned_points: isCorrect ? questionPoints : 0
            };

            unitResults[unitName].total++;
            unitResults[unitName].correct += isCorrect ? 1 : 0;
            unitResults[unitName].totalPoints += questionPoints;
            unitResults[unitName].earnedPoints += isCorrect ? questionPoints : 0;
            unitResults[unitName].questions.push(reviewItem);
            questionReviews.push(reviewItem);

            totalQuestions++;
            totalPoints += questionPoints;
            if (isCorrect) {
                totalCorrect++;
                earnedPoints += questionPoints;
            }
        });

        // Calculate overall score (percentage and points)
        const overallScore = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
        const pointsScore = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;

        // Identify weak areas with different thresholds (using points)
        const weakAreas = Object.entries(unitResults)
            .map(([unit, data]) => {
                const accuracy = Math.round((data.correct / data.total) * 100);
                const pointsAccuracy = data.totalPoints > 0 ? Math.round((data.earnedPoints / data.totalPoints) * 100) : 0;
                let priority = 'Good';
                let status = 'Strong';
                
                if (pointsAccuracy < 50) {
                    priority = 'Critical';
                    status = 'Very Weak';
                } else if (pointsAccuracy < 70) {
                    priority = 'High';
                    status = 'Weak';
                } else if (pointsAccuracy < 85) {
                    priority = 'Medium';
                    status = 'Needs Improvement';
                } else {
                    priority = 'Low';
                    status = 'Strong';
                }
                
                return {
                    unit,
                    accuracy,
                    points_accuracy: pointsAccuracy,
                    total_questions: data.total,
                    correct_answers: data.correct,
                    total_points: data.totalPoints,
                    earned_points: data.earnedPoints,
                    priority,
                    status
                };
            })
            .filter(area => area.points_accuracy < 85); // Show areas below 85% as needing attention

        // Calculate rank for this test (using points for ranking)
        const allResultsForPaper = await MCQTestResult.findAll({
            where: { paper_id },
            order: [['earned_points', 'DESC'], ['overall_score', 'DESC']] // Primary: points, Secondary: percentage
        });

        let rank = 1;
        for (const result of allResultsForPaper) {
            const resultPoints = result.earned_points || 0;
            const resultScore = result.overall_score || 0;
            
            // Compare by points first, then by percentage
            if (resultPoints > earnedPoints || (resultPoints === earnedPoints && resultScore > overallScore)) {
                rank++;
            } else {
                break;
            }
        }

        // Save test result to database with points, full per-question answer analysis, and student_rank
        const testResult = await MCQTestResult.create({
            student_id,
            paper_id,
            overall_score: overallScore,
            points_score: pointsScore,
            total_questions: totalQuestions,
            correct_answers: totalCorrect,
            total_points: totalPoints,
            earned_points: earnedPoints,
            time_taken,
            start_time,
            end_time,
            answers: questionReviews,
            unit_results: unitResults,
            weak_areas: weakAreas,
            recommendations: generateRecommendations(weakAreas),
            student_rank: rank,
            total_students: allResultsForPaper.length + 1
        });

        res.json({
            message: 'Test results submitted successfully',
            result_id: testResult.id,
            overall_score: overallScore,
            points_score: pointsScore,
            total_questions: totalQuestions,
            correct_answers: totalCorrect,
            total_points: totalPoints,
            earned_points: earnedPoints,
            time_taken,
            unit_results: unitResults,
            question_reviews: questionReviews,
            weak_areas: weakAreas,
            recommendations: generateRecommendations(weakAreas),
            rank,
            total_students: allResultsForPaper.length + 1
        });

    } catch (error) {
        console.error('Error submitting test results:', error);
        res.status(500).json({
            message: 'Error submitting test results',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Generate recommendations based on weak areas
const generateRecommendations = (weakAreas) => {
    const recommendations = [];
    
    weakAreas.forEach(area => {
        let recommendation = {
            unit: area.unit,
            priority: area.priority,
            status: area.status,
            accuracy: area.accuracy,
            message: '',
            suggested_actions: []
        };
        
        if (area.accuracy < 50) {
            recommendation.message = `Critical attention needed for ${area.unit} unit - you scored only ${area.accuracy}%`;
            recommendation.suggested_actions = [
                `Review all ${area.unit} class notes and materials`,
                `Practice at least 20 questions from ${area.unit} topic`,
                `Schedule a consultation with your teacher for ${area.unit}`,
                `Create flashcards for key ${area.unit} concepts`,
                `Join study group for ${area.unit} revision`
            ];
        } else if (area.accuracy < 70) {
            recommendation.message = `High priority: Focus on ${area.unit} unit - you scored ${area.accuracy}%`;
            recommendation.suggested_actions = [
                `Review ${area.unit} questions you got wrong`,
                `Practice 10-15 more ${area.unit} questions`,
                `Focus on understanding ${area.unit} core concepts`,
                `Ask teacher for ${area.unit} practice materials`
            ];
        } else if (area.accuracy < 85) {
            recommendation.message = `Medium priority: Improve ${area.unit} unit - you scored ${area.accuracy}%`;
            recommendation.suggested_actions = [
                `Review specific ${area.unit} topics you missed`,
                `Practice 5-10 ${area.unit} questions for reinforcement`,
                `Focus on ${area.unit} application questions`
            ];
        }
        
        recommendations.push(recommendation);
    });

    return recommendations;
};

// Re-run Hybrid AI extraction on an existing MCQ paper (supports Sinhala / English + optional Answer Key)
const extractQuestionsFromPaper = async (req, res) => {
    try {
        const { id } = req.params;
        const { language, answer_key = '', question_count = 50 } = req.body || {};

        const questionPaper = await ClassMaterial.findOne({
            where: {
                id,
                material_type: 'mcq_paper'
            },
            include: [{ model: Classes, as: 'class', attributes: ['class_id', 'subject', 'class_name'] }]
        });

        if (!questionPaper) {
            return res.status(404).json({ message: 'MCQ paper not found' });
        }

        const allowed = await hasAccessToClass(req.user, questionPaper.class_id);
        if (!allowed) {
            return res.status(403).json({ message: 'You do not have access to manage this question paper' });
        }

        const filePath = path.join(__dirname, '../..', questionPaper.file_path || '');
        try {
            await fs.access(filePath);
        } catch {
            return res.status(404).json({ message: 'Question paper file not found on server' });
        }

        const targetLang = language || questionPaper.extracted_questions?.[0]?.language || 'sinhala';
        const subject = questionPaper.class?.subject || '';

        const extraction = await mcqAiModelService.extractPaper(filePath, {
            language: targetLang,
            subject,
            answerKey: answer_key,
            fallbackQuestionCount: Number(question_count) || 50
        });

        const normalizedQuestions = (extraction.questions || []).map((q, index) => ({
            question_number: q.question_number || index + 1,
            question_text: q.question_text || `Question ${index + 1}`,
            option_headers: Array.isArray(q.option_headers) && q.option_headers.length >= 2 ? q.option_headers : null,
            question_image: q.question_image || null,
            stem_image: q.stem_image || null,
            diagram_image: q.diagram_image || null,
            diagram_svg: sanitizeSvg(q.diagram_svg || null),
            digitized_mode: q.digitized_mode || (q.source === 'vision_typed_latex_svg' ? 'typed_latex_svg' : 'hybrid_ocr'),
            has_graph_options: Boolean(q.has_graph_options || (Array.isArray(q.options) && q.options.some((o) => Boolean(o.option_image)))),
            page: q.page || null,
            image_width: q.image_width || null,
            image_height: q.image_height || null,
            options_in_diagram: Boolean(q.options_in_diagram),
            options: Array.isArray(q.options) && q.options.length > 0
                ? q.options.map((opt, oi) => ({
                      option_number: normalizeOptionNumber(opt.option_number || opt.optionNumber || oi + 1),
                      text: String(opt.text || opt.optionText || `Option (${oi + 1})`).trim(),
                      option_svg: sanitizeSvg(opt.option_svg || null),
                      option_image: opt.option_image || null
                  }))
                : mcqAiModelService.buildDefaultOptions(5),
            unit: q.unit || subject || 'General',
            unitName: q.unit || subject || 'General',
            correct_answer: q.correct_answer || '',
            correctAnswer: q.correct_answer || '',
            ai_confidence: q.ai_confidence || 0.75,
            question_type: 'MCQ',
            language: targetLang,
            has_diagram: Boolean(q.has_diagram),
            has_table: false,
            has_math: false,
            difficulty: 'MEDIUM',
            source: q.source || extraction.engineUsed
        }));

        await questionPaper.update({
            extracted_questions: normalizedQuestions,
            question_count: normalizedQuestions.length
        });

        res.json({
            success: true,
            message: extraction.isScannedFallback
                ? `Generated ${normalizedQuestions.length}-question PDF Answer Sheet (scanned PDF detected)`
                : `Extracted ${normalizedQuestions.length} questions successfully`,
            engineUsed: extraction.engineUsed,
            isScannedFallback: extraction.isScannedFallback,
            aiModelMetrics: mcqAiModelService.getModelMetrics(),
            question_count: normalizedQuestions.length,
            questions: normalizedQuestions
        });

    } catch (error) {
        console.error('Error extracting questions:', error);
        res.status(500).json({
            message: 'Error extracting questions',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Teacher's Admin reviews/edits extracted questions & answer keys, and trains the local Sinhala/English AI model
const updateQuestionPaperQuestions = async (req, res) => {
    try {
        const { id } = req.params;
        const { questions, answer_key = '', train_ai = true, language = 'sinhala' } = req.body || {};

        const questionPaper = await ClassMaterial.findOne({
            where: { id, material_type: 'mcq_paper' },
            include: [{ model: Classes, as: 'class', attributes: ['class_id', 'subject', 'class_name'] }]
        });

        if (!questionPaper) {
            return res.status(404).json({ message: 'MCQ paper not found' });
        }

        const allowed = await hasAccessToClass(req.user, questionPaper.class_id);
        if (!allowed) {
            return res.status(403).json({ message: 'You do not have permission to edit this paper' });
        }

        const bulkKeyMap = parseAnswerKey(answer_key);
        const inputList = Array.isArray(questions) ? questions : questionPaper.extracted_questions || [];
        const subject = questionPaper.class?.subject || 'General';

        const previousQuestions = Array.isArray(questionPaper.extracted_questions) ? questionPaper.extracted_questions : [];
        const prevByNum = new Map();
        previousQuestions.forEach((pq, idx) => prevByNum.set(Number(pq.question_number || pq.questionNumber) || idx + 1, pq));

        const normalized = inputList.map((q, idx) => {
            const qNum = Number(q.question_number || q.questionNumber) || idx + 1;
            const rawAns = bulkKeyMap[qNum] || q.correct_answer || q.correctAnswer || '';
            const cleanAns = normalizeAnswerKeyValue(rawAns);
            const cleanUnit = (q.unit || q.unitName || subject || 'General').trim();
            const cleanDiagramSvg = sanitizeSvg(q.diagram_svg || null);
            const cleanOptions = Array.isArray(q.options) && q.options.length > 0
                ? q.options.map((opt, oi) => ({
                      option_number: normalizeOptionNumber(opt.option_number || opt.optionNumber || oi + 1),
                      text: String(opt.text || opt.optionText || `Option (${oi + 1})`).normalize('NFC').trim(),
                      option_svg: sanitizeSvg(opt.option_svg || null),
                      option_image: opt.option_image || null
                  }))
                : mcqAiModelService.buildDefaultOptions(5);

            return {
                question_number: qNum,
                question_text: String(q.question_text || q.questionText || `Question ${qNum}`).normalize('NFC').trim(),
                option_headers: Array.isArray(q.option_headers) && q.option_headers.length >= 2 ? q.option_headers : null,
                question_image: q.question_image || null,
                stem_image: q.stem_image || null,
                diagram_image: q.diagram_image || null,
                diagram_svg: cleanDiagramSvg,
                digitized_mode: q.digitized_mode || 'typed_latex_svg',
                has_graph_options: Boolean(q.has_graph_options || cleanOptions.some((o) => Boolean(o.option_image))),
                page: q.page || null,
                image_width: q.image_width || null,
                image_height: q.image_height || null,
                options_in_diagram: Boolean(q.options_in_diagram),
                options: cleanOptions,
                unit: cleanUnit,
                unitName: cleanUnit,
                correct_answer: cleanAns || '',
                correctAnswer: cleanAns || '',
                ai_confidence: 1.0,
                question_type: 'MCQ',
                language: q.language || language || 'sinhala',
                has_diagram: Boolean(q.has_diagram || cleanDiagramSvg),
                difficulty: q.difficulty || 'MEDIUM',
                source: 'verified_by_teacher'
            };
        });

        await questionPaper.update({
            extracted_questions: normalized,
            question_count: normalized.length
        });

        // Feed verified Sinhala/English questions + LaTeX syntax diffs + SVG diagrams into trainable dataset!
        let trainedCount = 0;
        let learnedSyntaxCount = 0;
        let aiModelMetrics = mcqAiModelService.getModelMetrics();
        if (train_ai !== false && McqAiTrainingSample) {
            try {
                await McqAiTrainingSample.destroy({ where: { source_paper_id: questionPaper.id } });
                const trainableRows = normalized
                    .filter((q) => q.question_text && q.question_text.length >= 10 && !/Refer to the attached MCQ PDF|PDF ප්‍රශ්න පත්‍රය බලා/i.test(q.question_text))
                    .map((q) => {
                        const prevQ = prevByNum.get(q.question_number);
                        const syntaxPairs = extractSyntaxCorrectionPairs(prevQ, q);
                        learnedSyntaxCount += syntaxPairs.length;
                        return {
                            subject,
                            language: q.language || language || 'sinhala',
                            question_text: q.question_text,
                            raw_ocr_text: prevQ?.question_text || null,
                            diagram_svg: q.diagram_svg || null,
                            question_image_path: q.question_image || null,
                            syntax_corrections: syntaxPairs,
                            options: q.options,
                            unit: q.unit,
                            correct_answer: q.correct_answer || null,
                            source_paper_id: questionPaper.id,
                            verified_by: req.user.id
                        };
                    });

                if (trainableRows.length > 0) {
                    await McqAiTrainingSample.bulkCreate(trainableRows);
                    trainedCount = trainableRows.length;
                }
                aiModelMetrics = await mcqAiModelService.reloadAndTrainFromDb();
            } catch (trainErr) {
                console.warn('Non-blocking error saving training samples:', trainErr.message);
            }
        }

        return res.json({
            success: true,
            message: trainedCount > 0
                ? `Saved ${normalized.length} questions and updated recognition model with ${trainedCount} verified sample(s)${learnedSyntaxCount > 0 ? ` & ${learnedSyntaxCount} syntax rule(s)` : ''}!`
                : `Saved ${normalized.length} questions successfully!`,
            question_count: normalized.length,
            extracted_questions: normalized,
            trainedCount,
            learnedSyntaxCount,
            aiModelMetrics
        });
    } catch (error) {
        console.error('Error updating MCQ questions:', error);
        return res.status(500).json({ message: 'Error saving MCQ questions' });
    }
};

// Get live AI model training status & metrics
const getAiModelStatus = async (req, res) => {
    try {
        const metrics = await mcqAiModelService.reloadAndTrainFromDb();
        return res.json({ success: true, metrics });
    } catch (error) {
        console.error('Error fetching AI model status:', error);
        return res.status(500).json({ success: false, message: 'Error fetching AI model status' });
    }
};

// Manually trigger retraining or add custom Sinhala/English training examples
const trainAiModel = async (req, res) => {
    try {
        const { samples = [] } = req.body || {};
        let addedCount = 0;

        if (Array.isArray(samples) && samples.length > 0 && McqAiTrainingSample) {
            const rows = samples
                .filter((s) => s?.question_text && s?.unit)
                .map((s) => ({
                    subject: String(s.subject || 'General').trim(),
                    language: String(s.language || 'sinhala').trim(),
                    question_text: String(s.question_text).normalize('NFC').trim(),
                    options: Array.isArray(s.options) ? s.options : [],
                    unit: String(s.unit).trim(),
                    correct_answer: s.correct_answer ? normalizeOptionNumber(s.correct_answer) : null,
                    verified_by: req.user.id
                }));
            if (rows.length > 0) {
                await McqAiTrainingSample.bulkCreate(rows);
                addedCount = rows.length;
            }
        }

        const metrics = await mcqAiModelService.reloadAndTrainFromDb();
        return res.json({
            success: true,
            message: addedCount > 0
                ? `Recognition model updated with ${addedCount} new sample(s)!`
                : 'Recognition model updated on all verified Sinhala & English samples!',
            addedCount,
            metrics
        });
    } catch (error) {
        console.error('Error training AI model:', error);
        return res.status(500).json({ success: false, message: 'Error training AI model' });
    }
};

// Get student's MCQ test results (with joined class info & per-question answer analysis)
const getStudentTestResults = async (req, res) => {
    try {
        const student_id = String(req.user.id);

        const query = `
            SELECT 
                mcq.id,
                mcq.student_id,
                mcq.paper_id,
                mcq.overall_score,
                mcq.points_score,
                mcq.total_points,
                mcq.earned_points,
                mcq.total_questions,
                mcq.correct_answers,
                mcq.time_taken,
                mcq.start_time,
                mcq.end_time,
                mcq.answers,
                mcq.unit_results,
                mcq.weak_areas,
                mcq.recommendations,
                COALESCE(mcq.student_rank, 1) as student_rank,
                COALESCE(mcq.total_students, 1) as total_students,
                mcq.created_at,
                mcq.updated_at,
                cm.id as "paper.id",
                cm.title as "paper.title",
                cm.class_id as "paper.class_id",
                c.class_name as "paper.class_name",
                c.subject as "paper.subject",
                c.al_year as "paper.year"
            FROM mcq_test_results mcq
            LEFT JOIN class_materials cm ON mcq.paper_id = cm.id
            LEFT JOIN classes c ON cm.class_id = c.class_id
            WHERE mcq.student_id = :student_id
            ORDER BY mcq.created_at DESC
        `;

        const results = await sequelize.query(query, {
            replacements: { student_id },
            type: sequelize.QueryTypes.SELECT
        });

        // Transform the results to match the expected format
        const transformedResults = results.map(result => ({
            id: result.id,
            student_id: result.student_id,
            paper_id: result.paper_id,
            overall_score: result.overall_score,
            points_score: result.points_score,
            total_points: result.total_points,
            earned_points: result.earned_points,
            total_questions: result.total_questions,
            correct_answers: result.correct_answers,
            time_taken: result.time_taken,
            start_time: result.start_time,
            end_time: result.end_time,
            answers: Array.isArray(result.answers) ? result.answers : [],
            unit_results: result.unit_results,
            weak_areas: result.weak_areas,
            recommendations: result.recommendations,
            student_rank: result.student_rank || 1,
            total_students: result.total_students || 1,
            created_at: result.created_at,
            updated_at: result.updated_at,
            paper: {
                id: result['paper.id'],
                title: result['paper.title'],
                class_id: result['paper.class_id'],
                subject: result['paper.subject'],
                year: result['paper.year'],
                class: {
                    class_name: result['paper.class_name'] || result['paper.subject'] || 'Class',
                    subject: result['paper.subject'] || '',
                    al_year: result['paper.year'] || ''
                }
            }
        }));

        res.json(transformedResults);

    } catch (error) {
        console.error('Error fetching student test results:', error);
        res.json([]);
    }
};

// Get specific test result by ID
const getTestResultById = async (req, res) => {
    try {
        const { id } = req.params;
        const student_id = req.user.id;

        const result = await MCQTestResult.findOne({
            where: { 
                id,
                student_id 
            },
            include: [
                {
                    model: ClassMaterial,
                    as: 'paper',
                    attributes: ['id', 'title', 'subject', 'year', 'extracted_questions']
                }
            ]
        });

        if (!result) {
            return res.status(404).json({
                message: 'Test result not found'
            });
        }

        res.json(result);

    } catch (error) {
        console.error('Error fetching test result:', error);
        res.status(500).json({
            message: 'Error fetching test result',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Delete question paper (shared access for Teacher & Teacher's Admin)
const deleteQuestionPaper = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const { id } = req.params;

        // Find the question paper and verify class access
        const questionPaper = await ClassMaterial.findOne({
            where: {
                id: id,
                material_type: 'mcq_paper'
            }
        });

        if (!questionPaper) {
            await transaction.rollback();
            return res.status(404).json({
                message: 'Question paper not found'
            });
        }

        const isOwner = String(questionPaper.teacher_admin_id) === String(req.user.id);
        const allowed = isOwner || Boolean(await hasAccessToClass(req.user, questionPaper.class_id));
        if (!allowed) {
            await transaction.rollback();
            return res.status(403).json({
                message: 'You do not have permission to delete this question paper'
            });
        }

        // Delete associated test results first
        await MCQTestResult.destroy({
            where: {
                paper_id: id
            },
            transaction
        });

        // Delete the file from filesystem if it exists
        if (questionPaper.file_path) {
            try {
                const filePath = path.join(__dirname, '../..', questionPaper.file_path);
                await fs.unlink(filePath);
            } catch (fileError) {
                console.warn('Warning: Could not delete file:', fileError.message);
                // Continue with database deletion even if file deletion fails
            }
        }

        // Delete the question paper record
        await questionPaper.destroy({ transaction });

        await transaction.commit();

        res.json({
            message: 'Question paper deleted successfully'
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error deleting question paper:', error);
        res.status(500).json({
            message: 'Error deleting question paper',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Configure & verify Vision API key for 99% typed LaTeX + SVG reconstruction
const configureVisionKey = async (req, res) => {
    try {
        const { api_key } = req.body || {};
        if (!api_key || !String(api_key).trim()) {
            return res.status(400).json({ success: false, message: 'Please enter a valid API key' });
        }
        const metrics = await mcqAiModelService.configureVisionApiKey(api_key);
        return res.json({
            success: true,
            message: 'High-Accuracy Vision Engine verified and activated! Click Re-Scan Paper to digitize with LaTeX & vector diagrams.',
            metrics
        });
    } catch (error) {
        console.error('Error configuring Vision API key:', error);
        return res.status(400).json({
            success: false,
            message: error.message || 'Could not verify API key'
        });
    }
};

// Export verified Sri Lankan A/L training samples as a Multimodal LoRA Fine-Tuning JSONL file
const exportTrainingDataset = async (req, res) => {
    try {
        const { count, jsonl } = await mcqAiModelService.exportFineTuningDataset();
        res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="srilanka-al-mcq-training-dataset-${count}.jsonl"`);
        return res.send(jsonl);
    } catch (error) {
        console.error('Error exporting training dataset:', error);
        return res.status(500).json({ success: false, message: 'Error exporting training dataset' });
    }
};

// 1-click Vision Vector Redraw for a single question's diagram
const redrawQuestionDiagram = async (req, res) => {
    try {
        const { id } = req.params;
        const { question_number, image_path, question_text = '' } = req.body || {};

        const questionPaper = await ClassMaterial.findOne({
            where: { id, material_type: 'mcq_paper' },
            include: [{ model: Classes, as: 'class', attributes: ['class_id', 'subject'] }]
        });
        if (!questionPaper) return res.status(404).json({ success: false, message: 'Question paper not found' });

        const allowed = await hasAccessToClass(req.user, questionPaper.class_id);
        if (!allowed) return res.status(403).json({ success: false, message: 'No permission to edit this paper' });

        const qList = Array.isArray(questionPaper.extracted_questions) ? questionPaper.extracted_questions : [];
        const matchedQ = qList.find((q) => Number(q.question_number) === Number(question_number));
        const candidateRelPath = image_path || matchedQ?.diagram_image || matchedQ?.question_image;
        if (!candidateRelPath) {
            return res.status(400).json({ success: false, message: 'No reference diagram image found for this question' });
        }

        const diskPath = path.join(__dirname, '../..', candidateRelPath.replace(/^\/+/, ''));
        await fs.access(diskPath);

        const svg = await mcqAiModelService.redrawDiagramAsSvg(diskPath, {
            questionText: question_text || matchedQ?.question_text || '',
            subject: questionPaper.class?.subject || 'Physics'
        });

        return res.json({
            success: true,
            diagram_svg: svg,
            message: 'Clean vector diagram generated!'
        });
    } catch (error) {
        console.error('Error redrawing diagram:', error);
        return res.status(500).json({
            success: false,
            message: error.message || 'Could not redraw diagram'
        });
    }
};

// Save a custom drawn diagram PNG from the built-in Diagram Drawing Pad
const uploadDrawnDiagram = async (req, res) => {
    try {
        const { id } = req.params;
        const { question_number = 1, data_url } = req.body || {};

        const questionPaper = await ClassMaterial.findOne({ where: { id, material_type: 'mcq_paper' } });
        if (!questionPaper) return res.status(404).json({ success: false, message: 'Question paper not found' });

        const allowed = await hasAccessToClass(req.user, questionPaper.class_id);
        if (!allowed) return res.status(403).json({ success: false, message: 'No permission to edit this paper' });

        const match = String(data_url || '').match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
        if (!match) {
            return res.status(400).json({ success: false, message: 'Invalid diagram image data' });
        }

        const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
        const imgBuffer = Buffer.from(match[2], 'base64');
        const drawnDir = path.join(__dirname, '../../uploads/mcq-crops/drawn');
        await fs.mkdir(drawnDir, { recursive: true });

        const filename = `paper-${id}-q${String(question_number).padStart(2, '0')}-${Date.now()}.${ext}`;
        await fs.writeFile(path.join(drawnDir, filename), imgBuffer);

        return res.json({
            success: true,
            diagram_image: `/uploads/mcq-crops/drawn/${filename}`,
            message: 'Drawn diagram saved!'
        });
    } catch (error) {
        console.error('Error saving drawn diagram:', error);
        return res.status(500).json({ success: false, message: 'Could not save drawn diagram' });
    }
};

// Analyze an uploaded official A/L Answer Sheet PDF or Image and extract every question's answer
const parseAnswerSheetFile = async (req, res) => {
    const filePath = req.file?.path;
    try {
        if (!filePath) {
            return res.status(400).json({
                success: false,
                message: 'Please upload an Answer Sheet PDF or Image file.',
            });
        }

        const expectedCount = Math.max(5, Math.min(200, parseInt(req.body?.question_count, 10) || 50));
        const extracted = await mcqAiModelService.extractAnswerKeyFromFile(filePath, { expectedCount });

        if (!extracted || extracted.count === 0) {
            return res.status(422).json({
                success: false,
                message: 'Could not detect answers from the uploaded file. Please try a clearer image/PDF or enter answers in the Digital Answer Sheet.',
            });
        }

        return res.json({
            success: true,
            answer_map: extracted.answerMap,
            answer_key_string: extracted.answerKeyString || formatAnswerKeyMap(extracted.answerMap),
            count: extracted.count,
            engine_used: extracted.engineUsed,
            message: `Extracted ${extracted.count} answers from answer sheet!`,
        });
    } catch (error) {
        console.error('Error analyzing answer sheet file:', error);
        return res.status(500).json({
            success: false,
            message: error.message || 'Failed to analyze answer sheet file.',
        });
    } finally {
        if (filePath) {
            fs.unlink(filePath).catch(() => {});
        }
    }
};

// Get live MCQ Leaderboard (Overall, by Class, or by Specific Paper)
const getLeaderboard = async (req, res) => {
    try {
        const currentUserId = String(req.user?.id || '');
        const filterClassId = req.query.class_id && req.query.class_id !== 'all' ? String(req.query.class_id) : null;
        const filterPaperId = req.query.paper_id && req.query.paper_id !== 'all' ? parseInt(req.query.paper_id, 10) : null;

        const rows = await sequelize.query(
            `
            SELECT
                mcq.id,
                mcq.student_id,
                u.name AS student_name,
                mcq.paper_id,
                cm.title AS paper_title,
                cm.class_id,
                c.class_name,
                c.subject,
                c.al_year,
                mcq.overall_score,
                COALESCE(mcq.earned_points, mcq.correct_answers, 0) AS earned_points,
                COALESCE(mcq.total_points, mcq.total_questions, 0) AS total_points,
                mcq.correct_answers,
                mcq.total_questions,
                COALESCE(mcq.time_taken, 0) AS time_taken,
                mcq.created_at
            FROM mcq_test_results mcq
            LEFT JOIN users u ON u.id = mcq.student_id
            LEFT JOIN class_materials cm ON cm.id = mcq.paper_id
            LEFT JOIN classes c ON c.class_id = cm.class_id
            ORDER BY mcq.created_at DESC
            `,
            { type: sequelize.QueryTypes.SELECT }
        );

        // Build filter dropdown options across all recorded results
        const classMap = new Map();
        const paperMap = new Map();
        for (const r of rows) {
            if (r.class_id && !classMap.has(String(r.class_id))) {
                classMap.set(String(r.class_id), {
                    class_id: String(r.class_id),
                    class_name: r.class_name || r.subject || String(r.class_id),
                    subject: r.subject || '',
                });
            }
            if (r.paper_id && (!filterClassId || String(r.class_id) === filterClassId)) {
                if (!paperMap.has(Number(r.paper_id))) {
                    paperMap.set(Number(r.paper_id), {
                        paper_id: Number(r.paper_id),
                        title: r.paper_title || `Paper #${r.paper_id}`,
                        class_id: r.class_id ? String(r.class_id) : null,
                        class_name: r.class_name || r.subject || '',
                    });
                }
            }
        }

        // Apply active filters
        const filteredRows = rows.filter((r) => {
            if (filterClassId && String(r.class_id || '') !== filterClassId) return false;
            if (filterPaperId && Number(r.paper_id) !== filterPaperId) return false;
            return true;
        });

        // Keep each student's BEST attempt per paper (highest score -> highest points -> fastest time)
        const bestByStudentPaper = new Map();
        for (const r of filteredRows) {
            const key = `${r.student_id}::${r.paper_id}`;
            const prev = bestByStudentPaper.get(key);
            const curScore = Number(r.overall_score || 0);
            const curPts = Number(r.earned_points || 0);
            const curTime = Number(r.time_taken || 0);

            if (!prev) {
                bestByStudentPaper.set(key, r);
            } else {
                const prevScore = Number(prev.overall_score || 0);
                const prevPts = Number(prev.earned_points || 0);
                const prevTime = Number(prev.time_taken || 0);
                const isBetter =
                    curScore > prevScore ||
                    (curScore === prevScore && curPts > prevPts) ||
                    (curScore === prevScore && curPts === prevPts && curTime > 0 && (prevTime === 0 || curTime < prevTime));
                if (isBetter) {
                    bestByStudentPaper.set(key, r);
                }
            }
        }

        // Aggregate per student across all matching papers
        const studentAgg = new Map();
        for (const r of bestByStudentPaper.values()) {
            const sid = String(r.student_id);
            const score = Number(r.overall_score || 0);
            const correct = Number(r.correct_answers || 0);
            const total = Number(r.total_questions || 0);
            const timeSec = Number(r.time_taken || 0);
            const pts = Number(r.earned_points || 0);

            const cur = studentAgg.get(sid);
            if (!cur) {
                studentAgg.set(sid, {
                    student_id: sid,
                    student_name: r.student_name || sid,
                    is_current_user: sid === currentUserId,
                    tests_completed: 1,
                    score_sum: score,
                    best_score: score,
                    correct_answers: correct,
                    total_questions: total,
                    earned_points: pts,
                    total_time_taken: timeSec,
                    latest_paper_title: r.paper_title || 'MCQ Paper',
                    latest_class_name: r.class_name || r.subject || '',
                    latest_submitted_at: r.created_at,
                });
            } else {
                cur.tests_completed += 1;
                cur.score_sum += score;
                cur.best_score = Math.max(cur.best_score, score);
                cur.correct_answers += correct;
                cur.total_questions += total;
                cur.earned_points += pts;
                cur.total_time_taken += timeSec;
                if (new Date(r.created_at || 0).getTime() > new Date(cur.latest_submitted_at || 0).getTime()) {
                    cur.latest_paper_title = r.paper_title || cur.latest_paper_title;
                    cur.latest_class_name = r.class_name || r.subject || cur.latest_class_name;
                    cur.latest_submitted_at = r.created_at;
                }
            }
        }

        const leaderboard = Array.from(studentAgg.values())
            .map((entry) => {
                const averageScore = entry.tests_completed > 0 ? Math.round(entry.score_sum / entry.tests_completed) : 0;
                const avgTime = entry.tests_completed > 0 ? Math.round(entry.total_time_taken / entry.tests_completed) : 0;
                return {
                    student_id: entry.student_id,
                    student_name: entry.student_name,
                    is_current_user: entry.is_current_user,
                    score: filterPaperId ? entry.best_score : averageScore,
                    average_score: averageScore,
                    best_score: entry.best_score,
                    correct_answers: entry.correct_answers,
                    total_questions: entry.total_questions,
                    earned_points: entry.earned_points,
                    tests_completed: entry.tests_completed,
                    time_taken: filterPaperId ? entry.total_time_taken : avgTime,
                    latest_paper_title: entry.latest_paper_title,
                    latest_class_name: entry.latest_class_name,
                    latest_submitted_at: entry.latest_submitted_at,
                };
            })
            .sort((a, b) => {
                if (b.score !== a.score) return b.score - a.score;
                if (b.earned_points !== a.earned_points) return b.earned_points - a.earned_points;
                if (b.tests_completed !== a.tests_completed) return b.tests_completed - a.tests_completed;
                const aT = a.time_taken || Number.MAX_SAFE_INTEGER;
                const bT = b.time_taken || Number.MAX_SAFE_INTEGER;
                return aT - bT;
            })
            .map((entry, idx) => ({
                rank: idx + 1,
                ...entry,
            }));

        const myEntry = leaderboard.find((e) => e.is_current_user) || null;
        const topEntry = leaderboard[0] || null;

        res.json({
            success: true,
            leaderboard,
            top_student: topEntry,
            my_rank: myEntry
                ? {
                      ...myEntry,
                      total_participants: leaderboard.length,
                      gap_to_first: topEntry ? Math.max(0, topEntry.score - myEntry.score) : 0,
                  }
                : null,
            total_participants: leaderboard.length,
            classes: Array.from(classMap.values()),
            papers: Array.from(paperMap.values()),
        });
    } catch (error) {
        console.error('Error fetching leaderboard:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to load leaderboard',
            error: error.message,
        });
    }
};

module.exports = {
    uploadQuestionPaper,
    parseAnswerSheetFile,
    getLeaderboard,
    getQuestionPapers,
    getQuestionPaperDetails,
    createQuizFromQuestionPaper,
    getStudentQuestionPapers,
    extractQuestionsFromPaper,
    updateQuestionPaperQuestions,
    getAiModelStatus,
    trainAiModel,
    configureVisionKey,
    exportTrainingDataset,
    redrawQuestionDiagram,
    uploadDrawnDiagram,
    submitMCQTestResults,
    getStudentTestResults,
    getTestResultById,
    deleteQuestionPaper
}; 