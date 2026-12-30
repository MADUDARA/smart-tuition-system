import React from 'react';
import { Box, Typography, Avatar } from '@mui/material';
import {
    School as SchoolIcon,
    Email as EmailIcon,
    VerifiedUser as VerifiedIcon,
} from '@mui/icons-material';
import { useOrganization } from '../context/OrganizationContext';

const getRoleMeta = (id = '', explicitRole = '') => {
    const normalized = String(explicitRole || id).toLowerCase();
    if (normalized.includes('super')) {
        return { label: 'SUPER ADMINISTRATOR', bg: '#312E81', soft: '#EEF2FF', text: '#312E81' };
    }
    if (normalized.includes('teacher-admin') || normalized.includes('teachersadmin')) {
        return { label: 'TEACHER ADMINISTRATOR', bg: '#4338CA', soft: '#EEF2FF', text: '#4338CA' };
    }
    if (normalized.includes('sub-admin') || normalized.includes('subadmin')) {
        return { label: 'SUB ADMINISTRATOR', bg: '#4F46E5', soft: '#EEF2FF', text: '#4F46E5' };
    }
    if (normalized.includes('tch') || normalized.includes('teacher')) {
        return { label: 'FACULTY / TEACHER', bg: '#0D9488', soft: '#CCFBF1', text: '#0F766E' };
    }
    if (normalized.includes('stu') || normalized.includes('student')) {
        return { label: 'REGISTERED STUDENT', bg: '#059669', soft: '#D1FAE5', text: '#047857' };
    }
    return { label: 'AUTHORIZED MEMBER', bg: '#4F46E5', soft: '#EEF2FF', text: '#4F46E5' };
};

const getInitials = (name = '') => {
    const cleaned = String(name)
        .replace(/^(dr|prof|mr|mrs|ms|miss)\.?\s+/i, '')
        .trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'G';
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
};

const AdminIdCard = ({ formData = {}, imagePreview, qrCodeUrl, role }) => {
    const { settings: orgSettings } = useOrganization();
    const orgName = orgSettings.organizationName || 'Genesis';
    const orgTagline = orgSettings.organizationTagline || 'Smart Tuition System';
    const roleMeta = getRoleMeta(formData.id, role || formData.role);
    const displayName = formData.name || `${orgName} Member`;
    const displayId = formData.id || 'GEN-ID-001';
    const currentYear = new Date().getFullYear();

    return (
        <Box
            sx={{
                width: 340,
                backgroundColor: '#FFFFFF !important',
                color: '#0F172A !important',
                borderRadius: '18px',
                overflow: 'hidden',
                border: '1px solid #CBD5E1',
                boxShadow: '0 16px 40px rgba(15, 23, 42, 0.22)',
                display: 'flex',
                flexDirection: 'column',
                position: 'relative',
                fontFamily: "'Inter', 'Roboto', sans-serif",
            }}
        >
            {/* Branded Top Header Banner */}
            <Box
                sx={{
                    background: 'linear-gradient(135deg, #1E1B4B 0%, #312E81 55%, #4F46E5 100%)',
                    pt: 1.75,
                    pb: 5.5,
                    px: 2.5,
                    position: 'relative',
                    textAlign: 'center',
                }}
            >
                {/* Lanyard Punch Slot Indicator */}
                <Box
                    sx={{
                        width: 46,
                        height: 6,
                        borderRadius: '999px',
                        backgroundColor: 'rgba(255, 255, 255, 0.28)',
                        border: '1px solid rgba(255, 255, 255, 0.18)',
                        mx: 'auto',
                        mb: 1.75,
                    }}
                />

                {/* Organization Logo & Title */}
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1.25 }}>
                    <Box
                        sx={{
                            width: 34,
                            height: 34,
                            borderRadius: '10px',
                            backgroundColor: 'rgba(255, 255, 255, 0.18)',
                            border: '1px solid rgba(255, 255, 255, 0.3)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            overflow: 'hidden',
                        }}
                    >
                        {orgSettings.organizationLogo ? (
                            <Box
                                component="img"
                                src={orgSettings.organizationLogo}
                                alt={orgName}
                                sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                        ) : (
                            <SchoolIcon sx={{ fontSize: 20, color: '#FFFFFF !important' }} />
                        )}
                    </Box>
                    <Box sx={{ textAlign: 'left' }}>
                        <Typography
                            sx={{
                                fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                fontWeight: 800,
                                fontSize: '1.05rem',
                                letterSpacing: '0.06em',
                                color: '#FFFFFF !important',
                                lineHeight: 1.05,
                                textTransform: 'uppercase',
                            }}
                        >
                            {orgName}
                        </Typography>
                        <Typography
                            sx={{
                                fontSize: '0.62rem',
                                fontWeight: 600,
                                letterSpacing: '0.12em',
                                color: 'rgba(224, 231, 255, 0.9) !important',
                                textTransform: 'uppercase',
                                lineHeight: 1.2,
                            }}
                        >
                            {orgTagline}
                        </Typography>
                    </Box>
                </Box>
            </Box>

            {/* Teal-to-Indigo Accent Strip */}
            <Box
                sx={{
                    height: 4,
                    background: 'linear-gradient(90deg, #14B8A6 0%, #6366F1 100%)',
                }}
            />

            {/* Overlapping Circular Profile Photo */}
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: -5.5, mb: 1.5, position: 'relative', zIndex: 2 }}>
                <Avatar
                    src={imagePreview || undefined}
                    alt={displayName}
                    sx={{
                        width: 92,
                        height: 92,
                        background: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)',
                        color: '#FFFFFF !important',
                        fontSize: '1.85rem',
                        fontWeight: 800,
                        border: '4px solid #FFFFFF',
                        boxShadow: '0 8px 20px rgba(15, 23, 42, 0.2)',
                    }}
                >
                    {!imagePreview ? getInitials(displayName) : null}
                </Avatar>
            </Box>

            {/* Card Body */}
            <Box sx={{ px: 2.75, pb: 2.25, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                {/* Full Name */}
                <Typography
                    sx={{
                        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                        fontWeight: 800,
                        fontSize: '1.2rem',
                        color: '#0F172A !important',
                        textAlign: 'center',
                        lineHeight: 1.25,
                        mb: 0.75,
                        wordBreak: 'break-word',
                    }}
                >
                    {displayName}
                </Typography>

                {/* Role Badge */}
                <Box
                    sx={{
                        px: 1.5,
                        py: 0.4,
                        borderRadius: '999px',
                        backgroundColor: roleMeta.soft,
                        border: `1px solid ${roleMeta.bg}30`,
                        mb: 1.25,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 0.5,
                    }}
                >
                    <VerifiedIcon sx={{ fontSize: 13, color: `${roleMeta.text} !important` }} />
                    <Typography
                        sx={{
                            fontSize: '0.66rem',
                            fontWeight: 800,
                            letterSpacing: '0.08em',
                            color: `${roleMeta.text} !important`,
                            lineHeight: 1,
                        }}
                    >
                        {roleMeta.label}
                    </Typography>
                </Box>

                {/* ID Number Pill */}
                <Box
                    sx={{
                        px: 1.5,
                        py: 0.5,
                        borderRadius: '8px',
                        backgroundColor: '#F1F5F9',
                        border: '1px solid #E2E8F0',
                        mb: 1.75,
                    }}
                >
                    <Typography
                        sx={{
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            letterSpacing: '0.03em',
                            color: '#1E293B !important',
                            fontFamily: 'monospace',
                        }}
                    >
                        ID: {displayId}
                    </Typography>
                </Box>

                {/* Email (when provided) */}
                {formData.email && (
                    <Box
                        sx={{
                            width: '100%',
                            px: 1.5,
                            py: 0.9,
                            mb: 1.75,
                            borderRadius: '10px',
                            backgroundColor: '#F8FAFC',
                            border: '1px solid #E2E8F0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 0.85,
                        }}
                    >
                        <EmailIcon sx={{ fontSize: 15, color: '#4F46E5 !important', flexShrink: 0 }} />
                        <Typography
                            sx={{
                                fontSize: '0.76rem',
                                fontWeight: 500,
                                color: '#334155 !important',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {formData.email}
                        </Typography>
                    </Box>
                )}

                {/* QR Code Verification Section */}
                {qrCodeUrl && (
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 1.75,
                            width: '100%',
                            p: 1.25,
                            borderRadius: '10px',
                            backgroundColor: '#FFFFFF',
                            border: '1px dashed #CBD5E1',
                        }}
                    >
                        <Box
                            sx={{
                                p: 0.5,
                                backgroundColor: '#FFFFFF',
                                borderRadius: '6px',
                                border: '1px solid #E2E8F0',
                                flexShrink: 0,
                            }}
                        >
                            <Box
                                component="img"
                                src={qrCodeUrl}
                                alt="Verification QR Code"
                                sx={{ width: 76, height: 76, display: 'block' }}
                            />
                        </Box>
                        <Box sx={{ textAlign: 'left' }}>
                            <Typography
                                sx={{
                                    fontSize: '0.72rem',
                                    fontWeight: 800,
                                    letterSpacing: '0.04em',
                                    color: '#0F172A !important',
                                    textTransform: 'uppercase',
                                    mb: 0.25,
                                }}
                            >
                                Official QR Pass
                            </Typography>
                            <Typography
                                sx={{
                                    fontSize: '0.68rem',
                                    color: '#64748B !important',
                                    lineHeight: 1.35,
                                    mb: 0.5,
                                }}
                            >
                                Scan to verify identity &amp; authorization
                            </Typography>
                            <Typography
                                sx={{
                                    fontSize: '0.65rem',
                                    fontWeight: 700,
                                    color: '#0D9488 !important',
                                }}
                            >
                                Issued {currentYear} • Active
                            </Typography>
                        </Box>
                    </Box>
                )}
            </Box>

            {/* Bottom Security Footer Strip */}
            <Box
                sx={{
                    py: 1,
                    px: 2,
                    backgroundColor: '#1E1B4B',
                    textAlign: 'center',
                }}
            >
                <Typography
                    sx={{
                        fontSize: '0.62rem',
                        fontWeight: 700,
                        letterSpacing: '0.1em',
                        color: '#CBD5E1 !important',
                        textTransform: 'uppercase',
                    }}
                >
                    Official Identity Card • Valid for Authorized Use
                </Typography>
            </Box>
        </Box>
    );
};

export default AdminIdCard;
