const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const {
  registerTeacherAdmin,
  getTeacherAdmins,
  updateTeacherAdmin,
  reassignTeacherAdmin,
  deleteTeacherAdmin,
  confirmTeacherAdmin,
  rejectTeacherAdmin,
  getDashboardStats,
  getRecentActivities,
  getAllActivities,
  getUpcomingClasses
} = require('../controllers/teacherAdminController');
const { authenticateToken } = require('../middleware/auth');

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

// Accept both profile_picture and id_card
const uploadFields = upload.fields([
    { name: 'profile_picture', maxCount: 1 },
    { name: 'id_card', maxCount: 1 }
]);

// Apply authentication middleware to all routes
router.use(authenticateToken);

// Routes
router.post('/register', uploadFields, registerTeacherAdmin);
router.put('/:id', uploadFields, updateTeacherAdmin);
router.get('/', getTeacherAdmins);
router.put('/:id/reassign', reassignTeacherAdmin); // New reassignment endpoint
router.delete('/:id', deleteTeacherAdmin); // Delete route (uses proper delete function)
router.get('/confirm/:id', confirmTeacherAdmin);
router.get('/reject/:id', rejectTeacherAdmin);

// Dashboard routes
router.get('/dashboard/stats', getDashboardStats);
router.get('/dashboard/activities', getRecentActivities);
router.get('/dashboard/upcoming-classes', getUpcomingClasses);

// Activities routes
router.get('/activities', getAllActivities);

module.exports = router; 