const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticateToken, authorizeSubAdmin } = require('../middleware/auth');
const { registerSubAdmin, getSubAdmins, updateSubAdmin, deleteSubAdmin, getDashboardStats, getRecentActivities, getAllActivities } = require('../controllers/subAdminController');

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
    // For profile pictures, only accept image files
    if (file.fieldname === 'profile_picture') {
        if (file.mimetype.startsWith('image/')) {
            // Check for specific image formats
            const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
            if (allowedTypes.includes(file.mimetype)) {
                cb(null, true);
            } else {
                cb(new Error('Invalid image format. Only JPG, PNG, GIF, and WebP are allowed for profile pictures.'), false);
            }
        } else {
            cb(new Error('Invalid file type. Only image files are allowed for profile pictures.'), false);
        }
    } else if (file.fieldname === 'id_card') {
        // For ID cards, accept images and PDFs
        if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only images and PDFs are allowed for ID cards.'), false);
        }
    } else {
        // For other files, accept images and PDFs
        if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only images and PDFs are allowed.'), false);
        }
    }
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    }
});

// Error handling middleware
const errorHandler = (err, req, res, next) => {
    console.error('Route error:', err);
    
    if (err instanceof multer.MulterError) {
        let message = 'File upload error';
        
        switch (err.code) {
            case 'LIMIT_FILE_SIZE':
                message = 'File size too large. Maximum size is 5MB.';
                break;
            case 'LIMIT_FILE_COUNT':
                message = 'Too many files uploaded.';
                break;
            case 'LIMIT_UNEXPECTED_FILE':
                message = 'Unexpected file field.';
                break;
            default:
                message = err.message;
        }
        
        return res.status(400).json({
            message: message,
            error: err.message
        });
    }
    
    // Handle custom file validation errors
    if (err.message && err.message.includes('Invalid file type') || 
        err.message.includes('Invalid image format')) {
        return res.status(400).json({
            message: err.message,
            error: err.message
        });
    }
    
    res.status(500).json({
        message: 'Internal server error',
        error: err.message
    });
};

// Routes
router.post('/register', upload.fields([
    { name: 'profile_picture', maxCount: 1 },
    { name: 'id_card', maxCount: 1 }
]), registerSubAdmin);

router.get('/', authenticateToken, authorizeSubAdmin, getSubAdmins);

router.put('/:id', authenticateToken, authorizeSubAdmin, upload.fields([
    { name: 'profile_picture', maxCount: 1 },
    { name: 'id_card', maxCount: 1 }
]), updateSubAdmin);

router.delete('/:id', authenticateToken, authorizeSubAdmin, deleteSubAdmin);

router.get('/stats', authenticateToken, authorizeSubAdmin, getDashboardStats);

router.get('/dashboard/stats', authenticateToken, authorizeSubAdmin, getDashboardStats);

router.get('/dashboard/activities', authenticateToken, authorizeSubAdmin, getRecentActivities);
router.get('/activities', authenticateToken, authorizeSubAdmin, getAllActivities);

// Apply error handling middleware
router.use(errorHandler);

module.exports = router; 