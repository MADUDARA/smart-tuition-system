/**
 * Built-in Live Stream Classroom — WebRTC + Real-Time Chat Signaling Service
 * Manages live rooms in memory keyed by OnlineClassSession.id.
 * Supports 1-to-many WebRTC broadcast (host -> N enrolled students),
 * live viewer roster, raised-hand queue, and real-time class chat.
 */

const rooms = new Map();

const getOrCreateRoom = (sessionId, classId = null) => {
    const key = String(sessionId);
    let room = rooms.get(key);
    if (!room) {
        room = {
            sessionId: key,
            classId: classId || null,
            hostSocketId: null,
            hostUser: null,
            hostMediaState: {
                videoEnabled: true,
                audioEnabled: true,
                screenSharing: false,
            },
            chatEnabled: true,
            chatPermissions: {
                mode: 'everyone', // 'everyone' | 'staff_only' | 'students_only' | 'disabled'
                allowStudentAttachments: true,
            },
            viewers: new Map(), // socketId -> { socketId, userId, name, role, joinedAt, handRaised }
            relayViewers: new Set(), // socketIds receiving live binary MediaSource relay fallback
            relayInitChunk: null,
            relayMimeType: '',
            chatMessages: [],
        };
        rooms.set(key, room);
    } else if (classId && !room.classId) {
        room.classId = classId;
    }
    return room;
};

const serializeViewers = (room) =>
    Array.from(room.viewers.values()).map((v) => ({
        socketId: v.socketId,
        userId: v.userId,
        name: v.name,
        role: v.role,
        joinedAt: v.joinedAt,
        handRaised: Boolean(v.handRaised),
    }));

const VALID_CHAT_MODES = ['everyone', 'staff_only', 'students_only', 'disabled'];

const isStaffRole = (role, isHost = false) => {
    if (isHost) return true;
    const normalized = String(role || '').toLowerCase();
    return ['host', 'teacher', 'teacher_admin', 'sub_admin', 'super_admin', 'admin'].includes(normalized);
};

const canSendChatInRoom = (room, role, isHost = false, hasAttachment = false) => {
    const perms = room?.chatPermissions || { mode: 'everyone', allowStudentAttachments: true };
    const staff = isStaffRole(role, isHost);

    if (perms.mode === 'disabled') {
        return { allowed: false, reason: 'Chat is currently disabled for everyone.' };
    }
    if (perms.mode === 'staff_only' && !staff) {
        return { allowed: false, reason: 'Chat is set to Teacher & Teacher\'s Admin only.' };
    }
    if (perms.mode === 'students_only' && staff) {
        return { allowed: false, reason: 'Chat is currently set to Students only. Switch chat mode to reply.' };
    }
    if (!staff && hasAttachment && perms.allowStudentAttachments === false) {
        return { allowed: false, reason: 'File attachments are disabled for students.' };
    }
    return { allowed: true };
};

const buildRoomState = (room) => ({
    sessionId: room.sessionId,
    classId: room.classId,
    hostOnline: Boolean(room.hostSocketId),
    hostUser: room.hostUser,
    hostMediaState: room.hostMediaState,
    chatEnabled: room.chatPermissions?.mode !== 'disabled',
    chatPermissions: room.chatPermissions || { mode: 'everyone', allowStudentAttachments: true },
    viewerCount: room.viewers.size,
    viewers: serializeViewers(room),
    chatMessages: room.chatMessages.slice(-100),
});

const cleanupSocketFromRoom = (io, socket, sessionId) => {
    const key = String(sessionId);
    const room = rooms.get(key);
    if (!room) return;

    const roomName = `live_${key}`;
    socket.leave(roomName);

    if (room.hostSocketId === socket.id) {
        room.hostSocketId = null;
        room.relayInitChunk = null;
        room.relayMimeType = '';
        io.to(roomName).emit('live:host-offline', { sessionId: key });
        io.to(roomName).emit('live:room-state', buildRoomState(room));
    }

    if (room.relayViewers && room.relayViewers.has(socket.id)) {
        room.relayViewers.delete(socket.id);
        socket.leave(`live_relay_${key}`);
        if (room.hostSocketId) {
            io.to(room.hostSocketId).emit('live:relay-demand', {
                sessionId: key,
                count: room.relayViewers.size,
            });
        }
    }

    if (room.viewers.has(socket.id)) {
        const viewer = room.viewers.get(socket.id);
        room.viewers.delete(socket.id);

        if (room.hostSocketId) {
            io.to(room.hostSocketId).emit('live:viewer-left', {
                sessionId: key,
                viewerSocketId: socket.id,
                user: viewer,
            });
        }
        io.to(roomName).emit('live:viewers-updated', {
            sessionId: key,
            viewerCount: room.viewers.size,
            viewers: serializeViewers(room),
        });
    }

    // Garbage-collect empty rooms without an active host or viewers
    if (!room.hostSocketId && room.viewers.size === 0 && room.chatMessages.length === 0) {
        rooms.delete(key);
    }
};

const setupLiveStreamSignaling = (io) => {
    io.on('connection', (socket) => {
        // Track which live sessions this socket has joined
        const joinedSessions = new Set();

        // Allow class LMS pages to subscribe to live session status updates (start/end)
        socket.on('class:subscribe', ({ classId } = {}) => {
            if (classId) {
                socket.join(`class_lms_${classId}`);
            }
        });

        socket.on('class:unsubscribe', ({ classId } = {}) => {
            if (classId) {
                socket.leave(`class_lms_${classId}`);
            }
        });

        // Host enters/starts broadcasting in the live studio
        socket.on('live:host-join', ({ sessionId, classId, user, mediaState, chatEnabled, chatPermissions } = {}) => {
            if (!sessionId) return;
            const key = String(sessionId);
            const roomName = `live_${key}`;
            const room = getOrCreateRoom(key, classId);

            // If a previous host socket was attached, detach it gracefully
            if (room.hostSocketId && room.hostSocketId !== socket.id) {
                io.to(room.hostSocketId).emit('live:host-replaced', { sessionId: key });
            }

            room.hostSocketId = socket.id;
            room.hostUser = {
                id: user?.id || 'host',
                name: user?.name || 'Instructor',
                role: user?.role || 'teacher_admin',
            };
            if (chatPermissions && typeof chatPermissions === 'object') {
                const nextMode = VALID_CHAT_MODES.includes(chatPermissions.mode) ? chatPermissions.mode : room.chatPermissions.mode;
                room.chatPermissions = {
                    mode: nextMode,
                    allowStudentAttachments:
                        typeof chatPermissions.allowStudentAttachments === 'boolean'
                            ? chatPermissions.allowStudentAttachments
                            : room.chatPermissions.allowStudentAttachments,
                };
                room.chatEnabled = nextMode !== 'disabled';
            } else if (typeof chatEnabled === 'boolean') {
                room.chatEnabled = chatEnabled;
                room.chatPermissions.mode = chatEnabled ? 'everyone' : 'staff_only';
            }
            if (mediaState) {
                room.hostMediaState = {
                    videoEnabled: mediaState.videoEnabled !== false,
                    audioEnabled: mediaState.audioEnabled !== false,
                    screenSharing: Boolean(mediaState.screenSharing),
                };
            }

            socket.join(roomName);
            joinedSessions.add(key);

            // Send full room state to host and all viewers
            io.to(roomName).emit('live:host-online', {
                sessionId: key,
                hostUser: room.hostUser,
                hostMediaState: room.hostMediaState,
            });
            io.to(roomName).emit('live:room-state', buildRoomState(room));

            // Tell host about any viewers already waiting in the room so host initiates WebRTC offers
            if (room.viewers.size > 0) {
                socket.emit('live:existing-viewers', {
                    sessionId: key,
                    viewers: serializeViewers(room),
                });
            }
            if (room.relayViewers && room.relayViewers.size > 0) {
                socket.emit('live:relay-demand', {
                    sessionId: key,
                    count: room.relayViewers.size,
                });
            }
        });

        // Host updates camera/mic/screen-share status
        socket.on('live:host-media-state', ({ sessionId, mediaState } = {}) => {
            if (!sessionId) return;
            const key = String(sessionId);
            const room = rooms.get(key);
            if (!room || room.hostSocketId !== socket.id) return;

            room.hostMediaState = {
                ...room.hostMediaState,
                ...(mediaState || {}),
            };
            io.to(`live_${key}`).emit('live:host-media-updated', {
                sessionId: key,
                hostMediaState: room.hostMediaState,
            });
        });

        // Student/viewer joins live stream room
        socket.on('live:viewer-join', ({ sessionId, classId, user } = {}) => {
            if (!sessionId) return;
            const key = String(sessionId);
            const roomName = `live_${key}`;
            const room = getOrCreateRoom(key, classId);

            const viewerInfo = {
                socketId: socket.id,
                userId: user?.id || socket.id,
                name: user?.name || 'Student',
                role: user?.role || 'student',
                joinedAt: new Date().toISOString(),
                handRaised: false,
            };

            room.viewers.set(socket.id, viewerInfo);
            socket.join(roomName);
            joinedSessions.add(key);

            // Send full state (including hostOnline & chat history) to joining viewer
            socket.emit('live:room-state', buildRoomState(room));

            // Broadcast updated viewer count/list
            io.to(roomName).emit('live:viewers-updated', {
                sessionId: key,
                viewerCount: room.viewers.size,
                viewers: serializeViewers(room),
            });

            // Ask host to create a WebRTC peer connection & send an offer to this viewer
            if (room.hostSocketId) {
                io.to(room.hostSocketId).emit('live:viewer-joined', {
                    sessionId: key,
                    viewerSocketId: socket.id,
                    user: viewerInfo,
                });
            }
        });

        // Viewer explicitly requests a fresh WebRTC offer from host (e.g., reconnect)
        socket.on('live:request-offer', ({ sessionId } = {}) => {
            if (!sessionId) return;
            const key = String(sessionId);
            const room = rooms.get(key);
            if (!room || !room.hostSocketId) return;

            const viewer = room.viewers.get(socket.id);
            io.to(room.hostSocketId).emit('live:viewer-joined', {
                sessionId: key,
                viewerSocketId: socket.id,
                user: viewer || { socketId: socket.id, name: 'Student' },
            });
        });

        // WebRTC SDP Offer (host -> specific viewer)
        socket.on('live:offer', ({ sessionId, targetSocketId, sdp } = {}) => {
            if (!targetSocketId || !sdp) return;
            io.to(targetSocketId).emit('live:offer', {
                sessionId: String(sessionId || ''),
                fromSocketId: socket.id,
                sdp,
            });
        });

        // WebRTC SDP Answer (viewer -> host)
        socket.on('live:answer', ({ sessionId, targetSocketId, sdp } = {}) => {
            if (!targetSocketId || !sdp) return;
            io.to(targetSocketId).emit('live:answer', {
                sessionId: String(sessionId || ''),
                fromSocketId: socket.id,
                sdp,
            });
        });

        // WebRTC ICE Candidate exchange (bidirectional)
        socket.on('live:ice-candidate', ({ sessionId, targetSocketId, candidate } = {}) => {
            if (!targetSocketId || !candidate) return;
            io.to(targetSocketId).emit('live:ice-candidate', {
                sessionId: String(sessionId || ''),
                fromSocketId: socket.id,
                candidate,
            });
        });

        // Automatic Live Media Relay Fallback (for LAN/Firewall/mDNS environments where UDP WebRTC P2P is blocked)
        socket.on('live:relay-subscribe', ({ sessionId } = {}) => {
            if (!sessionId) return;
            const key = String(sessionId);
            const room = rooms.get(key);
            if (!room) return;
            room.relayViewers.add(socket.id);
            socket.join(`live_relay_${key}`);

            // If host already has a live WebM init segment cached, send it immediately so playback starts fast
            if (room.relayInitChunk && room.relayMimeType) {
                socket.emit('live:relay-reset', {
                    sessionId: key,
                    mimeType: room.relayMimeType,
                });
                socket.emit('live:relay-chunk', {
                    sessionId: key,
                    mimeType: room.relayMimeType,
                    chunk: room.relayInitChunk,
                    isInit: true,
                });
            }
            if (room.hostSocketId) {
                io.to(room.hostSocketId).emit('live:relay-demand', {
                    sessionId: key,
                    count: room.relayViewers.size,
                });
            }
        });

        socket.on('live:relay-unsubscribe', ({ sessionId } = {}) => {
            if (!sessionId) return;
            const key = String(sessionId);
            const room = rooms.get(key);
            if (!room) return;
            room.relayViewers.delete(socket.id);
            socket.leave(`live_relay_${key}`);
            if (room.hostSocketId) {
                io.to(room.hostSocketId).emit('live:relay-demand', {
                    sessionId: key,
                    count: room.relayViewers.size,
                });
            }
        });

        socket.on('live:relay-reset', ({ sessionId, mimeType } = {}) => {
            if (!sessionId) return;
            const key = String(sessionId);
            const room = rooms.get(key);
            if (!room || room.hostSocketId !== socket.id) return;
            room.relayInitChunk = null;
            room.relayMimeType = String(mimeType || '');
            io.to(`live_relay_${key}`).emit('live:relay-reset', {
                sessionId: key,
                mimeType: room.relayMimeType,
            });
        });

        socket.on('live:relay-chunk', ({ sessionId, mimeType, chunk, isInit } = {}) => {
            if (!sessionId || !chunk) return;
            const key = String(sessionId);
            const room = rooms.get(key);
            if (!room || room.hostSocketId !== socket.id) return;
            if (isInit) {
                room.relayInitChunk = chunk;
                room.relayMimeType = String(mimeType || room.relayMimeType || '');
            }
            if (room.relayViewers.size > 0) {
                io.to(`live_relay_${key}`).emit('live:relay-chunk', {
                    sessionId: key,
                    mimeType: String(mimeType || room.relayMimeType || ''),
                    chunk,
                    isInit: Boolean(isInit),
                });
            }
        });

        // Host updates chat permissions (Everyone / Teacher & Teacher's Admin Only / Students Only / Disabled)
        socket.on('live:chat-permissions', ({ sessionId, mode, allowStudentAttachments } = {}) => {
            if (!sessionId) return;
            const key = String(sessionId);
            const room = rooms.get(key);
            if (!room || room.hostSocketId !== socket.id) return;

            const nextMode = VALID_CHAT_MODES.includes(mode) ? mode : room.chatPermissions.mode;
            const nextAttach =
                typeof allowStudentAttachments === 'boolean'
                    ? allowStudentAttachments
                    : room.chatPermissions.allowStudentAttachments;

            room.chatPermissions = {
                mode: nextMode,
                allowStudentAttachments: nextAttach,
            };
            room.chatEnabled = nextMode !== 'disabled';

            io.to(`live_${key}`).emit('live:chat-permissions-updated', {
                sessionId: key,
                chatPermissions: room.chatPermissions,
                chatEnabled: room.chatEnabled,
            });
            io.to(`live_${key}`).emit('live:chat-status', {
                sessionId: key,
                chatEnabled: room.chatPermissions.mode === 'everyone' || room.chatPermissions.mode === 'students_only',
            });
        });

        // Legacy quick toggle (maps false -> staff_only, true -> everyone)
        socket.on('live:toggle-chat', ({ sessionId, enabled } = {}) => {
            if (!sessionId) return;
            const key = String(sessionId);
            const room = rooms.get(key);
            if (!room || room.hostSocketId !== socket.id) return;

            const nextMode = enabled ? 'everyone' : 'staff_only';
            room.chatPermissions = {
                ...room.chatPermissions,
                mode: nextMode,
            };
            room.chatEnabled = true;

            io.to(`live_${key}`).emit('live:chat-permissions-updated', {
                sessionId: key,
                chatPermissions: room.chatPermissions,
                chatEnabled: room.chatEnabled,
            });
            io.to(`live_${key}`).emit('live:chat-status', {
                sessionId: key,
                chatEnabled: Boolean(enabled),
            });
        });

        // Live Class Chat message (supports text + document / image / video attachment)
        socket.on('live:chat-send', ({ sessionId, text, attachment, user } = {}) => {
            const cleanText = text ? String(text).trim().slice(0, 600) : '';
            const safeAttachment =
                attachment && typeof attachment === 'object' && attachment.url
                    ? {
                          url: String(attachment.url).slice(0, 500),
                          name: String(attachment.name || 'Attachment').slice(0, 200),
                          mimeType: String(attachment.mimeType || 'application/octet-stream').slice(0, 120),
                          size: Number(attachment.size) || 0,
                          kind: ['image', 'video', 'document'].includes(attachment.kind) ? attachment.kind : 'document',
                      }
                    : null;

            if (!sessionId || (!cleanText && !safeAttachment)) return;
            const key = String(sessionId);
            const room = getOrCreateRoom(key);
            const isHost = room.hostSocketId === socket.id;
            const senderRole = isHost ? 'host' : user?.role || 'student';

            const check = canSendChatInRoom(room, senderRole, isHost, Boolean(safeAttachment));
            if (!check.allowed) {
                socket.emit('live:chat-error', { sessionId: key, message: check.reason });
                socket.emit('live:chat-permissions-updated', {
                    sessionId: key,
                    chatPermissions: room.chatPermissions,
                    chatEnabled: room.chatEnabled,
                });
                return;
            }

            const chatMsg = {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                sessionId: key,
                text: cleanText,
                attachment: safeAttachment,
                senderName: user?.name || (isHost ? room.hostUser?.name || 'Instructor' : 'Student'),
                senderId: user?.id || socket.id,
                senderRole,
                timestamp: new Date().toISOString(),
            };

            room.chatMessages.push(chatMsg);
            if (room.chatMessages.length > 100) {
                room.chatMessages.shift();
            }

            io.to(`live_${key}`).emit('live:chat-message', chatMsg);
        });

        // Raise / Lower Hand for students
        socket.on('live:raise-hand', ({ sessionId, raised } = {}) => {
            if (!sessionId) return;
            const key = String(sessionId);
            const room = rooms.get(key);
            if (!room) return;

            const viewer = room.viewers.get(socket.id);
            if (viewer) {
                viewer.handRaised = Boolean(raised);
                io.to(`live_${key}`).emit('live:viewers-updated', {
                    sessionId: key,
                    viewerCount: room.viewers.size,
                    viewers: serializeViewers(room),
                });
                if (room.hostSocketId) {
                    io.to(room.hostSocketId).emit('live:hand-toggled', {
                        sessionId: key,
                        viewer,
                        raised: viewer.handRaised,
                    });
                }
            }
        });

        // Explicit leave
        socket.on('live:leave', ({ sessionId } = {}) => {
            if (!sessionId) return;
            const key = String(sessionId);
            joinedSessions.delete(key);
            cleanupSocketFromRoom(io, socket, key);
        });

        socket.on('disconnect', () => {
            joinedSessions.forEach((key) => {
                cleanupSocketFromRoom(io, socket, key);
            });
            joinedSessions.clear();
        });
    });
};

const notifySessionEnded = (io, sessionId, classId = null) => {
    if (!io || !sessionId) return;
    const key = String(sessionId);
    io.to(`live_${key}`).emit('live:session-ended', { sessionId: key });
    rooms.delete(key);
    if (classId) {
        io.to(`class_lms_${classId}`).emit('class:live-session-updated', {
            classId,
            session: null,
        });
    }
};

const notifySessionStarted = (io, classId, session) => {
    if (!io || !classId) return;
    io.to(`class_lms_${classId}`).emit('class:live-session-updated', {
        classId,
        session,
    });
};

const getLiveRoomStats = (sessionId) => {
    const room = rooms.get(String(sessionId));
    if (!room) return { hostOnline: false, viewerCount: 0 };
    return {
        hostOnline: Boolean(room.hostSocketId),
        viewerCount: room.viewers.size,
    };
};

const canUploadAttachmentInSession = (sessionId, userRole) => {
    const room = rooms.get(String(sessionId));
    if (!room) return { allowed: true };
    return canSendChatInRoom(room, userRole, false, true);
};

module.exports = {
    setupLiveStreamSignaling,
    notifySessionEnded,
    notifySessionStarted,
    getLiveRoomStats,
    canUploadAttachmentInSession,
};
