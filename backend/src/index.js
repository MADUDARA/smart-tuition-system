require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
const sequelize = require('./config/database');
const initDatabase = require('./config/initDb');
const authRoutes = require('./routes/authRoutes');
const statsRoutes = require('./routes/statsRoutes');
const subAdminRoutes = require('./routes/subAdminRoutes');
const superAdminRoutes = require('./routes/superAdminRoutes');
const teacherAdminRoutes = require('./routes/teacherAdminRoutes');
const studentRoutes = require('./routes/studentRoutes');
const teacherRoutes = require('./routes/teacherRoutes');
const teacherSelfRoutes = require('./routes/teacherSelfRoutes');
const classRoutes = require('./routes/classRoutes');
const userRoutes = require('./routes/userRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const materialRoutes = require('./routes/materialRoutes');
const questionPaperRoutes = require('./routes/questionPaperRoutes');
const enrollmentRoutes = require('./routes/enrollmentRoutes');
const reportRoutes = require('./routes/reportRoutes');
const roleNotificationRoutes = require('./routes/roleNotificationRoutes');
const { router: comprehensiveNotificationRoutes, initializeNotificationRoutes } = require('./routes/comprehensiveNotificationRoutes');
const { setupLiveStreamSignaling } = require('./services/liveStreamSignaling');
const { realtimeSyncMiddleware } = require('./utils/realtimeSync');

const emailWebhookRoutes = require('./routes/emailWebhookRoutes');
const financialRoutes = require('./routes/financial');
const bankSandboxRoutes = require('./routes/bankSandbox');
const paymentRoutes = require('./routes/paymentRoutes');
const qrRoutes = require('./routes/qrRoutes');
const physicalClassQRRoutes = require('./routes/physicalClassQRRoutes');
const subAdminBankAccountRoutes = require('./routes/subAdminBankAccountRoutes');
const studentPaymentRoutes = require('./routes/studentPaymentRoutes');
const freeCardRoutes = require('./routes/freeCardRoutes');
const stripePaymentRoutes = require('./routes/stripePaymentRoutes');
const payhereRoutes = require('./routes/payhereRoutes');
const { ensurePayHereTable } = require('./controllers/payhereController');
const bankAccountSettingsRoutes = require('./routes/bankAccountSettingsRoutes');
const { ensureUserBankAccountsTable } = require('./controllers/bankAccountSettingsController');
const adminTeacherRelationshipRoutes = require('./routes/adminTeacherRelationshipRoutes');
const teacherRequestRoutes = require('./routes/teacherRequestRoutes');
const classroomAssignmentRoutes = require('./routes/classroomAssignmentRoutes');
const teacherAdminAssignmentRoutes = require('./routes/teacherAdminAssignmentRoutes');
const organizationSettingsRoutes = require('./routes/organizationSettingsRoutes');
const customAccountRoutes = require('./routes/customAccountRoutes');
const deviceRequestRoutes = require('./routes/deviceRequestRoutes');
const studentAccessRoutes = require('./routes/studentAccessRoutes');
const fs = require('fs');
const path = require('path');
const os = require('os');
const db = require('./models');

// Ensure upload directories exist on fresh cloud containers
const uploadsRoot = path.join(__dirname, '../uploads');
for (const sub of ['', 'recordings', 'bank-slips', 'live-chat', 'mcq-crops/drawn']) {
  fs.mkdirSync(path.join(uploadsRoot, sub), { recursive: true });
}

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

// Allow configured production origins (GitHub Pages / custom domains) + localhost + private LAN origins
const extraAllowedOrigins = new Set(
  [process.env.FRONTEND_URL, ...(String(process.env.CORS_ORIGINS || '').split(','))]
    .map((o) => String(o || '').trim().replace(/\/+$/, ''))
    .filter(Boolean)
);

const isAllowedCorsOrigin = (origin) => {
  if (!origin) return true;
  const cleanOrigin = String(origin).trim().replace(/\/+$/, '');
  if (extraAllowedOrigins.has(cleanOrigin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.github\.io$/i.test(cleanOrigin)) return true;
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}|[a-z0-9-]+\.local)(:\d+)?$/i.test(cleanOrigin);
};

// Socket.IO setup (supports LAN origins + binary live stream relay fallback chunks)
const io = socketIo(server, {
  maxHttpBufferSize: 10e6,
  cors: {
    origin: (origin, callback) => callback(null, isAllowedCorsOrigin(origin)),
    credentials: true,
    methods: ['GET', 'POST']
  }
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  socket.on('join', (userEmail) => {
    socket.join(userEmail);
    // Also join a room for super admins if the email contains admin
    if (userEmail.includes('admin') || userEmail.includes('super')) {
      socket.join('super_admin_room');
    }
    // Join user-specific room
    socket.join(`user_${userEmail}`);
    console.log(`User ${userEmail} joined their notification room`);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

// Make io accessible in routes/controllers
app.set('io', io);

// Initialize notification routes with Socket.IO
initializeNotificationRoutes(io);

// Initialize Built-in Live Stream WebRTC & Chat signaling
setupLiveStreamSignaling(io);

// CORS configuration (supports localhost + same-network LAN devices)
app.use(cors({
  origin: (origin, callback) => {
    if (isAllowedCorsOrigin(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Root & Health check endpoints
app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'Smart Tuition System API', timestamp: new Date().toISOString() });
});

app.get('/api/test', (req, res) => {
  res.json({ message: 'API is working!' });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Real-time data sync middleware (broadcasts `data:updated` on successful 2xx mutations)
app.use(realtimeSyncMiddleware);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/sub-admin', subAdminRoutes);
app.use('/api/super-admin', superAdminRoutes);
app.use('/api/teacher-admin', teacherAdminRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/teachers', teacherRoutes);
app.use('/api/admin-teacher-relationships', adminTeacherRelationshipRoutes);
app.use('/api/teacher-requests', teacherRequestRoutes);
app.use('/api/classroom-assignments', classroomAssignmentRoutes);
app.use('/api/teacher-admin-assignments', teacherAdminAssignmentRoutes);
app.use('/api/teacher', teacherSelfRoutes);
app.use('/api/classes', classRoutes);
app.use('/api/users', userRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/materials', materialRoutes);
app.use('/api/question-papers', questionPaperRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/notifications', roleNotificationRoutes);
app.use('/api/comprehensive-notifications', comprehensiveNotificationRoutes);

app.use('/api/email-webhook', emailWebhookRoutes);
app.use('/api/financial', financialRoutes);
app.use('/api/bank', bankSandboxRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/qr', qrRoutes);
app.use('/api/physical-class-qr', physicalClassQRRoutes);
app.use('/api/sub-admin-bank-accounts', subAdminBankAccountRoutes);
app.use('/api/student-payments', studentPaymentRoutes);
app.use('/api/free-cards', freeCardRoutes);
app.use('/api/custom-accounts', customAccountRoutes);
app.use('/api/device-requests', deviceRequestRoutes);
app.use('/api/student-access', studentAccessRoutes);
app.use('/api/stripe', stripePaymentRoutes);
app.use('/api/payhere', payhereRoutes);
app.use('/api/bank-accounts', bankAccountSettingsRoutes);
app.use('/api/organization-settings', organizationSettingsRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  console.error('Error stack:', err.stack);

  // Handle specific error types
  if (err.name === 'SequelizeValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation error',
      errors: err.errors.map(e => ({
        field: e.path,
        message: e.message
      }))
    });
  }

  if (err.name === 'SequelizeConnectionError') {
    return res.status(500).json({
      success: false,
      message: 'Database connection error'
    });
  }

  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// Start server (uses cloud PORT on Render/Railway or 5000 locally)
const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
  try {
    console.log('Starting server initialization...');

    // Wait for database connection
    await sequelize.authenticate();
    console.log('Database connection established successfully.');

    // Ensure custom_type_key and newer optional columns exist before initDatabase queries models
    try {
      await db.sequelize.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS custom_type_key VARCHAR(64);');
      await db.sequelize.query('ALTER TABLE class_materials ADD COLUMN IF NOT EXISTS section_id INTEGER;');
      await db.sequelize.query('ALTER TABLE class_materials ADD COLUMN IF NOT EXISTS topic VARCHAR(255);');
      await db.sequelize.query('ALTER TABLE class_materials ADD COLUMN IF NOT EXISTS material_date DATE;');
      await db.sequelize.query('ALTER TABLE class_materials ADD COLUMN IF NOT EXISTS cover_image VARCHAR(500);');
      await db.sequelize.query("ALTER TABLE teacher_details ADD COLUMN IF NOT EXISTS institute_share_type VARCHAR(30) DEFAULT 'percentage';");
      await db.sequelize.query('ALTER TABLE teacher_details ADD COLUMN IF NOT EXISTS institute_share_percentage DECIMAL(5,2) DEFAULT 20;');
      await db.sequelize.query('ALTER TABLE teacher_details ADD COLUMN IF NOT EXISTS monthly_rental DECIMAL(12,2) DEFAULT 0;');
    } catch (e) {
      console.warn('Note ensuring schema columns:', e.message);
    }

    // Initialize database
    await initDatabase();
    console.log('Database initialized successfully.');

    // Sync database models
    await db.sequelize.sync();
    // Ensure schema adjustments exist on existing databases
    try {
      await db.sequelize.query('ALTER TABLE student_details ALTER COLUMN parent_email DROP NOT NULL;');
      await db.sequelize.query('ALTER TABLE student_details ADD COLUMN IF NOT EXISTS nic VARCHAR(20);');
      await db.sequelize.query('ALTER TABLE student_details ADD COLUMN IF NOT EXISTS gender VARCHAR(20);');
      await db.sequelize.query('ALTER TABLE student_details ADD COLUMN IF NOT EXISTS registered_device_id VARCHAR(128);');
      await db.sequelize.query('ALTER TABLE student_details ADD COLUMN IF NOT EXISTS registered_device_name VARCHAR(255);');
      await db.sequelize.query('ALTER TABLE student_details ADD COLUMN IF NOT EXISTS device_registered_at TIMESTAMP WITH TIME ZONE;');
      await db.sequelize.query('ALTER TABLE student_details ADD COLUMN IF NOT EXISTS active_session_id VARCHAR(128);');
      await db.sequelize.query("ALTER TABLE student_details ADD COLUMN IF NOT EXISTS student_type VARCHAR(20) NOT NULL DEFAULT 'physical';");
      await db.sequelize.query('ALTER TABLE class_materials ADD COLUMN IF NOT EXISTS price DECIMAL(10, 2) NOT NULL DEFAULT 0.00;');
      await db.sequelize.query("ALTER TABLE class_materials ADD COLUMN IF NOT EXISTS online_access_mode VARCHAR(20) NOT NULL DEFAULT 'class_default';");
      await db.sequelize.query("ALTER TABLE class_materials ADD COLUMN IF NOT EXISTS physical_access_mode VARCHAR(20) NOT NULL DEFAULT 'class_default';");
      await db.sequelize.query('ALTER TABLE class_lms_sections ADD COLUMN IF NOT EXISTS price DECIMAL(10, 2) NOT NULL DEFAULT 0.00;');
      await db.sequelize.query("ALTER TABLE class_lms_sections ADD COLUMN IF NOT EXISTS online_access_mode VARCHAR(20) NOT NULL DEFAULT 'class_default';");
      await db.sequelize.query("ALTER TABLE class_lms_sections ADD COLUMN IF NOT EXISTS physical_access_mode VARCHAR(20) NOT NULL DEFAULT 'class_default';");
      await db.sequelize.query('ALTER TABLE material_purchases ALTER COLUMN material_id DROP NOT NULL;');
      await db.sequelize.query('ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS section_id INTEGER;');
      await db.sequelize.query("ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS item_scope VARCHAR(20) NOT NULL DEFAULT 'material';");
      await db.sequelize.query('ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS courier_name VARCHAR(120);');
      await db.sequelize.query('ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS tracking_number VARCHAR(120);');
      await db.sequelize.query('ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS tracking_note TEXT;');
      await db.sequelize.query('ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS packed_at TIMESTAMP WITH TIME ZONE;');
      await db.sequelize.query('ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS dispatched_at TIMESTAMP WITH TIME ZONE;');
      await db.sequelize.query('ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMP WITH TIME ZONE;');
      await db.sequelize.query('ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS bank_slip_path VARCHAR(500);');
      await db.sequelize.query('ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS bank_slip_name VARCHAR(255);');
      await db.sequelize.query("ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) NOT NULL DEFAULT 'pending';");
      await db.sequelize.query('ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS granted_access VARCHAR(20);');
      await db.sequelize.query('ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS approved_by VARCHAR(255);');
      await db.sequelize.query('ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS approved_by_name VARCHAR(150);');
      await db.sequelize.query('ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP WITH TIME ZONE;');
      await db.sequelize.query('ALTER TABLE material_purchases ADD COLUMN IF NOT EXISTS rejection_reason TEXT;');
      await db.sequelize.query('ALTER TABLE classes ADD COLUMN IF NOT EXISTS cover_image VARCHAR(500);');
      await db.sequelize.query('ALTER TABLE classes ADD COLUMN IF NOT EXISTS teacher_admin_id VARCHAR(255);');
      await db.sequelize.query('ALTER TABLE classes ADD COLUMN IF NOT EXISTS teacher_admin_name VARCHAR(255);');
      await db.sequelize.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS data JSONB;');
      await db.sequelize.query("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'medium';");
      await db.sequelize.query('ALTER TABLE classes ADD COLUMN IF NOT EXISTS allow_student_screenshots BOOLEAN NOT NULL DEFAULT FALSE;');
      await db.sequelize.query('ALTER TABLE classes ADD COLUMN IF NOT EXISTS allow_student_recording BOOLEAN NOT NULL DEFAULT FALSE;');
      await db.sequelize.query('ALTER TABLE classes ADD COLUMN IF NOT EXISTS allow_physical_live_classes BOOLEAN NOT NULL DEFAULT FALSE;');
      await db.sequelize.query("ALTER TABLE classes ADD COLUMN IF NOT EXISTS online_material_access VARCHAR(20) NOT NULL DEFAULT 'download';");
      await db.sequelize.query("ALTER TABLE classes ADD COLUMN IF NOT EXISTS physical_material_access VARCHAR(20) NOT NULL DEFAULT 'view';");
      await db.sequelize.query('ALTER TABLE classes ADD COLUMN IF NOT EXISTS whatsapp_number VARCHAR(30);');
      await db.sequelize.query('ALTER TABLE organization_settings ADD COLUMN IF NOT EXISTS theme_config JSONB;');
      await db.sequelize.query("ALTER TABLE organization_settings ADD COLUMN IF NOT EXISTS custom_admin_types JSONB NOT NULL DEFAULT '[]'::jsonb;");
      await db.sequelize.query("ALTER TABLE organization_settings ADD COLUMN IF NOT EXISTS custom_user_types JSONB NOT NULL DEFAULT '[]'::jsonb;");
      await db.sequelize.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS custom_type_key VARCHAR(64);');
      await db.sequelize.query('ALTER TABLE class_materials ADD COLUMN IF NOT EXISTS section_id INTEGER;');
      await db.sequelize.query('ALTER TABLE class_materials ADD COLUMN IF NOT EXISTS topic VARCHAR(255);');
      await db.sequelize.query('ALTER TABLE class_materials ADD COLUMN IF NOT EXISTS material_date DATE;');
      await db.sequelize.query('ALTER TABLE class_materials ADD COLUMN IF NOT EXISTS cover_image VARCHAR(500);');
      await db.sequelize.query('ALTER TABLE online_class_sessions ADD COLUMN IF NOT EXISTS recording_url VARCHAR(500);');
      await db.sequelize.query('ALTER TABLE online_class_sessions ADD COLUMN IF NOT EXISTS recording_material_id INTEGER;');
      await db.sequelize.query('ALTER TABLE mcq_ai_training_samples ADD COLUMN IF NOT EXISTS raw_ocr_text TEXT;');
      await db.sequelize.query('ALTER TABLE mcq_ai_training_samples ADD COLUMN IF NOT EXISTS diagram_svg TEXT;');
      await db.sequelize.query('ALTER TABLE mcq_ai_training_samples ADD COLUMN IF NOT EXISTS question_image_path VARCHAR(500);');
      await db.sequelize.query("ALTER TABLE mcq_ai_training_samples ADD COLUMN IF NOT EXISTS syntax_corrections JSONB NOT NULL DEFAULT '[]'::jsonb;");
      await ensurePayHereTable();
      await ensureUserBankAccountsTable();
    } catch (alterErr) {
      console.warn('Note checking schema adjustments:', alterErr.message);
    }
    console.log('Database models synced successfully.');

    server.listen(PORT, '0.0.0.0', () => {
      console.log(`Server is running on port ${PORT}`);
      console.log(`API is available at http://localhost:${PORT}`);
      try {
        const nets = os.networkInterfaces();
        Object.values(nets).flat().forEach((net) => {
          if (net && net.family === 'IPv4' && !net.internal) {
            console.log(`LAN API available at http://${net.address}:${PORT}`);
          }
        });
      } catch {}
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    console.error('Error stack:', error.stack);
    process.exit(1);
  }
};

startServer(); 