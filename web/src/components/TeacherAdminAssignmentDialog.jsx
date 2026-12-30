import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Avatar,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Divider,
  Alert,
  CircularProgress,
  TextField,
  FormHelperText
} from '@mui/material';
import {
  Close as CloseIcon,
  Person as PersonIcon,
  School as SchoolIcon,
  Assignment as AssignmentIcon,
  Delete as DeleteIcon,
  CheckCircle as CheckCircleIcon
} from '@mui/icons-material';
import { useTheme } from '@mui/material/styles';
import { useTheme as useThemeContext } from '../context/ThemeContext';

const TeacherAdminAssignmentDialog = ({ open, onClose, onAssignmentComplete }) => {
  const theme = useTheme();
  const { darkMode } = useThemeContext();
  
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  const [availableTeachers, setAvailableTeachers] = useState([]);
  const [teacherAdmins, setTeacherAdmins] = useState([]);
  const [currentAssignments, setCurrentAssignments] = useState([]);
  
  const [selectedTeacher, setSelectedTeacher] = useState('');
  const [selectedTeacherAdmin, setSelectedTeacherAdmin] = useState('');
  const [relationshipType, setRelationshipType] = useState('direct');

  useEffect(() => {
    if (open) {
      fetchData();
    }
  }, [open]);

  const fetchData = async () => {
    setLoading(true);
    setError('');
    
    try {
      // Fetch available teachers
      const teachersResponse = await fetch('http://localhost:5000/api/teacher-admin-assignments/available-teachers', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (!teachersResponse.ok) {
        throw new Error('Failed to fetch available teachers');
      }
      
      const teachersData = await teachersResponse.json();
      setAvailableTeachers(teachersData.availableTeachers);

      // Fetch teacher admins
      const adminsResponse = await fetch('http://localhost:5000/api/teacher-admin-assignments/available-teacher-admins', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (!adminsResponse.ok) {
        throw new Error('Failed to fetch teacher admins');
      }
      
      const adminsData = await adminsResponse.json();
      setTeacherAdmins(adminsData.teacherAdmins);

      // Fetch current assignments
      const assignmentsResponse = await fetch('http://localhost:5000/api/teacher-admin-assignments/all', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (!assignmentsResponse.ok) {
        throw new Error('Failed to fetch current assignments');
      }
      
      const assignmentsData = await assignmentsResponse.json();
      setCurrentAssignments(assignmentsData.assignments);

    } catch (error) {
      console.error('Error fetching data:', error);
      setError(error.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedTeacher || !selectedTeacherAdmin) {
      setError('Please select both a teacher and a teacher admin');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch('http://localhost:5000/api/teacher-admin-assignments/assign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          teacherId: selectedTeacher,
          teacherAdminId: selectedTeacherAdmin,
          relationshipType: relationshipType
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to assign teacher admin');
      }

      const result = await response.json();
      
      setSuccess('Teacher admin assigned successfully!');
      
      // Reset form
      setSelectedTeacher('');
      setSelectedTeacherAdmin('');
      setRelationshipType('direct');
      
      // Refresh data
      await fetchData();
      
      // Notify parent component
      if (onAssignmentComplete) {
        onAssignmentComplete(result);
      }

    } catch (error) {
      console.error('Error assigning teacher admin:', error);
      setError(error.message || 'Failed to assign teacher admin');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveAssignment = async (relationshipId) => {
    try {
      const response = await fetch(`http://localhost:5000/api/teacher-admin-assignments/remove/${relationshipId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to remove assignment');
      }

      setSuccess('Assignment removed successfully!');
      await fetchData();

    } catch (error) {
      console.error('Error removing assignment:', error);
      setError(error.message || 'Failed to remove assignment');
    }
  };

  const handleClose = () => {
    setError('');
    setSuccess('');
    setSelectedTeacher('');
    setSelectedTeacherAdmin('');
    setRelationshipType('direct');
    onClose();
  };

  return (
    <Dialog 
      open={open} 
      onClose={handleClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          backgroundColor: darkMode ? '#1e1e1e' : '#ffffff',
          color: darkMode ? '#ffffff' : '#000000',
          borderRadius: 2,
          minHeight: '60vh'
        }
      }}
    >
      <DialogTitle sx={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        borderBottom: 1,
        borderColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)',
        pb: 2
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AssignmentIcon sx={{ color: 'var(--org-primary, #1976D2)' }} />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Teacher Admin Assignment
          </Typography>
        </Box>
        <IconButton onClick={handleClose} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ pt: 3 }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 200 }}>
            <CircularProgress />
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* Error/Success Messages */}
            {error && (
              <Alert severity="error" onClose={() => setError('')}>
                {error}
              </Alert>
            )}
            
            {success && (
              <Alert severity="success" onClose={() => setSuccess('')}>
                {success}
              </Alert>
            )}

            {/* Assignment Form */}
            <Box sx={{ 
              p: 2, 
              border: 1, 
              borderColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)',
              borderRadius: 1,
              backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)'
            }}>
              <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <PersonIcon sx={{ color: 'var(--org-primary, #1976D2)' }} />
                Assign Teacher Admin
              </Typography>

              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <FormControl sx={{ minWidth: 200, flex: 1 }}>
                  <InputLabel>Select Teacher</InputLabel>
                  <Select
                    value={selectedTeacher}
                    onChange={(e) => setSelectedTeacher(e.target.value)}
                    label="Select Teacher"
                  >
                    {availableTeachers.map((teacher) => (
                      <MenuItem key={teacher.id} value={teacher.id}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Avatar sx={{ width: 24, height: 24, fontSize: '0.75rem' }}>
                            {teacher.name.charAt(0)}
                          </Avatar>
                          <Box>
                            <Typography variant="body2">{teacher.name}</Typography>
                            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                              {teacher.subjects}
                            </Typography>
                          </Box>
                        </Box>
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl sx={{ minWidth: 200, flex: 1 }}>
                  <InputLabel>Select Teacher Admin</InputLabel>
                  <Select
                    value={selectedTeacherAdmin}
                    onChange={(e) => setSelectedTeacherAdmin(e.target.value)}
                    label="Select Teacher Admin"
                  >
                    {teacherAdmins.map((admin) => (
                      <MenuItem key={admin.id} value={admin.id}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Avatar sx={{ width: 24, height: 24, fontSize: '0.75rem' }}>
                            {admin.name.charAt(0)}
                          </Avatar>
                          <Box>
                            <Typography variant="body2">{admin.name}</Typography>
                            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                              {admin.specialization}
                            </Typography>
                          </Box>
                        </Box>
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl sx={{ minWidth: 150 }}>
                  <InputLabel>Relationship Type</InputLabel>
                  <Select
                    value={relationshipType}
                    onChange={(e) => setRelationshipType(e.target.value)}
                    label="Relationship Type"
                  >
                    <MenuItem value="direct">Direct</MenuItem>
                    <MenuItem value="indirect">Indirect</MenuItem>
                  </Select>
                  <FormHelperText>
                    Direct: Direct management, Indirect: Through classes
                  </FormHelperText>
                </FormControl>
              </Box>

              <Button
                variant="contained"
                onClick={handleAssign}
                disabled={saving || !selectedTeacher || !selectedTeacherAdmin}
                startIcon={saving ? <CircularProgress size={16} /> : <AssignmentIcon />}
                sx={{ mt: 2 }}
              >
                {saving ? 'Assigning...' : 'Assign Teacher Admin'}
              </Button>
            </Box>

            {/* Current Assignments */}
            <Box>
              <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <CheckCircleIcon sx={{ color: '#4caf50' }} />
                Current Assignments ({currentAssignments.length})
              </Typography>

              {currentAssignments.length === 0 ? (
                <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center', py: 4 }}>
                  No teacher admin assignments found
                </Typography>
              ) : (
                <List sx={{ 
                  border: 1, 
                  borderColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)',
                  borderRadius: 1,
                  maxHeight: 300,
                  overflow: 'auto'
                }}>
                  {currentAssignments.map((assignment, index) => (
                    <React.Fragment key={assignment.id}>
                      <ListItem>
                        <ListItemAvatar>
                          <Avatar sx={{ bgcolor: 'var(--org-primary, #1976D2)' }}>
                            <SchoolIcon />
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary={
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                              <Typography variant="body1" sx={{ fontWeight: 500 }}>
                                {assignment.teacherName}
                              </Typography>
                              <Chip 
                                label="→" 
                                size="small" 
                                sx={{ bgcolor: 'transparent', border: 1, borderColor: 'divider' }}
                              />
                              <Typography variant="body1" sx={{ fontWeight: 500 }}>
                                {assignment.teacherAdminName}
                              </Typography>
                            </Box>
                          }
                          secondary={
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mt: 0.5 }}>
                              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                {assignment.teacherEmail} → {assignment.teacherAdminEmail}
                              </Typography>
                              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                                <Chip 
                                  label={assignment.relationshipType} 
                                  size="small" 
                                  color="primary" 
                                  variant="outlined"
                                />
                                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                  Assigned: {new Date(assignment.assignedAt).toLocaleDateString()}
                                </Typography>
                              </Box>
                            </Box>
                          }
                        />
                        <ListItemSecondaryAction>
                          <IconButton
                            edge="end"
                            onClick={() => handleRemoveAssignment(assignment.id)}
                            color="error"
                            size="small"
                          >
                            <DeleteIcon />
                          </IconButton>
                        </ListItemSecondaryAction>
                      </ListItem>
                      {index < currentAssignments.length - 1 && <Divider />}
                    </React.Fragment>
                  ))}
                </List>
              )}
            </Box>
          </Box>
        )}
      </DialogContent>

      <DialogActions sx={{ 
        p: 2, 
        borderTop: 1, 
        borderColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)'
      }}>
        <Button onClick={handleClose} variant="outlined">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default TeacherAdminAssignmentDialog; 