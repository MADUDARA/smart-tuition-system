import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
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
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemSecondaryAction,
  Fab,
  Tooltip,
  Divider,
  Paper,
  Tabs,
  Tab,
  Fade,
  Zoom,
  Avatar
} from '@mui/material';
import {
  CloudUpload as CloudUploadIcon,
  Assignment as AssignmentIcon,
  VideoLibrary as VideoIcon,
  Description as NotesIcon,
  Quiz as QuizIcon,
  PictureAsPdf as PaperIcon,
  Download as DownloadIcon,
  Visibility as ViewIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Add as AddIcon,
  FilterList as FilterIcon,
  TrendingUp as TrendingUpIcon,
  School as SchoolIcon,
  Storage as StorageIcon,
  GetApp as GetAppIcon
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import SuperAdminFormDialog from '../../components/SuperAdminFormDialog';
import axios from 'axios';

const Materials = () => {
  const { darkMode } = useThemeContext();
  const [materials, setMaterials] = useState([]);
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [uploadDialog, setUploadDialog] = useState(false);
  const [editDialog, setEditDialog] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [previewMaterialItem, setPreviewMaterialItem] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewMime, setPreviewMime] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewMaterialItem(null);
    setPreviewUrl('');
    setPreviewMime('');
    setPreviewLoading(false);
  };

  const handleViewMaterial = async (material) => {
    try {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewMaterialItem(material);
      setPreviewUrl('');
      setPreviewMime(material.file_type || '');
      setPreviewLoading(true);
      const token = sessionStorage.getItem('token') || localStorage.getItem('token');
      const res = await fetch(`http://localhost:5000/api/materials/preview/${material.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Unable to preview material');
      const blob = await res.blob();
      setPreviewUrl(URL.createObjectURL(blob));
      setPreviewMime(blob.type || material.file_type || '');
    } catch (err) {
      console.error('Error previewing material:', err);
      setPreviewMaterialItem(null);
    } finally {
      setPreviewLoading(false);
    }
  };
  const [uploadForm, setUploadForm] = useState({
    title: '',
    description: '',
    material_type: 'notes',
    class_id: '',
    file: null
  });
  const [filterType, setFilterType] = useState('all');
  const [stats, setStats] = useState({});
  const [validationErrors, setValidationErrors] = useState({});
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    fetchMaterials();
    fetchClasses();
    fetchStats();
  }, [selectedClass, filterType]);

  const fetchMaterials = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      let url = 'http://localhost:5000/api/materials/teacher-admin';
      const params = new URLSearchParams();
      
      if (selectedClass !== 'all') {
        params.append('class_id', selectedClass);
      }
      if (filterType !== 'all') {
        params.append('material_type', filterType);
      }
      
      if (params.toString()) {
        url += `?${params.toString()}`;
      }

      const response = await axios.get(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setMaterials(response.data);
    } catch (error) {
      setError('Failed to fetch materials');
      console.error('Error fetching materials:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchClasses = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/classes/teacher-admin', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setClasses(response.data);
    } catch (error) {
      console.error('Error fetching classes:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/materials/stats', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const validateForm = () => {
    const errors = {};
    
    if (!uploadForm.class_id) {
      errors.class_id = 'Please select a class';
    }
    
    if (!uploadForm.title.trim()) {
      errors.title = 'Title is required';
    } else if (uploadForm.title.trim().length < 3) {
      errors.title = 'Title must be at least 3 characters';
    }
    
    if (!uploadForm.description.trim()) {
      errors.description = 'Description is required';
    } else if (uploadForm.description.trim().length < 10) {
      errors.description = 'Description must be at least 10 characters';
    }
    
    if (!uploadForm.file) {
      errors.file = 'Please select a file to upload';
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleUpload = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      setIsUploading(true);
      const token = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('class_id', uploadForm.class_id);
      formData.append('title', uploadForm.title.trim());
      formData.append('description', uploadForm.description.trim());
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
      setUploadForm({ 
        title: '', 
        description: '', 
        material_type: 'notes', 
        class_id: '', 
        file: null
      });
      setValidationErrors({});
      fetchMaterials();
      fetchStats();
    } catch (error) {
      console.error('Error uploading material:', error);
      setError('Failed to upload material. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleEdit = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(`http://localhost:5000/api/materials/${selectedMaterial.id}`, {
        title: uploadForm.title,
        description: uploadForm.description,
        material_type: uploadForm.material_type
      }, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      setEditDialog(false);
      setSelectedMaterial(null);
      setUploadForm({ title: '', description: '', material_type: 'notes', class_id: '', file: null });
      fetchMaterials();
    } catch (error) {
      console.error('Error updating material:', error);
    }
  };

  const handleDelete = async (materialId) => {
    if (window.confirm('Are you sure you want to delete this material?')) {
      try {
        const token = localStorage.getItem('token');
        await axios.delete(`http://localhost:5000/api/materials/${materialId}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        fetchMaterials();
        fetchStats();
      } catch (error) {
        console.error('Error deleting material:', error);
      }
    }
  };

  const handleDownload = async (materialId) => {
    try {
      const token = localStorage.getItem('token');
      
      // Find the material from our existing materials list to get filename info
      const material = materials.find(m => m.id === materialId);
      
      // Download the file
      const response = await axios.get(`http://localhost:5000/api/materials/download/${materialId}`, {
        headers: { 'Authorization': `Bearer ${token}` },
        responseType: 'blob'
      });

      // Get filename from response headers or construct from material data
      let filename = 'material';
      
      // Try to get filename from Content-Disposition header
      const contentDisposition = response.headers['content-disposition'];
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        if (filenameMatch && filenameMatch[1]) {
          filename = filenameMatch[1].replace(/['"]/g, '');
        }
      }
      
      // If no filename from headers, construct from material data
      if (filename === 'material' && material) {
        // Use material title and try to preserve extension
        const title = material.title.replace(/[^a-zA-Z0-9\s]/g, '_').replace(/\s+/g, '_');
        
        // Try to detect file type from material data or response
        const contentType = response.headers['content-type'];
        let extension = '';
        
        if (contentType) {
          if (contentType.includes('pdf')) extension = '.pdf';
          else if (contentType.includes('image/jpeg')) extension = '.jpg';
          else if (contentType.includes('image/png')) extension = '.png';
          else if (contentType.includes('image')) extension = '.jpg';
          else if (contentType.includes('video')) extension = '.mp4';
          else if (contentType.includes('text')) extension = '.txt';
          else if (contentType.includes('document')) extension = '.docx';
          else if (contentType.includes('sheet')) extension = '.xlsx';
          else if (contentType.includes('presentation')) extension = '.pptx';
        }
        
        // If we have original filename in material data, try to extract extension
        if (material.file_name) {
          const originalExtension = material.file_name.split('.').pop();
          if (originalExtension && originalExtension.length <= 5) {
            extension = '.' + originalExtension;
          }
        } else if (material.file_path) {
          const originalExtension = material.file_path.split('.').pop();
          if (originalExtension && originalExtension.length <= 5) {
            extension = '.' + originalExtension;
          }
        }
        
        filename = title + extension;
      }
      
      const url = window.URL.createObjectURL(new Blob([response.data], { type: response.headers['content-type'] }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      
      // Refresh materials list to update download count
      fetchMaterials();
      fetchStats();
    } catch (error) {
      console.error('Error downloading material:', error);
      setError('Failed to download material. Please try again.');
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

  const getMaterialTypeColor = (type) => {
    switch (type) {
      case 'quiz': return 'primary';
      case 'paper': return 'secondary';
      case 'video': return 'success';
      case 'notes': return 'info';
      case 'assignment': return 'warning';
      default: return 'default';
    }
  };

  const handleFileUpload = async (file) => {
    setUploadForm({
      ...uploadForm,
      file: file
    });
    if (validationErrors.file) {
      setValidationErrors({ ...validationErrors, file: null });
    }
  };

  const handleInputChange = (field, value) => {
    setUploadForm({ ...uploadForm, [field]: value });
    if (validationErrors[field]) {
      setValidationErrors({ ...validationErrors, [field]: null });
    }
  };

  const handleCloseDialog = () => {
    setUploadDialog(false);
    setUploadForm({ 
      title: '', 
      description: '', 
      material_type: 'notes', 
      class_id: '', 
      file: null
    });
    setValidationErrors({});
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
            <StorageIcon sx={{ color: 'var(--org-primary-text, #FFFFFF)', fontSize: { xs: 24, sm: 28 } }} />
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
              Materials Management
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: darkMode ? '#94A3B8' : '#64748B',
                fontSize: { xs: '0.875rem', sm: '0.95rem' },
              }}
            >
              Manage and organize your teaching materials
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Materials Statistics - Matches Super Admin KPI Card Style */}
      {stats.summary && (
        <Grid container spacing={2.5} sx={{ mb: 3 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Box
              sx={{
                p: 2.5,
                backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                borderRadius: '16px',
                border: '1px solid var(--org-card-border, #E2E8F0)',
                boxShadow: darkMode
                  ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                  : '0 4px 20px rgba(15, 23, 42, 0.05)',
              }}
            >
              <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 700, letterSpacing: '0.05em' }}>
                TOTAL MATERIALS
              </Typography>
              <Typography variant="h5" sx={{ color: darkMode ? '#F8FAFC' : '#0F172A', fontWeight: 800, mt: 0.75 }}>
                {stats.summary.totalMaterials || 0}
              </Typography>
              <Typography variant="caption" sx={{ color: darkMode ? '#64748B' : '#94A3B8' }}>
                Uploaded items
              </Typography>
            </Box>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Box
              sx={{
                p: 2.5,
                backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                borderRadius: '16px',
                border: '1px solid var(--org-card-border, #E2E8F0)',
                boxShadow: darkMode
                  ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                  : '0 4px 20px rgba(15, 23, 42, 0.05)',
              }}
            >
              <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 700, letterSpacing: '0.05em' }}>
                TOTAL DOWNLOADS
              </Typography>
              <Typography variant="h5" sx={{ color: '#0D9488', fontWeight: 800, mt: 0.75 }}>
                {stats.summary.totalDownloads || 0}
              </Typography>
              <Typography variant="caption" sx={{ color: darkMode ? '#64748B' : '#94A3B8' }}>
                Student downloads
              </Typography>
            </Box>
          </Grid>
          {stats.stats && stats.stats.slice(0, 2).map((stat) => (
            <Grid item xs={12} sm={6} md={3} key={stat.material_type}>
              <Box
                sx={{
                  p: 2.5,
                  backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                  borderRadius: '16px',
                  border: '1px solid var(--org-card-border, #E2E8F0)',
                  boxShadow: darkMode
                    ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                    : '0 4px 20px rgba(15, 23, 42, 0.05)',
                }}
              >
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                  {stat.material_type}
                </Typography>
                <Typography variant="h5" sx={{ color: 'var(--org-primary, #4F46E5)', fontWeight: 800, mt: 0.75 }}>
                  {stat.count}
                </Typography>
                <Typography variant="caption" sx={{ color: darkMode ? '#64748B' : '#94A3B8' }}>
                  Materials count
                </Typography>
              </Box>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Search & Filters Bar - Matches Super Admin Style */}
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
          <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <FilterIcon sx={{ fontSize: 19, color: 'var(--org-primary, #4F46E5)' }} />
                <Typography
                  variant="subtitle1"
                  sx={{
                    color: darkMode ? '#F8FAFC' : '#0F172A',
                    fontWeight: 700,
                    fontSize: '0.95rem',
                  }}
                >
                  Filter Materials
                </Typography>
              </Box>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setUploadDialog(true)}
              sx={{
                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                color: 'var(--org-primary-text, #FFFFFF)',
                borderRadius: '10px',
                px: 2.5,
                py: 0.9,
                textTransform: 'none',
                fontWeight: 700,
                boxShadow: '0 6px 16px var(--org-primary-shadow, rgba(79, 70, 229, 0.28))',
                '&:hover': {
                  background: 'linear-gradient(135deg, var(--org-primary-dark, #4338CA) 0%, var(--org-primary, #4F46E5) 100%)',
                },
              }}
            >
              Upload Material
            </Button>
          </Box>
          
          {selectedClass !== 'all' && (
              <Alert 
                severity="info" 
                sx={{ 
                  mb: 3,
                  backgroundColor: darkMode ? '#1976d220' : '#e3f2fd',
                  border: `1px solid ${darkMode ? '#1976d240' : 'var(--org-primary, #1976D2)'}`,
                  borderRadius: '12px',
                }}
              >
              Currently viewing materials for: <strong>{classes.find(c => c.class_id === selectedClass)?.class_name}</strong>
            </Alert>
          )}
          
            <Grid container spacing={3}>
            <Grid item xs={12} sm={6} md={4}>
                <FormControl 
                  fullWidth 
                  size="small"
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: '12px',
                      backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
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
                  }}
                >
                <InputLabel>Select Class</InputLabel>
                <Select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  label="Select Class"
                    sx={{
                      color: darkMode ? '#ffffff' : '#2c3e50',
                    }}
                >
                  <MenuItem value="all">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <SchoolIcon />
                      All Classes ({classes.length})
                    </Box>
                  </MenuItem>
                  {classes.map((cls) => (
                    <MenuItem key={cls.class_id} value={cls.class_id}>
                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                        <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                          {cls.class_name}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          {cls.subject} • {cls.class_type} • A/L {cls.al_year}
                        </Typography>
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
                <FormControl 
                  fullWidth 
                  size="small"
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: '12px',
                      backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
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
                  }}
                >
                <InputLabel>Filter by Type</InputLabel>
                <Select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  label="Filter by Type"
                    sx={{
                      color: darkMode ? '#ffffff' : '#2c3e50',
                    }}
                >
                  <MenuItem value="all">All Types</MenuItem>
                  <MenuItem value="notes">Notes</MenuItem>
                  <MenuItem value="mcq">MCQ Paper (සංක්‍රාන්ති ප්‍රශ්න)</MenuItem>
                  <MenuItem value="quiz">Quiz</MenuItem>
                  <MenuItem value="paper">Paper</MenuItem>
                  <MenuItem value="video">Video</MenuItem>
                  <MenuItem value="assignment">Assignment</MenuItem>
                  <MenuItem value="other">Other</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', height: '100%' }}>
                <Chip 
                  label={`${materials.length} Materials`}
                    sx={{
                      backgroundColor: '#1976d215',
                      color: 'var(--org-primary, #1976D2)',
                      border: `1px solid #1976d240`,
                      fontWeight: '600',
                      fontSize: '0.85rem',
                    }}
                />
                <Chip 
                  label={`${classes.length} Classes`}
                    sx={{
                      backgroundColor: '#9c27b015',
                      color: '#9c27b0',
                      border: `1px solid #9c27b040`,
                      fontWeight: '600',
                      fontSize: '0.85rem',
                    }}
                />
              </Box>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Materials List */}
      <Card sx={{ 
        background: darkMode 
          ? 'linear-gradient(135deg, #1a1a1a 0%, #242424 100%)'
          : 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
        border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
        borderRadius: '20px',
        boxShadow: darkMode 
          ? '0 4px 20px rgba(0,0,0,0.3)'
          : '0 4px 20px rgba(0,0,0,0.1)',
        opacity: 0,
        animation: 'fadeInUp 0.8s ease 0.6s forwards',
        '@keyframes fadeInUp': {
          '0%': {
            opacity: 0,
            transform: 'translateY(20px)',
          },
          '100%': {
            opacity: 1,
            transform: 'translateY(0)',
          },
        },
      }}>
          <CardContent sx={{ p: 3 }}>
          {materials.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <SchoolIcon sx={{ fontSize: 64, color: '#b0b0b0', mb: 2 }} />
              <Typography variant="h6" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a', mb: 1 }}>
                No materials found
              </Typography>
              <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                Upload your first material to get started
              </Typography>
            </Box>
          ) : (
            <List>
              {materials.map((material) => (
                <ListItem key={material.id} divider sx={{ py: 2 }}>
                  <ListItemIcon>
                    {getMaterialIcon(material.material_type)}
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="h6" sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                          {material.title}
                        </Typography>
                        <Chip
                          label={material.material_type}
                          size="small"
                          color={getMaterialTypeColor(material.material_type)}
                        />
                      </Box>
                    }
                    secondary={
                      <Box>
                        <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a', mb: 1 }}>
                          {material.description}
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                          <Typography variant="caption" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                            Class: {material.class?.class_name}
                          </Typography>
                          <Typography variant="caption" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                            Downloads: {material.download_count}
                          </Typography>
                          <Typography variant="caption" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                            {new Date(material.created_at).toLocaleDateString()}
                          </Typography>
                        </Box>
                      </Box>
                    }
                  />
                  <ListItemSecondaryAction>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Tooltip title="View Material (View Only)">
                        <IconButton
                          size="small"
                          onClick={() => handleViewMaterial(material)}
                          sx={{ color: 'var(--org-primary, #1976D2)' }}
                        >
                          <ViewIcon />
                        </IconButton>
                      </Tooltip>
                      <IconButton
                        size="small"
                        onClick={() => {
                          setSelectedMaterial(material);
                          setUploadForm({
                            title: material.title,
                            description: material.description,
                            material_type: material.material_type,
                            class_id: material.class_id,
                            file: null
                          });
                          setEditDialog(true);
                        }}
                      >
                        <EditIcon />
                      </IconButton>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => handleDelete(material.id)}
                      >
                        <DeleteIcon />
                      </IconButton>
                    </Box>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
          )}
        </CardContent>
      </Card>

      <SuperAdminFormDialog
          open={uploadDialog} 
          onClose={handleCloseDialog} 
          title="Upload Material"
          onSave={handleUpload}
          onCancel={handleCloseDialog}
          saveText="Upload Material"
          loading={isUploading}
          icon={<CloudUploadIcon />}
        >
            <FormControl 
              fullWidth 
              sx={{ 
                mb: 3, 
                mt: 1,
                '& .MuiOutlinedInput-root': {
                  borderRadius: '12px',
                  backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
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
              }}
            >
            <InputLabel>Select Class</InputLabel>
            <Select
              value={uploadForm.class_id}
                onChange={(e) => handleInputChange('class_id', e.target.value)}
              label="Select Class"
                error={!!validationErrors.class_id}
                sx={{
                  color: darkMode ? '#ffffff' : '#2c3e50',
                }}
            >
              {classes.map((cls) => (
                <MenuItem key={cls.class_id} value={cls.class_id}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                      <Typography variant="body1" sx={{ fontWeight: '600' }}>
                        {cls.class_name}
                      </Typography>
                      <Typography variant="caption" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                        {cls.subject} • {cls.class_type} • A/L {cls.al_year}
                      </Typography>
                    </Box>
                </MenuItem>
              ))}
            </Select>
          </FormControl>
            {validationErrors.class_id && (
              <Typography variant="body2" sx={{ color: '#f44336', mb: 2, fontSize: '0.875rem' }}>
                {validationErrors.class_id}
              </Typography>
            )}
            
          <TextField
            fullWidth
            label="Title"
            value={uploadForm.title}
              onChange={(e) => handleInputChange('title', e.target.value)}
              error={!!validationErrors.title}
              helperText={validationErrors.title}
              sx={{ 
                mb: 3,
                '& .MuiOutlinedInput-root': {
                  borderRadius: '12px',
                  backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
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
            
          <TextField
            fullWidth
            label="Description"
            multiline
            rows={3}
            value={uploadForm.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              error={!!validationErrors.description}
              helperText={validationErrors.description}
              sx={{ 
                mb: 3,
                '& .MuiOutlinedInput-root': {
                  borderRadius: '12px',
                  backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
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
            
            <FormControl 
              fullWidth 
              sx={{ 
                mb: 3,
                '& .MuiOutlinedInput-root': {
                  borderRadius: '12px',
                  backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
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
              }}
            >
            <InputLabel>Material Type</InputLabel>
            <Select
              value={uploadForm.material_type}
                onChange={(e) => handleInputChange('material_type', e.target.value)}
              label="Material Type"
                sx={{
                  color: darkMode ? '#ffffff' : '#2c3e50',
                }}
              >
                <MenuItem value="notes">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <NotesIcon sx={{ color: '#2196f3', fontSize: 20 }} />
                    Notes
                  </Box>
                </MenuItem>
                <MenuItem value="quiz">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <QuizIcon sx={{ color: '#ff9800', fontSize: 20 }} />
                    Quiz
                  </Box>
                </MenuItem>
                <MenuItem value="paper">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PaperIcon sx={{ color: '#f44336', fontSize: 20 }} />
                    Paper
                  </Box>
                </MenuItem>
                <MenuItem value="video">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <VideoIcon sx={{ color: '#9c27b0', fontSize: 20 }} />
                    Video
                  </Box>
                </MenuItem>
                <MenuItem value="assignment">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <AssignmentIcon sx={{ color: '#4caf50', fontSize: 20 }} />
                    Assignment
                  </Box>
                </MenuItem>
                <MenuItem value="other">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <SchoolIcon sx={{ color: '#607d8b', fontSize: 20 }} />
                    Other
                  </Box>
                </MenuItem>
            </Select>
          </FormControl>
          
            <Box
              sx={{
                border: `2px dashed ${
                  validationErrors.file ? '#f44336' : 
                  uploadForm.file ? 'var(--org-primary, #1976D2)' : 
                  darkMode ? '#444' : '#e0e0e0'
                }`,
                borderRadius: '16px',
                p: 4,
                textAlign: 'center',
                               backgroundColor: validationErrors.file 
                 ? (darkMode ? '#f4433620' : '#ffebee')
                 : uploadForm.file 
                   ? (darkMode ? '#1976d220' : '#e3f2fd')
                   : (darkMode ? '#2d2d2d' : '#f8f9fa'),
                transition: 'all 0.3s ease',
                cursor: 'pointer',
                position: 'relative',
                overflow: 'hidden',
                '&:hover': {
                  borderColor: 'var(--org-primary, #1976D2)',
                  backgroundColor: uploadForm.file 
                    ? (darkMode ? '#1976d230' : '#bbdefb')
                    : (darkMode ? '#333' : '#f0f8ff'),
                  transform: 'scale(1.01)',
                },
              }}
            component="label"
          >
            <input
              type="file"
              hidden
              accept="*"
              onChange={(e) => handleFileUpload(e.target.files[0])}
            />
              
              {!uploadForm.file ? (
                <>
                  <CloudUploadIcon 
                    sx={{ 
                      fontSize: 64, 
                      color: darkMode ? 'var(--org-primary, #1976D2)' : 'var(--org-primary, #1976D2)',
                      mb: 2,
                      opacity: 0.7,
                    }} 
                  />
                  <Typography 
                    variant="h5" 
                    sx={{ 
                      color: darkMode ? '#ffffff' : '#2c3e50',
                      mb: 1,
                      fontWeight: '700',
                    }}
                  >
                    Choose File
                  </Typography>
                  <Typography 
                    variant="body1" 
                    sx={{ 
                      color: darkMode ? '#b0b0b0' : '#546e7a',
                      mb: 1,
                    }}
                  >
                    Click here to browse and select your file
                  </Typography>
                  <Typography 
                    variant="body2" 
                    sx={{ 
                      color: darkMode ? '#888' : '#999',
                      fontStyle: 'italic',
                    }}
                  >
                    Supports all file formats
                  </Typography>
                </>
              ) : (
                <>
                  <AssignmentIcon 
                    sx={{ 
                      fontSize: 64, 
                      color: 'var(--org-primary, #1976D2)',
                      mb: 2,
                    }} 
                  />
                  <Typography 
                    variant="h6" 
                    sx={{ 
                      color: darkMode ? '#ffffff' : '#2c3e50',
                      mb: 1,
                      fontWeight: '700',
                    }}
                  >
                    File Selected
                  </Typography>
                  <Typography 
                    variant="body1" 
                    sx={{ 
                      color: 'var(--org-primary, #1976D2)',
                      fontWeight: '600',
                      mb: 1,
                      wordBreak: 'break-word',
                    }}
                  >
                    {uploadForm.file.name}
                  </Typography>
                  <Typography 
                    variant="body2" 
                    sx={{ 
                      color: darkMode ? '#b0b0b0' : '#546e7a',
                    }}
                  >
                    Click to change file
                  </Typography>
                </>
              )}
            </Box>
            {validationErrors.file && (
              <Typography variant="body2" sx={{ color: '#f44336', mt: 1, fontSize: '0.875rem' }}>
                {validationErrors.file}
            </Typography>
          )}
      </SuperAdminFormDialog>

      <SuperAdminFormDialog
        open={editDialog}
        onClose={() => setEditDialog(false)}
        title="Edit Material"
        isEdit={true}
        onSave={handleEdit}
        onCancel={() => setEditDialog(false)}
        saveText="Update Material"
        icon={<EditIcon />}
      >
        <Box>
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
        </Box>
      </SuperAdminFormDialog>

      {/* View-Only Material Preview Dialog */}
      <Dialog open={Boolean(previewMaterialItem)} onClose={closePreview} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
          <span>{previewMaterialItem?.title || 'View Material'}</span>
          <Chip size="small" label="View Only" variant="outlined" />
        </DialogTitle>
        <DialogContent dividers onContextMenu={(e) => e.preventDefault()}>
          {previewLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress />
            </Box>
          ) : previewUrl && previewMime.includes('pdf') ? (
            <iframe
              src={`${previewUrl}#toolbar=0&navpanes=0`}
              title={previewMaterialItem?.title || 'Preview'}
              width="100%"
              height="540px"
              style={{ border: 0, display: 'block' }}
            />
          ) : previewUrl && previewMime.startsWith('image/') ? (
            <Box sx={{ textAlign: 'center' }}>
              <img
                src={previewUrl}
                alt={previewMaterialItem?.title || 'Material'}
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                style={{ maxWidth: '100%', maxHeight: 520 }}
              />
            </Box>
          ) : previewUrl && previewMime.startsWith('video/') ? (
            <video
              src={previewUrl}
              controls
              controlsList="nodownload"
              disablePictureInPicture
              onContextMenu={(e) => e.preventDefault()}
              style={{ width: '100%', maxHeight: 500, display: 'block' }}
            />
          ) : (
            <Typography variant="body2" sx={{ py: 4, textAlign: 'center' }}>
              Inline preview is not supported for this format. Materials are view-only.
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={closePreview}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Materials; 