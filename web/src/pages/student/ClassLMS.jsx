import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
    Box,
    Typography,
    Paper,
    Card,
    Grid,
    Button,
    IconButton,
    Chip,
    Avatar,
    Tabs,
    Tab,
    TextField,
    InputAdornment,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Accordion,
    AccordionSummary,
    AccordionDetails,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    CircularProgress,
    Alert,
    Snackbar,
    Tooltip,
    Divider,
    Stack,
} from '@mui/material';
import {
    ArrowBack as ArrowBackIcon,
    School as SchoolIcon,
    MenuBook as MaterialsIcon,
    Quiz as QuizIcon,
    Download as DownloadIcon,
    Visibility as PreviewIcon,
    ShoppingCart as BuyIcon,
    CheckCircle as CheckCircleIcon,
    Search as SearchIcon,
    Refresh as RefreshIcon,
    Schedule as ScheduleIcon,
    Group as GroupIcon,
    MeetingRoom as RoomIcon,
    VideoLibrary as VideoIcon,
    Description as NotesIcon,
    Assignment as AssignmentIcon,
    PictureAsPdf as PaperIcon,
    ExpandMore as ExpandMoreIcon,
    CalendarToday as CalendarIcon,
    Topic as TopicIcon,
    Close as CloseIcon,
    Speed as SpeedIcon,
    Videocam as LiveVideoIcon,
    OpenInNew as OpenLinkIcon,
    Sensors as LivePulseIcon,
    Lock as LockIcon,
    Payment as PaymentIcon,
} from '@mui/icons-material';
import { io } from 'socket.io-client';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import { buildLmsSectionGroups, formatLmsDate } from '../../utils/lmsSectionUtils';
import LiveStreamViewer from '../../components/LiveStreamViewer';
import ProtectedVideoWatermark from '../../components/ProtectedVideoWatermark';
import BuyMaterialDialog from '../../components/BuyMaterialDialog';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import { getBackendUrl } from '../../utils/networkConfig';

const API_BASE_URL = getBackendUrl();

const resolveCoverImageUrl = (coverImage) => {
    if (!coverImage) return '';
    if (coverImage.startsWith('http://') || coverImage.startsWith('https://') || coverImage.startsWith('data:')) {
        return coverImage;
    }
    return `${API_BASE_URL}${coverImage.startsWith('/') ? '' : '/'}${coverImage}`;
};

const formatSchedule = (schedule) => {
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

const formatFileSize = (bytes) => {
    if (!bytes) return '';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
};

const getMaterialTypeMeta = (type) => {
    switch (type) {
        case 'video':
            return {
                label: 'Video',
                icon: <VideoIcon fontSize="small" />,
                heroIcon: <VideoIcon sx={{ fontSize: 38, color: '#FFFFFF' }} />,
                color: '#E11D48',
                bg: 'rgba(225, 29, 72, 0.12)',
                gradient: 'linear-gradient(135deg, #E11D48 0%, #FB7185 100%)',
            };
        case 'notes':
            return {
                label: 'Notes',
                icon: <NotesIcon fontSize="small" />,
                heroIcon: <NotesIcon sx={{ fontSize: 38, color: '#FFFFFF' }} />,
                color: '#0284C7',
                bg: 'rgba(2, 132, 199, 0.12)',
                gradient: 'linear-gradient(135deg, var(--org-primary, #0284C7) 0%, var(--org-primary-light, #38BDF8) 100%)',
            };
        case 'assignment':
            return {
                label: 'Assignment',
                icon: <AssignmentIcon fontSize="small" />,
                heroIcon: <AssignmentIcon sx={{ fontSize: 38, color: '#FFFFFF' }} />,
                color: '#D97706',
                bg: 'rgba(217, 119, 6, 0.12)',
                gradient: 'linear-gradient(135deg, #D97706 0%, #FBBF24 100%)',
            };
        case 'paper':
            return {
                label: 'Past Paper',
                icon: <PaperIcon fontSize="small" />,
                heroIcon: <PaperIcon sx={{ fontSize: 38, color: '#FFFFFF' }} />,
                color: '#7C3AED',
                bg: 'rgba(124, 58, 237, 0.12)',
                gradient: 'linear-gradient(135deg, #7C3AED 0%, #A78BFA 100%)',
            };
        case 'quiz':
            return {
                label: 'Quiz',
                icon: <QuizIcon fontSize="small" />,
                heroIcon: <QuizIcon sx={{ fontSize: 38, color: '#FFFFFF' }} />,
                color: '#0D9488',
                bg: 'rgba(13, 148, 136, 0.12)',
                gradient: 'linear-gradient(135deg, #0D9488 0%, #2DD4BF 100%)',
            };
        default:
            return {
                label: type || 'Material',
                icon: <MaterialsIcon fontSize="small" />,
                heroIcon: <MaterialsIcon sx={{ fontSize: 38, color: '#FFFFFF' }} />,
                color: '#475569',
                bg: 'rgba(71, 85, 105, 0.12)',
                gradient: 'linear-gradient(135deg, #475569 0%, #94A3B8 100%)',
            };
    }
};

const StudentClassLMS = () => {
    const { classId } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { darkMode } = useThemeContext();

    const [activeTab, setActiveTab] = useState(() => (searchParams.get('tab') === 'mcq' ? 1 : 0));
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [lockedAccessInfo, setLockedAccessInfo] = useState(null);
    const [classInfo, setClassInfo] = useState(null);
    const [sections, setSections] = useState([]);
    const [materials, setMaterials] = useState([]);
    const [questionPapers, setQuestionPapers] = useState([]);
    const [activeSession, setActiveSession] = useState(null);
    const [studentType, setStudentType] = useState('physical');
    const [buyMaterialItem, setBuyMaterialItem] = useState(null);
    const [buySectionItem, setBuySectionItem] = useState(null);
    const [joiningSession, setJoiningSession] = useState(false);
    const [watchingLiveStream, setWatchingLiveStream] = useState(false);

    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState('all');
    const [sortOrder, setSortOrder] = useState('newest');

    // Preview modal
    const [previewItem, setPreviewItem] = useState(null);
    const [previewUrl, setPreviewUrl] = useState('');
    const [previewMime, setPreviewMime] = useState('');
    const [previewLoading, setPreviewLoading] = useState(false);

    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });

    const getAuthHeaders = () => {
        const token = sessionStorage.getItem('token') || localStorage.getItem('token');
        return { Authorization: `Bearer ${token}` };
    };

    const fetchClassLms = useCallback(async () => {
        try {
            setLoading(true);
            setError('');
            setLockedAccessInfo(null);
            const res = await fetch(`${API_BASE_URL}/api/classes/${encodeURIComponent(classId)}/lms`, {
                headers: getAuthHeaders(),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                if (res.status === 403 && data.accessLocked) {
                    setLockedAccessInfo({
                        message: data.message,
                        access: data.access || null,
                        class: data.class || null,
                    });
                    setClassInfo(null);
                    return;
                }
                if (res.status === 401 || (res.status === 403 && /expired|invalid/i.test(data.message || ''))) {
                    sessionStorage.removeItem('token');
                    sessionStorage.removeItem('user');
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');
                    navigate('/login', { replace: true });
                    return;
                }
                throw new Error(data.message || 'Failed to load class LMS');
            }
            setClassInfo(data.class || null);
            setStudentType(data.student_type === 'online' ? 'online' : 'physical');
            setSections(Array.isArray(data.sections) ? data.sections : []);
            setMaterials(Array.isArray(data.materials) ? data.materials : []);
            setQuestionPapers(Array.isArray(data.questionPapers) ? data.questionPapers : []);
            setActiveSession(data.activeSession || null);
        } catch (err) {
            console.error('Error fetching student class LMS:', err);
            setError(err.message || 'Failed to load class LMS');
        } finally {
            setLoading(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [classId]);

    useEffect(() => {
        fetchClassLms();
    }, [fetchClassLms]);

    useRealtimeSync(['materials', 'classes', 'students', 'payments'], () => {
        fetchClassLms();
    });

    // Real-time subscription for live session start/end on this class
    useEffect(() => {
        if (!classId) return;
        const socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
        socket.on('connect', () => {
            socket.emit('class:subscribe', { classId });
            try {
                const rawUser = sessionStorage.getItem('user') || localStorage.getItem('user');
                const parsedUser = rawUser ? JSON.parse(rawUser) : null;
                if (parsedUser?.email) {
                    socket.emit('join', parsedUser.email);
                }
            } catch {
                // Ignore parse error
            }
        });
        socket.on('class:access-updated', (payload) => {
            if (!payload || String(payload.class_id) !== String(classId)) return;
            setSnackbar({
                open: true,
                message: payload.message || 'Your class access was updated.',
                severity: payload.has_access ? 'success' : 'warning',
            });
            fetchClassLms();
        });
        socket.on('class:live-session-updated', ({ classId: targetClassId, session }) => {
            if (String(targetClassId) !== String(classId)) return;
            setActiveSession(session || null);
            if (!session) {
                setWatchingLiveStream(false);
            }
        });
        socket.on('class:protection-updated', (payload) => {
            if (!payload || String(payload.classId) !== String(classId)) return;
            const nextPhysicalLive =
                payload.allow_physical_live_classes !== undefined
                    ? Boolean(payload.allow_physical_live_classes)
                    : undefined;
            setClassInfo((prev) =>
                prev
                    ? {
                          ...prev,
                          allow_student_screenshots: Boolean(payload.allow_student_screenshots),
                          allow_student_recording: Boolean(payload.allow_student_recording),
                          ...(nextPhysicalLive !== undefined
                              ? { allow_physical_live_classes: nextPhysicalLive }
                              : {}),
                          ...(payload.online_material_access
                              ? { online_material_access: payload.online_material_access }
                              : {}),
                          ...(payload.physical_material_access
                              ? { physical_material_access: payload.physical_material_access }
                              : {}),
                      }
                    : prev
            );
            if (payload.online_material_access || payload.physical_material_access) {
                fetchClassLms();
            }
            setSnackbar({
                open: true,
                message: 'Class permissions were updated by your instructor/administrator.',
                severity: 'info',
            });
        });
        return () => {
            socket.emit('class:unsubscribe', { classId });
            socket.disconnect();
        };
    }, [classId]);

    // Immediately stop stream if physical student's live class access is disabled in real time
    useEffect(() => {
        if (watchingLiveStream && studentType !== 'online' && !classInfo?.allow_physical_live_classes) {
            setWatchingLiveStream(false);
            setSnackbar({
                open: true,
                message: 'Online live class access for physical students was disabled by your instructor/administrator.',
                severity: 'warning',
            });
        }
    }, [watchingLiveStream, studentType, classInfo?.allow_physical_live_classes]);

    // Sync this class's screenshot, recording & teacher watermark metadata with StudentProtectionGuard
    useEffect(() => {
        const nextPermissions = {
            classId,
            allowScreenshots: Boolean(classInfo?.allow_student_screenshots),
            allowRecording: Boolean(classInfo?.allow_student_recording),
            teacherName: classInfo?.teacher_name || '',
        };
        window.__studentClassProtection = nextPermissions;
        window.dispatchEvent(new CustomEvent('student-class-protection-change', { detail: nextPermissions }));
    }, [classId, classInfo?.allow_student_screenshots, classInfo?.allow_student_recording, classInfo?.teacher_name]);

    // Restore strict default protection as soon as the student leaves this class LMS
    useEffect(() => {
        return () => {
            const resetPermissions = { classId: null, allowScreenshots: false, allowRecording: false, teacherName: '' };
            window.__studentClassProtection = resetPermissions;
            window.dispatchEvent(new CustomEvent('student-class-protection-change', { detail: resetPermissions }));
        };
    }, []);

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    const handlePreview = async (mat) => {
        try {
            setPreviewItem(mat);
            setPreviewLoading(true);
            if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
                setPreviewUrl('');
            }
            const res = await fetch(`${API_BASE_URL}/api/materials/preview/${mat.id}`, {
                headers: getAuthHeaders(),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.message || 'Preview not available for this file');
            }
            const blob = await res.blob();
            const objUrl = URL.createObjectURL(blob);
            setPreviewUrl(objUrl);
            setPreviewMime(mat.file_type || blob.type || '');
        } catch (err) {
            setPreviewItem(null);
            setSnackbar({ open: true, message: err.message || 'Preview failed', severity: 'error' });
        } finally {
            setPreviewLoading(false);
        }
    };

    const handleJoinLiveClass = async () => {
        if (!activeSession) return;
        try {
            setJoiningSession(true);
            const res = await fetch(
                `${API_BASE_URL}/api/classes/${encodeURIComponent(classId)}/lms/sessions/${activeSession.id}/join`,
                {
                    method: 'POST',
                    headers: getAuthHeaders(),
                }
            );
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Could not join live class');

            if (data.attendanceMarked) {
                setSnackbar({ open: true, message: 'Joined live class! Your attendance has been marked Present.', severity: 'success' });
            }

            const provider = data.provider || activeSession.provider;
            if (provider === 'builtin') {
                setWatchingLiveStream(true);
            } else {
                window.open(data.meeting_url || activeSession.meeting_url, '_blank', 'noopener,noreferrer');
            }
        } catch (err) {
            setSnackbar({ open: true, message: err.message || 'Could not join session', severity: 'error' });
        } finally {
            setJoiningSession(false);
        }
    };

    const handleDownload = async (mat) => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/materials/download/${mat.id}`, {
                headers: getAuthHeaders(),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.message || 'Download failed');
            }
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = mat.file_name || mat.title;
            link.click();
            URL.revokeObjectURL(url);
        } catch (err) {
            setSnackbar({ open: true, message: err.message || 'Could not download file', severity: 'error' });
        }
    };

    const filteredMaterials = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return materials.filter((m) => {
            if (typeFilter !== 'all' && m.material_type !== typeFilter) return false;
            if (!q) return true;
            return [m.title, m.description, m.file_name, m.material_type, m.topic, m.material_date]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()
                .includes(q);
        });
    }, [materials, searchQuery, typeFilter]);

    const sectionGroups = useMemo(() => {
        const hasFilter = Boolean(searchQuery.trim()) || typeFilter !== 'all';
        const q = searchQuery.trim().toLowerCase();
        const filteredExplicit = hasFilter
            ? sections.filter((s) => {
                  const matchesSelf =
                      q &&
                      [s.topic, s.description, s.section_date]
                          .filter(Boolean)
                          .join(' ')
                          .toLowerCase()
                          .includes(q);
                  const hasMat = filteredMaterials.some((m) => Number(m.section_id) === Number(s.id));
                  return matchesSelf || hasMat;
              })
            : sections;

        return buildLmsSectionGroups(filteredExplicit, filteredMaterials, {
            sortOrder,
            includeEmptySections: !hasFilter,
        });
    }, [sections, filteredMaterials, searchQuery, typeFilter, sortOrder]);

    const cardSurfaceSx = {
        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
        borderRadius: '16px',
        border: '1px solid var(--org-card-border, #E2E8F0)',
        boxShadow: darkMode ? '0 8px 24px rgba(0, 0, 0, 0.28)' : '0 4px 20px rgba(15, 23, 42, 0.05)',
    };

    const inputSx = {
        '& .MuiOutlinedInput-root': {
            borderRadius: '10px',
            backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
            color: darkMode ? '#F8FAFC' : '#0F172A',
        },
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    if (lockedAccessInfo) {
        const lockedCls = lockedAccessInfo.class;
        const lockedAcc = lockedAccessInfo.access;
        return (
            <Box sx={{ px: { xs: 2, md: 3 }, pb: 4, maxWidth: 680, mx: 'auto' }}>
                <Button
                    startIcon={<ArrowBackIcon />}
                    onClick={() => navigate('/student/classes')}
                    sx={{ mb: 2, textTransform: 'none', fontWeight: 700 }}
                >
                    Back to My Classes
                </Button>
                <Card
                    elevation={0}
                    sx={{
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                        borderRadius: '18px',
                        overflow: 'hidden',
                        textAlign: 'center',
                    }}
                >
                    <Box sx={{ height: 6, background: 'linear-gradient(90deg, #DC2626 0%, #F59E0B 100%)' }} />
                    <Box sx={{ p: { xs: 3, sm: 4 } }}>
                        <Avatar
                            sx={{
                                width: 64,
                                height: 64,
                                mx: 'auto',
                                mb: 2,
                                backgroundColor: darkMode ? 'rgba(220, 38, 38, 0.2)' : '#FEE2E2',
                                color: '#DC2626',
                            }}
                        >
                            <LockIcon sx={{ fontSize: 32 }} />
                        </Avatar>
                        <Typography variant="h5" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A', mb: 1 }}>
                            Class Access Locked
                        </Typography>
                        {lockedCls && (
                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'var(--org-primary, #4F46E5)', mb: 1.5 }}>
                                {lockedCls.class_name} {lockedCls.al_year ? `• A/L ${lockedCls.al_year}` : ''}
                            </Typography>
                        )}
                        <Typography variant="body2" sx={{ color: darkMode ? '#CBD5E1' : '#475569', mb: 2.5, lineHeight: 1.6 }}>
                            {lockedAccessInfo.message}
                        </Typography>
                        {lockedAcc?.target_month_label && (
                            <Chip
                                label={
                                    lockedAcc.access_source === 'manual_revoke'
                                        ? "Locked by Teacher's Admin"
                                        : `Payment Pending — ${lockedAcc.target_month_label}`
                                }
                                color="error"
                                sx={{ fontWeight: 700, mb: 3 }}
                            />
                        )}
                        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                            <Button
                                variant="contained"
                                startIcon={<PaymentIcon />}
                                onClick={() => navigate('/student/payments')}
                                sx={{
                                    borderRadius: '10px',
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    px: 3,
                                    background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                }}
                            >
                                Go to Payments
                            </Button>
                            <Button
                                variant="outlined"
                                startIcon={<RefreshIcon />}
                                onClick={fetchClassLms}
                                sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, px: 2.5 }}
                            >
                                Check Access Again
                            </Button>
                        </Box>
                    </Box>
                </Card>
            </Box>
        );
    }

    if (error || !classInfo) {
        return (
            <Box sx={{ px: { xs: 2, md: 3 }, pb: 3 }}>
                <Button
                    startIcon={<ArrowBackIcon />}
                    onClick={() => navigate('/student/classes')}
                    sx={{ mb: 2, textTransform: 'none', fontWeight: 600 }}
                >
                    Back to My Classes
                </Button>
                <Alert severity="error" sx={{ borderRadius: '12px' }}>
                    {error || 'Class LMS not found.'}
                </Alert>
            </Box>
        );
    }

    const coverUrl = resolveCoverImageUrl(classInfo.cover_image);

    return (
        <Box sx={{ width: '100%', px: { xs: 2, md: 3 }, pb: 4 }}>
            <Snackbar
                open={snackbar.open}
                autoHideDuration={4000}
                onClose={() => setSnackbar((p) => ({ ...p, open: false }))}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert severity={snackbar.severity} variant="filled" onClose={() => setSnackbar((p) => ({ ...p, open: false }))}>
                    {snackbar.message}
                </Alert>
            </Snackbar>

            {/* Top Bar */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Button
                    startIcon={<ArrowBackIcon />}
                    onClick={() => navigate('/student/classes')}
                    sx={{
                        textTransform: 'none',
                        fontWeight: 700,
                        borderRadius: '10px',
                        color: darkMode ? '#E2E8F0' : '#334155',
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                        px: 2,
                    }}
                >
                    Back to My Classes
                </Button>
                <Tooltip title="Refresh">
                    <IconButton
                        onClick={fetchClassLms}
                        sx={{ backgroundColor: 'var(--org-primary-soft, #EEF2FF)', color: 'var(--org-primary, #4F46E5)', borderRadius: '10px' }}
                    >
                        <RefreshIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            </Box>

            {/* Class Hero Header */}
            <Box sx={{ ...cardSurfaceSx, p: { xs: 2.5, sm: 3 }, mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5, flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
                    <Box
                        sx={{
                            width: { xs: 72, sm: 88 },
                            height: { xs: 72, sm: 88 },
                            borderRadius: '16px',
                            overflow: 'hidden',
                            flexShrink: 0,
                            background: coverUrl
                                ? `url(${coverUrl}) center/cover no-repeat`
                                : 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        {!coverUrl && <SchoolIcon sx={{ fontSize: 36, color: '#FFFFFF' }} />}
                    </Box>
                    <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.5 }}>
                            <Chip
                                size="small"
                                label={classInfo.class_id}
                                sx={{ fontWeight: 700, fontSize: '0.72rem', borderRadius: '6px' }}
                            />
                            {classInfo.class_type && (
                                <Chip
                                    size="small"
                                    label={classInfo.class_type}
                                    sx={{
                                        fontWeight: 600,
                                        fontSize: '0.72rem',
                                        borderRadius: '6px',
                                        backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                        color: 'var(--org-primary, #4F46E5)',
                                    }}
                                />
                            )}
                            {classInfo.al_year && (
                                <Chip size="small" label={`A/L ${classInfo.al_year}`} sx={{ fontWeight: 600, fontSize: '0.72rem', borderRadius: '6px' }} />
                            )}
                            {classInfo.allow_student_screenshots && (
                                <Chip
                                    size="small"
                                    label="Screenshots Enabled"
                                    sx={{
                                        fontWeight: 700,
                                        fontSize: '0.72rem',
                                        borderRadius: '6px',
                                        backgroundColor: darkMode ? 'rgba(16, 185, 129, 0.2)' : '#DCFCE7',
                                        color: darkMode ? '#6EE7B7' : '#15803D',
                                    }}
                                />
                            )}
                            {classInfo.allow_student_recording && (
                                <Chip
                                    size="small"
                                    label="Recording Enabled"
                                    sx={{
                                        fontWeight: 700,
                                        fontSize: '0.72rem',
                                        borderRadius: '6px',
                                        backgroundColor: darkMode ? 'rgba(14, 165, 233, 0.2)' : '#E0F2FE',
                                        color: darkMode ? '#7DD3FC' : '#0369A1',
                                    }}
                                />
                            )}
                        </Box>
                        <Typography
                            variant="h4"
                            sx={{
                                fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                fontWeight: 800,
                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                fontSize: { xs: '1.35rem', sm: '1.7rem' },
                                mb: 0.75,
                            }}
                        >
                            {classInfo.class_name}
                        </Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', color: darkMode ? '#94A3B8' : '#64748B' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <GroupIcon sx={{ fontSize: 16 }} />
                                <Typography variant="body2">{classInfo.teacher_name}</Typography>
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <ScheduleIcon sx={{ fontSize: 16 }} />
                                <Typography variant="body2">{formatSchedule(classInfo.schedule)}</Typography>
                            </Box>
                            {classInfo.classroom && (
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: '#10B981' }}>
                                    <RoomIcon sx={{ fontSize: 16 }} />
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{classInfo.classroom}</Typography>
                                </Box>
                            )}
                        </Box>
                    </Box>
                </Box>
            </Box>

            {/* Embedded In-App Live Stream Player (Built-in Default Mode) */}
            {watchingLiveStream && activeSession && activeSession.provider === 'builtin' && (
                <LiveStreamViewer
                    session={activeSession}
                    classId={classId}
                    className={classInfo?.class_name || classInfo?.subject}
                    darkMode={darkMode}
                    teacherName={classInfo?.teacher_name || ''}
                    allowScreenshots={Boolean(classInfo?.allow_student_screenshots)}
                    allowRecording={Boolean(classInfo?.allow_student_recording)}
                    onLeave={() => setWatchingLiveStream(false)}
                    onSessionEnded={() => {
                        setSnackbar({ open: true, message: 'The instructor ended the live class session.', severity: 'info' });
                        fetchClassLms();
                    }}
                />
            )}

            {/* Live Online Class Banner for Students */}
            {activeSession && !watchingLiveStream && (
                <Paper
                    elevation={0}
                    sx={{
                        mb: 3,
                        p: { xs: 2, sm: 2.5 },
                        borderRadius: '16px',
                        background: darkMode
                            ? 'linear-gradient(135deg, rgba(5, 150, 105, 0.24) 0%, rgba(16, 185, 129, 0.12) 100%)'
                            : 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)',
                        border: `1px solid ${darkMode ? 'rgba(16, 185, 129, 0.5)' : '#6EE7B7'}`,
                        display: 'flex',
                        flexDirection: { xs: 'column', md: 'row' },
                        justifyContent: 'space-between',
                        alignItems: { xs: 'flex-start', md: 'center' },
                        gap: 2,
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Avatar sx={{ width: 46, height: 46, borderRadius: '12px', backgroundColor: '#10B981', color: '#FFFFFF' }}>
                            <LivePulseIcon />
                        </Avatar>
                        <Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.35 }}>
                                <Chip
                                    size="small"
                                    label="LIVE CLASS NOW"
                                    sx={{ height: 20, fontWeight: 800, fontSize: '0.68rem', backgroundColor: '#DC2626', color: '#FFFFFF', borderRadius: '6px' }}
                                />
                                <Chip
                                    size="small"
                                    label={activeSession.provider === 'builtin' ? 'Built-in Live Stream' : 'External Meeting'}
                                    sx={{ height: 20, fontWeight: 700, fontSize: '0.7rem', borderRadius: '6px' }}
                                />
                                {activeSession.passcode && (
                                    <Chip
                                        size="small"
                                        label={`Passcode: ${activeSession.passcode}`}
                                        sx={{ height: 20, fontWeight: 700, fontSize: '0.7rem', borderRadius: '6px' }}
                                    />
                                )}
                            </Box>
                            <Typography variant="subtitle1" sx={{ fontWeight: 800, color: darkMode ? '#ECFDF5' : '#064E3B' }}>
                                {activeSession.title}
                            </Typography>
                            {activeSession.notes && (
                                <Typography variant="body2" sx={{ color: darkMode ? '#A7F3D0' : '#047857', fontSize: '0.84rem' }}>
                                    {activeSession.notes}
                                </Typography>
                            )}
                        </Box>
                    </Box>
                    {studentType === 'online' || classInfo?.allow_physical_live_classes ? (
                        <Button
                            variant="contained"
                            disabled={joiningSession}
                            startIcon={<LiveVideoIcon />}
                            endIcon={activeSession.provider === 'builtin' ? undefined : <OpenLinkIcon fontSize="small" />}
                            onClick={handleJoinLiveClass}
                            sx={{
                                borderRadius: '10px',
                                textTransform: 'none',
                                fontWeight: 700,
                                px: 2.5,
                                py: 1.1,
                                background: 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
                                boxShadow: '0 6px 16px rgba(16, 185, 129, 0.35)',
                                '&:hover': { background: 'linear-gradient(135deg, #047857 0%, #059669 100%)' },
                            }}
                        >
                            {joiningSession
                                ? 'Joining...'
                                : activeSession.provider === 'builtin'
                                    ? 'Watch & Join Live Class'
                                    : 'Join External Class'}
                        </Button>
                    ) : (
                        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: { xs: 'flex-start', md: 'flex-end' }, gap: 0.5 }}>
                            <Chip
                                icon={<LockIcon sx={{ fontSize: '16px !important' }} />}
                                label="Disabled for Physical Students"
                                color="warning"
                                sx={{ fontWeight: 800, borderRadius: '10px', py: 2, px: 0.5 }}
                            />
                            <Typography variant="caption" sx={{ color: darkMode ? '#FDE68A' : '#92400E', fontWeight: 600 }}>
                                Ask your Teacher or Admin to enable online live class access.
                            </Typography>
                        </Box>
                    )}
                </Paper>
            )}

            {/* Tabs */}
            <Paper elevation={0} sx={{ ...cardSurfaceSx, mb: 3, px: 1.5 }}>
                <Tabs
                    value={activeTab}
                    onChange={(_, v) => setActiveTab(v)}
                    sx={{
                        '& .MuiTab-root': {
                            textTransform: 'none',
                            fontWeight: 700,
                            minHeight: 52,
                            color: darkMode ? '#94A3B8' : '#64748B',
                            '&.Mui-selected': { color: 'var(--org-primary, #4F46E5)' },
                        },
                        '& .MuiTabs-indicator': { backgroundColor: 'var(--org-primary, #4F46E5)', height: 3 },
                    }}
                >
                    <Tab icon={<TopicIcon fontSize="small" />} iconPosition="start" label={`Lessons & Materials (${materials.length})`} />
                    <Tab icon={<QuizIcon fontSize="small" />} iconPosition="start" label={`MCQ Papers (${questionPapers.length})`} />
                </Tabs>
            </Paper>

            {/* TAB 0: SECTION-WISE LESSONS & MATERIALS */}
            {activeTab === 0 && (
                <Box>
                    <Box sx={{ ...cardSurfaceSx, p: 2.5, mb: 3 }}>
                        <Grid container spacing={2} alignItems="center">
                            <Grid item xs={12} md={6}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    placeholder="Search by topic, date, or material title..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    InputProps={{
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <SearchIcon sx={{ fontSize: 18, color: darkMode ? '#64748B' : '#94A3B8' }} />
                                            </InputAdornment>
                                        ),
                                    }}
                                    sx={inputSx}
                                />
                            </Grid>
                            <Grid item xs={6} md={3}>
                                <FormControl fullWidth size="small" sx={inputSx}>
                                    <InputLabel>Material Type</InputLabel>
                                    <Select value={typeFilter} label="Material Type" onChange={(e) => setTypeFilter(e.target.value)}>
                                        <MenuItem value="all">All Types</MenuItem>
                                        <MenuItem value="notes">Notes</MenuItem>
                                        <MenuItem value="video">Video</MenuItem>
                                        <MenuItem value="assignment">Assignment</MenuItem>
                                        <MenuItem value="paper">Past Paper</MenuItem>
                                        <MenuItem value="quiz">Quiz</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid item xs={6} md={3}>
                                <FormControl fullWidth size="small" sx={inputSx}>
                                    <InputLabel>Sort by Date</InputLabel>
                                    <Select value={sortOrder} label="Sort by Date" onChange={(e) => setSortOrder(e.target.value)}>
                                        <MenuItem value="newest">Newest First</MenuItem>
                                        <MenuItem value="oldest">Oldest First</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                        </Grid>
                    </Box>

                    {sectionGroups.length === 0 ? (
                        <Paper elevation={0} sx={{ ...cardSurfaceSx, p: 6, textAlign: 'center' }}>
                            <MaterialsIcon sx={{ fontSize: 52, color: darkMode ? '#475569' : '#CBD5E1', mb: 1.5 }} />
                            <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
                                No learning materials posted yet
                            </Typography>
                            <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                Your teacher will organize class notes, videos, and assignments by topic and date here.
                            </Typography>
                        </Paper>
                    ) : (
                        <Stack spacing={2}>
                            {sectionGroups.map((group) => (
                                <Accordion
                                    key={group.key}
                                    defaultExpanded
                                    disableGutters
                                    elevation={0}
                                    sx={{
                                        ...cardSurfaceSx,
                                        overflow: 'hidden',
                                        '&::before': { display: 'none' },
                                        borderLeft: '4px solid var(--org-primary, #4F46E5)',
                                    }}
                                >
                                    <AccordionSummary
                                        expandIcon={<ExpandMoreIcon sx={{ color: darkMode ? '#94A3B8' : '#475569' }} />}
                                        sx={{
                                            px: { xs: 2, sm: 3 },
                                            py: 1,
                                            backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#F8FAFC',
                                            borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.14)' : '#E2E8F0'}`,
                                            '& .MuiAccordionSummary-content': {
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                flexWrap: 'wrap',
                                                gap: 1.5,
                                                mr: 1.5,
                                            },
                                        }}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                                            {group.section_date && (
                                                <Chip
                                                    size="small"
                                                    icon={<CalendarIcon sx={{ fontSize: 14 }} />}
                                                    label={formatLmsDate(group.section_date)}
                                                    sx={{
                                                        fontWeight: 700,
                                                        fontSize: '0.75rem',
                                                        borderRadius: '8px',
                                                        backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                                        color: 'var(--org-primary, #4F46E5)',
                                                        '& .MuiChip-icon': { color: 'inherit' },
                                                    }}
                                                />
                                            )}
                                            <Box>
                                                <Typography variant="subtitle1" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                                    {group.topic}
                                                </Typography>
                                                {group.description && (
                                                    <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                        {group.description}
                                                    </Typography>
                                                )}
                                            </Box>
                                            <Chip
                                                size="small"
                                                label={`${group.materials.length} ${group.materials.length === 1 ? 'item' : 'items'}`}
                                                sx={{ fontWeight: 600, fontSize: '0.72rem', borderRadius: '8px' }}
                                            />
                                        </Box>

                                        {/* Buy Entire Section Action (Full Section Bundle with Sub-Admin Approval) */}
                                        {group.isExplicit && group.id && (
                                            <Box
                                                sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                {group.is_purchased ? (
                                                    <Chip
                                                        size="small"
                                                        icon={
                                                            group.effective_access_mode === 'none'
                                                                ? <LockIcon sx={{ fontSize: '14px !important' }} />
                                                                : <CheckCircleIcon sx={{ fontSize: '14px !important' }} />
                                                        }
                                                        label={
                                                            group.effective_access_mode === 'none'
                                                                ? 'Section Approved · Access Disabled'
                                                                : group.effective_access_mode === 'view'
                                                                    ? 'Section Unlocked (View Only)'
                                                                    : 'Section Unlocked'
                                                        }
                                                        color={group.effective_access_mode === 'none' ? 'error' : 'success'}
                                                        variant="filled"
                                                        sx={{ fontWeight: 800, fontSize: '0.72rem' }}
                                                    />
                                                ) : group.is_pending_approval ? (
                                                    <Chip
                                                        size="small"
                                                        label="Section Pending Sub-Admin Approval"
                                                        color="warning"
                                                        variant="filled"
                                                        sx={{ fontWeight: 800, fontSize: '0.72rem' }}
                                                    />
                                                ) : (
                                                    <>
                                                        {group.is_rejected && (
                                                            <Chip
                                                                size="small"
                                                                label="Section Rejected"
                                                                color="error"
                                                                variant="outlined"
                                                                sx={{ fontWeight: 700, fontSize: '0.7rem' }}
                                                            />
                                                        )}
                                                        <Button
                                                            size="small"
                                                            variant="contained"
                                                            startIcon={<BuyIcon sx={{ fontSize: 15 }} />}
                                                            onClick={() =>
                                                                setBuySectionItem({
                                                                    ...group,
                                                                    class_id: group.class_id || classId,
                                                                })
                                                            }
                                                            sx={{
                                                                borderRadius: '10px',
                                                                textTransform: 'none',
                                                                fontWeight: 800,
                                                                fontSize: '0.76rem',
                                                                px: 1.75,
                                                                py: 0.55,
                                                                background: 'linear-gradient(135deg, #0EA5E9 0%, var(--org-primary, #4F46E5) 100%)',
                                                                boxShadow: '0 4px 12px rgba(79, 70, 229, 0.25)',
                                                            }}
                                                        >
                                                            {group.is_rejected
                                                                ? 'Re-submit Section Request'
                                                                : Number(group.price || 0) > 0
                                                                    ? `Buy Section (LKR ${Number(group.price).toLocaleString()})`
                                                                    : 'Buy Full Section'}
                                                        </Button>
                                                    </>
                                                )}
                                            </Box>
                                        )}
                                    </AccordionSummary>
                                    <AccordionDetails sx={{ p: { xs: 2, sm: 2.5 } }}>
                                        {group.materials.length === 0 ? (
                                            <Box sx={{ py: 3, px: 3, textAlign: 'center', color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                <Typography variant="body2">Materials for this topic will be uploaded soon.</Typography>
                                            </Box>
                                        ) : (
                                            <Box
                                                sx={{
                                                    display: 'grid',
                                                    gridTemplateColumns: {
                                                        xs: '1fr',
                                                        sm: 'repeat(2, 1fr)',
                                                        md: 'repeat(3, 1fr)',
                                                        lg: 'repeat(4, 1fr)',
                                                    },
                                                    gap: 2.25,
                                                }}
                                            >
                                                {group.materials.map((mat) => {
                                                    const meta = getMaterialTypeMeta(mat.material_type);
                                                    const matCoverUrl = resolveCoverImageUrl(mat.cover_image);
                                                    return (
                                                        <Card
                                                            key={mat.id}
                                                            elevation={0}
                                                            sx={{
                                                                backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                                                                borderRadius: '14px',
                                                                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                                                                boxShadow: darkMode
                                                                    ? '0 6px 18px rgba(0, 0, 0, 0.25)'
                                                                    : '0 4px 14px rgba(15, 23, 42, 0.05)',
                                                                overflow: 'hidden',
                                                                display: 'flex',
                                                                flexDirection: 'column',
                                                                justifyContent: 'space-between',
                                                                transition: 'all 0.22s ease',
                                                                '&:hover': {
                                                                    transform: 'translateY(-3px)',
                                                                    borderColor: 'var(--org-primary, #4F46E5)',
                                                                    boxShadow: darkMode
                                                                        ? '0 10px 24px rgba(0, 0, 0, 0.38)'
                                                                        : '0 10px 24px rgba(15, 23, 42, 0.1)',
                                                                },
                                                            }}
                                                        >
                                                            {/* Cover Image Banner */}
                                                            <Box
                                                                sx={{
                                                                    position: 'relative',
                                                                    height: 132,
                                                                    background: matCoverUrl
                                                                        ? `linear-gradient(rgba(15,23,42,0.22), rgba(15,23,42,0.28)), url(${matCoverUrl}) center/cover no-repeat`
                                                                        : meta.gradient,
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                }}
                                                            >
                                                                {!matCoverUrl && meta.heroIcon}
                                                                <Chip
                                                                    size="small"
                                                                    label={meta.label}
                                                                    sx={{
                                                                        position: 'absolute',
                                                                        top: 10,
                                                                        left: 10,
                                                                        height: 22,
                                                                        fontSize: '0.7rem',
                                                                        fontWeight: 700,
                                                                        borderRadius: '6px',
                                                                        backgroundColor: 'rgba(15, 23, 42, 0.72)',
                                                                        color: '#FFFFFF',
                                                                        backdropFilter: 'blur(4px)',
                                                                    }}
                                                                />
                                                                {mat.file_size ? (
                                                                    <Chip
                                                                        size="small"
                                                                        label={formatFileSize(mat.file_size)}
                                                                        sx={{
                                                                            position: 'absolute',
                                                                            top: 10,
                                                                            right: 10,
                                                                            height: 22,
                                                                            fontSize: '0.68rem',
                                                                            fontWeight: 700,
                                                                            borderRadius: '6px',
                                                                            backgroundColor: 'rgba(15, 23, 42, 0.65)',
                                                                            color: '#FFFFFF',
                                                                        }}
                                                                    />
                                                                ) : null}
                                                            </Box>

                                                            {/* Card Content */}
                                                            <Box sx={{ p: 2, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                                                <Box>
                                                                    <Typography
                                                                        variant="subtitle1"
                                                                        sx={{
                                                                            fontWeight: 700,
                                                                            color: darkMode ? '#F8FAFC' : '#0F172A',
                                                                            lineHeight: 1.3,
                                                                            mb: 0.5,
                                                                            overflow: 'hidden',
                                                                            textOverflow: 'ellipsis',
                                                                            display: '-webkit-box',
                                                                            WebkitLineClamp: 2,
                                                                            WebkitBoxOrient: 'vertical',
                                                                        }}
                                                                    >
                                                                        {mat.title}
                                                                    </Typography>
                                                                    {mat.description && (
                                                                        <Typography
                                                                            variant="body2"
                                                                            sx={{
                                                                                color: darkMode ? '#94A3B8' : '#64748B',
                                                                                fontSize: '0.8rem',
                                                                                mb: 1,
                                                                                overflow: 'hidden',
                                                                                textOverflow: 'ellipsis',
                                                                                display: '-webkit-box',
                                                                                WebkitLineClamp: 2,
                                                                                WebkitBoxOrient: 'vertical',
                                                                            }}
                                                                        >
                                                                            {mat.description}
                                                                        </Typography>
                                                                    )}
                                                                    {mat.file_name && (
                                                                        <Typography
                                                                            variant="caption"
                                                                            sx={{
                                                                                color: darkMode ? '#64748B' : '#94A3B8',
                                                                                display: 'block',
                                                                                mb: 1.5,
                                                                                overflow: 'hidden',
                                                                                textOverflow: 'ellipsis',
                                                                                whiteSpace: 'nowrap',
                                                                            }}
                                                                        >
                                                                            {mat.file_name}
                                                                        </Typography>
                                                                    )}
                                                                </Box>

                                                                {mat.file_path && (
                                                                    <Box
                                                                        sx={{
                                                                            display: 'grid',
                                                                            gridTemplateColumns: 'repeat(auto-fit, minmax(92px, 1fr))',
                                                                            gap: 1,
                                                                            pt: 1.25,
                                                                            borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.14)' : '#F1F5F9'}`,
                                                                        }}
                                                                    >
                                                                        {mat.material_type === 'video' ? (
                                                                            mat.can_view ? (
                                                                                <Button
                                                                                    size="small"
                                                                                    variant="contained"
                                                                                    startIcon={<PreviewIcon sx={{ fontSize: 15 }} />}
                                                                                    onClick={() => handlePreview(mat)}
                                                                                    sx={{
                                                                                        minWidth: 0,
                                                                                        px: 1,
                                                                                        py: 0.6,
                                                                                        fontSize: '0.75rem',
                                                                                        fontWeight: 600,
                                                                                        borderRadius: '8px',
                                                                                        textTransform: 'none',
                                                                                        whiteSpace: 'nowrap',
                                                                                        '& .MuiButton-startIcon': { mr: 0.5, ml: 0 },
                                                                                        background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                                                                    }}
                                                                                >
                                                                                    Watch Video
                                                                                </Button>
                                                                            ) : mat.is_pending_approval ? (
                                                                                <Chip
                                                                                    size="small"
                                                                                    label="Pending Sub-Admin Approval"
                                                                                    color="warning"
                                                                                    variant="filled"
                                                                                    sx={{ fontWeight: 700, fontSize: '0.7rem', height: 26 }}
                                                                                />
                                                                            ) : mat.is_purchased && mat.effective_access_mode === 'none' ? (
                                                                                <Chip
                                                                                    size="small"
                                                                                    icon={<LockIcon sx={{ fontSize: '14px !important' }} />}
                                                                                    label="View & Download Disabled"
                                                                                    color="error"
                                                                                    variant="outlined"
                                                                                    sx={{ fontWeight: 700, fontSize: '0.68rem', height: 26 }}
                                                                                />
                                                                            ) : (
                                                                                <Button
                                                                                    size="small"
                                                                                    variant="contained"
                                                                                    startIcon={<LockIcon sx={{ fontSize: 15 }} />}
                                                                                    onClick={() =>
                                                                                        group.isExplicit && group.id
                                                                                            ? setBuySectionItem({ ...group, class_id: group.class_id || classId })
                                                                                            : setBuyMaterialItem(mat)
                                                                                    }
                                                                                    sx={{
                                                                                        minWidth: 0,
                                                                                        px: 1.1,
                                                                                        py: 0.6,
                                                                                        fontSize: '0.75rem',
                                                                                        fontWeight: 700,
                                                                                        borderRadius: '8px',
                                                                                        textTransform: 'none',
                                                                                        whiteSpace: 'nowrap',
                                                                                        '& .MuiButton-startIcon': { mr: 0.5, ml: 0 },
                                                                                        background: 'linear-gradient(135deg, #0EA5E9 0%, var(--org-primary, #4F46E5) 100%)',
                                                                                    }}
                                                                                >
                                                                                    {group.isExplicit && group.id
                                                                                        ? 'Buy Full Section to Watch'
                                                                                        : 'Buy Video to Watch'}
                                                                                </Button>
                                                                            )
                                                                        ) : mat.is_purchased ? (
                                                                            mat.effective_access_mode === 'none' || (!mat.can_view && !mat.can_download) ? (
                                                                                <Chip
                                                                                    size="small"
                                                                                    icon={<LockIcon sx={{ fontSize: '14px !important' }} />}
                                                                                    label="View & Download Disabled"
                                                                                    color="error"
                                                                                    variant="outlined"
                                                                                    sx={{ fontWeight: 700, fontSize: '0.68rem', height: 26 }}
                                                                                />
                                                                            ) : (
                                                                            <>
                                                                                <Button
                                                                                    size="small"
                                                                                    variant="outlined"
                                                                                    startIcon={<PreviewIcon sx={{ fontSize: 15 }} />}
                                                                                    onClick={() => handlePreview(mat)}
                                                                                    sx={{
                                                                                        minWidth: 0,
                                                                                        px: 1,
                                                                                        py: 0.6,
                                                                                        fontSize: '0.75rem',
                                                                                        fontWeight: 600,
                                                                                        borderRadius: '8px',
                                                                                        textTransform: 'none',
                                                                                        whiteSpace: 'nowrap',
                                                                                        '& .MuiButton-startIcon': { mr: 0.5, ml: 0 },
                                                                                    }}
                                                                                >
                                                                                    View
                                                                                </Button>
                                                                                {mat.can_download ? (
                                                                                    <>
                                                                                        <Chip
                                                                                            size="small"
                                                                                            icon={<CheckCircleIcon sx={{ fontSize: '14px !important' }} />}
                                                                                            label={mat.purchase?.purchase_type === 'printed_tute' ? 'Approved (Tute)' : 'Approved'}
                                                                                            color="success"
                                                                                            variant="outlined"
                                                                                            sx={{ fontWeight: 700, fontSize: '0.7rem', height: 26 }}
                                                                                        />
                                                                                        <Button
                                                                                            size="small"
                                                                                            variant="contained"
                                                                                            startIcon={<DownloadIcon sx={{ fontSize: 15 }} />}
                                                                                            onClick={() => handleDownload(mat)}
                                                                                            sx={{
                                                                                                minWidth: 0,
                                                                                                px: 1,
                                                                                                py: 0.6,
                                                                                                fontSize: '0.75rem',
                                                                                                fontWeight: 600,
                                                                                                borderRadius: '8px',
                                                                                                textTransform: 'none',
                                                                                                whiteSpace: 'nowrap',
                                                                                                '& .MuiButton-startIcon': { mr: 0.5, ml: 0 },
                                                                                                background: 'linear-gradient(135deg, #15803D 0%, #22C55E 100%)',
                                                                                            }}
                                                                                        >
                                                                                            Download
                                                                                        </Button>
                                                                                    </>
                                                                                ) : (
                                                                                    <Chip
                                                                                        size="small"
                                                                                        icon={<CheckCircleIcon sx={{ fontSize: '14px !important' }} />}
                                                                                        label="Approved · View Only"
                                                                                        color="success"
                                                                                        variant="outlined"
                                                                                        sx={{ fontWeight: 700, fontSize: '0.68rem', height: 26 }}
                                                                                    />
                                                                                )}
                                                                            </>
                                                                            )
                                                                        ) : mat.is_pending_approval ? (
                                                                            <Chip
                                                                                size="small"
                                                                                label="Pending Sub-Admin Approval"
                                                                                color="warning"
                                                                                variant="filled"
                                                                                sx={{ fontWeight: 700, fontSize: '0.7rem', height: 26 }}
                                                                            />
                                                                        ) : (
                                                                            <>
                                                                                {mat.is_rejected && (
                                                                                    <Chip
                                                                                        size="small"
                                                                                        label="Rejected — Re-submit"
                                                                                        color="error"
                                                                                        variant="outlined"
                                                                                        sx={{ fontWeight: 700, fontSize: '0.68rem', height: 24 }}
                                                                                    />
                                                                                )}
                                                                                <Chip
                                                                                    size="small"
                                                                                    label={
                                                                                        mat.effective_access_mode === 'none'
                                                                                            ? 'View & Download Disabled'
                                                                                            : (mat.effective_access_mode || (studentType === 'online' ? 'download' : 'view')) === 'download'
                                                                                                ? 'View & Download'
                                                                                                : 'View Only'
                                                                                    }
                                                                                    color={mat.effective_access_mode === 'none' ? 'error' : 'default'}
                                                                                    variant="outlined"
                                                                                    sx={{
                                                                                        fontWeight: 700,
                                                                                        fontSize: '0.68rem',
                                                                                        height: 26,
                                                                                        ...(mat.effective_access_mode === 'none'
                                                                                            ? {}
                                                                                            : {
                                                                                                color: darkMode ? '#94A3B8' : '#64748B',
                                                                                                borderColor: darkMode ? 'rgba(148,163,184,0.3)' : '#CBD5E1',
                                                                                            }),
                                                                                    }}
                                                                                />
                                                                                <Button
                                                                                    size="small"
                                                                                    variant="contained"
                                                                                    startIcon={<BuyIcon sx={{ fontSize: 15 }} />}
                                                                                    onClick={() => setBuyMaterialItem(mat)}
                                                                                    sx={{
                                                                                        minWidth: 0,
                                                                                        px: 1.1,
                                                                                        py: 0.6,
                                                                                        fontSize: '0.75rem',
                                                                                        fontWeight: 700,
                                                                                        borderRadius: '8px',
                                                                                        textTransform: 'none',
                                                                                        whiteSpace: 'nowrap',
                                                                                        '& .MuiButton-startIcon': { mr: 0.5, ml: 0 },
                                                                                        background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                                                                    }}
                                                                                >
                                                                                    {mat.is_rejected
                                                                                        ? 'Re-submit Request'
                                                                                        : Number(mat.price || 0) > 0
                                                                                            ? `Buy (LKR ${Number(mat.price).toLocaleString()})`
                                                                                            : 'Buy Material'}
                                                                                </Button>
                                                                            </>
                                                                        )}
                                                                    </Box>
                                                                )}
                                                            </Box>
                                                        </Card>
                                                    );
                                                })}
                                            </Box>
                                        )}
                                    </AccordionDetails>
                                </Accordion>
                            ))}
                        </Stack>
                    )}
                </Box>
            )}

            {/* TAB 1: MCQ PAPERS */}
            {activeTab === 1 && (
                <Paper elevation={0} sx={{ ...cardSurfaceSx, p: 3 }}>
                    {questionPapers.length === 0 ? (
                        <Box sx={{ textAlign: 'center', py: 5 }}>
                            <QuizIcon sx={{ fontSize: 48, color: darkMode ? '#475569' : '#CBD5E1', mb: 1 }} />
                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                No MCQ papers available for this class yet
                            </Typography>
                        </Box>
                    ) : (
                        <Stack spacing={2}>
                            {questionPapers.map((paper) => (
                                <Box
                                    key={paper.id}
                                    sx={{
                                        p: 2,
                                        borderRadius: '12px',
                                        backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                        border: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}`,
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        flexWrap: 'wrap',
                                        gap: 2,
                                    }}
                                >
                                    <Box>
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{paper.title}</Typography>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            {paper.question_count || 0} questions • Uploaded {paper.created_at ? new Date(paper.created_at).toLocaleDateString() : ''}
                                        </Typography>
                                    </Box>
                                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                        {paper.file_path && (
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                color="error"
                                                startIcon={<PaperIcon fontSize="small" />}
                                                onClick={() => navigate(`/student/mcq-speed-test?paperId=${paper.id}&mode=pdf&classId=${encodeURIComponent(classId)}`)}
                                                sx={{
                                                    borderRadius: '10px',
                                                    textTransform: 'none',
                                                    fontWeight: 700,
                                                }}
                                            >
                                                View PDF & Answer
                                            </Button>
                                        )}
                                        <Button
                                            size="small"
                                            variant="contained"
                                            startIcon={<SpeedIcon fontSize="small" />}
                                            onClick={() => navigate(`/student/mcq-speed-test?paperId=${paper.id}&mode=interactive&classId=${encodeURIComponent(classId)}`)}
                                            sx={{
                                                borderRadius: '10px',
                                                textTransform: 'none',
                                                fontWeight: 700,
                                                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                            }}
                                        >
                                            Digital Q&A Test
                                        </Button>
                                    </Stack>
                                </Box>
                            ))}
                        </Stack>
                    )}
                </Paper>
            )}

            {/* File Preview Dialog */}
            <Dialog
                open={Boolean(previewItem)}
                onClose={() => setPreviewItem(null)}
                maxWidth="md"
                fullWidth
                PaperProps={{ sx: { borderRadius: '16px' } }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
                    {previewItem?.title || 'Preview'}
                    <IconButton size="small" onClick={() => setPreviewItem(null)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ minHeight: 420, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                    {previewLoading ? (
                        <CircularProgress />
                    ) : previewMime.includes('pdf') ? (
                        <Box
                            onContextMenu={(e) => {
                                if (!classInfo?.allow_student_screenshots) e.preventDefault();
                            }}
                            sx={{ position: 'relative', width: '100%', borderRadius: '10px', overflow: 'hidden', userSelect: classInfo?.allow_student_screenshots ? 'auto' : 'none' }}
                        >
                            <iframe
                                src={studentType === 'online' && previewItem?.can_download && classInfo?.allow_student_screenshots ? previewUrl : `${previewUrl}#toolbar=0&navpanes=0`}
                                title={previewItem?.title}
                                width="100%"
                                height="520px"
                                style={{ border: 0, borderRadius: 8, display: 'block' }}
                            />
                            <ProtectedVideoWatermark active={!classInfo?.allow_student_screenshots && !classInfo?.allow_student_recording} showBadge teacherName={classInfo?.teacher_name || ''} />
                        </Box>
                    ) : previewMime.startsWith('image/') ? (
                        <Box
                            onContextMenu={(e) => {
                                if (!classInfo?.allow_student_screenshots) e.preventDefault();
                            }}
                            sx={{ position: 'relative', display: 'inline-block', maxWidth: '100%', borderRadius: '10px', overflow: 'hidden', userSelect: classInfo?.allow_student_screenshots ? 'auto' : 'none' }}
                        >
                            <img
                                src={previewUrl}
                                alt={previewItem?.title}
                                draggable={Boolean(classInfo?.allow_student_screenshots)}
                                onContextMenu={(e) => {
                                    if (!classInfo?.allow_student_screenshots) e.preventDefault();
                                }}
                                style={{ maxWidth: '100%', maxHeight: 520, borderRadius: 8, display: 'block' }}
                            />
                            <ProtectedVideoWatermark active={!classInfo?.allow_student_screenshots && !classInfo?.allow_student_recording} showBadge teacherName={classInfo?.teacher_name || ''} />
                        </Box>
                    ) : previewMime.startsWith('video/') ? (
                        <Box
                            onContextMenu={(e) => {
                                if (!classInfo?.allow_student_recording && !classInfo?.allow_student_screenshots) e.preventDefault();
                            }}
                            sx={{
                                position: 'relative',
                                width: '100%',
                                borderRadius: '12px',
                                overflow: 'hidden',
                                backgroundColor: '#000000',
                                userSelect: classInfo?.allow_student_screenshots ? 'auto' : 'none',
                            }}
                        >
                            <video
                                src={previewUrl}
                                controls
                                controlsList={classInfo?.allow_student_recording ? undefined : 'nodownload'}
                                disablePictureInPicture={!classInfo?.allow_student_recording}
                                disableRemotePlayback={!classInfo?.allow_student_recording}
                                onContextMenu={(e) => {
                                    if (!classInfo?.allow_student_recording && !classInfo?.allow_student_screenshots) e.preventDefault();
                                }}
                                style={{ width: '100%', maxHeight: 520, display: 'block' }}
                            />
                            <ProtectedVideoWatermark
                                active={!classInfo?.allow_student_recording}
                                allowScreenshots={Boolean(classInfo?.allow_student_screenshots)}
                                showBadge
                                teacherName={classInfo?.teacher_name || ''}
                            />
                        </Box>
                    ) : (
                        <Box sx={{ textAlign: 'center', py: 4 }}>
                            <Typography variant="body1" sx={{ mb: 2 }}>
                                Inline preview is not supported for this file format.
                            </Typography>
                            {previewItem && previewItem.can_download ? (
                                <Button variant="contained" startIcon={<DownloadIcon />} onClick={() => handleDownload(previewItem)}>
                                    Download File
                                </Button>
                            ) : previewItem && !previewItem.is_purchased && !previewItem.is_pending_approval ? (
                                <Button variant="contained" startIcon={<BuyIcon />} onClick={() => setBuyMaterialItem(previewItem)}>
                                    {Number(previewItem.price || 0) > 0
                                        ? `Buy Material (LKR ${Number(previewItem.price).toLocaleString()})`
                                        : 'Buy Material'}
                                </Button>
                            ) : (
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                    {previewItem?.effective_access_mode === 'none'
                                        ? 'Viewing and downloading are currently disabled for this material.'
                                        : 'Downloading is disabled for this material (View Only).'}
                                </Typography>
                            )}
                        </Box>
                    )}
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    {previewItem && previewItem.material_type !== 'video' && previewItem.can_download && (
                        <Button startIcon={<DownloadIcon />} onClick={() => handleDownload(previewItem)} sx={{ textTransform: 'none', fontWeight: 600 }}>
                            Download
                        </Button>
                    )}
                    <Button variant="contained" onClick={() => setPreviewItem(null)} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}>
                        Close
                    </Button>
                </DialogActions>
            </Dialog>

            <BuyMaterialDialog
                open={Boolean(buyMaterialItem || buySectionItem)}
                onClose={() => {
                    setBuyMaterialItem(null);
                    setBuySectionItem(null);
                }}
                material={buyMaterialItem}
                section={buySectionItem}
                onPurchased={(resData) => {
                    setSnackbar({
                        open: true,
                        message: resData?.message || 'Purchase request submitted successfully!',
                        severity: 'success',
                    });
                    fetchClassLms();
                }}
            />
        </Box>
    );
};

export default StudentClassLMS;
