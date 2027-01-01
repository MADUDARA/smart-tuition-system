import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  CircularProgress,
  Grid,
  Switch,
  FormControlLabel,
} from '@mui/material';
import {
  Add as AddIcon,
  Search as SearchIcon,
  PhotoCamera as PhotoCameraIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Assignment as AssignmentIcon,
  Clear as ClearIcon,
  CoPresent as TeacherHeaderIcon,
  Download as DownloadIcon,
  Send as SendIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../../context/ThemeContext';
import { useLanguage } from '../../../context/LanguageContext';
import { useOrganization } from '../../../context/OrganizationContext';
import AdminIdCard from '../../../components/AdminIdCard';
import ImageUpload from '../../../components/ImageUpload';
import TeacherRequestNotification from '../../../components/TeacherRequestNotification';
import TeacherAdminAssignmentDialog from '../../../components/TeacherAdminAssignmentDialog';
import QRCode from 'qrcode';
import html2canvas from 'html2canvas';
import io from 'socket.io-client';
import { getBackendUrl } from '../../../utils/networkConfig';

const steps = ['Basic Information', 'ID Card Preview'];

const Teachers = () => {
  const { darkMode } = useThemeContext();
  const { t } = useLanguage();
  const { settings: orgSettings } = useOrganization();
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  const isSuperAdmin = currentUser?.role === 'superAdmin';
  const [teachers, setTeachers] = useState([]);
  const [teacherRequests, setTeacherRequests] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [showAllRequests, setShowAllRequests] = useState(false);
  const [requestActionLoading, setRequestActionLoading] = useState(null);
  const [rejectDialog, setRejectDialog] = useState({ open: false, request: null, reason: '' });
  const [deleteReason, setDeleteReason] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [experienceFilter, setExperienceFilter] = useState('all');
  const [openDialog, setOpenDialog] = useState(false);
  const [editTeacher, setEditTeacher] = useState(null);
  const [activeStep, setActiveStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    id: '',
    name: '',
    email: '',
    password: 'password123',
    phone: '',
    address: '',
    subjects: '',
    qualification: '',
    experience: 0,
    description: '',
    institute_share_type: 'percentage',
    institute_share_percentage: orgSettings?.defaultInstituteShare ?? 20,
    monthly_rental: 0,
    profileImage: null,
  });
  const [formErrors, setFormErrors] = useState({});
  const [imagePreview, setImagePreview] = useState(null);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [idCardPreview, setIdCardPreview] = useState(null);
  const [sendingIdEmail, setSendingIdEmail] = useState(false);
  const idCardRef = useRef(null);
  const [deleteId, setDeleteId] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [teacherRequest, setTeacherRequest] = useState(null);
  const [showRequestDialog, setShowRequestDialog] = useState(false);
  const [socket, setSocket] = useState(null);
  const [teacherAdminAssignmentDialog, setTeacherAdminAssignmentDialog] = useState({ open: false });

  // Super Admin self-teaching profile state (same account, 100% institute share)
  const [superAdminTeaching, setSuperAdminTeaching] = useState({
    enabled: false,
    loading: false,
    saving: false,
    dialogOpen: false,
    subjects: '',
    qualification: 'Institute Owner / Lead Lecturer',
    experience: 0,
    address: '',
    phone: '',
    description: '',
  });

  // Socket.IO setup for real-time notifications
  useEffect(() => {
    const newSocket = io(getBackendUrl());
    setSocket(newSocket);

    // Join room based on role
    if (isSuperAdmin) {
      newSocket.emit('join', 'super_admin_room');
    } else if (currentUser?.email) {
      newSocket.emit('join', currentUser.email);
    }

    // Listen for teacher requests (Super Admin)
    newSocket.on('teacher_request', (request) => {
      if (isSuperAdmin) {
        fetchTeacherRequests();
        setTeacherRequest(request);
        setShowRequestDialog(true);
      }
    });

    // Listen for teacher request approval/rejection (Sub Admin / Custom Admin)
    newSocket.on('teacher_request_response', (response) => {
      if (!isSuperAdmin) {
        if (response.type === 'teacher_request_approved') {
          setSnackbar({
            open: true,
            message: `Teacher ${response.action_type || ''} request approved by ${response.adminName}!`,
            severity: 'success',
          });
          fetchTeachers();
          fetchMyRequests();
        } else if (response.type === 'teacher_request_rejected') {
          setSnackbar({
            open: true,
            message: `Teacher request rejected by ${response.adminName}. Reason: ${response.reason || 'Not specified'}`,
            severity: 'error',
          });
          fetchMyRequests();
        }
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

  const fetchTeacherRequests = async () => {
    if (!isSuperAdmin) return;
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch('http://localhost:5000/api/teacher-requests?status=all', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setTeacherRequests(Array.isArray(json.data) ? json.data : []);
      }
    } catch (err) {
      console.error('Error loading teacher action requests:', err);
    }
  };

  const handleApprovePendingRequest = async (reqItem) => {
    setRequestActionLoading(reqItem.id);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:5000/api/teacher-requests/${reqItem.id}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to approve request');
      }
      setSnackbar({
        open: true,
        message: json.message || 'Teacher request approved and applied!',
        severity: 'success',
      });
      fetchTeachers();
      fetchTeacherRequests();
    } catch (err) {
      setSnackbar({ open: true, message: err.message, severity: 'error' });
    } finally {
      setRequestActionLoading(null);
    }
  };

  const handleConfirmRejectRequest = async () => {
    const reqItem = rejectDialog.request;
    if (!reqItem) return;
    setRequestActionLoading(reqItem.id);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:5000/api/teacher-requests/${reqItem.id}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reason: rejectDialog.reason.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to reject request');
      }
      setSnackbar({ open: true, message: 'Teacher request rejected.', severity: 'info' });
      setRejectDialog({ open: false, request: null, reason: '' });
      fetchTeacherRequests();
    } catch (err) {
      setSnackbar({ open: true, message: err.message, severity: 'error' });
    } finally {
      setRequestActionLoading(null);
    }
  };

  const fetchMyRequests = async () => {
    if (isSuperAdmin) return;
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
      console.error('Error loading my teacher requests:', err);
    }
  };

  const fetchSuperAdminTeacherProfile = async () => {
    if (!isSuperAdmin) return;
    try {
      setSuperAdminTeaching((prev) => ({ ...prev, loading: true }));
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${getBackendUrl()}/api/teachers/super-admin-profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        const p = json.profile || {};
        setSuperAdminTeaching((prev) => ({
          ...prev,
          enabled: Boolean(json.enabled),
          subjects: p.subjects || prev.subjects || '',
          qualification: p.qualification || 'Institute Owner / Lead Lecturer',
          experience: Number(p.experience) || 0,
          address: p.address || '',
          phone: p.phone || '',
          description: p.description || '',
          loading: false,
        }));
      } else {
        setSuperAdminTeaching((prev) => ({ ...prev, loading: false }));
      }
    } catch (err) {
      console.error('Error loading Super Admin teaching profile:', err);
      setSuperAdminTeaching((prev) => ({ ...prev, loading: false }));
    }
  };

  const handleToggleSuperAdminTeaching = async (nextEnabled) => {
    if (nextEnabled) {
      setSuperAdminTeaching((prev) => ({ ...prev, dialogOpen: true }));
      return;
    }
    try {
      setSuperAdminTeaching((prev) => ({ ...prev, saving: true }));
      const token = localStorage.getItem('token');
      const res = await fetch(`${getBackendUrl()}/api/teachers/super-admin-profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ enabled: false }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Could not disable Super Admin teaching mode');
      }
      setSuperAdminTeaching((prev) => ({ ...prev, enabled: false, saving: false }));
      setSnackbar({ open: true, message: json.message || 'Super Admin teaching profile disabled.', severity: 'info' });
      fetchTeachers();
    } catch (err) {
      setSuperAdminTeaching((prev) => ({ ...prev, saving: false }));
      setSnackbar({ open: true, message: err.message || 'Failed to update profile', severity: 'error' });
    }
  };

  const handleSaveSuperAdminTeachingProfile = async () => {
    if (!String(superAdminTeaching.subjects || '').trim()) {
      setSnackbar({ open: true, message: 'Please select your primary teaching subject.', severity: 'error' });
      return;
    }
    try {
      setSuperAdminTeaching((prev) => ({ ...prev, saving: true }));
      const token = localStorage.getItem('token');
      const res = await fetch(`${getBackendUrl()}/api/teachers/super-admin-profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          enabled: true,
          subjects: superAdminTeaching.subjects,
          qualification: superAdminTeaching.qualification,
          experience: Number(superAdminTeaching.experience) || 0,
          address: superAdminTeaching.address,
          phone: superAdminTeaching.phone,
          description: superAdminTeaching.description,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Could not save Super Admin teaching profile');
      }
      setSuperAdminTeaching((prev) => ({ ...prev, enabled: true, saving: false, dialogOpen: false }));
      setSnackbar({
        open: true,
        message: json.message || 'Super Admin teaching profile enabled (100% Institute Revenue)!',
        severity: 'success',
      });
      fetchTeachers();
    } catch (err) {
      setSuperAdminTeaching((prev) => ({ ...prev, saving: false }));
      setSnackbar({ open: true, message: err.message || 'Failed to save teaching profile', severity: 'error' });
    }
  };

  // Load teachers on component mount
  useEffect(() => {
    fetchTeachers();
    if (isSuperAdmin) {
      fetchTeacherRequests();
      fetchSuperAdminTeacherProfile();
    } else {
      fetchMyRequests();
    }
  }, []);

  const teacherSubjectOptions = useMemo(() => {
    const set = new Set(orgSettings.subjects || []);
    teachers.forEach((teacher) => {
      if (Array.isArray(teacher.subjects)) {
        teacher.subjects.forEach((s) => s && set.add(s));
      } else if (teacher.subjects) {
        String(teacher.subjects).split(',').map((s) => s.trim()).filter(Boolean).forEach((s) => set.add(s));
      }
    });
    return Array.from(set).sort();
  }, [orgSettings.subjects, teachers]);

  // Filter teachers based on search query, subject, and experience
  const filteredTeachers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return teachers.filter((teacher) => {
      if (subjectFilter !== 'all') {
        const subjStr = Array.isArray(teacher.subjects)
          ? teacher.subjects.join(', ')
          : String(teacher.subjects || '');
        if (!subjStr.toLowerCase().includes(subjectFilter.toLowerCase())) return false;
      }
      if (experienceFilter !== 'all') {
        const exp = Number(teacher.experience) || 0;
        if (experienceFilter === '0-2' && exp > 2) return false;
        if (experienceFilter === '3-5' && (exp < 3 || exp > 5)) return false;
        if (experienceFilter === '6-10' && (exp < 6 || exp > 10)) return false;
        if (experienceFilter === '10+' && exp <= 10) return false;
      }
      if (!query) return true;
      return (
        teacher.name?.toLowerCase().includes(query) ||
        teacher.email?.toLowerCase().includes(query) ||
        teacher.phone?.toLowerCase().includes(query) ||
        teacher.address?.toLowerCase().includes(query) ||
        String(teacher.subjects || '').toLowerCase().includes(query) ||
        teacher.qualification?.toLowerCase().includes(query)
      );
    });
  }, [teachers, searchQuery, subjectFilter, experienceFilter]);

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

  const generateNextTeacherId = () => {
    const existingNumbers = teachers
      .map((t) => String(t.id || ''))
      .filter((id) => /^TCH_\d+$/.test(id))
      .map((id) => parseInt(id.split('_')[1], 10))
      .filter((num) => !Number.isNaN(num));
    const nextNum = existingNumbers.length > 0 ? Math.max(...existingNumbers) + 1 : 1;
    return `TCH_${String(nextNum).padStart(3, '0')}`;
  };

  useEffect(() => {
    const generateTeacherQR = async () => {
      if (!openDialog || activeStep !== 1) return;
      const teacherId = form.id || editTeacher?.id || generateNextTeacherId();
      const qrPayload = {
        id: teacherId,
        name: form.name || 'Teacher',
        email: form.email || '',
        phone: form.phone || '',
        subjects: form.subjects || '',
        qualification: form.qualification || '',
        role: 'teacher',
      };
      try {
        const url = await QRCode.toDataURL(JSON.stringify(qrPayload), {
          width: 240,
          margin: 1,
          color: {
            dark: '#0F172A',
            light: '#FFFFFF',
          },
        });
        setQrCodeUrl(url);
      } catch (err) {
        console.error('Error generating teacher QR code:', err);
        setQrCodeUrl('');
      }
    };
    generateTeacherQR();
  }, [openDialog, activeStep, form.id, form.name, form.email, form.phone, form.subjects, form.qualification, editTeacher]);

  const handleSaveIdCard = async () => {
    if (!idCardRef.current) return;
    try {
      const canvas = await html2canvas(idCardRef.current, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
        allowTaint: false,
      });
      const dataUrl = canvas.toDataURL('image/png', 0.95);
      setIdCardPreview(dataUrl);
      setSnackbar({
        open: true,
        message: 'ID Card image generated! Ready to download or email.',
        severity: 'success',
      });
    } catch (err) {
      console.error('Error generating teacher ID card:', err);
      setSnackbar({
        open: true,
        message: 'Failed to generate ID Card image. Please try again.',
        severity: 'error',
      });
    }
  };

  const handleSendIdCardEmail = async () => {
    if (!form.email) {
      setSnackbar({
        open: true,
        message: 'Please enter a valid teacher email address first.',
        severity: 'warning',
      });
      return;
    }

    setSendingIdEmail(true);
    try {
      let imageDataUrl = idCardPreview;
      if (!imageDataUrl && idCardRef.current) {
        const canvas = await html2canvas(idCardRef.current, {
          backgroundColor: '#ffffff',
          scale: 2,
          useCORS: true,
          allowTaint: false,
        });
        imageDataUrl = canvas.toDataURL('image/png', 0.95);
        setIdCardPreview(imageDataUrl);
      }

      if (!imageDataUrl) {
        throw new Error('Could not generate ID card preview.');
      }

      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/users/send-id-card', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: form.email,
          name: form.name || 'Teacher',
          id: form.id || editTeacher?.id || generateNextTeacherId(),
          role: 'Faculty / Teacher',
          idCardImage: imageDataUrl,
        }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Failed to send ID card email.');
      }

      setSnackbar({
        open: true,
        message: `ID card sent to ${form.email}`,
        severity: 'success',
      });
    } catch (err) {
      console.error('Error sending teacher ID card email:', err);
      setSnackbar({
        open: true,
        message: err.message || 'Failed to send ID card email.',
        severity: 'error',
      });
    } finally {
      setSendingIdEmail(false);
    }
  };

  const handleOpenDialog = (teacher = null) => {
    setShowPassword(false);
    if (teacher) {
      setEditTeacher(teacher);
      setForm({
        id: teacher.id || '',
        name: teacher.name || '',
        email: teacher.email || '',
        password: '',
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
            : (orgSettings?.defaultInstituteShare ?? 20),
        monthly_rental:
          teacher.monthly_rental !== undefined && teacher.monthly_rental !== null
            ? Number(teacher.monthly_rental)
            : 0,
        profileImage: null,
      });
      const rawPic = teacher.profile_picture;
      const picUrl = rawPic
        ? (/^https?:\/\//i.test(rawPic)
          ? rawPic
          : `http://localhost:5000/${String(rawPic).replace(/\\/g, '/').replace(/^.*?(uploads\/)/i, '$1').replace(/^\/+/, '')}`)
        : null;
      setImagePreview(picUrl);
    } else {
      setEditTeacher(null);
      setForm({
        id: generateNextTeacherId(),
        name: '',
        email: '',
        password: 'password123',
        phone: '',
        address: '',
        subjects: '',
        qualification: '',
        experience: 0,
        description: '',
        institute_share_type: 'percentage',
        institute_share_percentage: orgSettings?.defaultInstituteShare ?? 20,
        monthly_rental: 0,
        profileImage: null,
      });
      setImagePreview(null);
    }
    setIdCardPreview(null);
    setQrCodeUrl('');
    setFormErrors({});
    setActiveStep(0);
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditTeacher(null);
    setShowPassword(false);
    setForm({
      id: '',
      name: '',
      email: '',
      password: 'password123',
      phone: '',
      address: '',
      subjects: '',
      qualification: '',
      experience: 0,
      description: '',
      institute_share_type: 'percentage',
      institute_share_percentage: orgSettings?.defaultInstituteShare ?? 20,
      monthly_rental: 0,
      profileImage: null,
    });
    setImagePreview(null);
    setIdCardPreview(null);
    setQrCodeUrl('');
    setFormErrors({});
    setActiveStep(0);
  };

  const validateTeacherForm = () => {
    const errs = {};
    const nameVal = String(form.name || '').trim();
    const emailVal = String(form.email || '').trim();
    const passwordVal = String(form.password || '');
    const phoneDigits = String(form.phone || '').replace(/\D/g, '');
    const addressVal = String(form.address || '').trim();
    const subjectVal = String(form.subjects || '').trim();
    const qualVal = String(form.qualification || '').trim();

    if (!nameVal || nameVal.length < 2) {
      errs.name = 'Name is required (at least 2 characters)';
    }
    if (!emailVal || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
      errs.email = 'Please enter a valid email address';
    }
    if (!editTeacher) {
      if (!passwordVal || passwordVal.length < 6) {
        errs.password = 'Password is required (at least 6 characters)';
      }
    } else if (passwordVal && passwordVal.length < 6) {
      errs.password = 'New password must be at least 6 characters';
    }
    if (phoneDigits.length < 9) {
      errs.phone = 'Please enter a valid phone number';
    }
    if (!addressVal) {
      errs.address = 'Address is required';
    }
    if (!subjectVal) {
      errs.subjects = 'Please select a subject';
    }
    if (!qualVal) {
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
              id="teacher-profile-upload"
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
                    borderColor: 'var(--org-primary, #4F46E5)',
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
                    borderColor: 'var(--org-primary, #4F46E5)',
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
                label={editTeacher ? 'Password (Saved — Enter New to Change)' : 'Password'}
                placeholder={editTeacher ? '•••••••• (saved — leave blank to keep current)' : 'Enter password'}
                helperText={
                  formErrors.password ||
                  (editTeacher
                    ? 'Existing password is encrypted for security. Leave blank to keep it, or type a new one to change it.'
                    : '')
                }
                error={!!formErrors.password}
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={e => {
                  setForm({ ...form, password: e.target.value });
                  if (formErrors.password) setFormErrors(prev => ({ ...prev, password: '' }));
                }}
                required={!editTeacher}
                InputLabelProps={editTeacher ? { shrink: true } : undefined}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowPassword(prev => !prev)}
                        edge="end"
                        sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}
                      >
                        {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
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
                      borderColor: 'var(--org-primary, #4F46E5)',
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
                    borderColor: 'var(--org-primary, #4F46E5)',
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
                    borderColor: 'var(--org-primary, #4F46E5)',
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
                      borderColor: 'var(--org-primary, #4F46E5)',
                    },
                  },
                  '& .MuiSelect-select': {
                    color: darkMode ? '#ffffff' : '#2c3e50',
                  },
                }}
              >
                {Array.from(
                  new Set([...(orgSettings.subjects || []), ...(form.subjects ? [form.subjects] : [])])
                ).map((subject) => (
                  <MenuItem key={subject} value={subject}>
                    {subject}
                  </MenuItem>
                ))}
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
                    borderColor: 'var(--org-primary, #4F46E5)',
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
                    borderColor: 'var(--org-primary, #4F46E5)',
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

            {/* Institute Share / Revenue-Sharing Terms */}
            <Box
              sx={{
                p: 2.25,
                borderRadius: '12px',
                backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.08)' : '#F8FAFC',
                border: `1px solid ${darkMode ? 'rgba(129, 140, 248, 0.28)' : '#CBD5E1'}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              <Box>
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 700, color: darkMode ? '#E2E8F0' : '#0F172A' }}
                >
                  Institute Share Terms
                </Typography>
                <Typography
                  variant="caption"
                  sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block' }}
                >
                  Choose how the institute earns its share from this teacher (Super Admin revenue is calculated from all teachers&apos; institute shares).
                </Typography>
              </Box>

              <FormControl fullWidth required>
                <InputLabel sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                  Institute Share Type
                </InputLabel>
                <Select
                  value={form.institute_share_type || 'percentage'}
                  label="Institute Share Type *"
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      institute_share_type: nextType,
                      institute_share_percentage:
                        nextType === 'owner'
                          ? 100
                          : nextType === 'rental'
                            ? 0
                            : (Number(prev.institute_share_percentage) || (orgSettings?.defaultInstituteShare ?? 20)),
                      monthly_rental:
                        nextType === 'owner' || nextType === 'percentage'
                          ? 0
                          : (Number(prev.monthly_rental) || 0),
                    }));
                    setFormErrors((prev) => ({
                      ...prev,
                      institute_share_percentage: '',
                      monthly_rental: '',
                    }));
                  }}
                  MenuProps={{
                    PaperProps: {
                      sx: {
                        backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                        color: darkMode ? '#F8FAFC' : '#0F172A',
                        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.24)' : '#E2E8F0'}`,
                      },
                    },
                  }}
                  sx={{
                    '& .MuiSelect-select': {
                      color: darkMode ? '#ffffff' : '#2c3e50',
                    },
                  }}
                >
                  <MenuItem value="percentage">Monthly Revenue (%) — Percentage of Student Fees</MenuItem>
                  <MenuItem value="rental">Monthly Rental — Fixed Monthly Amount ({orgSettings?.currency || 'LKR'})</MenuItem>
                  <MenuItem value="both">Monthly Revenue (%) + Monthly Rental</MenuItem>
                  <MenuItem value="owner">Institute Owner / Super Admin — 100% Institute Revenue</MenuItem>
                </Select>
              </FormControl>

              {form.institute_share_type === 'owner' && (
                <Alert
                  severity="info"
                  sx={{
                    borderRadius: '10px',
                    py: 0.5,
                    backgroundColor: darkMode ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5',
                    color: darkMode ? '#A7F3D0' : '#065F46',
                    border: `1px solid ${darkMode ? 'rgba(16, 185, 129, 0.35)' : '#A7F3D0'}`,
                    '& .MuiAlert-icon': { color: '#10B981' },
                  }}
                >
                  <strong>100% Institute Revenue:</strong> All student fees collected from this owner / Super Admin teacher&apos;s classes go directly to Super Admin revenue (Teacher Payout: {orgSettings?.currency || 'LKR'} 0).
                </Alert>
              )}

              <Grid container spacing={2}>
                {(form.institute_share_type === 'percentage' || form.institute_share_type === 'both') && (
                  <Grid item xs={12} sm={form.institute_share_type === 'both' ? 6 : 12}>
                    <TextField
                      fullWidth
                      required
                      label="Institute Share (%)"
                      type="number"
                      value={form.institute_share_percentage}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          institute_share_percentage: raw === '' ? '' : Number(raw),
                        }));
                        if (formErrors.institute_share_percentage) {
                          setFormErrors((prev) => ({ ...prev, institute_share_percentage: '' }));
                        }
                      }}
                      inputProps={{ min: 0, max: 100, step: 0.5 }}
                      error={!!formErrors.institute_share_percentage}
                      helperText={
                        formErrors.institute_share_percentage ||
                        `Institute takes ${Number(form.institute_share_percentage) || 0}% of student fees (Teacher keeps ${Math.max(0, 100 - (Number(form.institute_share_percentage) || 0))}%)`
                      }
                      sx={{
                        '& .MuiInputBase-input': { color: darkMode ? '#ffffff' : '#2c3e50' },
                        '& .MuiInputLabel-root': { color: darkMode ? '#b0b0b0' : '#546e7a' },
                      }}
                    />
                  </Grid>
                )}

                {(form.institute_share_type === 'rental' || form.institute_share_type === 'both') && (
                  <Grid item xs={12} sm={form.institute_share_type === 'both' ? 6 : 12}>
                    <TextField
                      fullWidth
                      required
                      label={`Monthly Rental (${orgSettings?.currency || 'LKR'})`}
                      type="number"
                      value={form.monthly_rental}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          monthly_rental: raw === '' ? '' : Number(raw),
                        }));
                        if (formErrors.monthly_rental) {
                          setFormErrors((prev) => ({ ...prev, monthly_rental: '' }));
                        }
                      }}
                      inputProps={{ min: 0, step: 500 }}
                      error={!!formErrors.monthly_rental}
                      helperText={
                        formErrors.monthly_rental ||
                        `Fixed ${orgSettings?.currency || 'LKR'} ${(Number(form.monthly_rental) || 0).toLocaleString()} / month institute revenue`
                      }
                      sx={{
                        '& .MuiInputBase-input': { color: darkMode ? '#ffffff' : '#2c3e50' },
                        '& .MuiInputLabel-root': { color: darkMode ? '#b0b0b0' : '#546e7a' },
                      }}
                    />
                  </Grid>
                )}
              </Grid>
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
                    borderColor: 'var(--org-primary, #4F46E5)',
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
          <Box sx={{ mt: 2, mb: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2.5 }}>
            <Box
              ref={idCardRef}
              id="teacher-id-card-preview"
              sx={{
                display: 'inline-flex',
                borderRadius: '18px',
                transition: 'transform 0.25s ease',
                '&:hover': {
                  transform: 'translateY(-3px)',
                },
              }}
            >
              <AdminIdCard
                formData={{
                  id: form.id || editTeacher?.id || generateNextTeacherId(),
                  name: form.name || 'Teacher Name',
                  email: form.email || '',
                }}
                role="teacher"
                imagePreview={imagePreview}
                qrCodeUrl={qrCodeUrl}
              />
            </Box>

            <Typography
              variant="caption"
              sx={{
                textAlign: 'center',
                color: darkMode ? '#94A3B8 !important' : '#64748B !important',
                fontSize: '0.82rem',
              }}
            >
              Standard Teacher ID Card Preview (CR80 Portrait)
            </Typography>

            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, justifyContent: 'center' }}>
              <Button
                variant="contained"
                onClick={handleSaveIdCard}
                sx={{
                  background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                  color: '#FFFFFF',
                  borderRadius: '10px',
                  px: 2.5,
                  py: 1,
                  fontWeight: 700,
                  textTransform: 'none',
                  '&:hover': { background: 'var(--org-primary-dark, #4338CA)' },
                }}
              >
                Save ID Card
              </Button>

              <Button
                variant="outlined"
                disabled={!idCardPreview}
                startIcon={<DownloadIcon fontSize="small" />}
                onClick={() => {
                  if (!idCardPreview) return;
                  const link = document.createElement('a');
                  link.href = idCardPreview;
                  link.download = `${form.id || editTeacher?.id || 'teacher_id_card'}.png`;
                  link.click();
                }}
                sx={{
                  borderColor: darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.5))' : 'var(--org-primary-border, #C7D2FE)',
                  color: darkMode ? '#A5B4FC' : 'var(--org-primary, #4F46E5)',
                  borderRadius: '10px',
                  px: 2.5,
                  py: 1,
                  fontWeight: 600,
                  textTransform: 'none',
                  '&:hover': {
                    borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                    backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.14))' : 'var(--org-primary-soft, #EEF2FF)',
                  },
                  '&.Mui-disabled': {
                    borderColor: darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0',
                    color: darkMode ? '#64748B' : '#94A3B8',
                  },
                }}
              >
                Download PNG
              </Button>

              <Button
                variant="contained"
                disabled={sendingIdEmail || !form.email}
                startIcon={
                  sendingIdEmail
                    ? <CircularProgress size={16} color="inherit" />
                    : <SendIcon fontSize="small" />
                }
                onClick={handleSendIdCardEmail}
                sx={{
                  background: 'linear-gradient(135deg, var(--org-secondary, #0D9488) 0%, var(--org-secondary-dark, #0F766E) 100%)',
                  color: '#FFFFFF',
                  borderRadius: '10px',
                  px: 2.5,
                  py: 1,
                  fontWeight: 700,
                  textTransform: 'none',
                  '&:hover': { background: 'var(--org-secondary-dark, #0F766E)' },
                  '&.Mui-disabled': {
                    background: darkMode ? 'rgba(148, 163, 184, 0.18)' : '#E2E8F0',
                    color: darkMode ? '#64748B' : '#94A3B8',
                  },
                }}
              >
                {sendingIdEmail ? 'Sending...' : 'Send ID to Email'}
              </Button>
            </Box>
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

      if (!editTeacher && (!form.password || form.password.trim().length < 6)) {
        setSnackbar({ open: true, message: 'Password must be at least 6 characters long.', severity: 'error' });
        return;
      }
      if (editTeacher && form.password && form.password.trim().length > 0 && form.password.trim().length < 6) {
        setSnackbar({ open: true, message: 'New password must be at least 6 characters long.', severity: 'error' });
        return;
      }

      // Non-Super Admin (e.g. Custom Admin) must submit a permission request to Super Admin
      if (!isSuperAdmin) {
        const reqRes = await fetch('http://localhost:5000/api/teacher-requests/create', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            action_type: editTeacher ? 'update' : 'create',
            target_teacher_id: editTeacher ? editTeacher.id : null,
            teacherData: {
              name: form.name,
              email: form.email,
              ...(!editTeacher || (form.password && form.password.trim()) ? { password: form.password.trim() } : {}),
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
            }
          })
        });
        const reqJson = await reqRes.json().catch(() => ({}));
        if (!reqRes.ok) {
          throw new Error(reqJson.message || 'Failed to submit teacher permission request');
        }
        setSnackbar({
          open: true,
          message: editTeacher
            ? 'Teacher edit request sent to Super Admin for permission!'
            : 'Teacher add request sent to Super Admin for permission!',
          severity: 'info',
        });
        fetchMyRequests();
        handleCloseDialog();
        return;
      }

      const formData = new FormData();
      formData.append('name', form.name);
      formData.append('email', form.email);
      if (!editTeacher || (form.password && form.password.trim())) {
        formData.append('password', form.password.trim());
      }
      formData.append('phone', form.phone);
      formData.append('address', form.address);
      formData.append('subjects', form.subjects);
      formData.append('qualification', form.qualification);
      formData.append('experience', form.experience.toString());
      formData.append('description', form.description || '');
      formData.append('institute_share_type', form.institute_share_type || 'percentage');
      formData.append(
        'institute_share_percentage',
        String(
          form.institute_share_type === 'owner'
            ? 100
            : form.institute_share_type === 'rental'
              ? 0
              : (Number(form.institute_share_percentage) || 0)
        )
      );
      formData.append(
        'monthly_rental',
        String(
          form.institute_share_type === 'owner' || form.institute_share_type === 'percentage'
            ? 0
            : (Number(form.monthly_rental) || 0)
        )
      );

      if (form.profileImage) {
        formData.append('id_card', form.profileImage);
      }

      const url = editTeacher
        ? `http://localhost:5000/api/teachers/${editTeacher.id}`
        : 'http://localhost:5000/api/teachers/register';

      const response = await fetch(url, {
        method: editTeacher ? 'PUT' : 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Failed to save teacher');
      }

      setSnackbar({ 
        open: true, 
        message: editTeacher ? 'Teacher updated successfully!' : 'Teacher added successfully!', 
        severity: 'success' 
      });
      
      handleCloseDialog();
      
      // Clear search query to show the newly added/updated teacher
      setSearchQuery('');
      setPage(0); // Reset to first page
      
      // Refresh the teachers list
      fetchTeachers();
      
    } catch (error) {
      console.error('Error saving teacher:', error);
      setSnackbar({ 
        open: true, 
        message: error.message || 'Failed to save teacher. Please try again.', 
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

      // Non-Super Admin must request Super Admin permission before deleting a teacher
      if (!isSuperAdmin) {
        const target = teachers.find((t) => String(t.id) === String(deleteId));
        const reqRes = await fetch('http://localhost:5000/api/teacher-requests/create', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            action_type: 'delete',
            target_teacher_id: deleteId,
            teacherData: target ? { name: target.name, email: target.email, subjects: target.subjects } : {},
            reason: deleteReason.trim(),
          })
        });
        const reqJson = await reqRes.json().catch(() => ({}));
        if (!reqRes.ok) {
          throw new Error(reqJson.message || 'Failed to submit delete request');
        }
        setSnackbar({
          open: true,
          message: 'Teacher delete request sent to Super Admin for permission!',
          severity: 'info'
        });
        setDeleteId(null);
        setDeleteReason('');
        fetchMyRequests();
        return;
      }

      const response = await fetch(`http://localhost:5000/api/teachers/${deleteId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.message || 'Failed to delete teacher');
      }

      setSnackbar({ open: true, message: 'Teacher deleted successfully!', severity: 'success' });
      setDeleteId(null);
      
      // Refresh the teachers list
      fetchTeachers();
    } catch (error) {
      console.error('Error deleting teacher:', error);
      setSnackbar({ 
        open: true, 
        message: error.message || 'Failed to delete teacher. Please try again.', 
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
      width: '100%',
      minHeight: '100%',
      backgroundColor: darkMode ? '#0B1120' : '#F8FAFC',
      px: { xs: 2, md: 3 },
      pb: 3,
      boxSizing: 'border-box',
    }}>
      {/* Enhanced Responsive Header */}
      <Box sx={{ 
        display: 'flex', 
        flexDirection: { xs: 'column', sm: 'row' },
        justifyContent: 'space-between', 
        alignItems: { xs: 'stretch', sm: 'center' }, 
        mb: 3,
        p: { xs: 2.5, sm: 3 },
        backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
        borderRadius: '16px',
        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
        boxShadow: darkMode 
          ? '0 8px 24px rgba(0, 0, 0, 0.28)'
          : '0 4px 20px rgba(15, 23, 42, 0.05)',
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: { xs: 2, sm: 0 } }}>
          <Avatar
            sx={{
              background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
              width: { xs: 48, sm: 54 },
              height: { xs: 48, sm: 54 },
              borderRadius: '14px',
              boxShadow: '0 8px 20px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
            }}
          >
            <TeacherHeaderIcon sx={{ color: '#FFFFFF', fontSize: { xs: 24, sm: 28 } }} />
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
              {t('teachers.title')}
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: darkMode ? '#94A3B8' : '#64748B',
                fontSize: { xs: '0.875rem', sm: '0.95rem' },
              }}
            >
              {t('teachers.subtitle')}
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, flexDirection: { xs: 'column', sm: 'row' } }}>
          <Button
            variant="outlined"
            startIcon={<AssignmentIcon />}
            onClick={handleOpenTeacherAdminAssignment}
            sx={{
              borderColor: darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.5))' : 'var(--org-primary-border, #C7D2FE)',
              color: darkMode ? '#A5B4FC' : 'var(--org-primary, #4F46E5)',
              borderRadius: '12px',
              px: 2.5,
              py: 1.2,
              fontWeight: 600,
              textTransform: 'none',
              fontSize: '0.92rem',
              '&:hover': {
                borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.14))' : 'var(--org-primary-soft, #EEF2FF)',
              },
            }}
          >
            {t('teachers.assignAdmin')}
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => handleOpenDialog()}
            sx={{
              background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
              color: '#FFFFFF',
              borderRadius: '12px',
              px: 3,
              py: 1.25,
              fontWeight: 700,
              textTransform: 'none',
              fontSize: '0.95rem',
              boxShadow: '0 6px 18px var(--org-primary-border, rgba(79, 70, 229, 0.35))',
              '&:hover': {
                background: 'var(--org-primary-dark, #4338CA)',
                transform: 'translateY(-1px)',
                boxShadow: '0 8px 22px var(--org-primary-border, rgba(79, 70, 229, 0.45))',
              },
              transition: 'all 0.2s ease',
            }}
          >
            {t('teachers.addButton')}
          </Button>
        </Box>
      </Box>

      {/* Super Admin Also Teaches Card (reuses existing Super Admin account, 100% Institute Revenue) */}
      {isSuperAdmin && (
        <Paper
          elevation={0}
          sx={{
            p: 2.25,
            mb: 3,
            backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
            borderRadius: '16px',
            border: `1px solid ${
              superAdminTeaching.enabled
                ? (darkMode ? 'rgba(16, 185, 129, 0.45)' : '#6EE7B7')
                : (darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0')
            }`,
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            alignItems: { xs: 'flex-start', md: 'center' },
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                Super Admin Also Teaches Classes
              </Typography>
              <Chip
                size="small"
                label={superAdminTeaching.enabled ? 'Active • 100% Institute Revenue' : 'Off'}
                sx={{
                  fontWeight: 700,
                  fontSize: '0.72rem',
                  borderRadius: '8px',
                  backgroundColor: superAdminTeaching.enabled
                    ? (darkMode ? 'rgba(16, 185, 129, 0.2)' : '#D1FAE5')
                    : (darkMode ? 'rgba(148, 163, 184, 0.16)' : '#F1F5F9'),
                  color: superAdminTeaching.enabled
                    ? (darkMode ? '#6EE7B7' : '#065F46')
                    : (darkMode ? '#94A3B8' : '#64748B'),
                }}
              />
            </Box>
            <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mt: 0.35 }}>
              {superAdminTeaching.enabled
                ? `Your Super Admin account (${currentUser?.name || currentUser?.email}) is listed as an active teacher (${superAdminTeaching.subjects || 'General'}). 100% of fees from your classes go directly to Super Admin revenue — no second account needed.`
                : 'Turn this on if you (the Super Admin / Owner) also conduct classes. Uses your existing login & email and counts 100% of your class fees as Institute Revenue.'}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexShrink: 0 }}>
            {superAdminTeaching.enabled && (
              <Button
                size="small"
                variant="outlined"
                onClick={() => setSuperAdminTeaching((prev) => ({ ...prev, dialogOpen: true }))}
                sx={{
                  borderRadius: '10px',
                  textTransform: 'none',
                  fontWeight: 600,
                  borderColor: darkMode ? 'rgba(129, 140, 248, 0.45)' : '#C7D2FE',
                  color: darkMode ? '#A5B4FC' : '#4F46E5',
                }}
              >
                Edit Teaching Profile
              </Button>
            )}
            <FormControlLabel
              control={
                <Switch
                  checked={superAdminTeaching.enabled}
                  disabled={superAdminTeaching.loading || superAdminTeaching.saving}
                  onChange={(e) => handleToggleSuperAdminTeaching(e.target.checked)}
                  color="success"
                />
              }
              label={superAdminTeaching.enabled ? 'Enabled' : 'Enable'}
              sx={{ m: 0, '& .MuiFormControlLabel-label': { fontWeight: 600, fontSize: '0.88rem', color: darkMode ? '#E2E8F0' : '#1E293B' } }}
            />
          </Box>
        </Paper>
      )}

      {/* Super Admin Pending Teacher Permission Requests */}
      {isSuperAdmin && (() => {
        const pendingList = teacherRequests.filter((r) => r.status === 'pending');
        const visibleList = showAllRequests ? teacherRequests : pendingList;
        if (teacherRequests.length === 0) return null;
        return (
          <Paper
            elevation={0}
            sx={{
              p: 2.5,
              mb: 3,
              backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
              borderRadius: '16px',
              border: `1px solid ${
                pendingList.length > 0
                  ? (darkMode ? 'rgba(245, 158, 11, 0.5)' : '#FCD34D')
                  : (darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0')
              }`,
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 1.5,
                mb: visibleList.length > 0 ? 2 : 0,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                  Teacher Permission Requests
                </Typography>
                <Chip
                  size="small"
                  color={pendingList.length > 0 ? 'warning' : 'success'}
                  label={`${pendingList.length} pending`}
                  sx={{ fontWeight: 700, borderRadius: '8px' }}
                />
              </Box>
              <Button
                size="small"
                variant="outlined"
                onClick={() => setShowAllRequests((prev) => !prev)}
                sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}
              >
                {showAllRequests ? `Pending Only (${pendingList.length})` : `Show All History (${teacherRequests.length})`}
              </Button>
            </Box>

            {visibleList.length > 0 && (
              <TableContainer
                sx={{
                  overflowX: 'auto',
                  borderRadius: '12px',
                  border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                }}
              >
                <Table size="medium">
                  <TableHead>
                    <TableRow>
                      {[
                        { label: 'Action', align: 'left' },
                        { label: 'Teacher', align: 'left' },
                        { label: 'Details / Reason', align: 'left' },
                        { label: 'Requested By', align: 'left' },
                        { label: 'Status', align: 'left' },
                        { label: 'Decision', align: 'center' },
                      ].map((col) => (
                        <TableCell
                          key={col.label}
                          align={col.align}
                          sx={{
                            color: darkMode ? '#CBD5E1' : '#334155',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em',
                            backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                            borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
                            py: 1.5,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {col.label}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {visibleList.map((reqItem) => {
                      const payload = reqItem.payload || {};
                      const busy = requestActionLoading === reqItem.id;
                      return (
                        <TableRow
                          key={reqItem.id}
                          sx={{
                            '&:nth-of-type(even)': {
                              backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.35)' : '#F8FAFC',
                            },
                            '&:hover': {
                              backgroundColor: darkMode
                                ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.1))'
                                : 'var(--org-primary-soft, #EEF2FF)',
                            },
                            transition: 'background-color 0.2s ease',
                          }}
                        >
                          <TableCell>
                            <Chip
                              size="small"
                              label={
                                reqItem.action_type === 'create'
                                  ? 'Add'
                                  : reqItem.action_type === 'update'
                                    ? 'Edit'
                                    : 'Delete'
                              }
                              color={
                                reqItem.action_type === 'delete'
                                  ? 'error'
                                  : reqItem.action_type === 'update'
                                    ? 'info'
                                    : 'primary'
                              }
                              sx={{ fontWeight: 700 }}
                            />
                          </TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>
                            {reqItem.target_teacher_name || payload.name || '-'}
                            {reqItem.target_teacher_id ? ` (${reqItem.target_teacher_id})` : ''}
                          </TableCell>
                          <TableCell>
                            {[
                              payload.email ? `Email: ${payload.email}` : null,
                              payload.subjects ? `Subject: ${payload.subjects}` : null,
                              reqItem.reason ? `Reason: ${reqItem.reason}` : null,
                            ]
                              .filter(Boolean)
                              .join(' • ') || '-'}
                          </TableCell>
                          <TableCell>
                            {reqItem.requested_by_name || reqItem.requested_by_id}
                            {reqItem.requested_by_role ? ` (${reqItem.requested_by_role})` : ''}
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={reqItem.status}
                              color={
                                reqItem.status === 'approved'
                                  ? 'success'
                                  : reqItem.status === 'rejected'
                                    ? 'error'
                                    : 'warning'
                              }
                              sx={{ fontWeight: 600, textTransform: 'capitalize' }}
                            />
                          </TableCell>
                          <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                            {reqItem.status === 'pending' ? (
                              <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                                <Button
                                  size="small"
                                  variant="contained"
                                  color="success"
                                  disabled={busy}
                                  onClick={() => handleApprovePendingRequest(reqItem)}
                                  sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700 }}
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  color="error"
                                  disabled={busy}
                                  onClick={() => setRejectDialog({ open: true, request: reqItem, reason: '' })}
                                  sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600 }}
                                >
                                  Reject
                                </Button>
                              </Box>
                            ) : (
                              <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                {reqItem.review_note || `Reviewed by ${reqItem.reviewed_by_name || 'Super Admin'}`}
                              </Typography>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>
        );
      })()}

      {/* Enhanced Search Bar */}
      <Paper
        elevation={0}
        sx={{
          p: 2.5,
          mb: 3,
          backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
          borderRadius: '16px',
          border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
          boxShadow: darkMode
            ? '0 4px 16px rgba(0, 0, 0, 0.22)'
            : '0 4px 16px rgba(15, 23, 42, 0.04)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.75 }}>
          <SearchIcon sx={{ color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)', fontSize: 22 }} />
          <Typography
            variant="subtitle1"
            sx={{
              fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
              color: darkMode ? '#F8FAFC' : '#0F172A',
              fontWeight: 700,
            }}
          >
            {t('teachers.searchTitle')}
          </Typography>
        </Box>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              size="small"
              variant="outlined"
              placeholder={t('teachers.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(0);
              }}
              InputProps={{
                startAdornment: <SearchIcon sx={{ mr: 1, color: darkMode ? '#94A3B8' : '#64748B', fontSize: 20 }} />,
                endAdornment: searchQuery ? (
                  <IconButton
                    size="small"
                    onClick={() => {
                      setSearchQuery('');
                      setPage(0);
                    }}
                    sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}
                  >
                    <ClearIcon fontSize="small" />
                  </IconButton>
                ) : null,
                sx: {
                  borderRadius: '12px',
                  backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                }
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  color: darkMode ? '#F8FAFC' : '#0F172A',
                  '& input::placeholder': {
                    color: darkMode ? '#64748B' : '#94A3B8',
                    opacity: 1,
                  },
                  '& fieldset': {
                    borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0',
                  },
                  '&:hover fieldset': {
                    borderColor: 'var(--org-primary, #4F46E5)',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: 'var(--org-primary, #4F46E5)',
                    borderWidth: '2px',
                  },
                },
              }}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>Subject</InputLabel>
              <Select
                label="Subject"
                value={subjectFilter}
                onChange={(e) => {
                  setSubjectFilter(e.target.value);
                  setPage(0);
                }}
                sx={{
                  borderRadius: '12px',
                  backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                  color: darkMode ? '#F8FAFC' : '#0F172A',
                  '& .MuiOutlinedInput-notchedOutline': {
                    borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0',
                  },
                }}
              >
                <MenuItem value="all">All Subjects</MenuItem>
                {teacherSubjectOptions.map((subj) => (
                  <MenuItem key={subj} value={subj}>{subj}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>Experience</InputLabel>
              <Select
                label="Experience"
                value={experienceFilter}
                onChange={(e) => {
                  setExperienceFilter(e.target.value);
                  setPage(0);
                }}
                sx={{
                  borderRadius: '12px',
                  backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                  color: darkMode ? '#F8FAFC' : '#0F172A',
                  '& .MuiOutlinedInput-notchedOutline': {
                    borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0',
                  },
                }}
              >
                <MenuItem value="all">All Experience</MenuItem>
                <MenuItem value="0-2">0 – 2 years</MenuItem>
                <MenuItem value="3-5">3 – 5 years</MenuItem>
                <MenuItem value="6-10">6 – 10 years</MenuItem>
                <MenuItem value="10+">10+ years</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {/* Enhanced Table */}
      <TableContainer
        component={Paper}
        elevation={0}
        sx={{
          backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
          borderRadius: '16px',
          border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
          boxShadow: darkMode
            ? '0 8px 24px rgba(0, 0, 0, 0.28)'
            : '0 4px 20px rgba(15, 23, 42, 0.05)',
          overflow: 'hidden',
          overflowX: 'auto',
        }}
      >
        <Table stickyHeader size="medium">
          <TableHead>
            <TableRow>
              {[
                { key: 'Name', label: t('common.name'), minWidth: '115px' },
                { key: 'Email', label: t('common.email'), minWidth: '155px' },
                { key: 'Phone', label: t('common.phone'), minWidth: '115px' },
                { key: 'Address', label: t('common.address'), minWidth: '130px' },
                { key: 'Subjects', label: t('teachers.subjects'), minWidth: '110px' },
                { key: 'Qualification', label: t('teachers.qualification'), minWidth: '110px' },
                { key: 'Experience', label: t('teachers.experience'), minWidth: '90px' },
                { key: 'InstituteShare', label: 'Institute Share', minWidth: '140px' },
                { key: 'Actions', label: t('common.actions'), minWidth: '90px', align: 'center' },
              ].map((col) => (
                <TableCell
                  key={col.key}
                  align={col.align || 'left'}
                  sx={{
                    color: darkMode ? '#CBD5E1' : '#334155',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                    borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
                    py: 1.75,
                    minWidth: col.minWidth,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {col.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell 
                  colSpan={9} 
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
                  colSpan={9} 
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
                      backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.35)' : '#F8FAFC',
                    },
                    '&:hover': {
                      backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.1))' : 'var(--org-primary-soft, #EEF2FF)',
                    },
                    transition: 'background-color 0.2s ease',
                  }}
                >
                  <TableCell 
                    sx={{ 
                      color: darkMode ? '#F8FAFC' : '#1E293B',
                      fontWeight: 400,
                      py: 1.75,
                      fontSize: '0.875rem',
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <span>{String(teacher.name || '')}</span>
                      {teacher.is_super_admin_teacher && (
                        <Chip
                          size="small"
                          label="Super Admin"
                          sx={{
                            height: 20,
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            backgroundColor: darkMode ? 'rgba(16, 185, 129, 0.2)' : '#D1FAE5',
                            color: darkMode ? '#6EE7B7' : '#065F46',
                          }}
                        />
                      )}
                    </Box>
                  </TableCell>
                  <TableCell 
                    sx={{ 
                      color: darkMode ? '#F8FAFC' : '#1E293B',
                      fontWeight: 400,
                      py: 1.75,
                      fontSize: '0.875rem',
                    }}
                  >
                    {String(teacher.email || '')}
                  </TableCell>
                  <TableCell 
                    sx={{ 
                      color: darkMode ? '#F8FAFC' : '#1E293B',
                      fontWeight: 400,
                      py: 1.75,
                      fontSize: '0.875rem',
                    }}
                  >
                    {String(teacher.phone || '-')}
                  </TableCell>
                  <TableCell 
                    sx={{ 
                      color: darkMode ? '#F8FAFC' : '#1E293B',
                      fontWeight: 400,
                      py: 1.75,
                      fontSize: '0.875rem',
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
                      color: darkMode ? '#F8FAFC' : '#1E293B',
                      fontWeight: 400,
                      py: 1.75,
                      fontSize: '0.875rem',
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
                      color: darkMode ? '#F8FAFC' : '#1E293B',
                      fontWeight: 400,
                      py: 1.75,
                      fontSize: '0.875rem',
                    }}
                  >
                    {String(teacher.qualification || '-')}
                  </TableCell>
                  <TableCell 
                    sx={{ 
                      color: darkMode ? '#F8FAFC' : '#1E293B',
                      fontWeight: 400,
                      py: 1.75,
                      fontSize: '0.875rem',
                    }}
                  >
                    {teacher.experience ? `${teacher.experience} years` : '-'}
                  </TableCell>
                  <TableCell sx={{ py: 1.75 }}>
                    {(() => {
                      const shareType = teacher.is_super_admin_teacher ? 'owner' : (teacher.institute_share_type || 'percentage');
                      const pct = Number(teacher.institute_share_percentage ?? (orgSettings?.defaultInstituteShare ?? 20));
                      const rentalAmt = Number(teacher.monthly_rental || 0);
                      const cur = orgSettings?.currency || 'LKR';
                      const label =
                        shareType === 'owner'
                          ? 'Owner (100%)'
                          : shareType === 'rental'
                            ? `${cur} ${rentalAmt.toLocaleString()} / mo`
                            : shareType === 'both'
                              ? `${pct}% + ${cur} ${rentalAmt.toLocaleString()}/mo`
                              : `${pct}% Revenue`;
                      const chipBg =
                        shareType === 'owner'
                          ? (darkMode ? 'rgba(16, 185, 129, 0.22)' : '#D1FAE5')
                          : shareType === 'rental'
                            ? (darkMode ? 'rgba(13, 148, 136, 0.2)' : '#CCFBF1')
                            : shareType === 'both'
                              ? (darkMode ? 'rgba(245, 158, 11, 0.2)' : '#FEF3C7')
                              : (darkMode ? 'rgba(99, 102, 241, 0.2)' : '#EEF2FF');
                      const chipColor =
                        shareType === 'owner'
                          ? (darkMode ? '#6EE7B7' : '#065F46')
                          : shareType === 'rental'
                            ? (darkMode ? '#5EEAD4' : '#0F766E')
                            : shareType === 'both'
                              ? (darkMode ? '#FCD34D' : '#B45309')
                              : (darkMode ? '#A5B4FC' : '#4338CA');
                      return (
                        <Chip
                          size="small"
                          label={label}
                          sx={{
                            fontWeight: 700,
                            fontSize: '0.73rem',
                            borderRadius: '8px',
                            backgroundColor: chipBg,
                            color: chipColor,
                          }}
                        />
                      );
                    })()}
                  </TableCell>
                  <TableCell align="center" sx={{ py: 1.75, borderColor: darkMode ? 'rgba(148, 163, 184, 0.12)' : '#E2E8F0' }}>
                    <Box sx={{ 
                      display: 'flex', 
                      gap: 1, 
                      justifyContent: 'center',
                      flexWrap: 'wrap'
                    }}>
                      <IconButton 
                        onClick={() =>
                          teacher.is_super_admin_teacher
                            ? setSuperAdminTeaching((prev) => ({ ...prev, dialogOpen: true }))
                            : handleOpenDialog(teacher)
                        }
                        sx={{ 
                          color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                          backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.14))' : 'var(--org-primary-soft, #EEF2FF)',
                          borderRadius: '8px',
                          '&:hover': {
                            backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.24))' : 'var(--org-primary-border, #E0E7FF)',
                          },
                        }}
                        size="small"
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                      {!teacher.is_super_admin_teacher && (
                        <IconButton 
                          onClick={() => handleDelete(teacher.id)} 
                          sx={{ 
                            color: '#EF4444',
                            backgroundColor: darkMode ? 'rgba(239, 68, 68, 0.14)' : '#FEF2F2',
                            borderRadius: '8px',
                            '&:hover': {
                              backgroundColor: darkMode ? 'rgba(239, 68, 68, 0.24)' : '#FEE2E2',
                            },
                          }}
                          size="small"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      )}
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
            backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
            color: darkMode ? '#CBD5E1' : '#334155',
            borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
            '& .MuiTablePagination-toolbar': {
              px: 2.5,
              minHeight: 56,
              alignItems: 'center',
            },
            '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': {
              color: darkMode ? '#94A3B8' : '#475569',
              margin: 0,
            },
            '& .MuiTablePagination-select': {
              color: darkMode ? '#F8FAFC' : '#0F172A',
              display: 'flex',
              alignItems: 'center',
              lineHeight: 1.5,
              py: 0.5,
            },
            '& .MuiTablePagination-selectIcon': {
              color: darkMode ? '#94A3B8' : '#475569',
            },
            '& .MuiIconButton-root': {
              color: darkMode ? '#CBD5E1' : '#334155',
              '&:hover': {
                backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.14))' : 'var(--org-primary-soft, #EEF2FF)',
              },
            },
          }}
        />
      </TableContainer>

      {/* Non-Super Admin: My Teacher Permission Requests */}
      {!isSuperAdmin && myRequests.length > 0 && (
        <Paper
          elevation={0}
          sx={{
            mt: 3,
            p: 2.5,
            backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
            borderRadius: '16px',
            border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
            boxShadow: darkMode ? '0 4px 16px rgba(0, 0, 0, 0.22)' : '0 4px 16px rgba(15, 23, 42, 0.04)',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2 }}>
            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}
            >
              My Teacher Permission Requests
            </Typography>
            <Chip
              size="small"
              color={myRequests.some((r) => r.status === 'pending') ? 'warning' : 'default'}
              label={`${myRequests.filter((r) => r.status === 'pending').length} pending`}
              sx={{ fontWeight: 700, borderRadius: '8px' }}
            />
          </Box>
          <TableContainer
            sx={{
              overflowX: 'auto',
              borderRadius: '12px',
              border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
            }}
          >
            <Table size="medium">
              <TableHead>
                <TableRow>
                  {['Action', 'Teacher', 'Status', 'Super Admin Note', 'Submitted'].map((label) => (
                    <TableCell
                      key={label}
                      sx={{
                        color: darkMode ? '#CBD5E1' : '#334155',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                        borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
                        py: 1.5,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {myRequests.slice(0, 10).map((reqItem) => (
                  <TableRow
                    key={reqItem.id}
                    sx={{
                      '&:nth-of-type(even)': {
                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.35)' : '#F8FAFC',
                      },
                      '&:hover': {
                        backgroundColor: darkMode
                          ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.1))'
                          : 'var(--org-primary-soft, #EEF2FF)',
                      },
                      transition: 'background-color 0.2s ease',
                    }}
                  >
                    <TableCell sx={{ py: 1.5 }}>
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
                        sx={{ fontWeight: 600, borderRadius: '8px' }}
                      />
                    </TableCell>
                    <TableCell sx={{ color: darkMode ? '#F8FAFC' : '#1E293B', fontWeight: 500 }}>
                      {reqItem.target_teacher_name || reqItem.payload?.name || '-'}
                    </TableCell>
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
                        sx={{ fontWeight: 600, borderRadius: '8px' }}
                      />
                    </TableCell>
                    <TableCell sx={{ color: darkMode ? '#94A3B8' : '#475569' }}>
                      {reqItem.review_note || '-'}
                    </TableCell>
                    <TableCell sx={{ color: darkMode ? '#94A3B8' : '#64748B', whiteSpace: 'nowrap' }}>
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
            backgroundColor: darkMode ? '#1E293B' : '#ffffff',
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
              background: 'linear-gradient(90deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 50%, var(--org-primary, #4F46E5) 100%)',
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
            background: 'linear-gradient(180deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
          }
        }}>
          <AddIcon sx={{ 
            fontSize: { xs: '1.5rem', sm: '2rem' }, 
            color: 'var(--org-primary, #4F46E5)',
            backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(79, 70, 229, 0.1))' : 'var(--org-primary-soft, rgba(79, 70, 229, 0.08))',
            borderRadius: '50%',
            p: 0.5
          }} />
          {editTeacher ? 'Edit Teacher' : 'Add New Teacher'}
        </DialogTitle>
        <DialogContent sx={{
          color: darkMode ? '#ffffff' : '#2c3e50',
          px: { xs: 2, sm: 3 },
          py: { xs: 2, sm: 3 },
          backgroundColor: darkMode ? '#1E293B' : '#ffffff',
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
                borderColor: 'var(--org-primary-light, #6366F1)',
                borderTopWidth: 3,
              },
              '& .MuiStepConnector-root.Mui-completed .MuiStepConnector-line': {
                borderColor: 'var(--org-primary, #4F46E5)',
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
                      color: darkMode ? '#ffffff' : 'var(--org-primary, #4F46E5)',
                      fontWeight: 600,
                    },
                    '& .MuiStepLabel-label.Mui-completed': {
                      color: darkMode ? 'rgba(255, 255, 255, 0.8)' : 'var(--org-primary, #4F46E5)',
                      fontWeight: 600,
                    },
                    '& .MuiStepIcon-root': {
                      fontSize: '2rem',
                      color: darkMode ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.2)',
                      borderRadius: '50%',
                      border: `2px solid ${darkMode ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.2)'}`,
                      backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
                    },
                    '& .MuiStepIcon-root.Mui-active': {
                      color: '#ffffff',
                      backgroundColor: 'var(--org-primary, #4F46E5)',
                      borderColor: 'var(--org-primary, #4F46E5)',
                      boxShadow: '0 4px 12px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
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
              {editTeacher ? 'Update Teacher' : 'Add Teacher'}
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
            backgroundColor: darkMode ? '#1E293B' : '#ffffff',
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
            background: 'linear-gradient(180deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
          }
        }}>
          <AddIcon sx={{ 
            fontSize: { xs: '1.5rem', sm: '2rem' }, 
            color: 'var(--org-primary, #4F46E5)',
            backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(79, 70, 229, 0.1))' : 'var(--org-primary-soft, rgba(79, 70, 229, 0.08))',
            borderRadius: '50%',
            p: 0.5
          }} />
          {isSuperAdmin ? 'Delete Teacher' : 'Request Delete Permission'}
        </DialogTitle>
        <DialogContent sx={{
          p: { xs: 2, sm: 3, md: 4 },
          color: darkMode ? '#ffffff' : '#2c3e50',
        }}>
          <DialogContentText sx={{
            color: darkMode ? '#b0b0b0' : '#546e7a',
            fontSize: { xs: '0.9rem', sm: '1rem' },
            mb: isSuperAdmin ? 0 : 2,
          }}>
            {isSuperAdmin
              ? 'Are you sure you want to delete this teacher? This action cannot be undone.'
              : 'Deleting a teacher requires Super Admin permission. This will send a delete approval request to the Super Admin.'}
          </DialogContentText>
          {!isSuperAdmin && (
            <TextField
              fullWidth
              size="small"
              multiline
              minRows={2}
              label="Reason for deletion (optional)"
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
            />
          )}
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
            {isSuperAdmin ? 'Delete' : 'Request Delete'}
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
            zIndex: 10010,
            top: { xs: '72px !important', md: '82px !important' },
            maxWidth: { xs: 'calc(100vw - 32px)', sm: 460 },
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

      {/* Teacher Request Notification Dialog */}
      <TeacherRequestNotification
        open={showRequestDialog}
        request={teacherRequest}
        onClose={() => {
          setShowRequestDialog(false);
          setTeacherRequest(null);
        }}
        onApprove={async (request, adminResponse) => {
          try {
            const token = localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/teacher-requests/approve', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify({
                requestId: request.requestId,
                requesterId: request.requesterId,
                teacherData: request.teacherData,
                adminResponse
              })
            });

            if (!response.ok) {
              throw new Error('Failed to approve request');
            }

            setSnackbar({
              open: true,
              message: 'Teacher request approved successfully!',
              severity: 'success'
            });

            // Refresh teachers list & pending requests
            fetchTeachers();
            fetchTeacherRequests();
          } catch (error) {
            console.error('Error approving request:', error);
            setSnackbar({
              open: true,
              message: 'Failed to approve request. Please try again.',
              severity: 'error'
            });
            throw error;
          }
        }}
        onReject={async (request, reason) => {
          try {
            const token = localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/teacher-requests/reject', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify({
                requestId: request.requestId,
                requesterId: request.requesterId,
                reason
              })
            });

            if (!response.ok) {
              throw new Error('Failed to reject request');
            }

            setSnackbar({
              open: true,
              message: 'Teacher request rejected successfully!',
              severity: 'success'
            });
            fetchTeacherRequests();
          } catch (error) {
            console.error('Error rejecting request:', error);
            setSnackbar({
              open: true,
              message: 'Failed to reject request. Please try again.',
              severity: 'error'
            });
            throw error;
          }
        }}
      />

      {/* Reject Teacher Permission Request Dialog */}
      <Dialog
        open={rejectDialog.open}
        onClose={() => !requestActionLoading && setRejectDialog({ open: false, request: null, reason: '' })}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: '16px' } }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Reject Teacher Request</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2, color: darkMode ? '#CBD5E1' : '#475569' }}>
            Reject {rejectDialog.request?.requested_by_name}&apos;s request to{' '}
            <strong>{rejectDialog.request?.action_type}</strong>{' '}
            {rejectDialog.request?.target_teacher_name || 'this teacher'}?
          </Typography>
          <TextField
            autoFocus
            fullWidth
            size="small"
            multiline
            minRows={2}
            label="Reason for rejection (optional)"
            value={rejectDialog.reason}
            onChange={(e) => setRejectDialog((prev) => ({ ...prev, reason: e.target.value }))}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button
            color="inherit"
            disabled={Boolean(requestActionLoading)}
            onClick={() => setRejectDialog({ open: false, request: null, reason: '' })}
            sx={{ borderRadius: '10px', textTransform: 'none' }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={Boolean(requestActionLoading)}
            onClick={handleConfirmRejectRequest}
            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
          >
            Reject Request
          </Button>
        </DialogActions>
      </Dialog>

      {/* Super Admin Teaching Profile Dialog */}
      {isSuperAdmin && (
        <Dialog
          open={superAdminTeaching.dialogOpen}
          onClose={() => !superAdminTeaching.saving && setSuperAdminTeaching((prev) => ({ ...prev, dialogOpen: false }))}
          maxWidth="sm"
          fullWidth
          PaperProps={{
            sx: {
              borderRadius: '16px',
              backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
              color: darkMode ? '#F8FAFC' : '#0F172A',
              border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
            },
          }}
        >
          <DialogTitle sx={{ fontWeight: 700, borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}` }}>
            Super Admin Teaching Profile
          </DialogTitle>
          <DialogContent sx={{ pt: '20px !important', display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Alert
              severity="success"
              sx={{
                borderRadius: '10px',
                backgroundColor: darkMode ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5',
                color: darkMode ? '#A7F3D0' : '#065F46',
              }}
            >
              Uses your existing Super Admin account (<strong>{currentUser?.email}</strong>). <strong>100% of student fees</strong> from classes assigned to you are counted as Institute / Super Admin Revenue.
            </Alert>

            <FormControl fullWidth size="small" required>
              <InputLabel sx={{ color: darkMode ? '#94A3B8' : '#475569' }}>Primary Subject</InputLabel>
              <Select
                value={superAdminTeaching.subjects}
                label="Primary Subject *"
                onChange={(e) => setSuperAdminTeaching((prev) => ({ ...prev, subjects: e.target.value }))}
                MenuProps={{
                  PaperProps: {
                    sx: {
                      backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                      color: darkMode ? '#F8FAFC' : '#0F172A',
                    },
                  },
                }}
                sx={{ '& .MuiSelect-select': { color: darkMode ? '#F8FAFC' : '#0F172A' } }}
              >
                {Array.from(new Set([...(orgSettings.subjects || []), ...(superAdminTeaching.subjects ? [superAdminTeaching.subjects] : [])])).map((subj) => (
                  <MenuItem key={subj} value={subj}>{subj}</MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField
              fullWidth
              size="small"
              label="Qualification"
              value={superAdminTeaching.qualification}
              onChange={(e) => setSuperAdminTeaching((prev) => ({ ...prev, qualification: e.target.value }))}
              InputProps={{ sx: { color: darkMode ? '#F8FAFC' : '#0F172A' } }}
              InputLabelProps={{ sx: { color: darkMode ? '#94A3B8' : '#475569' } }}
            />

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Experience (years)"
                  inputProps={{ min: 0 }}
                  value={superAdminTeaching.experience}
                  onChange={(e) => setSuperAdminTeaching((prev) => ({ ...prev, experience: Math.max(0, parseInt(e.target.value, 10) || 0) }))}
                  InputProps={{ sx: { color: darkMode ? '#F8FAFC' : '#0F172A' } }}
                  InputLabelProps={{ sx: { color: darkMode ? '#94A3B8' : '#475569' } }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Phone"
                  value={superAdminTeaching.phone}
                  onChange={(e) => setSuperAdminTeaching((prev) => ({ ...prev, phone: e.target.value }))}
                  InputProps={{ sx: { color: darkMode ? '#F8FAFC' : '#0F172A' } }}
                  InputLabelProps={{ sx: { color: darkMode ? '#94A3B8' : '#475569' } }}
                />
              </Grid>
            </Grid>

            <TextField
              fullWidth
              size="small"
              label="Address"
              value={superAdminTeaching.address}
              onChange={(e) => setSuperAdminTeaching((prev) => ({ ...prev, address: e.target.value }))}
              InputProps={{ sx: { color: darkMode ? '#F8FAFC' : '#0F172A' } }}
              InputLabelProps={{ sx: { color: darkMode ? '#94A3B8' : '#475569' } }}
            />

            <TextField
              fullWidth
              size="small"
              multiline
              minRows={2}
              label="Short Teaching Bio (Optional)"
              value={superAdminTeaching.description}
              onChange={(e) => setSuperAdminTeaching((prev) => ({ ...prev, description: e.target.value }))}
              InputProps={{ sx: { color: darkMode ? '#F8FAFC' : '#0F172A' } }}
              InputLabelProps={{ sx: { color: darkMode ? '#94A3B8' : '#475569' } }}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
            <Button
              color="inherit"
              disabled={superAdminTeaching.saving}
              onClick={() => setSuperAdminTeaching((prev) => ({ ...prev, dialogOpen: false }))}
              sx={{ borderRadius: '10px', textTransform: 'none' }}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              disabled={superAdminTeaching.saving}
              onClick={handleSaveSuperAdminTeachingProfile}
              sx={{
                borderRadius: '10px',
                textTransform: 'none',
                fontWeight: 700,
                background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
              }}
            >
              {superAdminTeaching.saving ? 'Saving...' : 'Save & Enable Teaching'}
            </Button>
          </DialogActions>
        </Dialog>
      )}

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
