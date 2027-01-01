import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Typography,
  Button,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  InputAdornment,
  Snackbar,
  Alert,
  DialogContentText,
  Stepper,
  Step,
  StepLabel,
  Avatar,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormHelperText,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  TablePagination,
  Chip,
} from '@mui/material';
import {
  Add as AddIcon,
  Search as SearchIcon,
  PhotoCamera as PhotoCameraIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Assignment as AssignmentIcon,
  Clear as ClearIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import AdminIdCard from '../../components/AdminIdCard';
import ImageUpload from '../../components/ImageUpload';
import TeacherAdminAssignmentDialog from '../../components/TeacherAdminAssignmentDialog';
import io from 'socket.io-client';
import { getBackendUrl } from '../../utils/networkConfig';

const steps = ['Basic Information', 'ID Card Preview'];

const Teachers = () => {
  const { darkMode } = useThemeContext();
  const [teachers, setTeachers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [openDialog, setOpenDialog] = useState(false);
  const [editTeacher, setEditTeacher] = useState(null);
  const [activeStep, setActiveStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    subjects: '',
    qualification: '',
    experience: 0,
    description: '',
    institute_share_type: 'percentage',
    institute_share_percentage: 20,
    monthly_rental: 0,
    profileImage: null,
  });
  const [formErrors, setFormErrors] = useState({});
  const [imagePreview, setImagePreview] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [myRequests, setMyRequests] = useState([]);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [socket, setSocket] = useState(null);
  const [teacherAdminAssignmentDialog, setTeacherAdminAssignmentDialog] = useState({ open: false });

  // Socket.IO setup for real-time notifications
  useEffect(() => {
    const newSocket = io(getBackendUrl());
    setSocket(newSocket);

    // Get user email for room joining
    const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
    const userEmail = storedUser.email || localStorage.getItem('userEmail');
    if (userEmail) {
      newSocket.emit('join', userEmail);
    }

    // Listen for teacher request responses
    newSocket.on('teacher_request_response', (response) => {
      if (response.type === 'teacher_request_approved') {
        const actionWord =
          response.action_type === 'update'
            ? 'edit'
            : response.action_type === 'delete'
              ? 'delete'
              : 'add';
        setSnackbar({
          open: true,
          message: `Teacher ${actionWord} request approved by ${response.adminName}!`,
          severity: 'success'
        });
        fetchTeachers();
        fetchMyRequests();
      } else if (response.type === 'teacher_request_rejected') {
        setSnackbar({
          open: true,
          message: `Teacher request rejected by ${response.adminName}. Reason: ${response.reason}`,
          severity: 'error'
        });
        fetchMyRequests();
      }
    });

    return () => {
      newSocket.disconnect();
    };
  }, []);

  // Fetch teachers from backend
  const fetchTeachers = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        console.error('No authentication token found');
        return;
      }

      const response = await fetch('http://localhost:5000/api/teachers', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch teachers');
      }

      const data = await response.json();
      setTeachers(data);
    } catch (error) {
      console.error('Error fetching teachers:', error);
      setSnackbar({ 
        open: true, 
        message: 'Failed to fetch teachers. Please try again.', 
        severity: 'error' 
      });
    } finally {
      setLoading(false);
    }
  };

  // Load Sub Admin's submitted teacher permission requests
  const fetchMyRequests = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch('http://localhost:5000/api/teacher-requests/my', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setMyRequests(Array.isArray(json.data) ? json.data : []);
      }
    } catch (err) {
      console.error('Error loading teacher requests:', err);
    }
  };

  // Load teachers on component mount
  useEffect(() => {
    fetchTeachers();
    fetchMyRequests();
  }, []);

  // Filter teachers based on search query
  const filteredTeachers = useMemo(() => {
    if (!searchQuery.trim()) return teachers;
    
    const query = searchQuery.toLowerCase();
    return teachers.filter(teacher => 
      teacher.name?.toLowerCase().includes(query) ||
      teacher.email?.toLowerCase().includes(query) ||
      teacher.subjects?.toLowerCase().includes(query) ||
      teacher.qualification?.toLowerCase().includes(query)
    );
  }, [teachers, searchQuery]);

  // Pagination
  const paginatedTeachers = useMemo(() => {
    const startIndex = page * rowsPerPage;
    return filteredTeachers.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredTeachers, page, rowsPerPage]);

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const handleOpenDialog = (teacher = null) => {
    if (teacher) {
    setEditTeacher(teacher);
      setForm({
        name: teacher.name || '',
        email: teacher.email || '',
        phone: teacher.phone || '',
        address: teacher.address || '',
        subjects: teacher.subjects || '',
        qualification: teacher.qualification || '',
        experience: teacher.experience || 0,
        description: teacher.description || '',
        institute_share_type: teacher.institute_share_type || 'percentage',
        institute_share_percentage:
          teacher.institute_share_percentage !== undefined && teacher.institute_share_percentage !== null
            ? Number(teacher.institute_share_percentage)
            : 20,
        monthly_rental:
          teacher.monthly_rental !== undefined && teacher.monthly_rental !== null
            ? Number(teacher.monthly_rental)
            : 0,
        profileImage: null,
      });
      setImagePreview(teacher.profile_picture || null);
    } else {
      setEditTeacher(null);
      setForm({
        name: '',
        email: '',
        phone: '',
        address: '',
        subjects: '',
        qualification: '',
        experience: 0,
        description: '',
        institute_share_type: 'percentage',
        institute_share_percentage: 20,
        monthly_rental: 0,
        profileImage: null,
      });
      setImagePreview(null);
    }
    setActiveStep(0);
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditTeacher(null);
    setForm({
      name: '',
      email: '',
      phone: '',
      address: '',
      subjects: '',
      qualification: '',
      experience: 0,
      description: '',
      institute_share_type: 'percentage',
      institute_share_percentage: 20,
      monthly_rental: 0,
      profileImage: null,
    });
    setImagePreview(null);
    setFormErrors({});
    setActiveStep(0);
  };

  const validateTeacherForm = () => {
    const errs = {};
    if (!String(form.name || '').trim() || String(form.name || '').trim().length < 2) {
      errs.name = 'Name is required (at least 2 characters)';
    }
    if (!String(form.email || '').trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(form.email || '').trim())) {
      errs.email = 'Please enter a valid email address';
    }
    if (String(form.phone || '').replace(/\D/g, '').length < 9) {
      errs.phone = 'Please enter a valid phone number';
    }
    if (!String(form.address || '').trim()) {
      errs.address = 'Address is required';
    }
    if (!String(form.subjects || '').trim()) {
      errs.subjects = 'Please select a subject';
    }
    if (!String(form.qualification || '').trim()) {
      errs.qualification = 'Qualification is required';
    }
    const shareType = form.institute_share_type || 'percentage';
    if (shareType === 'percentage' || shareType === 'both') {
      const pct = Number(form.institute_share_percentage);
      if (Number.isNaN(pct) || pct < 0 || pct > 100) {
        errs.institute_share_percentage = 'Institute share must be between 0% and 100%';
      }
    }
    if (shareType === 'rental' || shareType === 'both') {
      const rentalAmt = Number(form.monthly_rental);
      if (Number.isNaN(rentalAmt) || rentalAmt <= 0) {
        errs.monthly_rental = 'Please enter a valid monthly rental amount greater than 0';
      }
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) {
      setSnackbar({
        open: true,
        message: 'Please fill in all required fields before proceeding to the next step',
        severity: 'error',
      });
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (activeStep === 0 && !validateTeacherForm()) {
      return;
    }
    setActiveStep((prevActiveStep) => prevActiveStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevActiveStep) => prevActiveStep - 1);
  };

  const handleImageChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      setForm(prev => ({ ...prev, profileImage: file }));
      const reader = new FileReader();
      reader.onload = (e) => setImagePreview(e.target.result);
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setForm(prev => ({ ...prev, profileImage: null }));
    setImagePreview(null);
  };

  const renderStepContent = (step) => {
    switch (step) {
      case 0:
  return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* Profile Image Upload */}
            <ImageUpload
              imagePreview={imagePreview}
              onImageChange={handleImageChange}
              onRemoveImage={handleRemoveImage}
              size={120}
              variant="card"
              label="Upload Profile Photo"
              id="subadmin-teacher-profile-upload"
            />

            {/* Form Fields */}
              <TextField
                fullWidth
                label="Name"
                value={form.name}
                onChange={e => {
                  setForm({ ...form, name: e.target.value });
                  if (formErrors.name) setFormErrors(prev => ({ ...prev, name: '' }));
                }}
                error={!!formErrors.name}
                helperText={formErrors.name || ''}
                required
              sx={{
                '& .MuiOutlinedInput-root': {
                  backgroundColor: 'transparent',
                  '& fieldset': {
                    borderColor: darkMode ? '#333' : '#e0e0e0',
                  },
                  '&:hover fieldset': {
                    borderColor: darkMode ? '#444' : '#bdbdbd',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: 'var(--org-primary, #1976D2)',
                  },
                },
                '& .MuiInputBase-input': {
                  color: darkMode ? '#ffffff' : '#2c3e50',
                },
                '& .MuiInputLabel-root': {
                  color: darkMode ? '#b0b0b0' : '#546e7a',
                },
              }}
              />
              <TextField
                fullWidth
                label="Email"
                value={form.email}
                onChange={e => {
                  setForm({ ...form, email: e.target.value });
                  if (formErrors.email) setFormErrors(prev => ({ ...prev, email: '' }));
                }}
                error={!!formErrors.email}
                helperText={formErrors.email || ''}
                required
              sx={{
                '& .MuiOutlinedInput-root': {
                  backgroundColor: 'transparent',
                  '& fieldset': {
                    borderColor: darkMode ? '#333' : '#e0e0e0',
                  },
                  '&:hover fieldset': {
                    borderColor: darkMode ? '#444' : '#bdbdbd',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: 'var(--org-primary, #1976D2)',
                  },
                },
                '& .MuiInputBase-input': {
                  color: darkMode ? '#ffffff' : '#2c3e50',
                },
                '& .MuiInputLabel-root': {
                  color: darkMode ? '#b0b0b0' : '#546e7a',
                },
              }}
              />
              <TextField
                fullWidth
                label="Phone"
                value={form.phone}
                onChange={e => {
                  setForm({ ...form, phone: e.target.value });
                  if (formErrors.phone) setFormErrors(prev => ({ ...prev, phone: '' }));
                }}
                error={!!formErrors.phone}
                helperText={formErrors.phone || ''}
                required
              sx={{
                '& .MuiOutlinedInput-root': {
                  backgroundColor: 'transparent',
                  '& fieldset': {
                    borderColor: darkMode ? '#333' : '#e0e0e0',
                  },
                  '&:hover fieldset': {
                    borderColor: darkMode ? '#444' : '#bdbdbd',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: 'var(--org-primary, #1976D2)',
                  },
                },
                '& .MuiInputBase-input': {
                  color: darkMode ? '#ffffff' : '#2c3e50',
                },
                '& .MuiInputLabel-root': {
                  color: darkMode ? '#b0b0b0' : '#546e7a',
                },
              }}
              />
              <TextField
                fullWidth
                label="Address"
                value={form.address}
                onChange={e => {
                  setForm({ ...form, address: e.target.value });
                  if (formErrors.address) setFormErrors(prev => ({ ...prev, address: '' }));
                }}
                error={!!formErrors.address}
                helperText={formErrors.address || ''}
                required
              sx={{
                '& .MuiOutlinedInput-root': {
                  backgroundColor: 'transparent',
                  '& fieldset': {
                    borderColor: darkMode ? '#333' : '#e0e0e0',
                  },
                  '&:hover fieldset': {
                    borderColor: darkMode ? '#444' : '#bdbdbd',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: 'var(--org-primary, #1976D2)',
                  },
                },
                '& .MuiInputBase-input': {
                  color: darkMode ? '#ffffff' : '#2c3e50',
                },
                '& .MuiInputLabel-root': {
                  color: darkMode ? '#b0b0b0' : '#546e7a',
                },
              }}
            />
            <FormControl fullWidth required error={!!formErrors.subjects}>
              <InputLabel sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>Subject</InputLabel>
              <Select
                value={form.subjects}
                onChange={e => {
                  setForm({ ...form, subjects: e.target.value });
                  if (formErrors.subjects) setFormErrors(prev => ({ ...prev, subjects: '' }));
                }}
                label="Subject *"
                sx={{
                  '& .MuiOutlinedInput-root': {
                    backgroundColor: 'transparent',
                    '& fieldset': {
                      borderColor: darkMode ? '#333' : '#e0e0e0',
                    },
                    '&:hover fieldset': {
                      borderColor: darkMode ? '#444' : '#bdbdbd',
                    },
                    '&.Mui-focused fieldset': {
                      borderColor: 'var(--org-primary, #1976D2)',
                    },
                  },
                  '& .MuiSelect-select': {
                    color: darkMode ? '#ffffff' : '#2c3e50',
                  },
                }}
              >
                <MenuItem value="Mathematics">Mathematics</MenuItem>
                <MenuItem value="Physics">Physics</MenuItem>
                <MenuItem value="Chemistry">Chemistry</MenuItem>
                <MenuItem value="Biology">Biology</MenuItem>
                <MenuItem value="ICT">ICT</MenuItem>
                <MenuItem value="Business Studies">Business Studies</MenuItem>
                <MenuItem value="Accounting">Accounting</MenuItem>
                <MenuItem value="Economics">Economics</MenuItem>
              </Select>
              {formErrors.subjects && <FormHelperText>{formErrors.subjects}</FormHelperText>}
            </FormControl>
            <TextField
              fullWidth
              label="Qualification"
              value={form.qualification}
              onChange={e => {
                setForm({ ...form, qualification: e.target.value });
                if (formErrors.qualification) setFormErrors(prev => ({ ...prev, qualification: '' }));
              }}
              error={!!formErrors.qualification}
              helperText={formErrors.qualification || ''}
                required
              sx={{
                '& .MuiOutlinedInput-root': {
                  backgroundColor: 'transparent',
                  '& fieldset': {
                    borderColor: darkMode ? '#333' : '#e0e0e0',
                  },
                  '&:hover fieldset': {
                    borderColor: darkMode ? '#444' : '#bdbdbd',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: 'var(--org-primary, #1976D2)',
                  },
                },
                '& .MuiInputBase-input': {
                  color: darkMode ? '#ffffff' : '#2c3e50',
                },
                '& .MuiInputLabel-root': {
                  color: darkMode ? '#b0b0b0' : '#546e7a',
                },
              }}
              />
              <TextField
                fullWidth
                label="Experience (years)"
                type="number"
                value={form.experience}
              onChange={e => setForm({ ...form, experience: parseInt(e.target.value) || 0 })}
                inputProps={{ min: 0 }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  backgroundColor: 'transparent',
                  '& fieldset': {
                    borderColor: darkMode ? '#333' : '#e0e0e0',
                  },
                  '&:hover fieldset': {
                    borderColor: darkMode ? '#444' : '#bdbdbd',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: 'var(--org-primary, #1976D2)',
                  },
                },
                '& .MuiInputBase-input': {
                  color: darkMode ? '#ffffff' : '#2c3e50',
                },
                '& .MuiInputLabel-root': {
                  color: darkMode ? '#b0b0b0' : '#546e7a',
                },
              }}
            />

            {/* Institute Share Terms */}
            <Box
              sx={{
                p: 2,
                borderRadius: '12px',
                backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.08)' : '#F8FAFC',
                border: `1px solid ${darkMode ? 'rgba(129, 140, 248, 0.28)' : '#CBD5E1'}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: darkMode ? '#E2E8F0' : '#0F172A' }}>
                Institute Share Terms
              </Typography>
              <FormControl fullWidth required>
                <InputLabel sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>Institute Share Type</InputLabel>
                <Select
                  value={form.institute_share_type || 'percentage'}
                  label="Institute Share Type *"
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      institute_share_type: nextType,
                      institute_share_percentage: nextType === 'owner' ? 100 : nextType === 'rental' ? 0 : (Number(prev.institute_share_percentage) || 20),
                      monthly_rental: nextType === 'owner' || nextType === 'percentage' ? 0 : (Number(prev.monthly_rental) || 0),
                    }));
                    setFormErrors((prev) => ({ ...prev, institute_share_percentage: '', monthly_rental: '' }));
                  }}
                  sx={{ '& .MuiSelect-select': { color: darkMode ? '#ffffff' : '#2c3e50' } }}
                >
                  <MenuItem value="percentage">Monthly Revenue (%) — Percentage of Student Fees</MenuItem>
                  <MenuItem value="rental">Monthly Rental — Fixed Monthly Amount (LKR)</MenuItem>
                  <MenuItem value="both">Monthly Revenue (%) + Monthly Rental</MenuItem>
                  <MenuItem value="owner">Institute Owner / Super Admin — 100% Institute Revenue</MenuItem>
                </Select>
              </FormControl>
              {form.institute_share_type === 'owner' && (
                <Alert severity="info" sx={{ borderRadius: '10px', py: 0.5 }}>
                  100% of student fees from this owner / Super Admin teacher&apos;s classes go directly to Institute Revenue.
                </Alert>
              )}
              {(form.institute_share_type === 'percentage' || form.institute_share_type === 'both') && (
                <TextField
                  fullWidth
                  required
                  label="Institute Share (%)"
                  type="number"
                  value={form.institute_share_percentage}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setForm((prev) => ({ ...prev, institute_share_percentage: raw === '' ? '' : Number(raw) }));
                    if (formErrors.institute_share_percentage) setFormErrors((prev) => ({ ...prev, institute_share_percentage: '' }));
                  }}
                  inputProps={{ min: 0, max: 100, step: 0.5 }}
                  error={!!formErrors.institute_share_percentage}
                  helperText={formErrors.institute_share_percentage || `Institute takes ${Number(form.institute_share_percentage) || 0}% of student fees`}
                  sx={{
                    '& .MuiInputBase-input': { color: darkMode ? '#ffffff' : '#2c3e50' },
                    '& .MuiInputLabel-root': { color: darkMode ? '#b0b0b0' : '#546e7a' },
                  }}
                />
              )}
              {(form.institute_share_type === 'rental' || form.institute_share_type === 'both') && (
                <TextField
                  fullWidth
                  required
                  label="Monthly Rental (LKR)"
                  type="number"
                  value={form.monthly_rental}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setForm((prev) => ({ ...prev, monthly_rental: raw === '' ? '' : Number(raw) }));
                    if (formErrors.monthly_rental) setFormErrors((prev) => ({ ...prev, monthly_rental: '' }));
                  }}
                  inputProps={{ min: 0, step: 500 }}
                  error={!!formErrors.monthly_rental}
                  helperText={formErrors.monthly_rental || `Fixed LKR ${(Number(form.monthly_rental) || 0).toLocaleString()} / month`}
                  sx={{
                    '& .MuiInputBase-input': { color: darkMode ? '#ffffff' : '#2c3e50' },
                    '& .MuiInputLabel-root': { color: darkMode ? '#b0b0b0' : '#546e7a' },
                  }}
                />
              )}
            </Box>

            <TextField
              fullWidth
              label="Description"
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              multiline
              rows={4}
              placeholder="Enter teacher's description, achievements, or any additional information..."
              sx={{
                '& .MuiOutlinedInput-root': {
                  backgroundColor: 'transparent',
                  '& fieldset': {
                    borderColor: darkMode ? '#333' : '#e0e0e0',
                  },
                  '&:hover fieldset': {
                    borderColor: darkMode ? '#444' : '#bdbdbd',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: 'var(--org-primary, #1976D2)',
                  },
                },
                '& .MuiInputBase-input': {
                  color: darkMode ? '#ffffff' : '#2c3e50',
                },
                '& .MuiInputLabel-root': {
                  color: darkMode ? '#b0b0b0' : '#546e7a',
                },
              }}
            />
          </Box>
        );
      case 1:
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Typography variant="h6" sx={{ color: darkMode ? '#ffffff' : '#2c3e50', mb: 2 }}>
              ID Card Preview
            </Typography>
                <AdminIdCard
                  formData={{
                    name: form.name || 'Teacher Name',
                    id: form.id || 'Gen_Teacher-admin_XXX',
                  }}
                  imagePreview={imagePreview}
                  qrCodeUrl={null}
                  darkMode={darkMode}
                />
              </Box>
        );
      default:
        return null;
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.phone || !form.address || !form.subjects || !form.qualification) {
      setSnackbar({ open: true, message: 'All required fields must be filled.', severity: 'error' });
      return;
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email)) {
      setSnackbar({ open: true, message: 'Please enter a valid email address.', severity: 'error' });
      return;
    }
    
    // Validate phone number (basic validation)
    const phoneRegex = /^[\d\s\-\+\(\)]+$/;
    if (!phoneRegex.test(form.phone)) {
      setSnackbar({ open: true, message: 'Please enter a valid phone number.', severity: 'error' });
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setSnackbar({ open: true, message: 'Authentication token not found. Please login again.', severity: 'error' });
        return;
      }

      const isEditing = Boolean(editTeacher?.id);
      const teacherData = {
        name: form.name,
        email: form.email,
        ...(isEditing ? {} : { password: 'password123' }),
        phone: form.phone,
        address: form.address,
        subjects: form.subjects,
        qualification: form.qualification,
        experience: form.experience,
        description: form.description || '',
        institute_share_type: form.institute_share_type || 'percentage',
        institute_share_percentage:
          form.institute_share_type === 'owner'
            ? 100
            : form.institute_share_type === 'rental'
              ? 0
              : (Number(form.institute_share_percentage) || 0),
        monthly_rental:
          form.institute_share_type === 'owner' || form.institute_share_type === 'percentage'
            ? 0
            : (Number(form.monthly_rental) || 0),
        profile_picture: form.profileImage ? form.profileImage.name : null
      };

      // Send teacher add/edit request to Super Admin for permission
      const response = await fetch('http://localhost:5000/api/teacher-requests/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          action_type: isEditing ? 'update' : 'create',
          target_teacher_id: isEditing ? editTeacher.id : null,
          teacherData
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Failed to send teacher request');
      }

      setSnackbar({ 
        open: true, 
        message: isEditing
          ? 'Teacher edit request sent to Super Admin for approval!'
          : 'New teacher request sent to Super Admin for approval!', 
        severity: 'info' 
      });
      
      fetchMyRequests();
      handleCloseDialog();
      
    } catch (error) {
      console.error('Error sending teacher request:', error);
      setSnackbar({ 
        open: true, 
        message: error.message || 'Failed to send teacher request. Please try again.', 
        severity: 'error' 
      });
    }
  };

  const handleDelete = (id) => {
    setDeleteReason('');
    setDeleteId(id);
  };

  const confirmDelete = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setSnackbar({ open: true, message: 'Authentication token not found. Please login again.', severity: 'error' });
        return;
      }

      const targetTeacher = teachers.find((t) => String(t.id) === String(deleteId));
      const response = await fetch('http://localhost:5000/api/teacher-requests/create', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action_type: 'delete',
          target_teacher_id: deleteId,
          teacherData: targetTeacher
            ? {
                name: targetTeacher.name,
                email: targetTeacher.email,
                subjects: targetTeacher.subjects,
              }
            : {},
          reason: deleteReason.trim(),
        })
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.message || 'Failed to send delete request');
      }

      setSnackbar({
        open: true,
        message: 'Teacher delete request sent to Super Admin for approval!',
        severity: 'info'
      });
      setDeleteId(null);
      setDeleteReason('');
      fetchMyRequests();
    } catch (error) {
      console.error('Error requesting teacher deletion:', error);
      setSnackbar({ 
        open: true, 
        message: error.message || 'Failed to send delete request. Please try again.', 
        severity: 'error' 
      });
      setDeleteId(null);
    }
  };

  const handleOpenTeacherAdminAssignment = () => {
    setTeacherAdminAssignmentDialog({ open: true });
  };

  const handleCloseTeacherAdminAssignment = () => {
    setTeacherAdminAssignmentDialog({ open: false });
  };

  const handleTeacherAdminAssignmentComplete = (result) => {
    setSnackbar({
      open: true,
      message: 'Teacher admin assignment completed successfully!',
      severity: 'success',
    });
  };

  return (
    <Box sx={{ 
      display: 'flex', 
      flexDirection: 'column', 
      p: { xs: 1, sm: 2, md: 3, lg: 4, xl: 5 },
      maxWidth: '100%',
      mx: 'auto',
      width: { xl: '95%', '2xl': '90%' },
      backgroundColor: darkMode ? '#121212' : '#f5f5f5',
      boxSizing: 'border-box',
    }}>
      {/* Enhanced Responsive Header */}
      <Box sx={{ 
        display: 'flex', 
        flexDirection: { xs: 'column', sm: 'column', md: 'row' },
        justifyContent: 'space-between', 
        alignItems: { xs: 'stretch', md: 'center' }, 
        mb: { xs: 2, sm: 3, md: 4 },
        p: { xs: 1.5, sm: 2, md: 3 },
        background: darkMode 
          ? 'linear-gradient(135deg, #1a1a1a 0%, #2d2d2d 100%)'
          : 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
        borderRadius: { xs: '12px', sm: '16px', md: '20px' },
        border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
        boxShadow: darkMode 
          ? '0 8px 32px rgba(0,0,0,0.3)'
          : '0 8px 32px rgba(0,0,0,0.1)',
      }}>
        <Box sx={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: { xs: 1.5, sm: 2 }, 
          mb: { xs: 2, sm: 2, md: 0 },
          width: { xs: '100%', md: 'auto' },
        }}>
          <Box
            sx={{
              backgroundColor: '#1976d215',
              width: { xs: 40, sm: 48, md: 56, lg: 64 },
              height: { xs: 40, sm: 48, md: 56, lg: 64 },
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: `3px solid var(--org-primary, #1976D2)`,
              fontSize: { xs: '1.2rem', sm: '1.5rem', md: '1.8rem' },
            }}
          >
            👨‍🏫
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              variant="h3"
              sx={{
                color: darkMode ? '#ffffff' : '#2c3e50',
                fontWeight: 'bold',
                mb: 0.5,
                fontSize: { 
                  xs: '1.2rem', 
                  sm: '1.5rem', 
                  md: '2rem', 
                  lg: '2.5rem',
                  xl: '3rem' 
                },
                background: darkMode 
                  ? 'linear-gradient(135deg, #ffffff 0%, #b0b0b0 100%)'
                  : 'linear-gradient(135deg, #2c3e50 0%, #546e7a 100%)',
                backgroundClip: 'text',
                textFillColor: 'transparent',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                lineHeight: 1.2,
                wordBreak: 'break-word',
              }}
            >
              Teachers
            </Typography>
            <Typography
              variant="h6"
              sx={{
                color: darkMode ? '#b0b0b0' : '#546e7a',
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                fontSize: { 
                  xs: '0.8rem', 
                  sm: '0.9rem', 
                  md: '1rem', 
                  lg: '1.1rem' 
                },
                flexWrap: 'wrap',
                lineHeight: 1.3,
              }}
            >
              🎓 Manage and organize teaching staff
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <Button
            variant="contained"
            startIcon={<AddIcon sx={{ fontSize: { xs: '1rem', sm: '1.2rem' } }} />}
            onClick={() => handleOpenDialog()}
            sx={{
              backgroundColor: 'var(--org-primary, #1976D2)',
              borderRadius: { xs: '8px', sm: '10px', md: '12px' },
              px: { xs: 2, sm: 2.5, md: 3 },
              py: { xs: 1, sm: 1.2, md: 1.5 },
              fontWeight: 600,
              textTransform: 'none',
              fontSize: { xs: '0.85rem', sm: '0.9rem', md: '1rem' },
              minHeight: { xs: '36px', sm: '40px', md: '44px' },
              width: { xs: '100%', sm: '100%', md: 'auto' },
              boxShadow: darkMode 
                ? '0 4px 16px rgba(25, 118, 210, 0.3)'
                : '0 4px 16px var(--org-primary-soft, rgba(25, 118, 210, 0.2))',
              '&:hover': {
                backgroundColor: 'var(--org-primary-dark, #1565C0)',
                transform: 'translateY(-2px)',
                boxShadow: darkMode 
                  ? '0 6px 20px rgba(25, 118, 210, 0.4)'
                  : '0 6px 20px rgba(25, 118, 210, 0.3)',
              },
              transition: 'all 0.3s ease',
            }}
          >
            Add Teacher
          </Button>
          
          <Button
            variant="outlined"
            startIcon={<AssignmentIcon sx={{ fontSize: { xs: '1rem', sm: '1.2rem' } }} />}
            onClick={handleOpenTeacherAdminAssignment}
            sx={{
              borderColor: '#ff9800',
              color: '#ff9800',
              borderRadius: { xs: '8px', sm: '10px', md: '12px' },
              px: { xs: 2, sm: 2.5, md: 3 },
              py: { xs: 1, sm: 1.2, md: 1.5 },
              fontWeight: 600,
              textTransform: 'none',
              fontSize: { xs: '0.85rem', sm: '0.9rem', md: '1rem' },
              minHeight: { xs: '36px', sm: '40px', md: '44px' },
              width: { xs: '100%', sm: '100%', md: 'auto' },
              '&:hover': {
                borderColor: '#f57c00',
                backgroundColor: 'rgba(255, 152, 0, 0.04)',
                transform: 'translateY(-2px)',
              },
              transition: 'all 0.3s ease',
            }}
          >
            Assign Teacher Admin
          </Button>
        </Box>
      </Box>

      {/* Enhanced Search Bar */}
      <Paper
        elevation={3}
        sx={{
          p: 3,
          mb: 3,
          backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
          borderRadius: '16px',
          border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
          transition: 'all 0.3s ease',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
          <SearchIcon sx={{ color: darkMode ? 'var(--org-primary, #1976D2)' : 'var(--org-primary, #1976D2)', fontSize: 28 }} />
          <Typography
            variant="h6"
            sx={{
              color: darkMode ? '#ffffff' : '#2c3e50',
              fontWeight: '600',
            }}
          >
            Search Teachers
          </Typography>
        </Box>
        <TextField
          fullWidth
          variant="outlined"
          placeholder="Search by name, email, subjects, or qualification..."
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setPage(0); // Reset to first page when searching
          }}
          InputProps={{
            startAdornment: <SearchIcon sx={{ mr: 1, color: darkMode ? '#b0b0b0' : '#666' }} />,
            endAdornment: searchQuery && (
              <IconButton
                size="small"
                onClick={() => {
                  setSearchQuery('');
                  setPage(0);
                }}
                sx={{ color: darkMode ? '#b0b0b0' : '#666' }}
              >
                <ClearIcon />
              </IconButton>
            ),
            sx: {
              borderRadius: '12px',
              backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
            }
          }}
          sx={{
            '& .MuiOutlinedInput-root': {
              color: darkMode ? '#ffffff' : '#2c3e50',
              '& fieldset': {
                borderColor: darkMode ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
              },
              '&:hover fieldset': {
                borderColor: darkMode ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.2)',
              },
              '&.Mui-focused fieldset': {
                borderColor: 'var(--org-primary, #1976D2)',
                borderWidth: '2px',
              },
            },
          }}
        />
      </Paper>

      {/* Enhanced Table */}
      <TableContainer
        component={Paper}
        elevation={3}
        sx={{
          backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
          borderRadius: '16px',
          border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
          overflow: 'hidden',
          transition: 'all 0.3s ease',
          overflowX: 'auto', // Enable horizontal scroll on mobile
        }}
      >
        <Table stickyHeader size="medium">
          <TableHead>
            <TableRow>
              <TableCell 
                sx={{ 
                  color: darkMode ? '#ffffff' : '#2c3e50', 
                  fontWeight: 700,
                  fontSize: { xs: '0.8rem', sm: '1rem' },
                  backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                  borderBottom: `2px solid ${darkMode ? '#444' : '#e0e0e0'}`,
                  py: { xs: 1, sm: 2 },
                  minWidth: '150px',
                }}
              >
                Name
              </TableCell>
              <TableCell 
                sx={{ 
                  color: darkMode ? '#ffffff' : '#2c3e50', 
                  fontWeight: 700,
                  fontSize: { xs: '0.8rem', sm: '1rem' },
                  backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                  borderBottom: `2px solid ${darkMode ? '#444' : '#e0e0e0'}`,
                  py: { xs: 1, sm: 2 },
                  minWidth: '200px',
                }}
              >
                Email
              </TableCell>
              <TableCell 
                sx={{ 
                  color: darkMode ? '#ffffff' : '#2c3e50', 
                  fontWeight: 700,
                  fontSize: { xs: '0.8rem', sm: '1rem' },
                  backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                  borderBottom: `2px solid ${darkMode ? '#444' : '#e0e0e0'}`,
                  py: { xs: 1, sm: 2 },
                  minWidth: '140px',
                }}
              >
                Phone
              </TableCell>
              <TableCell 
                sx={{ 
                  color: darkMode ? '#ffffff' : '#2c3e50', 
                  fontWeight: 700,
                  fontSize: { xs: '0.8rem', sm: '1rem' },
                  backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                  borderBottom: `2px solid ${darkMode ? '#444' : '#e0e0e0'}`,
                  py: { xs: 1, sm: 2 },
                  minWidth: '180px',
                }}
              >
                Address
              </TableCell>
              <TableCell 
                sx={{ 
                  color: darkMode ? '#ffffff' : '#2c3e50', 
                  fontWeight: 700,
                  fontSize: { xs: '0.8rem', sm: '1rem' },
                  backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                  borderBottom: `2px solid ${darkMode ? '#444' : '#e0e0e0'}`,
                  py: { xs: 1, sm: 2 },
                  minWidth: '150px',
                }}
              >
                Subjects
              </TableCell>
              <TableCell 
                sx={{ 
                  color: darkMode ? '#ffffff' : '#2c3e50', 
                  fontWeight: 700,
                  fontSize: { xs: '0.8rem', sm: '1rem' },
                  backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                  borderBottom: `2px solid ${darkMode ? '#444' : '#e0e0e0'}`,
                  py: { xs: 1, sm: 2 },
                  minWidth: '120px',
                }}
              >
                Qualification
              </TableCell>
              <TableCell 
                sx={{ 
                  color: darkMode ? '#ffffff' : '#2c3e50', 
                  fontWeight: 700,
                  fontSize: { xs: '0.8rem', sm: '1rem' },
                  backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                  borderBottom: `2px solid ${darkMode ? '#444' : '#e0e0e0'}`,
                  py: { xs: 1, sm: 2 },
                  minWidth: '100px',
                }}
              >
                Experience
              </TableCell>
              <TableCell 
                align="center"
                sx={{ 
                  color: darkMode ? '#ffffff' : '#2c3e50', 
                  fontWeight: 700,
                  fontSize: { xs: '0.8rem', sm: '1rem' },
                  backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                  borderBottom: `2px solid ${darkMode ? '#444' : '#e0e0e0'}`,
                  py: { xs: 1, sm: 2 },
                  minWidth: '100px',
                }}
              >
                Actions
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell 
                  colSpan={8} 
                  align="center"
                  sx={{ 
                    py: { xs: 4, sm: 8 },
                    color: darkMode ? '#b0b0b0' : '#666',
                    fontSize: { xs: '1rem', sm: '1.1rem' },
                  }}
                >
                  Loading teachers...
                </TableCell>
              </TableRow>
            ) : paginatedTeachers.length === 0 ? (
              <TableRow>
                <TableCell 
                  colSpan={8} 
                  align="center"
                  sx={{ 
                    py: { xs: 4, sm: 8 },
                    color: darkMode ? '#b0b0b0' : '#666',
                    fontSize: { xs: '1rem', sm: '1.1rem' },
                  }}
                >
                  {searchQuery ? `No teachers found matching "${searchQuery}"` : 'No teachers found'}
                </TableCell>
              </TableRow>
            ) : (
              paginatedTeachers.map((teacher, index) => (
                <TableRow 
                  key={teacher.id}
                  sx={{
                    '&:nth-of-type(even)': {
                      backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
                    },
                    '&:hover': {
                      backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(25, 118, 210, 0.1))' : 'var(--org-primary-soft, rgba(25, 118, 210, 0.05))',
                      transform: 'scale(1.001)',
                    },
                    transition: 'all 0.2s ease',
                  }}
                >
                  <TableCell 
                    sx={{ 
                      color: darkMode ? '#ffffff' : '#2c3e50',
                      fontWeight: '500',
                      py: { xs: 1, sm: 2 },
                      fontSize: { xs: '0.8rem', sm: '0.9rem' },
                    }}
                  >
                    {String(teacher.name || '')}
                  </TableCell>
                  <TableCell 
                    sx={{ 
                      color: darkMode ? '#b0b0b0' : '#546e7a',
                      py: { xs: 1, sm: 2 },
                      fontSize: { xs: '0.8rem', sm: '0.9rem' },
                    }}
                  >
                    {String(teacher.email || '')}
                  </TableCell>
                  <TableCell 
                    sx={{ 
                      color: darkMode ? '#b0b0b0' : '#546e7a',
                      py: { xs: 1, sm: 2 },
                      fontSize: { xs: '0.8rem', sm: '0.9rem' },
                    }}
                  >
                    {String(teacher.phone || '-')}
                  </TableCell>
                  <TableCell 
                    sx={{ 
                      color: darkMode ? '#b0b0b0' : '#546e7a',
                      py: { xs: 1, sm: 2 },
                      fontSize: { xs: '0.8rem', sm: '0.9rem' },
                      maxWidth: { xs: '150px', sm: '200px' },
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    title={String(teacher.address || '')}
                  >
                    {String(teacher.address || '-')}
                  </TableCell>
                  <TableCell 
                    sx={{ 
                      color: darkMode ? '#b0b0b0' : '#546e7a',
                      py: { xs: 1, sm: 2 },
                      fontSize: { xs: '0.8rem', sm: '0.9rem' },
                    }}
                  >
                    {teacher.subjects ? (
                      Array.isArray(teacher.subjects) ? (
                        teacher.subjects.map((subject, index) => (
                          <Chip
                            key={index}
                            label={subject}
                            size="small"
                            sx={{
                              backgroundColor: darkMode ? '#333' : '#e0e0e0',
                              color: darkMode ? '#ffffff' : '#2c3e50',
                              margin: '2px',
                              borderRadius: '4px',
                              fontSize: '0.7rem',
                            }}
                          />
                        ))
                      ) : (
                        <Chip
                          label={teacher.subjects}
                          size="small"
                          sx={{
                            backgroundColor: darkMode ? '#333' : '#e0e0e0',
                            color: darkMode ? '#ffffff' : '#2c3e50',
                            borderRadius: '4px',
                            fontSize: '0.7rem',
                          }}
                        />
                      )
                    ) : (
                      '-'
                    )}
                  </TableCell>
                  <TableCell 
                    sx={{ 
                      color: darkMode ? '#b0b0b0' : '#546e7a',
                      py: { xs: 1, sm: 2 },
                      fontSize: { xs: '0.8rem', sm: '0.9rem' },
                    }}
                  >
                    {String(teacher.qualification || '-')}
                  </TableCell>
                  <TableCell 
                    sx={{ 
                      color: darkMode ? '#b0b0b0' : '#546e7a',
                      py: { xs: 1, sm: 2 },
                      fontSize: { xs: '0.8rem', sm: '0.9rem' },
                    }}
                  >
                    {teacher.experience ? `${teacher.experience} years` : '-'}
                  </TableCell>
                  <TableCell align="center" sx={{ py: { xs: 1, sm: 2 } }}>
                    <Box sx={{ 
                      display: 'flex', 
                      gap: { xs: 0.5, sm: 1 }, 
                      justifyContent: 'center',
                      flexWrap: 'wrap'
                    }}>
                      <IconButton 
                        onClick={() => handleOpenDialog(teacher)} 
                        sx={{ 
                          color: 'var(--org-primary, #1976D2)',
                          backgroundColor: 'var(--org-primary-soft, rgba(25, 118, 210, 0.1))',
                          borderRadius: '8px',
                          '&:hover': {
                            backgroundColor: 'var(--org-primary-soft, rgba(25, 118, 210, 0.2))',
                            transform: 'scale(1.1)',
                          },
                          transition: 'all 0.2s ease',
                        }}
                        size="small"
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton 
                        onClick={() => handleDelete(teacher.id)} 
                        sx={{ 
                          color: '#d32f2f',
                          backgroundColor: 'rgba(211, 47, 47, 0.1)',
                          borderRadius: '8px',
                          '&:hover': {
                            backgroundColor: 'rgba(211, 47, 47, 0.2)',
                            transform: 'scale(1.1)',
                          },
                          transition: 'all 0.2s ease',
                        }}
                        size="small"
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <TablePagination
          component="div"
          count={filteredTeachers.length}
          page={page}
          onPageChange={handleChangePage}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={handleChangeRowsPerPage}
          rowsPerPageOptions={[5, 10, 25, 50]}
          sx={{
            backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
            color: darkMode ? '#ffffff' : '#2c3e50',
            borderTop: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
            '& .MuiTablePagination-toolbar': {
              padding: '16px 24px',
            },
            '& .MuiTablePagination-selectLabel': {
              color: darkMode ? '#ffffff' : '#2c3e50',
            },
            '& .MuiTablePagination-displayedRows': {
              color: darkMode ? '#ffffff' : '#2c3e50',
            },
            '& .MuiSelect-select': {
              color: darkMode ? '#ffffff' : '#2c3e50',
            },
            '& .MuiIconButton-root': {
              color: darkMode ? '#ffffff' : '#2c3e50',
              '&:hover': {
                backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
              },
              '&.Mui-disabled': {
                color: darkMode ? 'rgba(255, 255, 255, 0.3)' : 'rgba(0, 0, 0, 0.26)',
              },
            },
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)',
            },
          }}
        />
      </TableContainer>

      {/* My Super Admin Permission Requests */}
      {myRequests.length > 0 && (
        <Paper
          elevation={0}
          sx={{
            mt: 3,
            p: 2.5,
            borderRadius: '16px',
            backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
            border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
          }}
        >
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
            My Teacher Permission Requests ({myRequests.filter((r) => r.status === 'pending').length} pending)
          </Typography>
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Action</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Teacher</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Super Admin Note</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Submitted</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {myRequests.slice(0, 10).map((reqItem) => (
                  <TableRow key={reqItem.id}>
                    <TableCell>
                      <Chip
                        size="small"
                        label={
                          reqItem.action_type === 'create'
                            ? 'Add Teacher'
                            : reqItem.action_type === 'update'
                              ? 'Edit Teacher'
                              : 'Delete Teacher'
                        }
                        color={
                          reqItem.action_type === 'delete'
                            ? 'error'
                            : reqItem.action_type === 'update'
                              ? 'info'
                              : 'primary'
                        }
                        variant="outlined"
                        sx={{ fontWeight: 600 }}
                      />
                    </TableCell>
                    <TableCell>{reqItem.target_teacher_name || reqItem.payload?.name || '-'}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={
                          reqItem.status === 'pending'
                            ? 'Waiting Super Admin'
                            : reqItem.status === 'approved'
                              ? 'Approved'
                              : 'Rejected'
                        }
                        color={
                          reqItem.status === 'approved'
                            ? 'success'
                            : reqItem.status === 'rejected'
                              ? 'error'
                              : 'warning'
                        }
                        sx={{ fontWeight: 600 }}
                      />
                    </TableCell>
                    <TableCell>{reqItem.review_note || '-'}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {reqItem.created_at ? new Date(reqItem.created_at).toLocaleString() : '-'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {/* Enhanced Add/Edit Dialog */}
      <Dialog 
        open={openDialog} 
        onClose={handleCloseDialog} 
        maxWidth="md" 
        fullWidth
        PaperProps={{
          sx: {
            backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
            color: darkMode ? '#ffffff' : '#2c3e50',
            borderRadius: { xs: 0, sm: 3 },
            boxShadow: darkMode 
              ? '0 24px 48px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.3)' 
              : '0 24px 48px rgba(0, 0, 0, 0.15), 0 8px 24px rgba(0, 0, 0, 0.1)',
            margin: { xs: 0, sm: 2 },
            maxHeight: { xs: '100vh', sm: '90vh' },
            height: { xs: '100vh', sm: 'auto' },
            overflow: 'hidden',
            border: darkMode ? '1px solid rgba(255, 255, 255, 0.12)' : '1px solid rgba(0, 0, 0, 0.06)',
            position: 'relative',
            '&::before': {
              content: '""',
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 4,
              background: 'linear-gradient(90deg, var(--org-primary, #1976D2) 0%, #42a5f5 50%, var(--org-primary, #1976D2) 100%)',
              borderRadius: { xs: 0, sm: '12px 12px 0 0' },
            }
          }
        }}
      >
        <DialogTitle sx={{
          color: darkMode ? '#ffffff' : '#2c3e50',
          borderBottom: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'}`,
          backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
          py: 3,
          px: { xs: 2, sm: 3 },
          fontSize: { xs: '1.25rem', sm: '1.5rem' },
          fontWeight: 600,
          letterSpacing: '-0.02em',
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          position: 'relative',
          zIndex: 1,
          '&::before': {
            content: '""',
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: 4,
            background: 'linear-gradient(180deg, var(--org-primary, #1976D2) 0%, #42a5f5 100%)',
          }
        }}>
          <AddIcon sx={{ 
            fontSize: { xs: '1.5rem', sm: '2rem' }, 
            color: 'var(--org-primary, #1976D2)',
            backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(25, 118, 210, 0.1))' : 'var(--org-primary-soft, rgba(25, 118, 210, 0.08))',
            borderRadius: '50%',
            p: 0.5
          }} />
          {editTeacher ? 'Edit Teacher' : 'Add New Teacher'}
        </DialogTitle>
        <DialogContent sx={{
          color: darkMode ? '#ffffff' : '#2c3e50',
          px: { xs: 2, sm: 3 },
          py: { xs: 2, sm: 3 },
          backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
          minHeight: '400px',
          overflowY: 'auto',
          '&::-webkit-scrollbar': {
            width: 8,
          },
          '&::-webkit-scrollbar-track': {
            background: darkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)',
            borderRadius: 4,
          },
          '&::-webkit-scrollbar-thumb': {
            background: darkMode ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.2)',
            borderRadius: 4,
            '&:hover': {
              background: darkMode ? 'rgba(255, 255, 255, 0.3)' : 'rgba(0, 0, 0, 0.3)',
            }
          },
          '& .MuiTypography-root': {
            color: darkMode ? '#ffffff' : '#2c3e50',
          }
        }}>
          <Stepper 
            activeStep={activeStep} 
            sx={{ 
              mb: 4, 
              mt: 2,
              backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
              borderRadius: 2,
              p: 3,
              border: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)'}`,
              '& .MuiStepConnector-root': {
                top: 22,
                left: 'calc(-50% + 16px)',
                right: 'calc(50% + 16px)',
              },
              '& .MuiStepConnector-line': {
                borderColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)',
                borderTopWidth: 2,
                borderRadius: 1,
              },
              '& .MuiStepConnector-root.Mui-active .MuiStepConnector-line': {
                borderColor: '#42a5f5',
                borderTopWidth: 3,
              },
              '& .MuiStepConnector-root.Mui-completed .MuiStepConnector-line': {
                borderColor: 'var(--org-primary, #1976D2)',
                borderTopWidth: 3,
              },
            }}
          >
            {steps.map((label, index) => (
              <Step key={label}>
                <StepLabel
                  sx={{
                    '& .MuiStepLabel-label': {
                      color: darkMode ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)',
                      fontSize: '0.875rem',
                      fontWeight: 500,
                      mt: 1,
                    },
                    '& .MuiStepLabel-label.Mui-active': {
                      color: darkMode ? '#ffffff' : 'var(--org-primary, #1976D2)',
                      fontWeight: 600,
                    },
                    '& .MuiStepLabel-label.Mui-completed': {
                      color: darkMode ? 'rgba(255, 255, 255, 0.8)' : 'var(--org-primary, #1976D2)',
                      fontWeight: 600,
                    },
                    '& .MuiStepIcon-root': {
                      fontSize: '2rem',
                      color: darkMode ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.2)',
                      borderRadius: '50%',
                      border: `2px solid ${darkMode ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.2)'}`,
                      backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
                    },
                    '& .MuiStepIcon-root.Mui-active': {
                      color: '#ffffff',
                      backgroundColor: 'var(--org-primary, #1976D2)',
                      borderColor: 'var(--org-primary, #1976D2)',
                      boxShadow: '0 4px 12px rgba(25, 118, 210, 0.3)',
                      transform: 'scale(1.1)',
                      transition: 'all 0.3s ease',
                    },
                    '& .MuiStepIcon-root.Mui-completed': {
                      color: '#ffffff',
                      backgroundColor: '#4caf50',
                      borderColor: '#4caf50',
                      boxShadow: '0 4px 12px rgba(76, 175, 80, 0.3)',
                    },
                    '& .MuiStepIcon-text': {
                      fontWeight: 600,
                      fontSize: '0.875rem',
                    },
                  }}
                >
                  {label}
                </StepLabel>
              </Step>
            ))}
          </Stepper>
          {renderStepContent(activeStep)}
          </DialogContent>
        <DialogActions sx={{
          borderTop: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'}`,
          backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
          px: 3,
          py: 2,
        }}>
          <Button onClick={handleCloseDialog}>
            Cancel
          </Button>
          {activeStep > 0 && (
            <Button onClick={handleBack}>
              Back
            </Button>
          )}
          {activeStep < steps.length - 1 ? (
            <Button
              onClick={handleNext}
              variant="contained"
            >
              Next
            </Button>
          ) : (
            <Button
              onClick={handleSave}
              variant="contained"
            >
              {editTeacher ? 'Update Teacher' : 'Send Request'}
            </Button>
          )}
          </DialogActions>
        </Dialog>

      {/* Enhanced Delete Confirmation Dialog */}
      <Dialog 
        open={!!deleteId} 
        onClose={() => setDeleteId(null)}
        PaperProps={{
          sx: {
            backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
            color: darkMode ? '#ffffff' : '#2c3e50',
            borderRadius: { xs: '12px', sm: '16px', md: '20px' },
            border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
            boxShadow: darkMode 
              ? '0 8px 32px rgba(0,0,0,0.3)'
              : '0 8px 32px rgba(0,0,0,0.1)',
          }
        }}
      >
        <DialogTitle sx={{
          borderBottom: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'}`,
          backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
          py: 3,
          px: { xs: 2, sm: 3 },
          fontSize: { xs: '1.25rem', sm: '1.5rem' },
          fontWeight: 600,
          letterSpacing: '-0.02em',
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          position: 'relative',
          zIndex: 1,
          '&::before': {
            content: '""',
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: 4,
            background: 'linear-gradient(180deg, var(--org-primary, #1976D2) 0%, #42a5f5 100%)',
          }
        }}>
          <AddIcon sx={{ 
            fontSize: { xs: '1.5rem', sm: '2rem' }, 
            color: 'var(--org-primary, #1976D2)',
            backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(25, 118, 210, 0.1))' : 'var(--org-primary-soft, rgba(25, 118, 210, 0.08))',
            borderRadius: '50%',
            p: 0.5
          }} />
          Request Delete Permission
        </DialogTitle>
        <DialogContent sx={{
          p: { xs: 2, sm: 3, md: 4 },
          color: darkMode ? '#ffffff' : '#2c3e50',
        }}>
          <DialogContentText sx={{
            color: darkMode ? '#b0b0b0' : '#546e7a',
            fontSize: { xs: '0.9rem', sm: '1rem' },
            mb: 2,
          }}>
            Deleting a teacher requires <strong>Super Admin permission</strong>. This will send a
            delete approval request to the Super Admin.
          </DialogContentText>
          <TextField
            fullWidth
            size="small"
            multiline
            minRows={2}
            label="Reason for deletion (optional)"
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
          />
        </DialogContent>
        <DialogActions sx={{
          borderTop: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'}`,
          backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
          px: 3,
          py: 2,
        }}>
          <Button 
            onClick={() => setDeleteId(null)}
            variant="outlined"
            sx={{
              borderRadius: { xs: '8px', sm: '10px', md: '12px' },
              px: { xs: 2, sm: 2.5, md: 3 },
              py: { xs: 1, sm: 1.2, md: 1.5 },
              fontWeight: 600,
              textTransform: 'none',
              fontSize: { xs: '0.85rem', sm: '0.9rem', md: '1rem' },
              minHeight: { xs: '36px', sm: '40px', md: '44px' },
            }}
          >
            Cancel
          </Button>
          <Button 
            onClick={confirmDelete} 
            color="error" 
            variant="contained"
            sx={{
              borderRadius: { xs: '8px', sm: '10px', md: '12px' },
              px: { xs: 2, sm: 2.5, md: 3 },
              py: { xs: 1, sm: 1.2, md: 1.5 },
              fontWeight: 600,
              textTransform: 'none',
              fontSize: { xs: '0.85rem', sm: '0.9rem', md: '1rem' },
              minHeight: { xs: '36px', sm: '40px', md: '44px' },
              boxShadow: darkMode 
                ? '0 4px 16px rgba(211, 47, 47, 0.3)'
                : '0 4px 16px rgba(211, 47, 47, 0.2)',
              '&:hover': {
                backgroundColor: '#c62828',
                transform: 'translateY(-2px)',
                boxShadow: darkMode 
                  ? '0 6px 20px rgba(211, 47, 47, 0.4)'
                  : '0 6px 20px rgba(211, 47, 47, 0.3)',
              },
              transition: 'all 0.3s ease',
            }}
          >
            Request Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* Enhanced Snackbar */}
        <Snackbar
          open={snackbar.open}
        autoHideDuration={6000}
          onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        sx={{
          zIndex: 9999, // Ensure it appears above navigation bar
          mt: 8, // Add top margin to account for navigation bar height
        }}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          variant="filled"
          sx={{
            width: '100%',
            borderRadius: { xs: '8px', sm: '10px', md: '12px' },
            fontSize: { xs: '0.85rem', sm: '0.9rem', md: '1rem' },
            fontWeight: 500,
            boxShadow: darkMode 
              ? '0 4px 20px rgba(0,0,0,0.3)'
              : '0 4px 20px rgba(0,0,0,0.1)',
            zIndex: 9999, // Ensure Alert also has high z-index
          }}
        >
            {snackbar.message}
          </Alert>
        </Snackbar>

      {/* Teacher Admin Assignment Dialog */}
      <TeacherAdminAssignmentDialog
        open={teacherAdminAssignmentDialog.open}
        onClose={handleCloseTeacherAdminAssignment}
        onAssignmentComplete={handleTeacherAdminAssignmentComplete}
      />
    </Box>
  );
};

export default Teachers; 
