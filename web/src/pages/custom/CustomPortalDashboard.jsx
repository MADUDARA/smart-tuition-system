import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Paper, Typography, Grid, Card, CardActionArea, CardContent, Chip } from '@mui/material';
import {
    People as PeopleIcon,
    School as SchoolIcon,
    Person as TeacherAdminIcon,
    Class as ClassIcon,
    Payment as PaymentIcon,
    Assessment as AssessmentIcon,
    Notifications as NotificationsIcon,
    Help as HelpIcon,
    AdminPanelSettings as RoleIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import { useOrganization } from '../../context/OrganizationContext';
import { CUSTOM_PERMISSION_OPTIONS, PERMISSION_ROUTE_MAP } from '../../utils/customRoleUtils';

const PERM_ICONS = {
    students: <PeopleIcon sx={{ fontSize: 28 }} />,
    teachers: <SchoolIcon sx={{ fontSize: 28 }} />,
    teacher_admin: <TeacherAdminIcon sx={{ fontSize: 28 }} />,
    class: <ClassIcon sx={{ fontSize: 28 }} />,
    payments: <PaymentIcon sx={{ fontSize: 28 }} />,
    reports: <AssessmentIcon sx={{ fontSize: 28 }} />,
    notifications: <NotificationsIcon sx={{ fontSize: 28 }} />,
    help: <HelpIcon sx={{ fontSize: 28 }} />,
};

const CustomPortalDashboard = () => {
    const navigate = useNavigate();
    const { darkMode } = useThemeContext();
    const { settings: orgSettings } = useOrganization();
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const customType = user?.customType || {};
    const permissions = customType.permissions || [];

    const quickLinks = CUSTOM_PERMISSION_OPTIONS.filter(
        (opt) => opt.key !== 'dashboard' && permissions.includes(opt.key)
    );

    return (
        <Box sx={{ p: { xs: 2, sm: 3 }, minHeight: '100%' }}>
            <Paper
                elevation={0}
                sx={{
                    p: { xs: 2.5, sm: 3.5 },
                    mb: 3,
                    borderRadius: '18px',
                    backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                    border: '1px solid var(--org-card-border, #E2E8F0)',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                    <Box
                        sx={{
                            width: 54,
                            height: 54,
                            borderRadius: '14px',
                            background:
                                'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-secondary, #0D9488) 100%)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#FFFFFF',
                        }}
                    >
                        <RoleIcon sx={{ fontSize: 30 }} />
                    </Box>
                    <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                            <Typography variant="h5" sx={{ fontWeight: 800 }}>
                                Welcome, {user.name || 'User'}
                            </Typography>
                            <Chip
                                size="small"
                                color="primary"
                                label={customType.label || 'Custom Portal'}
                                sx={{ fontWeight: 700, borderRadius: '8px' }}
                            />
                        </Box>
                        <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mt: 0.5 }}>
                            {customType.description ||
                                `${orgSettings.organizationName || 'Genesis'} — ${customType.label || 'Portal'}`}
                        </Typography>
                    </Box>
                </Box>
            </Paper>

            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
                Your Permitted Modules
            </Typography>

            {quickLinks.length === 0 ? (
                <Paper
                    elevation={0}
                    sx={{
                        p: 4,
                        textAlign: 'center',
                        borderRadius: '16px',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                    }}
                >
                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                        No additional modules are assigned to your role yet. Contact your Super Admin to update
                        your permissions in Organization Settings.
                    </Typography>
                </Paper>
            ) : (
                <Grid container spacing={2.5}>
                    {quickLinks.map((opt) => (
                        <Grid item xs={12} sm={6} md={4} lg={3} key={opt.key}>
                            <Card
                                elevation={0}
                                sx={{
                                    borderRadius: '16px',
                                    height: '100%',
                                    backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                                    border: '1px solid var(--org-card-border, #E2E8F0)',
                                    transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                                    '&:hover': {
                                        transform: 'translateY(-3px)',
                                        boxShadow: '0 10px 24px rgba(15, 23, 42, 0.08)',
                                    },
                                }}
                            >
                                <CardActionArea
                                    onClick={() => navigate(PERMISSION_ROUTE_MAP[opt.key])}
                                    sx={{ height: '100%', p: 0.5 }}
                                >
                                    <CardContent>
                                        <Box
                                            sx={{
                                                width: 46,
                                                height: 46,
                                                borderRadius: '12px',
                                                backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                                color: 'var(--org-primary, #4F46E5)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                mb: 1.5,
                                            }}
                                        >
                                            {PERM_ICONS[opt.key]}
                                        </Box>
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
                                            {opt.label}
                                        </Typography>
                                        <Typography
                                            variant="caption"
                                            sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block' }}
                                        >
                                            {opt.description}
                                        </Typography>
                                    </CardContent>
                                </CardActionArea>
                            </Card>
                        </Grid>
                    ))}
                </Grid>
            )}
        </Box>
    );
};

export default CustomPortalDashboard;
