import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Typography,
  Box,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Alert,
  CircularProgress,
  FormControlLabel,
  Checkbox,
  FormGroup,
  Divider,
  Card,
  CardContent,
  IconButton
} from '@mui/material';
import {
  Close as CloseIcon,
  Room as RoomIcon,
  Notifications as NotificationsIcon,
  Send as SendIcon,
  CheckCircle as CheckCircleIcon
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import { useOrganization } from '../context/OrganizationContext';

const ClassroomAssignmentDialog = ({ open, onClose, classData, onAssign }) => {
  const { darkMode } = useThemeContext();
  const { settings: orgSettings } = useOrganization();
  const availableClassrooms = orgSettings.classrooms || [];
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formData, setFormData] = useState({
    classroomId: '',
    classroom: '',
    building: '',
    floor: '',
    capacity: '',
    equipment: [],
    notes: ''
  });

  const [notifications, setNotifications] = useState({
    students: true,
    teachers: true,
    teacherAdmins: true,
    message: ''
  });

  // Classrooms are managed globally in Organization Settings

  const equipmentOptions = [
    'Projector',
    'Whiteboard',
    'Air Conditioning',
    'Computers',
    'Audio System',
    'Video Conferencing',
    'Smart Board',
    'Microphone'
  ];

  useEffect(() => {
    if (open && classData) {
      const existingRoom = classData.classroom
        ? availableClassrooms.find(
            (room) =>
              room.id === classData.classroom ||
              room.name === classData.classroom
          )
        : null;

      setFormData({
        classroomId: existingRoom?.id || '',
        classroom: existingRoom?.name || classData.classroom || '',
        building: existingRoom?.building || classData.building || '',
        floor: existingRoom?.floor || classData.floor || '',
        capacity:
          existingRoom?.capacity != null
            ? String(existingRoom.capacity)
            : classData.capacity != null
              ? String(classData.capacity)
              : '',
        equipment: Array.isArray(classData.equipment) ? classData.equipment : [],
        notes: classData.classroom_notes || ''
      });
      setNotifications({
        students: true,
        teachers: true,
        teacherAdmins: true,
        message: ''
      });
      setError('');
      setSuccess('');
    }
  }, [open, classData, availableClassrooms]);

  const handleClassroomChange = (classroomId) => {
    const selectedClassroom = availableClassrooms.find(room => room.id === classroomId);
    if (selectedClassroom) {
      setFormData(prev => ({
        ...prev,
        classroomId: selectedClassroom.id,
        classroom: selectedClassroom.name,
        building: selectedClassroom.building || '',
        floor: selectedClassroom.floor || '',
        capacity: selectedClassroom.capacity != null ? String(selectedClassroom.capacity) : ''
      }));
    }
  };

  const handleEquipmentChange = (equipment) => {
    setFormData(prev => ({
      ...prev,
      equipment: prev.equipment.includes(equipment)
        ? prev.equipment.filter(item => item !== equipment)
        : [...prev.equipment, equipment]
    }));
  };

  const handleSubmit = async () => {
    if (!formData.classroom) {
      setError('Please select a classroom');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      
      // Prepare assignment data
      const assignmentData = {
        classId: classData.class_id || classData.id,
        className: classData.class_name,
        classroom: formData.classroom,
        building: formData.building,
        floor: formData.floor,
        capacity: formData.capacity,
        equipment: formData.equipment,
        notes: formData.notes,
        notifications: notifications
      };

      // Send assignment request
      const response = await fetch('http://localhost:5000/api/classroom-assignments/assign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(assignmentData)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to assign classroom');
      }

      const result = await response.json();
      
      setSuccess('Classroom assigned successfully! Notifications sent to all recipients.');
      
      // Call the onAssign callback
      if (onAssign) {
        onAssign(result);
      }

      // Close dialog after a short delay
      setTimeout(() => {
        onClose();
      }, 2000);

    } catch (error) {
      console.error('Error assigning classroom:', error);
      setError(error.message || 'Failed to assign classroom');
    } finally {
      setSaving(false);
    }
  };

  if (!classData) return null;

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
          <RoomIcon sx={{ color: 'var(--org-primary, #1976D2)', fontSize: 28 }} />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Assign Classroom
          </Typography>
        </Box>
        <IconButton onClick={onClose} sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ pt: 3 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        {success && (
          <Alert severity="success" sx={{ mb: 3 }}>
            {success}
          </Alert>
        )}

        {/* Class Information */}
        <Card sx={{
          backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
          border: `1px solid ${darkMode ? '#444' : '#e0e0e0'}`,
          mb: 3
        }}>
          <CardContent>
            <Typography variant="h6" sx={{ 
              fontWeight: 600, 
              color: 'var(--org-primary, #1976D2)',
              mb: 2,
              display: 'flex',
              alignItems: 'center',
              gap: 1
            }}>
              <CheckCircleIcon />
              Class Information
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#666' }}>
                  Class ID
                </Typography>
                <Typography variant="body1" sx={{ fontWeight: 600 }}>
                  {classData.class_id || classData.id}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#666' }}>
                  Class Name
                </Typography>
                <Typography variant="body1" sx={{ fontWeight: 600 }}>
                  {classData.class_name}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#666' }}>
                  Subject
                </Typography>
                <Typography variant="body1" sx={{ fontWeight: 600 }}>
                  {classData.subject}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#666' }}>
                  Teacher
                </Typography>
                <Typography variant="body1" sx={{ fontWeight: 600 }}>
                  {classData.teacher_name}
                </Typography>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        <Grid container spacing={3}>
          {/* Classroom Selection */}
          <Grid item xs={12} md={6}>
            <Typography variant="h6" sx={{ 
              fontWeight: 600, 
              color: darkMode ? '#ffffff' : '#2c3e50',
              mb: 2
            }}>
              Select Classroom
            </Typography>

            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>Classroom</InputLabel>
              <Select
                value={formData.classroomId}
                onChange={(e) => handleClassroomChange(e.target.value)}
                label="Classroom"
                sx={{
                  backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                  color: darkMode ? '#ffffff' : '#2c3e50',
                }}
              >
                {availableClassrooms.map((room) => (
                  <MenuItem key={room.id} value={room.id}>
                    {room.name} - {room.building} ({room.floor})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {formData.classroom && (
              <Card sx={{
                backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                border: `1px solid ${darkMode ? '#444' : '#e0e0e0'}`
              }}>
                <CardContent>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
                    Selected Classroom Details
                  </Typography>
                  <Grid container spacing={1}>
                    <Grid item xs={6}>
                      <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#666' }}>
                        Building:
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {formData.building}
                      </Typography>
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#666' }}>
                        Floor:
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {formData.floor}
                      </Typography>
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#666' }}>
                        Capacity:
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {formData.capacity} students
                      </Typography>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            )}
          </Grid>

          {/* Equipment and Notes */}
          <Grid item xs={12} md={6}>
            <Typography variant="h6" sx={{ 
              fontWeight: 600, 
              color: darkMode ? '#ffffff' : '#2c3e50',
              mb: 2
            }}>
              Equipment & Notes
            </Typography>

            <Typography variant="body2" sx={{ 
              color: darkMode ? '#b0b0b0' : '#666',
              mb: 1
            }}>
              Available Equipment:
            </Typography>
            <FormGroup sx={{ mb: 2 }}>
              <Grid container spacing={1}>
                {equipmentOptions.map((equipment) => (
                  <Grid item xs={6} key={equipment}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={formData.equipment.includes(equipment)}
                          onChange={() => handleEquipmentChange(equipment)}
                          sx={{
                            color: 'var(--org-primary, #1976D2)',
                            '&.Mui-checked': {
                              color: 'var(--org-primary, #1976D2)',
                            },
                          }}
                        />
                      }
                      label={equipment}
                      sx={{
                        '& .MuiFormControlLabel-label': {
                          fontSize: '0.875rem',
                          color: darkMode ? '#ffffff' : '#2c3e50',
                        }
                      }}
                    />
                  </Grid>
                ))}
              </Grid>
            </FormGroup>

            <TextField
              fullWidth
              multiline
              rows={3}
              label="Additional Notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Any additional notes about the classroom assignment..."
              sx={{
                '& .MuiOutlinedInput-root': {
                  backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                  color: darkMode ? '#ffffff' : '#2c3e50',
                }
              }}
            />
          </Grid>
        </Grid>

        <Divider sx={{ my: 3, borderColor: darkMode ? '#444' : '#e0e0e0' }} />

        {/* Notification Settings */}
        <Box>
          <Typography variant="h6" sx={{ 
            fontWeight: 600, 
            color: darkMode ? '#ffffff' : '#2c3e50',
            mb: 2,
            display: 'flex',
            alignItems: 'center',
            gap: 1
          }}>
            <NotificationsIcon sx={{ color: 'var(--org-primary, #1976D2)' }} />
            Send Notifications
          </Typography>

          <FormGroup sx={{ mb: 2 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={4}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={notifications.students}
                      onChange={(e) => setNotifications({
                        ...notifications,
                        students: e.target.checked
                      })}
                      sx={{
                        color: 'var(--org-primary, #1976D2)',
                        '&.Mui-checked': {
                          color: 'var(--org-primary, #1976D2)',
                        },
                      }}
                    />
                  }
                  label="Students"
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={notifications.teachers}
                      onChange={(e) => setNotifications({
                        ...notifications,
                        teachers: e.target.checked
                      })}
                      sx={{
                        color: 'var(--org-primary, #1976D2)',
                        '&.Mui-checked': {
                          color: 'var(--org-primary, #1976D2)',
                        },
                      }}
                    />
                  }
                  label="Teachers"
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={notifications.teacherAdmins}
                      onChange={(e) => setNotifications({
                        ...notifications,
                        teacherAdmins: e.target.checked
                      })}
                      sx={{
                        color: 'var(--org-primary, #1976D2)',
                        '&.Mui-checked': {
                          color: 'var(--org-primary, #1976D2)',
                        },
                      }}
                    />
                  }
                  label="Teacher Admins"
                />
              </Grid>
            </Grid>
          </FormGroup>

          <TextField
            fullWidth
            multiline
            rows={3}
            label="Notification Message"
            value={notifications.message}
            onChange={(e) => setNotifications({
              ...notifications,
              message: e.target.value
            })}
            placeholder="Custom message to include in the notification (optional)..."
            sx={{
              '& .MuiOutlinedInput-root': {
                backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                color: darkMode ? '#ffffff' : '#2c3e50',
              }
            }}
          />
        </Box>
      </DialogContent>

      <DialogActions sx={{
        borderTop: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'}`,
        p: 3,
        gap: 2
      }}>
        <Button
          onClick={onClose}
          variant="outlined"
          disabled={saving}
          sx={{
            borderRadius: 2,
            px: 3,
            py: 1.5,
            fontWeight: 600
          }}
        >
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          startIcon={saving ? <CircularProgress size={20} /> : <SendIcon />}
          disabled={saving || !formData.classroom}
          sx={{
            borderRadius: 2,
            px: 3,
            py: 1.5,
            fontWeight: 600,
            backgroundColor: 'var(--org-primary, #1976D2)',
            '&:hover': {
              backgroundColor: 'var(--org-primary-dark, #1565C0)',
            }
          }}
        >
          {saving ? 'Assigning...' : 'Assign Classroom & Send Notifications'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ClassroomAssignmentDialog; 