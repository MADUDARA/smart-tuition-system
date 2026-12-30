const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { createClass, getClasses, updateClass, deleteClass, getOngoingClasses, getOngoingClassesForTeacherAdmin, getClassesForTeacherAdmin, getClassesForStudent, getPublicClasses, getClassLmsOverview, updateClassProtectionSettings, createLmsSection, updateLmsSection, deleteLmsSection, startOnlineSession, endOnlineSession, joinOnlineSession, uploadLiveChatAttachment, deleteOnlineSession, clearEndedOnlineSessions, uploadSessionRecording, listRecordingFolders, createRecordingFolder } = require('../controllers/classController');
const { authenticateToken, authorizeSubAdmin, authorizeStudent } = require('../middleware/auth');

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadsDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'class-cover-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    // Accept only images
    if (file.mimetype.startsWith('image/')) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only images are allowed.'), false);
    }
};

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024 // 10MB limit
    },
    fileFilter: fileFilter
});

// Configure multer for Live Class Chat attachments (images, videos, documents up to 50MB)
const liveChatDir = path.join(uploadsDir, 'live-chat');
if (!fs.existsSync(liveChatDir)) {
    fs.mkdirSync(liveChatDir, { recursive: true });
}

const liveChatStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, liveChatDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname || '').slice(0, 12);
        cb(null, 'chat-' + uniqueSuffix + ext);
    }
});

const liveChatFileFilter = (req, file, cb) => {
    const mime = String(file.mimetype || '').toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedExts = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.csv', '.zip', '.rar', '.jpg', '.jpeg', '.png', '.gif', '.webp', '.mp4', '.webm', '.mov', '.mkv'];
    if (
        mime.startsWith('image/') ||
        mime.startsWith('video/') ||
        mime === 'application/pdf' ||
        mime.includes('word') ||
        mime.includes('excel') ||
        mime.includes('spreadsheet') ||
        mime.includes('presentation') ||
        mime.includes('powerpoint') ||
        mime === 'text/plain' ||
        mime === 'text/csv' ||
        mime.includes('zip') ||
        allowedExts.includes(ext)
    ) {
        cb(null, true);
    } else {
        cb(new Error('Unsupported file type. Upload an image, video, PDF, or Office document.'), false);
    }
};

const liveChatUpload = multer({
    storage: liveChatStorage,
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB limit for videos & documents
    },
    fileFilter: liveChatFileFilter
});

// Configure multer for Built-in Live Class Recordings (up to 500MB WebM/MP4)
const recordingsDir = path.join(uploadsDir, 'recordings');
if (!fs.existsSync(recordingsDir)) {
    fs.mkdirSync(recordingsDir, { recursive: true });
}

const recordingStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, recordingsDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname || '.webm') || '.webm';
        cb(null, 'live-recording-' + uniqueSuffix + ext);
    }
});

const recordingUpload = multer({
    storage: recordingStorage,
    limits: {
        fileSize: 500 * 1024 * 1024 // 500MB limit
    },
    fileFilter: (req, file, cb) => {
        const mime = String(file.mimetype || '').toLowerCase();
        if (mime.startsWith('video/') || mime === 'application/octet-stream') {
            cb(null, true);
        } else {
            cb(new Error('Only video recordings are allowed.'), false);
        }
    }
});

// Upload class cover image endpoint
router.post('/upload-cover', authenticateToken, authorizeSubAdmin, (req, res) => {
    upload.single('image')(req, res, (err) => {
        if (err) {
            return res.status(400).json({
                success: false,
                message: err.message || 'Invalid image upload',
            });
        }
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No image file provided',
            });
        }
        const relativePath = `/uploads/${req.file.filename}`;
        const fullUrl = `${req.protocol}://${req.get('host')}${relativePath}`;
        return res.json({
            success: true,
            imageUrl: fullUrl,
            path: relativePath,
        });
    });
});

// Routes
router.post('/', authenticateToken, authorizeSubAdmin, upload.single('cover_image'), createClass);
router.get('/public', getPublicClasses); // Public endpoint for landing page
router.get('/', authenticateToken, authorizeSubAdmin, getClasses);
router.get('/ongoing', authenticateToken, authorizeSubAdmin, getOngoingClasses);
router.get('/ongoing-teacher-admin', authenticateToken, getOngoingClassesForTeacherAdmin);
router.get('/teacher-admin', authenticateToken, getClassesForTeacherAdmin);
router.get('/student', authenticateToken, authorizeStudent, getClassesForStudent);
router.get('/recording-folders', authenticateToken, listRecordingFolders);
router.post('/recording-folders', authenticateToken, createRecordingFolder);
router.get('/:class_id/lms', authenticateToken, getClassLmsOverview);
router.put('/:class_id/lms/protection-settings', authenticateToken, updateClassProtectionSettings);
router.post('/:class_id/lms/sections', authenticateToken, createLmsSection);
router.put('/:class_id/lms/sections/:section_id', authenticateToken, updateLmsSection);
router.delete('/:class_id/lms/sections/:section_id', authenticateToken, deleteLmsSection);
router.post('/:class_id/lms/sessions/start', authenticateToken, startOnlineSession);
router.post('/:class_id/lms/sessions/:session_id/end', authenticateToken, endOnlineSession);
router.post('/:class_id/lms/sessions/:session_id/join', authenticateToken, joinOnlineSession);
router.post('/:class_id/lms/sessions/:session_id/recording', authenticateToken, (req, res, next) => {
    recordingUpload.single('recording')(req, res, (err) => {
        if (err) {
            return res.status(400).json({
                success: false,
                message: err.message || 'Invalid recording file'
            });
        }
        return uploadSessionRecording(req, res, next);
    });
});
router.delete('/:class_id/lms/sessions/ended', authenticateToken, clearEndedOnlineSessions);
router.delete('/:class_id/lms/sessions/:session_id', authenticateToken, deleteOnlineSession);
router.post('/:class_id/lms/sessions/:session_id/chat-upload', authenticateToken, (req, res, next) => {
    liveChatUpload.single('file')(req, res, (err) => {
        if (err) {
            return res.status(400).json({
                success: false,
                message: err.message || 'Invalid chat attachment'
            });
        }
        return uploadLiveChatAttachment(req, res, next);
    });
});
router.put('/:class_id', authenticateToken, authorizeSubAdmin, upload.single('cover_image'), updateClass);
router.delete('/:class_id', authenticateToken, authorizeSubAdmin, deleteClass);

module.exports = router; 