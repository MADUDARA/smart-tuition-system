import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Tooltip,
  Divider,
  Tabs,
  Tab,
  Fade,
  Zoom,
  Avatar,
  Badge
} from '@mui/material';
import {
  People as PeopleIcon,
  CalendarToday as CalendarIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  Schedule as ScheduleIcon,
  Edit as EditIcon,
  Refresh as RefreshIcon,
  TrendingUp as TrendingUpIcon,
  School as SchoolIcon,
  Assignment as AssignmentIcon,
  AccessTime as TimeIcon,
  GroupWork as GroupWorkIcon,
  QrCodeScanner as QrCodeScannerIcon,
  CardGiftcard as FreeCardIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import QRCodeScanner from '../../components/QRCodeScanner';
import MultiClassAttendanceTracker from '../../components/MultiClassAttendanceTracker';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import axios from 'axios';

const Attendance = () => {
  const { darkMode } = useThemeContext();
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState(null);
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [dateFilterMode, setDateFilterMode] = useState('all'); // 'all' (Last 30 Days) | 'date' (Specific Date)
  const [stats, setStats] = useState({});
  const [activeTab, setActiveTab] = useState(0);
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    fetchClasses();
  }, []);

  useEffect(() => {
    if (selectedClass) {
      fetchAttendance();
      fetchStats();
    }
  }, [selectedClass, selectedDate, dateFilterMode]);

  useRealtimeSync(
    ['attendance', 'students', 'enrollments', 'classes', 'payments', 'free_cards', 'qr', 'teacher_admins'],
    () => {
      fetchClasses({ silent: true });
      if (selectedClass) {
        fetchAttendance();
        fetchStats();
      }
    }
  );

  const fetchClasses = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const token = sessionStorage.getItem('token') || localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/classes/teacher-admin', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const list = Array.isArray(response.data) ? response.data : [];
      setClasses(list);
      setSelectedClass((prev) => {
        if (!prev && list.length > 0) return list[0];
        if (prev) {
          const updated = list.find((c) => c.class_id === prev.class_id);
          return updated || (list.length > 0 ? list[0] : null);
        }
        return null;
      });
    } catch (error) {
      if (!silent) setError('Failed to fetch classes');
      console.error('Error fetching classes:', error);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const fetchAttendance = async () => {
    try {
      const token = sessionStorage.getItem('token') || localStorage.getItem('token');
      const dateParam = dateFilterMode === 'all' ? 'all' : selectedDate;
      const response = await axios.get(`http://localhost:5000/api/attendance/class/${selectedClass.class_id}/${dateParam}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setAttendance(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error('Error fetching attendance:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const token = sessionStorage.getItem('token') || localStorage.getItem('token');
      const response = await axios.get(`http://localhost:5000/api/attendance/stats/${selectedClass.class_id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };



  const updateAttendanceStatus = async (attendanceId, status) => {
    try {
      const token = sessionStorage.getItem('token') || localStorage.getItem('token');
      await axios.put(`http://localhost:5000/api/attendance/${attendanceId}`, { status }, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      fetchAttendance();
      fetchStats();
    } catch (error) {
      console.error('Error updating attendance:', error);
    }
  };

  if (loading) {
    return (
      <Box sx={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '60vh',
        backgroundColor: darkMode ? '#121212' : '#f5f5f5'
      }}>
        <CircularProgress size={60} />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3, backgroundColor: darkMode ? '#121212' : '#f5f5f5', minHeight: '100vh' }}>
        <Alert severity="error" sx={{ maxWidth: 600, mx: 'auto' }}>{error}</Alert>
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
              <AssignmentIcon sx={{ color: 'var(--org-primary-text, #FFFFFF)', fontSize: { xs: 24, sm: 28 } }} />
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
                Attendance Management
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: darkMode ? '#94A3B8' : '#64748B',
                  fontSize: { xs: '0.875rem', sm: '0.95rem' },
                }}
              >
                Scan student permanent QR passes to verify payment month and track attendance
              </Typography>
            </Box>
          </Box>
          {selectedClass && (
            <Button
              variant="contained"
              startIcon={<QrCodeScannerIcon />}
              onClick={() => setScannerOpen(true)}
              sx={{
                borderRadius: '12px',
                px: 2.75,
                py: 1.2,
                textTransform: 'none',
                fontWeight: 700,
                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                boxShadow: '0 8px 20px var(--org-primary-shadow, rgba(79, 70, 229, 0.28))',
                whiteSpace: 'nowrap',
              }}
            >
              Scan Student QR
            </Button>
          )}
        </Box>
      </Fade>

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
                fontSize: 80, 
                color: darkMode ? '#555' : '#ddd',
                mb: 2 
              }} 
            />
            <Typography 
              variant="h5" 
              sx={{ 
                color: darkMode ? '#ffffff' : '#2c3e50',
                mb: 1,
                fontWeight: '600',
              }}
            >
              No Classes Assigned
            </Typography>
            <Typography 
              variant="body1" 
              sx={{ 
                color: darkMode ? '#b0b0b0' : '#546e7a',
              }}
            >
              No classes assigned to you yet. Contact your administrator to get started.
            </Typography>
          </Box>
        </Fade>
      ) : (
        <>
          {/* Top Mode Tabs: Daily Class QR Attendance vs Multi-Class Student Tracker */}
          <Box
            sx={{
              backgroundColor: 'var(--org-card-bg, #FFFFFF)',
              borderRadius: '16px',
              border: '1px solid var(--org-card-border, #E2E8F0)',
              boxShadow: darkMode
                ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                : '0 4px 20px rgba(15, 23, 42, 0.05)',
              px: 2,
              pt: 0.5,
              mb: 3,
            }}
          >
            <Tabs
              value={activeTab}
              onChange={(_, newValue) => setActiveTab(newValue)}
              variant="scrollable"
              scrollButtons="auto"
              sx={{
                '& .MuiTab-root': {
                  textTransform: 'none',
                  fontWeight: 700,
                  fontSize: '0.92rem',
                  color: darkMode ? '#94A3B8' : '#64748B',
                  minHeight: 52,
                },
                '& .Mui-selected': {
                  color: 'var(--org-primary, #4F46E5) !important',
                },
                '& .MuiTabs-indicator': {
                  backgroundColor: 'var(--org-primary, #4F46E5)',
                  height: 3,
                  borderRadius: '3px 3px 0 0',
                },
              }}
            >
              <Tab
                icon={<QrCodeScannerIcon sx={{ fontSize: 19 }} />}
                iconPosition="start"
                label="Daily Class Attendance & QR Scan"
              />
              <Tab
                icon={<GroupWorkIcon sx={{ fontSize: 19 }} />}
                iconPosition="start"
                label="Student Multi-Class Tracker (By Class Type)"
              />
            </Tabs>
          </Box>

          {activeTab === 1 ? (
            <MultiClassAttendanceTracker />
          ) : (
            <>
          {/* Class Selection */}
          <Fade in={true} timeout={400}>
            <Card
              elevation={0}
              sx={{
                mb: 3,
                backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                border: '1px solid var(--org-card-border, #E2E8F0)',
                borderRadius: '16px',
                boxShadow: darkMode
                  ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                  : '0 4px 20px rgba(15, 23, 42, 0.05)',
              }}
            >
              <CardContent sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box
                      sx={{
                        backgroundColor: '#1976d215',
                        borderRadius: '12px',
                        p: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <SchoolIcon sx={{ fontSize: 20, color: 'var(--org-primary, #1976D2)' }} />
                    </Box>
                    <Typography 
                      variant="h6" 
                      sx={{ 
                        color: darkMode ? '#ffffff' : '#2c3e50',
                        fontWeight: '600',
                      }}
                    >
                  Select Class for Attendance Management
                </Typography>
                  </Box>
                <Chip 
                  label={`${classes.length} Classes Available`}
                  color="primary"
                    sx={{
                      backgroundColor: 'var(--org-primary, #1976D2)',
                      color: '#ffffff',
                      fontWeight: '600',
                      fontSize: '0.85rem',
                    }}
                />
              </Box>
              
              {selectedClass && (
                  <Alert 
                    severity="info" 
                    sx={{ 
                      mb: 3,
                      backgroundColor: darkMode ? '#1976d220' : '#e3f2fd',
                      border: `1px solid ${darkMode ? '#1976d240' : 'var(--org-primary, #1976D2)'}`,
                      borderRadius: '12px',
                    }}
                  >
                  Currently managing attendance for: <strong>{selectedClass.class_name}</strong> ({selectedClass.subject})
                </Alert>
              )}
              
                <Grid container spacing={3}>
                  {classes.map((cls, index) => (
                  <Grid item xs={12} sm={6} md={4} lg={3} key={cls.class_id}>
                      <Zoom in={true} style={{ transitionDelay: `${index * 100}ms` }}>
                    <Card
                      sx={{
                        cursor: 'pointer',
                            background: selectedClass?.class_id === cls.class_id 
                              ? darkMode 
                                ? 'linear-gradient(135deg, var(--org-primary, #1976D2) 0%, var(--org-primary-dark, #1565C0) 100%)'
                                : 'linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%)'
                              : darkMode 
                                ? 'linear-gradient(135deg, #2a2a2a 0%, #3a3a3a 100%)'
                                : 'linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%)',
                        border: selectedClass?.class_id === cls.class_id 
                          ? '2px solid var(--org-primary, #1976D2)' 
                              : `1px solid ${darkMode ? '#444' : '#e0e0e0'}`,
                            borderRadius: '16px',
                            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                            position: 'relative',
                            overflow: 'hidden',
                        '&:hover': {
                              transform: 'translateY(-4px) scale(1.02)',
                              boxShadow: darkMode 
                                ? '0 8px 24px rgba(0,0,0,0.4)'
                                : '0 8px 24px rgba(0,0,0,0.15)',
                        }
                      }}
                      onClick={() => setSelectedClass(cls)}
                    >
                          {selectedClass?.class_id === cls.class_id && (
                            <Box
                              sx={{
                                position: 'absolute',
                                top: 0,
                                right: 0,
                                width: '60px',
                                height: '60px',
                                background: 'linear-gradient(135deg, #4caf5020, #4caf5010)',
                                borderRadius: '0 16px 0 60px',
                              }}
                            />
                          )}
                          <CardContent sx={{ position: 'relative', zIndex: 1, p: 2.5 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                              <Typography 
                                variant="h6" 
                                sx={{ 
                                  color: selectedClass?.class_id === cls.class_id && !darkMode 
                                    ? 'var(--org-primary, #1976D2)' 
                                    : darkMode ? '#ffffff' : '#2c3e50',
                                  fontWeight: '700',
                                  fontSize: '1rem',
                                }}
                              >
                                {cls.class_name}
                              </Typography>
                              {selectedClass?.class_id === cls.class_id && (
                                <CheckCircleIcon 
                                  sx={{ 
                                    color: '#4caf50',
                                    fontSize: 24,
                                  }} 
                                />
                          )}
                        </Box>
                            <Typography 
                              variant="body2" 
                              sx={{ 
                                color: selectedClass?.class_id === cls.class_id && !darkMode 
                                  ? 'var(--org-primary, #1976D2)' 
                                  : darkMode ? '#b0b0b0' : '#546e7a', 
                                mb: 2,
                                fontSize: '0.85rem',
                              }}
                            >
                          {cls.subject} • {cls.class_type}
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                          <Chip 
                            label={cls.class_type} 
                            size="small" 
                                sx={{
                                  backgroundColor: '#ff980215',
                                  color: '#ff9802',
                                  border: `1px solid #ff980240`,
                                  fontWeight: '500',
                                  fontSize: '0.75rem',
                                }}
                          />
                          <Chip 
                            label={`A/L ${cls.al_year}`}
                            size="small" 
                                sx={{
                                  backgroundColor: '#9c27b015',
                                  color: '#9c27b0',
                                  border: `1px solid #9c27b040`,
                                  fontWeight: '500',
                                  fontSize: '0.75rem',
                                }}
                          />
                        </Box>
                      </CardContent>
                    </Card>
                      </Zoom>
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>
          </Fade>

          {selectedClass && (
            <>
              {/* Date Selection and Actions */}
              <Fade in={true} timeout={400}>
                <Card
                  elevation={0}
                  sx={{
                    mb: 3,
                    backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                    border: '1px solid var(--org-card-border, #E2E8F0)',
                    borderRadius: '16px',
                    boxShadow: darkMode
                      ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                      : '0 4px 20px rgba(15, 23, 42, 0.05)',
                  }}
                >
                  <CardContent sx={{ p: 3 }}>
                                         <Box sx={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', mb: 3 }}>
                       <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                         <Box
                           sx={{
                             backgroundColor: '#4caf5015',
                             borderRadius: '12px',
                             p: 1,
                             display: 'flex',
                             alignItems: 'center',
                             justifyContent: 'center',
                           }}
                         >
                           <CalendarIcon sx={{ fontSize: 20, color: '#4caf50' }} />
                         </Box>
                         <Typography 
                           variant="h6" 
                           sx={{ 
                             color: darkMode ? '#ffffff' : '#2c3e50',
                             fontWeight: '600',
                           }}
                         >
                      {selectedClass.class_name} - Attendance
                    </Typography>
                       </Box>
                  </Box>
                  
                  <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Button
                      variant={dateFilterMode === 'all' ? 'contained' : 'outlined'}
                      onClick={() => setDateFilterMode('all')}
                      sx={{
                        borderRadius: '12px',
                        px: 2,
                        py: 0.9,
                        textTransform: 'none',
                        fontWeight: 700,
                      }}
                    >
                      Last 30 Days ({stats?.summary?.total || 0})
                    </Button>
                    <TextField
                      type="date"
                      value={selectedDate}
                      onChange={(e) => {
                        setSelectedDate(e.target.value);
                        setDateFilterMode('date');
                      }}
                      label="Filter by Date"
                      variant="outlined"
                      size="small"
                        sx={{
                          '& .MuiOutlinedInput-root': {
                            backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                            borderRadius: '12px',
                            '& fieldset': {
                              borderColor: darkMode ? '#444' : '#e0e0e0',
                            },
                            '&:hover fieldset': {
                              borderColor: darkMode ? '#666' : '#c0c0c0',
                            },
                            '&.Mui-focused fieldset': {
                              borderColor: 'var(--org-primary, #1976D2)',
                              borderWidth: '2px',
                            },
                          },
                          '& .MuiInputLabel-root': {
                            color: darkMode ? '#b0b0b0' : '#546e7a',
                          },
                          '& .MuiInputBase-input': {
                            color: darkMode ? '#ffffff' : '#2c3e50',
                          },
                        }}
                    />
                    <Button
                      variant="contained"
                      startIcon={<QrCodeScannerIcon />}
                      onClick={() => setScannerOpen(true)}
                      sx={{
                        borderRadius: '12px',
                        px: 2.5,
                        py: 0.95,
                        textTransform: 'none',
                        fontWeight: 700,
                        background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                      }}
                    >
                      Scan QR & Check Payment
                    </Button>
                    <Button
                      variant="outlined"
                      startIcon={<RefreshIcon />}
                      onClick={() => {
                        fetchAttendance();
                        fetchStats();
                      }}
                        sx={{
                          borderColor: '#4caf50',
                          color: '#4caf50',
                          borderRadius: '12px',
                          px: 3,
                          textTransform: 'none',
                          fontWeight: '600',
                          '&:hover': {
                            borderColor: '#45a049',
                            backgroundColor: '#4caf5010',
                            transform: 'scale(1.05)',
                          },
                          transition: 'all 0.2s ease',
                        }}
                    >
                      Refresh
                    </Button>
                  </Box>
                </CardContent>
              </Card>
              </Fade>

              {/* Enhanced Statistics */}
              {stats.summary && (
                <Fade in={true} timeout={1000}>
                  <Card sx={{ 
                    mb: 4, 
                    background: darkMode 
                      ? 'linear-gradient(135deg, #1a1a1a 0%, #242424 100%)'
                      : 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
                    border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                    borderRadius: '20px',
                    boxShadow: darkMode 
                      ? '0 4px 20px rgba(0,0,0,0.3)'
                      : '0 4px 20px rgba(0,0,0,0.1)',
                  }}>
                    <CardContent sx={{ p: 3 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
                        <Box
                          sx={{
                            backgroundColor: '#ff980215',
                            borderRadius: '12px',
                            p: 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <TrendingUpIcon sx={{ fontSize: 20, color: '#ff9802' }} />
                        </Box>
                        <Typography 
                          variant="h6" 
                          sx={{ 
                            color: darkMode ? '#ffffff' : '#2c3e50',
                            fontWeight: '600',
                          }}
                        >
                      Attendance Statistics (Last 30 Days)
                    </Typography>
                      </Box>
                      <Grid container spacing={4}>
                      <Grid item xs={12} sm={6} md={3}>
                          <Zoom in={true} style={{ transitionDelay: '100ms' }}>
                            <Box sx={{ 
                              textAlign: 'center',
                              p: 2,
                              backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                              borderRadius: '16px',
                              border: `1px solid ${darkMode ? '#444' : '#e0e0e0'}`,
                            }}>
                              <Typography variant="h3" sx={{ color: 'var(--org-primary, #1976D2)', fontWeight: 'bold', mb: 1 }}>
                            {stats.summary.total}
                          </Typography>
                          <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                            Total Records
                          </Typography>
                        </Box>
                          </Zoom>
                      </Grid>
                      <Grid item xs={12} sm={6} md={3}>
                          <Zoom in={true} style={{ transitionDelay: '200ms' }}>
                            <Box sx={{ 
                              textAlign: 'center',
                              p: 2,
                              backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                              borderRadius: '16px',
                              border: `1px solid ${darkMode ? '#444' : '#e0e0e0'}`,
                            }}>
                              <Typography variant="h3" sx={{ color: '#4caf50', fontWeight: 'bold', mb: 1 }}>
                            {stats.summary.present}
                          </Typography>
                          <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                            Present
                          </Typography>
                        </Box>
                          </Zoom>
                      </Grid>
                      <Grid item xs={12} sm={6} md={3}>
                          <Zoom in={true} style={{ transitionDelay: '300ms' }}>
                            <Box sx={{ 
                              textAlign: 'center',
                              p: 2,
                              backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                              borderRadius: '16px',
                              border: `1px solid ${darkMode ? '#444' : '#e0e0e0'}`,
                            }}>
                              <Typography variant="h3" sx={{ color: '#ff9800', fontWeight: 'bold', mb: 1 }}>
                            {stats.summary.absent}
                          </Typography>
                          <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                            Absent
                          </Typography>
                        </Box>
                          </Zoom>
                      </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                          <Zoom in={true} style={{ transitionDelay: '400ms' }}>
                            <Box sx={{ 
                              textAlign: 'center',
                              p: 2,
                              backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                              borderRadius: '16px',
                              border: `1px solid ${darkMode ? '#444' : '#e0e0e0'}`,
                            }}>
                              <Typography variant="h3" sx={{ color: '#9c27b0', fontWeight: 'bold', mb: 1 }}>
                                {Math.round((stats.summary.present / stats.summary.total) * 100) || 0}%
                      </Typography>
                      <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                                Attendance Rate
                      </Typography>
                    </Box>
                          </Zoom>
                        </Grid>
                      </Grid>
                  </CardContent>
                </Card>
                </Fade>
              )}

              {/* Attendance Table - Matches Super Admin Table Style */}
              <Fade in={true} timeout={400}>
                <Card
                  elevation={0}
                  sx={{
                    backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                    border: '1px solid var(--org-card-border, #E2E8F0)',
                    borderRadius: '16px',
                    boxShadow: darkMode
                      ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                      : '0 4px 20px rgba(15, 23, 42, 0.05)',
                    overflow: 'hidden',
                  }}
                >
                  <CardContent sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2.5 }}>
                      <PeopleIcon sx={{ fontSize: 20, color: 'var(--org-primary, #4F46E5)' }} />
                      <Typography
                        variant="subtitle1"
                        sx={{
                          color: darkMode ? '#F8FAFC' : '#0F172A',
                          fontWeight: 700,
                        }}
                      >
                        {dateFilterMode === 'all'
                          ? `Attendance Records — Last 30 Days (${attendance.length})`
                          : `Attendance Records — ${new Date(selectedDate + 'T00:00:00').toLocaleDateString()} (${attendance.length})`}
                      </Typography>
                    </Box>

                    <TableContainer
                      component={Paper}
                      elevation={0}
                      sx={{
                        backgroundColor: 'transparent',
                        borderRadius: '12px',
                        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                        overflow: 'hidden',
                      }}
                    >
                    <Table>
                      <TableHead>
                          <TableRow sx={{ backgroundColor: darkMode ? '#0F172A' : '#F8FAFC' }}>
                            <TableCell sx={{
                              color: darkMode ? '#94A3B8' : '#475569',
                              fontWeight: 700,
                              fontSize: '0.75rem',
                              textTransform: 'uppercase',
                              letterSpacing: '0.05em',
                              py: 1.75,
                              borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                            }}>
                            Student Name
                          </TableCell>
                            <TableCell sx={{
                              color: darkMode ? '#94A3B8' : '#475569',
                              fontWeight: 700,
                              fontSize: '0.75rem',
                              textTransform: 'uppercase',
                              letterSpacing: '0.05em',
                              py: 1.75,
                              borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                            }}>
                            Date
                          </TableCell>
                            <TableCell sx={{
                              color: darkMode ? '#94A3B8' : '#475569',
                              fontWeight: 700,
                              fontSize: '0.75rem',
                              textTransform: 'uppercase',
                              letterSpacing: '0.05em',
                              py: 1.75,
                              borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                            }}>
                            Payment Month
                          </TableCell>
                            <TableCell sx={{
                              color: darkMode ? '#94A3B8' : '#475569',
                              fontWeight: 700,
                              fontSize: '0.75rem',
                              textTransform: 'uppercase',
                              letterSpacing: '0.05em',
                              py: 1.75,
                              borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                            }}>
                            Status
                          </TableCell>
                            <TableCell sx={{
                              color: darkMode ? '#94A3B8' : '#475569',
                              fontWeight: 700,
                              fontSize: '0.75rem',
                              textTransform: 'uppercase',
                              letterSpacing: '0.05em',
                              py: 1.75,
                              borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                            }}>
                            Check-in Time
                          </TableCell>
                            <TableCell sx={{
                              color: darkMode ? '#94A3B8' : '#475569',
                              fontWeight: 700,
                              fontSize: '0.75rem',
                              textTransform: 'uppercase',
                              letterSpacing: '0.05em',
                              py: 1.75,
                              borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                            }}>
                            Actions
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {attendance.length === 0 ? (
                          <TableRow>
                              <TableCell colSpan={6} sx={{ textAlign: 'center', py: 8 }}>
                                <Box sx={{ 
                                  display: 'flex', 
                                  flexDirection: 'column', 
                                  alignItems: 'center',
                                  gap: 2,
                                }}>
                                  <PeopleIcon 
                                    sx={{ 
                                      fontSize: 60, 
                                      color: darkMode ? '#555' : '#ddd',
                                    }} 
                                  />
                                  <Typography 
                                    variant="h6" 
                                    sx={{ 
                                      color: darkMode ? '#ffffff' : '#2c3e50',
                                      fontWeight: '600',
                                    }}
                                  >
                                    No Attendance Records
                                  </Typography>
                                  <Typography 
                                    variant="body2" 
                                    sx={{ 
                                      color: darkMode ? '#b0b0b0' : '#546e7a',
                                    }}
                                  >
                                    {dateFilterMode === 'date'
                                      ? 'No attendance records found for this date'
                                      : 'No attendance records found in the last 30 days'}
                                  </Typography>
                                  {dateFilterMode === 'date' && (stats?.summary?.total || 0) > 0 && (
                                    <Button
                                      variant="outlined"
                                      size="small"
                                      onClick={() => setDateFilterMode('all')}
                                      sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                                    >
                                      Show All Last 30 Days ({stats.summary.total})
                                    </Button>
                                  )}
                                </Box>
                            </TableCell>
                          </TableRow>
                        ) : (
                            attendance.map((record, index) => (
                              <TableRow 
                                key={record.id}
                                sx={{
                                  backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                                  '&:hover': {
                                    backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                                    transform: 'scale(1.01)',
                                    transition: 'all 0.2s ease',
                                  },
                                  borderBottom: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                                }}
                              >
                                <TableCell sx={{ 
                                  color: darkMode ? '#ffffff' : '#2c3e50',
                                  py: 2,
                                  fontSize: '0.9rem',
                                  fontWeight: '500',
                                }}>
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <Avatar
                                      sx={{
                                        width: 32,
                                        height: 32,
                                        backgroundColor: darkMode ? '#3d3d3d' : '#e3f2fd',
                                        color: darkMode ? '#ffffff' : 'var(--org-primary, #1976D2)',
                                        fontSize: '0.8rem',
                                        fontWeight: '600',
                                      }}
                                    >
                                      {(record.student?.name || 'U').charAt(0).toUpperCase()}
                                    </Avatar>
                                    <Typography>{String(record.student?.name || 'Unknown Student')}</Typography>
                                  </Box>
                              </TableCell>
                                <TableCell sx={{ color: darkMode ? '#CBD5E1' : '#334155', py: 2, fontWeight: 600 }}>
                                  {record.attendance_date
                                    ? new Date(record.attendance_date).toLocaleDateString('en-US', {
                                        year: 'numeric',
                                        month: 'short',
                                        day: 'numeric',
                                      })
                                    : '-'}
                                </TableCell>
                                <TableCell sx={{ py: 2 }}>
                                  {record.payment_status === 'free_card' ? (
                                    <Chip
                                      size="small"
                                      icon={<FreeCardIcon sx={{ fontSize: '15px !important' }} />}
                                      label="Free Card"
                                      sx={{
                                        fontWeight: 700,
                                        fontSize: '0.74rem',
                                        backgroundColor: darkMode ? 'rgba(124, 58, 237, 0.24)' : '#EDE9FE',
                                        color: darkMode ? '#C4B5FD' : '#6D28D9',
                                        '& .MuiChip-icon': { color: 'inherit' },
                                      }}
                                    />
                                  ) : record.payment_status === 'paid' ? (
                                    <Chip
                                      size="small"
                                      icon={<CheckCircleIcon sx={{ fontSize: '15px !important' }} />}
                                      label={`Paid • ${record.target_month_label || ''}`}
                                      sx={{
                                        fontWeight: 700,
                                        fontSize: '0.74rem',
                                        backgroundColor: darkMode ? 'rgba(22, 163, 74, 0.24)' : '#DCFCE7',
                                        color: darkMode ? '#86EFAC' : '#15803D',
                                        '& .MuiChip-icon': { color: 'inherit' },
                                      }}
                                    />
                                  ) : (
                                    <Chip
                                      size="small"
                                      icon={<CancelIcon sx={{ fontSize: '15px !important' }} />}
                                      label={`Unpaid • ${record.target_month_label || ''}`}
                                      sx={{
                                        fontWeight: 700,
                                        fontSize: '0.74rem',
                                        backgroundColor: darkMode ? 'rgba(220, 38, 38, 0.2)' : '#FEE2E2',
                                        color: darkMode ? '#FCA5A5' : '#B91C1C',
                                        '& .MuiChip-icon': { color: 'inherit' },
                                      }}
                                    />
                                  )}
                                </TableCell>
                                <TableCell sx={{ py: 2 }}>
                                <Chip
                                    label={String(record.status ? record.status.charAt(0).toUpperCase() + record.status.slice(1) : 'Unknown')}
                                    sx={{
                                      backgroundColor: 
                                        record.status === 'present' ? '#4caf5015' :
                                        record.status === 'late' ? '#ff980215' :
                                        record.status === 'absent' ? '#f4433615' : '#e0e0e015',
                                      color: 
                                        record.status === 'present' ? '#4caf50' :
                                        record.status === 'late' ? '#ff9802' :
                                        record.status === 'absent' ? '#f44336' : '#757575',
                                      border: `1px solid ${
                                        record.status === 'present' ? '#4caf5040' :
                                        record.status === 'late' ? '#ff980240' :
                                        record.status === 'absent' ? '#f4433640' : '#e0e0e040'
                                      }`,
                                      fontWeight: '600',
                                      fontSize: '0.8rem',
                                      minWidth: '80px',
                                    }}
                                />
                              </TableCell>
                                <TableCell sx={{ 
                                  color: darkMode ? '#ffffff' : '#2c3e50',
                                  py: 2,
                                  fontSize: '0.9rem',
                                }}>
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <TimeIcon sx={{ fontSize: 16, color: darkMode ? '#b0b0b0' : '#546e7a' }} />
                                {record.check_in_time ? 
                                  new Date(record.check_in_time).toLocaleTimeString() : 
                                      <Typography 
                                        variant="body2" 
                                        sx={{ 
                                          color: darkMode ? '#888' : '#999',
                                          fontStyle: 'italic',
                                        }}
                                      >
                                        Not checked in
                                      </Typography>
                                }
                                  </Box>
                              </TableCell>
                                <TableCell sx={{ py: 2 }}>
                                <Box sx={{ display: 'flex', gap: 1 }}>
                                    <Tooltip title="Mark Present" arrow>
                                  <IconButton
                                    size="small"
                                    onClick={() => updateAttendanceStatus(record.id, 'present')}
                                        sx={{
                                          backgroundColor: '#4caf5015',
                                          color: '#4caf50',
                                          border: `1px solid #4caf5040`,
                                          borderRadius: '8px',
                                          '&:hover': {
                                            backgroundColor: '#4caf5025',
                                            transform: 'scale(1.1)',
                                          },
                                          transition: 'all 0.2s ease',
                                        }}
                                  >
                                        <CheckCircleIcon sx={{ fontSize: 18 }} />
                                  </IconButton>
                                    </Tooltip>
                                    <Tooltip title="Mark Late" arrow>
                                  <IconButton
                                    size="small"
                                    onClick={() => updateAttendanceStatus(record.id, 'late')}
                                        sx={{
                                          backgroundColor: '#ff980215',
                                          color: '#ff9802',
                                          border: `1px solid #ff980240`,
                                          borderRadius: '8px',
                                          '&:hover': {
                                            backgroundColor: '#ff980225',
                                            transform: 'scale(1.1)',
                                          },
                                          transition: 'all 0.2s ease',
                                        }}
                                  >
                                        <ScheduleIcon sx={{ fontSize: 18 }} />
                                  </IconButton>
                                    </Tooltip>
                                    <Tooltip title="Mark Absent" arrow>
                                  <IconButton
                                    size="small"
                                    onClick={() => updateAttendanceStatus(record.id, 'absent')}
                                        sx={{
                                          backgroundColor: '#f4433615',
                                          color: '#f44336',
                                          border: `1px solid #f4433640`,
                                          borderRadius: '8px',
                                          '&:hover': {
                                            backgroundColor: '#f4433625',
                                            transform: 'scale(1.1)',
                                          },
                                          transition: 'all 0.2s ease',
                                        }}
                                  >
                                        <CancelIcon sx={{ fontSize: 18 }} />
                                  </IconButton>
                                    </Tooltip>
                                </Box>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </CardContent>
              </Card>
              </Fade>
            </>
          )}
            </>
          )}
        </>
      )}

      {/* Live QR Scanner Modal with Payment-Month Identification */}
      <QRCodeScanner
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        classId={selectedClass?.class_id}
        className={selectedClass?.class_name}
        classes={classes}
        onClassChange={(cls) => setSelectedClass(cls)}
        selectedDate={selectedDate}
        onAttendanceMarked={() => {
          fetchAttendance();
          fetchStats();
        }}
      />
    </Box>
  );
};

export default Attendance; 