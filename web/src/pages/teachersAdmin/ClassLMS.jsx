import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
    Box,
    Typography,
    Paper,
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
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Switch,
    FormControlLabel,
    CircularProgress,
    LinearProgress,
    Alert,
    Snackbar,
    Tooltip,
    Divider,
    Stack,
    Accordion,
    AccordionSummary,
    AccordionDetails,
    Card,
} from '@mui/material';
import {
    ArrowBack as ArrowBackIcon,
    School as SchoolIcon,
    MenuBook as MaterialsIcon,
    Quiz as QuizIcon,
    People as PeopleIcon,
    FactCheck as AttendanceIcon,
    Dashboard as OverviewIcon,
    CloudUpload as UploadIcon,
    Download as DownloadIcon,
    Visibility as ViewIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Search as SearchIcon,
    Refresh as RefreshIcon,
    Schedule as ScheduleIcon,
    Group as GroupIcon,
    AttachMoney as MoneyIcon,
    MeetingRoom as RoomIcon,
    VideoLibrary as VideoIcon,
    Description as NotesIcon,
    Assignment as AssignmentIcon,
    PictureAsPdf as PaperIcon,
    CheckCircle as PresentIcon,
    AccessTime as LateIcon,
    Cancel as AbsentIcon,
    Close as CloseIcon,
    ExpandMore as ExpandMoreIcon,
    CreateNewFolder as NewSectionIcon,
    CalendarToday as CalendarIcon,
    Topic as TopicIcon,
    Image as ImageIcon,
    Videocam as LiveVideoIcon,
    StopCircle as EndSessionIcon,
    OpenInNew as OpenLinkIcon,
    ContentCopy as CopyIcon,
    Sensors as LivePulseIcon,
    Shield as ShieldIcon,
    ScreenshotMonitor as ScreenshotIcon,
    FiberManualRecord as RecordIcon,
    LocalShipping as ShippingIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import { buildLmsSectionGroups, formatLmsDate } from '../../utils/lmsSectionUtils';
import LiveStreamHostStudio from '../../components/LiveStreamHostStudio';
import McqPaperPreviewEditor from '../../components/McqPaperPreviewEditor';
import AnswerKeySheetEditor from '../../components/AnswerKeySheetEditor';
import MaterialOrdersManagerDialog from '../../components/MaterialOrdersManagerDialog';
import { getTeacherAdminSettings } from '../../utils/teacherAdminPreferences';

const API_BASE_URL = 'http://localhost:5000';

const TAB_KEYS = ['overview', 'materials', 'online', 'papers', 'students', 'attendance'];

const PROVIDER_LABELS = {
    builtin: 'Built-in Live Stream (Default)',
    zoom: 'Zoom (Third-Party)',
    google_meet: 'Google Meet (Third-Party)',
    jitsi: 'Jitsi Meet (Third-Party)',
    custom: 'External Link (Third-Party)',
};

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
    if (!bytes) return '-';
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
                label: type || 'Other',
                icon: <MaterialsIcon fontSize="small" />,
                heroIcon: <MaterialsIcon sx={{ fontSize: 38, color: '#FFFFFF' }} />,
                color: '#475569',
                bg: 'rgba(71, 85, 105, 0.12)',
                gradient: 'linear-gradient(135deg, #475569 0%, #94A3B8 100%)',
            };
    }
};

const ClassLMS = () => {
    const { classId } = useParams();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const { darkMode } = useThemeContext();
    const backClassesPath = (() => {
        try {
            const u = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
            return u?.role === 'teacher' ? '/teacher/classes' : '/teachers-admin/classes';
        } catch {
            return '/teachers-admin/classes';
        }
    })();

    const initialTabIndex = Math.max(0, TAB_KEYS.indexOf(searchParams.get('tab') || 'overview'));
    const [activeTab, setActiveTab] = useState(initialTabIndex);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [classInfo, setClassInfo] = useState(null);
    const [sections, setSections] = useState([]);
    const [students, setStudents] = useState([]);
    const [materials, setMaterials] = useState([]);
    const [questionPapers, setQuestionPapers] = useState([]);
    const [activeSession, setActiveSession] = useState(null);
    const [recentSessions, setRecentSessions] = useState([]);
    const [stats, setStats] = useState({
        totalStudents: 0,
        totalSections: 0,
        totalMaterials: 0,
        totalQuestionPapers: 0,
        attendanceRate: 0,
    });

    // Online Class Session dialog state
    const [sessionDialogOpen, setSessionDialogOpen] = useState(false);
    const [startingSession, setStartingSession] = useState(false);
    const [endingSession, setEndingSession] = useState(false);
    const [recordingPreview, setRecordingPreview] = useState(null);
    const [sessionForm, setSessionForm] = useState({
        title: '',
        provider: 'jitsi',
        meeting_url: '',
        meeting_code: '',
        passcode: '',
        notes: '',
        notify_students: true,
    });

    // Materials & Sections filters & dialogs
    const [materialSearch, setMaterialSearch] = useState('');
    const [materialTypeFilter, setMaterialTypeFilter] = useState('all');
    const [sectionSortOrder, setSectionSortOrder] = useState('newest');
    const [sectionDialogOpen, setSectionDialogOpen] = useState(false);
    const [editingSection, setEditingSection] = useState(null);
    const [savingSection, setSavingSection] = useState(false);
    const [sectionForm, setSectionForm] = useState({
        topic: '',
        section_date: new Date().toISOString().split('T')[0],
        description: '',
        price: '0',
        online_access_mode: 'class_default',
        physical_access_mode: 'class_default',
    });

    const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
    const [uploadingMaterial, setUploadingMaterial] = useState(false);
    const [uploadForm, setUploadForm] = useState({
        title: '',
        description: '',
        material_type: 'notes',
        section_id: '',
        topic: '',
        material_date: new Date().toISOString().split('T')[0],
        price: '0',
        online_access_mode: 'class_default',
        physical_access_mode: 'class_default',
        is_public: true,
        file: null,
        cover_image_file: null,
        cover_image_preview: '',
    });
    const [editMaterial, setEditMaterial] = useState(null);
    const [savingEdit, setSavingEdit] = useState(false);

    // MCQ Paper upload & preview studio
    const [paperDialogOpen, setPaperDialogOpen] = useState(false);
    const [materialOrdersOpen, setMaterialOrdersOpen] = useState(false);
    const [uploadingPaper, setUploadingPaper] = useState(false);
    const [previewPaper, setPreviewPaper] = useState(null);
    const [paperForm, setPaperForm] = useState(() => {
        const taDefaults = getTeacherAdminSettings();
        return {
            title: '',
            description: '',
            language: taDefaults.defaultPaperLanguage || 'sinhala',
            answer_key: '',
            question_count: taDefaults.defaultMcqCount || 50,
            file: null,
        };
    });

    // Students filter
    const [studentSearch, setStudentSearch] = useState('');

    // View-only Material Preview Modal state (replaces Download buttons)
    const [materialPreview, setMaterialPreview] = useState(null);
    const [materialPreviewUrl, setMaterialPreviewUrl] = useState('');
    const [materialPreviewMime, setMaterialPreviewMime] = useState('');
    const [materialPreviewLoading, setMaterialPreviewLoading] = useState(false);

    const closeMaterialPreview = () => {
        if (materialPreviewUrl) {
            URL.revokeObjectURL(materialPreviewUrl);
        }
        setMaterialPreview(null);
        setMaterialPreviewUrl('');
        setMaterialPreviewMime('');
        setMaterialPreviewLoading(false);
    };

    const handleViewMaterial = async (mat) => {
        if (!mat) return;
        if (mat.material_type === 'video' && String(mat.file_path || '').startsWith('/uploads/')) {
            setRecordingPreview({
                title: mat.title,
                recording_url: mat.file_path,
            });
            return;
        }
        try {
            if (materialPreviewUrl) URL.revokeObjectURL(materialPreviewUrl);
            setMaterialPreview(mat);
            setMaterialPreviewUrl('');
            setMaterialPreviewMime(mat.file_type || '');
            setMaterialPreviewLoading(true);
            const res = await fetch(`${API_BASE_URL}/api/materials/preview/${mat.id}`, {
                headers: getAuthHeaders(),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.message || 'Unable to preview this material');
            }
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            setMaterialPreviewUrl(url);
            setMaterialPreviewMime(blob.type || mat.file_type || '');
        } catch (err) {
            showToast(err.message || 'Could not load material preview', 'error');
            setMaterialPreview(null);
        } finally {
            setMaterialPreviewLoading(false);
        }
    };

    // Attendance state
    const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split('T')[0]);
    const [attendanceRecords, setAttendanceRecords] = useState([]);
    const [attendanceLoading, setAttendanceLoading] = useState(false);
    const [markingStudentId, setMarkingStudentId] = useState(null);

    // Reusable in-app confirmation modal state (replaces native browser confirm popups)
    const [confirmModal, setConfirmModal] = useState({
        open: false,
        title: '',
        description: '',
        confirmLabel: 'Confirm',
        confirmColor: 'error',
        kind: 'danger', // 'end_session' | 'danger'
        loading: false,
        onConfirm: null,
    });

    const openConfirmModal = ({ title, description, confirmLabel = 'Confirm', confirmColor = 'error', kind = 'danger', onConfirm }) => {
        setConfirmModal({
            open: true,
            title,
            description,
            confirmLabel,
            confirmColor,
            kind,
            loading: false,
            onConfirm,
        });
    };

    const closeConfirmModal = () => {
        setConfirmModal((prev) => (prev.loading ? prev : { ...prev, open: false }));
    };

    const runConfirmedAction = async () => {
        if (!confirmModal.onConfirm) return;
        try {
            setConfirmModal((prev) => ({ ...prev, loading: true }));
            await confirmModal.onConfirm();
            setConfirmModal((prev) => ({ ...prev, open: false, loading: false }));
        } catch {
            setConfirmModal((prev) => ({ ...prev, loading: false }));
        }
    };

    const [savingProtection, setSavingProtection] = useState(false);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    const showToast = (message, severity = 'success') => {
        setSnackbar({ open: true, message, severity });
    };

    const getAuthHeaders = () => {
        const token = sessionStorage.getItem('token') || localStorage.getItem('token');
        return { Authorization: `Bearer ${token}` };
    };

    const handleToggleProtectionSetting = async (field, nextValue) => {
        if (!classInfo) return;
        const previousVal = classInfo[field];
        setClassInfo((prev) => (prev ? { ...prev, [field]: nextValue } : prev));
        try {
            setSavingProtection(true);
            const res = await fetch(
                `${API_BASE_URL}/api/classes/${encodeURIComponent(classId)}/lms/protection-settings`,
                {
                    method: 'PUT',
                    headers: {
                        ...getAuthHeaders(),
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ [field]: nextValue }),
                }
            );
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Could not update protection setting');

            if (data.class) {
                setClassInfo((prev) =>
                    prev
                        ? {
                              ...prev,
                              allow_student_screenshots: Boolean(data.class.allow_student_screenshots),
                              allow_student_recording: Boolean(data.class.allow_student_recording),
                              allow_physical_live_classes: Boolean(data.class.allow_physical_live_classes),
                              online_material_access: data.class.online_material_access || prev.online_material_access || 'download',
                              physical_material_access: data.class.physical_material_access || prev.physical_material_access || 'view',
                          }
                        : prev
                );
            }

            if (field === 'online_material_access' || field === 'physical_material_access') {
                const groupLabel = field === 'online_material_access' ? 'Online students' : 'Physical students';
                const modeLabel =
                    nextValue === 'download'
                        ? 'View & Download'
                        : nextValue === 'view'
                            ? 'View Only'
                            : 'Disabled (No View / Download)';
                showToast(`${groupLabel} post-purchase material access set to "${modeLabel}".`, 'success');
            } else {
                const label =
                    field === 'allow_student_screenshots'
                        ? 'Student screenshots'
                        : field === 'allow_student_recording'
                            ? 'Student screen recording'
                            : 'Physical students live class access';
                showToast(`${label} ${nextValue ? 'enabled' : 'disabled'} for this class.`, 'success');
            }
        } catch (err) {
            setClassInfo((prev) => (prev ? { ...prev, [field]: previousVal } : prev));
            showToast(err.message || 'Failed to update class protection setting', 'error');
        } finally {
            setSavingProtection(false);
        }
    };

    const handleAuthFailure = (status, message) => {
        if (status === 401 || (status === 403 && /expired|invalid/i.test(message || ''))) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            navigate('/admin/login', { replace: true });
            return true;
        }
        return false;
    };

    const fetchLmsOverview = useCallback(async () => {
        try {
            setLoading(true);
            setError('');
            const res = await fetch(`${API_BASE_URL}/api/classes/${encodeURIComponent(classId)}/lms`, {
                headers: getAuthHeaders(),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                if (handleAuthFailure(res.status, data.message)) return;
                throw new Error(data.message || 'Failed to load class LMS');
            }
            setClassInfo(data.class || null);
            setSections(Array.isArray(data.sections) ? data.sections : []);
            setStudents(Array.isArray(data.students) ? data.students : []);
            setMaterials(Array.isArray(data.materials) ? data.materials : []);
            setQuestionPapers(Array.isArray(data.questionPapers) ? data.questionPapers : []);
            setActiveSession(data.activeSession || null);
            setRecentSessions(Array.isArray(data.recentSessions) ? data.recentSessions : []);
            setStats(
                data.stats || {
                    totalStudents: 0,
                    totalSections: 0,
                    totalMaterials: 0,
                    totalQuestionPapers: 0,
                    attendanceRate: 0,
                }
            );
        } catch (err) {
            console.error('Error loading class LMS:', err);
            setError(err.message || 'Failed to load class LMS');
        } finally {
            setLoading(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [classId]);

    const fetchAttendanceForDate = useCallback(async () => {
        if (!classId || !attendanceDate) return;
        try {
            setAttendanceLoading(true);
            const res = await fetch(
                `${API_BASE_URL}/api/attendance/class/${encodeURIComponent(classId)}/${encodeURIComponent(attendanceDate)}`,
                { headers: getAuthHeaders() }
            );
            const data = await res.json().catch(() => []);
            if (res.ok) {
                setAttendanceRecords(Array.isArray(data) ? data : []);
            } else {
                setAttendanceRecords([]);
            }
        } catch (err) {
            console.error('Error fetching attendance:', err);
            setAttendanceRecords([]);
        } finally {
            setAttendanceLoading(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [classId, attendanceDate]);

    useEffect(() => {
        fetchLmsOverview();
    }, [fetchLmsOverview]);

    useEffect(() => {
        fetchAttendanceForDate();
    }, [fetchAttendanceForDate]);

    const handleTabChange = (_, newIdx) => {
        setActiveTab(newIdx);
        setSearchParams({ tab: TAB_KEYS[newIdx] }, { replace: true });
    };

    // Online Class Session handlers (Default = Built-in Live Studio; Secondary = Third-Party Link)
    const openLiveStudioTab = () => {
        setActiveTab(2);
        setSearchParams({ tab: 'online' }, { replace: true });
    };

    const openThirdPartySessionDialog = () => {
        setSessionForm({
            title: `${classInfo?.class_name || classInfo?.subject || 'Class'} — Online Session (${formatLmsDate(new Date().toISOString().split('T')[0])})`,
            provider: 'zoom',
            meeting_url: '',
            meeting_code: '',
            passcode: '',
            notes: '',
            notify_students: true,
        });
        setSessionDialogOpen(true);
    };

    const handleStartBuiltinSession = async (payload) => {
        try {
            setStartingSession(true);
            const res = await fetch(`${API_BASE_URL}/api/classes/${encodeURIComponent(classId)}/lms/sessions/start`, {
                method: 'POST',
                headers: {
                    ...getAuthHeaders(),
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    ...payload,
                    provider: 'builtin',
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Failed to start built-in live stream');

            setActiveSession(data.session || null);
            setRecentSessions((prev) => [data.session, ...prev.filter((s) => s.id !== data.session?.id)]);
            showToast(
                `Built-in Live Stream is LIVE!${data.notifiedStudents ? ` Notified ${data.notifiedStudents} enrolled student(s).` : ''}`
            );
        } catch (err) {
            showToast(err.message || 'Could not start live stream', 'error');
        } finally {
            setStartingSession(false);
        }
    };

    const handleStartOnlineSession = async () => {
        if (sessionForm.provider !== 'jitsi' && !sessionForm.meeting_url.trim()) {
            showToast('Please enter the meeting URL for the selected third-party platform', 'warning');
            return;
        }
        try {
            setStartingSession(true);
            const res = await fetch(`${API_BASE_URL}/api/classes/${encodeURIComponent(classId)}/lms/sessions/start`, {
                method: 'POST',
                headers: {
                    ...getAuthHeaders(),
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(sessionForm),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Failed to start online class session');

            setSessionDialogOpen(false);
            setActiveSession(data.session || null);
            showToast(
                `Third-party online session is LIVE!${data.notifiedStudents ? ` Notified ${data.notifiedStudents} student(s).` : ''}`
            );
            fetchLmsOverview();
            if (data.session?.meeting_url && data.session.provider !== 'builtin') {
                window.open(data.session.meeting_url, '_blank', 'noopener,noreferrer');
            }
        } catch (err) {
            showToast(err.message || 'Could not start online session', 'error');
        } finally {
            setStartingSession(false);
        }
    };

    const handleEndOnlineSession = (session) => {
        if (!session) return;
        openConfirmModal({
            title: 'End Live Class Session?',
            description: `Are you sure you want to stop "${session.title || 'this live session'}"? All watching students will be notified immediately that the class has ended.`,
            confirmLabel: 'End Live Stream',
            confirmColor: 'error',
            kind: 'end_session',
            onConfirm: async () => {
                try {
                    setEndingSession(true);
                    const res = await fetch(
                        `${API_BASE_URL}/api/classes/${encodeURIComponent(classId)}/lms/sessions/${session.id}/end`,
                        {
                            method: 'POST',
                            headers: getAuthHeaders(),
                        }
                    );
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) throw new Error(data.message || 'Failed to end session');

                    setActiveSession(null);
                    showToast('Online class session ended');
                    fetchLmsOverview();
                } catch (err) {
                    showToast(err.message || 'Could not end session', 'error');
                    throw err;
                } finally {
                    setEndingSession(false);
                }
            },
        });
    };

    const handleDeleteOnlineSession = (session) => {
        if (!session) return;
        openConfirmModal({
            title: 'Delete Session Record?',
            description: `Remove "${session.title || 'this session'}" from the Online Class Session History?`,
            confirmLabel: 'Delete Record',
            confirmColor: 'error',
            onConfirm: async () => {
                try {
                    const res = await fetch(
                        `${API_BASE_URL}/api/classes/${encodeURIComponent(classId)}/lms/sessions/${session.id}`,
                        {
                            method: 'DELETE',
                            headers: getAuthHeaders(),
                        }
                    );
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) throw new Error(data.message || 'Failed to delete session record');

                    setRecentSessions((prev) => prev.filter((s) => s.id !== session.id));
                    if (activeSession?.id === session.id) setActiveSession(null);
                    showToast('Session record deleted');
                } catch (err) {
                    showToast(err.message || 'Could not delete session record', 'error');
                    throw err;
                }
            },
        });
    };

    const handleClearEndedSessions = () => {
        const endedCount = recentSessions.filter((s) => s.status !== 'live').length;
        if (endedCount === 0) return;
        openConfirmModal({
            title: 'Clear Ended Session History?',
            description: `Permanently delete all ${endedCount} ended session record(s) for this class?`,
            confirmLabel: 'Clear History',
            confirmColor: 'error',
            onConfirm: async () => {
                try {
                    const res = await fetch(
                        `${API_BASE_URL}/api/classes/${encodeURIComponent(classId)}/lms/sessions/ended`,
                        {
                            method: 'DELETE',
                            headers: getAuthHeaders(),
                        }
                    );
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) throw new Error(data.message || 'Failed to clear session history');

                    setRecentSessions((prev) => prev.filter((s) => s.status === 'live'));
                    showToast(data.message || 'Ended session history cleared');
                } catch (err) {
                    showToast(err.message || 'Could not clear session history', 'error');
                    throw err;
                }
            },
        });
    };

    const handleCopyMeetingLink = (url) => {
        if (!url) return;
        navigator.clipboard?.writeText(url);
        showToast('Meeting link copied to clipboard');
    };

    // Section CRUD handlers
    const openCreateSectionDialog = () => {
        setEditingSection(null);
        setSectionForm({
            topic: '',
            section_date: new Date().toISOString().split('T')[0],
            description: '',
            price: '0',
            online_access_mode: 'class_default',
            physical_access_mode: 'class_default',
        });
        setSectionDialogOpen(true);
    };

    const openEditSectionDialog = (sec) => {
        setEditingSection(sec);
        setSectionForm({
            topic: sec.topic || '',
            section_date: sec.section_date || '',
            description: sec.description || '',
            price: String(sec.price ?? 0),
            online_access_mode: sec.online_access_mode || 'class_default',
            physical_access_mode: sec.physical_access_mode || 'class_default',
        });
        setSectionDialogOpen(true);
    };

    const handleSaveSection = async () => {
        if (!sectionForm.topic.trim()) {
            showToast('Please enter a topic title for this section', 'warning');
            return;
        }
        try {
            setSavingSection(true);
            const url = editingSection
                ? `${API_BASE_URL}/api/classes/${encodeURIComponent(classId)}/lms/sections/${editingSection.id}`
                : `${API_BASE_URL}/api/classes/${encodeURIComponent(classId)}/lms/sections`;
            const res = await fetch(url, {
                method: editingSection ? 'PUT' : 'POST',
                headers: {
                    ...getAuthHeaders(),
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    topic: sectionForm.topic.trim(),
                    section_date: sectionForm.section_date || null,
                    description: sectionForm.description.trim(),
                    price: sectionForm.price !== '' && !Number.isNaN(Number(sectionForm.price)) ? Math.max(0, Number(sectionForm.price)) : 0,
                    online_access_mode: sectionForm.online_access_mode || 'class_default',
                    physical_access_mode: sectionForm.physical_access_mode || 'class_default',
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Failed to save section');

            setSectionDialogOpen(false);
            setEditingSection(null);
            showToast(editingSection ? 'Section updated' : 'Section created');
            fetchLmsOverview();
        } catch (err) {
            showToast(err.message || 'Could not save section', 'error');
        } finally {
            setSavingSection(false);
        }
    };

    const handleDeleteSection = (sec) => {
        openConfirmModal({
            title: 'Delete LMS Section?',
            description: `Delete section "${sec.topic}"? Any learning materials inside will stay safely available under General Materials.`,
            confirmLabel: 'Delete Section',
            confirmColor: 'error',
            onConfirm: async () => {
                try {
                    const res = await fetch(
                        `${API_BASE_URL}/api/classes/${encodeURIComponent(classId)}/lms/sections/${sec.id}`,
                        {
                            method: 'DELETE',
                            headers: getAuthHeaders(),
                        }
                    );
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) throw new Error(data.message || 'Failed to delete section');
                    showToast('Section deleted');
                    fetchLmsOverview();
                } catch (err) {
                    showToast(err.message || 'Could not delete section', 'error');
                    throw err;
                }
            },
        });
    };

    const openUploadForSection = (sectionGroup = null) => {
        setUploadForm({
            title: '',
            description: '',
            material_type: 'notes',
            section_id: sectionGroup?.isExplicit && sectionGroup?.id ? String(sectionGroup.id) : '',
            topic: sectionGroup && sectionGroup.key !== 'general' ? sectionGroup.topic || '' : '',
            material_date: sectionGroup?.section_date || new Date().toISOString().split('T')[0],
            price: '0',
            online_access_mode: 'class_default',
            physical_access_mode: 'class_default',
            is_public: true,
            file: null,
            cover_image_file: null,
            cover_image_preview: '',
        });
        setUploadDialogOpen(true);
    };

    // Material CRUD handlers
    const handleUploadMaterial = async () => {
        if (!uploadForm.title.trim()) {
            showToast('Please enter a material title', 'warning');
            return;
        }
        try {
            setUploadingMaterial(true);
            const formData = new FormData();
            formData.append('class_id', classId);
            formData.append('title', uploadForm.title.trim());
            formData.append('description', uploadForm.description.trim());
            formData.append('material_type', uploadForm.material_type);
            if (uploadForm.section_id) {
                formData.append('section_id', uploadForm.section_id);
            }
            if (uploadForm.topic.trim()) {
                formData.append('topic', uploadForm.topic.trim());
            }
            if (uploadForm.material_date) {
                formData.append('material_date', uploadForm.material_date);
            }
            if (uploadForm.price !== undefined && uploadForm.price !== '') {
                formData.append('price', String(uploadForm.price));
            }
            formData.append('online_access_mode', uploadForm.online_access_mode || 'class_default');
            formData.append('physical_access_mode', uploadForm.physical_access_mode || 'class_default');
            formData.append('is_public', String(uploadForm.is_public));
            if (uploadForm.file) {
                formData.append('file', uploadForm.file);
            }
            if (uploadForm.cover_image_file) {
                formData.append('cover_image', uploadForm.cover_image_file);
            }

            const res = await fetch(`${API_BASE_URL}/api/materials/upload`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: formData,
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Failed to upload material');

            setUploadDialogOpen(false);
            setUploadForm({
                title: '',
                description: '',
                material_type: 'notes',
                section_id: '',
                topic: '',
                material_date: new Date().toISOString().split('T')[0],
                price: '0',
                online_access_mode: 'class_default',
                physical_access_mode: 'class_default',
                is_public: true,
                file: null,
                cover_image_file: null,
                cover_image_preview: '',
            });
            showToast('Learning material uploaded successfully');
            fetchLmsOverview();
        } catch (err) {
            showToast(err.message || 'Upload failed', 'error');
        } finally {
            setUploadingMaterial(false);
        }
    };

    const handleSaveMaterialEdit = async () => {
        if (!editMaterial || !editMaterial.title?.trim()) return;
        try {
            setSavingEdit(true);
            const formData = new FormData();
            formData.append('title', editMaterial.title.trim());
            formData.append('description', editMaterial.description || '');
            formData.append('material_type', editMaterial.material_type);
            formData.append('section_id', editMaterial.section_id ? String(editMaterial.section_id) : '');
            formData.append('topic', editMaterial.topic ? String(editMaterial.topic).trim() : '');
            formData.append('material_date', editMaterial.material_date || '');
            formData.append('price', String(editMaterial.price ?? 0));
            formData.append('online_access_mode', editMaterial.online_access_mode || 'class_default');
            formData.append('physical_access_mode', editMaterial.physical_access_mode || 'class_default');
            formData.append('is_public', String(Boolean(editMaterial.is_public)));
            if (editMaterial.new_cover_file) {
                formData.append('cover_image', editMaterial.new_cover_file);
            } else if (editMaterial.remove_cover_image) {
                formData.append('remove_cover_image', 'true');
            }

            const res = await fetch(`${API_BASE_URL}/api/materials/${editMaterial.id}`, {
                method: 'PUT',
                headers: getAuthHeaders(),
                body: formData,
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Failed to update material');

            setEditMaterial(null);
            showToast('Material updated successfully');
            fetchLmsOverview();
        } catch (err) {
            showToast(err.message || 'Update failed', 'error');
        } finally {
            setSavingEdit(false);
        }
    };

    const handleDeleteMaterial = (material) => {
        openConfirmModal({
            title: 'Delete Learning Material?',
            description: `Permanently remove "${material.title}" from this class LMS? Students will no longer be able to download it.`,
            confirmLabel: 'Delete Material',
            confirmColor: 'error',
            onConfirm: async () => {
                try {
                    const res = await fetch(`${API_BASE_URL}/api/materials/${material.id}`, {
                        method: 'DELETE',
                        headers: getAuthHeaders(),
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) throw new Error(data.message || 'Failed to delete material');

                    showToast('Material deleted');
                    fetchLmsOverview();
                } catch (err) {
                    showToast(err.message || 'Delete failed', 'error');
                    throw err;
                }
            },
        });
    };

    const handleDownloadMaterial = async (material) => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/materials/download/${material.id}`, {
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
            link.download = material.file_name || `${material.title}`;
            link.click();
            URL.revokeObjectURL(url);
        } catch (err) {
            showToast(err.message || 'Could not download file', 'error');
        }
    };

    // Question paper upload & delete
    const handleUploadPaper = async () => {
        if (!paperForm.title.trim() || !paperForm.file) {
            showToast('Please provide a title and select a PDF/Image file', 'warning');
            return;
        }
        try {
            setUploadingPaper(true);
            const formData = new FormData();
            formData.append('class_id', classId);
            formData.append('subject', classInfo?.subject || '');
            formData.append('year', String(classInfo?.al_year || new Date().getFullYear()));
            formData.append('language', paperForm.language || 'sinhala');
            formData.append('answer_key', paperForm.answer_key || '');
            formData.append('question_count', String(paperForm.question_count || 50));
            formData.append('title', paperForm.title.trim());
            formData.append('description', paperForm.description.trim());
            formData.append('file', paperForm.file);

            const res = await fetch(`${API_BASE_URL}/api/question-papers/upload`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: formData,
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Failed to upload MCQ paper');

            setPaperDialogOpen(false);
            const taDefaults = getTeacherAdminSettings();
            setPaperForm({
                title: '',
                description: '',
                language: taDefaults.defaultPaperLanguage || 'sinhala',
                answer_key: '',
                question_count: taDefaults.defaultMcqCount || 50,
                file: null,
            });
            showToast(data.message || 'Question paper uploaded & questions extracted!');
            fetchLmsOverview();
            if (data.material) {
                setPreviewPaper(data.material);
            }
        } catch (err) {
            showToast(err.message || 'Upload failed', 'error');
        } finally {
            setUploadingPaper(false);
        }
    };

    const handleDeletePaper = (paper) => {
        openConfirmModal({
            title: 'Delete Question Paper?',
            description: `Permanently delete "${paper.title}" from this class? This action cannot be undone.`,
            confirmLabel: 'Delete Paper',
            confirmColor: 'error',
            onConfirm: async () => {
                try {
                    const res = await fetch(`${API_BASE_URL}/api/question-papers/teacher-admin/${paper.id}`, {
                        method: 'DELETE',
                        headers: getAuthHeaders(),
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) throw new Error(data.message || 'Failed to delete question paper');
                    showToast('Question paper deleted');
                    fetchLmsOverview();
                } catch (err) {
                    showToast(err.message || 'Delete failed', 'error');
                    throw err;
                }
            },
        });
    };

    // Attendance marking handler
    const attendanceByStudentId = useMemo(() => {
        const map = new Map();
        attendanceRecords.forEach((rec) => {
            map.set(rec.student_id, rec);
        });
        return map;
    }, [attendanceRecords]);

    const handleMarkStudentAttendance = async (studentId, status) => {
        try {
            setMarkingStudentId(studentId);
            const existing = attendanceByStudentId.get(studentId);
            let res;
            if (existing) {
                res = await fetch(`${API_BASE_URL}/api/attendance/${existing.id}`, {
                    method: 'PUT',
                    headers: {
                        ...getAuthHeaders(),
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ status }),
                });
            } else {
                res = await fetch(`${API_BASE_URL}/api/attendance/mark`, {
                    method: 'POST',
                    headers: {
                        ...getAuthHeaders(),
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        class_id: classId,
                        student_id: studentId,
                        status,
                        attendance_date: attendanceDate,
                    }),
                });
            }
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Failed to update attendance');

            showToast(`Marked ${status} for ${studentId}`);
            await fetchAttendanceForDate();
            fetchLmsOverview();
        } catch (err) {
            showToast(err.message || 'Could not save attendance', 'error');
        } finally {
            setMarkingStudentId(null);
        }
    };

    // Export students CSV
    const handleExportStudentsCsv = () => {
        if (filteredStudents.length === 0) return;
        const escapeCell = (val) => {
            const str = String(val ?? '');
            return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
        };
        const headers = ['Student ID', 'Full Name', 'Email', 'Phone', 'Shy Attempt', 'Status'];
        const rows = filteredStudents.map((s) => [s.id, s.name, s.email, s.phone || '-', s.shy_attempt || '-', s.status || 'active']);
        const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${classId}-students.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const filteredMaterials = useMemo(() => {
        const q = materialSearch.trim().toLowerCase();
        return materials.filter((m) => {
            if (materialTypeFilter !== 'all' && m.material_type !== materialTypeFilter) return false;
            if (!q) return true;
            return [m.title, m.description, m.file_name, m.material_type, m.topic, m.material_date]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()
                .includes(q);
        });
    }, [materials, materialSearch, materialTypeFilter]);

    const sectionGroups = useMemo(() => {
        const hasFilter = Boolean(materialSearch.trim()) || materialTypeFilter !== 'all';
        const q = materialSearch.trim().toLowerCase();
        const filteredExplicitSections = hasFilter
            ? sections.filter((s) => {
                  const matchesSelf =
                      q &&
                      [s.topic, s.description, s.section_date]
                          .filter(Boolean)
                          .join(' ')
                          .toLowerCase()
                          .includes(q);
                  const hasMatchingMat = filteredMaterials.some((m) => Number(m.section_id) === Number(s.id));
                  return matchesSelf || hasMatchingMat;
              })
            : sections;

        return buildLmsSectionGroups(filteredExplicitSections, filteredMaterials, {
            sortOrder: sectionSortOrder,
            includeEmptySections: true,
        });
    }, [sections, filteredMaterials, materialSearch, materialTypeFilter, sectionSortOrder]);

    const filteredStudents = useMemo(() => {
        const q = studentSearch.trim().toLowerCase();
        return students.filter((s) => {
            if (!q) return true;
            return [s.id, s.name, s.email, s.phone, s.shy_attempt]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()
                .includes(q);
        });
    }, [students, studentSearch]);

    const dayAttendanceCounts = useMemo(() => {
        let present = 0;
        let late = 0;
        let absent = 0;
        students.forEach((s) => {
            const rec = attendanceByStudentId.get(s.id);
            const st = String(rec?.status || '').toLowerCase();
            if (st === 'present') present += 1;
            else if (st === 'late') late += 1;
            else if (st === 'absent') absent += 1;
        });
        return { present, late, absent, unmarked: Math.max(0, students.length - present - late - absent) };
    }, [students, attendanceByStudentId]);

    const cardSurfaceSx = {
        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
        borderRadius: '16px',
        border: '1px solid var(--org-card-border, #E2E8F0)',
        boxShadow: darkMode ? '0 8px 24px rgba(0, 0, 0, 0.28)' : '0 4px 20px rgba(15, 23, 42, 0.05)',
    };

    const tableHeadCellSx = {
        backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
        color: darkMode ? '#94A3B8' : '#475569',
        fontWeight: 700,
        fontSize: '0.75rem',
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
        py: 1.75,
    };

    const tableBodyCellSx = {
        color: darkMode ? '#E2E8F0' : '#0F172A',
        borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.1)' : '#F1F5F9'}`,
        fontSize: '0.875rem',
        py: 1.5,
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

    if (error || !classInfo) {
        return (
            <Box sx={{ px: { xs: 2, md: 3 }, pb: 3 }}>
                <Button
                    startIcon={<ArrowBackIcon />}
                    onClick={() => navigate(backClassesPath)}
                    sx={{ mb: 2, textTransform: 'none', fontWeight: 600 }}
                >
                    Back to My Classes
                </Button>
                <Alert severity="error" sx={{ borderRadius: '12px' }}>
                    {error || 'Class not found.'}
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
                onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                sx={{ zIndex: 10010, top: { xs: '72px !important', md: '82px !important' } }}
            >
                <Alert
                    severity={snackbar.severity}
                    variant="filled"
                    onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                    sx={{ borderRadius: '10px' }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>

            {/* Top Navigation Bar */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, gap: 1.5, flexWrap: 'wrap' }}>
                <Button
                    startIcon={<ArrowBackIcon />}
                    onClick={() => navigate(backClassesPath)}
                    sx={{
                        textTransform: 'none',
                        fontWeight: 700,
                        borderRadius: '10px',
                        color: darkMode ? '#E2E8F0' : '#334155',
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                        px: 2,
                        '&:hover': { backgroundColor: 'var(--org-primary-soft, #EEF2FF)', color: 'var(--org-primary, #4F46E5)' },
                    }}
                >
                    Back to My Classes
                </Button>
                <Tooltip title="Refresh Class LMS">
                    <IconButton
                        onClick={() => {
                            fetchLmsOverview();
                            fetchAttendanceForDate();
                        }}
                        sx={{
                            backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                            color: 'var(--org-primary, #4F46E5)',
                            borderRadius: '10px',
                        }}
                    >
                        <RefreshIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            </Box>

            {/* Class LMS Hero Header */}
            <Box sx={{ ...cardSurfaceSx, p: { xs: 2.5, sm: 3 }, mb: 3 }}>
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: { xs: 'column', md: 'row' },
                        justifyContent: 'space-between',
                        alignItems: { xs: 'flex-start', md: 'center' },
                        gap: 2.5,
                    }}
                >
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
                                boxShadow: '0 8px 20px var(--org-primary-shadow, rgba(79, 70, 229, 0.25))',
                            }}
                        >
                            {!coverUrl && <SchoolIcon sx={{ fontSize: 36, color: '#FFFFFF' }} />}
                        </Box>
                        <Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.5 }}>
                                <Chip
                                    size="small"
                                    label={classInfo.class_id}
                                    sx={{
                                        fontWeight: 700,
                                        fontSize: '0.72rem',
                                        borderRadius: '6px',
                                        backgroundColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#F1F5F9',
                                        color: darkMode ? '#CBD5E1' : '#475569',
                                    }}
                                />
                                <Chip
                                    size="small"
                                    label={classInfo.status || 'active'}
                                    sx={{
                                        fontWeight: 700,
                                        fontSize: '0.72rem',
                                        textTransform: 'capitalize',
                                        borderRadius: '6px',
                                        backgroundColor: classInfo.status === 'active' ? '#2E7D32' : '#64748B',
                                        color: '#FFFFFF',
                                    }}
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
                                    <SchoolIcon sx={{ fontSize: 16 }} />
                                    <Typography variant="body2">
                                        {classInfo.subject} {classInfo.al_year ? `• A/L ${classInfo.al_year}` : ''}
                                    </Typography>
                                </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                    <ScheduleIcon sx={{ fontSize: 16 }} />
                                    <Typography variant="body2">{formatSchedule(classInfo.schedule)}</Typography>
                                </Box>
                                {classInfo.classroom && (
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: '#10B981' }}>
                                        <RoomIcon sx={{ fontSize: 16 }} />
                                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                            {classInfo.classroom}
                                        </Typography>
                                    </Box>
                                )}
                            </Box>
                        </Box>
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap', flexShrink: 0 }}>
                        {activeSession ? (
                            <>
                                <Button
                                    variant="contained"
                                    startIcon={activeSession.provider === 'builtin' ? <LiveVideoIcon /> : <OpenLinkIcon />}
                                    onClick={() => {
                                        if (activeSession.provider === 'builtin') {
                                            openLiveStudioTab();
                                        } else {
                                            window.open(activeSession.meeting_url, '_blank', 'noopener,noreferrer');
                                        }
                                    }}
                                    sx={{
                                        background: 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
                                        color: '#FFFFFF',
                                        borderRadius: '10px',
                                        textTransform: 'none',
                                        fontWeight: 700,
                                        whiteSpace: 'nowrap',
                                        px: 2.25,
                                        boxShadow: '0 6px 16px rgba(16, 185, 129, 0.35)',
                                    }}
                                >
                                    {activeSession.provider === 'builtin' ? 'Open Live Studio' : 'Open Live Room'}
                                </Button>
                                <Button
                                    variant="outlined"
                                    color="error"
                                    disabled={endingSession}
                                    startIcon={<EndSessionIcon />}
                                    onClick={() => handleEndOnlineSession(activeSession)}
                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap', px: 2 }}
                                >
                                    End Session
                                </Button>
                            </>
                        ) : (
                            <Button
                                variant="contained"
                                startIcon={<LiveVideoIcon />}
                                onClick={openLiveStudioTab}
                                sx={{
                                    background: 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
                                    color: '#FFFFFF',
                                    borderRadius: '10px',
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    whiteSpace: 'nowrap',
                                    px: 2.25,
                                    boxShadow: '0 6px 16px rgba(16, 185, 129, 0.3)',
                                    '&:hover': { background: 'linear-gradient(135deg, #047857 0%, #059669 100%)' },
                                }}
                            >
                                Start Live Class
                            </Button>
                        )}
                        <Button
                            variant="contained"
                            startIcon={<UploadIcon />}
                            onClick={() => openUploadForSection(null)}
                            sx={{
                                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                color: 'var(--org-primary-text, #FFFFFF)',
                                borderRadius: '10px',
                                textTransform: 'none',
                                fontWeight: 700,
                                whiteSpace: 'nowrap',
                                px: 2.25,
                                boxShadow: '0 6px 16px var(--org-primary-shadow, rgba(79, 70, 229, 0.28))',
                            }}
                        >
                            Upload Material
                        </Button>
                        <Button
                            variant="outlined"
                            startIcon={<ShippingIcon />}
                            onClick={() => setMaterialOrdersOpen(true)}
                            sx={{
                                borderRadius: '10px',
                                textTransform: 'none',
                                fontWeight: 700,
                                whiteSpace: 'nowrap',
                                borderColor: '#0284C7',
                                color: '#0284C7',
                            }}
                        >
                            Material Orders
                        </Button>
                        <Button
                            variant="outlined"
                            startIcon={<AttendanceIcon />}
                            onClick={() => handleTabChange(null, 5)}
                            sx={{
                                borderRadius: '10px',
                                textTransform: 'none',
                                fontWeight: 700,
                                whiteSpace: 'nowrap',
                                borderColor: 'var(--org-primary, #4F46E5)',
                                color: 'var(--org-primary, #4F46E5)',
                            }}
                        >
                            Mark Attendance
                        </Button>
                    </Box>
                </Box>
            </Box>

            {/* Active Online Class Live Banner */}
            {activeSession && (
                <Paper
                    elevation={0}
                    sx={{
                        mb: 3,
                        p: { xs: 2, sm: 2.5 },
                        borderRadius: '16px',
                        background: darkMode
                            ? 'linear-gradient(135deg, rgba(5, 150, 105, 0.22) 0%, rgba(16, 185, 129, 0.12) 100%)'
                            : 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)',
                        border: `1px solid ${darkMode ? 'rgba(16, 185, 129, 0.45)' : '#6EE7B7'}`,
                        display: 'flex',
                        flexDirection: { xs: 'column', md: 'row' },
                        justifyContent: 'space-between',
                        alignItems: { xs: 'flex-start', md: 'center' },
                        gap: 2,
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Avatar sx={{ width: 44, height: 44, borderRadius: '12px', backgroundColor: '#10B981', color: '#FFFFFF' }}>
                            <LivePulseIcon />
                        </Avatar>
                        <Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.35 }}>
                                <Chip
                                    size="small"
                                    label="LIVE NOW"
                                    sx={{ height: 20, fontWeight: 800, fontSize: '0.68rem', backgroundColor: '#DC2626', color: '#FFFFFF', borderRadius: '6px' }}
                                />
                                <Chip
                                    size="small"
                                    label={PROVIDER_LABELS[activeSession.provider] || activeSession.provider}
                                    sx={{ height: 20, fontWeight: 600, fontSize: '0.7rem', borderRadius: '6px' }}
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
                            <Typography variant="caption" sx={{ color: darkMode ? '#A7F3D0' : '#047857' }}>
                                Started by {activeSession.started_by_name || 'Instructor'} at{' '}
                                {activeSession.started_at ? new Date(activeSession.started_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                            </Typography>
                        </Box>
                    </Box>

                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                        {activeSession.provider === 'builtin' ? (
                            activeTab !== 2 && (
                                <Button
                                    size="small"
                                    variant="contained"
                                    startIcon={<LiveVideoIcon fontSize="small" />}
                                    onClick={openLiveStudioTab}
                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, backgroundColor: '#059669', '&:hover': { backgroundColor: '#047857' } }}
                                >
                                    Open Live Studio
                                </Button>
                            )
                        ) : (
                            <>
                                <Button
                                    size="small"
                                    variant="outlined"
                                    startIcon={<CopyIcon fontSize="small" />}
                                    onClick={() => handleCopyMeetingLink(activeSession.meeting_url)}
                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600, borderColor: '#059669', color: darkMode ? '#A7F3D0' : '#047857' }}
                                >
                                    Copy Link
                                </Button>
                                <Button
                                    size="small"
                                    variant="contained"
                                    startIcon={<OpenLinkIcon fontSize="small" />}
                                    onClick={() => window.open(activeSession.meeting_url, '_blank', 'noopener,noreferrer')}
                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, backgroundColor: '#059669', '&:hover': { backgroundColor: '#047857' } }}
                                >
                                    Join External Room
                                </Button>
                            </>
                        )}
                        <Button
                            size="small"
                            variant="contained"
                            color="error"
                            disabled={endingSession}
                            startIcon={<EndSessionIcon fontSize="small" />}
                            onClick={() => handleEndOnlineSession(activeSession)}
                            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                        >
                            End
                        </Button>
                    </Stack>
                </Paper>
            )}

            {/* 4 KPI Summary Cards */}
            <Grid container spacing={2.5} sx={{ mb: 3 }}>
                {[
                    {
                        label: 'ENROLLED STUDENTS',
                        value: stats.totalStudents,
                        sub: 'Active class students',
                        icon: <PeopleIcon sx={{ fontSize: 20, color: '#FFFFFF' }} />,
                        bg: 'linear-gradient(135deg, #0284C7 0%, #0EA5E9 100%)',
                    },
                    {
                        label: 'LEARNING MATERIALS',
                        value: stats.totalMaterials,
                        sub: 'Notes, videos & tasks',
                        icon: <MaterialsIcon sx={{ fontSize: 20, color: '#FFFFFF' }} />,
                        bg: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)',
                    },
                    {
                        label: 'MCQ / PAPERS',
                        value: stats.totalQuestionPapers,
                        sub: 'Speed test papers',
                        icon: <QuizIcon sx={{ fontSize: 20, color: '#FFFFFF' }} />,
                        bg: 'linear-gradient(135deg, #D97706 0%, #F59E0B 100%)',
                    },
                    {
                        label: 'ATTENDANCE (30D)',
                        value: `${stats.attendanceRate}%`,
                        sub: `${stats.totalAttendanceRecords || 0} records logged`,
                        icon: <AttendanceIcon sx={{ fontSize: 20, color: '#FFFFFF' }} />,
                        bg: 'linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)',
                    },
                ].map((card) => (
                    <Grid item xs={12} sm={6} lg={3} key={card.label}>
                        <Box
                            sx={{
                                ...cardSurfaceSx,
                                p: 2.5,
                                height: '100%',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                            }}
                        >
                            <Box>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 700, letterSpacing: '0.05em', fontSize: '0.72rem' }}>
                                    {card.label}
                                </Typography>
                                <Typography variant="h5" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A', mt: 0.75, mb: 0.25 }}>
                                    {card.value}
                                </Typography>
                                <Typography variant="caption" sx={{ color: darkMode ? '#64748B' : '#94A3B8' }}>
                                    {card.sub}
                                </Typography>
                            </Box>
                            <Box
                                sx={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: '10px',
                                    background: card.bg,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                }}
                            >
                                {card.icon}
                            </Box>
                        </Box>
                    </Grid>
                ))}
            </Grid>

            {/* LMS Navigation Tabs */}
            <Paper elevation={0} sx={{ ...cardSurfaceSx, mb: 3, px: 1.5 }}>
                <Tabs
                    value={activeTab}
                    onChange={handleTabChange}
                    variant="scrollable"
                    scrollButtons="auto"
                    sx={{
                        '& .MuiTab-root': {
                            textTransform: 'none',
                            fontWeight: 700,
                            fontSize: '0.9rem',
                            minHeight: 54,
                            color: darkMode ? '#94A3B8' : '#64748B',
                            '&.Mui-selected': { color: 'var(--org-primary, #4F46E5)' },
                        },
                        '& .MuiTabs-indicator': {
                            backgroundColor: 'var(--org-primary, #4F46E5)',
                            height: 3,
                            borderRadius: '3px 3px 0 0',
                        },
                    }}
                >
                    <Tab icon={<OverviewIcon fontSize="small" />} iconPosition="start" label="Overview" />
                    <Tab icon={<MaterialsIcon fontSize="small" />} iconPosition="start" label={`Materials (${materials.length})`} />
                    <Tab
                        icon={<LiveVideoIcon fontSize="small" />}
                        iconPosition="start"
                        label={
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                Online Class
                                {activeSession && (
                                    <Chip
                                        size="small"
                                        label="LIVE"
                                        sx={{ height: 18, fontSize: '0.65rem', fontWeight: 800, backgroundColor: '#DC2626', color: '#FFFFFF' }}
                                    />
                                )}
                            </Box>
                        }
                    />
                    <Tab icon={<QuizIcon fontSize="small" />} iconPosition="start" label={`Question Papers (${questionPapers.length})`} />
                    <Tab icon={<PeopleIcon fontSize="small" />} iconPosition="start" label={`Students (${students.length})`} />
                    <Tab icon={<AttendanceIcon fontSize="small" />} iconPosition="start" label="Attendance" />
                </Tabs>
            </Paper>

            {/* TAB 0: OVERVIEW */}
            {activeTab === 0 && (
                <Grid container spacing={3}>
                    <Grid item xs={12} lg={5}>
                        <Box sx={{ ...cardSurfaceSx, p: 3, height: '100%' }}>
                            <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A', mb: 2 }}>
                                Class Details
                            </Typography>
                            <Stack spacing={1.75}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75, borderBottom: `1px solid ${darkMode ? 'rgba(148,163,184,0.12)' : '#F1F5F9'}` }}>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>Teacher</Typography>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{classInfo.teacher_name}</Typography>
                                </Box>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75, borderBottom: `1px solid ${darkMode ? 'rgba(148,163,184,0.12)' : '#F1F5F9'}` }}>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>Subject &amp; Batch</Typography>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{classInfo.subject} • A/L {classInfo.al_year}</Typography>
                                </Box>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75, borderBottom: `1px solid ${darkMode ? 'rgba(148,163,184,0.12)' : '#F1F5F9'}` }}>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>Monthly Fee</Typography>
                                    <Typography variant="body2" sx={{ fontWeight: 700, color: 'var(--org-primary, #4F46E5)' }}>
                                        LKR {parseFloat(classInfo.class_fees || 0).toFixed(2)}
                                    </Typography>
                                </Box>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75, borderBottom: `1px solid ${darkMode ? 'rgba(148,163,184,0.12)' : '#F1F5F9'}` }}>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>Schedule</Typography>
                                    <Typography variant="body2" sx={{ fontWeight: 600, textAlign: 'right' }}>{formatSchedule(classInfo.schedule)}</Typography>
                                </Box>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75 }}>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>Classroom</Typography>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                        {classInfo.classroom
                                            ? `${classInfo.classroom}${classInfo.building ? ` - ${classInfo.building}` : ''}`
                                            : 'Not assigned'}
                                    </Typography>
                                </Box>
                            </Stack>

                            <Divider sx={{ my: 2.5 }} />
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                Quick LMS Actions
                            </Typography>
                            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                <Button
                                    size="small"
                                    variant="contained"
                                    startIcon={<LiveVideoIcon />}
                                    onClick={openLiveStudioTab}
                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600, backgroundColor: '#059669', '&:hover': { backgroundColor: '#047857' } }}
                                >
                                    Start Live Class
                                </Button>
                                <Button size="small" variant="contained" startIcon={<UploadIcon />} onClick={() => openUploadForSection(null)} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}>
                                    Add Material
                                </Button>
                                <Button size="small" variant="outlined" startIcon={<QuizIcon />} onClick={() => setPaperDialogOpen(true)} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}>
                                    Add MCQ Paper
                                </Button>
                                <Button size="small" variant="outlined" startIcon={<AttendanceIcon />} onClick={() => handleTabChange(null, 5)} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}>
                                    Take Attendance
                                </Button>
                            </Stack>

                            <Divider sx={{ my: 2.5 }} />
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <ShieldIcon sx={{ fontSize: 19, color: 'var(--org-primary, #4F46E5)' }} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                        Class Screenshot &amp; Recording Settings
                                    </Typography>
                                </Box>
                                {savingProtection && <CircularProgress size={16} />}
                            </Box>
                            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mb: 1.5 }}>
                                Control whether enrolled students can take screenshots or record their screen inside this class. Changes apply immediately.
                            </Typography>
                            <Stack spacing={1.25}>
                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 1.5,
                                        p: 1.4,
                                        borderRadius: '12px',
                                        border: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}`,
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#F8FAFC',
                                    }}
                                >
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                                        <Avatar
                                            sx={{
                                                width: 34,
                                                height: 34,
                                                borderRadius: '10px',
                                                backgroundColor: classInfo.allow_student_screenshots
                                                    ? 'rgba(16, 185, 129, 0.16)'
                                                    : 'rgba(100, 116, 139, 0.16)',
                                                color: classInfo.allow_student_screenshots ? '#10B981' : '#64748B',
                                            }}
                                        >
                                            <ScreenshotIcon sx={{ fontSize: 18 }} />
                                        </Avatar>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography variant="body2" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                                Allow Student Screenshots
                                            </Typography>
                                            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block' }}>
                                                {classInfo.allow_student_screenshots
                                                    ? 'Enabled — students can capture screenshots in this class'
                                                    : 'Blocked — PrintScreen, Snipping Tool & save shortcuts are blocked'}
                                            </Typography>
                                        </Box>
                                    </Box>
                                    <Switch
                                        checked={Boolean(classInfo.allow_student_screenshots)}
                                        disabled={savingProtection}
                                        onChange={(e) => handleToggleProtectionSetting('allow_student_screenshots', e.target.checked)}
                                        color="success"
                                        sx={{ flexShrink: 0 }}
                                    />
                                </Box>

                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 1.5,
                                        p: 1.4,
                                        borderRadius: '12px',
                                        border: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}`,
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#F8FAFC',
                                    }}
                                >
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                                        <Avatar
                                            sx={{
                                                width: 34,
                                                height: 34,
                                                borderRadius: '10px',
                                                backgroundColor: classInfo.allow_student_recording
                                                    ? 'rgba(14, 165, 233, 0.16)'
                                                    : 'rgba(100, 116, 139, 0.16)',
                                                color: classInfo.allow_student_recording ? '#0284C7' : '#64748B',
                                            }}
                                        >
                                            <RecordIcon sx={{ fontSize: 16 }} />
                                        </Avatar>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography variant="body2" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                                Allow Student Screen Recording
                                            </Typography>
                                            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block' }}>
                                                {classInfo.allow_student_recording
                                                    ? 'Enabled — students can record live sessions & videos in this class'
                                                    : 'Blocked — browser capture API & anti-recording shield are active'}
                                            </Typography>
                                        </Box>
                                    </Box>
                                    <Switch
                                        checked={Boolean(classInfo.allow_student_recording)}
                                        disabled={savingProtection}
                                        onChange={(e) => handleToggleProtectionSetting('allow_student_recording', e.target.checked)}
                                        color="primary"
                                        sx={{ flexShrink: 0 }}
                                    />
                                </Box>

                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 1.5,
                                        p: 1.4,
                                        borderRadius: '12px',
                                        border: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}`,
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#F8FAFC',
                                    }}
                                >
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                                        <Avatar
                                            sx={{
                                                width: 34,
                                                height: 34,
                                                borderRadius: '10px',
                                                backgroundColor: classInfo.allow_physical_live_classes
                                                    ? 'rgba(16, 185, 129, 0.16)'
                                                    : 'rgba(245, 158, 11, 0.16)',
                                                color: classInfo.allow_physical_live_classes ? '#10B981' : '#D97706',
                                            }}
                                        >
                                            <LiveVideoIcon sx={{ fontSize: 18 }} />
                                        </Avatar>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography variant="body2" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                                Allow Physical Students in Live Classes
                                            </Typography>
                                            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block' }}>
                                                {classInfo.allow_physical_live_classes
                                                    ? 'Enabled — physical students can join online live sessions in this class'
                                                    : 'Blocked — only online students can join live sessions (default)'}
                                            </Typography>
                                        </Box>
                                    </Box>
                                    <Switch
                                        checked={Boolean(classInfo.allow_physical_live_classes)}
                                        disabled={savingProtection}
                                        onChange={(e) => handleToggleProtectionSetting('allow_physical_live_classes', e.target.checked)}
                                        color="success"
                                        sx={{ flexShrink: 0 }}
                                    />
                                </Box>

                                {/* Post-Purchase Material Access: Online Students */}
                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 1.5,
                                        p: 1.4,
                                        borderRadius: '12px',
                                        border: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}`,
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#F8FAFC',
                                    }}
                                >
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                                        <Avatar
                                            sx={{
                                                width: 34,
                                                height: 34,
                                                borderRadius: '10px',
                                                backgroundColor: 'rgba(37, 99, 235, 0.16)',
                                                color: '#2563EB',
                                            }}
                                        >
                                            {(classInfo.online_material_access || 'download') === 'download' ? (
                                                <DownloadIcon sx={{ fontSize: 18 }} />
                                            ) : (
                                                <ViewIcon sx={{ fontSize: 18 }} />
                                            )}
                                        </Avatar>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography variant="body2" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                                Online Students — Material Access (After Purchase)
                                            </Typography>
                                            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block' }}>
                                                {(classInfo.online_material_access || 'download') === 'download'
                                                    ? 'View & Download unlocked after Sub-Admin approves purchase'
                                                    : (classInfo.online_material_access || 'download') === 'view'
                                                        ? 'View Only (in-app reader) — downloading blocked even after purchase'
                                                        : 'Disabled — both viewing and downloading are blocked for online students'}
                                            </Typography>
                                        </Box>
                                    </Box>
                                    <Select
                                        size="small"
                                        disabled={savingProtection}
                                        value={classInfo.online_material_access || 'download'}
                                        onChange={(e) => handleToggleProtectionSetting('online_material_access', e.target.value)}
                                        sx={{
                                            minWidth: 165,
                                            borderRadius: '10px',
                                            fontSize: '0.8rem',
                                            fontWeight: 700,
                                            flexShrink: 0,
                                            backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                        }}
                                    >
                                        <MenuItem value="download">View &amp; Download</MenuItem>
                                        <MenuItem value="view">View Only</MenuItem>
                                        <MenuItem value="none" sx={{ color: 'error.main' }}>Disabled (No View / Download)</MenuItem>
                                    </Select>
                                </Box>

                                {/* Post-Purchase Material Access: Physical Students */}
                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 1.5,
                                        p: 1.4,
                                        borderRadius: '12px',
                                        border: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}`,
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#F8FAFC',
                                    }}
                                >
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                                        <Avatar
                                            sx={{
                                                width: 34,
                                                height: 34,
                                                borderRadius: '10px',
                                                backgroundColor: 'rgba(217, 119, 6, 0.16)',
                                                color: '#D97706',
                                            }}
                                        >
                                            {(classInfo.physical_material_access || 'view') === 'download' ? (
                                                <DownloadIcon sx={{ fontSize: 18 }} />
                                            ) : (
                                                <ViewIcon sx={{ fontSize: 18 }} />
                                            )}
                                        </Avatar>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography variant="body2" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                                Physical Students — Material Access (After Purchase)
                                            </Typography>
                                            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block' }}>
                                                {(classInfo.physical_material_access || 'view') === 'download'
                                                    ? 'View & Download unlocked after Sub-Admin approves purchase'
                                                    : (classInfo.physical_material_access || 'view') === 'view'
                                                        ? 'View Only (in-app reader) — downloading blocked even after purchase'
                                                        : 'Disabled — both viewing and downloading are blocked for physical students'}
                                            </Typography>
                                        </Box>
                                    </Box>
                                    <Select
                                        size="small"
                                        disabled={savingProtection}
                                        value={classInfo.physical_material_access || 'view'}
                                        onChange={(e) => handleToggleProtectionSetting('physical_material_access', e.target.value)}
                                        sx={{
                                            minWidth: 165,
                                            borderRadius: '10px',
                                            fontSize: '0.8rem',
                                            fontWeight: 700,
                                            flexShrink: 0,
                                            backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                        }}
                                    >
                                        <MenuItem value="view">View Only</MenuItem>
                                        <MenuItem value="download">View &amp; Download</MenuItem>
                                        <MenuItem value="none" sx={{ color: 'error.main' }}>Disabled (No View / Download)</MenuItem>
                                    </Select>
                                </Box>
                            </Stack>
                        </Box>
                    </Grid>

                    <Grid item xs={12} lg={7}>
                        <Box sx={{ ...cardSurfaceSx, p: 3, height: '100%' }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                    Recent Learning Materials
                                </Typography>
                                <Button size="small" onClick={() => handleTabChange(null, 1)} sx={{ textTransform: 'none', fontWeight: 600 }}>
                                    Manage All
                                </Button>
                            </Box>
                            {materials.length === 0 ? (
                                <Box
                                    sx={{
                                        py: 5,
                                        textAlign: 'center',
                                        borderRadius: '12px',
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.4)' : '#F8FAFC',
                                        border: `1px dashed ${darkMode ? 'rgba(148, 163, 184, 0.25)' : '#CBD5E1'}`,
                                    }}
                                >
                                    <MaterialsIcon sx={{ fontSize: 44, color: darkMode ? '#475569' : '#CBD5E1', mb: 1 }} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
                                        No learning materials yet
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mb: 2 }}>
                                        Upload lecture notes, videos, assignments, or past papers for students.
                                    </Typography>
                                    <Button size="small" variant="contained" startIcon={<UploadIcon />} onClick={() => setUploadDialogOpen(true)} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}>
                                        Upload First Material
                                    </Button>
                                </Box>
                            ) : (
                                <Stack spacing={1.5}>
                                    {materials.slice(0, 5).map((mat) => {
                                        const meta = getMaterialTypeMeta(mat.material_type);
                                        return (
                                            <Box
                                                key={mat.id}
                                                sx={{
                                                    p: 1.75,
                                                    borderRadius: '12px',
                                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.14)' : '#E2E8F0'}`,
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    gap: 1.5,
                                                }}
                                            >
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                                                    <Avatar sx={{ width: 38, height: 38, borderRadius: '10px', backgroundColor: meta.bg, color: meta.color }}>
                                                        {meta.icon}
                                                    </Avatar>
                                                    <Box sx={{ minWidth: 0 }}>
                                                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }} noWrap>
                                                            {mat.title}
                                                        </Typography>
                                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                            {meta.label} • {formatFileSize(mat.file_size)} • {mat.download_count || 0} downloads
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                                {mat.file_path && (
                                                    <Tooltip title={mat.material_type === 'video' ? 'Watch Video' : 'View Material'}>
                                                        <IconButton size="small" onClick={() => handleViewMaterial(mat)} sx={{ color: 'var(--org-primary, #4F46E5)' }}>
                                                            <ViewIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                )}
                                            </Box>
                                        );
                                    })}
                                </Stack>
                            )}
                        </Box>
                    </Grid>
                </Grid>
            )}

            {/* TAB 1: SECTION-WISE LEARNING MATERIALS (TOPIC & DATE) */}
            {activeTab === 1 && (
                <Box>
                    <Box sx={{ ...cardSurfaceSx, p: 2.5, mb: 3 }}>
                        <Grid container spacing={2} alignItems="center">
                            <Grid item xs={12} md={4}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    placeholder="Search topics, dates, or materials..."
                                    value={materialSearch}
                                    onChange={(e) => setMaterialSearch(e.target.value)}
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
                            <Grid item xs={6} sm={4} md={2}>
                                <FormControl fullWidth size="small" sx={inputSx}>
                                    <InputLabel>Material Type</InputLabel>
                                    <Select value={materialTypeFilter} label="Material Type" onChange={(e) => setMaterialTypeFilter(e.target.value)}>
                                        <MenuItem value="all">All Types</MenuItem>
                                        <MenuItem value="notes">Notes</MenuItem>
                                        <MenuItem value="video">Video</MenuItem>
                                        <MenuItem value="assignment">Assignment</MenuItem>
                                        <MenuItem value="paper">Past Paper</MenuItem>
                                        <MenuItem value="quiz">Quiz</MenuItem>
                                        <MenuItem value="other">Other</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid item xs={6} sm={4} md={2}>
                                <FormControl fullWidth size="small" sx={inputSx}>
                                    <InputLabel>Order by Date</InputLabel>
                                    <Select value={sectionSortOrder} label="Order by Date" onChange={(e) => setSectionSortOrder(e.target.value)}>
                                        <MenuItem value="newest">Newest First</MenuItem>
                                        <MenuItem value="oldest">Oldest First</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid item xs={12} sm={4} md={4} sx={{ display: 'flex', gap: 1, justifyContent: { xs: 'stretch', md: 'flex-end' } }}>
                                <Button
                                    variant="outlined"
                                    startIcon={<NewSectionIcon />}
                                    onClick={openCreateSectionDialog}
                                    sx={{
                                        flex: { xs: 1, md: 'none' },
                                        borderRadius: '10px',
                                        textTransform: 'none',
                                        fontWeight: 700,
                                        borderColor: 'var(--org-primary, #4F46E5)',
                                        color: 'var(--org-primary, #4F46E5)',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    Add Section
                                </Button>
                                <Button
                                    variant="contained"
                                    startIcon={<UploadIcon />}
                                    onClick={() => openUploadForSection(null)}
                                    sx={{
                                        flex: { xs: 1, md: 'none' },
                                        borderRadius: '10px',
                                        textTransform: 'none',
                                        fontWeight: 700,
                                        whiteSpace: 'nowrap',
                                        background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                    }}
                                >
                                    Upload Material
                                </Button>
                            </Grid>
                        </Grid>
                    </Box>

                    {sectionGroups.length === 0 ? (
                        <Paper elevation={0} sx={{ ...cardSurfaceSx, p: 6, textAlign: 'center' }}>
                            <TopicIcon sx={{ fontSize: 52, color: darkMode ? '#475569' : '#CBD5E1', mb: 1.5 }} />
                            <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
                                No Topic Sections or Materials Yet
                            </Typography>
                            <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mb: 2.5 }}>
                                Create a Topic &amp; Date section (e.g., &quot;Week 1: Differentiation — 20 Dec 2026&quot;) to organize your class materials for students.
                            </Typography>
                            <Stack direction="row" spacing={1.5} justifyContent="center" flexWrap="wrap" useFlexGap>
                                <Button
                                    variant="contained"
                                    startIcon={<NewSectionIcon />}
                                    onClick={openCreateSectionDialog}
                                    sx={{
                                        borderRadius: '10px',
                                        textTransform: 'none',
                                        fontWeight: 700,
                                        background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                    }}
                                >
                                    Create First Section
                                </Button>
                                <Button
                                    variant="outlined"
                                    startIcon={<UploadIcon />}
                                    onClick={() => openUploadForSection(null)}
                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                                >
                                    Upload Material Directly
                                </Button>
                            </Stack>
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
                                                <Typography variant="subtitle1" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A', lineHeight: 1.25 }}>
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
                                                sx={{
                                                    fontWeight: 600,
                                                    fontSize: '0.72rem',
                                                    borderRadius: '8px',
                                                    backgroundColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0',
                                                    color: darkMode ? '#CBD5E1' : '#334155',
                                                }}
                                            />
                                            {group.isExplicit && (
                                                <Chip
                                                    size="small"
                                                    label={
                                                        Number(group.price || 0) > 0
                                                            ? `Section Bundle · LKR ${Number(group.price).toLocaleString()}`
                                                            : 'Section Bundle · LKR 0'
                                                    }
                                                    color={Number(group.price || 0) > 0 ? 'primary' : 'default'}
                                                    variant="outlined"
                                                    sx={{ fontWeight: 700, fontSize: '0.7rem', borderRadius: '8px' }}
                                                />
                                            )}
                                        </Box>

                                        <Box
                                            sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                startIcon={<UploadIcon sx={{ fontSize: 15 }} />}
                                                onClick={() => openUploadForSection(group)}
                                                sx={{
                                                    borderRadius: '8px',
                                                    textTransform: 'none',
                                                    fontWeight: 600,
                                                    fontSize: '0.75rem',
                                                    py: 0.4,
                                                    borderColor: 'var(--org-primary, #4F46E5)',
                                                    color: 'var(--org-primary, #4F46E5)',
                                                }}
                                            >
                                                Add Material
                                            </Button>
                                            {group.isExplicit && (
                                                <>
                                                    <Tooltip title="Edit Section">
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => openEditSectionDialog(group)}
                                                            sx={{ borderRadius: '8px', backgroundColor: darkMode ? 'rgba(59, 130, 246, 0.16)' : '#EFF6FF', color: '#0284C7' }}
                                                        >
                                                            <EditIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Delete Section">
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => handleDeleteSection(group)}
                                                            sx={{ borderRadius: '8px', backgroundColor: darkMode ? 'rgba(239, 68, 68, 0.16)' : '#FEF2F2', color: '#DC2626' }}
                                                        >
                                                            <DeleteIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                </>
                                            )}
                                        </Box>
                                    </AccordionSummary>

                                    <AccordionDetails sx={{ p: { xs: 2, sm: 2.5 } }}>
                                        {group.materials.length === 0 ? (
                                            <Box sx={{ py: 3, px: 3, textAlign: 'center', color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                <Typography variant="body2">
                                                    No materials in this section yet. Click <strong>Add Material</strong> above to upload notes, videos, or assignments.
                                                </Typography>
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
                                                            {/* Card Cover Image Banner */}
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
                                                                <Chip
                                                                    size="small"
                                                                    label={mat.is_public ? 'Visible' : 'Hidden'}
                                                                    sx={{
                                                                        position: 'absolute',
                                                                        top: 10,
                                                                        right: 10,
                                                                        height: 22,
                                                                        fontSize: '0.68rem',
                                                                        fontWeight: 700,
                                                                        borderRadius: '6px',
                                                                        backgroundColor: mat.is_public ? 'rgba(46, 125, 50, 0.92)' : 'rgba(100, 116, 139, 0.92)',
                                                                        color: '#FFFFFF',
                                                                    }}
                                                                />
                                                            </Box>

                                                            {/* Card Body */}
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
                                                                    <Typography
                                                                        variant="caption"
                                                                        sx={{
                                                                            color: darkMode ? '#64748B' : '#94A3B8',
                                                                            display: 'block',
                                                                            overflow: 'hidden',
                                                                            textOverflow: 'ellipsis',
                                                                            whiteSpace: 'nowrap',
                                                                        }}
                                                                    >
                                                                        {mat.file_name ? `${mat.file_name} (${formatFileSize(mat.file_size)})` : 'No file attached'}
                                                                    </Typography>
                                                                    <Typography variant="caption" sx={{ color: darkMode ? '#64748B' : '#94A3B8', display: 'block', mb: 1.5 }}>
                                                                        {mat.download_count || 0} downloads
                                                                    </Typography>
                                                                </Box>

                                                                {/* Card Footer Actions */}
                                                                <Box
                                                                    sx={{
                                                                        display: 'flex',
                                                                        justifyContent: 'space-between',
                                                                        alignItems: 'center',
                                                                        pt: 1.25,
                                                                        borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.14)' : '#F1F5F9'}`,
                                                                    }}
                                                                >
                                                                    {mat.file_path ? (
                                                                        <Stack direction="row" spacing={0.75}>
                                                                            {mat.material_type === 'video' && String(mat.file_path).startsWith('/uploads/') ? (
                                                                                <Button
                                                                                    size="small"
                                                                                    variant="contained"
                                                                                    startIcon={<VideoIcon sx={{ fontSize: 15 }} />}
                                                                                    onClick={() =>
                                                                                        setRecordingPreview({
                                                                                            title: mat.title,
                                                                                            recording_url: mat.file_path,
                                                                                        })
                                                                                    }
                                                                                    sx={{
                                                                                        borderRadius: '8px',
                                                                                        textTransform: 'none',
                                                                                        fontWeight: 600,
                                                                                        fontSize: '0.75rem',
                                                                                        px: 1.25,
                                                                                        py: 0.4,
                                                                                        whiteSpace: 'nowrap',
                                                                                    }}
                                                                                >
                                                                                    Watch
                                                                                </Button>
                                                                            ) : (
                                                                                <Button
                                                                                    size="small"
                                                                                    variant="outlined"
                                                                                    startIcon={<ViewIcon sx={{ fontSize: 15 }} />}
                                                                                    onClick={() => handleViewMaterial(mat)}
                                                                                    sx={{
                                                                                        borderRadius: '8px',
                                                                                        textTransform: 'none',
                                                                                        fontWeight: 600,
                                                                                        fontSize: '0.75rem',
                                                                                        px: 1.25,
                                                                                        py: 0.4,
                                                                                        whiteSpace: 'nowrap',
                                                                                        borderColor: 'var(--org-primary, #4F46E5)',
                                                                                        color: 'var(--org-primary, #4F46E5)',
                                                                                    }}
                                                                                >
                                                                                    View
                                                                                </Button>
                                                                            )}
                                                                        </Stack>
                                                                    ) : (
                                                                        <Box />
                                                                    )}
                                                                    <Stack direction="row" spacing={0.5}>
                                                                        <Tooltip title="Edit Material">
                                                                            <IconButton
                                                                                size="small"
                                                                                onClick={() =>
                                                                                    setEditMaterial({
                                                                                        ...mat,
                                                                                        section_id: mat.section_id ? String(mat.section_id) : '',
                                                                                        topic: mat.topic || '',
                                                                                        material_date: mat.material_date ? String(mat.material_date).slice(0, 10) : '',
                                                                                        new_cover_file: null,
                                                                                        new_cover_preview: '',
                                                                                        remove_cover_image: false,
                                                                                    })
                                                                                }
                                                                                sx={{ borderRadius: '8px', backgroundColor: darkMode ? 'rgba(59, 130, 246, 0.16)' : '#EFF6FF', color: '#0284C7' }}
                                                                            >
                                                                                <EditIcon fontSize="small" />
                                                                            </IconButton>
                                                                        </Tooltip>
                                                                        <Tooltip title="Delete Material">
                                                                            <IconButton
                                                                                size="small"
                                                                                onClick={() => handleDeleteMaterial(mat)}
                                                                                sx={{ borderRadius: '8px', backgroundColor: darkMode ? 'rgba(239, 68, 68, 0.16)' : '#FEF2F2', color: '#DC2626' }}
                                                                            >
                                                                                <DeleteIcon fontSize="small" />
                                                                            </IconButton>
                                                                        </Tooltip>
                                                                    </Stack>
                                                                </Box>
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

            {/* Persistent Built-in Live Stream Studio (stays mounted while live even when switching tabs) */}
            {(activeTab === 2 || (activeSession && activeSession.provider === 'builtin')) &&
                (!activeSession || activeSession.provider === 'builtin') && (
                    <Box sx={{ display: activeTab === 2 ? 'block' : 'none' }}>
                        <LiveStreamHostStudio
                            classId={classId}
                            className={classInfo?.class_name || classInfo?.subject}
                            activeSession={activeSession}
                            sections={sections}
                            darkMode={darkMode}
                            startingSession={startingSession}
                            endingSession={endingSession}
                            onStartBuiltinSession={handleStartBuiltinSession}
                            onEndSession={handleEndOnlineSession}
                            onOpenThirdPartyDialog={openThirdPartySessionDialog}
                            onRecordingSaved={() => fetchLmsOverview()}
                            onToast={showToast}
                        />
                    </Box>
                )}

            {/* TAB 2: SESSION HISTORY */}
            {activeTab === 2 && (
                <Box>
                    {/* Recent Online Class Sessions History */}
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1.5 }}>
                        <Box>
                            <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                Online Class Session History
                            </Typography>
                            <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                Past and active live streams and third-party online class links for this class
                            </Typography>
                        </Box>
                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                            {recentSessions.some((s) => s.status !== 'live') && (
                                <Button
                                    size="small"
                                    variant="outlined"
                                    color="error"
                                    startIcon={<DeleteIcon fontSize="small" />}
                                    onClick={handleClearEndedSessions}
                                    sx={{
                                        borderRadius: '10px',
                                        textTransform: 'none',
                                        fontWeight: 600,
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    Clear History
                                </Button>
                            )}
                            {!activeSession && (
                                <Button
                                    size="small"
                                    variant="outlined"
                                    startIcon={<OpenLinkIcon />}
                                    onClick={openThirdPartySessionDialog}
                                    sx={{
                                        borderRadius: '10px',
                                        textTransform: 'none',
                                        fontWeight: 600,
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    Start with Third-Party Link (Secondary)
                                </Button>
                            )}
                        </Stack>
                    </Box>

                    <Paper elevation={0} sx={{ ...cardSurfaceSx, overflow: 'hidden' }}>
                        <TableContainer>
                            <Table>
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={tableHeadCellSx}>Session Title</TableCell>
                                        <TableCell sx={tableHeadCellSx}>Mode / Platform</TableCell>
                                        <TableCell sx={tableHeadCellSx}>Host</TableCell>
                                        <TableCell sx={tableHeadCellSx}>Started</TableCell>
                                        <TableCell sx={tableHeadCellSx}>Status</TableCell>
                                        <TableCell align="center" sx={tableHeadCellSx}>Actions</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {recentSessions.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} align="center" sx={{ ...tableBodyCellSx, py: 5 }}>
                                                <LiveVideoIcon sx={{ fontSize: 42, color: darkMode ? '#475569' : '#CBD5E1', mb: 1 }} />
                                                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                                    No past sessions recorded yet
                                                </Typography>
                                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                    Use the Built-in Live Stream Studio above to start your first live class.
                                                </Typography>
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        recentSessions.map((sess) => {
                                            const isLive = sess.status === 'live';
                                            const isBuiltin = sess.provider === 'builtin';
                                            return (
                                                <TableRow key={sess.id} hover>
                                                    <TableCell sx={tableBodyCellSx}>
                                                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                            {sess.title}
                                                        </Typography>
                                                        {sess.passcode && (
                                                            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                                Passcode: {sess.passcode}
                                                            </Typography>
                                                        )}
                                                    </TableCell>
                                                    <TableCell sx={tableBodyCellSx}>
                                                        <Chip
                                                            size="small"
                                                            label={PROVIDER_LABELS[sess.provider] || sess.provider}
                                                            sx={{
                                                                fontWeight: 600,
                                                                borderRadius: '8px',
                                                                backgroundColor: isBuiltin ? 'rgba(16, 185, 129, 0.14)' : undefined,
                                                                color: isBuiltin ? '#059669' : undefined,
                                                            }}
                                                        />
                                                    </TableCell>
                                                    <TableCell sx={tableBodyCellSx}>{sess.started_by_name || '-'}</TableCell>
                                                    <TableCell sx={tableBodyCellSx}>
                                                        {sess.started_at ? new Date(sess.started_at).toLocaleString() : '-'}
                                                    </TableCell>
                                                    <TableCell sx={tableBodyCellSx}>
                                                        <Chip
                                                            size="small"
                                                            label={isLive ? 'Live' : 'Ended'}
                                                            sx={{
                                                                fontWeight: 700,
                                                                borderRadius: '8px',
                                                                backgroundColor: isLive ? '#DC2626' : '#64748B',
                                                                color: '#FFFFFF',
                                                            }}
                                                        />
                                                    </TableCell>
                                                    <TableCell align="center" sx={tableBodyCellSx}>
                                                        {isLive ? (
                                                            <Stack direction="row" spacing={0.75} justifyContent="center">
                                                                {!isBuiltin && (
                                                                    <Button
                                                                        size="small"
                                                                        variant="contained"
                                                                        startIcon={<OpenLinkIcon sx={{ fontSize: 14 }} />}
                                                                        onClick={() => window.open(sess.meeting_url, '_blank', 'noopener,noreferrer')}
                                                                        sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600, backgroundColor: '#059669' }}
                                                                    >
                                                                        Open
                                                                    </Button>
                                                                )}
                                                                <Button
                                                                    size="small"
                                                                    variant="outlined"
                                                                    color="error"
                                                                    disabled={endingSession}
                                                                    onClick={() => handleEndOnlineSession(sess)}
                                                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600 }}
                                                                >
                                                                    End
                                                                </Button>
                                                            </Stack>
                                                        ) : (
                                                            <Stack direction="row" spacing={1} alignItems="center" justifyContent="center" flexWrap="wrap" useFlexGap>
                                                                {sess.recording_url ? (
                                                                    <Button
                                                                        size="small"
                                                                        variant="outlined"
                                                                        startIcon={<VideoIcon sx={{ fontSize: 15 }} />}
                                                                        onClick={() => setRecordingPreview(sess)}
                                                                        sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
                                                                    >
                                                                        Watch Recording
                                                                    </Button>
                                                                ) : (
                                                                    <Typography variant="caption" sx={{ color: darkMode ? '#64748B' : '#94A3B8', whiteSpace: 'nowrap' }}>
                                                                        {sess.ended_at ? `Ended ${new Date(sess.ended_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Completed'}
                                                                    </Typography>
                                                                )}
                                                                <Tooltip title="Delete Session Record">
                                                                    <IconButton
                                                                        size="small"
                                                                        onClick={() => handleDeleteOnlineSession(sess)}
                                                                        sx={{
                                                                            borderRadius: '8px',
                                                                            backgroundColor: darkMode ? 'rgba(239, 68, 68, 0.16)' : '#FEF2F2',
                                                                            color: '#DC2626',
                                                                            '&:hover': { backgroundColor: darkMode ? 'rgba(239, 68, 68, 0.28)' : '#FEE2E2' },
                                                                        }}
                                                                    >
                                                                        <DeleteIcon fontSize="small" />
                                                                    </IconButton>
                                                                </Tooltip>
                                                            </Stack>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })
                                    )}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Paper>
                </Box>
            )}

            {/* TAB 3: MCQ / QUESTION PAPERS */}
            {activeTab === 3 && (
                <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5, flexWrap: 'wrap', gap: 1.5 }}>
                        <Box>
                            <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                Class Question Papers &amp; MCQ Tests
                            </Typography>
                            <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                Upload and manage MCQ papers specific to {classInfo.class_name}
                            </Typography>
                        </Box>
                        <Button
                            variant="contained"
                            startIcon={<UploadIcon />}
                            onClick={() => setPaperDialogOpen(true)}
                            sx={{
                                borderRadius: '10px',
                                textTransform: 'none',
                                fontWeight: 700,
                                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            }}
                        >
                            Upload MCQ Paper
                        </Button>
                    </Box>

                    <Paper elevation={0} sx={{ ...cardSurfaceSx, overflow: 'hidden' }}>
                        <TableContainer>
                            <Table>
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={tableHeadCellSx}>Paper Title</TableCell>
                                        <TableCell sx={tableHeadCellSx}>File</TableCell>
                                        <TableCell sx={tableHeadCellSx}>Questions</TableCell>
                                        <TableCell sx={tableHeadCellSx}>Uploaded</TableCell>
                                        <TableCell align="center" sx={tableHeadCellSx}>Actions</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {questionPapers.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={5} align="center" sx={{ ...tableBodyCellSx, py: 6 }}>
                                                <QuizIcon sx={{ fontSize: 44, color: darkMode ? '#475569' : '#CBD5E1', mb: 1 }} />
                                                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                                    No MCQ papers uploaded for this class yet
                                                </Typography>
                                                <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                    Upload a PDF or image paper to enable MCQ speed tests for your students.
                                                </Typography>
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        questionPapers.map((paper) => (
                                            <TableRow key={paper.id} hover>
                                                <TableCell sx={tableBodyCellSx}>
                                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                        {paper.title}
                                                    </Typography>
                                                    {paper.description && (
                                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                            {paper.description}
                                                        </Typography>
                                                    )}
                                                </TableCell>
                                                <TableCell sx={tableBodyCellSx}>{paper.file_name || '-'}</TableCell>
                                                <TableCell sx={tableBodyCellSx}>
                                                    <Chip
                                                        size="small"
                                                        label={`${paper.question_count || 0} Qs`}
                                                        sx={{
                                                            fontWeight: 700,
                                                            borderRadius: '8px',
                                                            backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                                            color: 'var(--org-primary, #4F46E5)',
                                                        }}
                                                    />
                                                </TableCell>
                                                <TableCell sx={tableBodyCellSx}>
                                                    {paper.created_at ? new Date(paper.created_at).toLocaleDateString() : '-'}
                                                </TableCell>
                                                <TableCell align="center" sx={tableBodyCellSx}>
                                                    <Stack direction="row" spacing={0.75} justifyContent="center" alignItems="center">
                                                        <Button
                                                            size="small"
                                                            variant="outlined"
                                                            startIcon={<QuizIcon sx={{ fontSize: 15 }} />}
                                                            onClick={() => setPreviewPaper(paper)}
                                                            sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
                                                        >
                                                            Preview &amp; Edit
                                                        </Button>
                                                        <Tooltip title="Delete Paper">
                                                            <IconButton
                                                                size="small"
                                                                onClick={() => handleDeletePaper(paper)}
                                                                sx={{ borderRadius: '8px', backgroundColor: darkMode ? 'rgba(239, 68, 68, 0.16)' : '#FEF2F2', color: '#DC2626' }}
                                                            >
                                                                <DeleteIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    </Stack>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Paper>
                </Box>
            )}

            {/* TAB 4: ENROLLED STUDENTS */}
            {activeTab === 4 && (
                <Box>
                    <Box sx={{ ...cardSurfaceSx, p: 2.5, mb: 3 }}>
                        <Grid container spacing={2} alignItems="center">
                            <Grid item xs={12} md={9}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    placeholder="Search enrolled students by ID, name, email, or phone..."
                                    value={studentSearch}
                                    onChange={(e) => setStudentSearch(e.target.value)}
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
                            <Grid item xs={12} md={3}>
                                <Button
                                    fullWidth
                                    variant="outlined"
                                    startIcon={<DownloadIcon />}
                                    disabled={filteredStudents.length === 0}
                                    onClick={handleExportStudentsCsv}
                                    sx={{
                                        borderRadius: '10px',
                                        textTransform: 'none',
                                        fontWeight: 600,
                                        borderColor: 'var(--org-primary, #4F46E5)',
                                        color: 'var(--org-primary, #4F46E5)',
                                    }}
                                >
                                    Export CSV
                                </Button>
                            </Grid>
                        </Grid>
                    </Box>

                    <Paper elevation={0} sx={{ ...cardSurfaceSx, overflow: 'hidden' }}>
                        <TableContainer>
                            <Table>
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={tableHeadCellSx}>Student ID</TableCell>
                                        <TableCell sx={tableHeadCellSx}>Full Name</TableCell>
                                        <TableCell sx={tableHeadCellSx}>Email</TableCell>
                                        <TableCell sx={tableHeadCellSx}>Phone</TableCell>
                                        <TableCell sx={tableHeadCellSx}>Shy Attempt</TableCell>
                                        <TableCell sx={tableHeadCellSx}>Status</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {filteredStudents.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} align="center" sx={{ ...tableBodyCellSx, py: 6 }}>
                                                <PeopleIcon sx={{ fontSize: 44, color: darkMode ? '#475569' : '#CBD5E1', mb: 1 }} />
                                                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                                    No students enrolled in this class
                                                </Typography>
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredStudents.map((st) => (
                                            <TableRow key={st.id} hover>
                                                <TableCell sx={{ ...tableBodyCellSx, fontWeight: 600 }}>{st.id}</TableCell>
                                                <TableCell sx={{ ...tableBodyCellSx, fontWeight: 600 }}>{st.name}</TableCell>
                                                <TableCell sx={tableBodyCellSx}>{st.email || '-'}</TableCell>
                                                <TableCell sx={tableBodyCellSx}>{st.phone || '-'}</TableCell>
                                                <TableCell sx={tableBodyCellSx}>{st.shy_attempt || '-'}</TableCell>
                                                <TableCell sx={tableBodyCellSx}>
                                                    <Chip
                                                        size="small"
                                                        label={st.status || 'Active'}
                                                        sx={{
                                                            fontWeight: 700,
                                                            fontSize: '0.72rem',
                                                            textTransform: 'capitalize',
                                                            borderRadius: '8px',
                                                            backgroundColor: String(st.status || 'active').toLowerCase() === 'active' ? '#2E7D32' : '#DC2626',
                                                            color: '#FFFFFF',
                                                        }}
                                                    />
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Paper>
                </Box>
            )}

            {/* TAB 5: ATTENDANCE */}
            {activeTab === 5 && (
                <Box>
                    <Box sx={{ ...cardSurfaceSx, p: 2.5, mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                            <TextField
                                type="date"
                                size="small"
                                label="Session Date"
                                InputLabelProps={{ shrink: true }}
                                value={attendanceDate}
                                onChange={(e) => setAttendanceDate(e.target.value)}
                                sx={inputSx}
                            />
                            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                <Chip size="small" label={`Present: ${dayAttendanceCounts.present}`} sx={{ fontWeight: 700, backgroundColor: '#DCFCE7', color: '#166534' }} />
                                <Chip size="small" label={`Late: ${dayAttendanceCounts.late}`} sx={{ fontWeight: 700, backgroundColor: '#FEF3C7', color: '#92400E' }} />
                                <Chip size="small" label={`Absent: ${dayAttendanceCounts.absent}`} sx={{ fontWeight: 700, backgroundColor: '#FEE2E2', color: '#991B1B' }} />
                                <Chip size="small" label={`Unmarked: ${dayAttendanceCounts.unmarked}`} sx={{ fontWeight: 600 }} />
                            </Stack>
                        </Box>
                    </Box>

                    <Paper elevation={0} sx={{ ...cardSurfaceSx, overflow: 'hidden' }}>
                        {attendanceLoading ? (
                            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                                <CircularProgress />
                            </Box>
                        ) : (
                            <TableContainer>
                                <Table>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell sx={tableHeadCellSx}>Student ID</TableCell>
                                            <TableCell sx={tableHeadCellSx}>Full Name</TableCell>
                                            <TableCell sx={tableHeadCellSx}>Current Status</TableCell>
                                            <TableCell align="center" sx={tableHeadCellSx}>Mark Attendance</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {students.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={4} align="center" sx={{ ...tableBodyCellSx, py: 6 }}>
                                                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                                        No students enrolled to mark attendance
                                                    </Typography>
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            students.map((st) => {
                                                const rec = attendanceByStudentId.get(st.id);
                                                const currentStatus = String(rec?.status || '').toLowerCase();
                                                const isBusy = markingStudentId === st.id;
                                                return (
                                                    <TableRow key={st.id} hover>
                                                        <TableCell sx={{ ...tableBodyCellSx, fontWeight: 600 }}>{st.id}</TableCell>
                                                        <TableCell sx={{ ...tableBodyCellSx, fontWeight: 600 }}>{st.name}</TableCell>
                                                        <TableCell sx={tableBodyCellSx}>
                                                            {currentStatus ? (
                                                                <Chip
                                                                    size="small"
                                                                    label={currentStatus}
                                                                    sx={{
                                                                        fontWeight: 700,
                                                                        textTransform: 'capitalize',
                                                                        borderRadius: '8px',
                                                                        backgroundColor:
                                                                            currentStatus === 'present'
                                                                                ? '#2E7D32'
                                                                                : currentStatus === 'late'
                                                                                    ? '#D97706'
                                                                                    : '#DC2626',
                                                                        color: '#FFFFFF',
                                                                    }}
                                                                />
                                                            ) : (
                                                                <Chip size="small" label="Not marked" variant="outlined" sx={{ borderRadius: '8px' }} />
                                                            )}
                                                        </TableCell>
                                                        <TableCell align="center" sx={tableBodyCellSx}>
                                                            <Stack direction="row" spacing={1} justifyContent="center">
                                                                <Button
                                                                    size="small"
                                                                    disabled={isBusy}
                                                                    variant={currentStatus === 'present' ? 'contained' : 'outlined'}
                                                                    color="success"
                                                                    startIcon={<PresentIcon fontSize="small" />}
                                                                    onClick={() => handleMarkStudentAttendance(st.id, 'present')}
                                                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600 }}
                                                                >
                                                                    Present
                                                                </Button>
                                                                <Button
                                                                    size="small"
                                                                    disabled={isBusy}
                                                                    variant={currentStatus === 'late' ? 'contained' : 'outlined'}
                                                                    color="warning"
                                                                    startIcon={<LateIcon fontSize="small" />}
                                                                    onClick={() => handleMarkStudentAttendance(st.id, 'late')}
                                                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600 }}
                                                                >
                                                                    Late
                                                                </Button>
                                                                <Button
                                                                    size="small"
                                                                    disabled={isBusy}
                                                                    variant={currentStatus === 'absent' ? 'contained' : 'outlined'}
                                                                    color="error"
                                                                    startIcon={<AbsentIcon fontSize="small" />}
                                                                    onClick={() => handleMarkStudentAttendance(st.id, 'absent')}
                                                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600 }}
                                                                >
                                                                    Absent
                                                                </Button>
                                                            </Stack>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })
                                        )}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        )}
                    </Paper>
                </Box>
            )}

            {/* Secondary Option: Start Third-Party Meeting Link Dialog */}
            <Dialog open={sessionDialogOpen} onClose={() => setSessionDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <OpenLinkIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                        Third-Party Meeting Link (Secondary Option)
                    </Box>
                    <IconButton size="small" onClick={() => setSessionDialogOpen(false)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ pt: 2.5 }}>
                    <Stack spacing={2}>
                        <Alert severity="info" sx={{ borderRadius: '10px' }}>
                            Use this only if you prefer an external tool (Zoom / Google Meet / Jitsi). For in-app live streaming with camera &amp; mic preview, use the default <strong>Built-in Live Stream Studio</strong>.
                        </Alert>
                        <TextField
                            fullWidth
                            size="small"
                            label="Session Title / Topic *"
                            value={sessionForm.title}
                            onChange={(e) => setSessionForm((p) => ({ ...p, title: e.target.value }))}
                            sx={inputSx}
                        />
                        <FormControl fullWidth size="small" sx={inputSx}>
                            <InputLabel>Third-Party Platform</InputLabel>
                            <Select
                                value={sessionForm.provider}
                                label="Third-Party Platform"
                                onChange={(e) => setSessionForm((p) => ({ ...p, provider: e.target.value }))}
                            >
                                <MenuItem value="zoom">Zoom Meeting Link</MenuItem>
                                <MenuItem value="google_meet">Google Meet Link</MenuItem>
                                <MenuItem value="jitsi">Jitsi Meet Room (Auto-generated Link)</MenuItem>
                                <MenuItem value="custom">Other / Custom Meeting URL</MenuItem>
                            </Select>
                        </FormControl>

                        <TextField
                            fullWidth
                            size="small"
                            label={sessionForm.provider === 'jitsi' ? 'Custom Jitsi URL (Optional)' : 'Meeting URL *'}
                            placeholder={
                                sessionForm.provider === 'zoom'
                                    ? 'https://zoom.us/j/1234567890'
                                    : sessionForm.provider === 'google_meet'
                                        ? 'https://meet.google.com/abc-defg-hij'
                                        : 'Leave blank to auto-generate Jitsi room'
                            }
                            value={sessionForm.meeting_url}
                            onChange={(e) => setSessionForm((p) => ({ ...p, meeting_url: e.target.value }))}
                            sx={inputSx}
                        />

                        {sessionForm.provider !== 'jitsi' && (
                            <Grid container spacing={2}>
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label="Meeting ID (Optional)"
                                        value={sessionForm.meeting_code}
                                        onChange={(e) => setSessionForm((p) => ({ ...p, meeting_code: e.target.value }))}
                                        sx={inputSx}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label="Passcode (Optional)"
                                        value={sessionForm.passcode}
                                        onChange={(e) => setSessionForm((p) => ({ ...p, passcode: e.target.value }))}
                                        sx={inputSx}
                                    />
                                </Grid>
                            </Grid>
                        )}

                        <TextField
                            fullWidth
                            size="small"
                            multiline
                            rows={2}
                            label="Instructions / Notes for Students (Optional)"
                            placeholder="e.g., Please keep your past paper booklet ready..."
                            value={sessionForm.notes}
                            onChange={(e) => setSessionForm((p) => ({ ...p, notes: e.target.value }))}
                            sx={inputSx}
                        />

                        <FormControlLabel
                            control={
                                <Switch
                                    checked={sessionForm.notify_students}
                                    onChange={(e) => setSessionForm((p) => ({ ...p, notify_students: e.target.checked }))}
                                />
                            }
                            label="Notify all enrolled students immediately"
                        />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5 }}>
                    <Button onClick={() => setSessionDialogOpen(false)} sx={{ textTransform: 'none', fontWeight: 600 }}>
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        disabled={startingSession}
                        startIcon={<OpenLinkIcon />}
                        onClick={handleStartOnlineSession}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                        }}
                    >
                        {startingSession ? 'Starting...' : 'Share External Session'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Create / Edit LMS Section Dialog (Topic + Date) */}
            <Dialog open={sectionDialogOpen} onClose={() => setSectionDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
                    {editingSection ? 'Edit Section (Topic & Date)' : 'Create New LMS Section'}
                    <IconButton size="small" onClick={() => setSectionDialogOpen(false)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ pt: 2.5 }}>
                    <Stack spacing={2}>
                        <TextField
                            fullWidth
                            size="small"
                            label="Topic Title *"
                            placeholder="e.g., Week 01 — Differentiation Basics"
                            value={sectionForm.topic}
                            onChange={(e) => setSectionForm((p) => ({ ...p, topic: e.target.value }))}
                            sx={inputSx}
                        />
                        <TextField
                            fullWidth
                            size="small"
                            type="date"
                            label="Session / Lesson Date"
                            InputLabelProps={{ shrink: true }}
                            value={sectionForm.section_date}
                            onChange={(e) => setSectionForm((p) => ({ ...p, section_date: e.target.value }))}
                            sx={inputSx}
                        />
                        <TextField
                            fullWidth
                            size="small"
                            multiline
                            rows={2}
                            label="Section Summary (Optional)"
                            placeholder="Brief note about what students will learn in this topic..."
                            value={sectionForm.description}
                            onChange={(e) => setSectionForm((p) => ({ ...p, description: e.target.value }))}
                            sx={inputSx}
                        />
                        <TextField
                            fullWidth
                            size="small"
                            type="number"
                            inputProps={{ min: 0, step: 50 }}
                            label="Section Bundle Price (LKR)"
                            helperText="Students can buy this entire section (all notes, PDFs & videos inside) at this price after Sub-Admin approval."
                            value={sectionForm.price ?? '0'}
                            onChange={(e) => setSectionForm((p) => ({ ...p, price: e.target.value }))}
                            sx={inputSx}
                        />
                        <Grid container spacing={1.5}>
                            <Grid item xs={12} sm={6}>
                                <FormControl fullWidth size="small" sx={inputSx}>
                                    <InputLabel>Online Students (After Purchase)</InputLabel>
                                    <Select
                                        value={sectionForm.online_access_mode || 'class_default'}
                                        label="Online Students (After Purchase)"
                                        onChange={(e) => setSectionForm((p) => ({ ...p, online_access_mode: e.target.value }))}
                                    >
                                        <MenuItem value="class_default">
                                            Class Default ({(classInfo?.online_material_access || 'download') === 'download' ? 'View & Download' : (classInfo?.online_material_access || 'download') === 'view' ? 'View Only' : 'Disabled'})
                                        </MenuItem>
                                        <MenuItem value="download">View &amp; Download</MenuItem>
                                        <MenuItem value="view">View Only</MenuItem>
                                        <MenuItem value="none">Disabled (No View / Download)</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid item xs={12} sm={6}>
                                <FormControl fullWidth size="small" sx={inputSx}>
                                    <InputLabel>Physical Students (After Purchase)</InputLabel>
                                    <Select
                                        value={sectionForm.physical_access_mode || 'class_default'}
                                        label="Physical Students (After Purchase)"
                                        onChange={(e) => setSectionForm((p) => ({ ...p, physical_access_mode: e.target.value }))}
                                    >
                                        <MenuItem value="class_default">
                                            Class Default ({(classInfo?.physical_material_access || 'view') === 'download' ? 'View & Download' : (classInfo?.physical_material_access || 'view') === 'view' ? 'View Only' : 'Disabled'})
                                        </MenuItem>
                                        <MenuItem value="view">View Only</MenuItem>
                                        <MenuItem value="download">View &amp; Download</MenuItem>
                                        <MenuItem value="none">Disabled (No View / Download)</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                        </Grid>
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5 }}>
                    <Button onClick={() => setSectionDialogOpen(false)} sx={{ textTransform: 'none', fontWeight: 600 }}>
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        disabled={savingSection}
                        onClick={handleSaveSection}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                        }}
                    >
                        {savingSection ? 'Saving...' : editingSection ? 'Update Section' : 'Create Section'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Upload Material Dialog */}
            <Dialog open={uploadDialogOpen} onClose={() => setUploadDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
                    Upload Learning Material
                    <IconButton size="small" onClick={() => setUploadDialogOpen(false)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ pt: 2.5 }}>
                    <Stack spacing={2}>
                        <FormControl fullWidth size="small" sx={inputSx}>
                            <InputLabel>Assign to Section (Optional)</InputLabel>
                            <Select
                                value={uploadForm.section_id}
                                label="Assign to Section (Optional)"
                                onChange={(e) => {
                                    const val = e.target.value;
                                    const matched = sections.find((s) => String(s.id) === String(val));
                                    setUploadForm((p) => ({
                                        ...p,
                                        section_id: val,
                                        topic: matched ? matched.topic : p.topic,
                                        material_date: matched?.section_date ? matched.section_date : p.material_date,
                                    }));
                                }}
                            >
                                <MenuItem value="">
                                    <em>Custom Topic / Date below</em>
                                </MenuItem>
                                {sections.map((sec) => (
                                    <MenuItem key={sec.id} value={String(sec.id)}>
                                        {sec.section_date ? `${formatLmsDate(sec.section_date)} — ` : ''}
                                        {sec.topic}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <Grid container spacing={2}>
                            <Grid item xs={12} sm={7}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    label="Topic"
                                    placeholder="e.g., Differentiation Basics"
                                    value={uploadForm.topic}
                                    onChange={(e) => setUploadForm((p) => ({ ...p, topic: e.target.value }))}
                                    sx={inputSx}
                                />
                            </Grid>
                            <Grid item xs={12} sm={5}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    type="date"
                                    label="Date"
                                    InputLabelProps={{ shrink: true }}
                                    value={uploadForm.material_date}
                                    onChange={(e) => setUploadForm((p) => ({ ...p, material_date: e.target.value }))}
                                    sx={inputSx}
                                />
                            </Grid>
                        </Grid>
                        <TextField
                            fullWidth
                            size="small"
                            label="Material Title *"
                            value={uploadForm.title}
                            onChange={(e) => setUploadForm((p) => ({ ...p, title: e.target.value }))}
                            sx={inputSx}
                        />
                        <FormControl fullWidth size="small" sx={inputSx}>
                            <InputLabel>Material Type</InputLabel>
                            <Select
                                value={uploadForm.material_type}
                                label="Material Type"
                                onChange={(e) => setUploadForm((p) => ({ ...p, material_type: e.target.value }))}
                            >
                                <MenuItem value="notes">Lecture Notes</MenuItem>
                                <MenuItem value="video">Video Lesson</MenuItem>
                                <MenuItem value="assignment">Assignment / Tute</MenuItem>
                                <MenuItem value="paper">Past Paper</MenuItem>
                                <MenuItem value="quiz">Quiz</MenuItem>
                                <MenuItem value="other">Other</MenuItem>
                            </Select>
                        </FormControl>
                        <TextField
                            fullWidth
                            size="small"
                            type="number"
                            inputProps={{ min: 0, step: 50 }}
                            label="Material Price (LKR)"
                            helperText="Students submit a purchase request for Sub-Admin review (0 = included / slip optional)."
                            value={uploadForm.price ?? '0'}
                            onChange={(e) => setUploadForm((p) => ({ ...p, price: e.target.value }))}
                            sx={inputSx}
                        />
                        <Grid container spacing={1.5}>
                            <Grid item xs={12} sm={6}>
                                <FormControl fullWidth size="small" sx={inputSx}>
                                    <InputLabel>Online Students (After Purchase)</InputLabel>
                                    <Select
                                        value={uploadForm.online_access_mode || 'class_default'}
                                        label="Online Students (After Purchase)"
                                        onChange={(e) => setUploadForm((p) => ({ ...p, online_access_mode: e.target.value }))}
                                    >
                                        <MenuItem value="class_default">
                                            Class Default ({(classInfo?.online_material_access || 'download') === 'download' ? 'View & Download' : (classInfo?.online_material_access || 'download') === 'view' ? 'View Only' : 'Disabled'})
                                        </MenuItem>
                                        <MenuItem value="download">View &amp; Download</MenuItem>
                                        <MenuItem value="view">View Only</MenuItem>
                                        <MenuItem value="none">Disabled (No View / Download)</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid item xs={12} sm={6}>
                                <FormControl fullWidth size="small" sx={inputSx}>
                                    <InputLabel>Physical Students (After Purchase)</InputLabel>
                                    <Select
                                        value={uploadForm.physical_access_mode || 'class_default'}
                                        label="Physical Students (After Purchase)"
                                        onChange={(e) => setUploadForm((p) => ({ ...p, physical_access_mode: e.target.value }))}
                                    >
                                        <MenuItem value="class_default">
                                            Class Default ({(classInfo?.physical_material_access || 'view') === 'download' ? 'View & Download' : (classInfo?.physical_material_access || 'view') === 'view' ? 'View Only' : 'Disabled'})
                                        </MenuItem>
                                        <MenuItem value="view">View Only</MenuItem>
                                        <MenuItem value="download">View &amp; Download</MenuItem>
                                        <MenuItem value="none">Disabled (No View / Download)</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                        </Grid>
                        <TextField
                            fullWidth
                            size="small"
                            multiline
                            rows={3}
                            label="Description"
                            value={uploadForm.description}
                            onChange={(e) => setUploadForm((p) => ({ ...p, description: e.target.value }))}
                            sx={inputSx}
                        />
                        <Box>
                            <Typography variant="caption" sx={{ fontWeight: 700, color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mb: 0.75 }}>
                                COVER IMAGE (OPTIONAL)
                            </Typography>
                            {uploadForm.cover_image_preview && (
                                <Box
                                    sx={{
                                        mb: 1.25,
                                        height: 120,
                                        borderRadius: '10px',
                                        overflow: 'hidden',
                                        border: '1px solid var(--org-card-border, #E2E8F0)',
                                        background: `url(${uploadForm.cover_image_preview}) center/cover no-repeat`,
                                    }}
                                />
                            )}
                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                <Button variant="outlined" component="label" size="small" startIcon={<ImageIcon />} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}>
                                    {uploadForm.cover_image_file ? 'Change Cover Image' : 'Upload Cover Image'}
                                    <input
                                        type="file"
                                        accept="image/*"
                                        hidden
                                        onChange={(e) => {
                                            const img = e.target.files?.[0] || null;
                                            if (!img) return;
                                            const previewUrl = URL.createObjectURL(img);
                                            setUploadForm((p) => ({ ...p, cover_image_file: img, cover_image_preview: previewUrl }));
                                        }}
                                    />
                                </Button>
                                {uploadForm.cover_image_file && (
                                    <Button
                                        size="small"
                                        color="error"
                                        onClick={() => setUploadForm((p) => ({ ...p, cover_image_file: null, cover_image_preview: '' }))}
                                        sx={{ textTransform: 'none', fontWeight: 600 }}
                                    >
                                        Remove
                                    </Button>
                                )}
                            </Stack>
                        </Box>
                        <Box>
                            <Typography variant="caption" sx={{ fontWeight: 700, color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mb: 0.75 }}>
                                MATERIAL FILE
                            </Typography>
                            <Button variant="outlined" component="label" startIcon={<UploadIcon />} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}>
                                {uploadForm.file ? uploadForm.file.name : 'Choose File (PDF, Doc, Video, Image)'}
                                <input
                                    type="file"
                                    hidden
                                    onChange={(e) => setUploadForm((p) => ({ ...p, file: e.target.files?.[0] || null }))}
                                />
                            </Button>
                        </Box>
                        <FormControlLabel
                            control={
                                <Switch
                                    checked={uploadForm.is_public}
                                    onChange={(e) => setUploadForm((p) => ({ ...p, is_public: e.target.checked }))}
                                />
                            }
                            label="Visible to enrolled students immediately"
                        />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5 }}>
                    <Button onClick={() => setUploadDialogOpen(false)} sx={{ textTransform: 'none', fontWeight: 600 }}>
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        disabled={uploadingMaterial}
                        onClick={handleUploadMaterial}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                        }}
                    >
                        {uploadingMaterial ? 'Uploading...' : 'Upload Material'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Edit Material Dialog */}
            <Dialog open={Boolean(editMaterial)} onClose={() => setEditMaterial(null)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
                    Edit Learning Material
                    <IconButton size="small" onClick={() => setEditMaterial(null)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                {editMaterial && (
                    <DialogContent sx={{ pt: 2.5 }}>
                        <Stack spacing={2}>
                            <FormControl fullWidth size="small" sx={inputSx}>
                                <InputLabel>Section</InputLabel>
                                <Select
                                    value={editMaterial.section_id || ''}
                                    label="Section"
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        const matched = sections.find((s) => String(s.id) === String(val));
                                        setEditMaterial((p) => ({
                                            ...p,
                                            section_id: val,
                                            topic: matched ? matched.topic : p.topic,
                                            material_date: matched?.section_date ? matched.section_date : p.material_date,
                                        }));
                                    }}
                                >
                                    <MenuItem value="">
                                        <em>No linked section (use custom Topic / Date)</em>
                                    </MenuItem>
                                    {sections.map((sec) => (
                                        <MenuItem key={sec.id} value={String(sec.id)}>
                                            {sec.section_date ? `${formatLmsDate(sec.section_date)} — ` : ''}
                                            {sec.topic}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                            <Grid container spacing={2}>
                                <Grid item xs={12} sm={7}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label="Topic"
                                        value={editMaterial.topic || ''}
                                        onChange={(e) => setEditMaterial((p) => ({ ...p, topic: e.target.value }))}
                                        sx={inputSx}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={5}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="date"
                                        label="Date"
                                        InputLabelProps={{ shrink: true }}
                                        value={editMaterial.material_date || ''}
                                        onChange={(e) => setEditMaterial((p) => ({ ...p, material_date: e.target.value }))}
                                        sx={inputSx}
                                    />
                                </Grid>
                            </Grid>
                            <TextField
                                fullWidth
                                size="small"
                                label="Material Title *"
                                value={editMaterial.title || ''}
                                onChange={(e) => setEditMaterial((p) => ({ ...p, title: e.target.value }))}
                                sx={inputSx}
                            />
                            <TextField
                                fullWidth
                                size="small"
                                type="number"
                                inputProps={{ min: 0, step: 50 }}
                                label="Material Price (LKR)"
                                value={editMaterial.price ?? 0}
                                onChange={(e) => setEditMaterial((p) => ({ ...p, price: e.target.value }))}
                                sx={inputSx}
                            />
                            <Grid container spacing={1.5}>
                                <Grid item xs={12} sm={6}>
                                    <FormControl fullWidth size="small" sx={inputSx}>
                                        <InputLabel>Online Students (After Purchase)</InputLabel>
                                        <Select
                                            value={editMaterial.online_access_mode || 'class_default'}
                                            label="Online Students (After Purchase)"
                                            onChange={(e) => setEditMaterial((p) => ({ ...p, online_access_mode: e.target.value }))}
                                        >
                                            <MenuItem value="class_default">
                                                Class Default ({(classInfo?.online_material_access || 'download') === 'download' ? 'View & Download' : (classInfo?.online_material_access || 'download') === 'view' ? 'View Only' : 'Disabled'})
                                            </MenuItem>
                                            <MenuItem value="download">View &amp; Download</MenuItem>
                                            <MenuItem value="view">View Only</MenuItem>
                                            <MenuItem value="none">Disabled (No View / Download)</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <FormControl fullWidth size="small" sx={inputSx}>
                                        <InputLabel>Physical Students (After Purchase)</InputLabel>
                                        <Select
                                            value={editMaterial.physical_access_mode || 'class_default'}
                                            label="Physical Students (After Purchase)"
                                            onChange={(e) => setEditMaterial((p) => ({ ...p, physical_access_mode: e.target.value }))}
                                        >
                                            <MenuItem value="class_default">
                                                Class Default ({(classInfo?.physical_material_access || 'view') === 'download' ? 'View & Download' : (classInfo?.physical_material_access || 'view') === 'view' ? 'View Only' : 'Disabled'})
                                            </MenuItem>
                                            <MenuItem value="view">View Only</MenuItem>
                                            <MenuItem value="download">View &amp; Download</MenuItem>
                                            <MenuItem value="none">Disabled (No View / Download)</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                            </Grid>
                            <FormControl fullWidth size="small" sx={inputSx}>
                                <InputLabel>Material Type</InputLabel>
                                <Select
                                    value={editMaterial.material_type || 'notes'}
                                    label="Material Type"
                                    onChange={(e) => setEditMaterial((p) => ({ ...p, material_type: e.target.value }))}
                                >
                                    <MenuItem value="notes">Lecture Notes</MenuItem>
                                    <MenuItem value="video">Video Lesson</MenuItem>
                                    <MenuItem value="assignment">Assignment / Tute</MenuItem>
                                    <MenuItem value="paper">Past Paper</MenuItem>
                                    <MenuItem value="quiz">Quiz</MenuItem>
                                    <MenuItem value="other">Other</MenuItem>
                                </Select>
                            </FormControl>
                            <TextField
                                fullWidth
                                size="small"
                                multiline
                                rows={3}
                                label="Description"
                                value={editMaterial.description || ''}
                                onChange={(e) => setEditMaterial((p) => ({ ...p, description: e.target.value }))}
                                sx={inputSx}
                            />
                            <Box>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mb: 0.75 }}>
                                    COVER IMAGE (OPTIONAL)
                                </Typography>
                                {(editMaterial.new_cover_preview || (!editMaterial.remove_cover_image && editMaterial.cover_image)) && (
                                    <Box
                                        sx={{
                                            mb: 1.25,
                                            height: 120,
                                            borderRadius: '10px',
                                            overflow: 'hidden',
                                            border: '1px solid var(--org-card-border, #E2E8F0)',
                                            background: `url(${editMaterial.new_cover_preview || resolveCoverImageUrl(editMaterial.cover_image)}) center/cover no-repeat`,
                                        }}
                                    />
                                )}
                                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                    <Button variant="outlined" component="label" size="small" startIcon={<ImageIcon />} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}>
                                        {editMaterial.new_cover_preview || (!editMaterial.remove_cover_image && editMaterial.cover_image)
                                            ? 'Change Cover Image'
                                            : 'Upload Cover Image'}
                                        <input
                                            type="file"
                                            accept="image/*"
                                            hidden
                                            onChange={(e) => {
                                                const img = e.target.files?.[0] || null;
                                                if (!img) return;
                                                const previewUrl = URL.createObjectURL(img);
                                                setEditMaterial((p) => ({
                                                    ...p,
                                                    new_cover_file: img,
                                                    new_cover_preview: previewUrl,
                                                    remove_cover_image: false,
                                                }));
                                            }}
                                        />
                                    </Button>
                                    {(editMaterial.new_cover_preview || (!editMaterial.remove_cover_image && editMaterial.cover_image)) && (
                                        <Button
                                            size="small"
                                            color="error"
                                            onClick={() =>
                                                setEditMaterial((p) => ({
                                                    ...p,
                                                    new_cover_file: null,
                                                    new_cover_preview: '',
                                                    remove_cover_image: true,
                                                }))
                                            }
                                            sx={{ textTransform: 'none', fontWeight: 600 }}
                                        >
                                            Remove Cover
                                        </Button>
                                    )}
                                </Stack>
                            </Box>
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={Boolean(editMaterial.is_public)}
                                        onChange={(e) => setEditMaterial((p) => ({ ...p, is_public: e.target.checked }))}
                                    />
                                }
                                label="Visible to enrolled students"
                            />
                        </Stack>
                    </DialogContent>
                )}
                <DialogActions sx={{ px: 3, pb: 2.5 }}>
                    <Button onClick={() => setEditMaterial(null)} sx={{ textTransform: 'none', fontWeight: 600 }}>
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        disabled={savingEdit}
                        onClick={handleSaveMaterialEdit}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                        }}
                    >
                        {savingEdit ? 'Saving...' : 'Save Changes'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Upload MCQ Question Paper Dialog (Sinhala / English Sri Lankan A/L + AI Extraction) */}
            <Dialog
                open={paperDialogOpen}
                onClose={() => !uploadingPaper && setPaperDialogOpen(false)}
                maxWidth="md"
                fullWidth
                PaperProps={{ sx: { borderRadius: '16px' } }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
                    Upload A/L MCQ Question Paper
                    <IconButton size="small" disabled={uploadingPaper} onClick={() => setPaperDialogOpen(false)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ pt: 2.5 }}>
                    {uploadingPaper && (
                        <Paper
                            elevation={0}
                            sx={{
                                p: 2,
                                mb: 2.5,
                                borderRadius: '12px',
                                backgroundColor: darkMode ? 'rgba(79,70,229,0.14)' : '#EEF2FF',
                                border: '1px solid rgba(79,70,229,0.35)',
                            }}
                        >
                            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.25 }}>
                                <CircularProgress size={22} sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                                <Box>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: darkMode ? '#E0E7FF' : '#312E81' }}>
                                        Processing Your Question Paper...
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: darkMode ? '#C7D2FE' : '#4338CA' }}>
                                        Extracting questions &amp; diagrams, cleaning watermarks, and digitizing Sinhala/English options. Please wait...
                                    </Typography>
                                </Box>
                            </Stack>
                            <LinearProgress sx={{ borderRadius: 4, height: 6 }} />
                        </Paper>
                    )}
                    <Stack spacing={2} sx={{ opacity: uploadingPaper ? 0.55 : 1, pointerEvents: uploadingPaper ? 'none' : 'auto' }}>
                        <TextField
                            fullWidth
                            size="small"
                            label="Paper Title *"
                            placeholder="e.g., 2026 A/L Physics MCQ Paper 01 (Sinhala)"
                            value={paperForm.title}
                            onChange={(e) => setPaperForm((p) => ({ ...p, title: e.target.value }))}
                            sx={inputSx}
                        />
                        <Grid container spacing={1.5}>
                            <Grid item xs={12} sm={7}>
                                <FormControl fullWidth size="small" sx={inputSx}>
                                    <InputLabel>Paper Medium / Language</InputLabel>
                                    <Select
                                        value={paperForm.language}
                                        label="Paper Medium / Language"
                                        onChange={(e) => setPaperForm((p) => ({ ...p, language: e.target.value }))}
                                    >
                                        <MenuItem value="sinhala">Sinhala Medium (සිංහල)</MenuItem>
                                        <MenuItem value="english">English Medium</MenuItem>
                                        <MenuItem value="mixed">Bilingual (Sinhala + English)</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid item xs={12} sm={5}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    type="number"
                                    label="MCQ Count (if scanned)"
                                    value={paperForm.question_count}
                                    onChange={(e) => setPaperForm((p) => ({ ...p, question_count: e.target.value }))}
                                    inputProps={{ min: 5, max: 100 }}
                                    sx={inputSx}
                                />
                            </Grid>
                        </Grid>
                        <AnswerKeySheetEditor
                            value={paperForm.answer_key}
                            onChange={(nextKey) => setPaperForm((p) => ({ ...p, answer_key: nextKey }))}
                            questionCount={paperForm.question_count}
                            darkMode={darkMode}
                        />
                        <TextField
                            fullWidth
                            size="small"
                            multiline
                            rows={2}
                            label="Description (Optional)"
                            value={paperForm.description}
                            onChange={(e) => setPaperForm((p) => ({ ...p, description: e.target.value }))}
                            sx={inputSx}
                        />
                        <Box>
                            <Button variant="outlined" component="label" startIcon={<UploadIcon />} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}>
                                {paperForm.file ? paperForm.file.name : 'Choose Sinhala / English MCQ PDF or Image *'}
                                <input
                                    type="file"
                                    accept=".pdf,image/*"
                                    hidden
                                    onChange={(e) => setPaperForm((p) => ({ ...p, file: e.target.files?.[0] || null }))}
                                />
                            </Button>
                        </Box>
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5 }}>
                    <Button disabled={uploadingPaper} onClick={() => setPaperDialogOpen(false)} sx={{ textTransform: 'none', fontWeight: 600 }}>
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        disabled={uploadingPaper}
                        startIcon={uploadingPaper ? <CircularProgress size={16} color="inherit" /> : <UploadIcon />}
                        onClick={handleUploadPaper}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                        }}
                    >
                        {uploadingPaper ? 'Extracting Questions...' : 'Upload & Extract Questions'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Split-Screen AI MCQ Preview, Answer Key & Training Studio */}
            <McqPaperPreviewEditor
                open={Boolean(previewPaper)}
                paper={previewPaper}
                darkMode={darkMode}
                onClose={() => setPreviewPaper(null)}
                onSaved={() => fetchLmsOverview()}
                onToast={showToast}
            />

            {/* Online Student Material Orders & Delivery Tracking Updater */}
            <MaterialOrdersManagerDialog
                open={materialOrdersOpen}
                onClose={() => setMaterialOrdersOpen(false)}
                classId={classId}
                onToast={showToast}
            />

            {/* Built-in Live Recording Playback Modal (Host) */}
            <Dialog
                open={Boolean(recordingPreview)}
                onClose={() => setRecordingPreview(null)}
                maxWidth="md"
                fullWidth
                PaperProps={{ sx: { borderRadius: '16px' } }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <VideoIcon sx={{ color: '#059669' }} />
                        {recordingPreview?.title || 'Recorded Live Class'}
                    </Box>
                    <IconButton size="small" onClick={() => setRecordingPreview(null)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ p: 2.5 }}>
                    {recordingPreview?.recording_url && (
                        <Box sx={{ borderRadius: '12px', overflow: 'hidden', backgroundColor: '#000000' }}>
                            <video
                                src={resolveCoverImageUrl(recordingPreview.recording_url)}
                                controls
                                controlsList="nodownload"
                                disablePictureInPicture
                                onContextMenu={(e) => e.preventDefault()}
                                style={{ width: '100%', maxHeight: 500, display: 'block' }}
                            />
                        </Box>
                    )}
                    <Typography variant="caption" sx={{ display: 'block', mt: 1.5, color: darkMode ? '#94A3B8' : '#64748B' }}>
                        This recording is automatically published under <strong>Materials → Recorded Live Classes</strong> with watermarked, download-protected playback for enrolled students.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button variant="contained" onClick={() => setRecordingPreview(null)} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}>
                        Close
                    </Button>
                </DialogActions>
            </Dialog>

            {/* View-Only Material Preview Modal (No Download) */}
            <Dialog
                open={Boolean(materialPreview)}
                onClose={closeMaterialPreview}
                maxWidth="md"
                fullWidth
                PaperProps={{ sx: { borderRadius: '16px' } }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                        <ViewIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }} noWrap>
                            {materialPreview?.title || 'View Material'}
                        </Typography>
                        <Chip size="small" label="View Only" variant="outlined" sx={{ fontWeight: 700, fontSize: '0.7rem' }} />
                    </Box>
                    <IconButton size="small" onClick={closeMaterialPreview}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ p: 2.5 }} onContextMenu={(e) => e.preventDefault()}>
                    {materialPreviewLoading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 8 }}>
                            <CircularProgress />
                        </Box>
                    ) : materialPreviewUrl && materialPreviewMime.includes('pdf') ? (
                        <iframe
                            src={`${materialPreviewUrl}#toolbar=0&navpanes=0`}
                            title={materialPreview?.title || 'Material Preview'}
                            width="100%"
                            height="560px"
                            style={{ border: 0, borderRadius: 10, display: 'block' }}
                        />
                    ) : materialPreviewUrl && materialPreviewMime.startsWith('image/') ? (
                        <Box sx={{ textAlign: 'center' }}>
                            <img
                                src={materialPreviewUrl}
                                alt={materialPreview?.title || 'Material'}
                                draggable={false}
                                onContextMenu={(e) => e.preventDefault()}
                                style={{ maxWidth: '100%', maxHeight: 540, borderRadius: 10 }}
                            />
                        </Box>
                    ) : materialPreviewUrl && materialPreviewMime.startsWith('video/') ? (
                        <Box sx={{ borderRadius: '12px', overflow: 'hidden', backgroundColor: '#000000' }}>
                            <video
                                src={materialPreviewUrl}
                                controls
                                controlsList="nodownload"
                                disablePictureInPicture
                                onContextMenu={(e) => e.preventDefault()}
                                style={{ width: '100%', maxHeight: 500, display: 'block' }}
                            />
                        </Box>
                    ) : (
                        <Box sx={{ textAlign: 'center', py: 6 }}>
                            <Typography variant="body1" sx={{ fontWeight: 600, mb: 0.75 }}>
                                Inline preview is not supported for this file format ({materialPreview?.file_name || materialPreviewMime || 'unknown'}).
                            </Typography>
                            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                Materials are view-only — downloading is disabled.
                            </Typography>
                        </Box>
                    )}
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button variant="contained" onClick={closeMaterialPreview} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}>
                        Close
                    </Button>
                </DialogActions>
            </Dialog>

            {/* User-Friendly In-App Confirmation Dialog */}
            <Dialog
                open={confirmModal.open}
                onClose={closeConfirmModal}
                maxWidth="xs"
                fullWidth
                PaperProps={{
                    sx: {
                        borderRadius: '18px',
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                        p: 0.5,
                    },
                }}
            >
                <DialogContent sx={{ pt: 3, pb: 2, textAlign: 'center' }}>
                    <Avatar
                        sx={{
                            width: 56,
                            height: 56,
                            mx: 'auto',
                            mb: 2,
                            borderRadius: '16px',
                            backgroundColor: darkMode ? 'rgba(239, 68, 68, 0.16)' : '#FEF2F2',
                            color: '#DC2626',
                        }}
                    >
                        {confirmModal.kind === 'end_session' ? (
                            <EndSessionIcon sx={{ fontSize: 30 }} />
                        ) : (
                            <DeleteIcon sx={{ fontSize: 28 }} />
                        )}
                    </Avatar>
                    <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A', mb: 1 }}>
                        {confirmModal.title}
                    </Typography>
                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', lineHeight: 1.6 }}>
                        {confirmModal.description}
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5, pt: 1, justifyContent: 'center', gap: 1.25 }}>
                    <Button
                        variant="outlined"
                        disabled={confirmModal.loading}
                        onClick={closeConfirmModal}
                        sx={{
                            flex: 1,
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            py: 1,
                            whiteSpace: 'nowrap',
                            borderColor: darkMode ? 'rgba(148,163,184,0.35)' : '#CBD5E1',
                            color: darkMode ? '#E2E8F0' : '#475569',
                        }}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        color={confirmModal.confirmColor || 'error'}
                        disabled={confirmModal.loading}
                        onClick={runConfirmedAction}
                        sx={{
                            flex: 1,
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            py: 1,
                            whiteSpace: 'nowrap',
                            boxShadow: '0 4px 12px rgba(220, 38, 38, 0.28)',
                        }}
                    >
                        {confirmModal.loading ? 'Please wait...' : confirmModal.confirmLabel}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default ClassLMS;
