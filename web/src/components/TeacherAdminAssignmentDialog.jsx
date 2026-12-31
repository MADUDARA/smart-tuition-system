import React, { useState, useEffect, useMemo } from 'react';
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
  FormHelperText,
  Checkbox,
} from '@mui/material';
import {
  Close as CloseIcon,
  Person as PersonIcon,
  School as SchoolIcon,
  Assignment as AssignmentIcon,
  Delete as DeleteIcon,
  CheckCircle as CheckCircleIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';

const TeacherAdminAssignmentDialog = ({ open, onClose, onAssignmentComplete }) => {
  const { darkMode } = useThemeContext();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [availableTeachers, setAvailableTeachers] = useState([]);
  const [teacherAdmins, setTeacherAdmins] = useState([]);
  const [currentAssignments, setCurrentAssignments] = useState([]);

  const [selectedTeacher, setSelectedTeacher] = useState('');
  const [selectedTeacherAdmins, setSelectedTeacherAdmins] = useState([]);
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
      const token = sessionStorage.getItem('token') || localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };

      const [teachersRes, adminsRes, assignmentsRes] = await Promise.all([
        fetch('http://localhost:5000/api/teacher-admin-assignments/available-teachers', { headers }),
        fetch('http://localhost:5000/api/teacher-admin-assignments/available-teacher-admins', { headers }),
        fetch('http://localhost:5000/api/teacher-admin-assignments/all', { headers }),
      ]);

      if (!teachersRes.ok) throw new Error('Failed to fetch teachers');
      if (!adminsRes.ok) throw new Error('Failed to fetch teacher admins');
      if (!assignmentsRes.ok) throw new Error('Failed to fetch current assignments');

      const [teachersData, adminsData, assignmentsData] = await Promise.all([
        teachersRes.json(),
        adminsRes.json(),
        assignmentsRes.json(),
      ]);

      setAvailableTeachers(teachersData.availableTeachers || []);
      setTeacherAdmins(adminsData.teacherAdmins || []);
      setCurrentAssignments(assignmentsData.assignments || []);
    } catch (err) {
      console.error('Error fetching data:', err);
      setError(err.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  // Track which teacher admins are already assigned to the currently selected teacher
  const assignedAdminIdsForSelectedTeacher = useMemo(() => {
    if (!selectedTeacher) return new Set();
    return new Set(
      currentAssignments
        .filter((a) => String(a.teacherId) === String(selectedTeacher))
        .map((a) => String(a.teacherAdminId))
    );
  }, [selectedTeacher, currentAssignments]);

  // Group current assignments by teacher so multiple Teacher's Admins for one teacher show together clearly
  const groupedAssignments = useMemo(() => {
    const byTeacher = new Map();
    for (const a of currentAssignments) {
      const tid = String(a.teacherId);
      if (!byTeacher.has(tid)) {
        byTeacher.set(tid, {
          teacherId: a.teacherId,
          teacherName: a.teacherName,
          teacherEmail: a.teacherEmail,
          admins: [],
        });
      }
      byTeacher.get(tid).admins.push(a);
    }
    return Array.from(byTeacher.values());
  }, [currentAssignments]);

  // Count how many admins each teacher currently has
  const adminCountByTeacher = useMemo(() => {
    const counts = new Map();
    for (const a of currentAssignments) {
      const tid = String(a.teacherId);
      counts.set(tid, (counts.get(tid) || 0) + 1);
    }
    return counts;
  }, [currentAssignments]);

  const handleTeacherChange = (teacherId) => {
    setSelectedTeacher(teacherId);
    // Drop any selected admins already linked to this teacher
    const alreadyLinked = new Set(
      currentAssignments
        .filter((a) => String(a.teacherId) === String(teacherId))
        .map((a) => String(a.teacherAdminId))
    );
    setSelectedTeacherAdmins((prev) => prev.filter((id) => !alreadyLinked.has(String(id))));
  };

  const handleAssign = async () => {
    if (!selectedTeacher || selectedTeacherAdmins.length === 0) {
      setError('Please select a teacher and at least one teacher admin');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const token = sessionStorage.getItem('token') || localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/teacher-admin-assignments/assign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          teacherId: selectedTeacher,
          teacherAdminId: selectedTeacherAdmins[0],
          teacherAdminIds: selectedTeacherAdmins,
          relationshipType,
        }),
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.message || 'Failed to assign teacher admin');
      }

      // Backwards-compatible fallback: if backend only handled teacherAdminId (single), assign the remaining admins too
      const createdCount = Array.isArray(result.relationships) ? result.relationships.length : 1;
      let totalAssigned = createdCount;
      if (selectedTeacherAdmins.length > 1 && createdCount < selectedTeacherAdmins.length) {
        for (const extraAdminId of selectedTeacherAdmins.slice(1)) {
          try {
            const extraRes = await fetch('http://localhost:5000/api/teacher-admin-assignments/assign', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                teacherId: selectedTeacher,
                teacherAdminId: extraAdminId,
                relationshipType,
              }),
            });
            if (extraRes.ok) totalAssigned += 1;
          } catch {}
        }
      }

      setSuccess(
        totalAssigned > 1
          ? `${totalAssigned} teacher admins assigned successfully!`
          : (result.message || 'Teacher admin assigned successfully!')
      );

      setSelectedTeacherAdmins([]);
      await fetchData();

      if (onAssignmentComplete) {
        onAssignmentComplete(result);
      }
    } catch (err) {
      console.error('Error assigning teacher admin:', err);
      setError(err.message || 'Failed to assign teacher admin');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveAssignment = async (relationshipId) => {
    try {
      const token = sessionStorage.getItem('token') || localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/teacher-admin-assignments/remove/${relationshipId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to remove assignment');
      }

      setSuccess('Assignment removed successfully!');
      await fetchData();
    } catch (err) {
      console.error('Error removing assignment:', err);
      setError(err.message || 'Failed to remove assignment');
    }
  };

  const handleClose = () => {
    setError('');
    setSuccess('');
    setSelectedTeacher('');
    setSelectedTeacherAdmins([]);
    setRelationshipType('direct');
    onClose();
  };

  const fieldSx = {
    '& .MuiOutlinedInput-root': {
      backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
      color: darkMode ? '#F8FAFC' : '#0F172A',
      borderRadius: 2,
      '& fieldset': {
        borderColor: darkMode ? 'rgba(148, 163, 184, 0.45)' : '#CBD5E1',
        borderWidth: '1.5px',
      },
      '&:hover fieldset': {
        borderColor: darkMode ? 'rgba(203, 213, 225, 0.78)' : '#64748B',
      },
      '&.Mui-focused fieldset': {
        borderColor: 'var(--org-primary, #6366F1)',
        borderWidth: '2px',
      },
    },
    '& .MuiInputLabel-root': {
      color: darkMode ? '#CBD5E1' : '#475569',
      '&.Mui-focused': {
        color: darkMode ? '#818CF8' : 'var(--org-primary, #4F46E5)',
      },
    },
    '& .MuiSelect-select': {
      color: darkMode ? '#F8FAFC' : '#0F172A',
    },
    '& .MuiSelect-icon': {
      color: darkMode ? '#E2E8F0' : '#475569',
    },
    '& .MuiFormHelperText-root': {
      color: darkMode ? '#94A3B8' : '#64748B',
    },
  };

  const menuProps = {
    PaperProps: {
      sx: {
        backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
        color: darkMode ? '#F8FAFC' : '#0F172A',
        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.28)' : '#E2E8F0'}`,
        maxHeight: 320,
        '& .MuiMenuItem-root': {
          color: darkMode ? '#F8FAFC' : '#0F172A',
          '&:hover': {
            backgroundColor: darkMode ? 'rgba(129, 140, 248, 0.16)' : '#F1F5F9',
          },
          '&.Mui-selected': {
            backgroundColor: darkMode ? 'rgba(129, 140, 248, 0.24)' : '#EEF2FF',
          },
          '&.Mui-disabled': {
            opacity: 0.55,
          },
        },
      },
    },
  };

  const canAssign = !saving && Boolean(selectedTeacher) && selectedTeacherAdmins.length > 0;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
          color: darkMode ? '#F8FAFC' : '#0F172A',
          borderRadius: 3,
          minHeight: '60vh',
          border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.22)' : '#E2E8F0'}`,
        },
      }}
    >
      <DialogTitle
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
          pb: 2,
          color: darkMode ? '#F8FAFC' : '#0F172A',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <AssignmentIcon sx={{ color: darkMode ? '#818CF8' : 'var(--org-primary, #4F46E5)' }} />
          <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
            Teacher Admin Assignment
          </Typography>
        </Box>
        <IconButton
          onClick={handleClose}
          size="small"
          sx={{
            color: darkMode ? '#E2E8F0' : '#475569',
            '&:hover': {
              backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.06)',
            },
          }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ pt: 3 }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 200 }}>
            <CircularProgress />
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 1 }}>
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
            <Box
              sx={{
                p: 2.5,
                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0'}`,
                borderRadius: 2.5,
                backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.55)' : '#F8FAFC',
              }}
            >
              <Typography
                variant="h6"
                sx={{ mb: 0.5, display: 'flex', alignItems: 'center', gap: 1, fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}
              >
                <PersonIcon sx={{ color: darkMode ? '#818CF8' : 'var(--org-primary, #4F46E5)' }} />
                Assign Teacher Admin(s)
              </Typography>
              <Typography variant="caption" sx={{ display: 'block', mb: 2.25, color: darkMode ? '#94A3B8' : '#64748B' }}>
                A teacher can have multiple Teacher&apos;s Admins. Select a teacher and pick one or more Teacher&apos;s Admins below.
              </Typography>

              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <FormControl sx={{ minWidth: 220, flex: 1, ...fieldSx }}>
                  <InputLabel>Select Teacher</InputLabel>
                  <Select
                    value={selectedTeacher}
                    onChange={(e) => handleTeacherChange(e.target.value)}
                    label="Select Teacher"
                    MenuProps={menuProps}
                  >
                    {availableTeachers.map((teacher) => {
                      const cnt = adminCountByTeacher.get(String(teacher.id)) ?? teacher.assignedAdminCount ?? 0;
                      return (
                        <MenuItem key={teacher.id} value={teacher.id}>
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 1 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Avatar
                                src={teacher.profile_picture || undefined}
                                sx={{ width: 26, height: 26, fontSize: '0.75rem', bgcolor: '#4F46E5' }}
                              >
                                {teacher.name.charAt(0)}
                              </Avatar>
                              <Box>
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                  {teacher.name}
                                </Typography>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                  {teacher.subjects}
                                </Typography>
                              </Box>
                            </Box>
                            {cnt > 0 && (
                              <Chip
                                size="small"
                                label={`${cnt} admin${cnt > 1 ? 's' : ''}`}
                                sx={{
                                  height: 20,
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  bgcolor: darkMode ? 'rgba(99, 102, 241, 0.22)' : '#EEF2FF',
                                  color: darkMode ? '#C7D2FE' : '#4338CA',
                                }}
                              />
                            )}
                          </Box>
                        </MenuItem>
                      );
                    })}
                  </Select>
                </FormControl>

                <FormControl sx={{ minWidth: 240, flex: 1.2, ...fieldSx }}>
                  <InputLabel>Select Teacher Admin(s)</InputLabel>
                  <Select
                    multiple
                    value={selectedTeacherAdmins}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedTeacherAdmins(typeof val === 'string' ? val.split(',') : val);
                    }}
                    label="Select Teacher Admin(s)"
                    MenuProps={menuProps}
                    renderValue={(selected) => (
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {selected.map((id) => {
                          const admin = teacherAdmins.find((a) => String(a.id) === String(id));
                          return (
                            <Chip
                              key={id}
                              label={admin?.name || id}
                              size="small"
                              sx={{
                                height: 22,
                                fontWeight: 600,
                                bgcolor: darkMode ? 'rgba(99, 102, 241, 0.28)' : '#EEF2FF',
                                color: darkMode ? '#F8FAFC' : '#3730A3',
                              }}
                            />
                          );
                        })}
                      </Box>
                    )}
                  >
                    {teacherAdmins.map((admin) => {
                      const alreadyAssigned = assignedAdminIdsForSelectedTeacher.has(String(admin.id));
                      const checked = selectedTeacherAdmins.some((id) => String(id) === String(admin.id));
                      return (
                        <MenuItem key={admin.id} value={admin.id} disabled={alreadyAssigned}>
                          <Checkbox
                            size="small"
                            checked={checked || alreadyAssigned}
                            sx={{
                              color: darkMode ? '#94A3B8' : '#64748B',
                              '&.Mui-checked': { color: darkMode ? '#818CF8' : '#4F46E5' },
                            }}
                          />
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1 }}>
                            <Avatar sx={{ width: 24, height: 24, fontSize: '0.75rem', bgcolor: '#0D9488' }}>
                              {admin.name.charAt(0)}
                            </Avatar>
                            <Box>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                {admin.name}
                                {alreadyAssigned ? ' (Already assigned)' : ''}
                              </Typography>
                              {admin.email && (
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                  {admin.email}
                                </Typography>
                              )}
                            </Box>
                          </Box>
                        </MenuItem>
                      );
                    })}
                  </Select>
                  <FormHelperText>
                    Select one or multiple Teacher&apos;s Admins to assign at once
                  </FormHelperText>
                </FormControl>

                <FormControl sx={{ minWidth: 165, ...fieldSx }}>
                  <InputLabel>Relationship Type</InputLabel>
                  <Select
                    value={relationshipType}
                    onChange={(e) => setRelationshipType(e.target.value)}
                    label="Relationship Type"
                    MenuProps={menuProps}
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
                disabled={!canAssign}
                startIcon={saving ? <CircularProgress size={16} sx={{ color: '#FFFFFF' }} /> : <AssignmentIcon />}
                sx={{
                  mt: 2,
                  borderRadius: 2,
                  px: 2.75,
                  py: 1.05,
                  textTransform: 'none',
                  fontWeight: 700,
                  background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                  color: '#FFFFFF',
                  '&.Mui-disabled': {
                    background: darkMode ? 'rgba(99, 102, 241, 0.22)' : '#E2E8F0',
                    color: darkMode ? 'rgba(226, 232, 240, 0.72)' : '#64748B',
                    border: darkMode ? '1px solid rgba(129, 140, 248, 0.38)' : '1px solid #CBD5E1',
                  },
                }}
              >
                {saving
                  ? 'Assigning...'
                  : selectedTeacherAdmins.length > 1
                    ? `Assign ${selectedTeacherAdmins.length} Teacher Admins`
                    : 'Assign Teacher Admin'}
              </Button>
            </Box>

            {/* Current Assignments (grouped by teacher so multiple admins per teacher are immediately visible) */}
            <Box>
              <Typography
                variant="h6"
                sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1, fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}
              >
                <CheckCircleIcon sx={{ color: '#22C55E' }} />
                Current Assignments ({currentAssignments.length} across {groupedAssignments.length} teachers)
              </Typography>

              {groupedAssignments.length === 0 ? (
                <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', textAlign: 'center', py: 4 }}>
                  No teacher admin assignments found
                </Typography>
              ) : (
                <List
                  sx={{
                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0'}`,
                    borderRadius: 2,
                    backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.4)' : '#FFFFFF',
                    maxHeight: 340,
                    overflow: 'auto',
                  }}
                >
                  {groupedAssignments.map((group, index) => (
                    <React.Fragment key={group.teacherId}>
                      <ListItem alignItems="flex-start" sx={{ py: 1.5 }}>
                        <ListItemAvatar>
                          <Avatar sx={{ bgcolor: 'var(--org-primary, #4F46E5)', color: '#FFFFFF' }}>
                            <SchoolIcon />
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary={
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                              <Typography variant="body1" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                {group.teacherName}
                              </Typography>
                              <Chip
                                size="small"
                                label={`${group.admins.length} Teacher Admin${group.admins.length > 1 ? 's' : ''}`}
                                sx={{
                                  height: 22,
                                  fontWeight: 700,
                                  fontSize: '0.72rem',
                                  bgcolor: darkMode ? 'rgba(99, 102, 241, 0.24)' : '#EEF2FF',
                                  color: darkMode ? '#C7D2FE' : '#4338CA',
                                }}
                              />
                            </Box>
                          }
                          secondary={
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 0.5 }}>
                              <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                {group.teacherEmail}
                              </Typography>
                              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.85 }}>
                                {group.admins.map((assignment) => (
                                  <Chip
                                    key={assignment.id}
                                    label={`${assignment.teacherAdminName} (${assignment.relationshipType})`}
                                    onDelete={() => handleRemoveAssignment(assignment.id)}
                                    deleteIcon={<DeleteIcon sx={{ fontSize: '16px !important' }} />}
                                    size="small"
                                    sx={{
                                      fontWeight: 600,
                                      bgcolor: darkMode ? 'rgba(13, 148, 136, 0.22)' : '#F0FDFA',
                                      color: darkMode ? '#99F6E4' : '#0F766E',
                                      border: `1px solid ${darkMode ? 'rgba(45, 212, 191, 0.35)' : '#99F6E4'}`,
                                      '& .MuiChip-deleteIcon': {
                                        color: darkMode ? '#FCA5A5' : '#DC2626',
                                        '&:hover': { color: '#EF4444' },
                                      },
                                    }}
                                  />
                                ))}
                              </Box>
                            </Box>
                          }
                        />
                      </ListItem>
                      {index < groupedAssignments.length - 1 && (
                        <Divider sx={{ borderColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0' }} />
                      )}
                    </React.Fragment>
                  ))}
                </List>
              )}
            </Box>
          </Box>
        )}
      </DialogContent>

      <DialogActions
        sx={{
          p: 2,
          borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
        }}
      >
        <Button
          onClick={handleClose}
          variant="outlined"
          sx={{
            borderRadius: 2,
            px: 2.5,
            textTransform: 'none',
            fontWeight: 700,
            color: darkMode ? '#F8FAFC' : '#0F172A',
            borderColor: darkMode ? 'rgba(148, 163, 184, 0.5)' : '#CBD5E1',
            '&:hover': {
              borderColor: 'var(--org-primary, #6366F1)',
              backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.06)' : 'rgba(79, 70, 229, 0.05)',
            },
          }}
        >
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default TeacherAdminAssignmentDialog;
