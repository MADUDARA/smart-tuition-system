import React from 'react';
import {
    Box,
    Typography,
    Avatar,
    Chip,
    Card,
    CardContent,
    Stack,
    LinearProgress,
    IconButton,
    Tooltip,
    Fade,
    Zoom,
} from '@mui/material';
import { Refresh as RefreshIcon } from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';

/**
 * Shared portal page header matching Super Admin, Sub Admin, Teacher's Admin & Teacher pages.
 */
export const PortalPageHeader = ({
    icon: IconComponent,
    title,
    subtitle,
    badge,
    onRefresh,
    refreshTooltip = 'Refresh',
    actions,
    mb = 3,
}) => {
    const { darkMode } = useThemeContext();

    return (
        <Fade in timeout={400}>
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    justifyContent: 'space-between',
                    alignItems: { xs: 'stretch', sm: 'center' },
                    mb,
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
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, minWidth: 0 }}>
                    {IconComponent && (
                        <Avatar
                            sx={{
                                background:
                                    'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                width: { xs: 46, sm: 54 },
                                height: { xs: 46, sm: 54 },
                                borderRadius: '14px',
                                boxShadow: '0 8px 20px var(--org-primary-shadow, rgba(79, 70, 229, 0.3))',
                                flexShrink: 0,
                            }}
                        >
                            <IconComponent
                                sx={{ color: 'var(--org-primary-text, #FFFFFF)', fontSize: { xs: 24, sm: 28 } }}
                            />
                        </Avatar>
                    )}
                    <Box sx={{ minWidth: 0 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
                            <Typography
                                variant="h4"
                                sx={{
                                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    fontWeight: 800,
                                    fontSize: { xs: '1.35rem', sm: '1.75rem', md: '1.9rem' },
                                    lineHeight: 1.25,
                                }}
                            >
                                {title}
                            </Typography>
                            {badge && (
                                <Chip
                                    label={badge}
                                    size="small"
                                    sx={{
                                        fontWeight: 700,
                                        backgroundColor: darkMode
                                            ? 'rgba(99, 102, 241, 0.18)'
                                            : 'var(--org-primary-soft, #EEF2FF)',
                                        color: darkMode ? '#C7D2FE' : 'var(--org-primary, #4338CA)',
                                        border: `1px solid ${
                                            darkMode
                                                ? 'rgba(129, 140, 248, 0.35)'
                                                : 'var(--org-primary-border, rgba(79, 70, 229, 0.25))'
                                        }`,
                                    }}
                                />
                            )}
                        </Box>
                        {subtitle && (
                            <Typography
                                variant="body2"
                                sx={{
                                    color: darkMode ? '#94A3B8' : '#64748B',
                                    fontSize: { xs: '0.85rem', sm: '0.94rem' },
                                    mt: 0.35,
                                }}
                            >
                                {subtitle}
                            </Typography>
                        )}
                    </Box>
                </Box>

                {(actions || onRefresh) && (
                    <Stack
                        direction="row"
                        spacing={1.25}
                        alignItems="center"
                        sx={{ justifyContent: { xs: 'flex-end', sm: 'flex-end' }, flexShrink: 0 }}
                    >
                        {actions}
                        {onRefresh && (
                            <Tooltip title={refreshTooltip}>
                                <IconButton
                                    onClick={onRefresh}
                                    sx={{
                                        backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                        color: 'var(--org-primary, #4F46E5)',
                                        borderRadius: '12px',
                                        width: 42,
                                        height: 42,
                                        '&:hover': {
                                            backgroundColor: 'var(--org-primary-border, #C7D2FE)',
                                            transform: 'rotate(180deg)',
                                        },
                                        transition: 'all 0.3s ease',
                                    }}
                                >
                                    <RefreshIcon />
                                </IconButton>
                            </Tooltip>
                        )}
                    </Stack>
                )}
            </Box>
        </Fade>
    );
};

/**
 * Shared KPI / Stat card matching Super Admin, Sub Admin, Teacher's Admin & Teacher dashboards.
 */
export const PortalStatCard = ({
    title,
    value,
    icon: IconComponent,
    color = '#4F46E5',
    gradient = 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)',
    subtitle,
    chipLabel = 'Live',
    progress = 75,
    delay = 0,
    onClick,
}) => {
    const { darkMode } = useThemeContext();

    return (
        <Zoom in timeout={550 + delay}>
            <Card
                onClick={onClick}
                sx={{
                    height: '100%',
                    cursor: onClick ? 'pointer' : 'default',
                    background: darkMode
                        ? 'rgba(30, 41, 59, 0.85)'
                        : 'linear-gradient(135deg, rgba(255, 255, 255, 0.96) 0%, rgba(248, 250, 252, 0.98) 100%)',
                    backdropFilter: 'blur(10px)',
                    borderRadius: '16px',
                    border: darkMode
                        ? '1px solid rgba(71, 85, 105, 0.35)'
                        : '1px solid rgba(226, 232, 240, 0.9)',
                    boxShadow: darkMode
                        ? '0 4px 20px rgba(0, 0, 0, 0.22)'
                        : '0 4px 20px rgba(15, 23, 42, 0.06)',
                    transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                    position: 'relative',
                    overflow: 'hidden',
                    '&:hover': {
                        transform: 'translateY(-4px)',
                        boxShadow: darkMode
                            ? '0 10px 30px rgba(0, 0, 0, 0.35)'
                            : '0 10px 28px rgba(15, 23, 42, 0.1)',
                    },
                }}
            >
                <CardContent sx={{ p: { xs: 2, sm: 2.75 } }}>
                    <Stack spacing={{ xs: 1.5, sm: 2 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <Avatar
                                sx={{
                                    width: { xs: 42, sm: 48 },
                                    height: { xs: 42, sm: 48 },
                                    borderRadius: '12px',
                                    background: gradient,
                                    boxShadow: `0 4px 12px ${color}30`,
                                }}
                            >
                                {IconComponent && <IconComponent sx={{ fontSize: { xs: 20, sm: 24 }, color: '#fff' }} />}
                            </Avatar>
                            {chipLabel && (
                                <Chip
                                    label={chipLabel}
                                    size="small"
                                    sx={{
                                        backgroundColor: darkMode ? '#10b981' : '#059669',
                                        color: '#fff',
                                        fontWeight: 600,
                                        fontSize: '0.72rem',
                                    }}
                                />
                            )}
                        </Box>

                        <Box>
                            <Typography
                                variant="h4"
                                sx={{
                                    fontWeight: 800,
                                    color: darkMode ? '#f1f5f9' : '#0f172a',
                                    mb: 0.4,
                                    letterSpacing: '-0.02em',
                                    fontSize: { xs: '1.5rem', sm: '1.9rem', md: '2.05rem' },
                                }}
                            >
                                {typeof value === 'number' ? value.toLocaleString() : value}
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{
                                    color: darkMode ? '#cbd5e1' : '#475569',
                                    fontWeight: 600,
                                    fontSize: { xs: '0.82rem', sm: '0.88rem' },
                                }}
                            >
                                {title}
                            </Typography>
                            {subtitle && (
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: darkMode ? '#94A3B8' : '#64748B',
                                        display: 'block',
                                        mt: 0.25,
                                    }}
                                >
                                    {subtitle}
                                </Typography>
                            )}
                        </Box>

                        <LinearProgress
                            variant="determinate"
                            value={Math.max(0, Math.min(100, Number(progress) || 0))}
                            sx={{
                                height: 4,
                                borderRadius: 2,
                                backgroundColor: darkMode ? 'rgba(71, 85, 105, 0.35)' : 'rgba(226, 232, 240, 0.7)',
                                '& .MuiLinearProgress-bar': {
                                    borderRadius: 2,
                                    background: gradient,
                                },
                            }}
                        />
                    </Stack>
                </CardContent>
            </Card>
        </Zoom>
    );
};

export const getUnifiedCardSx = (darkMode) => ({
    backgroundColor: 'var(--org-card-bg, #FFFFFF)',
    borderRadius: '16px',
    border: '1px solid var(--org-card-border, #E2E8F0)',
    boxShadow: darkMode ? '0 8px 24px rgba(0, 0, 0, 0.28)' : '0 4px 20px rgba(15, 23, 42, 0.05)',
});

export default PortalPageHeader;
