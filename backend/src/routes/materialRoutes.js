const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const {
    uploadMaterial,
    uploadBankSlip,
    getClassMaterials,
    getTeacherAdminMaterials,
    updateMaterial,
    deleteMaterial,
    downloadMaterial,
    previewMaterial,
    purchaseMaterial,
    purchaseSection,
    approveMaterialPurchase,
    rejectMaterialPurchase,
    getStudentMaterialPurchases,
    getManageMaterialPurchases,
    updateMaterialPurchaseTracking,
    confirmMaterialDelivery,
    getMaterialStats,
    getStudentMaterials,
    getStudentMCQMaterials,
    submitMCQQuiz,
    getMCQResults,
    getStudentMCQResults
} = require('../controllers/materialController');
const { authenticateToken } = require('../middleware/auth');

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../../uploads');
const bankSlipsDir = path.join(uploadsDir, 'bank-slips');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(bankSlipsDir)) {
    fs.mkdirSync(bankSlipsDir, { recursive: true });
}

const bankSlipUpload = multer({
    storage: multer.diskStorage({
        destination: function (req, file, cb) {
            cb(null, bankSlipsDir);
        },
        filename: function (req, file, cb) {
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
            cb(null, 'slip-' + uniqueSuffix + path.extname(file.originalname || '.pdf'));
        },
    }),
    fileFilter: (req, file, cb) => {
        const ok = [
            'application/pdf',
            'image/jpeg',
            'image/jpg',
            'image/png',
            'image/webp',
        ].includes(file.mimetype);
        if (ok) cb(null, true);
        else cb(new Error('Only PDF or image (JPG, PNG, WEBP) bank slips are allowed.'), false);
    },
    limits: { fileSize: 15 * 1024 * 1024 },
});

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadsDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'material-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    // Accept various file types for materials
    const allowedTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'text/plain',
        'text/csv',
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/gif',
        'image/webp',
        'video/mp4',
        'video/avi',
        'video/mov',
        'video/wmv',
        'audio/mpeg',
        'audio/wav',
        'audio/mp3'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only documents, images, videos, and audio files are allowed.'), false);
    }
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB limit for materials
    }
});

// Apply authentication middleware to all routes
router.use(authenticateToken);

// Upload material (supports optional material file + optional cover_image)
router.post(
    '/upload',
    upload.fields([
        { name: 'file', maxCount: 1 },
        { name: 'cover_image', maxCount: 1 }
    ]),
    uploadMaterial
);

// Get materials for a specific class
router.get('/class/:class_id', getClassMaterials);

// Get all materials for teacher admin
router.get('/teacher-admin', getTeacherAdminMaterials);

// Update material (supports JSON or multipart/form-data with optional cover_image)
router.put('/:id', upload.single('cover_image'), updateMaterial);

// Delete material
router.delete('/:id', deleteMaterial);

// Download material
router.get('/download/:id', downloadMaterial);

// Preview material
router.get('/preview/:id', previewMaterial);

// Get material statistics
router.get('/stats', getMaterialStats);

// Student material purchase & delivery tracking (Online students + Staff management)
router.post('/upload-bank-slip', bankSlipUpload.single('file'), uploadBankSlip);
router.get('/purchases/my', getStudentMaterialPurchases);
router.get('/purchases/manage', getManageMaterialPurchases);
router.patch('/purchases/:purchaseId/tracking', updateMaterialPurchaseTracking);
router.patch('/purchases/:purchaseId/approve', approveMaterialPurchase);
router.patch('/purchases/:purchaseId/reject', rejectMaterialPurchase);
router.patch('/purchases/:purchaseId/confirm-delivery', confirmMaterialDelivery);
router.post('/sections/:sectionId/purchase', purchaseSection);
router.post('/:id/purchase', purchaseMaterial);

// Student Routes
router.get('/student', getStudentMaterials);
router.get('/student/mcq', getStudentMCQMaterials);
router.post('/mcq/submit', submitMCQQuiz);
router.get('/mcq/results/:materialId', getMCQResults);
router.get('/mcq/results', getStudentMCQResults);

module.exports = router; 