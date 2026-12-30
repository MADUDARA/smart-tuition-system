import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Chip,
  CircularProgress,
  Alert,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Tooltip,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemSecondaryAction,
  Zoom,
  Fade,
  Avatar,
  InputAdornment,
  Switch,
  Snackbar
} from '@mui/material';
import {
  QrCodeScanner as QrCodeScannerIcon,
  CloudUpload as CloudUploadIcon,
  People as PeopleIcon,
  Assignment as AssignmentIcon,
  VideoLibrary as VideoIcon,
  Description as NotesIcon,
  Quiz as QuizIcon,
  PictureAsPdf as PaperIcon,
  Download as DownloadIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Add as AddIcon,
  CalendarToday as CalendarIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  Schedule as ScheduleIcon,
  School as SchoolIcon,
  Class as ClassIcon,
  AccessTime as TimeIcon,
  GroupWork as GroupWorkIcon,
  Refresh as RefreshIcon,
  Group as GroupIcon,
  AttachMoney as AttachMoneyIcon,
  MeetingRoom as RoomIcon,
  Search as SearchIcon,
  ArrowBack as ArrowBackIcon,
  ArrowForward as ArrowForwardIcon,
  Person as PersonIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import axios from 'axios';
import { checkAuthAndRole, logout } from '../../utils/auth';

const formatClassSchedule = (schedule) => {
  if (!schedule) return 'No schedule set';
  if (typeof schedule === 'string') return schedule;
  const slots = Array.isArray(schedule.slots)
    ? schedule.slots
    : Array.isArray(schedule)
      ? schedule
      : [];
  if (slots.length > 0) {
    return slots
      .map((slot) => `${slot.day || ''} ${slot.startTime || ''} - ${slot.endTime || ''}`.trim())
      .join(', ');
  }
  if (schedule.day) {
    return `${schedule.day} ${schedule.startTime || ''} - ${schedule.endTime || ''}`.trim();
  }
  return 'No schedule set';
};

const resolveCoverImageUrl = (coverImage) => {
  if (!coverImage) return '';
  if (coverImage.startsWith('http://') || coverImage.startsWith('https://') || coverImage.startsWith('data:')) {
    return coverImage;
  }
  return `http://localhost:5000${coverImage.startsWith('/') ? '' : '/'}${coverImage}`;
};

const TeacherGroupCard = ({ teacherGroup, darkMode, onSelect }) => {
  const initials = String(teacherGroup.teacherName || 'T')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || 'T';
  const teacherPhotoUrl = resolveCoverImageUrl(teacherGroup.teacherProfilePicture);

  return (
    <Card
      elevation={0}
      onClick={() => onSelect(teacherGroup.key)}
      sx={{
        backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
        borderRadius: '16px',
        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
        boxShadow: darkMode
          ? '0 8px 24px rgba(0, 0, 0, 0.28)'
          : '0 4px 20px rgba(15, 23, 42, 0.05)',
        transition: 'all 0.25s ease',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        overflow: 'hidden',
        '&:hover': {
          transform: 'translateY(-4px)',
          boxShadow: darkMode
            ? '0 14px 32px rgba(0, 0, 0, 0.4)'
            : '0 12px 28px var(--org-primary-soft, rgba(79, 70, 229, 0.14))',
          borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
        },
      }}
    >
      {/* Hero Header — Full-bleed teacher photo filling the card header area */}
      <Box
        sx={{
          position: 'relative',
          height: { xs: '150px', sm: '170px', md: '180px' },
          background: teacherPhotoUrl
            ? '#0F172A'
            : darkMode
              ? 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-dark, #3730A3) 100%)'
              : 'linear-gradient(135deg, var(--org-primary, #0284C7) 0%, var(--org-primary-light, #38BDF8) 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {teacherPhotoUrl ? (
          <>
            <img
              src={teacherPhotoUrl}
              alt={teacherGroup.teacherName}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'center 20%',
                display: 'block',
              }}
            />
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.28) 0%, rgba(15, 23, 42, 0) 45%, rgba(15, 23, 42, 0.22) 100%)',
                pointerEvents: 'none',
              }}
            />
          </>
        ) : (
          <Avatar
            sx={{
              width: 72,
              height: 72,
              fontSize: '1.6rem',
              fontWeight: 800,
              backgroundColor: 'rgba(255, 255, 255, 0.22)',
              color: '#FFFFFF',
              border: '3px solid rgba(255, 255, 255, 0.75)',
              boxShadow: '0 8px 20px rgba(15, 23, 42, 0.22)',
            }}
          >
            {initials}
          </Avatar>
        )}
        <Chip
          label={`${teacherGroup.classes.length} ${teacherGroup.classes.length === 1 ? 'Class' : 'Classes'}`}
          size="small"
          sx={{
            position: 'absolute',
            top: 12,
            right: 12,
            backgroundColor: 'rgba(15, 23, 42, 0.62)',
            backdropFilter: 'blur(6px)',
            color: '#FFFFFF',
            fontWeight: 700,
            fontSize: '0.74rem',
          }}
        />
      </Box>

      {/* Teacher Info Body */}
      <Box sx={{ p: { xs: 2, sm: 2.25 }, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <Box>
          {teacherGroup.teacherId && (
            <Typography
              variant="caption"
              sx={{
                color: darkMode ? '#94A3B8' : '#64748B',
                fontWeight: 600,
                display: 'block',
                mb: 0.4,
              }}
            >
              {teacherGroup.teacherId}
            </Typography>
          )}
          <Typography
            variant="h6"
            sx={{
              color: darkMode ? '#F8FAFC' : '#0F172A',
              fontWeight: 800,
              lineHeight: 1.25,
              mb: 1.25,
            }}
          >
            {teacherGroup.teacherName}
          </Typography>

          {/* Subjects */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1.25 }}>
            <SchoolIcon sx={{ fontSize: '1rem', color: 'var(--org-primary, #4F46E5)' }} />
            <Typography variant="body2" sx={{ color: darkMode ? '#E2E8F0' : '#334155', fontWeight: 600 }}>
              {teacherGroup.subjects.length > 0 ? teacherGroup.subjects.join(', ') : 'Assigned Teacher'}
            </Typography>
          </Box>

          {/* Class Types & A/L Years */}
          <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 1.5 }}>
            {teacherGroup.classTypes.map((ct) => (
              <Chip
                key={ct}
                label={ct}
                size="small"
                sx={{
                  backgroundColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#F1F5F9',
                  color: darkMode ? '#E2E8F0' : '#334155',
                  fontWeight: 600,
                  fontSize: '0.73rem',
                }}
              />
            ))}
            {teacherGroup.alYears.map((yr) => (
              <Chip
                key={yr}
                label={`A/L ${yr}`}
                size="small"
                sx={{
                  backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                  color: 'var(--org-primary, #4F46E5)',
                  fontWeight: 600,
                  fontSize: '0.73rem',
                }}
              />
            ))}
          </Box>

          <Typography variant="caption" sx={{ color: '#10B981', fontWeight: 700, display: 'block', mb: 2 }}>
            {teacherGroup.activeCount} Active {teacherGroup.activeCount === 1 ? 'Class' : 'Classes'}
          </Typography>
        </Box>

        <Button
          fullWidth
          size="small"
          variant="contained"
          endIcon={<ArrowForwardIcon sx={{ fontSize: 16 }} />}
          sx={{
            py: 0.9,
            borderRadius: '10px',
            textTransform: 'none',
            fontWeight: 700,
            fontSize: '0.82rem',
            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
            color: 'var(--org-primary-text, #FFFFFF)',
          }}
        >
          View Classes
        </Button>
      </Box>
    </Card>
  );
};

const ClassCard = ({
  classItem,
  darkMode,
  onCardClick,
  onAttendanceClick,
  onMaterialsClick,
  onTogglePhysicalLive,
  onUpdateMaterialAccess,
}) => {
  const coverUrl = resolveCoverImageUrl(classItem.cover_image);

  return (
    <Card
      elevation={0}
      onClick={() => onCardClick(classItem)}
      sx={{
        backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
        borderRadius: '16px',
        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
        boxShadow: darkMode
          ? '0 8px 24px rgba(0, 0, 0, 0.28)'
          : '0 4px 20px rgba(15, 23, 42, 0.05)',
        transition: 'all 0.25s ease',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        overflow: 'hidden',
        '&:hover': {
          transform: 'translateY(-4px)',
          boxShadow: darkMode
            ? '0 14px 32px rgba(0, 0, 0, 0.4)'
            : '0 12px 28px var(--org-primary-soft, rgba(79, 70, 229, 0.12))',
          borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
        },
      }}
    >
      {/* Card Header with Cover Image - Exact Super Admin / Sub Admin Design */}
      <Box
        sx={{
          position: 'relative',
          height: { xs: '120px', sm: '140px', md: '160px' },
          background: coverUrl
            ? `linear-gradient(rgba(0,0,0,0.3), rgba(0,0,0,0.3)), url(${coverUrl})`
            : darkMode
              ? 'linear-gradient(135deg, var(--org-primary, #4F46E5), var(--org-primary-dark, #4338CA))'
              : 'linear-gradient(135deg, var(--org-primary, #4F46E5), var(--org-primary-light, #6366F1))',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {!coverUrl && (
          <SchoolIcon
            sx={{
              fontSize: { xs: '2rem', sm: '2.5rem', md: '3rem' },
              color: '#FFFFFF',
            }}
          />
        )}

        {/* Status Badge */}
        <Chip
          label={String(classItem.status || 'active')}
          size="small"
          sx={{
            position: 'absolute',
            top: 12,
            right: 12,
            backgroundColor:
              classItem.status === 'active'
                ? 'rgba(76, 175, 80, 0.9)'
                : 'rgba(158, 158, 158, 0.9)',
            color: '#FFFFFF',
            fontWeight: 600,
            fontSize: '0.75rem',
            textTransform: 'capitalize',
          }}
        />
      </Box>

      {/* Card Content - Exact Super Admin / Sub Admin Layout */}
      <Box sx={{ p: { xs: 2, sm: 2.25 }, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <Box>
          {/* Class ID */}
          <Typography
            variant="caption"
            sx={{
              color: darkMode ? '#94A3B8' : '#64748B',
              fontWeight: 500,
              display: 'block',
              mb: 0.5,
            }}
          >
            {String(classItem.class_id || '')}
          </Typography>

          {/* Class Name */}
          <Typography
            variant="h6"
            sx={{
              color: darkMode ? '#F8FAFC' : '#0F172A',
              fontWeight: 700,
              mb: 1,
              lineHeight: 1.25,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
            }}
          >
            {String(classItem.class_name || 'N/A')}
          </Typography>

          {/* Class Type Chip */}
          <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 1.5 }}>
            <Chip
              label={String(classItem.class_type || 'N/A')}
              size="small"
              sx={{
                backgroundColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#F1F5F9',
                color: darkMode ? '#E2E8F0' : '#334155',
                fontWeight: 600,
                fontSize: '0.75rem',
              }}
            />
            {classItem.al_year && (
              <Chip
                label={`A/L ${classItem.al_year}`}
                size="small"
                sx={{
                  backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                  color: 'var(--org-primary, #4F46E5)',
                  fontWeight: 600,
                  fontSize: '0.75rem',
                }}
              />
            )}
          </Box>

          {/* Class Details */}
          <Box sx={{ mb: 2 }}>
            {/* Teacher */}
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <GroupIcon sx={{ fontSize: '1rem', color: darkMode ? '#94A3B8' : '#64748B', mr: 1 }} />
              <Typography
                variant="body2"
                sx={{
                  color: darkMode ? '#F8FAFC' : '#0F172A',
                  fontWeight: 500,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {String(classItem.teacher_name || 'N/A')}
              </Typography>
            </Box>

            {/* Subject */}
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <SchoolIcon sx={{ fontSize: '1rem', color: darkMode ? '#94A3B8' : '#64748B', mr: 1 }} />
              <Typography variant="body2" sx={{ color: darkMode ? '#F8FAFC' : '#0F172A', fontWeight: 500 }}>
                {String(classItem.subject || 'N/A')}
              </Typography>
            </Box>

            {/* Class Fees */}
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <AttachMoneyIcon sx={{ fontSize: '1rem', color: darkMode ? '#94A3B8' : '#64748B', mr: 1 }} />
              <Typography variant="body2" sx={{ color: darkMode ? '#F8FAFC' : '#0F172A', fontWeight: 500 }}>
                LKR {parseFloat(classItem.class_fees || 0).toFixed(2)}
              </Typography>
            </Box>

            {/* Schedule */}
            <Box sx={{ display: 'flex', alignItems: 'center', mb: classItem.classroom ? 1 : 0 }}>
              <ScheduleIcon sx={{ fontSize: '1rem', color: darkMode ? '#94A3B8' : '#64748B', mr: 1 }} />
              <Typography
                variant="body2"
                sx={{
                  color: darkMode ? '#94A3B8' : '#64748B',
                  fontSize: '0.8rem',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                }}
              >
                {formatClassSchedule(classItem.schedule)}
              </Typography>
            </Box>

            {/* Classroom */}
            {classItem.classroom && (
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <RoomIcon sx={{ fontSize: '1rem', color: darkMode ? '#94A3B8' : '#64748B', mr: 1 }} />
                <Typography
                  variant="body2"
                  sx={{
                    color: '#10B981',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  {classItem.classroom}
                  {classItem.building ? ` - ${classItem.building}` : ''}
                  {classItem.floor ? ` (${classItem.floor})` : ''}
                </Typography>
              </Box>
            )}

            {/* Physical Students Online Live Class Access Toggle (Teacher & Teacher's Admin) */}
            <Box
              sx={{
                mt: 1.25,
                px: 1.25,
                py: 0.65,
                borderRadius: '10px',
                backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#F8FAFC',
                border: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <Typography variant="caption" sx={{ fontWeight: 700, color: darkMode ? '#CBD5E1' : '#334155' }}>
                Physical Live Access
              </Typography>
              <Tooltip
                title={
                  classItem.allow_physical_live_classes
                    ? 'Physical students are allowed to join online live classes'
                    : 'Physical students cannot join online live classes (click to enable)'
                }
              >
                <Switch
                  size="small"
                  color="success"
                  checked={Boolean(classItem.allow_physical_live_classes)}
                  onChange={(e) => onTogglePhysicalLive?.(classItem, e.target.checked)}
                />
              </Tooltip>
            </Box>

            {/* Post-Purchase Material Access Settings (Online vs Physical Students) */}
            <Box
              sx={{
                mt: 1,
                p: 1.15,
                borderRadius: '10px',
                backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#F8FAFC',
                border: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 0.75,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <Typography
                variant="caption"
                sx={{ fontWeight: 800, color: darkMode ? '#94A3B8' : '#475569', fontSize: '0.68rem', letterSpacing: '0.03em' }}
              >
                MATERIAL ACCESS AFTER PURCHASE
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: darkMode ? '#93C5FD' : '#1D4ED8' }}>
                  Online
                </Typography>
                <Select
                  size="small"
                  value={classItem.online_material_access || 'download'}
                  onChange={(e) => onUpdateMaterialAccess?.(classItem, 'online_material_access', e.target.value)}
                  sx={{
                    minWidth: 132,
                    height: 28,
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    borderRadius: '8px',
                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                    color: darkMode ? '#F8FAFC' : '#0F172A',
                  }}
                >
                  <MenuItem value="download" sx={{ fontSize: '0.78rem' }}>View &amp; Download</MenuItem>
                  <MenuItem value="view" sx={{ fontSize: '0.78rem' }}>View Only</MenuItem>
                  <MenuItem value="none" sx={{ fontSize: '0.78rem', color: 'error.main' }}>Disabled (No View / Download)</MenuItem>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: darkMode ? '#FCD34D' : '#B45309' }}>
                  Physical
                </Typography>
                <Select
                  size="small"
                  value={classItem.physical_material_access || 'view'}
                  onChange={(e) => onUpdateMaterialAccess?.(classItem, 'physical_material_access', e.target.value)}
                  sx={{
                    minWidth: 132,
                    height: 28,
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    borderRadius: '8px',
                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                    color: darkMode ? '#F8FAFC' : '#0F172A',
                  }}
                >
                  <MenuItem value="view" sx={{ fontSize: '0.78rem' }}>View Only</MenuItem>
                  <MenuItem value="download" sx={{ fontSize: '0.78rem' }}>View &amp; Download</MenuItem>
                  <MenuItem value="none" sx={{ fontSize: '0.78rem', color: 'error.main' }}>Disabled (No View / Download)</MenuItem>
                </Select>
              </Box>
            </Box>
          </Box>
        </Box>

        {/* Teacher's Admin Actions */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))',
            gap: 1,
            pt: 1.5,
            borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
          }}
        >
          <Button
            size="small"
            variant="outlined"
            startIcon={<QrCodeScannerIcon sx={{ fontSize: 15 }} />}
            onClick={(e) => {
              e.stopPropagation();
              onAttendanceClick(classItem);
            }}
            sx={{
              minWidth: 0,
              px: 1,
              py: 0.75,
              fontSize: '0.75rem',
              fontWeight: 600,
              borderRadius: '10px',
              textTransform: 'none',
              whiteSpace: 'nowrap',
              '& .MuiButton-startIcon': { mr: 0.5, ml: 0 },
              borderColor: 'var(--org-primary, #4F46E5)',
              color: 'var(--org-primary, #4F46E5)',
              '&:hover': {
                borderColor: 'var(--org-primary-dark, #4338CA)',
                backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
              },
            }}
          >
            Attendance
          </Button>
          <Button
            size="small"
            variant="contained"
            startIcon={<CloudUploadIcon sx={{ fontSize: 15 }} />}
            onClick={(e) => {
              e.stopPropagation();
              onMaterialsClick(classItem);
            }}
            sx={{
              minWidth: 0,
              px: 1,
              py: 0.75,
              fontSize: '0.75rem',
              fontWeight: 600,
              borderRadius: '10px',
              textTransform: 'none',
              whiteSpace: 'nowrap',
              '& .MuiButton-startIcon': { mr: 0.5, ml: 0 },
              background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
              color: 'var(--org-primary-text, #FFFFFF)',
              boxShadow: '0 4px 12px var(--org-primary-shadow, rgba(79, 70, 229, 0.25))',
              '&:hover': {
                background: 'linear-gradient(135deg, var(--org-primary-dark, #4338CA) 0%, var(--org-primary, #4F46E5) 100%)',
              },
            }}
          >
            Materials
          </Button>
        </Box>
      </Box>
    </Card>
  );
};

const AttendanceDialog = ({ open, onClose, classItem, darkMode }) => {
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    if (open && classItem) {
      fetchAttendance();
    }
  }, [open, classItem, selectedDate]);

  const fetchAttendance = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`http://localhost:5000/api/attendance/class/${classItem.class_id}/${selectedDate}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setAttendance(response.data);
    } catch (error) {
      console.error('Error fetching attendance:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAttendanceMarked = () => {
    fetchAttendance();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
        Attendance - {classItem?.class_name}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ mb: 2 }}>
          <TextField
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            label="Select Date"
            variant="outlined"
            size="small"
            sx={{ mr: 2 }}
          />
        </Box>
        
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
            <CircularProgress />
          </Box>
        ) : (
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Student</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Check-in Time</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {attendance.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell>{String(record.student?.name || '')}</TableCell>
                    <TableCell>
                      <Chip
                        label={String(record.status || '')}
                        color={record.status === 'present' ? 'success' : 'default'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      {new Date(record.check_in_time).toLocaleTimeString()}
                    </TableCell>
                    <TableCell>
                      <IconButton size="small">
                        <EditIcon />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

const MaterialsDialog = ({ open, onClose, classItem, darkMode }) => {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploadDialog, setUploadDialog] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    title: '',
    description: '',
    material_type: 'notes',
    file: null
  });

  useEffect(() => {
    if (open && classItem) {
      fetchMaterials();
    }
  }, [open, classItem]);

  const fetchMaterials = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`http://localhost:5000/api/materials/class/${classItem.class_id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setMaterials(response.data);
    } catch (error) {
      console.error('Error fetching materials:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async () => {
    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('class_id', classItem.class_id);
      formData.append('title', uploadForm.title);
      formData.append('description', uploadForm.description);
      formData.append('material_type', uploadForm.material_type);
      if (uploadForm.file) {
        formData.append('file', uploadForm.file);
      }

      await axios.post('http://localhost:5000/api/materials/upload', formData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      setUploadDialog(false);
      setUploadForm({ title: '', description: '', material_type: 'notes', file: null });
      fetchMaterials();
    } catch (error) {
      console.error('Error uploading material:', error);
    }
  };

  const getMaterialIcon = (type) => {
    switch (type) {
      case 'quiz': return <QuizIcon />;
      case 'paper': return <PaperIcon />;
      case 'video': return <VideoIcon />;
      case 'notes': return <NotesIcon />;
      case 'assignment': return <AssignmentIcon />;
      default: return <NotesIcon />;
    }
  };

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
        <DialogTitle sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
          Materials - {classItem?.class_name}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6">Uploaded Materials</Typography>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setUploadDialog(true)}
            >
              Upload Material
            </Button>
          </Box>
          
          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
              <CircularProgress />
            </Box>
          ) : (
            <List>
              {materials.map((material) => (
                <ListItem key={material.id} divider>
                  <ListItemIcon>
                    {getMaterialIcon(material.material_type)}
                  </ListItemIcon>
                  <ListItemText
                    primary={material.title}
                    secondary={
                      <Box>
                        <Typography variant="body2" color="text.secondary">
                          {material.description}
                        </Typography>
                        <Chip
                          label={material.material_type}
                          size="small"
                          sx={{ mr: 1, mt: 0.5 }}
                        />
                        <Typography variant="caption" color="text.secondary">
                          Downloads: {material.download_count}
                        </Typography>
                      </Box>
                    }
                  />
                  <ListItemSecondaryAction>
                    <IconButton size="small" sx={{ mr: 1 }}>
                      <DownloadIcon />
                    </IconButton>
                    <IconButton size="small" sx={{ mr: 1 }}>
                      <EditIcon />
                    </IconButton>
                    <IconButton size="small" color="error">
                      <DeleteIcon />
                    </IconButton>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Upload Dialog */}
      <Dialog open={uploadDialog} onClose={() => setUploadDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Upload Material</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="Title"
            value={uploadForm.title}
            onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
            sx={{ mb: 2, mt: 1 }}
          />
          <TextField
            fullWidth
            label="Description"
            multiline
            rows={3}
            value={uploadForm.description}
            onChange={(e) => setUploadForm({ ...uploadForm, description: e.target.value })}
            sx={{ mb: 2 }}
          />
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Material Type</InputLabel>
            <Select
              value={uploadForm.material_type}
              onChange={(e) => setUploadForm({ ...uploadForm, material_type: e.target.value })}
              label="Material Type"
            >
              <MenuItem value="notes">Notes</MenuItem>
              <MenuItem value="quiz">Quiz</MenuItem>
              <MenuItem value="paper">Paper</MenuItem>
              <MenuItem value="video">Video</MenuItem>
              <MenuItem value="assignment">Assignment</MenuItem>
              <MenuItem value="other">Other</MenuItem>
            </Select>
          </FormControl>
          <Button
            variant="outlined"
            component="label"
            fullWidth
            startIcon={<CloudUploadIcon />}
          >
            Choose File
            <input
              type="file"
              hidden
              onChange={(e) => setUploadForm({ ...uploadForm, file: e.target.files[0] })}
            />
          </Button>
          {uploadForm.file && (
            <Typography variant="body2" sx={{ mt: 1 }}>
              Selected: {uploadForm.file.name}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUploadDialog(false)}>Cancel</Button>
          <Button onClick={handleUpload} variant="contained">Upload</Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

const TeacherAdminClasses = () => {
  const { darkMode } = useThemeContext();
  const navigate = useNavigate();
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedClass, setSelectedClass] = useState(null);
  const [attendanceDialog, setAttendanceDialog] = useState(false);
  const [materialsDialog, setMaterialsDialog] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedTeacherKey, setSelectedTeacherKey] = useState(null);
  const [selectedClassType, setSelectedClassType] = useState('all');
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  const currentUser = (() => {
    try {
      return JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
    } catch {
      return {};
    }
  })();
  const isTeacher = currentUser?.role === 'teacher';
  const classesBasePath = isTeacher ? '/teacher/classes' : '/teachers-admin/classes';

  useEffect(() => {
    // Allow both Teacher's Admin and Teacher roles
    if (isTeacher || checkAuthAndRole('teachersAdmin')) {
      fetchClasses();
    }
  }, []);

  useRealtimeSync(
    ['classes', 'students', 'enrollments', 'teachers', 'teacher_admins', 'materials', 'classrooms'],
    () => {
      if (isTeacher || checkAuthAndRole('teachersAdmin')) {
        fetchClasses({ silent: true });
      }
    }
  );

  const fetchClasses = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      setError(null);
      
      const token = sessionStorage.getItem('token') || localStorage.getItem('token');
      
      // Check if token exists
      if (!token) {
        setError('Authentication required. Please log in again.');
        // Redirect to login after a short delay
        setTimeout(() => {
          logout();
        }, 2000);
        return;
      }

      const response = await fetch('http://localhost:5000/api/classes/teacher-admin', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      // Handle different response statuses
      if (response.status === 401) {
        setError('Authentication failed. Please log in again.');
        setTimeout(() => {
          logout();
        }, 2000);
        return;
      }

      if (response.status === 403) {
        const errorData = await response.json().catch(() => ({}));
        if (/expired|invalid/i.test(errorData.message || '')) {
          logout();
          return;
        }
        setError(errorData.message || 'Access denied. You do not have permission to view classes.');
        return;
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      setClasses(data);
    } catch (err) {
      console.error('Error fetching classes:', err);
      
      // Handle network errors
      if (err.name === 'TypeError' && err.message.includes('fetch')) {
        setError('Network error. Please check your connection and try again.');
      } else {
        setError(err.message || 'Failed to load classes. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAttendanceClick = (classItem) => {
    setSelectedClass(classItem);
    setAttendanceDialog(true);
  };

  const handleMaterialsClick = (classItem) => {
    setSelectedClass(classItem);
    setMaterialsDialog(true);
  };

  const handleTogglePhysicalLiveClasses = async (cls, nextEnabled) => {
    const previousVal = Boolean(cls.allow_physical_live_classes);
    setClasses((prev) =>
      prev.map((c) =>
        c.class_id === cls.class_id ? { ...c, allow_physical_live_classes: nextEnabled } : c
      )
    );
    try {
      const token = sessionStorage.getItem('token') || localStorage.getItem('token');
      const res = await fetch(
        `http://localhost:5000/api/classes/${encodeURIComponent(cls.class_id)}/lms/protection-settings`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ allow_physical_live_classes: nextEnabled }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Failed to update live class permission');
      setSnackbar({
        open: true,
        message: `Online live classes ${nextEnabled ? 'enabled' : 'disabled'} for physical students in ${cls.class_name || cls.subject}.`,
        severity: 'success',
      });
    } catch (err) {
      setClasses((prev) =>
        prev.map((c) =>
          c.class_id === cls.class_id ? { ...c, allow_physical_live_classes: previousVal } : c
        )
      );
      setSnackbar({
        open: true,
        message: err.message || 'Failed to update live class setting',
        severity: 'error',
      });
    }
  };

  const handleUpdateMaterialAccessPolicy = async (cls, field, nextMode) => {
    const fallback = field === 'online_material_access' ? 'download' : 'view';
    const previousVal = cls[field] || fallback;
    setClasses((prev) =>
      prev.map((c) =>
        c.class_id === cls.class_id ? { ...c, [field]: nextMode } : c
      )
    );
    try {
      const token = sessionStorage.getItem('token') || localStorage.getItem('token');
      const res = await fetch(
        `http://localhost:5000/api/classes/${encodeURIComponent(cls.class_id)}/lms/protection-settings`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ [field]: nextMode }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Failed to update material access setting');
      const studentGroup = field === 'online_material_access' ? 'Online students' : 'Physical students';
      const modeLabel =
        nextMode === 'download'
          ? 'View & Download'
          : nextMode === 'view'
            ? 'View Only'
            : 'Disabled (No View / Download)';
      setSnackbar({
        open: true,
        message: `${studentGroup} post-purchase access set to "${modeLabel}" for ${cls.class_name || cls.subject}.`,
        severity: 'success',
      });
    } catch (err) {
      setClasses((prev) =>
        prev.map((c) =>
          c.class_id === cls.class_id ? { ...c, [field]: previousVal } : c
        )
      );
      setSnackbar({
        open: true,
        message: err.message || 'Failed to update material access setting',
        severity: 'error',
      });
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3, backgroundColor: darkMode ? '#121212' : '#f5f5f5', minHeight: '100vh' }}>
        <Typography variant="h4" sx={{ color: darkMode ? '#fff' : '#2c3e50', mb: 3, fontWeight: 600 }}>
          My Classes
        </Typography>
        <Alert 
          severity="error" 
          sx={{ 
            mb: 2,
            '& .MuiAlert-message': {
              fontSize: '1rem'
            }
          }}
          action={
            <Button 
              color="inherit" 
              size="small" 
              onClick={() => {
                setError(null);
                fetchClasses();
              }}
            >
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
        {error.includes('Authentication') && (
          <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a', mt: 1 }}>
            Redirecting to login page...
          </Typography>
        )}
      </Box>
    );
  }

  return (
    <Box sx={{ px: { xs: 2, md: 3 }, pb: 3 }}>
      {/* Header - Matches Super Admin & Sub Admin */}
      <Fade in={true} timeout={400}>
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            justifyContent: 'space-between',
            alignItems: { xs: 'stretch', sm: 'center' },
            mb: 3,
            p: { xs: 2.5, sm: 3 },
            backgroundColor: 'var(--org-card-bg, #FFFFFF)',
            borderRadius: '16px',
            border: '1px solid var(--org-card-border, #E2E8F0)',
            boxShadow: darkMode
              ? '0 8px 24px rgba(0, 0, 0, 0.28)'
              : '0 4px 20px rgba(15, 23, 42, 0.05)',
            gap: 2,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar
              sx={{
                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                width: { xs: 48, sm: 54 },
                height: { xs: 48, sm: 54 },
                borderRadius: '14px',
                boxShadow: '0 8px 20px var(--org-primary-shadow, rgba(79, 70, 229, 0.3))',
              }}
            >
              <SchoolIcon sx={{ color: 'var(--org-primary-text, #FFFFFF)', fontSize: { xs: 24, sm: 28 } }} />
            </Avatar>
            <Box>
              <Typography
                variant="h4"
                sx={{
                  fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                  color: darkMode ? '#F8FAFC' : '#0F172A',
                  fontWeight: 800,
                  mb: 0.5,
                  fontSize: { xs: '1.4rem', sm: '1.75rem', md: '2rem' },
                }}
              >
                My Classes
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: darkMode ? '#94A3B8' : '#64748B',
                  fontSize: { xs: '0.875rem', sm: '0.95rem' },
                }}
              >
                Manage your assigned classes, materials, live sessions, and students
              </Typography>
            </Box>
          </Box>
        </Box>
      </Fade>
      
      {/* Search & Filter Bar - Matches Super Admin Class Management */}
      {classes.length > 0 && (
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2, sm: 2.5 },
            mb: 3,
            backgroundColor: 'var(--org-card-bg, #FFFFFF)',
            borderRadius: '16px',
            border: '1px solid var(--org-card-border, #E2E8F0)',
            boxShadow: darkMode
              ? '0 8px 24px rgba(0, 0, 0, 0.28)'
              : '0 4px 20px rgba(15, 23, 42, 0.05)',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <SearchIcon sx={{ fontSize: 19, color: 'var(--org-primary, #4F46E5)' }} />
            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A', fontSize: '0.95rem' }}
            >
              Search Classes
            </Typography>
          </Box>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={8} md={9}>
              <TextField
                fullWidth
                size="small"
                placeholder="Search by class name, ID, class type, or subject..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon sx={{ fontSize: 18, color: darkMode ? '#64748B' : '#94A3B8' }} />
                    </InputAdornment>
                  ),
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: '10px',
                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                    color: darkMode ? '#F8FAFC' : '#0F172A',
                  },
                }}
              />
            </Grid>
            <Grid item xs={12} sm={4} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>Status</InputLabel>
                <Select
                  label="Status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  sx={{
                    borderRadius: '10px',
                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                    color: darkMode ? '#F8FAFC' : '#0F172A',
                  }}
                >
                  <MenuItem value="all">All Statuses</MenuItem>
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="inactive">Inactive</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </Paper>
      )}

      {classes.length === 0 ? (
        <Fade in={true} timeout={400}>
          <Box sx={{
            textAlign: 'center',
            py: 8,
            backgroundColor: 'var(--org-card-bg, #FFFFFF)',
            borderRadius: '16px',
            border: '1px solid var(--org-card-border, #E2E8F0)',
            boxShadow: darkMode
              ? '0 8px 24px rgba(0, 0, 0, 0.28)'
              : '0 4px 20px rgba(15, 23, 42, 0.05)',
          }}>
            <SchoolIcon
              sx={{
                fontSize: 64,
                color: darkMode ? '#475569' : '#CBD5E1',
                mb: 2,
              }}
            />
            <Typography
              variant="h6"
              sx={{
                color: darkMode ? '#F8FAFC' : '#0F172A',
                mb: 0.75,
                fontWeight: 700,
              }}
            >
              No Classes Assigned
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: darkMode ? '#94A3B8' : '#64748B',
                mb: 3,
              }}
            >
              You don&apos;t have any classes assigned to you yet. Contact your administrator to get started.
            </Typography>
            <Button
              variant="contained"
              startIcon={<RefreshIcon />}
              onClick={fetchClasses}
              sx={{
                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                color: 'var(--org-primary-text, #FFFFFF)',
                borderRadius: '10px',
                px: 3,
                py: 1.1,
                textTransform: 'none',
                fontWeight: 700,
              }}
            >
              Refresh Classes
            </Button>
          </Box>
        </Fade>
      ) : (
        (() => {
          const q = searchQuery.trim().toLowerCase();
          const statusMatchedClasses = classes.filter((cls) => {
            if (statusFilter !== 'all' && String(cls.status || 'active').toLowerCase() !== statusFilter) {
              return false;
            }
            return true;
          });

          const availableTypes = [...new Set(statusMatchedClasses.map((c) => c.class_type).filter(Boolean))];

          const filteredClasses = statusMatchedClasses.filter((cls) => {
            if (selectedClassType !== 'all' && cls.class_type !== selectedClassType) {
              return false;
            }
            if (!q) return true;
            return [cls.class_id, cls.class_name, cls.subject, cls.teacher_name, cls.class_type, cls.al_year]
              .filter(Boolean)
              .join(' ')
              .toLowerCase()
              .includes(q);
          });

          if (filteredClasses.length === 0) {
            return (
              <Box
                sx={{
                  textAlign: 'center',
                  py: 6,
                  backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                  borderRadius: '16px',
                  border: '1px solid var(--org-card-border, #E2E8F0)',
                }}
              >
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                  No classes match your search
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                    setSelectedClassType('all');
                  }}
                  sx={{ mt: 1.5, borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}
                >
                  Clear Filters
                </Button>
              </Box>
            );
          }

          return (
            <Box>
              {availableTypes.length > 1 && (
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2.5 }}>
                  <Chip
                    label={`All Types (${statusMatchedClasses.length})`}
                    onClick={() => setSelectedClassType('all')}
                    color={selectedClassType === 'all' ? 'primary' : 'default'}
                    variant={selectedClassType === 'all' ? 'filled' : 'outlined'}
                    sx={{ fontWeight: 700, borderRadius: '10px' }}
                  />
                  {availableTypes.map((ct) => {
                    const count = statusMatchedClasses.filter((c) => c.class_type === ct).length;
                    return (
                      <Chip
                        key={ct}
                        label={`${ct} (${count})`}
                        onClick={() => setSelectedClassType(ct)}
                        color={selectedClassType === ct ? 'primary' : 'default'}
                        variant={selectedClassType === ct ? 'filled' : 'outlined'}
                        sx={{ fontWeight: 700, borderRadius: '10px' }}
                      />
                    );
                  })}
                </Box>
              )}

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    sm: 'repeat(2, 1fr)',
                    md: 'repeat(3, 1fr)',
                    lg: 'repeat(4, 1fr)',
                  },
                  gap: { xs: 2, sm: 2.5, md: 3 },
                  mt: 1,
                  pb: 3,
                }}
              >
                {filteredClasses.map((classItem) => (
                  <ClassCard
                    key={classItem.class_id}
                    classItem={classItem}
                    darkMode={darkMode}
                    onCardClick={(cls) => navigate(`${classesBasePath}/${encodeURIComponent(cls.class_id)}`)}
                    onAttendanceClick={(cls) => navigate(`${classesBasePath}/${encodeURIComponent(cls.class_id)}?tab=attendance`)}
                    onMaterialsClick={(cls) => navigate(`${classesBasePath}/${encodeURIComponent(cls.class_id)}?tab=materials`)}
                    onTogglePhysicalLive={handleTogglePhysicalLiveClasses}
                    onUpdateMaterialAccess={handleUpdateMaterialAccessPolicy}
                  />
                ))}
              </Box>
            </Box>
          );
        })()
      )}

      {/* Attendance Dialog */}
      <AttendanceDialog
        open={attendanceDialog}
        onClose={() => setAttendanceDialog(false)}
        classItem={selectedClass}
        darkMode={darkMode}
      />

      {/* Materials Dialog */}
      <MaterialsDialog
        open={materialsDialog}
        onClose={() => setMaterialsDialog(false)}
        classItem={selectedClass}
        darkMode={darkMode}
      />

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity={snackbar.severity}
          onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
          sx={{ borderRadius: '10px' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>

    </Box>
  );
};

export default TeacherAdminClasses; 