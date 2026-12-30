const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const {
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
} = require('../controllers/questionPaperController');
const { authenticateToken } = require('../middleware/auth');

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for PDF uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadsDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'question-paper-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    // Accept PDFs and images for question papers
    const allowedTypes = [
        'application/pdf',
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/bmp',
        'image/tiff'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only PDF and image files are allowed for question papers.'), false);
    }
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024 // 10MB limit
    }
});

// Recognition Model Training, Vision Key & Dataset Export Routes
router.get('/ai-model/status', authenticateToken, getAiModelStatus);
router.post('/ai-model/train', authenticateToken, trainAiModel);
router.post('/ai-model/configure-key', authenticateToken, configureVisionKey);
router.get('/ai-model/export-dataset', authenticateToken, exportTrainingDataset);

// Teacher Admin Routes
router.post('/upload', authenticateToken, upload.single('file'), uploadQuestionPaper);
router.post('/parse-answer-sheet', authenticateToken, upload.single('file'), parseAnswerSheetFile);
router.get('/teacher-admin', authenticateToken, getQuestionPapers);
router.get('/teacher-admin/:id', authenticateToken, getQuestionPaperDetails);
router.put('/teacher-admin/:id/questions', authenticateToken, updateQuestionPaperQuestions);
router.post('/teacher-admin/:id/redraw-diagram', authenticateToken, redrawQuestionDiagram);
router.post('/teacher-admin/:id/upload-diagram', authenticateToken, uploadDrawnDiagram);
router.post('/create-quiz', authenticateToken, createQuizFromQuestionPaper);
router.post('/extract-questions/:id', authenticateToken, extractQuestionsFromPaper);
router.delete('/teacher-admin/:id', authenticateToken, deleteQuestionPaper);

// Student Routes
router.get('/student', authenticateToken, getStudentQuestionPapers);
router.post('/submit-results', authenticateToken, submitMCQTestResults);
router.get('/student/results', authenticateToken, getStudentTestResults);
router.get('/student/results/:id', authenticateToken, getTestResultById);
router.get('/leaderboard', authenticateToken, getLeaderboard);

module.exports = router; 