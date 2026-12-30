import React, { useState, useEffect } from 'react';
import {
    Box,
    Grid,
    Typography,
    Card,
    CardContent,
    CardHeader,
    CardActions,
    Button,
    CircularProgress,
    Alert,
    Chip,
    useTheme,
    IconButton,
    Tooltip,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    TextField,
    InputAdornment,
    List,
    ListItem,
    ListItemText,
    ListItemIcon,
    Divider,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Avatar,
    Fade,
} from '@mui/material';
import {
    Book as BookIcon,
    Download as DownloadIcon,
    Search as SearchIcon,
    FilterList as FilterIcon,
    Assignment as AssignmentIcon,
    VideoLibrary as VideoIcon,
    Description as NotesIcon,
    Quiz as QuizIcon,
    School as SchoolIcon,
    Refresh as RefreshIcon,
    Visibility as ViewIcon,
    GetApp as GetAppIcon,
    CalendarToday as CalendarIcon,
    Person as PersonIcon,
    Fullscreen as FullscreenIcon,
    FullscreenExit as FullscreenExitIcon,
    Group as GroupIcon,
    ShoppingCart as BuyIcon,
    CheckCircle as PurchasedIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import PortalPageHeader, { getUnifiedCardSx } from '../../components/PortalPageHeader';
import BuyMaterialDialog from '../../components/BuyMaterialDialog';
import useRealtimeSync from '../../hooks/useRealtimeSync';

const Materials = () => {
    const { darkMode } = useThemeContext();
    const theme = useTheme();
    const [materials, setMaterials] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedMaterial, setSelectedMaterial] = useState(null);
    const [showMaterialDetails, setShowMaterialDetails] = useState(false);
    const [filterType, setFilterType] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedClass, setSelectedClass] = useState('all');
    const [classes, setClasses] = useState([]);
    const [sortBy, setSortBy] = useState('newest');
    const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
    const [dateFilter, setDateFilter] = useState('all');
    const [sizeFilter, setSizeFilter] = useState('all');
    const [teacherFilter, setTeacherFilter] = useState('all');
    const [teachers, setTeachers] = useState([]);
    const [showPreview, setShowPreview] = useState(false);
    const [previewContent, setPreviewContent] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [pdfZoom, setPdfZoom] = useState(200);
    const [buyMaterialItem, setBuyMaterialItem] = useState(null);
    const [purchaseNotice, setPurchaseNotice] = useState('');

    const fetchMaterials = async () => {
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            
            if (!token || !user.id) {
                throw new Error('Authentication required');
            }

            // Fetch student's materials
            const response = await fetch(`http://localhost:5000/api/materials/student`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!response.ok) {
                throw new Error('Failed to fetch materials');
            }

            const data = await response.json();
            console.log('Fetched materials:', data);
            setMaterials(data);

            // Extract unique classes from materials with more details
            const uniqueClasses = [...new Set(data.map(material => material.class_id))].map(classId => {
                const material = data.find(m => m.class_id === classId);
                return {
                    class_id: material.class_id,
                    class_name: material.class_name,
                    subject: material.subject,
                    al_year: material.al_year,
                    class_type: material.class_type
                };
            });
            setClasses(uniqueClasses);

            // Extract unique teachers from materials
            const uniqueTeachers = [...new Set(data.map(material => material.teacher_admin_name))].filter(Boolean);
            setTeachers(uniqueTeachers);

        } catch (error) {
            console.error('Error fetching materials:', error);
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMaterials();
    }, []);

    useRealtimeSync(['materials', 'classes', 'students', 'payments'], () => {
        fetchMaterials();
    });

    // Add keyboard shortcut for fullscreen and zoom
    useEffect(() => {
        const handleKeyPress = (event) => {
            if (showPreview && previewContent?.type === 'pdf') {
                if (event.key === 'F11') {
                    event.preventDefault();
                    setIsFullscreen(!isFullscreen);
                } else if (event.key === 'Escape' && isFullscreen) {
                    event.preventDefault();
                    setIsFullscreen(false);
                } else if (event.key === '+' || event.key === '=') {
                    event.preventDefault();
                    setPdfZoom(prev => Math.min(prev + 25, 300));
                } else if (event.key === '-') {
                    event.preventDefault();
                    setPdfZoom(prev => Math.max(prev - 25, 50));
                } else if (event.key === '0') {
                    event.preventDefault();
                    setPdfZoom(100);
                }
            }
        };

        document.addEventListener('keydown', handleKeyPress);
        return () => document.removeEventListener('keydown', handleKeyPress);
    }, [showPreview, previewContent, isFullscreen]);

    const handleRefresh = () => {
        setLoading(true);
        fetchMaterials();
    };

    const clearAllFilters = () => {
        setFilterType('all');
        setSearchTerm('');
        setSelectedClass('all');
        setSortBy('newest');
        setDateFilter('all');
        setSizeFilter('all');
        setTeacherFilter('all');
        setShowAdvancedFilters(false);
    };

    const handleMaterialClick = (material) => {
        setSelectedMaterial(material);
        setShowMaterialDetails(true);
    };

    const handleDownload = async (material) => {
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            
            const response = await fetch(`http://localhost:5000/api/materials/download/${material.id}`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!response.ok) {
                throw new Error('Failed to download material');
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = material.file_name || material.title;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);

        } catch (error) {
            console.error('Error downloading material:', error);
            setError('Failed to download material');
        }
    };

    const handlePreview = async (material) => {
        try {
            setPreviewLoading(true);
            setSelectedMaterial(material);
            setShowPreview(true);
            setPdfZoom(200); // Reset zoom to comfortable level

            console.log('Previewing material:', material);

            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            
            // Add timeout to prevent freezing
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
            
            const response = await fetch(`http://localhost:5000/api/materials/preview/${material.id}`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            console.log('Preview response status:', response.status);

            if (!response.ok) {
                throw new Error(`Failed to load preview: ${response.status} ${response.statusText}`);
            }

            const contentType = response.headers.get('content-type');
            console.log('Content type:', contentType);
            
            const blob = await response.blob();
            console.log('Blob size:', blob.size);

            if (contentType.includes('text/')) {
                // For text files, read as text
                const text = await blob.text();
                setPreviewContent({ type: 'text', content: text, contentType });
            } else if (contentType.includes('application/pdf')) {
                // For PDFs, check file size and handle accordingly
                if (blob.size > 5 * 1024 * 1024) { // 5MB limit
                    // Large PDF - suggest download instead
                    setPreviewContent({ type: 'large-pdf', content: blob, contentType });
                } else {
                    // Small PDF - try iframe preview
                    const url = URL.createObjectURL(blob);
                    setPreviewContent({ type: 'pdf', content: url, contentType });
                }
            } else if (contentType.includes('image/')) {
                // For images, create object URL
                const url = URL.createObjectURL(blob);
                setPreviewContent({ type: 'image', content: url, contentType });
            } else if (contentType.includes('video/')) {
                // For videos, create object URL
                const url = URL.createObjectURL(blob);
                setPreviewContent({ type: 'video', content: url, contentType });
            } else {
                // For other files, show download option
                setPreviewContent({ type: 'download', content: blob, contentType });
            }

        } catch (error) {
            console.error('Error previewing material:', error);
            if (error.name === 'AbortError') {
                setError('Preview request timed out. The file may be too large. Please try downloading instead.');
            } else {
                setError(`Failed to load preview: ${error.message}`);
            }
        } finally {
            setPreviewLoading(false);
        }
    };

    const canPreview = (material) => {
        // Check if material has a file path
        if (!material.file_path) {
            console.log('No file path for material:', material.title);
            return false;
        }
        
        // Check file type from file_type field
        const fileType = material.file_type?.toLowerCase();
        const fileName = material.file_name?.toLowerCase();
        
        console.log('Material preview check:', {
            title: material.title,
            file_path: material.file_path,
            file_type: fileType,
            file_name: fileName
        });
        
        const supportedTypes = [
            'pdf', 'txt', 'doc', 'docx', 'rtf',
            'jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp',
            'mp4', 'avi', 'mov', 'wmv', 'flv', 'webm',
            'mp3', 'wav', 'ogg'
        ];
        
        // Check if file type is supported
        const isSupportedByType = supportedTypes.some(type => fileType?.includes(type));
        
        // Also check file name extension as fallback
        const isSupportedByName = supportedTypes.some(type => fileName?.includes('.' + type));
        
        // For now, allow preview for all materials with files (we can refine this later)
        return true; // Temporarily allow all files to show preview button
    };

    const getMaterialIcon = (materialType) => {
        switch (materialType?.toLowerCase()) {
            case 'quiz':
                return <QuizIcon />;
            case 'video':
                return <VideoIcon />;
            case 'assignment':
                return <AssignmentIcon />;
            case 'notes':
                return <NotesIcon />;
            case 'paper':
                return <BookIcon />;
            default:
                return <BookIcon />;
        }
    };

    const getMaterialColor = (materialType) => {
        switch (materialType?.toLowerCase()) {
            case 'quiz':
                return 'error';
            case 'video':
                return 'info';
            case 'assignment':
                return 'warning';
            case 'notes':
                return 'success';
            case 'paper':
                return 'primary';
            default:
                return 'default';
        }
    };

    const formatFileSize = (bytes) => {
        if (!bytes) return 'Unknown size';
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'Unknown date';
        return new Date(dateString).toLocaleDateString();
    };

    const filteredMaterials = materials.filter(material => {
        const matchesType = filterType === 'all' || material.material_type?.toLowerCase() === filterType;
        const matchesSearch = material.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             material.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             material.class_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             material.teacher_admin_name?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesClass = selectedClass === 'all' || material.class_id === selectedClass;
        const matchesTeacher = teacherFilter === 'all' || material.teacher_admin_name === teacherFilter;
        
        // Date filtering
        let matchesDate = true;
        if (dateFilter !== 'all') {
            const materialDate = new Date(material.created_at);
            const now = new Date();
            const daysDiff = Math.floor((now - materialDate) / (1000 * 60 * 60 * 24));
            
            switch (dateFilter) {
                case 'today':
                    matchesDate = daysDiff === 0;
                    break;
                case 'week':
                    matchesDate = daysDiff <= 7;
                    break;
                case 'month':
                    matchesDate = daysDiff <= 30;
                    break;
                case 'year':
                    matchesDate = daysDiff <= 365;
                    break;
                default:
                    matchesDate = true;
            }
        }
        
        // Size filtering
        let matchesSize = true;
        if (sizeFilter !== 'all' && material.file_size) {
            const sizeInMB = material.file_size / (1024 * 1024);
            switch (sizeFilter) {
                case 'small':
                    matchesSize = sizeInMB < 1;
                    break;
                case 'medium':
                    matchesSize = sizeInMB >= 1 && sizeInMB < 10;
                    break;
                case 'large':
                    matchesSize = sizeInMB >= 10;
                    break;
                default:
                    matchesSize = true;
            }
        }
        
        return matchesType && matchesSearch && matchesClass && matchesTeacher && matchesDate && matchesSize;
    });

    // Sort materials
    const sortedMaterials = [...filteredMaterials].sort((a, b) => {
        switch (sortBy) {
            case 'newest':
                return new Date(b.created_at) - new Date(a.created_at);
            case 'oldest':
                return new Date(a.created_at) - new Date(b.created_at);
            case 'title':
                return a.title.localeCompare(b.title);
            case 'class':
                return a.class_name.localeCompare(b.class_name);
            case 'type':
                return a.material_type.localeCompare(b.material_type);
            case 'size':
                return (b.file_size || 0) - (a.file_size || 0);
            case 'downloads':
                return (b.download_count || 0) - (a.download_count || 0);
            default:
                return 0;
        }
    });

    const MaterialCard = ({ material }) => (
        <Card
            sx={{
                background: darkMode 
                    ? 'linear-gradient(145deg, #1e1e1e 0%, #2a2a2a 100%)'
                    : 'linear-gradient(145deg, #ffffff 0%, #f8f9fa 100%)',
                borderRadius: '16px',
                border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                boxShadow: darkMode 
                    ? '0 4px 20px rgba(0,0,0,0.3)' 
                    : '0 4px 20px rgba(0,0,0,0.08)',
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                position: 'relative',
                overflow: 'hidden',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                '&::before': {
                    content: '""',
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: '4px',
                    background: `linear-gradient(90deg, ${theme.palette.primary.main}, ${theme.palette.secondary.main})`,
                    borderRadius: '16px 16px 0 0',
                },
                '&:hover': {
                    transform: 'translateY(-8px) scale(1.02)',
                    boxShadow: darkMode 
                        ? '0 12px 40px rgba(0,0,0,0.4)' 
                        : '0 12px 40px rgba(0,0,0,0.15)',
                    '&::before': {
                        background: `linear-gradient(90deg, ${theme.palette.primary.dark}, ${theme.palette.primary.main})`,
                    }
                },
            }}
        >
            <CardHeader
                avatar={
                    <Avatar sx={{ backgroundColor: theme.palette[getMaterialColor(material.material_type)]?.main || theme.palette.primary.main }}>
                        {getMaterialIcon(material.material_type)}
                    </Avatar>
                }
                action={
                    <Chip
                        label={material.material_type || 'Other'}
                        color={getMaterialColor(material.material_type)}
                        size="small"
                    />
                }
                title={
                    <Typography
                        variant="h6"
                        sx={{
                            color: darkMode ? '#ffffff' : '#2c3e50',
                            fontWeight: 600,
                            cursor: 'pointer',
                            '&:hover': {
                                color: theme.palette.primary.main,
                            },
                        }}
                        onClick={() => handleMaterialClick(material)}
                    >
                        {material.title}
                    </Typography>
                }
                subheader={
                    <Box>
                        <Typography
                            variant="body2"
                            sx={{
                                color: darkMode ? '#b0b0b0' : '#546e7a',
                                mb: 0.5,
                            }}
                        >
                            {material.class_name} ({material.class_type}) • {formatDate(material.created_at)}
                        </Typography>
                        {material.teacher_admin_name && (
                            <Typography
                                variant="body2"
                                sx={{
                                    color: darkMode ? '#b0b0b0' : '#546e7a',
                                }}
                            >
                                By: {material.teacher_admin_name}
                            </Typography>
                        )}
                    </Box>
                }
            />
            <CardContent>
                <Typography
                    variant="body2"
                    sx={{
                        color: darkMode ? '#b0b0b0' : '#546e7a',
                        mb: 2,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                    }}
                >
                    {material.description || 'No description available'}
                </Typography>
                
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <Typography
                            variant="body2"
                            sx={{
                                color: darkMode ? '#b0b0b0' : '#546e7a',
                                mr: 2,
                            }}
                        >
                            {material.file_size ? formatFileSize(material.file_size) : 'No file'}
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: darkMode ? '#b0b0b0' : '#546e7a',
                            }}
                        >
                            Downloads: {material.download_count || 0}
                        </Typography>
                    </Box>
                </Box>
            </CardContent>
            <CardActions sx={{ justifyContent: 'space-between', px: 2, pb: 2, flexWrap: 'wrap', gap: 1 }}>
                <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                        size="small"
                        startIcon={<ViewIcon />}
                        onClick={() => handleMaterialClick(material)}
                    >
                        Details
                    </Button>
                    {material.file_path && material.can_view && (
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<ViewIcon />}
                            onClick={() => handlePreview(material)}
                            sx={{
                                borderColor: theme.palette.primary.main,
                                color: theme.palette.primary.main,
                                '&:hover': {
                                    borderColor: theme.palette.primary.dark,
                                    backgroundColor: theme.palette.primary.light,
                                },
                            }}
                        >
                            {material.material_type === 'video' ? 'Watch' : 'View'}
                        </Button>
                    )}
                </Box>
                {material.file_path && material.material_type === 'video' && !material.can_view && (
                    material.is_pending_approval ? (
                        <Chip
                            size="small"
                            label="Section Pending Sub-Admin Approval"
                            color="warning"
                            variant="filled"
                            sx={{ fontWeight: 700, fontSize: '0.72rem' }}
                        />
                    ) : material.is_purchased && material.effective_access_mode === 'none' ? (
                        <Chip
                            size="small"
                            label="View & Download Disabled"
                            color="error"
                            variant="outlined"
                            sx={{ fontWeight: 700, fontSize: '0.72rem' }}
                        />
                    ) : (
                        <Chip
                            size="small"
                            label="Full Section Package Required"
                            color="primary"
                            variant="outlined"
                            sx={{ fontWeight: 700, fontSize: '0.72rem' }}
                        />
                    )
                )}
                {material.file_path && material.material_type !== 'video' && (
                    material.is_purchased ? (
                        material.effective_access_mode === 'none' || (!material.can_view && !material.can_download) ? (
                            <Chip
                                size="small"
                                label="View & Download Disabled"
                                color="error"
                                variant="outlined"
                                sx={{ fontWeight: 700, fontSize: '0.72rem' }}
                            />
                        ) : (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                            <Chip
                                size="small"
                                icon={<PurchasedIcon sx={{ fontSize: '14px !important' }} />}
                                label={
                                    material.can_download
                                        ? (material.purchase?.purchase_type === 'printed_tute' ? 'Approved (Tute)' : 'Approved')
                                        : 'Approved · View Only'
                                }
                                color="success"
                                variant="outlined"
                                sx={{ fontWeight: 700, fontSize: '0.72rem' }}
                            />
                            {material.can_download && (
                                <Button
                                    size="small"
                                    variant="contained"
                                    startIcon={<DownloadIcon />}
                                    onClick={() => handleDownload(material)}
                                    sx={{
                                        backgroundColor: theme.palette.success.main,
                                        '&:hover': {
                                            backgroundColor: theme.palette.success.dark,
                                        },
                                    }}
                                >
                                    Download
                                </Button>
                            )}
                        </Box>
                        )
                    ) : material.is_pending_approval ? (
                        <Chip
                            size="small"
                            label="Pending Sub-Admin Approval"
                            color="warning"
                            variant="filled"
                            sx={{ fontWeight: 700, fontSize: '0.72rem' }}
                        />
                    ) : (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                            {material.is_rejected && (
                                <Chip
                                    size="small"
                                    label="Rejected"
                                    color="error"
                                    variant="outlined"
                                    sx={{ fontWeight: 700, fontSize: '0.7rem' }}
                                />
                            )}
                            <Chip
                                size="small"
                                label={
                                    material.effective_access_mode === 'none'
                                        ? 'View & Download Disabled'
                                        : material.effective_access_mode === 'download'
                                            ? 'View & Download'
                                            : 'View Only'
                                }
                                color={material.effective_access_mode === 'none' ? 'error' : 'default'}
                                variant="outlined"
                                sx={{ fontWeight: 700, fontSize: '0.68rem' }}
                            />
                            <Button
                                size="small"
                                variant="contained"
                                startIcon={<BuyIcon />}
                                onClick={() => setBuyMaterialItem(material)}
                                sx={{
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                }}
                            >
                                {material.is_rejected
                                    ? 'Re-submit Request'
                                    : Number(material.price || 0) > 0
                                        ? `Buy (LKR ${Number(material.price).toLocaleString()})`
                                        : 'Buy Material'}
                            </Button>
                        </Box>
                    )
                )}
            </CardActions>
        </Card>
    );

    const MaterialDetailsDialog = () => (
        <Dialog
            open={showMaterialDetails}
            onClose={() => setShowMaterialDetails(false)}
            maxWidth="md"
            fullWidth
        >
            <DialogTitle
                sx={{
                    color: darkMode ? '#ffffff' : '#2c3e50',
                    borderBottom: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Avatar sx={{ backgroundColor: theme.palette[getMaterialColor(selectedMaterial?.material_type)]?.main || theme.palette.primary.main }}>
                        {getMaterialIcon(selectedMaterial?.material_type)}
                    </Avatar>
                    <Box>
                        <Typography variant="h6">{selectedMaterial?.title}</Typography>
                        <Chip
                            label={selectedMaterial?.material_type || 'Other'}
                            color={getMaterialColor(selectedMaterial?.material_type)}
                            size="small"
                        />
                    </Box>
                </Box>
            </DialogTitle>
            <DialogContent sx={{ mt: 2 }}>
                <Grid container spacing={3}>
                    <Grid item xs={12}>
                        <Typography
                            variant="body1"
                            sx={{
                                color: darkMode ? '#ffffff' : '#2c3e50',
                                mb: 2,
                            }}
                        >
                            {selectedMaterial?.description || 'No description available'}
                        </Typography>
                    </Grid>
                    
                    <Grid item xs={12} sm={6}>
                        <List dense>
                            <ListItem>
                                <ListItemIcon>
                                    <SchoolIcon color="primary" />
                                </ListItemIcon>
                                <ListItemText
                                    primary="Class"
                                    secondary={selectedMaterial?.class_name}
                                    primaryTypographyProps={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                    }}
                                    secondaryTypographyProps={{
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                    }}
                                />
                            </ListItem>
                            <ListItem>
                                <ListItemIcon>
                                    <PersonIcon color="primary" />
                                </ListItemIcon>
                                <ListItemText
                                    primary="Uploaded By"
                                    secondary={selectedMaterial?.teacher_admin_name || 'Unknown'}
                                    primaryTypographyProps={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                    }}
                                    secondaryTypographyProps={{
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                    }}
                                />
                            </ListItem>
                        </List>
                    </Grid>
                    
                    <Grid item xs={12} sm={6}>
                        <List dense>
                            <ListItem>
                                <ListItemIcon>
                                    <CalendarIcon color="primary" />
                                </ListItemIcon>
                                <ListItemText
                                    primary="Upload Date"
                                    secondary={formatDate(selectedMaterial?.created_at)}
                                    primaryTypographyProps={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                    }}
                                    secondaryTypographyProps={{
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                    }}
                                />
                            </ListItem>
                            <ListItem>
                                <ListItemIcon>
                                    <GetAppIcon color="primary" />
                                </ListItemIcon>
                                <ListItemText
                                    primary="Downloads"
                                    secondary={selectedMaterial?.download_count || 0}
                                    primaryTypographyProps={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                    }}
                                    secondaryTypographyProps={{
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                    }}
                                />
                            </ListItem>
                        </List>
                    </Grid>
                    
                    {selectedMaterial?.file_path && (
                        <Grid item xs={12}>
                            <Box sx={{ p: 2, backgroundColor: darkMode ? '#2a2a2a' : '#f8f9fa', borderRadius: 1 }}>
                                <Typography
                                    variant="subtitle2"
                                    sx={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        mb: 1,
                                    }}
                                >
                                    File Information
                                </Typography>
                                <Typography
                                    variant="body2"
                                    sx={{
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                    }}
                                >
                                    Name: {selectedMaterial.file_name || 'Unknown'}
                                </Typography>
                                <Typography
                                    variant="body2"
                                    sx={{
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                    }}
                                >
                                    Size: {formatFileSize(selectedMaterial.file_size)}
                                </Typography>
                                <Typography
                                    variant="body2"
                                    sx={{
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                    }}
                                >
                                    Type: {selectedMaterial.file_type || 'Unknown'}
                                </Typography>
                            </Box>
                        </Grid>
                    )}
                </Grid>
            </DialogContent>
            <DialogActions sx={{ p: 2, borderTop: `1px solid ${darkMode ? '#333' : '#e0e0e0'}` }}>
                <Button onClick={() => setShowMaterialDetails(false)}>
                    Close
                </Button>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                    {selectedMaterial?.file_path && selectedMaterial?.can_view && canPreview(selectedMaterial) && (
                        <Button
                            variant="outlined"
                            startIcon={<ViewIcon />}
                            onClick={() => handlePreview(selectedMaterial)}
                            sx={{
                                borderColor: theme.palette.primary.main,
                                color: theme.palette.primary.main,
                                '&:hover': {
                                    borderColor: theme.palette.primary.dark,
                                    backgroundColor: theme.palette.primary.light,
                                },
                            }}
                        >
                            View
                        </Button>
                    )}
                    {selectedMaterial?.file_path && selectedMaterial?.material_type !== 'video' && (
                        selectedMaterial.is_purchased ? (
                            selectedMaterial.effective_access_mode === 'none' ? (
                                <Chip size="small" label="View & Download Disabled" color="error" variant="outlined" sx={{ fontWeight: 700 }} />
                            ) : selectedMaterial.can_download ? (
                                <Button
                                    variant="contained"
                                    startIcon={<DownloadIcon />}
                                    onClick={() => handleDownload(selectedMaterial)}
                                    sx={{
                                        backgroundColor: theme.palette.success.main,
                                        '&:hover': {
                                            backgroundColor: theme.palette.success.dark,
                                        },
                                    }}
                                >
                                    Download
                                </Button>
                            ) : (
                                <Chip size="small" label="Approved · View Only" color="success" variant="outlined" sx={{ fontWeight: 700 }} />
                            )
                        ) : selectedMaterial.is_pending_approval ? (
                            <Chip size="small" label="Pending Sub-Admin Approval" color="warning" sx={{ fontWeight: 700 }} />
                        ) : (
                            <Button
                                variant="contained"
                                startIcon={<BuyIcon />}
                                onClick={() => setBuyMaterialItem(selectedMaterial)}
                                sx={{
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                }}
                            >
                                {selectedMaterial.is_rejected
                                    ? 'Re-submit Request'
                                    : Number(selectedMaterial.price || 0) > 0
                                        ? `Buy (LKR ${Number(selectedMaterial.price).toLocaleString()})`
                                        : 'Buy Material'}
                            </Button>
                        )
                    )}
                </Box>
            </DialogActions>
        </Dialog>
    );

    const MaterialPreviewDialog = () => (
        <Dialog
            open={showPreview}
            onClose={() => {
                setShowPreview(false);
                setPreviewContent(null);
                setIsFullscreen(false);
            }}
            maxWidth={false}
            fullWidth
            sx={{
                '& .MuiDialog-paper': {
                    height: isFullscreen ? '100vh' : '95vh',
                    width: isFullscreen ? '100vw' : '95vw',
                    maxWidth: 'none',
                    margin: isFullscreen ? '0' : '2.5vh 2.5vw',
                    borderRadius: isFullscreen ? '0' : '8px',
                },
            }}
        >
            <DialogTitle
                sx={{
                    color: darkMode ? '#ffffff' : '#2c3e50',
                    borderBottom: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    py: 1, // Reduced padding
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Avatar sx={{ 
                        backgroundColor: theme.palette[getMaterialColor(selectedMaterial?.material_type)]?.main || theme.palette.primary.main,
                        width: 32,
                        height: 32
                    }}>
                        {getMaterialIcon(selectedMaterial?.material_type)}
                    </Avatar>
                    <Box>
                        <Typography variant="subtitle1">{selectedMaterial?.title}</Typography>
                        <Chip
                            label={selectedMaterial?.material_type || 'Other'}
                            color={getMaterialColor(selectedMaterial?.material_type)}
                            size="small"
                        />
                    </Box>
                </Box>
                <Button
                    onClick={() => {
                        setShowPreview(false);
                        setPreviewContent(null);
                        setIsFullscreen(false);
                    }}
                    sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}
                >
                    ✕
                </Button>
            </DialogTitle>
            <DialogContent sx={{ p: 0, display: 'flex', flexDirection: 'column' }}>
                {previewLoading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                        <CircularProgress />
                    </Box>
                ) : previewContent ? (
                    <Box sx={{ height: '100%', overflow: 'auto' }}>
                        {previewContent.type === 'text' && (
                            <Box sx={{ p: 3 }}>
                                <Typography
                                    variant="body1"
                                    sx={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        whiteSpace: 'pre-wrap',
                                        fontFamily: 'monospace',
                                        fontSize: '14px',
                                        lineHeight: 1.6,
                                    }}
                                >
                                    {previewContent.content}
                                </Typography>
                            </Box>
                        )}
                        {previewContent.type === 'pdf' && (
                            <Box sx={{ height: '100%', position: 'relative' }}>
                                <iframe
                                    src={`${previewContent.content}#toolbar=${selectedMaterial?.can_download ? '1' : '0'}&navpanes=0&scrollbar=1&view=Fit&zoom=${pdfZoom}&pagemode=none`}
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        border: 'none',
                                        display: 'block',
                                    }}
                                    title={selectedMaterial?.title}
                                    allowFullScreen
                                    key={pdfZoom} // Force re-render when zoom changes
                                />
                            </Box>
                        )}
                        {previewContent.type === 'large-pdf' && (
                            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', flexDirection: 'column', gap: 2 }}>
                                <Typography
                                    variant="h6"
                                    sx={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                    }}
                                >
                                    Large PDF File
                                </Typography>
                                <Typography
                                    variant="body2"
                                    sx={{
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                        textAlign: 'center',
                                        maxWidth: '400px',
                                    }}
                                >
                                    This PDF file is too large ({formatFileSize(previewContent.content.size)}) to preview in the browser.
                                    <br />
                                    Please download it to view the content.
                                </Typography>
                                {selectedMaterial?.can_download ? (
                                    <Button
                                        variant="contained"
                                        startIcon={<DownloadIcon />}
                                        onClick={() => handleDownload(selectedMaterial)}
                                        sx={{
                                            backgroundColor: theme.palette.success.main,
                                            '&:hover': {
                                                backgroundColor: theme.palette.success.dark,
                                            },
                                        }}
                                    >
                                        Download PDF
                                    </Button>
                                ) : selectedMaterial?.can_buy ? (
                                    <Button
                                        variant="contained"
                                        startIcon={<BuyIcon />}
                                        onClick={() => setBuyMaterialItem(selectedMaterial)}
                                    >
                                        {Number(selectedMaterial.price || 0) > 0
                                            ? `Buy Material (LKR ${Number(selectedMaterial.price).toLocaleString()})`
                                            : 'Buy Material'}
                                    </Button>
                                ) : (
                                    <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                        Physical students have view-only access (downloading is disabled).
                                    </Typography>
                                )}
                            </Box>
                        )}
                        {previewContent.type === 'image' && (
                            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', p: 2 }}>
                                <img
                                    src={previewContent.content}
                                    alt={selectedMaterial?.title}
                                    style={{
                                        maxWidth: '100%',
                                        maxHeight: '100%',
                                        objectFit: 'contain',
                                    }}
                                />
                            </Box>
                        )}
                        {previewContent.type === 'video' && (
                            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', p: 2 }}>
                                <video
                                    controls
                                    style={{
                                        maxWidth: '100%',
                                        maxHeight: '100%',
                                    }}
                                >
                                    <source src={previewContent.content} type={previewContent.contentType} />
                                    Your browser does not support the video tag.
                                </video>
                            </Box>
                        )}
                        {previewContent.type === 'download' && (
                            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', flexDirection: 'column', gap: 2 }}>
                                <Typography
                                    variant="h6"
                                    sx={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                    }}
                                >
                                    Preview Not Available
                                </Typography>
                                <Typography
                                    variant="body2"
                                    sx={{
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                    }}
                                >
                                    This file type ({previewContent.contentType}) cannot be previewed in the browser.
                                </Typography>
                                {selectedMaterial?.can_download ? (
                                    <Button
                                        variant="contained"
                                        startIcon={<DownloadIcon />}
                                        onClick={() => handleDownload(selectedMaterial)}
                                        sx={{
                                            backgroundColor: theme.palette.success.main,
                                            '&:hover': {
                                                backgroundColor: theme.palette.success.dark,
                                            },
                                        }}
                                    >
                                        Download to View
                                    </Button>
                                ) : selectedMaterial?.can_buy ? (
                                    <Button
                                        variant="contained"
                                        startIcon={<BuyIcon />}
                                        onClick={() => setBuyMaterialItem(selectedMaterial)}
                                    >
                                        Buy Material
                                    </Button>
                                ) : (
                                    <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                        Physical students can only view supported materials inline.
                                    </Typography>
                                )}
                            </Box>
                        )}
                    </Box>
                ) : error ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', flexDirection: 'column', gap: 2 }}>
                        <Typography
                            variant="h6"
                            sx={{
                                color: theme.palette.error.main,
                            }}
                        >
                            Preview Error
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: darkMode ? '#b0b0b0' : '#546e7a',
                                textAlign: 'center',
                                maxWidth: '400px',
                            }}
                        >
                            {error}
                        </Typography>
                        {selectedMaterial?.can_download && (
                            <Button
                                variant="contained"
                                startIcon={<DownloadIcon />}
                                onClick={() => handleDownload(selectedMaterial)}
                                sx={{
                                    backgroundColor: theme.palette.success.main,
                                    '&:hover': {
                                        backgroundColor: theme.palette.success.dark,
                                    },
                                }}
                            >
                                Download Instead
                            </Button>
                        )}
                    </Box>
                ) : (
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', flexDirection: 'column', gap: 2 }}>
                        <Typography
                            variant="h6"
                            sx={{
                                color: darkMode ? '#ffffff' : '#2c3e50',
                            }}
                        >
                            Preview Not Available
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: darkMode ? '#b0b0b0' : '#546e7a',
                                textAlign: 'center',
                            }}
                        >
                            This material cannot be previewed in the browser.
                            <br />
                            Please use the Download button to view the file.
                        </Typography>
                        <Button
                            variant="contained"
                            startIcon={<DownloadIcon />}
                            onClick={() => handleDownload(selectedMaterial)}
                            sx={{
                                backgroundColor: theme.palette.success.main,
                                '&:hover': {
                                    backgroundColor: theme.palette.success.dark,
                                },
                            }}
                        >
                            Download File
                        </Button>
                    </Box>
                )}
            </DialogContent>
            {/* Removed DialogActions to give more space to PDF */}
        </Dialog>
    );

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    if (error) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <Alert severity="error">{error}</Alert>
            </Box>
        );
    }

    return (
        <Box sx={{ width: '100%' }}>
                    <Box sx={{ width: '100%', px: { xs: 2, md: 3 }, pb: 3 }}>
                        <PortalPageHeader
                            icon={BookIcon}
                            title="Learning Materials"
                            subtitle="Access notes, assignments, recordings, and study materials across your classes"
                            onRefresh={handleRefresh}
                            refreshTooltip="Refresh materials"
                        />

                        {/* Enhanced Filters */}
                        <Card
                            elevation={0}
                            sx={{
                                ...getUnifiedCardSx(darkMode),
                                mb: 3,
                            }}
                        >
                            <CardContent>
                                {/* Main Filters Row */}
                                <Grid container spacing={2} alignItems="center" sx={{ mb: 2 }}>
                                    <Grid item xs={12} sm={4}>
                                        <TextField
                                            fullWidth
                                            placeholder="Search materials, classes, or teachers..."
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            InputProps={{
                                                startAdornment: (
                                                    <InputAdornment position="start">
                                                        <SearchIcon />
                                                    </InputAdornment>
                                                ),
                                            }}
                                            size="small"
                                        />
                                    </Grid>
                                    <Grid item xs={12} sm={2}>
                                        <FormControl fullWidth size="small">
                                            <InputLabel>Type</InputLabel>
                                            <Select
                                                value={filterType}
                                                onChange={(e) => setFilterType(e.target.value)}
                                                label="Type"
                                            >
                                                <MenuItem value="all">All Types</MenuItem>
                                                <MenuItem value="notes">📝 Notes</MenuItem>
                                                <MenuItem value="assignment">📚 Assignment</MenuItem>
                                                <MenuItem value="quiz">📋 Quiz</MenuItem>
                                                <MenuItem value="video">🎥 Video</MenuItem>
                                                <MenuItem value="paper">📄 Paper</MenuItem>
                                                <MenuItem value="other">📁 Other</MenuItem>
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                    <Grid item xs={12} sm={2}>
                                        <FormControl fullWidth size="small">
                                            <InputLabel>Class</InputLabel>
                                            <Select
                                                value={selectedClass}
                                                onChange={(e) => setSelectedClass(e.target.value)}
                                                label="Class"
                                            >
                                                <MenuItem value="all">All Classes</MenuItem>
                                                {classes.map((classInfo) => (
                                                    <MenuItem key={classInfo.class_id} value={classInfo.class_id}>
                                                        {classInfo.class_name} ({classInfo.class_type})
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                    <Grid item xs={12} sm={2}>
                                        <FormControl fullWidth size="small">
                                            <InputLabel>Sort By</InputLabel>
                                            <Select
                                                value={sortBy}
                                                onChange={(e) => setSortBy(e.target.value)}
                                                label="Sort By"
                                            >
                                                <MenuItem value="newest">🕒 Newest First</MenuItem>
                                                <MenuItem value="oldest">🕒 Oldest First</MenuItem>
                                                <MenuItem value="title">📝 Title A-Z</MenuItem>
                                                <MenuItem value="class">🏫 Class Name</MenuItem>
                                                <MenuItem value="type">📋 Type</MenuItem>
                                                <MenuItem value="size">📏 File Size</MenuItem>
                                                <MenuItem value="downloads">⬇️ Downloads</MenuItem>
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                    <Grid item xs={12} sm={2}>
                                        <Box sx={{ display: 'flex', gap: 1 }}>
                                            <Button
                                                variant="outlined"
                                                size="small"
                                                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                                                startIcon={<FilterIcon />}
                                            >
                                                {showAdvancedFilters ? 'Hide' : 'Advanced'}
                                            </Button>
                                            <Button
                                                variant="outlined"
                                                size="small"
                                                onClick={clearAllFilters}
                                                color="secondary"
                                            >
                                                Clear
                                            </Button>
                                        </Box>
                                    </Grid>
                                </Grid>

                                {/* Advanced Filters */}
                                {showAdvancedFilters && (
                                    <Box sx={{ borderTop: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`, pt: 2 }}>
                                        <Grid container spacing={2} alignItems="center">
                                            <Grid item xs={12} sm={3}>
                                                <FormControl fullWidth size="small">
                                                    <InputLabel>Teacher</InputLabel>
                                                    <Select
                                                        value={teacherFilter}
                                                        onChange={(e) => setTeacherFilter(e.target.value)}
                                                        label="Teacher"
                                                    >
                                                        <MenuItem value="all">All Teachers</MenuItem>
                                                        {teachers.map((teacher) => (
                                                            <MenuItem key={teacher} value={teacher}>
                                                                👨‍🏫 {teacher}
                                                            </MenuItem>
                                                        ))}
                                                    </Select>
                                                </FormControl>
                                            </Grid>
                                            <Grid item xs={12} sm={3}>
                                                <FormControl fullWidth size="small">
                                                    <InputLabel>Date Added</InputLabel>
                                                    <Select
                                                        value={dateFilter}
                                                        onChange={(e) => setDateFilter(e.target.value)}
                                                        label="Date Added"
                                                    >
                                                        <MenuItem value="all">All Time</MenuItem>
                                                        <MenuItem value="today">📅 Today</MenuItem>
                                                        <MenuItem value="week">📅 This Week</MenuItem>
                                                        <MenuItem value="month">📅 This Month</MenuItem>
                                                        <MenuItem value="year">📅 This Year</MenuItem>
                                                    </Select>
                                                </FormControl>
                                            </Grid>
                                            <Grid item xs={12} sm={3}>
                                                <FormControl fullWidth size="small">
                                                    <InputLabel>File Size</InputLabel>
                                                    <Select
                                                        value={sizeFilter}
                                                        onChange={(e) => setSizeFilter(e.target.value)}
                                                        label="File Size"
                                                    >
                                                        <MenuItem value="all">All Sizes</MenuItem>
                                                        <MenuItem value="small">📏 Small (&lt; 1MB)</MenuItem>
                                                        <MenuItem value="medium">📏 Medium (1-10MB)</MenuItem>
                                                        <MenuItem value="large">📏 Large (&gt; 10MB)</MenuItem>
                                                    </Select>
                                                </FormControl>
                                            </Grid>
                                            <Grid item xs={12} sm={3}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    <Typography
                                                        variant="body2"
                                                        sx={{
                                                            color: darkMode ? '#b0b0b0' : '#546e7a',
                                                        }}
                                                    >
                                                        📊 {sortedMaterials.length} materials
                                                    </Typography>
                                                    {filterType !== 'all' || selectedClass !== 'all' || searchTerm || teacherFilter !== 'all' || dateFilter !== 'all' || sizeFilter !== 'all' ? (
                                                        <Chip
                                                            label="Filtered"
                                                            color="primary"
                                                            size="small"
                                                            variant="outlined"
                                                        />
                                                    ) : null}
                                                </Box>
                                            </Grid>
                                        </Grid>
                                    </Box>
                                )}

                                {/* Quick Filter Chips */}
                                {!showAdvancedFilters && (
                                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 1 }}>
                                        <Chip
                                            label={`📝 ${materials.filter(m => m.material_type === 'notes').length} Notes`}
                                            color={filterType === 'notes' ? 'primary' : 'default'}
                                            variant={filterType === 'notes' ? 'filled' : 'outlined'}
                                            onClick={() => setFilterType(filterType === 'notes' ? 'all' : 'notes')}
                                            size="small"
                                        />
                                        <Chip
                                            label={`📋 ${materials.filter(m => m.material_type === 'quiz').length} Quizzes`}
                                            color={filterType === 'quiz' ? 'primary' : 'default'}
                                            variant={filterType === 'quiz' ? 'filled' : 'outlined'}
                                            onClick={() => setFilterType(filterType === 'quiz' ? 'all' : 'quiz')}
                                            size="small"
                                        />
                                        <Chip
                                            label={`📄 ${materials.filter(m => m.material_type === 'paper').length} Papers`}
                                            color={filterType === 'paper' ? 'primary' : 'default'}
                                            variant={filterType === 'paper' ? 'filled' : 'outlined'}
                                            onClick={() => setFilterType(filterType === 'paper' ? 'all' : 'paper')}
                                            size="small"
                                        />
                                        <Chip
                                            label={`🎥 ${materials.filter(m => m.material_type === 'video').length} Videos`}
                                            color={filterType === 'video' ? 'primary' : 'default'}
                                            variant={filterType === 'video' ? 'filled' : 'outlined'}
                                            onClick={() => setFilterType(filterType === 'video' ? 'all' : 'video')}
                                            size="small"
                                        />
                                        <Chip
                                            label={`📚 ${materials.filter(m => m.material_type === 'assignment').length} Assignments`}
                                            color={filterType === 'assignment' ? 'primary' : 'default'}
                                            variant={filterType === 'assignment' ? 'filled' : 'outlined'}
                                            onClick={() => setFilterType(filterType === 'assignment' ? 'all' : 'assignment')}
                                            size="small"
                                        />
                                    </Box>
                                )}
                            </CardContent>
                        </Card>

                        {sortedMaterials.length === 0 ? (
                            <Card
                                sx={{
                                    backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                                    textAlign: 'center',
                                    p: 4,
                                }}
                            >
                                <BookIcon sx={{ fontSize: 64, color: theme.palette.primary.main, mb: 2 }} />
                                <Typography
                                    variant="h6"
                                    sx={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        mb: 1,
                                    }}
                                >
                                    No Materials Found
                                </Typography>
                                <Typography
                                    variant="body2"
                                    sx={{
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                    }}
                                >
                                    {searchTerm || filterType !== 'all' || selectedClass !== 'all' || teacherFilter !== 'all' || dateFilter !== 'all' || sizeFilter !== 'all'
                                        ? 'Try adjusting your filters to see more materials.'
                                        : 'No learning materials are available yet. Check back later!'}
                                </Typography>
                            </Card>
                        ) : (
                            <Grid container spacing={3}>
                                {sortedMaterials.map((material) => (
                                    <Grid item xs={12} sm={6} md={4} lg={3} xl={3} key={material.id}>
                                        <MaterialCard material={material} />
                                    </Grid>
                                ))}
                            </Grid>
                        )}
                    </Box>
            {purchaseNotice && (
                <Alert severity="success" onClose={() => setPurchaseNotice('')} sx={{ position: 'fixed', bottom: 24, right: 24, zIndex: 1400, borderRadius: '12px', boxShadow: 4 }}>
                    {purchaseNotice}
                </Alert>
            )}
            {showMaterialDetails && selectedMaterial && <MaterialDetailsDialog />}
            {showPreview && selectedMaterial && <MaterialPreviewDialog />}
            <BuyMaterialDialog
                open={Boolean(buyMaterialItem)}
                onClose={() => setBuyMaterialItem(null)}
                material={buyMaterialItem}
                onPurchased={(resData) => {
                    setPurchaseNotice(resData?.message || 'Material purchased successfully!');
                    fetchMaterials();
                }}
            />
        </Box>
    );
};

export default Materials; 