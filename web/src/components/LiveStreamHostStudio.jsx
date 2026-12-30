import React, { useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import {
    Box,
    Typography,
    Paper,
    Grid,
    Button,
    IconButton,
    Chip,
    Avatar,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Switch,
    FormControlLabel,
    Alert,
    Tooltip,
    Divider,
    Stack,
    Tabs,
    Tab,
    Badge,
    CircularProgress,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
} from '@mui/material';
import {
    Videocam as CamOnIcon,
    VideocamOff as CamOffIcon,
    Mic as MicOnIcon,
    MicOff as MicOffIcon,
    ScreenShare as ScreenShareIcon,
    StopScreenShare as StopScreenShareIcon,
    StopCircle as EndStreamIcon,
    FiberManualRecord as RecordIcon,
    CreateNewFolder as NewSectionIcon,
    Folder as SectionIcon,
    FolderOpen as SavePathIcon,
    Sensors as LivePulseIcon,
    People as ViewersIcon,
    Chat as ChatIcon,
    SpeakerNotesOff as ChatDisabledIcon,
    AttachFile as AttachFileIcon,
    Send as SendIcon,
    Refresh as RefreshIcon,
    Fullscreen as FullscreenIcon,
    FullscreenExit as FullscreenExitIcon,
    Close as CloseIcon,
    PanTool as HandIcon,
    OpenInNew as ExternalLinkIcon,
    GraphicEq as AudioWaveIcon,
} from '@mui/icons-material';
import LiveChatAttachmentPreview, {
    CHAT_MODE_OPTIONS,
    getChatModeMeta,
    formatChatFileSize,
    uploadLiveChatFile,
} from './LiveChatAttachmentPreview';
import {
    getStoredAuthToken,
    getStoredAuthUser,
    getTeacherAdminSettings,
    resolveRecordingSavePath,
} from '../utils/teacherAdminPreferences';

import { getBackendUrl } from '../utils/networkConfig';

const SOCKET_URL = getBackendUrl();

const ICE_SERVERS = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
    ],
};

const formatDuration = (totalSeconds) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
};

const getCurrentUser = () => {
    const parsed = getStoredAuthUser();
    if (parsed && Object.keys(parsed).length > 0) return parsed;
    return { id: 'host', name: 'Instructor', role: 'teacher_admin' };
};

const LiveStreamHostStudio = ({
    classId,
    className,
    activeSession,
    sections = [],
    darkMode = false,
    startingSession = false,
    endingSession = false,
    onStartBuiltinSession,
    onEndSession,
    onOpenThirdPartyDialog,
    onRecordingSaved,
    onToast,
}) => {
    const isBuiltinLive = Boolean(activeSession && activeSession.status === 'live' && activeSession.provider === 'builtin');
    const savedPrefs = getTeacherAdminSettings(getCurrentUser()?.id);

    // Pre-live form fields
    const [sessionTitle, setSessionTitle] = useState(
        `${className || 'Class'} — Live Stream (${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })})`
    );
    const [sessionNotes, setSessionNotes] = useState('');
    const [notifyStudents, setNotifyStudents] = useState(savedPrefs.defaultNotifyStudentsOnLive !== false);

    // Media device state
    const [videoDevices, setVideoDevices] = useState([]);
    const [audioDevices, setAudioDevices] = useState([]);
    const [selectedVideoId, setSelectedVideoId] = useState('');
    const [selectedAudioId, setSelectedAudioId] = useState('');
    const [videoQuality, setVideoQuality] = useState(savedPrefs.defaultVideoQuality || '720p'); // 480p | 720p | 1080p
    const [switchingDevice, setSwitchingDevice] = useState(false);
    const [videoEnabled, setVideoEnabled] = useState(true);
    const [audioEnabled, setAudioEnabled] = useState(true);
    const [screenSharing, setScreenSharing] = useState(false);
    const [mediaError, setMediaError] = useState('');
    const [mediaReady, setMediaReady] = useState(false);
    const [previewStopped, setPreviewStopped] = useState(false);
    const [audioLevel, setAudioLevel] = useState(0);

    // Live room state
    const [viewers, setViewers] = useState([]);
    const [chatMessages, setChatMessages] = useState([]);
    const [chatInput, setChatInput] = useState('');
    const [pendingFile, setPendingFile] = useState(null);
    const [uploadingFile, setUploadingFile] = useState(false);
    const [chatPermissions, setChatPermissions] = useState({
        mode: savedPrefs.defaultChatPolicy || 'everyone', // 'everyone' | 'staff_only' | 'students_only' | 'disabled'
        allowStudentAttachments: savedPrefs.defaultAllowStudentAttachments !== false,
    });
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [fullscreenChatOpen, setFullscreenChatOpen] = useState(true);
    const [sideTab, setSideTab] = useState(0); // 0 = Chat, 1 = Viewers
    const [elapsedSec, setElapsedSec] = useState(0);
    const [isRecording, setIsRecording] = useState(false);
    const [recordingSec, setRecordingSec] = useState(0);
    const [savingRecording, setSavingRecording] = useState(false);
    const [recordingPartCount, setRecordingPartCount] = useState(1);
    const [activeRecordingLabel, setActiveRecordingLabel] = useState('');
    const [recordSetupOpen, setRecordSetupOpen] = useState(false);
    const [folderBrowserOpen, setFolderBrowserOpen] = useState(false);
    const [folderBrowserPath, setFolderBrowserPath] = useState('');
    const [folderBrowserItems, setFolderBrowserItems] = useState([]);
    const [folderBrowserLoading, setFolderBrowserLoading] = useState(false);
    const [newFolderName, setNewFolderName] = useState('');
    const [creatingFolder, setCreatingFolder] = useState(false);
    const [recordConfig, setRecordConfig] = useState({
        part_label: `${savedPrefs.defaultRecordingPartPrefix || 'Part'} 1`,
        title: '',
        save_path: resolveRecordingSavePath(savedPrefs, classId || 'class'),
        save_local_copy: Boolean(savedPrefs.defaultSaveLocalCopy),
        local_save_label: '',
        local_file_name: '',
        section_mode: 'existing', // 'existing' | 'new'
        section_id: '',
        new_section_topic: '',
        new_section_date: new Date().toISOString().split('T')[0],
        new_section_description: '',
        is_public: savedPrefs.autoPublishRecordings !== false,
    });

    const chatEnabled = chatPermissions.mode !== 'disabled';
    const hostCanSendChat = chatPermissions.mode === 'everyone' || chatPermissions.mode === 'staff_only';
    const chatModeMeta = getChatModeMeta(chatPermissions.mode);

    // Refs for media, audio analyser, socket, and WebRTC peer connections
    const videoRef = useRef(null);
    const stageRef = useRef(null);
    const chatBottomRef = useRef(null);
    const chatFileInputRef = useRef(null);
    const localStreamRef = useRef(null);
    const cameraTrackRef = useRef(null);
    const screenStreamRef = useRef(null);
    const audioCtxRef = useRef(null);
    const meterRafRef = useRef(null);
    const socketRef = useRef(null);
    const peersRef = useRef(new Map()); // viewerSocketId -> RTCPeerConnection
    const pendingIceRef = useRef(new Map()); // viewerSocketId -> RTCIceCandidateInit[]
    const mediaRecorderRef = useRef(null);
    const recordedChunksRef = useRef([]);
    const recordCanvasTimerRef = useRef(null);
    const recordSessionMetaRef = useRef(null);
    const localFileHandleRef = useRef(null);
    const mediaStateRef = useRef({ videoEnabled: true, audioEnabled: true, screenSharing: false });
    const chatPermissionsRef = useRef({
        mode: savedPrefs.defaultChatPolicy || 'everyone',
        allowStudentAttachments: savedPrefs.defaultAllowStudentAttachments !== false,
    });
    const onToastRef = useRef(onToast);
    const onRecordingSavedRef = useRef(onRecordingSaved);
    const wasLiveRef = useRef(false);
    const relayRecorderRef = useRef(null);
    const relayDemandRef = useRef(0);
    const createOfferForViewerRef = useRef(null);

    useEffect(() => {
        onRecordingSavedRef.current = onRecordingSaved;
    }, [onRecordingSaved]);

    useEffect(() => {
        mediaStateRef.current = { videoEnabled, audioEnabled, screenSharing };
    }, [videoEnabled, audioEnabled, screenSharing]);

    useEffect(() => {
        chatPermissionsRef.current = chatPermissions;
    }, [chatPermissions]);

    useEffect(() => {
        onToastRef.current = onToast;
    }, [onToast]);

    useEffect(() => {
        if (className && !isBuiltinLive) {
            setSessionTitle(
                `${className} — Live Stream (${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })})`
            );
        }
    }, [className, isBuiltinLive]);

    // Auto-scroll chat & track fullscreen state
    useEffect(() => {
        chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatMessages, fullscreenChatOpen, isFullscreen]);

    useEffect(() => {
        const handleFsChange = () => {
            setIsFullscreen(Boolean(document.fullscreenElement && document.fullscreenElement === stageRef.current));
        };
        document.addEventListener('fullscreenchange', handleFsChange);
        return () => document.removeEventListener('fullscreenchange', handleFsChange);
    }, []);

    // Elapsed timer when live
    useEffect(() => {
        if (!isBuiltinLive || !activeSession?.started_at) {
            setElapsedSec(0);
            return;
        }
        const startMs = new Date(activeSession.started_at).getTime();
        const update = () => {
            setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
        };
        update();
        const interval = setInterval(update, 1000);
        return () => clearInterval(interval);
    }, [isBuiltinLive, activeSession?.started_at]);

    // Recording duration timer
    useEffect(() => {
        if (!isRecording) {
            setRecordingSec(0);
            return;
        }
        const startMs = Date.now();
        const interval = setInterval(() => {
            setRecordingSec(Math.floor((Date.now() - startMs) / 1000));
        }, 1000);
        return () => clearInterval(interval);
    }, [isRecording]);

    // Upload completed built-in recording directly to chosen Class LMS section (no third-party app needed)
    const uploadRecordedBlob = useCallback(
        async (blob, sessionMeta) => {
            if (!blob || blob.size === 0 || !sessionMeta?.id) return;
            try {
                setSavingRecording(true);
                const token = getStoredAuthToken();
                const cfg = sessionMeta.config || {};
                const partSlug = cfg.part_label ? `-${cfg.part_label}` : '';
                const safeSlug = String(`${sessionMeta.title || 'live-class'}${partSlug}`)
                    .replace(/[^a-zA-Z0-9_-]+/g, '-')
                    .slice(0, 56);
                const fileName = `${safeSlug}-${Date.now()}.webm`;
                const formData = new FormData();
                formData.append('recording', blob, fileName);
                formData.append('title', (cfg.title && cfg.title.trim()) || `${sessionMeta.title || className || 'Live Class'} (${cfg.part_label || 'Recorded'})`);
                if (cfg.part_label) formData.append('part_label', cfg.part_label.trim());
                if (cfg.save_path && cfg.save_path.trim()) formData.append('save_path', cfg.save_path.trim());
                formData.append('section_mode', cfg.section_mode || 'existing');
                if (cfg.section_mode === 'existing' && cfg.section_id) {
                    formData.append('section_id', String(cfg.section_id));
                }
                if (cfg.section_mode === 'new') {
                    formData.append('new_section_topic', (cfg.new_section_topic || '').trim());
                    formData.append('new_section_date', cfg.new_section_date || new Date().toISOString().split('T')[0]);
                    if (cfg.new_section_description) {
                        formData.append('new_section_description', cfg.new_section_description.trim());
                    }
                }
                formData.append('publish_to_lms', 'true');
                formData.append('is_public', String(cfg.is_public !== false));

                // Optionally also save a local copy to the chosen PC save path (or browser Downloads folder)
                if (cfg.save_local_copy) {
                    try {
                        const fileHandle = sessionMeta.localFileHandle;
                        if (fileHandle && typeof fileHandle.createWritable === 'function') {
                            const writable = await fileHandle.createWritable();
                            await writable.write(blob);
                            await writable.close();
                        } else {
                            const dlUrl = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = dlUrl;
                            const customName = cfg.local_file_name?.trim();
                            a.download = customName
                                ? customName.endsWith('.webm')
                                    ? customName
                                    : `${customName}.webm`
                                : fileName;
                            a.click();
                            setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);
                        }
                    } catch (localErr) {
                        console.warn('Local recording copy fallback failed:', localErr);
                    }
                }

                const res = await fetch(
                    `${SOCKET_URL}/api/classes/${encodeURIComponent(classId)}/lms/sessions/${sessionMeta.id}/recording`,
                    {
                        method: 'POST',
                        headers: { Authorization: `Bearer ${token}` },
                        body: formData,
                    }
                );
                const data = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(data.message || 'Failed to save recording');

                setRecordingPartCount((prev) => prev + 1);
                if (data.section?.id) {
                    setRecordConfig((prev) => ({
                        ...prev,
                        section_mode: 'existing',
                        section_id: String(data.section.id),
                    }));
                }
                onToastRef.current?.(data.message || 'Live class recording saved & published to Class LMS!', 'success');
                onRecordingSavedRef.current?.(data);
            } catch (err) {
                console.error('Error saving live class recording:', err);
                onToastRef.current?.(err.message || 'Could not upload recording to server', 'error');
            } finally {
                setSavingRecording(false);
                setActiveRecordingLabel('');
            }
        },
        [classId, className]
    );

    const stopBuiltinRecording = useCallback(() => {
        if (recordCanvasTimerRef.current) {
            clearInterval(recordCanvasTimerRef.current);
            recordCanvasTimerRef.current = null;
        }
        const recorder = mediaRecorderRef.current;
        if (recorder && recorder.state !== 'inactive') {
            try {
                if (typeof recorder.requestData === 'function') {
                    recorder.requestData();
                }
                recorder.stop();
            } catch {
                // ignore
            }
        }
        setIsRecording(false);
    }, []);

    // Browse server recording folders (works in ALL browsers including Brave, Chrome, Edge, Firefox)
    const fetchServerFolders = useCallback(async (targetPath = '') => {
        try {
            setFolderBrowserLoading(true);
            const token = getStoredAuthToken();
            const res = await fetch(
                `${SOCKET_URL}/api/classes/recording-folders?path=${encodeURIComponent(targetPath)}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Could not load folders');
            setFolderBrowserPath(data.currentPath || '');
            setFolderBrowserItems(Array.isArray(data.folders) ? data.folders : []);
        } catch (err) {
            onToastRef.current?.(err.message || 'Could not browse folders', 'error');
        } finally {
            setFolderBrowserLoading(false);
        }
    }, []);

    const openServerFolderBrowser = () => {
        setNewFolderName('');
        setFolderBrowserOpen(true);
        fetchServerFolders(recordConfig.save_path || '');
    };

    const handleCreateServerFolder = async () => {
        if (!newFolderName.trim()) return;
        try {
            setCreatingFolder(true);
            const token = getStoredAuthToken();
            const res = await fetch(`${SOCKET_URL}/api/classes/recording-folders`, {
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
        } catch (err) {
            onToastRef.current?.(err.message || 'Could not create folder', 'error');
        } finally {
            setCreatingFolder(false);
        }
    };

    // Let host choose a local file save path on their computer (with clean Brave/Firefox fallback)
    const handlePickLocalSavePath = async () => {
        const suggestedBase = String(recordConfig.title || activeSession?.title || className || 'live-recording')
            .replace(/[^a-zA-Z0-9_-]+/g, '-')
            .slice(0, 60);
        const suggestedName = `${suggestedBase}.webm`;

        if (typeof window.showSaveFilePicker === 'function') {
            try {
                const handle = await window.showSaveFilePicker({
                    suggestedName,
                    types: [
                        {
                            description: 'WebM Video Recording',
                            accept: { 'video/webm': ['.webm'] },
                        },
                    ],
                });
                localFileHandleRef.current = handle;
                setRecordConfig((prev) => ({
                    ...prev,
                    save_local_copy: true,
                    local_save_label: handle.name || suggestedName,
                    local_file_name: handle.name || suggestedName,
                }));
                onToastRef.current?.(`Local save location selected: ${handle.name || suggestedName}`, 'success');
                return;
            } catch (err) {
                if (err?.name === 'AbortError') return;
            }
        }

        // Brave / Firefox disable window.showSaveFilePicker — enable local copy & let user customize filename
        localFileHandleRef.current = null;
        setRecordConfig((prev) => ({
            ...prev,
            save_local_copy: true,
            local_save_label: 'Browser Save / Downloads folder (native picker restricted by this browser)',
            local_file_name: prev.local_file_name || suggestedName,
        }));
        onToastRef.current?.(
            'Your browser blocks direct PC folder popups — customize the filename below, or use "Browse Server Folder" above.',
            'info'
        );
    };

    // Open the Recording Save Settings dialog before starting MediaRecorder
    const openRecordSetupDialog = useCallback(() => {
        if (!isBuiltinLive || !activeSession?.id) {
            onToastRef.current?.('Start the built-in live stream first to record.', 'warning');
            return;
        }
        const latestPrefs = getTeacherAdminSettings(getCurrentUser()?.id);
        const defaultPart = `${latestPrefs.defaultRecordingPartPrefix || 'Part'} ${recordingPartCount}`;
        const todayStr = new Date().toISOString().split('T')[0];
        const defaultResolvedPath = resolveRecordingSavePath(latestPrefs, classId || 'class', todayStr);
        localFileHandleRef.current = null;
        setRecordConfig((prev) => ({
            ...prev,
            part_label: defaultPart,
            title: `${activeSession.title || className || 'Live Class'} — ${defaultPart}`,
            save_path: defaultResolvedPath || prev.save_path || `${classId}/${todayStr}`,
            save_local_copy: Boolean(latestPrefs.defaultSaveLocalCopy),
            local_save_label: '',
            section_mode: sections.length > 0 ? prev.section_mode || 'existing' : prev.section_mode === 'new' ? 'new' : 'existing',
            section_id: prev.section_id && sections.some((s) => String(s.id) === String(prev.section_id))
                ? prev.section_id
                : sections[0]?.id
                    ? String(sections[0].id)
                    : '',
            new_section_topic: '',
            new_section_date: todayStr,
            new_section_description: '',
            is_public: latestPrefs.autoPublishRecordings !== false,
        }));
        setRecordSetupOpen(true);
    }, [isBuiltinLive, activeSession?.id, activeSession?.title, classId, className, recordingPartCount, sections]);

    const startBuiltinRecording = useCallback((chosenConfig) => {
        if (!isBuiltinLive || !activeSession?.id) {
            onToastRef.current?.('Start the built-in live stream first to record.', 'warning');
            return;
        }
        if (chosenConfig?.section_mode === 'new' && !chosenConfig?.new_section_topic?.trim()) {
            onToastRef.current?.('Please enter a topic title for the new material section.', 'warning');
            return;
        }
        if (typeof window.MediaRecorder === 'undefined') {
            onToastRef.current?.('Built-in recording is not supported in this browser. Use Chrome or Edge.', 'error');
            return;
        }

        try {
            // Composite canvas stream so switching Camera <-> Screen Share produces ONE seamless continuous recording
            const canvas = document.createElement('canvas');
            canvas.width = 1280;
            canvas.height = 720;
            const ctx = canvas.getContext('2d');

            const drawFrame = () => {
                ctx.fillStyle = '#0B1120';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                const videoEl = videoRef.current;
                if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0 && (mediaStateRef.current.videoEnabled || mediaStateRef.current.screenSharing)) {
                    const vw = videoEl.videoWidth;
                    const vh = videoEl.videoHeight;
                    const scale = Math.min(canvas.width / vw, canvas.height / vh);
                    const dw = vw * scale;
                    const dh = vh * scale;
                    const dx = (canvas.width - dw) / 2;
                    const dy = (canvas.height - dh) / 2;
                    ctx.drawImage(videoEl, dx, dy, dw, dh);
                } else {
                    ctx.fillStyle = '#E2E8F0';
                    ctx.font = 'bold 30px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText(activeSession.title || className || 'Live Class Audio', canvas.width / 2, canvas.height / 2);
                }
            };

            drawFrame();
            recordCanvasTimerRef.current = setInterval(drawFrame, 33); // ~30 fps

            const canvasStream = canvas.captureStream(30);
            const combinedTracks = [...canvasStream.getVideoTracks()];
            const audioTracks = localStreamRef.current?.getAudioTracks?.() || [];
            audioTracks.forEach((t) => {
                if (t.readyState === 'live') combinedTracks.push(t);
            });
            const compositeStream = new MediaStream(combinedTracks);

            const hasLiveAudio = audioTracks.some((t) => t.readyState === 'live');
            const preferredMimes = hasLiveAudio
                ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
                : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
            const mimeType = preferredMimes.find((m) => window.MediaRecorder.isTypeSupported(m)) || '';

            recordedChunksRef.current = [];
            recordSessionMetaRef.current = {
                id: activeSession.id,
                title: activeSession.title,
                config: chosenConfig || recordConfig,
                localFileHandle: localFileHandleRef.current,
            };

            const recorder = mimeType
                ? new window.MediaRecorder(compositeStream, { mimeType, videoBitsPerSecond: 2500000 })
                : new window.MediaRecorder(compositeStream);

            recorder.ondataavailable = (event) => {
                if (event.data && event.data.size > 0) {
                    recordedChunksRef.current.push(event.data);
                }
            };

            recorder.onstop = () => {
                if (recordCanvasTimerRef.current) {
                    clearInterval(recordCanvasTimerRef.current);
                    recordCanvasTimerRef.current = null;
                }
                canvasStream.getTracks().forEach((t) => t.stop());
                const chunks = recordedChunksRef.current;
                recordedChunksRef.current = [];
                mediaRecorderRef.current = null;
                if (chunks.length > 0) {
                    const blob = new Blob(chunks, { type: 'video/webm' });
                    uploadRecordedBlob(blob, recordSessionMetaRef.current);
                } else {
                    onToastRef.current?.('Recording was too short to save — please record for at least 2 seconds.', 'warning');
                }
            };

            mediaRecorderRef.current = recorder;
            recorder.start(1000);
            setRecordSetupOpen(false);
            setActiveRecordingLabel(chosenConfig?.part_label || 'Recording');
            setIsRecording(true);
            onToastRef.current?.(
                `Recording started (${chosenConfig?.part_label || 'Part 1'})!`,
                'info'
            );
        } catch (err) {
            console.error('Error starting built-in recording:', err);
            onToastRef.current?.(`Could not start recording: ${err.message || err.name}`, 'error');
        }
    }, [isBuiltinLive, activeSession?.id, activeSession?.title, className, recordConfig, uploadRecordedBlob]);

    // Stop audio meter
    const stopAudioMeter = useCallback(() => {
        if (meterRafRef.current) {
            cancelAnimationFrame(meterRafRef.current);
            meterRafRef.current = null;
        }
        if (audioCtxRef.current) {
            audioCtxRef.current.close().catch(() => {});
            audioCtxRef.current = null;
        }
        setAudioLevel(0);
    }, []);

    // Start audio level visualizer for mic input preview
    const startAudioMeter = useCallback((stream) => {
        stopAudioMeter();
        const audioTracks = stream?.getAudioTracks?.() || [];
        if (audioTracks.length === 0) return;
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            source.connect(analyser);
            audioCtxRef.current = ctx;

            const dataArray = new Uint8Array(analyser.frequencyBinCount);
            const tick = () => {
                analyser.getByteFrequencyData(dataArray);
                let sum = 0;
                for (let i = 0; i < dataArray.length; i += 1) sum += dataArray[i];
                const avg = sum / dataArray.length;
                setAudioLevel(Math.min(100, Math.round((avg / 90) * 100)));
                meterRafRef.current = requestAnimationFrame(tick);
            };
            tick();
        } catch {
            // Audio meter is optional visual feedback
        }
    }, [stopAudioMeter]);

    const getResolutionConstraints = useCallback((quality) => {
        if (quality === '1080p') return { width: { ideal: 1920 }, height: { ideal: 1080 } };
        if (quality === '480p') return { width: { ideal: 854 }, height: { ideal: 480 } };
        return { width: { ideal: 1280 }, height: { ideal: 720 } };
    }, []);

    // Enumerate video and audio input devices and keep selected IDs synced with actual menu values
    const refreshDevices = useCallback(async (preferredVideoId = null, preferredAudioId = null) => {
        if (!navigator.mediaDevices?.enumerateDevices) return { cams: [], mics: [] };
        try {
            const list = await navigator.mediaDevices.enumerateDevices();
            const cams = list.filter((d) => d.kind === 'videoinput' && d.deviceId);
            const mics = list.filter((d) => d.kind === 'audioinput' && d.deviceId);
            setVideoDevices(cams);
            setAudioDevices(mics);

            setSelectedVideoId((prev) => {
                if (preferredVideoId === 'none' || prev === 'none') return 'none';
                const candidate = preferredVideoId || prev;
                if (candidate && cams.some((d) => d.deviceId === candidate)) return candidate;
                return cams[0]?.deviceId || 'none';
            });
            setSelectedAudioId((prev) => {
                if (preferredAudioId === 'none' || prev === 'none') return 'none';
                const candidate = preferredAudioId || prev;
                if (candidate && mics.some((d) => d.deviceId === candidate)) return candidate;
                return mics[0]?.deviceId || 'none';
            });
            return { cams, mics };
        } catch (err) {
            console.warn('Could not enumerate media devices:', err);
            return { cams: [], mics: [] };
        }
    }, []);

    const stopRelayRecorder = useCallback(() => {
        if (relayRecorderRef.current) {
            try {
                if (relayRecorderRef.current.state !== 'inactive') {
                    relayRecorderRef.current.stop();
                }
            } catch {
                // ignore
            }
            relayRecorderRef.current = null;
        }
    }, []);

    const startRelayRecorder = useCallback(() => {
        stopRelayRecorder();
        const socket = socketRef.current;
        const stream = localStreamRef.current;
        if (!socket || !activeSession?.id || !stream || relayDemandRef.current <= 0) return;
        const liveTracks = stream.getTracks().filter((t) => t.readyState === 'live');
        if (liveTracks.length === 0 || typeof MediaRecorder === 'undefined') return;

        const hasAudio = liveTracks.some((t) => t.kind === 'audio');
        const mimeCandidates = hasAudio
            ? ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm']
            : ['video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/webm'];
        const chosenMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
        if (!chosenMime) return;

        try {
            const relayStream = new MediaStream(liveTracks);
            const recorder = new MediaRecorder(relayStream, {
                mimeType: chosenMime,
                videoBitsPerSecond: 1200000,
                audioBitsPerSecond: 96000,
            });
            relayRecorderRef.current = recorder;

            socket.emit('live:relay-reset', {
                sessionId: activeSession.id,
                mimeType: chosenMime,
            });

            let isFirstChunk = true;
            recorder.ondataavailable = async (ev) => {
                if (!ev.data || ev.data.size === 0) return;
                if (relayRecorderRef.current !== recorder) return;
                const activeSocket = socketRef.current;
                if (!activeSocket || !activeSocket.connected || relayDemandRef.current <= 0) return;
                const sendAsInit = isFirstChunk;
                isFirstChunk = false;
                try {
                    const buf = await ev.data.arrayBuffer();
                    if (relayRecorderRef.current !== recorder) return;
                    activeSocket.emit('live:relay-chunk', {
                        sessionId: activeSession.id,
                        mimeType: chosenMime,
                        chunk: buf,
                        isInit: sendAsInit,
                    });
                } catch {
                    // ignore transient chunk conversion errors
                }
            };

            recorder.start(400);
        } catch (err) {
            console.warn('Could not start live media relay fallback:', err);
        }
    }, [activeSession?.id, stopRelayRecorder]);

    // Replace a live track across all connected student peer connections (and renegotiate if needed)
    const replaceTrackForAllPeers = useCallback(
        (kind, newTrack) => {
            peersRef.current.forEach((pc, viewerSocketId) => {
                const transceivers = pc.getTransceivers ? pc.getTransceivers() : [];
                const matchedTx = transceivers.find(
                    (tx) => tx.sender?.track?.kind === kind || tx.receiver?.track?.kind === kind
                );
                const sender =
                    matchedTx?.sender ||
                    pc.getSenders().find((s) => s.track?.kind === kind);

                if (sender) {
                    sender.replaceTrack(newTrack || null).catch((err) => {
                        console.warn(`replaceTrack(${kind}) failed, renegotiating:`, err);
                        createOfferForViewerRef.current?.(viewerSocketId);
                    });
                } else if (newTrack && localStreamRef.current) {
                    // Viewer connected before this track existed — renegotiate a fresh SDP offer so student receives it!
                    createOfferForViewerRef.current?.(viewerSocketId);
                }
            });

            // Keep any LAN relay fallback viewers in sync immediately when switching Camera <-> Screen Share
            if (relayDemandRef.current > 0) {
                setTimeout(() => startRelayRecorder(), 120);
            }
        },
        [startRelayRecorder]
    );

    // Helper to rebuild the active MediaStream & bind to preview + audio meter
    const applyActiveStream = useCallback(
        (videoTrack, audioTrack) => {
            const tracks = [];
            if (videoTrack && videoTrack.readyState === 'live') tracks.push(videoTrack);
            if (audioTrack && audioTrack.readyState === 'live') tracks.push(audioTrack);
            const combined = new MediaStream(tracks);
            localStreamRef.current = combined;
            if (videoRef.current) {
                videoRef.current.srcObject = combined;
            }
            setMediaReady(tracks.length > 0);
            if (tracks.length > 0) setPreviewStopped(false);
            if (audioTrack && audioTrack.readyState === 'live') {
                startAudioMeter(combined);
            } else {
                stopAudioMeter();
            }
            return combined;
        },
        [startAudioMeter, stopAudioMeter]
    );

    // Initialize or re-acquire local camera & microphone stream for live preview
    const initLocalMedia = useCallback(
        async (videoDeviceId = '', audioDeviceId = '', quality = videoQuality) => {
            if (!navigator.mediaDevices?.getUserMedia) {
                const msg = !window.isSecureContext
                    ? `Chrome blocks camera & microphone on plain HTTP LAN URLs (${window.location.origin}). To enable camera, mic & screen share on this PC: open chrome://flags/#unsafely-treat-insecure-origin-as-secure, add ${window.location.origin}, set to Enabled, and click Relaunch (or access via HTTPS).`
                    : 'Your browser does not support camera/microphone access (WebRTC). Try Chrome or Edge.';
                setMediaError(msg);
                return;
            }
            setMediaError('');
            setSwitchingDevice(true);
            try {
                // Release previous hardware tracks first so Windows doesn't throw NotReadableError on device switch
                stopRelayRecorder();
        relayDemandRef.current = 0;
        if (localStreamRef.current) {
                    localStreamRef.current.getTracks().forEach((t) => {
                        if (!(mediaStateRef.current.screenSharing && t.kind === 'video')) {
                            t.stop();
                        }
                    });
                }
                if (cameraTrackRef.current && !mediaStateRef.current.screenSharing) {
                    cameraTrackRef.current.stop();
                    cameraTrackRef.current = null;
                }

                const res = getResolutionConstraints(quality);
                const wantVideo = videoDeviceId !== 'none';
                const wantAudio = audioDeviceId !== 'none';

                const videoConstraint = !wantVideo
                    ? false
                    : videoDeviceId
                        ? { deviceId: { exact: videoDeviceId }, ...res }
                        : res;
                const audioConstraint = !wantAudio
                    ? false
                    : audioDeviceId
                        ? { deviceId: { exact: audioDeviceId }, echoCancellation: true, noiseSuppression: true }
                        : { echoCancellation: true, noiseSuppression: true };

                let stream = null;
                if (wantVideo || wantAudio) {
                    try {
                        stream = await navigator.mediaDevices.getUserMedia({
                            video: videoConstraint,
                            audio: audioConstraint,
                        });
                    } catch (firstErr) {
                        // Fallback: try video-only or audio-only if one device is missing/busy
                        if (wantVideo && wantAudio) {
                            try {
                                stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint, audio: false });
                                setMediaError('Microphone unavailable — previewing camera only.');
                            } catch {
                                try {
                                    stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: audioConstraint });
                                    setMediaError('Camera unavailable — microphone ready. You can also share your screen.');
                                } catch {
                                    throw firstErr;
                                }
                            }
                        } else {
                            throw firstErr;
                        }
                    }
                }

                const newVideoTrack = stream?.getVideoTracks()?.[0] || null;
                const newAudioTrack = stream?.getAudioTracks()?.[0] || null;

                if (newVideoTrack) {
                    newVideoTrack.enabled = mediaStateRef.current.videoEnabled;
                    cameraTrackRef.current = newVideoTrack;
                } else {
                    cameraTrackRef.current = null;
                }
                if (newAudioTrack) {
                    newAudioTrack.enabled = mediaStateRef.current.audioEnabled;
                }

                const activeVideoTrack =
                    mediaStateRef.current.screenSharing && screenStreamRef.current
                        ? screenStreamRef.current.getVideoTracks()[0] || newVideoTrack
                        : newVideoTrack;

                applyActiveStream(activeVideoTrack, newAudioTrack);

                if (!mediaStateRef.current.screenSharing) {
                    replaceTrackForAllPeers('video', newVideoTrack);
                }
                replaceTrackForAllPeers('audio', newAudioTrack);

                const activeVidId = wantVideo ? (videoDeviceId || newVideoTrack?.getSettings?.()?.deviceId || null) : 'none';
                const activeAudId = wantAudio ? (audioDeviceId || newAudioTrack?.getSettings?.()?.deviceId || null) : 'none';
                await refreshDevices(activeVidId, activeAudId);
            } catch (err) {
                console.error('Error accessing camera/microphone:', err);
                const msg =
                    err.name === 'NotAllowedError'
                        ? 'Camera/Microphone permission was blocked. Please allow access in your browser address bar, or use Share Screen.'
                        : err.name === 'NotFoundError'
                            ? 'No camera or microphone found on this computer. You can still stream using Share Screen.'
                            : err.name === 'NotReadableError'
                                ? 'Selected camera or microphone is currently in use by another app. Try choosing a different input below.'
                                : `Media input error: ${err.message || err.name}`;
                setMediaError(msg);
                await refreshDevices();
            } finally {
                setSwitchingDevice(false);
            }
        },
        [applyActiveStream, getResolutionConstraints, refreshDevices, replaceTrackForAllPeers, videoQuality]
    );

    // Broadcast host media state updates to room
    const emitHostMediaState = useCallback(
        (nextState) => {
            if (socketRef.current && isBuiltinLive && activeSession?.id) {
                socketRef.current.emit('live:host-media-state', {
                    sessionId: activeSession.id,
                    mediaState: nextState,
                });
            }
        },
        [isBuiltinLive, activeSession?.id]
    );

    // Switch ONLY Video Input (Camera) cleanly without disturbing the active Microphone
    const switchVideoInput = useCallback(
        async (newDeviceId, quality = videoQuality) => {
            setSelectedVideoId(newDeviceId);
            setMediaError('');
            setSwitchingDevice(true);
            try {
                const existingAudio = localStreamRef.current?.getAudioTracks?.()[0] || null;

                // Stop previous camera track before acquiring the new one (avoids Windows camera lock)
                if (cameraTrackRef.current) {
                    cameraTrackRef.current.stop();
                    cameraTrackRef.current = null;
                }
                if (!mediaStateRef.current.screenSharing && localStreamRef.current) {
                    localStreamRef.current.getVideoTracks().forEach((t) => t.stop());
                }

                if (newDeviceId === 'none') {
                    setVideoEnabled(false);
                    const activeVid = mediaStateRef.current.screenSharing ? screenStreamRef.current?.getVideoTracks()?.[0] || null : null;
                    applyActiveStream(activeVid, existingAudio);
                    if (!mediaStateRef.current.screenSharing) {
                        replaceTrackForAllPeers('video', null);
                    }
                    emitHostMediaState({ videoEnabled: false, audioEnabled, screenSharing });
                    return;
                }

                const res = getResolutionConstraints(quality);
                const vidStream = await navigator.mediaDevices.getUserMedia({
                    video: { deviceId: { exact: newDeviceId }, ...res },
                    audio: false,
                });
                const newVideoTrack = vidStream.getVideoTracks()[0] || null;
                if (newVideoTrack) {
                    newVideoTrack.enabled = true;
                    cameraTrackRef.current = newVideoTrack;
                    setVideoEnabled(true);
                }

                const activeVid =
                    mediaStateRef.current.screenSharing && screenStreamRef.current
                        ? screenStreamRef.current.getVideoTracks()[0] || newVideoTrack
                        : newVideoTrack;

                applyActiveStream(activeVid, existingAudio);
                if (!mediaStateRef.current.screenSharing && newVideoTrack) {
                    replaceTrackForAllPeers('video', newVideoTrack);
                }
                emitHostMediaState({ videoEnabled: true, audioEnabled, screenSharing });
                await refreshDevices(newDeviceId, selectedAudioId);
            } catch (err) {
                console.error('Error switching camera input:', err);
                setMediaError(
                    err.name === 'NotReadableError'
                        ? 'That camera is busy in another application. Close the other app or pick another camera.'
                        : `Could not switch camera: ${err.message || err.name}`
                );
            } finally {
                setSwitchingDevice(false);
            }
        },
        [applyActiveStream, audioEnabled, emitHostMediaState, getResolutionConstraints, refreshDevices, replaceTrackForAllPeers, screenSharing, selectedAudioId, videoQuality]
    );

    // Switch ONLY Audio Input (Microphone) cleanly without flickering the active Camera/Screen
    const switchAudioInput = useCallback(
        async (newDeviceId) => {
            setSelectedAudioId(newDeviceId);
            setMediaError('');
            setSwitchingDevice(true);
            try {
                const existingVideo = localStreamRef.current?.getVideoTracks?.()[0] || null;

                // Stop previous mic track
                stopRelayRecorder();
        relayDemandRef.current = 0;
        if (localStreamRef.current) {
                    localStreamRef.current.getAudioTracks().forEach((t) => t.stop());
                }

                if (newDeviceId === 'none') {
                    setAudioEnabled(false);
                    applyActiveStream(existingVideo, null);
                    replaceTrackForAllPeers('audio', null);
                    emitHostMediaState({ videoEnabled, audioEnabled: false, screenSharing });
                    return;
                }

                const audStream = await navigator.mediaDevices.getUserMedia({
                    video: false,
                    audio: { deviceId: { exact: newDeviceId }, echoCancellation: true, noiseSuppression: true },
                });
                const newAudioTrack = audStream.getAudioTracks()[0] || null;
                if (newAudioTrack) {
                    newAudioTrack.enabled = true;
                    setAudioEnabled(true);
                }

                applyActiveStream(existingVideo, newAudioTrack);
                if (newAudioTrack) {
                    replaceTrackForAllPeers('audio', newAudioTrack);
                }
                emitHostMediaState({ videoEnabled, audioEnabled: true, screenSharing });
                await refreshDevices(selectedVideoId, newDeviceId);
            } catch (err) {
                console.error('Error switching microphone input:', err);
                setMediaError(
                    err.name === 'NotReadableError'
                        ? 'That microphone is currently busy in another app. Try selecting a different microphone.'
                        : `Could not switch microphone: ${err.message || err.name}`
                );
            } finally {
                setSwitchingDevice(false);
            }
        },
        [applyActiveStream, emitHostMediaState, refreshDevices, replaceTrackForAllPeers, screenSharing, selectedVideoId, videoEnabled]
    );

    // Completely stop & release all hardware camera, microphone, and screen-share tracks
    // (removes the browser tab's red recording indicator and turns off webcam LED immediately)
    const releaseAllMedia = useCallback(() => {
        stopAudioMeter();
        if (screenStreamRef.current) {
            screenStreamRef.current.getTracks().forEach((t) => t.stop());
            screenStreamRef.current = null;
        }
        stopRelayRecorder();
        relayDemandRef.current = 0;
        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((t) => t.stop());
            localStreamRef.current = null;
        }
        if (cameraTrackRef.current) {
            cameraTrackRef.current.stop();
            cameraTrackRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
        peersRef.current.forEach((pc) => {
            try {
                pc.close();
            } catch {
                // ignore
            }
        });
        peersRef.current.clear();
        pendingIceRef.current.clear();

        if (document.fullscreenElement && document.fullscreenElement === stageRef.current) {
            document.exitFullscreen?.().catch(() => {});
        }
        setScreenSharing(false);
        setMediaReady(false);
        setPreviewStopped(true);
    }, [stopAudioMeter, stopRelayRecorder]);

    // When a live stream ends (true -> false), finalize any active recording FIRST, then release camera/mic hardware
    useEffect(() => {
        if (wasLiveRef.current && !isBuiltinLive) {
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                stopBuiltinRecording();
                setTimeout(() => releaseAllMedia(), 400);
            } else {
                releaseAllMedia();
            }
        }
        wasLiveRef.current = isBuiltinLive;
    }, [isBuiltinLive, releaseAllMedia, stopBuiltinRecording]);

    // Acquire live preview immediately on mount and clean up on unmount
    useEffect(() => {
        initLocalMedia();
        const handleDeviceChange = () => refreshDevices();
        navigator.mediaDevices?.addEventListener?.('devicechange', handleDeviceChange);

        return () => {
            navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
            releaseAllMedia();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Keep <video> bound whenever localStreamRef is ready
    useEffect(() => {
        if (videoRef.current && localStreamRef.current) {
            videoRef.current.srcObject = localStreamRef.current;
        }
    }, [mediaReady, isBuiltinLive]);

    // Create a WebRTC PeerConnection for a joining student viewer
    const createOfferForViewer = useCallback(
        async (viewerSocketId) => {
            const socket = socketRef.current;
            if (!socket || !activeSession?.id) return;

            // Close existing PC if viewer reconnected
            const existing = peersRef.current.get(viewerSocketId);
            if (existing) {
                try {
                    existing.close();
                } catch {
                    // ignore
                }
                peersRef.current.delete(viewerSocketId);
            }
            pendingIceRef.current.delete(viewerSocketId);

            const pc = new RTCPeerConnection(ICE_SERVERS);
            peersRef.current.set(viewerSocketId, pc);

            const stream = localStreamRef.current;
            const liveTracks = stream ? stream.getTracks().filter((t) => t.readyState === 'live') : [];
            const hasVideoTrack = liveTracks.some((t) => t.kind === 'video');
            const hasAudioTrack = liveTracks.some((t) => t.kind === 'audio');

            if (stream) {
                liveTracks.forEach((track) => {
                    pc.addTrack(track, stream);
                });
            }
            // Pre-allocate sendonly transceivers if camera/mic isn't active yet so clicking Share Screen later
            // immediately flows via replaceTrack without missing video m-lines!
            if (!hasVideoTrack && pc.addTransceiver) {
                pc.addTransceiver('video', { direction: 'sendonly' });
            }
            if (!hasAudioTrack && pc.addTransceiver) {
                pc.addTransceiver('audio', { direction: 'sendonly' });
            }

            pc.onicecandidate = (event) => {
                if (event.candidate && socketRef.current) {
                    socketRef.current.emit('live:ice-candidate', {
                        sessionId: activeSession.id,
                        targetSocketId: viewerSocketId,
                        candidate: event.candidate,
                    });
                }
            };

            pc.onconnectionstatechange = () => {
                if (['failed', 'closed'].includes(pc.connectionState)) {
                    peersRef.current.delete(viewerSocketId);
                    pendingIceRef.current.delete(viewerSocketId);
                }
            };

            try {
                const offer = await pc.createOffer({
                    offerToReceiveAudio: false,
                    offerToReceiveVideo: false,
                });
                await pc.setLocalDescription(offer);
                socket.emit('live:offer', {
                    sessionId: activeSession.id,
                    targetSocketId: viewerSocketId,
                    sdp: pc.localDescription,
                });
            } catch (err) {
                console.error('Error creating WebRTC offer for viewer:', err);
            }
        },
        [activeSession?.id]
    );

    useEffect(() => {
        createOfferForViewerRef.current = createOfferForViewer;
    }, [createOfferForViewer]);

    // Socket.IO signaling lifecycle while built-in session is LIVE
    useEffect(() => {
        if (!isBuiltinLive || !activeSession?.id) {
            setViewers([]);
            setChatMessages([]);
            return;
        }

        const socket = io(SOCKET_URL, {
            transports: ['websocket', 'polling'],
        });
        socketRef.current = socket;
        const hostUser = getCurrentUser();

        const joinAsHost = () => {
            socket.emit('live:host-join', {
                sessionId: activeSession.id,
                classId,
                user: {
                    id: hostUser.id || hostUser.user_id || 'host',
                    name: hostUser.name || activeSession.started_by_name || 'Instructor',
                    role: hostUser.role || 'teacher_admin',
                },
                mediaState: mediaStateRef.current,
                chatPermissions: chatPermissionsRef.current,
            });
        };

        socket.on('connect', joinAsHost);

        socket.on('live:room-state', (state) => {
            if (Array.isArray(state?.viewers)) setViewers(state.viewers);
            if (Array.isArray(state?.chatMessages)) setChatMessages(state.chatMessages);
            if (state?.chatPermissions) setChatPermissions(state.chatPermissions);
        });

        socket.on('live:chat-permissions-updated', ({ chatPermissions: nextPerms }) => {
            if (nextPerms) setChatPermissions(nextPerms);
        });

        socket.on('live:chat-error', ({ message }) => {
            if (message && onToastRef.current) onToastRef.current(message, 'warning');
        });

        socket.on('live:existing-viewers', ({ viewers: waitingViewers }) => {
            if (Array.isArray(waitingViewers)) {
                waitingViewers.forEach((v) => {
                    if (v.socketId) createOfferForViewer(v.socketId);
                });
            }
        });

        socket.on('live:viewer-joined', ({ viewerSocketId }) => {
            if (viewerSocketId) {
                createOfferForViewer(viewerSocketId);
            }
        });

        socket.on('live:relay-demand', ({ count }) => {
            const nextCount = Number(count || 0);
            relayDemandRef.current = nextCount;
            if (nextCount > 0) {
                if (!relayRecorderRef.current || relayRecorderRef.current.state === 'inactive') {
                    startRelayRecorder();
                }
            } else {
                stopRelayRecorder();
            }
        });

        socket.on('live:answer', async ({ fromSocketId, sdp }) => {
            const pc = peersRef.current.get(fromSocketId);
            if (!pc || !sdp) return;
            try {
                await pc.setRemoteDescription(new RTCSessionDescription(sdp));
                const queued = pendingIceRef.current.get(fromSocketId) || [];
                for (const cand of queued) {
                    await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                }
                pendingIceRef.current.delete(fromSocketId);
            } catch (err) {
                console.error('Error setting remote answer from viewer:', err);
            }
        });

        socket.on('live:ice-candidate', async ({ fromSocketId, candidate }) => {
            const pc = peersRef.current.get(fromSocketId);
            if (!pc || !candidate) return;
            if (pc.remoteDescription && pc.remoteDescription.type) {
                await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
            } else {
                const list = pendingIceRef.current.get(fromSocketId) || [];
                list.push(candidate);
                pendingIceRef.current.set(fromSocketId, list);
            }
        });

        socket.on('live:viewer-left', ({ viewerSocketId }) => {
            const pc = peersRef.current.get(viewerSocketId);
            if (pc) {
                try {
                    pc.close();
                } catch {
                    // ignore
                }
                peersRef.current.delete(viewerSocketId);
            }
            pendingIceRef.current.delete(viewerSocketId);
        });

        socket.on('live:viewers-updated', ({ viewers: nextViewers }) => {
            if (Array.isArray(nextViewers)) setViewers(nextViewers);
        });

        socket.on('live:chat-message', (msg) => {
            setChatMessages((prev) => [...prev.slice(-99), msg]);
        });

        socket.on('live:hand-toggled', ({ viewer, raised }) => {
            if (raised && viewer?.name && onToastRef.current) {
                onToastRef.current(`✋ ${viewer.name} raised their hand`, 'info');
            }
        });

        return () => {
            stopRelayRecorder();
            relayDemandRef.current = 0;
            socket.emit('live:leave', { sessionId: activeSession.id });
            socket.disconnect();
            socketRef.current = null;
            peersRef.current.forEach((pc) => {
                try {
                    pc.close();
                } catch {
                    // ignore
                }
            });
            peersRef.current.clear();
            pendingIceRef.current.clear();
        };
    }, [isBuiltinLive, activeSession?.id, activeSession?.started_by_name, classId, createOfferForViewer, startRelayRecorder, stopRelayRecorder]);

    // Toggle Camera
    const handleToggleVideo = () => {
        const next = !videoEnabled;
        setVideoEnabled(next);
        const videoTracks = localStreamRef.current?.getVideoTracks?.() || [];
        videoTracks.forEach((t) => {
            t.enabled = next;
        });
        if (cameraTrackRef.current) cameraTrackRef.current.enabled = next;
        emitHostMediaState({ videoEnabled: next, audioEnabled, screenSharing });
    };

    // Toggle Microphone
    const handleToggleAudio = () => {
        const next = !audioEnabled;
        setAudioEnabled(next);
        const audioTracks = localStreamRef.current?.getAudioTracks?.() || [];
        audioTracks.forEach((t) => {
            t.enabled = next;
        });
        emitHostMediaState({ videoEnabled, audioEnabled: next, screenSharing });
    };

    // Switch Video Input (Camera) independently
    const handleVideoDeviceChange = async (newDeviceId) => {
        await switchVideoInput(newDeviceId, videoQuality);
    };

    // Switch Audio Input (Microphone) independently
    const handleAudioDeviceChange = async (newDeviceId) => {
        await switchAudioInput(newDeviceId);
    };

    // Change Camera Video Quality (480p / 720p / 1080p)
    const handleQualityChange = async (newQuality) => {
        setVideoQuality(newQuality);
        if (selectedVideoId && selectedVideoId !== 'none') {
            await switchVideoInput(selectedVideoId, newQuality);
        }
    };

    // Start / Stop Screen Sharing
    const stopScreenShare = useCallback(() => {
        if (screenStreamRef.current) {
            screenStreamRef.current.getTracks().forEach((t) => t.stop());
            screenStreamRef.current = null;
        }
        setScreenSharing(false);

        // Restore camera track
        const camTrack = cameraTrackRef.current;
        const audioTracks = localStreamRef.current?.getAudioTracks?.() || [];
        const tracks = [];
        if (camTrack && camTrack.readyState === 'live') {
            camTrack.enabled = mediaStateRef.current.videoEnabled;
            tracks.push(camTrack);
            replaceTrackForAllPeers('video', camTrack);
        }
        audioTracks.forEach((t) => tracks.push(t));
        const restored = new MediaStream(tracks);
        localStreamRef.current = restored;
        if (videoRef.current) videoRef.current.srcObject = restored;

        emitHostMediaState({
            videoEnabled: mediaStateRef.current.videoEnabled,
            audioEnabled: mediaStateRef.current.audioEnabled,
            screenSharing: false,
        });
    }, [emitHostMediaState, replaceTrackForAllPeers]);

    const handleToggleScreenShare = async () => {
        if (screenSharing) {
            stopScreenShare();
            return;
        }
        if (!navigator.mediaDevices?.getDisplayMedia) {
            const msg = !window.isSecureContext
                ? `Screen sharing requires HTTPS (or localhost). For LAN testing, enable ${window.location.origin} in chrome://flags/#unsafely-treat-insecure-origin-as-secure and relaunch Chrome.`
                : 'Screen sharing is not supported in this browser.';
            onToast?.(msg, 'warning');
            return;
        }
        try {
            const displayStream = await navigator.mediaDevices.getDisplayMedia({
                video: { cursor: 'always' },
                audio: false,
            });
            const screenTrack = displayStream.getVideoTracks()[0];
            if (!screenTrack) return;

            screenStreamRef.current = displayStream;
            setScreenSharing(true);
            setMediaReady(true);
            setMediaError('');

            // Combine screen video track with existing mic audio track
            const audioTracks = localStreamRef.current?.getAudioTracks?.() || [];
            const combined = new MediaStream([screenTrack, ...audioTracks]);
            localStreamRef.current = combined;
            if (videoRef.current) videoRef.current.srcObject = combined;

            replaceTrackForAllPeers('video', screenTrack);
            emitHostMediaState({ videoEnabled: true, audioEnabled, screenSharing: true });

            screenTrack.onended = () => {
                stopScreenShare();
            };
        } catch (err) {
            if (err.name !== 'AbortError' && err.name !== 'NotAllowedError') {
                onToast?.('Could not start screen sharing', 'error');
            }
        }
    };

    const updateChatPermissions = (partial) => {
        const next = {
            ...chatPermissions,
            ...partial,
        };
        setChatPermissions(next);
        if (socketRef.current && activeSession?.id) {
            socketRef.current.emit('live:chat-permissions', {
                sessionId: activeSession.id,
                mode: next.mode,
                allowStudentAttachments: next.allowStudentAttachments,
            });
        }
        const meta = getChatModeMeta(next.mode);
        if (partial.mode) {
            onToastRef.current?.(`Chat permission set to: ${meta.shortLabel}`, 'info');
        } else if (typeof partial.allowStudentAttachments === 'boolean') {
            onToastRef.current?.(
                partial.allowStudentAttachments ? 'Students can now send files & media' : 'Student file attachments disabled',
                'info'
            );
        }
    };

    const handleToggleStudentChat = () => {
        const nextMode = chatPermissions.mode === 'disabled' ? 'everyone' : 'disabled';
        updateChatPermissions({ mode: nextMode });
    };

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        if (file.size > 50 * 1024 * 1024) {
            onToastRef.current?.('File is too large. Maximum size is 50 MB.', 'warning');
            return;
        }
        setPendingFile(file);
    };

    const handleSendChat = async (e) => {
        e?.preventDefault();
        if ((!chatInput.trim() && !pendingFile) || !socketRef.current || !activeSession?.id || !hostCanSendChat) return;

        let attachment = null;
        if (pendingFile) {
            try {
                setUploadingFile(true);
                attachment = await uploadLiveChatFile({
                    classId,
                    sessionId: activeSession.id,
                    file: pendingFile,
                });
            } catch (err) {
                onToastRef.current?.(err.message || 'Could not upload file', 'error');
                setUploadingFile(false);
                return;
            } finally {
                setUploadingFile(false);
            }
        }

        const user = getCurrentUser();
        socketRef.current.emit('live:chat-send', {
            sessionId: activeSession.id,
            text: chatInput.trim(),
            attachment,
            user: {
                id: user.id || 'host',
                name: user.name || activeSession.started_by_name || 'Instructor',
                role: 'host',
            },
        });
        setChatInput('');
        setPendingFile(null);
    };

    const handleFullscreen = () => {
        const el = stageRef.current;
        if (!el) return;
        if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
        } else {
            el.requestFullscreen?.().catch(() => {});
        }
    };

    const handleGoLive = async () => {
        if (!sessionTitle.trim()) {
            onToast?.('Please enter a session title before going live', 'warning');
            return;
        }
        // Re-acquire camera/mic automatically if preview was released after a previous stream
        if (!mediaReady && (selectedVideoId !== 'none' || selectedAudioId !== 'none')) {
            await initLocalMedia(
                selectedVideoId && selectedVideoId !== 'none' ? selectedVideoId : '',
                selectedAudioId && selectedAudioId !== 'none' ? selectedAudioId : ''
            );
        }
        onStartBuiltinSession?.({
            title: sessionTitle.trim(),
            provider: 'builtin',
            notes: sessionNotes.trim(),
            notify_students: notifyStudents,
        });
    };

    const raisedHandCount = viewers.filter((v) => v.handRaised).length;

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

    return (
        <Box sx={{ mb: 3 }}>
            {/* Persistent hidden file picker for live chat attachments (works in normal & fullscreen modes) */}
            <input
                ref={chatFileInputRef}
                type="file"
                hidden
                accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rar"
                onChange={handleFileSelect}
            />

            {/* Studio Header Bar */}
            <Box
                sx={{
                    ...cardSurfaceSx,
                    p: { xs: 2, sm: 2.5 },
                    mb: 2.5,
                    display: 'flex',
                    flexDirection: { xs: 'column', md: 'row' },
                    justifyContent: 'space-between',
                    alignItems: { xs: 'stretch', md: 'center' },
                    gap: 2,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75, minWidth: 0, flex: 1 }}>
                    <Avatar
                        sx={{
                            width: 46,
                            height: 46,
                            borderRadius: '12px',
                            flexShrink: 0,
                            background: isBuiltinLive
                                ? 'linear-gradient(135deg, #DC2626 0%, #EF4444 100%)'
                                : 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
                            color: '#FFFFFF',
                            boxShadow: isBuiltinLive
                                ? '0 4px 14px rgba(220, 38, 38, 0.3)'
                                : '0 4px 14px rgba(16, 185, 129, 0.28)',
                        }}
                    >
                        <LivePulseIcon />
                    </Avatar>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.35 }}>
                            <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A', lineHeight: 1.25 }}>
                                Built-in Live Stream Studio
                            </Typography>
                            <Chip
                                size="small"
                                label={isBuiltinLive ? `● LIVE • ${formatDuration(elapsedSec)}` : 'DEFAULT • PREVIEW READY'}
                                sx={{
                                    height: 22,
                                    fontWeight: 800,
                                    fontSize: '0.68rem',
                                    borderRadius: '6px',
                                    backgroundColor: isBuiltinLive ? '#DC2626' : 'rgba(16, 185, 129, 0.14)',
                                    color: isBuiltinLive ? '#FFFFFF' : '#059669',
                                }}
                            />
                            {isBuiltinLive && (
                                <Chip
                                    size="small"
                                    icon={<ViewersIcon sx={{ fontSize: '14px !important' }} />}
                                    label={`${viewers.length} Watching`}
                                    sx={{
                                        height: 22,
                                        fontWeight: 700,
                                        fontSize: '0.72rem',
                                        borderRadius: '6px',
                                    }}
                                />
                            )}
                        </Box>
                        <Typography
                            variant="body2"
                            sx={{
                                color: darkMode ? '#94A3B8' : '#64748B',
                                fontSize: '0.84rem',
                                lineHeight: 1.45,
                            }}
                        >
                            {isBuiltinLive
                                ? `Broadcasting "${activeSession.title}" — enrolled students can watch & chat directly inside their LMS`
                                : 'Select your camera & microphone, check your live preview, and go live directly inside the system'}
                        </Typography>
                    </Box>
                </Box>

                <Stack direction="row" spacing={1.25} sx={{ flexShrink: 0, alignSelf: { xs: 'flex-end', md: 'center' } }}>
                    {!isBuiltinLive && onOpenThirdPartyDialog && (
                        <Button
                            size="medium"
                            variant="outlined"
                            startIcon={<ExternalLinkIcon fontSize="small" />}
                            onClick={onOpenThirdPartyDialog}
                            sx={{
                                borderRadius: '10px',
                                textTransform: 'none',
                                fontWeight: 600,
                                whiteSpace: 'nowrap',
                                flexShrink: 0,
                                px: 2,
                                py: 0.9,
                                borderColor: darkMode ? 'rgba(148,163,184,0.35)' : '#CBD5E1',
                                color: darkMode ? '#CBD5E1' : '#475569',
                            }}
                        >
                            Use Third-Party Link
                        </Button>
                    )}
                    {isBuiltinLive && (
                        <Button
                            size="medium"
                            variant="contained"
                            color="error"
                            disabled={endingSession}
                            startIcon={<EndStreamIcon />}
                            onClick={() => onEndSession?.(activeSession)}
                            sx={{
                                borderRadius: '10px',
                                textTransform: 'none',
                                fontWeight: 700,
                                whiteSpace: 'nowrap',
                                flexShrink: 0,
                                px: 2.5,
                                py: 1,
                                boxShadow: '0 4px 14px rgba(220, 38, 38, 0.3)',
                                '&:hover': { boxShadow: '0 6px 18px rgba(220, 38, 38, 0.4)' },
                            }}
                        >
                            {endingSession ? 'Ending Stream...' : 'End Live Stream'}
                        </Button>
                    )}
                </Stack>
            </Box>

            <Grid container spacing={2.5}>
                {/* LEFT: Live Video Preview / Broadcast Stage + Video/Audio Input Selectors */}
                <Grid item xs={12} lg={isBuiltinLive ? 8 : 7}>
                    <Paper elevation={0} sx={{ ...cardSurfaceSx, overflow: 'hidden' }}>
                        {/* Video Stage (supports Fullscreen with toggleable Chat Sidebar & Floating Controls) */}
                        <Box
                            ref={stageRef}
                            sx={{
                                position: 'relative',
                                width: '100%',
                                aspectRatio: isFullscreen ? 'auto' : '16 / 9',
                                height: isFullscreen ? '100vh' : 'auto',
                                backgroundColor: '#0B1120',
                                display: 'flex',
                                flexDirection: { xs: 'column', md: 'row' },
                                overflow: 'hidden',
                            }}
                        >
                            {/* Main Video Area */}
                            <Box
                                sx={{
                                    position: 'relative',
                                    flex: 1,
                                    minWidth: 0,
                                    height: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    overflow: 'hidden',
                                }}
                            >
                                <video
                                    ref={videoRef}
                                    autoPlay
                                    muted
                                    playsInline
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        objectFit: screenSharing || isFullscreen ? 'contain' : 'cover',
                                        transform: !screenSharing ? 'scaleX(-1)' : 'none',
                                        display: mediaReady && (videoEnabled || screenSharing) ? 'block' : 'none',
                                    }}
                                />

                                {/* Fallback Overlay when Camera Off or Not Ready */}
                                {(!mediaReady || (!videoEnabled && !screenSharing)) && (
                                    <Box sx={{ textAlign: 'center', p: 3, color: '#CBD5E1' }}>
                                        <Avatar
                                            sx={{
                                                width: 72,
                                                height: 72,
                                                mx: 'auto',
                                                mb: 1.5,
                                                backgroundColor: 'rgba(148, 163, 184, 0.16)',
                                                color: '#94A3B8',
                                            }}
                                        >
                                            <CamOffIcon sx={{ fontSize: 36 }} />
                                        </Avatar>
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
                                            {mediaReady
                                                ? 'Camera is Paused'
                                                : previewStopped
                                                    ? 'Camera & Microphone Off'
                                                    : 'Camera Preview Unavailable'}
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block', mb: 2 }}>
                                            {mediaReady
                                                ? 'Students hear your audio while video is off, or click Share Screen.'
                                                : previewStopped
                                                    ? 'Hardware camera and microphone have been released safely.'
                                                    : 'Allow camera/mic permissions or share your screen to broadcast.'}
                                        </Typography>
                                        {!mediaReady && (
                                            <Stack direction="row" spacing={1} justifyContent="center">
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    startIcon={<CamOnIcon />}
                                                    onClick={() => {
                                                        setPreviewStopped(false);
                                                        initLocalMedia(
                                                            selectedVideoId === 'none' ? '' : selectedVideoId,
                                                            selectedAudioId === 'none' ? '' : selectedAudioId
                                                        );
                                                    }}
                                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600 }}
                                                >
                                                    {previewStopped ? 'Start Camera & Mic Preview' : 'Retry Camera & Mic'}
                                                </Button>
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    startIcon={<ScreenShareIcon />}
                                                    onClick={handleToggleScreenShare}
                                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600, color: '#E2E8F0', borderColor: '#475569' }}
                                                >
                                                    Share Screen
                                                </Button>
                                            </Stack>
                                        )}
                                    </Box>
                                )}

                                {/* Top-Left Live Preview Overlay Badges */}
                                <Box
                                    sx={{
                                        position: 'absolute',
                                        top: isFullscreen ? 20 : 14,
                                        left: isFullscreen ? 20 : 14,
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 1,
                                        flexWrap: 'wrap',
                                    }}
                                >
                                    <Chip
                                        size="small"
                                        label={isBuiltinLive ? `● LIVE  ${formatDuration(elapsedSec)}` : 'LIVE PREVIEW'}
                                        sx={{
                                            height: 24,
                                            fontWeight: 800,
                                            fontSize: '0.72rem',
                                            backgroundColor: isBuiltinLive ? '#DC2626' : 'rgba(15, 23, 42, 0.78)',
                                            color: '#FFFFFF',
                                            backdropFilter: 'blur(6px)',
                                        }}
                                    />
                                    {isFullscreen && isBuiltinLive && (
                                        <Chip
                                            size="small"
                                            icon={<ViewersIcon sx={{ fontSize: '14px !important', color: '#FFFFFF !important' }} />}
                                            label={`${viewers.length} Watching`}
                                            sx={{
                                                height: 24,
                                                fontWeight: 700,
                                                fontSize: '0.7rem',
                                                backgroundColor: 'rgba(15, 23, 42, 0.78)',
                                                color: '#FFFFFF',
                                            }}
                                        />
                                    )}
                                    {isBuiltinLive && isRecording && (
                                        <Chip
                                            size="small"
                                            icon={<RecordIcon sx={{ fontSize: '13px !important', color: '#FFFFFF !important' }} />}
                                            label={`REC ${formatDuration(recordingSec)}${activeRecordingLabel ? ` • ${activeRecordingLabel}` : ''}`}
                                            sx={{
                                                height: 24,
                                                fontWeight: 800,
                                                fontSize: '0.7rem',
                                                backgroundColor: '#B91C1C',
                                                color: '#FFFFFF',
                                            }}
                                        />
                                    )}
                                    {savingRecording && (
                                        <Chip
                                            size="small"
                                            label="Saving Recording to LMS..."
                                            sx={{
                                                height: 24,
                                                fontWeight: 700,
                                                fontSize: '0.7rem',
                                                backgroundColor: '#0284C7',
                                                color: '#FFFFFF',
                                            }}
                                        />
                                    )}
                                    {screenSharing && (
                                        <Chip
                                            size="small"
                                            label="Sharing Screen"
                                            sx={{
                                                height: 24,
                                                fontWeight: 700,
                                                fontSize: '0.7rem',
                                                backgroundColor: '#2563EB',
                                                color: '#FFFFFF',
                                            }}
                                        />
                                    )}
                                    {!audioEnabled && (
                                        <Chip
                                            size="small"
                                            label="Mic Muted"
                                            sx={{
                                                height: 24,
                                                fontWeight: 700,
                                                fontSize: '0.7rem',
                                                backgroundColor: 'rgba(220, 38, 38, 0.88)',
                                                color: '#FFFFFF',
                                            }}
                                        />
                                    )}
                                </Box>

                                {/* Bottom-Right Audio Level Indicator (normal view) */}
                                {!isFullscreen && (
                                    <Box
                                        sx={{
                                            position: 'absolute',
                                            bottom: 12,
                                            right: 12,
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 0.75,
                                            px: 1.25,
                                            py: 0.5,
                                            borderRadius: '8px',
                                            backgroundColor: 'rgba(15, 23, 42, 0.75)',
                                            backdropFilter: 'blur(6px)',
                                        }}
                                    >
                                        <AudioWaveIcon sx={{ fontSize: 16, color: audioEnabled ? '#10B981' : '#EF4444' }} />
                                        <Box sx={{ width: 64, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' }}>
                                            <Box
                                                sx={{
                                                    width: `${audioEnabled ? audioLevel : 0}%`,
                                                    height: '100%',
                                                    backgroundColor: audioLevel > 75 ? '#F59E0B' : '#10B981',
                                                    transition: 'width 80ms linear',
                                                }}
                                            />
                                        </Box>
                                    </Box>
                                )}

                                {/* Floating Fullscreen Control Bar — clean single-row high-contrast dock */}
                                {isFullscreen && (
                                    <Box
                                        sx={{
                                            position: 'absolute',
                                            bottom: 24,
                                            left: '50%',
                                            transform: 'translateX(-50%)',
                                            width: 'max-content',
                                            maxWidth: 'calc(100% - 32px)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            flexWrap: 'nowrap',
                                            gap: 1,
                                            px: 1.75,
                                            py: 1,
                                            borderRadius: '999px',
                                            backgroundColor: 'rgba(15, 23, 42, 0.9)',
                                            border: '1px solid rgba(255, 255, 255, 0.14)',
                                            backdropFilter: 'blur(14px)',
                                            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.55)',
                                            overflowX: 'auto',
                                        }}
                                    >
                                        <Tooltip title={videoEnabled ? 'Turn Camera Off' : 'Turn Camera On'}>
                                            <IconButton
                                                size="small"
                                                onClick={handleToggleVideo}
                                                sx={{
                                                    width: 36,
                                                    height: 36,
                                                    flexShrink: 0,
                                                    color: '#FFFFFF',
                                                    backgroundColor: videoEnabled ? 'rgba(255,255,255,0.14)' : '#DC2626',
                                                    '&:hover': { backgroundColor: videoEnabled ? 'rgba(255,255,255,0.24)' : '#B91C1C' },
                                                }}
                                            >
                                                {videoEnabled ? <CamOnIcon fontSize="small" /> : <CamOffIcon fontSize="small" />}
                                            </IconButton>
                                        </Tooltip>
                                        <Tooltip title={audioEnabled ? 'Mute Microphone' : 'Unmute Microphone'}>
                                            <IconButton
                                                size="small"
                                                onClick={handleToggleAudio}
                                                sx={{
                                                    width: 36,
                                                    height: 36,
                                                    flexShrink: 0,
                                                    color: '#FFFFFF',
                                                    backgroundColor: audioEnabled ? 'rgba(255,255,255,0.14)' : '#DC2626',
                                                    '&:hover': { backgroundColor: audioEnabled ? 'rgba(255,255,255,0.24)' : '#B91C1C' },
                                                }}
                                            >
                                                {audioEnabled ? <MicOnIcon fontSize="small" /> : <MicOffIcon fontSize="small" />}
                                            </IconButton>
                                        </Tooltip>
                                        <Tooltip title={screenSharing ? 'Stop Screen Share' : 'Share Screen'}>
                                            <IconButton
                                                size="small"
                                                onClick={handleToggleScreenShare}
                                                sx={{
                                                    width: 36,
                                                    height: 36,
                                                    flexShrink: 0,
                                                    color: '#FFFFFF',
                                                    backgroundColor: screenSharing ? '#2563EB' : 'rgba(255,255,255,0.14)',
                                                    '&:hover': { backgroundColor: screenSharing ? '#1D4ED8' : 'rgba(255,255,255,0.24)' },
                                                }}
                                            >
                                                {screenSharing ? <StopScreenShareIcon fontSize="small" /> : <ScreenShareIcon fontSize="small" />}
                                            </IconButton>
                                        </Tooltip>

                                        {isBuiltinLive && (
                                            <>
                                                <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(255,255,255,0.16)', my: 0.5, mx: 0.25 }} />
                                                <Button
                                                    size="small"
                                                    variant="text"
                                                    disabled={savingRecording}
                                                    startIcon={<RecordIcon fontSize="small" sx={{ color: isRecording ? '#FFFFFF' : '#EF4444' }} />}
                                                    onClick={isRecording ? stopBuiltinRecording : openRecordSetupDialog}
                                                    sx={{
                                                        height: 36,
                                                        px: 1.75,
                                                        borderRadius: '999px',
                                                        textTransform: 'none',
                                                        fontWeight: 700,
                                                        whiteSpace: 'nowrap',
                                                        flexShrink: 0,
                                                        color: '#FFFFFF',
                                                        background: isRecording ? '#DC2626' : 'rgba(255,255,255,0.14)',
                                                        border: isRecording ? '1px solid #F87171' : '1px solid rgba(255,255,255,0.22)',
                                                        '&:hover': { background: isRecording ? '#B91C1C' : 'rgba(255,255,255,0.24)' },
                                                    }}
                                                >
                                                    {savingRecording ? 'Saving...' : isRecording ? `Stop Rec (${formatDuration(recordingSec)})` : 'Record'}
                                                </Button>
                                                <Button
                                                    size="small"
                                                    variant="text"
                                                    startIcon={
                                                        <Badge badgeContent={fullscreenChatOpen ? 0 : chatMessages.length} color="error" max={99}>
                                                            <ChatIcon fontSize="small" />
                                                        </Badge>
                                                    }
                                                    onClick={() => setFullscreenChatOpen((prev) => !prev)}
                                                    sx={{
                                                        height: 36,
                                                        px: 1.75,
                                                        borderRadius: '999px',
                                                        textTransform: 'none',
                                                        fontWeight: 700,
                                                        whiteSpace: 'nowrap',
                                                        flexShrink: 0,
                                                        color: '#FFFFFF',
                                                        background: fullscreenChatOpen ? '#0284C7' : 'rgba(255,255,255,0.14)',
                                                        '&:hover': {
                                                            background: fullscreenChatOpen ? '#0369A1' : 'rgba(255,255,255,0.24)',
                                                        },
                                                    }}
                                                >
                                                    {fullscreenChatOpen ? 'Hide Chat' : 'Show Chat'}
                                                </Button>
                                                <Button
                                                    size="small"
                                                    variant="text"
                                                    startIcon={chatEnabled ? <ChatDisabledIcon fontSize="small" /> : <ChatIcon fontSize="small" />}
                                                    onClick={handleToggleStudentChat}
                                                    sx={{
                                                        height: 36,
                                                        px: 1.75,
                                                        borderRadius: '999px',
                                                        textTransform: 'none',
                                                        fontWeight: 700,
                                                        whiteSpace: 'nowrap',
                                                        flexShrink: 0,
                                                        color: '#FFFFFF',
                                                        background: chatEnabled ? 'rgba(255,255,255,0.14)' : '#DC2626',
                                                        border: chatEnabled ? '1px solid rgba(255,255,255,0.22)' : '1px solid #EF4444',
                                                        '&:hover': {
                                                            background: chatEnabled ? 'rgba(255,255,255,0.24)' : '#B91C1C',
                                                        },
                                                    }}
                                                >
                                                    {chatEnabled ? 'Disable Chat' : 'Enable Chat'}
                                                </Button>
                                            </>
                                        )}

                                        <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(255,255,255,0.16)', my: 0.5, mx: 0.25 }} />
                                        <Button
                                            size="small"
                                            variant="text"
                                            startIcon={<FullscreenExitIcon fontSize="small" />}
                                            onClick={handleFullscreen}
                                            sx={{
                                                height: 36,
                                                px: 1.75,
                                                borderRadius: '999px',
                                                textTransform: 'none',
                                                fontWeight: 700,
                                                whiteSpace: 'nowrap',
                                                flexShrink: 0,
                                                color: '#F8FAFC',
                                                background: 'rgba(255,255,255,0.14)',
                                                border: '1px solid rgba(255,255,255,0.22)',
                                                '&:hover': { background: 'rgba(255,255,255,0.24)' },
                                            }}
                                        >
                                            Exit Fullscreen
                                        </Button>
                                    </Box>
                                )}
                            </Box>

                            {/* Docked Fullscreen Live Chat Sidebar (Host) */}
                            {isFullscreen && isBuiltinLive && fullscreenChatOpen && (
                                <Box
                                    sx={{
                                        width: { xs: '100%', md: 340 },
                                        height: { xs: '42%', md: '100%' },
                                        flexShrink: 0,
                                        backgroundColor: 'rgba(15, 23, 42, 0.96)',
                                        borderLeft: { xs: 'none', md: '1px solid rgba(148, 163, 184, 0.2)' },
                                        borderTop: { xs: '1px solid rgba(148, 163, 184, 0.2)', md: 'none' },
                                        display: 'flex',
                                        flexDirection: 'column',
                                        color: '#F8FAFC',
                                    }}
                                >
                                    <Box
                                        sx={{
                                            px: 2,
                                            py: 1.5,
                                            borderBottom: '1px solid rgba(148, 163, 184, 0.18)',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            gap: 1,
                                        }}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <ChatIcon fontSize="small" sx={{ color: '#38BDF8' }} />
                                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#F8FAFC' }}>
                                                Live Chat ({chatMessages.length})
                                            </Typography>
                                        </Box>
                                        <Tooltip title="Hide Chat">
                                            <IconButton size="small" onClick={() => setFullscreenChatOpen(false)} sx={{ color: '#CBD5E1' }}>
                                                <CloseIcon fontSize="small" />
                                            </IconButton>
                                        </Tooltip>
                                    </Box>

                                    {/* Fullscreen Chat Permission Settings */}
                                    <Box
                                        sx={{
                                            px: 1.75,
                                            py: 1.25,
                                            borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
                                            backgroundColor: 'rgba(30, 41, 59, 0.55)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: 1,
                                        }}
                                    >
                                        <FormControl fullWidth size="small">
                                            <Select
                                                value={chatPermissions.mode}
                                                onChange={(e) => updateChatPermissions({ mode: e.target.value })}
                                                MenuProps={{ container: () => stageRef.current || document.body }}
                                                sx={{
                                                    fontSize: '0.78rem',
                                                    fontWeight: 700,
                                                    borderRadius: '8px',
                                                    backgroundColor: '#0F172A',
                                                    color: '#F8FAFC',
                                                    '& .MuiSvgIcon-root': { color: '#CBD5E1' },
                                                    '& fieldset': { borderColor: 'rgba(148,163,184,0.3)' },
                                                }}
                                            >
                                                {CHAT_MODE_OPTIONS.map((opt) => (
                                                    <MenuItem key={opt.value} value={opt.value} sx={{ fontSize: '0.8rem' }}>
                                                        {opt.label}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                        {(chatPermissions.mode === 'everyone' || chatPermissions.mode === 'students_only') && (
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <Typography variant="caption" sx={{ fontWeight: 600, color: '#CBD5E1' }}>
                                                    Allow student files (docs/img/video)
                                                </Typography>
                                                <Switch
                                                    size="small"
                                                    checked={chatPermissions.allowStudentAttachments}
                                                    onChange={(e) => updateChatPermissions({ allowStudentAttachments: e.target.checked })}
                                                />
                                            </Box>
                                        )}
                                    </Box>

                                    <Box sx={{ flex: 1, overflowY: 'auto', p: 1.75, display: 'flex', flexDirection: 'column', gap: 1.1 }}>
                                        {chatMessages.length === 0 ? (
                                            <Box sx={{ my: 'auto', textAlign: 'center', color: '#94A3B8' }}>
                                                <ChatIcon sx={{ fontSize: 32, mb: 0.5, opacity: 0.6 }} />
                                                <Typography variant="caption" display="block">
                                                    No messages yet. Share messages, docs, images, or videos.
                                                </Typography>
                                            </Box>
                                        ) : (
                                            chatMessages.map((msg) => {
                                                const isHostMsg = msg.senderRole === 'host';
                                                return (
                                                    <Box
                                                        key={msg.id}
                                                        sx={{
                                                            p: 1.1,
                                                            borderRadius: '10px',
                                                            backgroundColor: isHostMsg ? 'rgba(16, 185, 129, 0.18)' : 'rgba(30, 41, 59, 0.85)',
                                                            border: `1px solid ${isHostMsg ? 'rgba(16, 185, 129, 0.4)' : 'rgba(148,163,184,0.18)'}`,
                                                        }}
                                                    >
                                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.25 }}>
                                                            <Typography variant="caption" sx={{ fontWeight: 800, color: isHostMsg ? '#34D399' : '#7DD3FC' }}>
                                                                {msg.senderName}
                                                            </Typography>
                                                            <Typography variant="caption" sx={{ fontSize: '0.66rem', color: '#94A3B8' }}>
                                                                {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                                                            </Typography>
                                                        </Box>
                                                        {msg.text && (
                                                            <Typography variant="body2" sx={{ fontSize: '0.82rem', color: '#F1F5F9', wordBreak: 'break-word' }}>
                                                                {msg.text}
                                                            </Typography>
                                                        )}
                                                        <LiveChatAttachmentPreview attachment={msg.attachment} darkSurface />
                                                    </Box>
                                                );
                                            })
                                        )}
                                        <div ref={chatBottomRef} />
                                    </Box>

                                    {pendingFile && (
                                        <Box
                                            sx={{
                                                px: 1.5,
                                                py: 0.75,
                                                borderTop: '1px solid rgba(148,163,184,0.18)',
                                                backgroundColor: 'rgba(30, 41, 59, 0.9)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                gap: 1,
                                            }}
                                        >
                                            <Typography variant="caption" noWrap sx={{ color: '#7DD3FC', fontWeight: 700, flex: 1 }}>
                                                📎 {pendingFile.name} ({formatChatFileSize(pendingFile.size)})
                                            </Typography>
                                            <IconButton size="small" onClick={() => setPendingFile(null)} sx={{ color: '#CBD5E1', p: 0.25 }}>
                                                <CloseIcon sx={{ fontSize: 15 }} />
                                            </IconButton>
                                        </Box>
                                    )}

                                    <Box
                                        component="form"
                                        onSubmit={handleSendChat}
                                        sx={{
                                            p: 1.5,
                                            borderTop: '1px solid rgba(148, 163, 184, 0.18)',
                                            display: 'flex',
                                            gap: 0.75,
                                            alignItems: 'center',
                                        }}
                                    >
                                        <Tooltip title="Attach Document, Image, or Video">
                                            <span>
                                                <IconButton
                                                    size="small"
                                                    disabled={!hostCanSendChat || uploadingFile}
                                                    onClick={() => chatFileInputRef.current?.click()}
                                                    sx={{
                                                        borderRadius: '10px',
                                                        backgroundColor: '#1E293B',
                                                        color: '#CBD5E1',
                                                        '&:hover': { backgroundColor: '#334155', color: '#FFFFFF' },
                                                    }}
                                                >
                                                    <AttachFileIcon fontSize="small" />
                                                </IconButton>
                                            </span>
                                        </Tooltip>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            disabled={!hostCanSendChat || uploadingFile}
                                            placeholder={
                                                hostCanSendChat
                                                    ? 'Message or attach file...'
                                                    : chatPermissions.mode === 'students_only'
                                                        ? 'Set to Students Only'
                                                        : 'Chat is disabled'
                                            }
                                            value={chatInput}
                                            onChange={(e) => setChatInput(e.target.value)}
                                            sx={{
                                                '& .MuiOutlinedInput-root': {
                                                    borderRadius: '10px',
                                                    backgroundColor: '#1E293B',
                                                    color: '#F8FAFC',
                                                    '& fieldset': { borderColor: 'rgba(148,163,184,0.28)' },
                                                },
                                            }}
                                        />
                                        <IconButton
                                            type="submit"
                                            disabled={(!chatInput.trim() && !pendingFile) || !hostCanSendChat || uploadingFile}
                                            sx={{
                                                borderRadius: '10px',
                                                backgroundColor: '#4F46E5',
                                                color: '#FFFFFF',
                                                '&:hover': { backgroundColor: '#4338CA' },
                                                '&.Mui-disabled': { backgroundColor: '#1E293B', color: '#64748B' },
                                            }}
                                        >
                                            {uploadingFile ? <CircularProgress size={18} color="inherit" /> : <SendIcon fontSize="small" />}
                                        </IconButton>
                                    </Box>
                                </Box>
                            )}
                        </Box>

                        {/* Studio Control Bar */}
                        <Box
                            sx={{
                                p: 2,
                                borderTop: `1px solid ${darkMode ? 'rgba(148,163,184,0.14)' : '#E2E8F0'}`,
                                backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                            }}
                        >
                            {mediaError && (
                                <Alert severity="warning" sx={{ mb: 2, borderRadius: '10px', py: 0.25 }}>
                                    {mediaError}
                                </Alert>
                            )}

                            {/* Media Toggle Buttons */}
                            <Box
                                sx={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: 1,
                                    mb: 2,
                                }}
                            >
                                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                    <Button
                                        size="small"
                                        variant={videoEnabled ? 'contained' : 'outlined'}
                                        color={videoEnabled ? 'primary' : 'error'}
                                        startIcon={videoEnabled ? <CamOnIcon /> : <CamOffIcon />}
                                        onClick={handleToggleVideo}
                                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap', px: 1.75, py: 0.7 }}
                                    >
                                        {videoEnabled ? 'Camera On' : 'Camera Off'}
                                    </Button>
                                    <Button
                                        size="small"
                                        variant={audioEnabled ? 'contained' : 'outlined'}
                                        color={audioEnabled ? 'primary' : 'error'}
                                        startIcon={audioEnabled ? <MicOnIcon /> : <MicOffIcon />}
                                        onClick={handleToggleAudio}
                                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap', px: 1.75, py: 0.7 }}
                                    >
                                        {audioEnabled ? 'Mic On' : 'Mic Muted'}
                                    </Button>
                                    <Button
                                        size="small"
                                        variant={screenSharing ? 'contained' : 'outlined'}
                                        color={screenSharing ? 'info' : 'inherit'}
                                        startIcon={screenSharing ? <StopScreenShareIcon /> : <ScreenShareIcon />}
                                        onClick={handleToggleScreenShare}
                                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap', px: 1.75, py: 0.7 }}
                                    >
                                        {screenSharing ? 'Stop Screen' : 'Share Screen'}
                                    </Button>
                                    {isBuiltinLive && (
                                        <Button
                                            size="small"
                                            variant={isRecording ? 'contained' : 'outlined'}
                                            color="error"
                                            disabled={savingRecording}
                                            startIcon={<RecordIcon />}
                                            onClick={isRecording ? stopBuiltinRecording : openRecordSetupDialog}
                                            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap', px: 1.75, py: 0.7 }}
                                        >
                                            {savingRecording
                                                ? 'Saving Recording...'
                                                : isRecording
                                                    ? `Stop Rec (${formatDuration(recordingSec)})`
                                                    : 'Record Live Class'}
                                        </Button>
                                    )}
                                    {!isBuiltinLive && mediaReady && (
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            color="error"
                                            startIcon={<EndStreamIcon />}
                                            onClick={releaseAllMedia}
                                            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap', px: 1.75, py: 0.7 }}
                                        >
                                            Stop Preview
                                        </Button>
                                    )}
                                </Stack>

                                <Stack direction="row" spacing={0.5}>
                                    <Tooltip title="Refresh Camera & Microphone List">
                                        <IconButton size="small" onClick={() => refreshDevices()}>
                                            <RefreshIcon fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                    <Tooltip title="Fullscreen Stage">
                                        <IconButton size="small" onClick={handleFullscreen}>
                                            <FullscreenIcon fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                </Stack>
                            </Box>

                            {/* Camera Input, Mic Input & Video Quality Selectors */}
                            <Grid container spacing={1.5}>
                                <Grid item xs={12} sm={5}>
                                    <FormControl fullWidth size="small" sx={inputSx} disabled={switchingDevice}>
                                        <InputLabel>Camera Input (Video)</InputLabel>
                                        <Select
                                            value={
                                                selectedVideoId === 'none' || videoDevices.some((d) => d.deviceId === selectedVideoId)
                                                    ? selectedVideoId
                                                    : ''
                                            }
                                            label="Camera Input (Video)"
                                            onChange={(e) => handleVideoDeviceChange(e.target.value)}
                                        >
                                            {videoDevices.map((d, idx) => (
                                                <MenuItem key={d.deviceId} value={d.deviceId}>
                                                    {d.label || `Camera ${idx + 1}`}
                                                </MenuItem>
                                            ))}
                                            <MenuItem value="none">No Camera (Audio / Screen Only)</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                                <Grid item xs={12} sm={5}>
                                    <FormControl fullWidth size="small" sx={inputSx} disabled={switchingDevice}>
                                        <InputLabel>Microphone Input (Audio)</InputLabel>
                                        <Select
                                            value={
                                                selectedAudioId === 'none' || audioDevices.some((d) => d.deviceId === selectedAudioId)
                                                    ? selectedAudioId
                                                    : ''
                                            }
                                            label="Microphone Input (Audio)"
                                            onChange={(e) => handleAudioDeviceChange(e.target.value)}
                                        >
                                            {audioDevices.map((d, idx) => (
                                                <MenuItem key={d.deviceId} value={d.deviceId}>
                                                    {d.label || `Microphone ${idx + 1}`}
                                                </MenuItem>
                                            ))}
                                            <MenuItem value="none">No Microphone (Video Only)</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                                <Grid item xs={12} sm={2}>
                                    <FormControl fullWidth size="small" sx={inputSx} disabled={switchingDevice || selectedVideoId === 'none'}>
                                        <InputLabel>Quality</InputLabel>
                                        <Select
                                            value={videoQuality}
                                            label="Quality"
                                            onChange={(e) => handleQualityChange(e.target.value)}
                                        >
                                            <MenuItem value="480p">480p</MenuItem>
                                            <MenuItem value="720p">720p HD</MenuItem>
                                            <MenuItem value="1080p">1080p</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                            </Grid>

                            {/* Live Mic Input Level Bar */}
                            <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: darkMode ? '#94A3B8' : '#64748B', whiteSpace: 'nowrap' }}>
                                    Mic Level:
                                </Typography>
                                <Box sx={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: darkMode ? 'rgba(148,163,184,0.18)' : '#E2E8F0', overflow: 'hidden' }}>
                                    <Box
                                        sx={{
                                            width: `${audioEnabled && selectedAudioId !== 'none' ? audioLevel : 0}%`,
                                            height: '100%',
                                            backgroundColor: audioLevel > 75 ? '#F59E0B' : '#10B981',
                                            transition: 'width 80ms linear',
                                        }}
                                    />
                                </Box>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: audioEnabled && selectedAudioId !== 'none' ? '#10B981' : '#94A3B8', minWidth: 52, textAlign: 'right' }}>
                                    {selectedAudioId === 'none' ? 'Off' : audioEnabled ? `${audioLevel}%` : 'Muted'}
                                </Typography>
                            </Box>
                        </Box>
                    </Paper>
                </Grid>

                {/* RIGHT: Pre-Live Launch Setup OR Live Chat & Viewers Roster */}
                <Grid item xs={12} lg={isBuiltinLive ? 4 : 5}>
                    {!isBuiltinLive ? (
                        <Paper elevation={0} sx={{ ...cardSurfaceSx, p: 3, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                            <Box>
                                <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A', mb: 0.5 }}>
                                    Go Live to Class Students
                                </Typography>
                                <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mb: 2.5 }}>
                                    Enrolled students will be notified and can watch your live stream directly after logging into their portal — no external link needed.
                                </Typography>

                                <Stack spacing={2}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label="Live Session Title / Topic *"
                                        value={sessionTitle}
                                        onChange={(e) => setSessionTitle(e.target.value)}
                                        sx={inputSx}
                                    />
                                    <TextField
                                        fullWidth
                                        size="small"
                                        multiline
                                        rows={3}
                                        label="Instructions / Notes for Students (Optional)"
                                        placeholder="e.g., Today we cover Integration by Parts. Keep your tutorial sheet ready..."
                                        value={sessionNotes}
                                        onChange={(e) => setSessionNotes(e.target.value)}
                                        sx={inputSx}
                                    />
                                    <FormControlLabel
                                        control={
                                            <Switch
                                                checked={notifyStudents}
                                                onChange={(e) => setNotifyStudents(e.target.checked)}
                                            />
                                        }
                                        label="Send instant live notification to all enrolled students"
                                    />
                                </Stack>
                            </Box>

                            <Box sx={{ mt: 3 }}>
                                <Button
                                    fullWidth
                                    size="large"
                                    variant="contained"
                                    disabled={startingSession}
                                    startIcon={<LivePulseIcon />}
                                    onClick={handleGoLive}
                                    sx={{
                                        py: 1.4,
                                        borderRadius: '12px',
                                        textTransform: 'none',
                                        fontWeight: 800,
                                        fontSize: '0.98rem',
                                        background: 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
                                        boxShadow: '0 8px 20px rgba(16, 185, 129, 0.35)',
                                        '&:hover': { background: 'linear-gradient(135deg, #047857 0%, #059669 100%)' },
                                    }}
                                >
                                    {startingSession ? 'Starting Live Stream...' : 'Go Live Now (Built-in Stream)'}
                                </Button>

                                {onOpenThirdPartyDialog && (
                                    <Box sx={{ textAlign: 'center', mt: 1.75 }}>
                                        <Button
                                            size="small"
                                            onClick={onOpenThirdPartyDialog}
                                            startIcon={<ExternalLinkIcon sx={{ fontSize: 15 }} />}
                                            sx={{
                                                textTransform: 'none',
                                                fontWeight: 600,
                                                color: darkMode ? '#94A3B8' : '#64748B',
                                            }}
                                        >
                                            Prefer Zoom, Google Meet, or external link? (Secondary)
                                        </Button>
                                    </Box>
                                )}
                            </Box>
                        </Paper>
                    ) : (
                        <Paper
                            elevation={0}
                            sx={{
                                ...cardSurfaceSx,
                                height: { xs: 440, lg: '100%' },
                                minHeight: 420,
                                maxHeight: 580,
                                display: 'flex',
                                flexDirection: 'column',
                                overflow: 'hidden',
                            }}
                        >
                            <Tabs
                                value={sideTab}
                                onChange={(_, v) => setSideTab(v)}
                                variant="fullWidth"
                                sx={{
                                    borderBottom: `1px solid ${darkMode ? 'rgba(148,163,184,0.14)' : '#E2E8F0'}`,
                                    '& .MuiTab-root': { textTransform: 'none', fontWeight: 700, minHeight: 46 },
                                }}
                            >
                                <Tab icon={<ChatIcon fontSize="small" />} iconPosition="start" label={`Live Chat (${chatMessages.length})`} />
                                <Tab
                                    icon={
                                        <Badge badgeContent={raisedHandCount} color="warning">
                                            <ViewersIcon fontSize="small" />
                                        </Badge>
                                    }
                                    iconPosition="start"
                                    label={`Students (${viewers.length})`}
                                />
                            </Tabs>

                            {sideTab === 0 ? (
                                <>
                                    {/* Host Chat Permission Settings Bar */}
                                    <Box
                                        sx={{
                                            px: 1.75,
                                            py: 1.25,
                                            borderBottom: `1px solid ${darkMode ? 'rgba(148,163,184,0.14)' : '#E2E8F0'}`,
                                            backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.65)' : '#F8FAFC',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: 0.85,
                                        }}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                                            <Typography variant="caption" sx={{ fontWeight: 800, color: darkMode ? '#94A3B8' : '#64748B', whiteSpace: 'nowrap' }}>
                                                WHO CAN CHAT:
                                            </Typography>
                                            <Chip
                                                size="small"
                                                label={chatModeMeta.shortLabel}
                                                sx={{
                                                    height: 20,
                                                    fontSize: '0.68rem',
                                                    fontWeight: 700,
                                                    backgroundColor: `${chatModeMeta.color}20`,
                                                    color: chatModeMeta.color,
                                                    borderRadius: '6px',
                                                }}
                                            />
                                        </Box>
                                        <FormControl fullWidth size="small" sx={inputSx}>
                                            <Select
                                                value={chatPermissions.mode}
                                                onChange={(e) => updateChatPermissions({ mode: e.target.value })}
                                                sx={{ fontSize: '0.8rem', fontWeight: 600 }}
                                            >
                                                {CHAT_MODE_OPTIONS.map((opt) => (
                                                    <MenuItem key={opt.value} value={opt.value} sx={{ fontSize: '0.82rem' }}>
                                                        {opt.label}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                        {(chatPermissions.mode === 'everyone' || chatPermissions.mode === 'students_only') && (
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <Typography variant="caption" sx={{ fontWeight: 600, color: darkMode ? '#CBD5E1' : '#475569' }}>
                                                    Allow student files (docs, images &amp; videos)
                                                </Typography>
                                                <Switch
                                                    size="small"
                                                    checked={chatPermissions.allowStudentAttachments}
                                                    onChange={(e) => updateChatPermissions({ allowStudentAttachments: e.target.checked })}
                                                />
                                            </Box>
                                        )}
                                    </Box>

                                    <Box sx={{ flex: 1, overflowY: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                                        {chatMessages.length === 0 ? (
                                            <Box sx={{ my: 'auto', textAlign: 'center', color: darkMode ? '#64748B' : '#94A3B8' }}>
                                                <ChatIcon sx={{ fontSize: 36, mb: 0.75, opacity: 0.6 }} />
                                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                    Live class chat is ready
                                                </Typography>
                                                <Typography variant="caption">
                                                    Send messages, documents, images, or videos to your live class.
                                                </Typography>
                                            </Box>
                                        ) : (
                                            chatMessages.map((msg) => {
                                                const isHostMsg = msg.senderRole === 'host';
                                                return (
                                                    <Box
                                                        key={msg.id}
                                                        sx={{
                                                            p: 1.25,
                                                            borderRadius: '10px',
                                                            backgroundColor: isHostMsg
                                                                ? darkMode
                                                                    ? 'rgba(16, 185, 129, 0.16)'
                                                                    : '#ECFDF5'
                                                                : darkMode
                                                                    ? '#0F172A'
                                                                    : '#F8FAFC',
                                                            border: `1px solid ${
                                                                isHostMsg
                                                                    ? 'rgba(16, 185, 129, 0.35)'
                                                                    : darkMode
                                                                        ? 'rgba(148,163,184,0.14)'
                                                                        : '#E2E8F0'
                                                            }`,
                                                        }}
                                                    >
                                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.3 }}>
                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                                                                <Typography variant="caption" sx={{ fontWeight: 800, color: isHostMsg ? '#059669' : 'var(--org-primary, #4F46E5)' }}>
                                                                    {msg.senderName}
                                                                </Typography>
                                                                {isHostMsg && (
                                                                    <Chip size="small" label="HOST" sx={{ height: 16, fontSize: '0.6rem', fontWeight: 800, backgroundColor: '#059669', color: '#FFFFFF' }} />
                                                                )}
                                                            </Box>
                                                            <Typography variant="caption" sx={{ fontSize: '0.68rem', color: darkMode ? '#64748B' : '#94A3B8' }}>
                                                                {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                                                            </Typography>
                                                        </Box>
                                                        {msg.text && (
                                                            <Typography variant="body2" sx={{ fontSize: '0.84rem', wordBreak: 'break-word' }}>
                                                                {msg.text}
                                                            </Typography>
                                                        )}
                                                        <LiveChatAttachmentPreview attachment={msg.attachment} darkSurface={darkMode} />
                                                    </Box>
                                                );
                                            })
                                        )}
                                        <div ref={chatBottomRef} />
                                    </Box>

                                    {pendingFile && (
                                        <Box
                                            sx={{
                                                px: 1.75,
                                                py: 0.75,
                                                borderTop: `1px solid ${darkMode ? 'rgba(148,163,184,0.14)' : '#E2E8F0'}`,
                                                backgroundColor: darkMode ? '#0F172A' : '#EFF6FF',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                gap: 1,
                                            }}
                                        >
                                            <Typography variant="caption" noWrap sx={{ fontWeight: 700, color: '#0284C7', flex: 1 }}>
                                                📎 {pendingFile.name} ({formatChatFileSize(pendingFile.size)})
                                            </Typography>
                                            <IconButton size="small" onClick={() => setPendingFile(null)} sx={{ p: 0.25 }}>
                                                <CloseIcon sx={{ fontSize: 15 }} />
                                            </IconButton>
                                        </Box>
                                    )}

                                    <Divider />
                                    <Box
                                        component="form"
                                        onSubmit={handleSendChat}
                                        sx={{ p: 1.5, display: 'flex', gap: 0.75, alignItems: 'center' }}
                                    >
                                        <Tooltip title="Attach Document, Image, or Video">
                                            <span>
                                                <IconButton
                                                    size="small"
                                                    disabled={!hostCanSendChat || uploadingFile}
                                                    onClick={() => chatFileInputRef.current?.click()}
                                                    sx={{
                                                        borderRadius: '10px',
                                                        border: `1px solid ${darkMode ? 'rgba(148,163,184,0.24)' : '#CBD5E1'}`,
                                                        color: darkMode ? '#CBD5E1' : '#475569',
                                                    }}
                                                >
                                                    <AttachFileIcon fontSize="small" />
                                                </IconButton>
                                            </span>
                                        </Tooltip>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            disabled={!hostCanSendChat || uploadingFile}
                                            placeholder={
                                                hostCanSendChat
                                                    ? 'Message or attach doc / image / video...'
                                                    : chatPermissions.mode === 'students_only'
                                                        ? 'Chat set to Students Only'
                                                        : 'Chat is currently disabled'
                                            }
                                            value={chatInput}
                                            onChange={(e) => setChatInput(e.target.value)}
                                            sx={inputSx}
                                        />
                                        <IconButton
                                            type="submit"
                                            color="primary"
                                            disabled={(!chatInput.trim() && !pendingFile) || !hostCanSendChat || uploadingFile}
                                            sx={{
                                                borderRadius: '10px',
                                                backgroundColor: 'var(--org-primary, #4F46E5)',
                                                color: '#FFFFFF',
                                                '&:hover': { backgroundColor: 'var(--org-primary-dark, #4338CA)' },
                                                '&.Mui-disabled': { backgroundColor: darkMode ? '#1E293B' : '#E2E8F0', color: '#94A3B8' },
                                            }}
                                        >
                                            {uploadingFile ? <CircularProgress size={18} color="inherit" /> : <SendIcon fontSize="small" />}
                                        </IconButton>
                                    </Box>
                                </>
                            ) : (
                                <Box sx={{ flex: 1, overflowY: 'auto', p: 2 }}>
                                    {viewers.length === 0 ? (
                                        <Box sx={{ textAlign: 'center', py: 6, color: darkMode ? '#64748B' : '#94A3B8' }}>
                                            <ViewersIcon sx={{ fontSize: 40, mb: 1, opacity: 0.5 }} />
                                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                Waiting for students to join...
                                            </Typography>
                                            <Typography variant="caption">
                                                Students see the LIVE banner inside their Class LMS.
                                            </Typography>
                                        </Box>
                                    ) : (
                                        <Stack spacing={1}>
                                            {[...viewers]
                                                .sort((a, b) => Number(b.handRaised) - Number(a.handRaised))
                                                .map((v) => (
                                                    <Box
                                                        key={v.socketId}
                                                        sx={{
                                                            p: 1.25,
                                                            borderRadius: '10px',
                                                            backgroundColor: v.handRaised
                                                                ? darkMode
                                                                    ? 'rgba(245, 158, 11, 0.16)'
                                                                    : '#FFFBEB'
                                                                : darkMode
                                                                    ? '#0F172A'
                                                                    : '#F8FAFC',
                                                            border: `1px solid ${v.handRaised ? '#F59E0B' : darkMode ? 'rgba(148,163,184,0.14)' : '#E2E8F0'}`,
                                                            display: 'flex',
                                                            justifyContent: 'space-between',
                                                            alignItems: 'center',
                                                        }}
                                                    >
                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                                            <Avatar sx={{ width: 32, height: 32, fontSize: '0.82rem', fontWeight: 700, backgroundColor: 'var(--org-primary, #4F46E5)' }}>
                                                                {(v.name || 'S').charAt(0).toUpperCase()}
                                                            </Avatar>
                                                            <Box>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                                    {v.name}
                                                                </Typography>
                                                                <Typography variant="caption" sx={{ color: darkMode ? '#64748B' : '#94A3B8' }}>
                                                                    {v.userId}
                                                                </Typography>
                                                            </Box>
                                                        </Box>
                                                        {v.handRaised && (
                                                            <Chip
                                                                size="small"
                                                                icon={<HandIcon sx={{ fontSize: '14px !important' }} />}
                                                                label="Hand Raised"
                                                                sx={{ fontWeight: 700, backgroundColor: '#F59E0B', color: '#FFFFFF', height: 22 }}
                                                            />
                                                        )}
                                                    </Box>
                                                ))}
                                        </Stack>
                                    )}
                                </Box>
                            )}
                        </Paper>
                    )}
                </Grid>
            </Grid>

            {/* Start Recording Settings Dialog (Choose Recording Part + Existing or New Material Section) */}
            <Dialog
                open={recordSetupOpen}
                onClose={() => setRecordSetupOpen(false)}
                maxWidth="sm"
                fullWidth
                container={isFullscreen ? () => stageRef.current || document.body : undefined}
                PaperProps={{
                    sx: {
                        borderRadius: '16px',
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                    },
                }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <RecordIcon sx={{ color: '#DC2626' }} />
                        Start Live Class Recording
                    </Box>
                    <IconButton size="small" onClick={() => setRecordSetupOpen(false)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ pt: 2.5 }}>
                    <Stack spacing={2.25}>
                        {/* Recording Part Picker */}
                        <Box>
                            <Typography variant="caption" sx={{ fontWeight: 800, color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mb: 0.85 }}>
                                RECORDING PART / SEGMENT
                            </Typography>
                            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1.25 }}>
                                {['Part 1', 'Part 2', 'Part 3', 'Full Session', 'Q&A'].map((preset) => {
                                    const active = recordConfig.part_label === preset;
                                    return (
                                        <Chip
                                            key={preset}
                                            size="small"
                                            label={preset}
                                            clickable
                                            onClick={() =>
                                                setRecordConfig((prev) => ({
                                                    ...prev,
                                                    part_label: preset,
                                                    title: `${activeSession?.title || className || 'Live Class'} — ${preset}`,
                                                }))
                                            }
                                            sx={{
                                                fontWeight: 700,
                                                borderRadius: '8px',
                                                backgroundColor: active ? 'var(--org-primary, #4F46E5)' : darkMode ? '#1E293B' : '#F1F5F9',
                                                color: active ? '#FFFFFF' : darkMode ? '#CBD5E1' : '#334155',
                                                '&:hover': {
                                                    backgroundColor: active ? 'var(--org-primary-dark, #4338CA)' : darkMode ? '#334155' : '#E2E8F0',
                                                },
                                            }}
                                        />
                                    );
                                })}
                            </Stack>
                            <Grid container spacing={1.5}>
                                <Grid item xs={12} sm={4}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label="Part Label"
                                        placeholder="e.g., Part 1"
                                        value={recordConfig.part_label}
                                        onChange={(e) => setRecordConfig((p) => ({ ...p, part_label: e.target.value }))}
                                        sx={inputSx}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={8}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label="Recording Title *"
                                        value={recordConfig.title}
                                        onChange={(e) => setRecordConfig((p) => ({ ...p, title: e.target.value }))}
                                        sx={inputSx}
                                    />
                                </Grid>
                            </Grid>
                        </Box>

                        {/* Destination Material Section Picker */}
                        <Box>
                            <Typography variant="caption" sx={{ fontWeight: 800, color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mb: 1 }}>
                                SAVE TO MATERIAL SECTION
                            </Typography>
                            <Stack direction="row" spacing={1} sx={{ mb: 1.75 }}>
                                <Button
                                    fullWidth
                                    size="small"
                                    variant={recordConfig.section_mode === 'existing' ? 'contained' : 'outlined'}
                                    startIcon={<SectionIcon fontSize="small" />}
                                    onClick={() => setRecordConfig((p) => ({ ...p, section_mode: 'existing' }))}
                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, py: 0.9 }}
                                >
                                    Existing Section
                                </Button>
                                <Button
                                    fullWidth
                                    size="small"
                                    variant={recordConfig.section_mode === 'new' ? 'contained' : 'outlined'}
                                    startIcon={<NewSectionIcon fontSize="small" />}
                                    onClick={() => setRecordConfig((p) => ({ ...p, section_mode: 'new' }))}
                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, py: 0.9 }}
                                >
                                    Create New Section
                                </Button>
                            </Stack>

                            {recordConfig.section_mode === 'existing' ? (
                                <FormControl fullWidth size="small" sx={inputSx}>
                                    <InputLabel>Select Material Section</InputLabel>
                                    <Select
                                        value={recordConfig.section_id}
                                        label="Select Material Section"
                                        MenuProps={isFullscreen ? { container: () => stageRef.current || document.body } : undefined}
                                        onChange={(e) => setRecordConfig((p) => ({ ...p, section_id: e.target.value }))}
                                    >
                                        <MenuItem value="">Default — Recorded Live Classes</MenuItem>
                                        {sections.map((sec) => (
                                            <MenuItem key={sec.id} value={String(sec.id)}>
                                                {sec.section_date ? `${sec.section_date} — ` : ''}
                                                {sec.topic}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            ) : (
                                <Stack spacing={1.5}>
                                    <Grid container spacing={1.5}>
                                        <Grid item xs={12} sm={7}>
                                            <TextField
                                                fullWidth
                                                size="small"
                                                label="New Section Topic *"
                                                placeholder="e.g., Week 03 — Integration"
                                                value={recordConfig.new_section_topic}
                                                onChange={(e) => setRecordConfig((p) => ({ ...p, new_section_topic: e.target.value }))}
                                                sx={inputSx}
                                            />
                                        </Grid>
                                        <Grid item xs={12} sm={5}>
                                            <TextField
                                                fullWidth
                                                size="small"
                                                type="date"
                                                label="Section Date"
                                                InputLabelProps={{ shrink: true }}
                                                value={recordConfig.new_section_date}
                                                onChange={(e) => setRecordConfig((p) => ({ ...p, new_section_date: e.target.value }))}
                                                sx={inputSx}
                                            />
                                        </Grid>
                                    </Grid>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label="Section Description (Optional)"
                                        placeholder="Short note about this lesson section..."
                                        value={recordConfig.new_section_description}
                                        onChange={(e) => setRecordConfig((p) => ({ ...p, new_section_description: e.target.value }))}
                                        sx={inputSx}
                                    />
                                </Stack>
                            )}
                        </Box>

                        {/* Save Path (Server Folder Browser + Optional Local PC Location) */}
                        <Box>
                            <Typography variant="caption" sx={{ fontWeight: 800, color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mb: 0.85 }}>
                                RECORDING SAVE PATH
                            </Typography>
                            <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    label="Server Save Folder Path"
                                    placeholder={`e.g., ${classId}/2026-Term1`}
                                    value={recordConfig.save_path}
                                    onChange={(e) => setRecordConfig((p) => ({ ...p, save_path: e.target.value }))}
                                    helperText={`Server path: /uploads/recordings/${(recordConfig.save_path || '').replace(/^\/+|\/+$/g, '') || 'default'}/`}
                                    sx={inputSx}
                                />
                                <Button
                                    variant="outlined"
                                    startIcon={<SavePathIcon fontSize="small" />}
                                    onClick={openServerFolderBrowser}
                                    sx={{
                                        mt: 0.2,
                                        height: 38,
                                        px: 1.75,
                                        borderRadius: '10px',
                                        textTransform: 'none',
                                        fontWeight: 700,
                                        whiteSpace: 'nowrap',
                                        flexShrink: 0,
                                    }}
                                >
                                    Browse Folder
                                </Button>
                            </Box>

                            <Box
                                sx={{
                                    mt: 1.25,
                                    p: 1.5,
                                    borderRadius: '10px',
                                    backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.55)' : '#F8FAFC',
                                    border: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}`,
                                }}
                            >
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                                    <FormControlLabel
                                        sx={{ m: 0 }}
                                        control={
                                            <Switch
                                                size="small"
                                                checked={recordConfig.save_local_copy}
                                                onChange={(e) => setRecordConfig((p) => ({ ...p, save_local_copy: e.target.checked }))}
                                            />
                                        }
                                        label={
                                            <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                                                Also download a copy to my computer
                                            </Typography>
                                        }
                                    />
                                    {typeof window.showSaveFilePicker === 'function' && (
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            startIcon={<SavePathIcon fontSize="small" />}
                                            onClick={handlePickLocalSavePath}
                                            sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
                                        >
                                            Choose PC File
                                        </Button>
                                    )}
                                </Box>
                                {recordConfig.save_local_copy && (
                                    <Box sx={{ mt: 1.25 }}>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            label="Local Copy File Name (.webm)"
                                            placeholder="e.g., Math-Theory-Part1.webm"
                                            value={recordConfig.local_file_name}
                                            onChange={(e) => setRecordConfig((p) => ({ ...p, local_file_name: e.target.value }))}
                                            sx={inputSx}
                                        />
                                        <Typography
                                            variant="caption"
                                            sx={{
                                                display: 'block',
                                                mt: 0.6,
                                                color: '#0284C7',
                                                fontWeight: 600,
                                                overflowWrap: 'anywhere',
                                            }}
                                        >
                                            {recordConfig.local_save_label ||
                                                'Saves automatically to your browser Downloads folder when recording stops.'}
                                        </Typography>
                                    </Box>
                                )}
                            </Box>
                        </Box>

                        <FormControlLabel
                            control={
                                <Switch
                                    checked={recordConfig.is_public}
                                    onChange={(e) => setRecordConfig((p) => ({ ...p, is_public: e.target.checked }))}
                                />
                            }
                            label="Publish immediately to enrolled students (protected playback)"
                        />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
                    <Button onClick={() => setRecordSetupOpen(false)} sx={{ textTransform: 'none', fontWeight: 600 }}>
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        color="error"
                        startIcon={<RecordIcon />}
                        onClick={() => startBuiltinRecording(recordConfig)}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            px: 2.5,
                            whiteSpace: 'nowrap',
                        }}
                    >
                        Start Recording Now
                    </Button>
                </DialogActions>
            </Dialog>

            {/* In-App Server Folder Browser Dialog (Works in Brave, Chrome, Edge & Firefox) */}
            <Dialog
                open={folderBrowserOpen}
                onClose={() => setFolderBrowserOpen(false)}
                maxWidth="xs"
                fullWidth
                container={isFullscreen ? () => stageRef.current || document.body : undefined}
                PaperProps={{
                    sx: {
                        borderRadius: '16px',
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                    },
                }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <SavePathIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                        Choose Recording Folder
                    </Box>
                    <IconButton size="small" onClick={() => setFolderBrowserOpen(false)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ pt: 2 }}>
                    {/* Current Path Breadcrumb */}
                    <Box
                        sx={{
                            mb: 1.5,
                            p: 1,
                            borderRadius: '10px',
                            backgroundColor: darkMode ? '#0F172A' : '#F1F5F9',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 1,
                        }}
                    >
                        <Typography variant="caption" sx={{ fontWeight: 700, color: darkMode ? '#E2E8F0' : '#334155', overflowWrap: 'anywhere' }}>
                            /recordings{folderBrowserPath ? `/${folderBrowserPath}` : ''}
                        </Typography>
                        {folderBrowserPath && (
                            <Button
                                size="small"
                                onClick={() => {
                                    const parts = folderBrowserPath.split('/').filter(Boolean);
                                    parts.pop();
                                    fetchServerFolders(parts.join('/'));
                                }}
                                sx={{ textTransform: 'none', fontWeight: 700, minWidth: 'auto', px: 1, whiteSpace: 'nowrap' }}
                            >
                                Up ↑
                            </Button>
                        )}
                    </Box>

                    {/* Folder List */}
                    <Box
                        sx={{
                            minHeight: 150,
                            maxHeight: 220,
                            overflowY: 'auto',
                            borderRadius: '10px',
                            border: `1px solid ${darkMode ? 'rgba(148,163,184,0.18)' : '#E2E8F0'}`,
                            p: 1,
                            mb: 2,
                        }}
                    >
                        {folderBrowserLoading ? (
                            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 130 }}>
                                <CircularProgress size={24} />
                            </Box>
                        ) : folderBrowserItems.length === 0 ? (
                            <Box sx={{ textAlign: 'center', py: 4, color: darkMode ? '#64748B' : '#94A3B8' }}>
                                <SectionIcon sx={{ fontSize: 32, mb: 0.5, opacity: 0.5 }} />
                                <Typography variant="caption" display="block">
                                    No subfolders here yet. You can select this folder or create a new one below.
                                </Typography>
                            </Box>
                        ) : (
                            <Stack spacing={0.5}>
                                {folderBrowserItems.map((folder) => (
                                    <Button
                                        key={folder.path}
                                        fullWidth
                                        size="small"
                                        startIcon={<SectionIcon sx={{ color: '#F59E0B' }} />}
                                        onClick={() => fetchServerFolders(folder.path)}
                                        sx={{
                                            justifyContent: 'flex-start',
                                            textTransform: 'none',
                                            fontWeight: 600,
                                            borderRadius: '8px',
                                            color: darkMode ? '#E2E8F0' : '#0F172A',
                                            '&:hover': { backgroundColor: darkMode ? 'rgba(148,163,184,0.12)' : '#F1F5F9' },
                                        }}
                                    >
                                        {folder.name}
                                    </Button>
                                ))}
                            </Stack>
                        )}
                    </Box>

                    {/* Create New Subfolder */}
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <TextField
                            fullWidth
                            size="small"
                            placeholder="New folder name (e.g., Week-01)"
                            value={newFolderName}
                            onChange={(e) => setNewFolderName(e.target.value)}
                            sx={inputSx}
                        />
                        <Button
                            variant="outlined"
                            disabled={!newFolderName.trim() || creatingFolder}
                            startIcon={<NewSectionIcon fontSize="small" />}
                            onClick={handleCreateServerFolder}
                            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}
                        >
                            Create
                        </Button>
                    </Box>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
                    <Button onClick={() => setFolderBrowserOpen(false)} sx={{ textTransform: 'none', fontWeight: 600 }}>
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        onClick={() => {
                            setRecordConfig((prev) => ({ ...prev, save_path: folderBrowserPath }));
                            setFolderBrowserOpen(false);
                        }}
                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
                    >
                        Select This Folder
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default LiveStreamHostStudio;
