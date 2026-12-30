const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticateToken, authorizeSuperAdmin } = require('../middleware/auth');
const { 
    registerSuperAdmin, 
    getSuperAdmins, 
    updateSuperAdmin, 
    deleteSuperAdmin, 
    getDashboardStats,
    getNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    getNotificationsByEmail
} = require('../controllers/superAdminController');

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

// Routes
router.post('/register', upload.single('idCard'), registerSuperAdmin);
router.get('/', getSuperAdmins);
router.put('/:id', upload.single('idCard'), updateSuperAdmin);
router.delete('/:id', deleteSuperAdmin);
router.get('/dashboard/stats', getDashboardStats);

// Notification routes
router.get('/notifications', authenticateToken, getNotifications);
router.get('/notifications/email/:email', getNotificationsByEmail); // For testing without auth
router.put('/notifications/:notificationId/read', authenticateToken, markNotificationAsRead);
router.put('/notifications/read-all', authenticateToken, markAllNotificationsAsRead);
// Test notification route removed to prevent hardcoded notifications

module.exports = router; 