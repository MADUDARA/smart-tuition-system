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
    Slider,
    Tooltip,
    Divider,
    Stack,
    CircularProgress,
    Badge,
} from '@mui/material';
import {
    VolumeUp as VolumeUpIcon,
    VolumeOff as VolumeOffIcon,
    Fullscreen as FullscreenIcon,
    FullscreenExit as FullscreenExitIcon,
    ExitToApp as LeaveIcon,
    Sensors as LivePulseIcon,
    People as ViewersIcon,
    Chat as ChatIcon,
    SpeakerNotesOff as ChatDisabledIcon,
    AttachFile as AttachFileIcon,
    Close as CloseIcon,
    Send as SendIcon,
    PanTool as HandIcon,
    Refresh as ReconnectIcon,
    VideocamOff as CamOffIcon,
    MicOff as MicOffIcon,
    ScreenShare as ScreenShareIcon,
} from '@mui/icons-material';
import LiveChatAttachmentPreview, {
    getChatModeMeta,
    formatChatFileSize,
    uploadLiveChatFile,
} from './LiveChatAttachmentPreview';
import ProtectedVideoWatermark from './ProtectedVideoWatermark';

import { getBackendUrl } from '../utils/networkConfig';

const SOCKET_URL = getBackendUrl();

const ICE_SERVERS = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
    ],
};

const getLoggedInStudent = () => {
    try {
        const raw = sessionStorage.getItem('user') || localStorage.getItem('user');
        return raw ? JSON.parse(raw) : { id: 'student', name: 'Student', role: 'student' };
    } catch {
        return { id: 'student', name: 'Student', role: 'student' };
    }
};

const LiveStreamViewer = ({
    session,
    classId,
    className,
    darkMode = false,
    teacherName = '',
    allowScreenshots = false,
    allowRecording = false,
    onLeave,
    onSessionEnded,
}) => {
    const [connectionState, setConnectionState] = useState('connecting'); // connecting | waiting_host | live | ended
    const [hostOnline, setHostOnline] = useState(false);
    const [hostMediaState, setHostMediaState] = useState({
        videoEnabled: true,
        audioEnabled: true,
        screenSharing: false,
    });
    const [viewerCount, setViewerCount] = useState(1);
    const [muted, setMuted] = useState(false);
    const [needsUnmutePrompt, setNeedsUnmutePrompt] = useState(false);
    const [volume, setVolume] = useState(1);
    const [handRaised, setHandRaised] = useState(false);
    const [chatMessages, setChatMessages] = useState([]);
    const [chatInput, setChatInput] = useState('');
    const [pendingFile, setPendingFile] = useState(null);
    const [uploadingFile, setUploadingFile] = useState(false);
    const [chatError, setChatError] = useState('');
    const [chatPermissions, setChatPermissions] = useState({
        mode: 'everyone', // 'everyone' | 'staff_only' | 'students_only' | 'disabled'
        allowStudentAttachments: true,
    });
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [fullscreenChatOpen, setFullscreenChatOpen] = useState(true);

    const studentCanChat =
        (chatPermissions.mode === 'everyone' || chatPermissions.mode === 'students_only') &&
        connectionState !== 'ended';
    const studentCanAttach = studentCanChat && chatPermissions.allowStudentAttachments !== false;
    const chatModeMeta = getChatModeMeta(chatPermissions.mode);

    const videoRef = useRef(null);
    const stageRef = useRef(null);
    const chatBottomRef = useRef(null);
    const chatFileInputRef = useRef(null);
    const socketRef = useRef(null);
    const pcRef = useRef(null);
    const remoteStreamRef = useRef(null);
    const hostSocketIdRef = useRef(null);
    const pendingIceRef = useRef([]);
    const volumeRef = useRef(1);
    const onSessionEndedRef = useRef(onSessionEnded);
    const p2pConnectedRef = useRef(false);
    const relayActiveRef = useRef(false);
    const relayWatchdogRef = useRef(null);
    const mediaSourceRef = useRef(null);
    const mediaSourceUrlRef = useRef(null);
    const sourceBufferRef = useRef(null);
    const relayQueueRef = useRef([]);
    const relayMimeRef = useRef('');

    useEffect(() => {
        volumeRef.current = volume;
    }, [volume]);

    useEffect(() => {
        onSessionEndedRef.current = onSessionEnded;
    }, [onSessionEnded]);

    useEffect(() => {
        chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatMessages, isFullscreen, fullscreenChatOpen]);

    useEffect(() => {
        const handleFsChange = () => {
            setIsFullscreen(Boolean(document.fullscreenElement && document.fullscreenElement === stageRef.current));
        };
        document.addEventListener('fullscreenchange', handleFsChange);
        return () => document.removeEventListener('fullscreenchange', handleFsChange);
    }, []);

    const stopRelayPlayback = useCallback((clearVideo = false) => {
        if (relayWatchdogRef.current) {
            clearTimeout(relayWatchdogRef.current);
            relayWatchdogRef.current = null;
        }
        relayQueueRef.current = [];
        sourceBufferRef.current = null;
        if (mediaSourceRef.current) {
            try {
                if (mediaSourceRef.current.readyState === 'open') {
                    mediaSourceRef.current.endOfStream();
                }
            } catch {
                // ignore
            }
            mediaSourceRef.current = null;
        }
        if (mediaSourceUrlRef.current) {
            try {
                URL.revokeObjectURL(mediaSourceUrlRef.current);
            } catch {
                // ignore
            }
            mediaSourceUrlRef.current = null;
        }
        if (clearVideo && videoRef.current) {
            videoRef.current.removeAttribute('src');
            videoRef.current.srcObject = null;
        }
        relayActiveRef.current = false;
    }, []);

    const closePeer = useCallback(() => {
        if (relayWatchdogRef.current) {
            clearTimeout(relayWatchdogRef.current);
            relayWatchdogRef.current = null;
        }
        p2pConnectedRef.current = false;
        remoteStreamRef.current = null;
        if (pcRef.current) {
            try {
                pcRef.current.close();
            } catch {
                // ignore
            }
            pcRef.current = null;
        }
        pendingIceRef.current = [];
    }, []);

    const attemptPlayback = useCallback((videoEl) => {
        if (!videoEl) return;
        videoEl.muted = false;
        videoEl.volume = volumeRef.current;
        const playPromise = videoEl.play();
        if (playPromise && typeof playPromise.then === 'function') {
            playPromise
                .then(() => {
                    setMuted(false);
                    setNeedsUnmutePrompt(false);
                })
                .catch(() => {
                    // Browser blocked autoplay with audio — start muted and show 1-click unmute button
                    videoEl.muted = true;
                    setMuted(true);
                    setNeedsUnmutePrompt(true);
                    videoEl.play().catch(() => {});
                });
        }
    }, []);

    useEffect(() => {
        if (!session?.id) return;

        const socket = io(SOCKET_URL, {
            transports: ['websocket', 'polling'],
        });
        socketRef.current = socket;
        const student = getLoggedInStudent();

        const joinRoom = () => {
            setConnectionState('connecting');
            socket.emit('live:viewer-join', {
                sessionId: session.id,
                classId,
                user: {
                    id: student.id || student.student_id || 'student',
                    name: student.name || 'Student',
                    role: student.role || 'student',
                },
            });
        };

        socket.on('connect', joinRoom);

        socket.on('live:room-state', (state) => {
            setHostOnline(Boolean(state?.hostOnline));
            if (state?.hostMediaState) setHostMediaState(state.hostMediaState);
            if (typeof state?.viewerCount === 'number') setViewerCount(state.viewerCount);
            if (Array.isArray(state?.chatMessages)) setChatMessages(state.chatMessages);
            if (state?.chatPermissions) {
                setChatPermissions(state.chatPermissions);
            } else if (typeof state?.chatEnabled === 'boolean') {
                setChatPermissions((prev) => ({ ...prev, mode: state.chatEnabled ? 'everyone' : 'disabled' }));
            }
            if (!state?.hostOnline) {
                setConnectionState('waiting_host');
            }
        });

        socket.on('live:chat-permissions-updated', ({ chatPermissions: nextPerms }) => {
            if (nextPerms) {
                setChatPermissions(nextPerms);
                setChatError('');
            }
        });

        socket.on('live:chat-status', ({ chatEnabled: nextEnabled }) => {
            if (typeof nextEnabled === 'boolean') {
                setChatPermissions((prev) => ({
                    ...prev,
                    mode: nextEnabled ? (prev.mode === 'disabled' || prev.mode === 'staff_only' ? 'everyone' : prev.mode) : 'staff_only',
                }));
            }
        });

        socket.on('live:chat-error', ({ message }) => {
            if (message) setChatError(message);
        });

        socket.on('live:host-online', ({ hostMediaState: nextMedia }) => {
            setHostOnline(true);
            if (nextMedia) setHostMediaState(nextMedia);
            setConnectionState((prev) => (prev === 'live' ? 'live' : 'connecting'));
        });

        const flushRelayQueue = () => {
            const sb = sourceBufferRef.current;
            const ms = mediaSourceRef.current;
            if (!sb || !ms || ms.readyState !== 'open' || sb.updating) return;
            if (relayQueueRef.current.length === 0) return;

            const nextBuf = relayQueueRef.current.shift();
            try {
                sb.appendBuffer(nextBuf);
            } catch (err) {
                // Buffer full or decode mismatch — trim old buffer or reset on next init
                try {
                    const videoEl = videoRef.current;
                    if (videoEl && sb.buffered.length > 0 && !sb.updating) {
                        const start = sb.buffered.start(0);
                        const end = sb.buffered.end(sb.buffered.length - 1);
                        if (end - start > 6) {
                            sb.remove(start, Math.max(start + 1, end - 3));
                        }
                    }
                } catch {
                    // ignore
                }
            }
        };

        const initRelayMediaSource = (mimeType) => {
            if (typeof MediaSource === 'undefined' || !mimeType || !MediaSource.isTypeSupported(mimeType)) {
                return false;
            }
            stopRelayPlayback(false);
            relayActiveRef.current = true;
            relayMimeRef.current = mimeType;

            const ms = new MediaSource();
            mediaSourceRef.current = ms;
            const url = URL.createObjectURL(ms);
            mediaSourceUrlRef.current = url;

            if (videoRef.current) {
                videoRef.current.srcObject = null;
                videoRef.current.src = url;
            }

            ms.addEventListener('sourceopen', () => {
                if (mediaSourceRef.current !== ms) return;
                try {
                    const sb = ms.addSourceBuffer(mimeType);
                    sb.mode = 'sequence';
                    sourceBufferRef.current = sb;
                    sb.addEventListener('updateend', () => {
                        // Trim old buffered video (> 12s behind playhead) and stay close to live edge
                        const videoEl = videoRef.current;
                        if (videoEl && sb.buffered.length > 0 && !sb.updating) {
                            const start = sb.buffered.start(0);
                            const end = sb.buffered.end(sb.buffered.length - 1);
                            if (videoEl.paused && end - start > 0.25) {
                                attemptPlayback(videoEl);
                            }
                            if (end - videoEl.currentTime > 2.4) {
                                try {
                                    videoEl.currentTime = Math.max(start, end - 0.45);
                                } catch {
                                    // ignore
                                }
                            }
                            if (videoEl.currentTime - start > 14 && !sb.updating) {
                                try {
                                    sb.remove(start, videoEl.currentTime - 8);
                                    return;
                                } catch {
                                    // ignore
                                }
                            }
                        }
                        flushRelayQueue();
                    });
                    flushRelayQueue();
                } catch (err) {
                    console.warn('Could not open live relay SourceBuffer:', err);
                }
            });

            return true;
        };

        const requestRelayFallback = () => {
            if (p2pConnectedRef.current || relayActiveRef.current) return;
            if (!socketRef.current || !socketRef.current.connected) return;
            relayActiveRef.current = true;
            socketRef.current.emit('live:relay-subscribe', { sessionId: session.id });
        };

        socket.on('live:host-offline', () => {
            setHostOnline(false);
            setConnectionState('waiting_host');
            closePeer();
            stopRelayPlayback(true);
        });

        socket.on('live:host-media-updated', ({ hostMediaState: nextMedia }) => {
            if (nextMedia) setHostMediaState(nextMedia);
        });

        socket.on('live:viewers-updated', ({ viewerCount: count }) => {
            if (typeof count === 'number') setViewerCount(count);
        });

        socket.on('live:relay-reset', ({ mimeType }) => {
            if (p2pConnectedRef.current) return;
            if (mimeType) {
                initRelayMediaSource(mimeType);
            }
        });

        socket.on('live:relay-chunk', ({ mimeType, chunk, isInit }) => {
            if (p2pConnectedRef.current || !chunk) return;
            const data = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
            if (isInit || !mediaSourceRef.current || (mimeType && mimeType !== relayMimeRef.current)) {
                if (!initRelayMediaSource(mimeType || relayMimeRef.current || 'video/webm;codecs=vp8,opus')) {
                    return;
                }
            }
            if (relayQueueRef.current.length > 25) {
                relayQueueRef.current = relayQueueRef.current.slice(-10);
            }
            relayQueueRef.current.push(data);
            flushRelayQueue();
            setConnectionState('live');
            if (videoRef.current && videoRef.current.paused) {
                attemptPlayback(videoRef.current);
            }
        });

        socket.on('live:offer', async ({ fromSocketId, sdp }) => {
            if (!fromSocketId || !sdp) return;
            closePeer();
            hostSocketIdRef.current = fromSocketId;
            setHostOnline(true);

            const pc = new RTCPeerConnection(ICE_SERVERS);
            pcRef.current = pc;
            const unifiedStream = new MediaStream();
            remoteStreamRef.current = unifiedStream;

            // Start a 4s watchdog: if UDP WebRTC P2P is blocked by LAN firewall/mDNS, auto-switch to Socket.IO relay!
            relayWatchdogRef.current = setTimeout(() => {
                if (!p2pConnectedRef.current && pcRef.current === pc) {
                    requestRelayFallback();
                }
            }, 4000);

            pc.ontrack = (event) => {
                const track = event.track;
                if (!track) return;
                // Keep a single unified MediaStream with latest video + audio tracks (never overwrite video with audio!)
                unifiedStream.getTracks().forEach((existing) => {
                    if (existing.kind === track.kind && existing.id !== track.id) {
                        unifiedStream.removeTrack(existing);
                    }
                });
                if (!unifiedStream.getTracks().some((t) => t.id === track.id)) {
                    unifiedStream.addTrack(track);
                }

                const attachIfP2p = () => {
                    if (relayActiveRef.current && !p2pConnectedRef.current) return;
                    if (videoRef.current) {
                        if (videoRef.current.src) videoRef.current.removeAttribute('src');
                        if (videoRef.current.srcObject !== unifiedStream) {
                            videoRef.current.srcObject = unifiedStream;
                        }
                        attemptPlayback(videoRef.current);
                    }
                    setConnectionState('live');
                };

                track.onunmute = () => {
                    if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
                        p2pConnectedRef.current = true;
                        if (relayActiveRef.current) {
                            stopRelayPlayback(false);
                            socketRef.current?.emit('live:relay-unsubscribe', { sessionId: session.id });
                        }
                    }
                    attachIfP2p();
                };

                attachIfP2p();
            };

            pc.onicecandidate = (event) => {
                if (event.candidate && socketRef.current) {
                    socketRef.current.emit('live:ice-candidate', {
                        sessionId: session.id,
                        targetSocketId: fromSocketId,
                        candidate: event.candidate,
                    });
                }
            };

            const handleIceOrConnState = () => {
                const iceState = pc.iceConnectionState;
                const connState = pc.connectionState;
                if (iceState === 'connected' || iceState === 'completed' || connState === 'connected') {
                    p2pConnectedRef.current = true;
                    if (relayWatchdogRef.current) {
                        clearTimeout(relayWatchdogRef.current);
                        relayWatchdogRef.current = null;
                    }
                    if (relayActiveRef.current) {
                        stopRelayPlayback(false);
                        socketRef.current?.emit('live:relay-unsubscribe', { sessionId: session.id });
                    }
                    if (videoRef.current && remoteStreamRef.current) {
                        if (videoRef.current.src) videoRef.current.removeAttribute('src');
                        if (videoRef.current.srcObject !== remoteStreamRef.current) {
                            videoRef.current.srcObject = remoteStreamRef.current;
                        }
                        attemptPlayback(videoRef.current);
                    }
                    setConnectionState('live');
                } else if (iceState === 'failed' || connState === 'failed') {
                    p2pConnectedRef.current = false;
                    requestRelayFallback();
                } else if (iceState === 'disconnected' || connState === 'disconnected') {
                    if (!relayActiveRef.current) {
                        setConnectionState('connecting');
                        requestRelayFallback();
                    }
                }
            };

            pc.oniceconnectionstatechange = handleIceOrConnState;
            pc.onconnectionstatechange = handleIceOrConnState;

            try {
                await pc.setRemoteDescription(new RTCSessionDescription(sdp));
                for (const cand of pendingIceRef.current) {
                    await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                }
                pendingIceRef.current = [];

                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                socket.emit('live:answer', {
                    sessionId: session.id,
                    targetSocketId: fromSocketId,
                    sdp: pc.localDescription,
                });
            } catch (err) {
                console.error('Error handling host offer:', err);
            }
        });

        socket.on('live:ice-candidate', async ({ candidate }) => {
            if (!candidate) return;
            const pc = pcRef.current;
            if (pc && pc.remoteDescription && pc.remoteDescription.type) {
                await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
            } else {
                pendingIceRef.current.push(candidate);
            }
        });

        socket.on('live:chat-message', (msg) => {
            setChatMessages((prev) => [...prev.slice(-99), msg]);
        });

        socket.on('live:session-ended', () => {
            setConnectionState('ended');
            setHostOnline(false);
            closePeer();
            stopRelayPlayback(true);
            onSessionEndedRef.current?.();
        });

        return () => {
            socket.emit('live:relay-unsubscribe', { sessionId: session.id });
            socket.emit('live:leave', { sessionId: session.id });
            socket.disconnect();
            socketRef.current = null;
            closePeer();
            stopRelayPlayback(true);
        };
    }, [session?.id, classId, closePeer, stopRelayPlayback, attemptPlayback]);

    const handleToggleMute = () => {
        const next = !muted;
        setMuted(next);
        setNeedsUnmutePrompt(false);
        if (videoRef.current) {
            videoRef.current.muted = next;
            if (!next && videoRef.current.volume === 0) {
                videoRef.current.volume = 0.8;
                setVolume(0.8);
            }
            videoRef.current.play().catch(() => {});
        }
    };

    const handleVolumeChange = (_, val) => {
        const num = Number(val);
        setVolume(num);
        if (videoRef.current) {
            videoRef.current.volume = num;
            const shouldMute = num === 0;
            videoRef.current.muted = shouldMute;
            setMuted(shouldMute);
            if (!shouldMute) setNeedsUnmutePrompt(false);
        }
    };

    const handleToggleHand = () => {
        const next = !handRaised;
        setHandRaised(next);
        socketRef.current?.emit('live:raise-hand', {
            sessionId: session.id,
            raised: next,
        });
    };

    const handleReconnect = () => {
        setConnectionState('connecting');
        closePeer();
        stopRelayPlayback(true);
        socketRef.current?.emit('live:relay-unsubscribe', { sessionId: session.id });
        socketRef.current?.emit('live:request-offer', { sessionId: session.id });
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

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        if (file.size > 50 * 1024 * 1024) {
            setChatError('File is too large. Maximum size is 50 MB.');
            return;
        }
        setChatError('');
        setPendingFile(file);
    };

    const handleSendChat = async (e) => {
        e?.preventDefault();
        if ((!chatInput.trim() && !pendingFile) || !socketRef.current || !studentCanChat) return;

        let attachment = null;
        if (pendingFile) {
            if (!studentCanAttach) {
                setChatError('File attachments are currently disabled for students.');
                return;
            }
            try {
                setUploadingFile(true);
                setChatError('');
                attachment = await uploadLiveChatFile({
                    classId,
                    sessionId: session.id,
                    file: pendingFile,
                });
            } catch (err) {
                setChatError(err.message || 'Could not upload file');
                setUploadingFile(false);
                return;
            } finally {
                setUploadingFile(false);
            }
        }

        const student = getLoggedInStudent();
        socketRef.current.emit('live:chat-send', {
            sessionId: session.id,
            text: chatInput.trim(),
            attachment,
            user: {
                id: student.id || student.student_id || 'student',
                name: student.name || 'Student',
                role: 'student',
            },
        });
        setChatInput('');
        setPendingFile(null);
    };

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
            {/* Persistent hidden file picker for student chat attachments */}
            <input
                ref={chatFileInputRef}
                type="file"
                hidden
                accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rar"
                onChange={handleFileSelect}
            />

            {/* Top Live Classroom Header */}
            <Paper
                elevation={0}
                sx={{
                    ...cardSurfaceSx,
                    p: 2,
                    mb: 2.5,
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    justifyContent: 'space-between',
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    gap: 1.5,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Avatar
                        sx={{
                            width: 42,
                            height: 42,
                            borderRadius: '12px',
                            background: connectionState === 'ended' ? '#64748B' : 'linear-gradient(135deg, #DC2626 0%, #EF4444 100%)',
                            color: '#FFFFFF',
                        }}
                    >
                        <LivePulseIcon />
                    </Avatar>
                    <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                            <Chip
                                size="small"
                                label={connectionState === 'ended' ? 'ENDED' : '● LIVE STREAM'}
                                sx={{
                                    height: 20,
                                    fontWeight: 800,
                                    fontSize: '0.68rem',
                                    backgroundColor: connectionState === 'ended' ? '#64748B' : '#DC2626',
                                    color: '#FFFFFF',
                                    borderRadius: '6px',
                                }}
                            />
                            <Chip
                                size="small"
                                icon={<ViewersIcon sx={{ fontSize: '14px !important' }} />}
                                label={`${viewerCount} watching`}
                                sx={{ height: 20, fontWeight: 700, fontSize: '0.7rem', borderRadius: '6px' }}
                            />
                        </Box>
                        <Typography variant="subtitle1" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                            {session?.title || `${className} — Live Session`}
                        </Typography>
                    </Box>
                </Box>

                <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
                    <Button
                        size="small"
                        variant={handRaised ? 'contained' : 'outlined'}
                        color={handRaised ? 'warning' : 'inherit'}
                        startIcon={<HandIcon fontSize="small" />}
                        onClick={handleToggleHand}
                        disabled={connectionState === 'ended'}
                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap', px: 1.75, py: 0.75 }}
                    >
                        {handRaised ? 'Lower Hand' : 'Raise Hand'}
                    </Button>
                    <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        startIcon={<LeaveIcon fontSize="small" />}
                        onClick={onLeave}
                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap', px: 1.75, py: 0.75 }}
                    >
                        Leave Class
                    </Button>
                </Stack>
            </Paper>

            <Grid container spacing={2.5}>
                {/* LEFT: Live Video Player */}
                <Grid item xs={12} lg={8}>
                    <Paper elevation={0} sx={{ ...cardSurfaceSx, overflow: 'hidden' }}>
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
                            {/* Main Video Stage */}
                            <Box
                                onContextMenu={(e) => {
                                    if (!allowScreenshots && !allowRecording) e.preventDefault();
                                }}
                                sx={{
                                    position: 'relative',
                                    flex: 1,
                                    minWidth: 0,
                                    height: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    overflow: 'hidden',
                                    userSelect: allowScreenshots ? 'auto' : 'none',
                                }}
                            >
                                <video
                                    ref={videoRef}
                                    autoPlay
                                    playsInline
                                    disablePictureInPicture={!allowRecording}
                                    disableRemotePlayback={!allowRecording}
                                    controlsList={allowRecording ? undefined : 'nodownload noplaybackrate'}
                                    onContextMenu={(e) => {
                                        if (!allowScreenshots && !allowRecording) e.preventDefault();
                                    }}
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        objectFit: hostMediaState.screenSharing || isFullscreen ? 'contain' : 'cover',
                                        display: connectionState === 'live' && (hostMediaState.videoEnabled || hostMediaState.screenSharing) ? 'block' : 'none',
                                    }}
                                />

                                {/* Dynamic Watermark & Anti-Screen-Capture Shield (respects per-class screenshot & recording toggles) */}
                                <ProtectedVideoWatermark
                                    active={connectionState === 'live' && !allowRecording}
                                    allowScreenshots={allowScreenshots}
                                    showBadge
                                    teacherName={teacherName}
                                />

                                {/* Connecting / Waiting / Camera Off / Ended Overlays */}
                                {connectionState === 'ended' ? (
                                    <Box sx={{ textAlign: 'center', p: 3, color: '#E2E8F0' }}>
                                        <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.75 }}>
                                            Live Class Session Ended
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: '#94A3B8', mb: 2 }}>
                                            The instructor has ended this live broadcast.
                                        </Typography>
                                        <Button
                                            variant="contained"
                                            onClick={onLeave}
                                            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                                        >
                                            Return to Class LMS
                                        </Button>
                                    </Box>
                                ) : connectionState === 'waiting_host' ? (
                                    <Box sx={{ textAlign: 'center', p: 3, color: '#E2E8F0' }}>
                                        <CircularProgress size={36} sx={{ color: '#10B981', mb: 1.5 }} />
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                            Waiting for Instructor Stream...
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block', mb: 2 }}>
                                            The video will appear automatically as soon as the host camera or screen is active.
                                        </Typography>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            startIcon={<ReconnectIcon />}
                                            onClick={handleReconnect}
                                            sx={{ borderRadius: '8px', textTransform: 'none', color: '#E2E8F0', borderColor: '#475569' }}
                                        >
                                            Retry Connection
                                        </Button>
                                    </Box>
                                ) : connectionState === 'connecting' ? (
                                    <Box sx={{ textAlign: 'center', p: 3, color: '#E2E8F0' }}>
                                        <CircularProgress size={36} sx={{ color: '#38BDF8', mb: 1.5 }} />
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                            Connecting to Live Stream...
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                                            Establishing live video &amp; audio feed
                                        </Typography>
                                    </Box>
                                ) : !hostMediaState.videoEnabled && !hostMediaState.screenSharing ? (
                                    <Box sx={{ textAlign: 'center', p: 3, color: '#E2E8F0' }}>
                                        <Avatar sx={{ width: 68, height: 68, mx: 'auto', mb: 1.5, backgroundColor: 'rgba(148,163,184,0.16)' }}>
                                            <CamOffIcon sx={{ fontSize: 34, color: '#94A3B8' }} />
                                        </Avatar>
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                            Instructor Camera is Off
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                                            Audio stream is still connected
                                        </Typography>
                                    </Box>
                                ) : null}

                                {/* Top-Left Live Status Badges */}
                                <Box sx={{ position: 'absolute', top: isFullscreen ? 20 : 14, left: isFullscreen ? 20 : 14, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                    {connectionState === 'live' && (
                                        <Chip
                                            size="small"
                                            label="● LIVE"
                                            sx={{ height: 22, fontWeight: 800, fontSize: '0.7rem', backgroundColor: '#DC2626', color: '#FFFFFF' }}
                                        />
                                    )}
                                    {isFullscreen && (
                                        <Chip
                                            size="small"
                                            icon={<ViewersIcon sx={{ fontSize: '14px !important', color: '#FFFFFF !important' }} />}
                                            label={`${viewerCount} watching`}
                                            sx={{ height: 22, fontWeight: 700, fontSize: '0.7rem', backgroundColor: 'rgba(15,23,42,0.8)', color: '#FFFFFF' }}
                                        />
                                    )}
                                    {hostMediaState.screenSharing && connectionState === 'live' && (
                                        <Chip
                                            size="small"
                                            icon={<ScreenShareIcon sx={{ fontSize: '14px !important', color: '#FFFFFF !important' }} />}
                                            label="Instructor Screen"
                                            sx={{ height: 22, fontWeight: 700, fontSize: '0.7rem', backgroundColor: '#2563EB', color: '#FFFFFF' }}
                                        />
                                    )}
                                    {!hostMediaState.audioEnabled && hostOnline && (
                                        <Chip
                                            size="small"
                                            icon={<MicOffIcon sx={{ fontSize: '14px !important', color: '#FFFFFF !important' }} />}
                                            label="Host Muted"
                                            sx={{ height: 22, fontWeight: 700, fontSize: '0.7rem', backgroundColor: 'rgba(15,23,42,0.8)', color: '#FFFFFF' }}
                                        />
                                    )}
                                </Box>

                                {/* Browser Autoplay Unmute Pill */}
                                {needsUnmutePrompt && connectionState === 'live' && (
                                    <Button
                                        variant="contained"
                                        startIcon={<VolumeUpIcon />}
                                        onClick={handleToggleMute}
                                        sx={{
                                            position: 'absolute',
                                            bottom: isFullscreen ? 82 : 18,
                                            left: '50%',
                                            transform: 'translateX(-50%)',
                                            borderRadius: '999px',
                                            textTransform: 'none',
                                            fontWeight: 800,
                                            backgroundColor: '#059669',
                                            boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
                                            '&:hover': { backgroundColor: '#047857' },
                                        }}
                                    >
                                        Click to Unmute Class Audio
                                    </Button>
                                )}

                                {/* Floating Fullscreen Control Bar (Student) — single-row high-contrast dock */}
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
                                        <Tooltip title={muted ? 'Unmute' : 'Mute'}>
                                            <IconButton
                                                size="small"
                                                onClick={handleToggleMute}
                                                sx={{
                                                    width: 36,
                                                    height: 36,
                                                    flexShrink: 0,
                                                    color: '#FFFFFF',
                                                    backgroundColor: muted ? '#DC2626' : 'rgba(255,255,255,0.14)',
                                                    '&:hover': { backgroundColor: muted ? '#B91C1C' : 'rgba(255,255,255,0.24)' },
                                                }}
                                            >
                                                {muted || volume === 0 ? <VolumeOffIcon fontSize="small" /> : <VolumeUpIcon fontSize="small" />}
                                            </IconButton>
                                        </Tooltip>
                                        <Button
                                            size="small"
                                            variant="text"
                                            startIcon={<HandIcon fontSize="small" />}
                                            onClick={handleToggleHand}
                                            disabled={connectionState === 'ended'}
                                            sx={{
                                                height: 36,
                                                px: 1.75,
                                                borderRadius: '999px',
                                                textTransform: 'none',
                                                fontWeight: 700,
                                                whiteSpace: 'nowrap',
                                                flexShrink: 0,
                                                color: '#FFFFFF',
                                                background: handRaised ? '#D97706' : 'rgba(255,255,255,0.14)',
                                                '&:hover': { background: handRaised ? '#B45309' : 'rgba(255,255,255,0.24)' },
                                            }}
                                        >
                                            {handRaised ? 'Lower Hand' : 'Raise Hand'}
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
                                                '&:hover': { background: fullscreenChatOpen ? '#0369A1' : 'rgba(255,255,255,0.24)' },
                                            }}
                                        >
                                            {fullscreenChatOpen ? 'Hide Chat' : 'Show Chat'}
                                        </Button>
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

                            {/* Docked Fullscreen Live Chat Sidebar (Student) */}
                            {isFullscreen && fullscreenChatOpen && (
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
                                        }}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <ChatIcon fontSize="small" sx={{ color: '#38BDF8' }} />
                                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#F8FAFC' }}>
                                                Live Class Chat
                                            </Typography>
                                        </Box>
                                        <Tooltip title="Hide Chat">
                                            <IconButton size="small" onClick={() => setFullscreenChatOpen(false)} sx={{ color: '#CBD5E1' }}>
                                                <CloseIcon fontSize="small" />
                                            </IconButton>
                                        </Tooltip>
                                    </Box>

                                    {!studentCanChat && (
                                        <Box
                                            sx={{
                                                px: 2,
                                                py: 0.9,
                                                borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
                                                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                            }}
                                        >
                                            <Typography variant="caption" sx={{ fontWeight: 700, color: '#FCA5A5' }}>
                                                {chatPermissions.mode === 'staff_only'
                                                    ? 'Only Teacher & Teacher\'s Admin can post right now'
                                                    : 'Chat is currently disabled'}
                                            </Typography>
                                        </Box>
                                    )}

                                    <Box sx={{ flex: 1, overflowY: 'auto', p: 1.75, display: 'flex', flexDirection: 'column', gap: 1.1 }}>
                                        {chatMessages.length === 0 ? (
                                            <Box sx={{ my: 'auto', textAlign: 'center', color: '#94A3B8' }}>
                                                <ChatIcon sx={{ fontSize: 32, mb: 0.5, opacity: 0.6 }} />
                                                <Typography variant="caption" display="block">
                                                    {studentCanChat ? 'Ask a question or share a file in live chat.' : chatModeMeta.label}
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
                                        {studentCanAttach && (
                                            <Tooltip title="Attach Document, Image, or Video">
                                                <span>
                                                    <IconButton
                                                        size="small"
                                                        disabled={uploadingFile}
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
                                        )}
                                        <TextField
                                            fullWidth
                                            size="small"
                                            disabled={!studentCanChat || uploadingFile}
                                            placeholder={
                                                studentCanChat
                                                    ? 'Type a question...'
                                                    : chatPermissions.mode === 'staff_only'
                                                        ? 'Teacher & Admin only'
                                                        : 'Chat disabled'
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
                                            disabled={(!chatInput.trim() && !pendingFile) || !studentCanChat || uploadingFile}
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

                        {/* Player Controls Bar */}
                        <Box
                            sx={{
                                px: 2,
                                py: 1.25,
                                borderTop: `1px solid ${darkMode ? 'rgba(148,163,184,0.14)' : '#E2E8F0'}`,
                                backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: 1.5,
                            }}
                        >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                <Tooltip title={muted ? 'Unmute' : 'Mute'}>
                                    <IconButton size="small" onClick={handleToggleMute}>
                                        {muted || volume === 0 ? <VolumeOffIcon color="error" /> : <VolumeUpIcon color="primary" />}
                                    </IconButton>
                                </Tooltip>
                                <Slider
                                    size="small"
                                    min={0}
                                    max={1}
                                    step={0.05}
                                    value={muted ? 0 : volume}
                                    onChange={handleVolumeChange}
                                    sx={{ width: 100 }}
                                />
                            </Box>

                            <Stack direction="row" spacing={1} alignItems="center">
                                <Button
                                    size="small"
                                    variant="text"
                                    startIcon={<ReconnectIcon fontSize="small" />}
                                    onClick={handleReconnect}
                                    disabled={connectionState === 'ended'}
                                    sx={{ textTransform: 'none', fontWeight: 600 }}
                                >
                                    Reconnect
                                </Button>
                                <Tooltip title="Fullscreen">
                                    <IconButton size="small" onClick={handleFullscreen}>
                                        <FullscreenIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                            </Stack>
                        </Box>
                    </Paper>

                    {session?.notes && (
                        <Paper elevation={0} sx={{ ...cardSurfaceSx, p: 2, mt: 2 }}>
                            <Typography variant="caption" sx={{ fontWeight: 800, color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mb: 0.4 }}>
                                INSTRUCTOR NOTES
                            </Typography>
                            <Typography variant="body2" sx={{ color: darkMode ? '#E2E8F0' : '#334155' }}>
                                {session.notes}
                            </Typography>
                        </Paper>
                    )}
                </Grid>

                {/* RIGHT: Live Class Chat */}
                <Grid item xs={12} lg={4}>
                    <Paper
                        elevation={0}
                        sx={{
                            ...cardSurfaceSx,
                            height: { xs: 420, lg: '100%' },
                            minHeight: 400,
                            maxHeight: 560,
                            display: 'flex',
                            flexDirection: 'column',
                            overflow: 'hidden',
                        }}
                    >
                        <Box
                            sx={{
                                px: 2,
                                py: 1.5,
                                borderBottom: `1px solid ${darkMode ? 'rgba(148,163,184,0.14)' : '#E2E8F0'}`,
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 1,
                            }}
                        >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <ChatIcon fontSize="small" sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                                <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                                    Live Class Chat
                                </Typography>
                            </Box>
                            {chatPermissions.mode !== 'everyone' && (
                                <Chip
                                    size="small"
                                    icon={!studentCanChat ? <ChatDisabledIcon sx={{ fontSize: '14px !important' }} /> : undefined}
                                    label={chatModeMeta.shortLabel}
                                    sx={{
                                        height: 20,
                                        fontSize: '0.68rem',
                                        fontWeight: 700,
                                        backgroundColor: `${chatModeMeta.color}20`,
                                        color: chatModeMeta.color,
                                    }}
                                />
                            )}
                        </Box>

                        {chatError && (
                            <Box sx={{ px: 2, py: 0.75, backgroundColor: darkMode ? 'rgba(239,68,68,0.16)' : '#FEF2F2', borderBottom: '1px solid rgba(239,68,68,0.25)' }}>
                                <Typography variant="caption" sx={{ color: '#DC2626', fontWeight: 700 }}>
                                    {chatError}
                                </Typography>
                            </Box>
                        )}

                        <Box sx={{ flex: 1, overflowY: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                            {chatMessages.length === 0 ? (
                                <Box sx={{ my: 'auto', textAlign: 'center', color: darkMode ? '#64748B' : '#94A3B8' }}>
                                    <ChatIcon sx={{ fontSize: 34, mb: 0.75, opacity: 0.6 }} />
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                        {studentCanChat ? 'Ask a question in live chat' : chatModeMeta.label}
                                    </Typography>
                                    <Typography variant="caption">
                                        {studentCanChat
                                            ? 'Share questions, documents, images, or short clips with your class.'
                                            : 'You can still view messages and download files posted by your instructor.'}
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
                        <Box component="form" onSubmit={handleSendChat} sx={{ p: 1.5, display: 'flex', gap: 0.75, alignItems: 'center' }}>
                            {studentCanAttach && (
                                <Tooltip title="Attach Document, Image, or Video">
                                    <span>
                                        <IconButton
                                            size="small"
                                            disabled={uploadingFile}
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
                            )}
                            <TextField
                                fullWidth
                                size="small"
                                disabled={!studentCanChat || uploadingFile}
                                placeholder={
                                    studentCanChat
                                        ? 'Type a question or attach file...'
                                        : chatPermissions.mode === 'staff_only'
                                            ? 'Only Teacher & Teacher\'s Admin can post'
                                            : 'Chat has been disabled by the instructor'
                                }
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                sx={inputSx}
                            />
                            <IconButton
                                type="submit"
                                disabled={(!chatInput.trim() && !pendingFile) || !studentCanChat || uploadingFile}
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
                    </Paper>
                </Grid>
            </Grid>
        </Box>
    );
};

export default LiveStreamViewer;
