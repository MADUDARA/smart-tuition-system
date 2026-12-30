const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { registerStudent, publicRegisterStudent, getPublicRegistrationOptions, getStudents, updateStudent, deleteStudent, toggleStudentBlockStatus, getStudentDeletionImpactInfo, getStudentProfile, getCurrentStudentProfile, getStudentClasses, getStudentAttendance, getStudentsForTeacherAdmin } = require('../controllers/studentController');
const { authenticateToken, authorizeSubAdmin } = require('../middleware/auth');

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
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    // Accept images and PDFs
    if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only images and PDFs are allowed.'), false);
    }
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    }
});

// Public online student self-registration routes (no auth required)
router.get('/public-registration-options', getPublicRegistrationOptions);
router.post('/public-register', upload.single('id_card'), publicRegisterStudent);

// Student routes
router.post('/register', authenticateToken, upload.single('id_card'), registerStudent);
router.put('/:id', authenticateToken, upload.single('id_card'), updateStudent);
router.patch('/:id/status', authenticateToken, authorizeSubAdmin, toggleStudentBlockStatus);
router.put('/:id/status', authenticateToken, authorizeSubAdmin, toggleStudentBlockStatus);
router.get('/', authenticateToken, getStudents);
router.get('/:id/deletion-impact', authenticateToken, getStudentDeletionImpactInfo);
router.delete('/:id', authenticateToken, deleteStudent);

// Student profile and data routes (protected)
router.get('/profile/:id', authenticateToken, getStudentProfile);
router.get('/profile', authenticateToken, getCurrentStudentProfile);
router.get('/:id/classes', authenticateToken, getStudentClasses);
router.get('/:id/attendance', authenticateToken, getStudentAttendance);

// Teacher admin specific routes
router.get('/teacher-admin', authenticateToken, getStudentsForTeacherAdmin);

module.exports = router; 