const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { registerTeacher, getTeachers, updateTeacher, deleteTeacher, getSuperAdminTeacherProfile, upsertSuperAdminTeacherProfile } = require('../controllers/teacherController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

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

// Super Admin self-teaching profile (uses existing Super Admin account, 100% institute share)
router.get('/super-admin-profile', authenticateToken, authorizeRoles(['superAdmin']), getSuperAdminTeacherProfile);
router.put('/super-admin-profile', authenticateToken, authorizeRoles(['superAdmin']), upsertSuperAdminTeacherProfile);

// Teacher management routes: direct Add / Edit / Delete require Super Admin permission.
// Sub Admins and custom admins submit approval requests via /api/teacher-requests/create.
router.post('/register', authenticateToken, authorizeRoles(['superAdmin']), upload.single('id_card'), registerTeacher);
router.put('/:id', authenticateToken, authorizeRoles(['superAdmin']), upload.single('id_card'), updateTeacher);
router.get('/', getTeachers);
router.delete('/:id', authenticateToken, authorizeRoles(['superAdmin']), deleteTeacher);

module.exports = router; 