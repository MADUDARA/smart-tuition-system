import React from 'react';
import { Box, Typography, IconButton, Tooltip } from '@mui/material';
import {
    InsertDriveFile as DocIcon,
    PictureAsPdf as PdfIcon,
    Download as DownloadIcon,
    OpenInNew as OpenIcon,
} from '@mui/icons-material';

export const API_BASE_URL = 'http://localhost:5000';

export const CHAT_MODE_OPTIONS = [
    {
        value: 'everyone',
        label: 'Everyone (Teacher, Teacher\'s Admin & Students)',
        shortLabel: 'Everyone',
        color: '#059669',
    },
    {
        value: 'staff_only',
        label: 'Teacher & Teacher\'s Admin Only',
        shortLabel: 'Teacher & Admin Only',
        color: '#0284C7',
    },
    {
        value: 'students_only',
        label: 'Students Only',
        shortLabel: 'Students Only',
        color: '#D97706',
    },
    {
        value: 'disabled',
        label: 'Chat Disabled (Nobody)',
        shortLabel: 'Chat Disabled',
        color: '#DC2626',
    },
];

export const getChatModeMeta = (mode) =>
    CHAT_MODE_OPTIONS.find((opt) => opt.value === mode) || CHAT_MODE_OPTIONS[0];

export const formatChatFileSize = (bytes) => {
    const num = Number(bytes) || 0;
    if (num <= 0) return '';
    const units = ['B', 'KB', 'MB', 'GB'];
    const idx = Math.min(units.length - 1, Math.floor(Math.log(num) / Math.log(1024)));
    return `${(num / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
};

export const resolveAttachmentUrl = (url) => {
    if (!url) return '';
    if (/^https?:\/\//i.test(url)) return url;
    return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
};

export const uploadLiveChatFile = async ({ classId, sessionId, file }) => {
    const token = localStorage.getItem('token');
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch(
        `${API_BASE_URL}/api/classes/${encodeURIComponent(classId)}/lms/sessions/${sessionId}/chat-upload`,
        {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`,
            },
            body: formData,
        }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.attachment) {
        throw new Error(data.message || 'Failed to upload file');
    }
    return data.attachment;
};

const LiveChatAttachmentPreview = ({ attachment, darkSurface = false }) => {
    if (!attachment || !attachment.url) return null;
    const fullUrl = resolveAttachmentUrl(attachment.url);
    const isPdf = String(attachment.mimeType || '').includes('pdf') || /\.pdf$/i.test(attachment.name || '');

    if (attachment.kind === 'image') {
        return (
            <Box sx={{ mt: 0.75 }}>
                <Box
                    component="a"
                    href={fullUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{
                        display: 'block',
                        borderRadius: '10px',
                        overflow: 'hidden',
                        border: `1px solid ${darkSurface ? 'rgba(148,163,184,0.22)' : '#E2E8F0'}`,
                        backgroundColor: '#0B1120',
                    }}
                >
                    <Box
                        component="img"
                        src={fullUrl}
                        alt={attachment.name || 'Image attachment'}
                        sx={{
                            display: 'block',
                            width: '100%',
                            maxHeight: 200,
                            objectFit: 'cover',
                        }}
                    />
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 0.4, gap: 1 }}>
                    <Typography
                        variant="caption"
                        noWrap
                        sx={{ color: darkSurface ? '#94A3B8' : '#64748B', fontSize: '0.7rem', flex: 1 }}
                    >
                        {attachment.name} {attachment.size ? `(${formatChatFileSize(attachment.size)})` : ''}
                    </Typography>
                    <Tooltip title="Open / Download Image">
                        <IconButton
                            size="small"
                            component="a"
                            href={fullUrl}
                            download={attachment.name}
                            target="_blank"
                            rel="noopener noreferrer"
                            sx={{ p: 0.35, color: darkSurface ? '#7DD3FC' : '#0284C7' }}
                        >
                            <DownloadIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                    </Tooltip>
                </Box>
            </Box>
        );
    }

    if (attachment.kind === 'video') {
        return (
            <Box sx={{ mt: 0.75 }}>
                <Box
                    sx={{
                        borderRadius: '10px',
                        overflow: 'hidden',
                        border: `1px solid ${darkSurface ? 'rgba(148,163,184,0.22)' : '#E2E8F0'}`,
                        backgroundColor: '#000000',
                    }}
                >
                    <video
                        src={fullUrl}
                        controls
                        playsInline
                        preload="metadata"
                        style={{
                            display: 'block',
                            width: '100%',
                            maxHeight: 210,
                        }}
                    />
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 0.4, gap: 1 }}>
                    <Typography
                        variant="caption"
                        noWrap
                        sx={{ color: darkSurface ? '#94A3B8' : '#64748B', fontSize: '0.7rem', flex: 1 }}
                    >
                        {attachment.name} {attachment.size ? `(${formatChatFileSize(attachment.size)})` : ''}
                    </Typography>
                    <Tooltip title="Download Video">
                        <IconButton
                            size="small"
                            component="a"
                            href={fullUrl}
                            download={attachment.name}
                            target="_blank"
                            rel="noopener noreferrer"
                            sx={{ p: 0.35, color: darkSurface ? '#7DD3FC' : '#0284C7' }}
                        >
                            <DownloadIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                    </Tooltip>
                </Box>
            </Box>
        );
    }

    // Document card (PDF, Word, Excel, PowerPoint, ZIP, TXT, etc.)
    return (
        <Box
            sx={{
                mt: 0.75,
                p: 1,
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                backgroundColor: darkSurface ? 'rgba(15, 23, 42, 0.7)' : '#FFFFFF',
                border: `1px solid ${darkSurface ? 'rgba(148,163,184,0.24)' : '#CBD5E1'}`,
            }}
        >
            <Box
                sx={{
                    width: 34,
                    height: 34,
                    borderRadius: '8px',
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isPdf ? 'rgba(220, 38, 38, 0.14)' : 'rgba(2, 132, 199, 0.14)',
                    color: isPdf ? '#EF4444' : '#0284C7',
                }}
            >
                {isPdf ? <PdfIcon fontSize="small" /> : <DocIcon fontSize="small" />}
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography
                    variant="caption"
                    noWrap
                    sx={{
                        display: 'block',
                        fontWeight: 700,
                        color: darkSurface ? '#F8FAFC' : '#0F172A',
                        fontSize: '0.78rem',
                    }}
                >
                    {attachment.name || 'Document'}
                </Typography>
                {attachment.size ? (
                    <Typography variant="caption" sx={{ color: darkSurface ? '#94A3B8' : '#64748B', fontSize: '0.68rem' }}>
                        {formatChatFileSize(attachment.size)}
                    </Typography>
                ) : null}
            </Box>
            <Tooltip title="Open">
                <IconButton
                    size="small"
                    component="a"
                    href={fullUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ p: 0.5, color: darkSurface ? '#CBD5E1' : '#475569' }}
                >
                    <OpenIcon sx={{ fontSize: 16 }} />
                </IconButton>
            </Tooltip>
            <Tooltip title="Download">
                <IconButton
                    size="small"
                    component="a"
                    href={fullUrl}
                    download={attachment.name}
                    sx={{ p: 0.5, color: darkSurface ? '#38BDF8' : '#0284C7' }}
                >
                    <DownloadIcon sx={{ fontSize: 16 }} />
                </IconButton>
            </Tooltip>
        </Box>
    );
};

export default LiveChatAttachmentPreview;
