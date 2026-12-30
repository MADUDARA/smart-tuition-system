const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const userController = require('../controllers/userController');
const { authenticateToken } = require('../middleware/auth');
const { sendIdCardEmail } = require('../services/emailService');

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/');
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'profile-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only JPEG, PNG and GIF are allowed.'));
        }
    }
});

// Profile routes
router.get('/profile', authenticateToken, userController.getProfile);
router.put('/profile', authenticateToken, upload.single('profileImage'), userController.updateProfile);

// Send generated ID card PNG to recipient email (Student, Sub-Admin, Teacher Admin)
router.post('/send-id-card', authenticateToken, async (req, res) => {
    try {
        const { email, name, id, role, idCardImage } = req.body || {};

        if (!email || !idCardImage) {
            return res.status(400).json({
                success: false,
                message: 'Recipient email and ID card image are required.',
            });
        }

        const result = await sendIdCardEmail({
            to: email,
            name,
            id,
            role,
            idCardDataUrl: idCardImage,
        });

        if (!result.success) {
            return res.status(500).json({
                success: false,
                message: result.error || 'Failed to send ID card email.',
            });
        }

        return res.json({
            success: true,
            provider: result.provider,
            message: `ID card sent successfully to ${email}`,
        });
    } catch (error) {
        console.error('Error in POST /api/users/send-id-card:', error);
        return res.status(500).json({
            success: false,
            message: error.message || 'Failed to send ID card email.',
        });
    }
});

module.exports = router; 