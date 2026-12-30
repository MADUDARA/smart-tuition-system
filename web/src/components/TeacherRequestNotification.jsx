import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Chip,
  Avatar,
  TextField,
  Alert,
  IconButton,
  Card,
  CardContent,
  Grid
} from '@mui/material';
import {
  CheckCircle as ApproveIcon,
  Cancel as RejectIcon,
  Close as CloseIcon,
  Person as PersonIcon,
  Email as EmailIcon,
  Phone as PhoneIcon,
  LocationOn as LocationIcon,
  School as SchoolIcon,
  Work as WorkIcon
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';

const TeacherRequestNotification = ({ open, request, onClose, onApprove, onReject }) => {
  const { darkMode } = useThemeContext();
  const [adminResponse, setAdminResponse] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setAdminResponse('');
    }
  }, [open]);

  const handleApprove = async () => {
    setLoading(true);
    try {
      await onApprove(request, adminResponse);
      onClose();
    } catch (error) {
      console.error('Error approving request:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    setLoading(true);
    try {
      await onReject(request, adminResponse);
      onClose();
    } catch (error) {
      console.error('Error rejecting request:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!request) return null;

  const { teacherData, requesterName, requesterEmail, timestamp } = request;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
          color: darkMode ? '#ffffff' : '#2c3e50',
          borderRadius: 3,
          boxShadow: darkMode 
            ? '0 24px 48px rgba(0, 0, 0, 0.4)'
            : '0 24px 48px rgba(0, 0, 0, 0.15)',
        }
      }}
    >
      <DialogTitle sx={{
        borderBottom: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'}`,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        pb: 2
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <PersonIcon sx={{ color: 'var(--org-primary, #1976D2)', fontSize: 28 }} />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            New Teacher Request
          </Typography>
        </Box>
        <IconButton onClick={onClose} sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ pt: 3 }}>
        <Alert severity="info" sx={{ mb: 3 }}>
          <Typography variant="body2">
            <strong>{requesterName}</strong> ({requesterEmail}) has requested to add a new teacher.
          </Typography>
          <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>
            Requested at: {new Date(timestamp).toLocaleString()}
          </Typography>
        </Alert>

        <Grid container spacing={3}>
          {/* Teacher Information */}
          <Grid item xs={12} md={6}>
            <Card sx={{
              backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
              border: `1px solid ${darkMode ? '#444' : '#e0e0e0'}`
            }}>
              <CardContent>
                <Typography variant="h6" sx={{ mb: 2, color: 'var(--org-primary, #1976D2)', fontWeight: 600 }}>
                  Teacher Information
                </Typography>
                
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <Avatar sx={{ mr: 2, bgcolor: 'var(--org-primary, #1976D2)' }}>
                    {teacherData.name ? teacherData.name[0].toUpperCase() : 'T'}
                  </Avatar>
                  <Box>
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>
                      {teacherData.name}
                    </Typography>
                    <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#666' }}>
                      {teacherData.email}
                    </Typography>
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                  <PhoneIcon sx={{ mr: 1, fontSize: 18, color: '#666' }} />
                  <Typography variant="body2">{teacherData.phone}</Typography>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                  <LocationIcon sx={{ mr: 1, fontSize: 18, color: '#666' }} />
                  <Typography variant="body2">{teacherData.address}</Typography>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                  <SchoolIcon sx={{ mr: 1, fontSize: 18, color: '#666' }} />
                  <Typography variant="body2">{teacherData.qualification}</Typography>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <WorkIcon sx={{ mr: 1, fontSize: 18, color: '#666' }} />
                  <Typography variant="body2">{teacherData.experience} years experience</Typography>
                </Box>

                {teacherData.subjects && (
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="body2" sx={{ fontWeight: 500, mb: 1 }}>
                      Subjects:
                    </Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {Array.isArray(teacherData.subjects) ? (
                        teacherData.subjects.map((subject, index) => (
                          <Chip
                            key={index}
                            label={subject}
                            size="small"
                            color="primary"
                            variant="outlined"
                          />
                        ))
                      ) : (
                        <Chip
                          label={teacherData.subjects}
                          size="small"
                          color="primary"
                          variant="outlined"
                        />
                      )}
                    </Box>
                  </Box>
                )}

                {teacherData.description && (
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 500, mb: 1 }}>
                      Description:
                    </Typography>
                    <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#666' }}>
                      {teacherData.description}
                    </Typography>
                  </Box>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Response Section */}
          <Grid item xs={12} md={6}>
            <Card sx={{
              backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
              border: `1px solid ${darkMode ? '#444' : '#e0e0e0'}`
            }}>
              <CardContent>
                <Typography variant="h6" sx={{ mb: 2, color: 'var(--org-primary, #1976D2)', fontWeight: 600 }}>
                  Your Response
                </Typography>
                
                <TextField
                  fullWidth
                  multiline
                  rows={4}
                  label="Response Message (Optional)"
                  value={adminResponse}
                  onChange={(e) => setAdminResponse(e.target.value)}
                  placeholder="Add a message for the sub admin..."
                  sx={{
                    mb: 3,
                    '& .MuiOutlinedInput-root': {
                      backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                    }
                  }}
                />

                <Box sx={{ display: 'flex', gap: 2, flexDirection: 'column' }}>
                  <Button
                    fullWidth
                    variant="contained"
                    color="success"
                    startIcon={<ApproveIcon />}
                    onClick={handleApprove}
                    disabled={loading}
                    sx={{
                      py: 1.5,
                      backgroundColor: '#2e7d32',
                      '&:hover': {
                        backgroundColor: '#1b5e20',
                      }
                    }}
                  >
                    Approve Request
                  </Button>
                  
                  <Button
                    fullWidth
                    variant="contained"
                    color="error"
                    startIcon={<RejectIcon />}
                    onClick={handleReject}
                    disabled={loading}
                    sx={{
                      py: 1.5,
                      backgroundColor: '#d32f2f',
                      '&:hover': {
                        backgroundColor: '#c62828',
                      }
                    }}
                  >
                    Reject Request
                  </Button>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </DialogContent>
    </Dialog>
  );
};

export default TeacherRequestNotification; 