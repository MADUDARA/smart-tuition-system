import React, { useState, useCallback, forwardRef, useImperativeHandle } from 'react';
import {
    Box,
    Card,
    CardContent,
    Typography,
    TextField,
    Button,
    Grid,
    Chip,
    Avatar,
    Divider,
    Switch,
    Select,
    MenuItem,
    FormControl,
    InputLabel,
    Stack,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    CircularProgress,
    Alert,
    Tooltip,
} from '@mui/material';
import {
    FolderOpen as FolderOpenIcon,
    Folder as FolderIcon,
    CreateNewFolder as CreateNewFolderIcon,
    ArrowUpward as ArrowUpwardIcon,
    RestartAlt as ResetIcon,
    Save as SaveIcon,
    Videocam as LiveStudioIcon,
    Quiz as QuestionPaperIcon,
    CloudDone as StorageIcon,
    Clear as ClearIcon,
    CheckCircle as CheckCircleIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import {
    DEFAULT_TEACHER_ADMIN_PREFS,
    getStoredAuthToken,
    getStoredAuthUser,
    getTeacherAdminSettings,
    saveTeacherAdminSettings,
    resetTeacherAdminSettings,
    sanitizeRelativeFolderPath,
    resolveRecordingSavePath,
} from '../utils/teacherAdminPreferences';

const API_BASE_URL = 'http://localhost:5000';

const TeacherAdminSettingsPanel = forwardRef(({ onNotify }, ref) => {
    const { darkMode } = useThemeContext();
    const currentUser = getStoredAuthUser();
    const isTeacherRole = currentUser?.role === 'teacher';
    const userId = currentUser?.id || currentUser?.userId;

    const [prefs, setPrefs] = useState(() => getTeacherAdminSettings(userId));
    const [saving, setSaving] = useState(false);

    // Server folder browser modal state
    const [folderDialogOpen, setFolderDialogOpen] = useState(false);
    const [folderBrowserPath, setFolderBrowserPath] = useState('');
    const [folderBrowserItems, setFolderBrowserItems] = useState([]);
    const [folderBrowserLoading, setFolderBrowserLoading] = useState(false);
    const [newFolderName, setNewFolderName] = useState('');
    const [creatingFolder, setCreatingFolder] = useState(false);

    const cardSx = {
        height: '100%',
        background: darkMode
            ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
            : 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
        border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
        borderRadius: '16px',
        boxShadow: darkMode ? '0 4px 20px rgba(0,0,0,0.28)' : '0 4px 20px rgba(15, 23, 42, 0.05)',
        transition: 'box-shadow 0.25s ease, border-color 0.25s ease',
        '&:hover': {
            borderColor: darkMode ? 'rgba(129, 140, 248, 0.45)' : 'var(--org-primary-border, rgba(79, 70, 229, 0.35))',
            boxShadow: darkMode ? '0 10px 30px rgba(0,0,0,0.38)' : '0 10px 30px rgba(15, 23, 42, 0.09)',
        },
    };

    const selectMenuProps = {
        PaperProps: {
            sx: {
                backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                color: darkMode ? '#F8FAFC' : '#0F172A',
                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.24)' : '#E2E8F0'}`,
                borderRadius: '12px',
                mt: 0.5,
            },
        },
    };

    const fieldSx = {
        '& .MuiOutlinedInput-root': {
            color: darkMode ? '#F8FAFC' : '#0F172A',
            borderRadius: '10px',
            '& fieldset': {
                borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#CBD5E1',
            },
            '&:hover fieldset': {
                borderColor: 'var(--org-primary, #4F46E5)',
            },
            '&.Mui-focused fieldset': {
                borderColor: 'var(--org-primary, #4F46E5)',
            },
        },
        '& .MuiInputLabel-root': {
            color: darkMode ? '#94A3B8' : '#475569',
        },
        '& .MuiSelect-icon': {
            color: darkMode ? '#94A3B8' : '#475569',
        },
    };

    const updateField = (key, value) => {
        setPrefs((prev) => ({ ...prev, [key]: value }));
    };

    const handleSave = useCallback(
        async ({ silent = false } = {}) => {
            setSaving(true);
            try {
                const saved = saveTeacherAdminSettings(prefs, userId);
                setPrefs(saved);
                if (!silent) {
                    onNotify?.("Teacher's Admin class & recording defaults saved!", 'success');
                }
                return { success: true, data: saved };
            } catch (err) {
                if (!silent) {
                    onNotify?.(err?.message || 'Could not save defaults', 'error');
                }
                return { success: false, message: err?.message || 'Could not save defaults' };
            } finally {
                setSaving(false);
            }
        },
        [prefs, userId, onNotify]
    );

    const handleReset = () => {
        const defaults = resetTeacherAdminSettings(userId);
        setPrefs(defaults);
        onNotify?.("Teacher's Admin defaults restored.", 'info');
    };

    useImperativeHandle(ref, () => ({
        saveTeacherAdminPreferences: (options) => handleSave(options),
        getPreferences: () => prefs,
    }));

    const fetchServerFolders = useCallback(
        async (targetPath = '') => {
            try {
                setFolderBrowserLoading(true);
                const token = getStoredAuthToken();
                const res = await fetch(
                    `${API_BASE_URL}/api/classes/recording-folders?path=${encodeURIComponent(targetPath)}`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                const data = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(data.message || 'Could not load server folders');
                setFolderBrowserPath(data.currentPath || '');
                setFolderBrowserItems(Array.isArray(data.folders) ? data.folders : []);
            } catch (err) {
                onNotify?.(err.message || 'Could not browse server folders', 'error');
            } finally {
                setFolderBrowserLoading(false);
            }
        },
        [onNotify]
    );

    const openFolderBrowser = () => {
        setNewFolderName('');
        setFolderDialogOpen(true);
        fetchServerFolders(prefs.defaultRecordingPath || '');
    };

    const handleCreateFolder = async () => {
        if (!newFolderName.trim()) return;
        try {
            setCreatingFolder(true);
            const token = getStoredAuthToken();
            const res = await fetch(`${API_BASE_URL}/api/classes/recording-folders`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    parentPath: folderBrowserPath,
                    folderName: newFolderName.trim(),
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Could not create folder');
            setNewFolderName('');
            await fetchServerFolders(data.folder?.path || folderBrowserPath);
            onNotify?.(`Folder "${data.folder?.name || newFolderName.trim()}" created.`, 'success');
        } catch (err) {
            onNotify?.(err.message || 'Could not create folder', 'error');
        } finally {
            setCreatingFolder(false);
        }
    };

    const handleGoParentFolder = () => {
        if (!folderBrowserPath) return;
        const parts = folderBrowserPath.split('/').filter(Boolean);
        parts.pop();
        fetchServerFolders(parts.join('/'));
    };

    const previewPath = resolveRecordingSavePath(prefs, '<ClassID>');

    const renderToggleRow = ({ title, description, checked, onChange }) => (
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2,
                py: 1.25,
                px: 1.5,
                borderRadius: '12px',
                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.14)' : '#E2E8F0'}`,
                backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#FFFFFF',
            }}
        >
            <Box sx={{ minWidth: 0, flex: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <Typography
                        variant="body2"
                        sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                    >
                        {title}
                    </Typography>
                    {checked && <CheckCircleIcon sx={{ fontSize: 15, color: '#22C55E' }} />}
                </Box>
                <Typography
                    variant="caption"
                    sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mt: 0.25 }}
                >
                    {description}
                </Typography>
            </Box>
            <Switch
                checked={Boolean(checked)}
                onChange={(e) => onChange(e.target.checked)}
                color="primary"
                sx={{ flexShrink: 0 }}
            />
        </Box>
    );

    return (
        <Box sx={{ mb: 4 }}>
            {/* Section Banner (matches OrganizationSettingsPanel style) */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    justifyContent: 'space-between',
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    gap: 2,
                    mb: 2.5,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Avatar
                        sx={{
                            backgroundColor: 'var(--org-primary-soft, #4F46E515)',
                            border: '2px solid var(--org-primary, #4F46E5)',
                            width: 44,
                            height: 44,
                        }}
                    >
                        <StorageIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                    </Avatar>
                    <Box>
                        <Typography
                            variant="h6"
                            sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A', lineHeight: 1.25 }}
                        >
                            {isTeacherRole ? 'Teacher Workspace Defaults' : "Teacher's Admin Workspace Defaults"}
                        </Typography>
                        <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                            Configure default recording folder paths, live stream preferences, and question paper presets
                        </Typography>
                    </Box>
                </Box>

                <Stack direction="row" spacing={1.25} sx={{ flexShrink: 0 }}>
                    <Button
                        variant="outlined"
                        size="small"
                        startIcon={<ResetIcon />}
                        onClick={handleReset}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 600,
                            borderColor: darkMode ? '#475569' : '#CBD5E1',
                            color: darkMode ? '#CBD5E1' : '#475569',
                        }}
                    >
                        Reset Defaults
                    </Button>
                    <Button
                        variant="contained"
                        size="small"
                        startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
                        disabled={saving}
                        onClick={() => handleSave()}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-dark, #4338CA) 100%)',
                        }}
                    >
                        Save Defaults
                    </Button>
                </Stack>
            </Box>

            <Grid container spacing={3}>
                {/* 1. Default Live Recording Save Path & Storage */}
                <Grid item xs={12}>
                    <Card elevation={0} sx={cardSx}>
                        <CardContent sx={{ p: 3 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, mb: 2.5 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                    <Avatar
                                        sx={{
                                            backgroundColor: 'var(--org-primary-soft, #4F46E515)',
                                            width: 48,
                                            height: 48,
                                            border: '2px solid var(--org-primary, #4F46E5)',
                                        }}
                                    >
                                        <FolderOpenIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                            Live Class Recording Default Save Path
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            Automatically applied whenever you start recording a live class session in Class LMS
                                        </Typography>
                                    </Box>
                                </Box>
                                <Chip
                                    icon={<FolderIcon sx={{ fontSize: '16px !important' }} />}
                                    label={`uploads/recordings/${previewPath}`}
                                    size="small"
                                    sx={{
                                        fontFamily: 'monospace',
                                        fontWeight: 600,
                                        backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.16)' : 'var(--org-primary-soft, #EEF2FF)',
                                        color: darkMode ? '#C7D2FE' : 'var(--org-primary, #4338CA)',
                                        border: `1px solid ${darkMode ? 'rgba(129, 140, 248, 0.3)' : 'var(--org-primary-border, rgba(79, 70, 229, 0.25))'}`,
                                        maxWidth: '100%',
                                    }}
                                />
                            </Box>

                            <Grid container spacing={2.5} alignItems="flex-start">
                                <Grid item xs={12} md={7}>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            fontWeight: 700,
                                            color: darkMode ? '#CBD5E1' : '#334155',
                                            display: 'block',
                                            mb: 0.75,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.04em',
                                        }}
                                    >
                                        Default Recording Folder Path
                                    </Typography>
                                    <Box sx={{ display: 'flex', gap: 1, flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            placeholder="Leave empty for automatic class folder (e.g., 2026-AL-Physics/Term-1)"
                                            value={prefs.defaultRecordingPath}
                                            onChange={(e) => updateField('defaultRecordingPath', e.target.value)}
                                            onBlur={() =>
                                                updateField(
                                                    'defaultRecordingPath',
                                                    sanitizeRelativeFolderPath(prefs.defaultRecordingPath)
                                                )
                                            }
                                            sx={fieldSx}
                                        />
                                        <Button
                                            variant="contained"
                                            startIcon={<FolderOpenIcon />}
                                            onClick={openFolderBrowser}
                                            sx={{
                                                flexShrink: 0,
                                                borderRadius: '10px',
                                                textTransform: 'none',
                                                fontWeight: 700,
                                                px: 2.25,
                                                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-dark, #4338CA) 100%)',
                                            }}
                                        >
                                            Choose Folder
                                        </Button>
                                        {prefs.defaultRecordingPath && (
                                            <Tooltip title="Use automatic class folder">
                                                <Button
                                                    variant="outlined"
                                                    onClick={() => updateField('defaultRecordingPath', '')}
                                                    sx={{
                                                        minWidth: 42,
                                                        px: 1.25,
                                                        borderRadius: '10px',
                                                        borderColor: darkMode ? '#475569' : '#CBD5E1',
                                                        color: darkMode ? '#CBD5E1' : '#64748B',
                                                    }}
                                                >
                                                    <ClearIcon fontSize="small" />
                                                </Button>
                                            </Tooltip>
                                        )}
                                    </Box>
                                    <Typography
                                        variant="caption"
                                        sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mt: 0.75 }}
                                    >
                                        You can still adjust the folder per recording inside Live Class Studio.
                                    </Typography>
                                </Grid>

                                <Grid item xs={12} md={5}>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            fontWeight: 700,
                                            color: darkMode ? '#CBD5E1' : '#334155',
                                            display: 'block',
                                            mb: 0.75,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.04em',
                                        }}
                                    >
                                        Default Recording Label Prefix
                                    </Typography>
                                    <FormControl fullWidth size="small" sx={fieldSx}>
                                        <Select
                                            value={prefs.defaultRecordingPartPrefix}
                                            onChange={(e) => updateField('defaultRecordingPartPrefix', e.target.value)}
                                            MenuProps={selectMenuProps}
                                        >
                                            <MenuItem value="Part">Part (Part 1, Part 2...)</MenuItem>
                                            <MenuItem value="Session">Session (Session 1, Session 2...)</MenuItem>
                                            <MenuItem value="Lesson">Lesson (Lesson 1, Lesson 2...)</MenuItem>
                                            <MenuItem value="Recording">Recording (Recording 1, Recording 2...)</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                            </Grid>

                            <Divider sx={{ my: 2.5, borderColor: darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0' }} />

                            <Grid container spacing={2}>
                                <Grid item xs={12} md={4}>
                                    {renderToggleRow({
                                        title: 'Organize by Date Folder',
                                        description: 'Append today’s date (YYYY-MM-DD) inside your save path',
                                        checked: prefs.appendDateSubfolder,
                                        onChange: (val) => updateField('appendDateSubfolder', val),
                                    })}
                                </Grid>
                                <Grid item xs={12} md={4}>
                                    {renderToggleRow({
                                        title: 'Auto-Publish to Class LMS',
                                        description: 'Make saved recordings immediately visible to enrolled students',
                                        checked: prefs.autoPublishRecordings,
                                        onChange: (val) => updateField('autoPublishRecordings', val),
                                    })}
                                </Grid>
                                <Grid item xs={12} md={4}>
                                    {renderToggleRow({
                                        title: 'Save Local Backup Copy',
                                        description: 'Also download a copy of each recording to this computer',
                                        checked: prefs.defaultSaveLocalCopy,
                                        onChange: (val) => updateField('defaultSaveLocalCopy', val),
                                    })}
                                </Grid>
                            </Grid>
                        </CardContent>
                    </Card>
                </Grid>

                {/* 2. Live Class Studio & Chat Defaults */}
                <Grid item xs={12} md={6}>
                    <Card elevation={0} sx={cardSx}>
                        <CardContent sx={{ p: 3 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
                                <Avatar
                                    sx={{
                                        backgroundColor: 'var(--org-primary-soft, #4F46E515)',
                                        width: 48,
                                        height: 48,
                                        border: '2px solid var(--org-primary, #4F46E5)',
                                    }}
                                >
                                    <LiveStudioIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                                </Avatar>
                                <Box>
                                    <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                        Live Class Studio Defaults
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                        Default video quality and live chat permissions for new sessions
                                    </Typography>
                                </Box>
                            </Box>

                            <Grid container spacing={2} sx={{ mb: 2 }}>
                                <Grid item xs={12} sm={6}>
                                    <FormControl fullWidth size="small" sx={fieldSx}>
                                        <InputLabel id="ta-video-quality-label">Default Video Quality</InputLabel>
                                        <Select
                                            labelId="ta-video-quality-label"
                                            label="Default Video Quality"
                                            value={prefs.defaultVideoQuality}
                                            onChange={(e) => updateField('defaultVideoQuality', e.target.value)}
                                            MenuProps={selectMenuProps}
                                        >
                                            <MenuItem value="480p">480p (Low Bandwidth)</MenuItem>
                                            <MenuItem value="720p">720p HD (Recommended)</MenuItem>
                                            <MenuItem value="1080p">1080p Full HD</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <FormControl fullWidth size="small" sx={fieldSx}>
                                        <InputLabel id="ta-chat-policy-label">Default Live Chat Mode</InputLabel>
                                        <Select
                                            labelId="ta-chat-policy-label"
                                            label="Default Live Chat Mode"
                                            value={prefs.defaultChatPolicy}
                                            onChange={(e) => updateField('defaultChatPolicy', e.target.value)}
                                            MenuProps={selectMenuProps}
                                        >
                                            <MenuItem value="everyone">Everyone Can Chat</MenuItem>
                                            <MenuItem value="staff_only">Teachers & Staff Only</MenuItem>
                                            <MenuItem value="students_only">Students Only</MenuItem>
                                            <MenuItem value="disabled">Chat Disabled</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                            </Grid>

                            <Stack spacing={1.5}>
                                {renderToggleRow({
                                    title: 'Allow Student Chat Attachments',
                                    description: 'Let students send images, PDFs, or short clips in live chat',
                                    checked: prefs.defaultAllowStudentAttachments,
                                    onChange: (val) => updateField('defaultAllowStudentAttachments', val),
                                })}
                                {renderToggleRow({
                                    title: 'Notify Students on Live Start',
                                    description: 'Automatically alert enrolled students when a live session begins',
                                    checked: prefs.defaultNotifyStudentsOnLive,
                                    onChange: (val) => updateField('defaultNotifyStudentsOnLive', val),
                                })}
                            </Stack>
                        </CardContent>
                    </Card>
                </Grid>

                {/* 3. MCQ Question Paper Defaults */}
                <Grid item xs={12} md={6}>
                    <Card elevation={0} sx={cardSx}>
                        <CardContent sx={{ p: 3 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
                                <Avatar
                                    sx={{
                                        backgroundColor: 'var(--org-primary-soft, #4F46E515)',
                                        width: 48,
                                        height: 48,
                                        border: '2px solid var(--org-primary, #4F46E5)',
                                    }}
                                >
                                    <QuestionPaperIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                                </Avatar>
                                <Box>
                                    <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                        MCQ Paper Upload Defaults
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                        Pre-fill language medium and question count when uploading A/L papers
                                    </Typography>
                                </Box>
                            </Box>

                            <Grid container spacing={2} sx={{ mb: 2 }}>
                                <Grid item xs={12} sm={7}>
                                    <FormControl fullWidth size="small" sx={fieldSx}>
                                        <InputLabel id="ta-paper-lang-label">Default Paper Medium</InputLabel>
                                        <Select
                                            labelId="ta-paper-lang-label"
                                            label="Default Paper Medium"
                                            value={prefs.defaultPaperLanguage}
                                            onChange={(e) => updateField('defaultPaperLanguage', e.target.value)}
                                            MenuProps={selectMenuProps}
                                        >
                                            <MenuItem value="sinhala">Sinhala (සිංහල)</MenuItem>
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
                                        label="Default MCQ Count"
                                        inputProps={{ min: 1, max: 200 }}
                                        value={prefs.defaultMcqCount}
                                        onChange={(e) => updateField('defaultMcqCount', e.target.value)}
                                        sx={fieldSx}
                                    />
                                </Grid>
                            </Grid>

                            <Alert
                                severity="info"
                                variant="outlined"
                                sx={{
                                    borderRadius: '12px',
                                    borderColor: darkMode ? 'rgba(56, 189, 248, 0.3)' : '#BAE6FD',
                                    backgroundColor: darkMode ? 'rgba(14, 165, 233, 0.08)' : '#F0F9FF',
                                    color: darkMode ? '#BAE6FD' : '#0369A1',
                                    '& .MuiAlert-icon': { color: darkMode ? '#38BDF8' : '#0284C7' },
                                }}
                            >
                                These presets automatically fill the <strong>Upload MCQ Paper</strong> form inside your
                                assigned Class LMS pages. Sri Lankan G.C.E. A/L Part I papers typically use <strong>50</strong> questions.
                            </Alert>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* Server Recording Folder Picker Dialog */}
            <Dialog
                open={folderDialogOpen}
                onClose={() => setFolderDialogOpen(false)}
                maxWidth="sm"
                fullWidth
                PaperProps={{
                    sx: {
                        background: darkMode ? '#1E293B' : '#FFFFFF',
                        color: darkMode ? '#F8FAFC' : '#0F172A',
                        borderRadius: '16px',
                        border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
                    },
                }}
            >
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, borderBottom: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}` }}>
                    <Avatar
                        sx={{
                            backgroundColor: 'var(--org-primary-soft, #4F46E515)',
                            border: '2px solid var(--org-primary, #4F46E5)',
                            width: 38,
                            height: 38,
                        }}
                    >
                        <FolderOpenIcon sx={{ color: 'var(--org-primary, #4F46E5)', fontSize: 20 }} />
                    </Avatar>
                    <Box>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                            Choose Default Recording Folder
                        </Typography>
                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                            Current folder: uploads/recordings/{folderBrowserPath || '(root)'}
                        </Typography>
                    </Box>
                </DialogTitle>

                <DialogContent sx={{ pt: '16px !important' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<ArrowUpwardIcon />}
                            disabled={!folderBrowserPath || folderBrowserLoading}
                            onClick={handleGoParentFolder}
                            sx={{ borderRadius: '8px', textTransform: 'none', flexShrink: 0 }}
                        >
                            Up
                        </Button>
                        <TextField
                            size="small"
                            fullWidth
                            placeholder="New folder name (e.g., 2026-AL-Physics)"
                            value={newFolderName}
                            onChange={(e) => setNewFolderName(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') handleCreateFolder();
                            }}
                            sx={fieldSx}
                        />
                        <Button
                            size="small"
                            variant="contained"
                            startIcon={creatingFolder ? <CircularProgress size={14} color="inherit" /> : <CreateNewFolderIcon />}
                            disabled={creatingFolder || !newFolderName.trim()}
                            onClick={handleCreateFolder}
                            sx={{
                                borderRadius: '8px',
                                textTransform: 'none',
                                fontWeight: 700,
                                flexShrink: 0,
                                background: 'var(--org-primary, #4F46E5)',
                            }}
                        >
                            Create
                        </Button>
                    </Box>

                    <Box
                        sx={{
                            border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
                            borderRadius: '12px',
                            minHeight: 180,
                            maxHeight: 280,
                            overflowY: 'auto',
                            p: 1,
                            backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.5)' : '#F8FAFC',
                        }}
                    >
                        {folderBrowserLoading ? (
                            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 150 }}>
                                <CircularProgress size={28} />
                            </Box>
                        ) : folderBrowserItems.length === 0 ? (
                            <Box sx={{ textAlign: 'center', py: 5, px: 2 }}>
                                <FolderIcon sx={{ fontSize: 36, color: darkMode ? '#475569' : '#CBD5E1', mb: 1 }} />
                                <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                    No subfolders here yet. Create a new folder above or select this folder.
                                </Typography>
                            </Box>
                        ) : (
                            <Stack spacing={0.75}>
                                {folderBrowserItems.map((folder) => (
                                    <Box
                                        key={folder.path}
                                        onClick={() => fetchServerFolders(folder.path)}
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            px: 1.5,
                                            py: 1,
                                            borderRadius: '10px',
                                            cursor: 'pointer',
                                            backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                            border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
                                            '&:hover': {
                                                borderColor: 'var(--org-primary, #4F46E5)',
                                                backgroundColor: darkMode ? 'rgba(99,102,241,0.12)' : 'var(--org-primary-soft, #EEF2FF)',
                                            },
                                        }}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                            <FolderIcon sx={{ color: '#F59E0B', fontSize: 22 }} />
                                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                {folder.name}
                                            </Typography>
                                        </Box>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            Open →
                                        </Typography>
                                    </Box>
                                ))}
                            </Stack>
                        )}
                    </Box>
                </DialogContent>

                <DialogActions sx={{ px: 3, py: 2, borderTop: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}` }}>
                    <Button onClick={() => setFolderDialogOpen(false)} sx={{ textTransform: 'none', borderRadius: '8px' }}>
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        onClick={() => {
                            updateField('defaultRecordingPath', sanitizeRelativeFolderPath(folderBrowserPath));
                            setFolderDialogOpen(false);
                        }}
                        sx={{
                            textTransform: 'none',
                            fontWeight: 700,
                            borderRadius: '8px',
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-dark, #4338CA) 100%)',
                        }}
                    >
                        Use This Folder
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
});

export default TeacherAdminSettingsPanel;
