import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    Brightness4 as DarkModeIcon,
    Brightness7 as LightModeIcon,
    Person as PersonIcon,
    Settings as SettingsIcon,
    Logout as LogoutIcon,
    School as SchoolIcon,
} from '@mui/icons-material';
import {
    Avatar, 
    IconButton, 
    Tooltip, 
    Menu,
    MenuItem,
    Typography,
    Box,
    Divider
} from '@mui/material';
import NotificationIcon from './NotificationIcon';
import TeacherAdminNotificationBell from './TeacherAdminNotificationBell';
import './Navbar.css';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useOrganization } from '../context/OrganizationContext';
import { isCustomRole, isCustomUserRole } from '../utils/customRoleUtils';

const Navbar = () => {
    const { darkMode, toggleDarkMode } = useTheme();
    const { t } = useLanguage();
    const { settings: orgSettings } = useOrganization();
    const orgName = orgSettings.organizationName || 'Genesis';
    const orgTagline =
        orgSettings.organizationTagline && orgSettings.organizationTagline !== 'Smart Tuition System'
            ? orgSettings.organizationTagline
            : t('brand.subtitle');
    const navigate = useNavigate();
    const [anchorEl, setAnchorEl] = useState(null);
    
    const readStoredUser = () => {
        try {
            return JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
        } catch {
            return {};
        }
    };

    const [user, setUser] = useState(readStoredUser);

    const resolveAvatarUrl = (userObj) => {
        const raw = userObj?.profile_picture_path || userObj?.profile_image_path || userObj?.profile_picture || '';
        if (!raw) return undefined;
        const clean = String(raw).replace(/\\/g, '/').trim();
        if (!clean) return undefined;
        if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('data:')) {
            return clean;
        }
        return `http://localhost:5000/${clean.replace(/^\/+/, '')}`;
    };

    // Sync latest profile name/email/avatar from backend on mount & listen for in-app profile updates
    useEffect(() => {
        const handleProfileUpdated = (event) => {
            if (event?.detail && typeof event.detail === 'object') {
                setUser((prev) => ({ ...prev, ...event.detail }));
            } else {
                setUser(readStoredUser());
            }
        };
        window.addEventListener('user-profile-updated', handleProfileUpdated);

        const token = sessionStorage.getItem('token') || localStorage.getItem('token');
        if (token) {
            fetch('http://localhost:5000/api/users/profile', {
                headers: { Authorization: `Bearer ${token}` },
            })
                .then((res) => (res.ok ? res.json() : null))
                .then((profile) => {
                    if (!profile || !profile.id) return;
                    const photoPath = profile.profile_image_path || profile.profile_picture_path || null;
                    setUser((prev) => {
                        const merged = {
                            ...prev,
                            name: profile.name || prev.name,
                            email: profile.email || prev.email,
                            ...(photoPath ? { profile_picture_path: photoPath, profile_image_path: photoPath } : {}),
                        };
                        try {
                            if (sessionStorage.getItem('user')) {
                                sessionStorage.setItem('user', JSON.stringify(merged));
                            }
                            if (localStorage.getItem('user')) {
                                localStorage.setItem('user', JSON.stringify(merged));
                            }
                        } catch {
                            // Ignore storage write errors
                        }
                        return merged;
                    });
                })
                .catch(() => {});
        }

        return () => {
            window.removeEventListener('user-profile-updated', handleProfileUpdated);
        };
    }, []);

    const avatarSrc = resolveAvatarUrl(user);

    const handleProfileClick = (event) => {
        setAnchorEl(event.currentTarget);
    };

    const handleMenuClose = () => {
        setAnchorEl(null);
    };

    const handleProfileNavigation = () => {
        const profilePaths = {
            'superAdmin': '/super-admin/profile',
            'subAdmin': '/subadmin/profile', 
            'teachersAdmin': '/teachers-admin/profile',
            'teacher': '/teacher/profile',
            'student': '/student/profile'
        };
        
        const profilePath = isCustomRole(user.role)
            ? '/portal/profile'
            : (profilePaths[user.role] || '/login');
        navigate(profilePath);
        handleMenuClose();
    };

    const handleSettingsNavigation = () => {
        const settingsPaths = {
            'superAdmin': '/super-admin/settings',
            'subAdmin': '/subadmin/settings',
            'teachersAdmin': '/teachers-admin/settings',
            'teacher': '/teacher/settings',
            'student': '/student/settings'
        };
        
        const settingsPath = isCustomRole(user.role)
            ? '/portal/settings'
            : (settingsPaths[user.role] || '/login');
        navigate(settingsPath);
        handleMenuClose();
    };

    const handleLogout = () => {
        // Clear localStorage
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        
        // Log the logout activity
        const logLogoutActivity = async () => {
            try {
                const token = localStorage.getItem('token');
                if (token) {
                    await fetch('http://localhost:5000/api/auth/logout', {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'application/json'
                        }
                    });
                }
            } catch (error) {
                console.error('Error logging logout activity:', error);
            }
        };
        
        logLogoutActivity();
        
        // Redirect to appropriate login page based on user role
        if (user.role === 'student' || isCustomUserRole(user.role)) {
            navigate('/login');
        } else {
            navigate('/admin/login');
        }
        
        handleMenuClose();
    };

    return (
        <nav className="navbar">
            <div className="navbar-left">
                <Link to="/" className="logo-container" style={{ textDecoration: 'none', minWidth: 0, maxWidth: '100%' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 }, minWidth: 0 }}>
                        <Avatar
                            src={orgSettings.organizationLogo || undefined}
                            sx={{
                                width: { xs: 34, sm: 38 },
                                height: { xs: 34, sm: 38 },
                                flexShrink: 0,
                                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                boxShadow: '0 4px 12px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
                            }}
                        >
                            {!orgSettings.organizationLogo && <SchoolIcon sx={{ fontSize: 20, color: 'var(--org-primary-text, #FFFFFF)' }} />}
                        </Avatar>
                        <Box sx={{ display: 'block', minWidth: 0 }}>
                            <Typography 
                                variant="h6" 
                                noWrap
                                sx={{ 
                                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                    fontWeight: 800,
                                    letterSpacing: '-0.02em',
                                    color: 'var(--org-navbar-text, #0F172A)',
                                    lineHeight: 1.1,
                                    fontSize: { xs: '0.98rem', sm: '1.2rem' },
                                }}
                            >
                                {orgName}
                            </Typography>
                            <Typography 
                                variant="caption" 
                                noWrap
                                sx={{ 
                                    color: 'var(--org-navbar-muted, #64748B)',
                                    fontSize: { xs: '0.68rem', sm: '0.75rem' },
                                    fontWeight: 500,
                                    display: { xs: 'none', sm: 'block' },
                                    lineHeight: 1.2
                                }}
                            >
                                {orgTagline}
                            </Typography>
                        </Box>
                    </Box>
                </Link>
            </div>

            <div className="navbar-right">
                <button
                    className="theme-toggle"
                    onClick={toggleDarkMode}
                    aria-label="Toggle dark mode"
                >
                    {darkMode ? <LightModeIcon className="theme-icon" /> : <DarkModeIcon className="theme-icon" />}
                </button>

                <div className="nav-icon">
                    {user.role === 'teacher_admin' ? (
                        <TeacherAdminNotificationBell />
                    ) : (
                    <NotificationIcon />
                    )}
                </div>

                {/* Profile Avatar */}
                <Tooltip title={t('nav.profile')} arrow>
                <IconButton
                        onClick={handleProfileClick}
                    className="nav-icon"
                        aria-label="Profile"
                        sx={{ 
                            p: 0.5,
                            transition: 'all 0.3s ease',
                            '&:hover': {
                                transform: 'scale(1.1)',
                            }
                        }}
                >
                        <Avatar
                            src={avatarSrc}
                            sx={{
                                width: 34,
                                height: 34,
                                fontSize: '0.9rem',
                                fontWeight: 'bold',
                                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                border: darkMode ? '2px solid var(--org-primary-border, rgba(129, 140, 248, 0.35))' : '2px solid var(--org-primary-soft, rgba(79, 70, 229, 0.2))',
                                boxShadow: '0 2px 8px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
                                color: 'var(--org-primary-text, #fff)',
                                cursor: 'pointer'
                            }}
                        >
                            {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                        </Avatar>
                </IconButton>
                </Tooltip>

                {/* Profile Dropdown Menu */}
                <Menu
                    anchorEl={anchorEl}
                    open={Boolean(anchorEl)}
                    onClose={handleMenuClose}
                    PaperProps={{
                        sx: {
                            mt: 1.5,
                            minWidth: 220,
                            borderRadius: '12px',
                            backgroundColor: darkMode ? 'rgba(30, 41, 59, 0.95)' : 'rgba(255, 255, 255, 0.95)',
                            backdropFilter: 'blur(20px)',
                            border: darkMode ? '1px solid rgba(71, 85, 105, 0.3)' : '1px solid rgba(0, 0, 0, 0.1)',
                            boxShadow: darkMode 
                                ? '0 20px 40px rgba(0, 0, 0, 0.3)'
                                : '0 20px 40px rgba(0, 0, 0, 0.15)',
                            zIndex: 10001, // Ensure menu is above all content including scrollbars
                            '& .MuiMenuItem-root': {
                                borderRadius: '8px',
                                margin: '4px 8px',
                                color: darkMode ? '#f1f5f9' : '#1e293b',
                                transition: 'all 0.2s ease',
                                '&:hover': {
                                    backgroundColor: darkMode ? 'rgba(71, 85, 105, 0.3)' : 'rgba(159, 122, 234, 0.1)',
                                    transform: 'translateX(4px)'
                                }
                            }
                        }
                    }}
                    MenuListProps={{
                        sx: {
                            zIndex: 10001 // Ensure menu list is also above scrollbars
                        }
                    }}
                    transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                    anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                >
                    {/* Profile Details Section */}
                    <Box sx={{ px: 2, py: 2, borderBottom: `1px solid ${darkMode ? 'rgba(71, 85, 105, 0.3)' : 'rgba(0, 0, 0, 0.1)'}` }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                            <Avatar 
                                src={avatarSrc}
                                sx={{ 
                                    width: 40, 
                                    height: 40, 
                                    mr: 2,
                                    background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                    fontSize: '1.1rem',
                                    fontWeight: 'bold'
                                }}
                            >
                                {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                            </Avatar>
                            <Box>
                                <Typography 
                                    variant="subtitle2" 
                                    sx={{ 
                                        fontWeight: 'bold',
                                        color: darkMode ? '#f1f5f9' : '#1e293b',
                                        lineHeight: 1.2
                                    }}
                                >
                                    {user.name || 'Unknown User'}
                                </Typography>
                                <Typography 
                                    variant="caption" 
                                    sx={{ 
                                        color: darkMode ? '#94a3b8' : '#64748b',
                                        textTransform: 'capitalize',
                                        fontSize: '0.75rem'
                                    }}
                                >
                                    {user.customType?.label ? user.customType.label :
                                     user.role === 'teachersAdmin' ? 'Teacher Admin' : 
                                     user.role === 'superAdmin' ? 'Super Admin' :
                                     user.role === 'subAdmin' ? 'Sub Admin' :
                                     user.role || 'User'}
                                </Typography>
                                {user.email && (
                                    <Typography 
                                        variant="caption" 
                                        sx={{ 
                                            color: darkMode ? '#94a3b8' : '#64748b',
                                            fontSize: '0.7rem',
                                            display: 'block'
                                        }}
                                    >
                                        {user.email}
                                    </Typography>
                                )}
                            </Box>
                        </Box>
                    </Box>
                    
                    {/* Menu Items */}
                    <MenuItem onClick={handleProfileNavigation}>
                        <PersonIcon sx={{ mr: 2, fontSize: 20, color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)' }} />
                        <Typography variant="body2" sx={{ fontWeight: '500' }}>
                        {t('nav.profile')}
                        </Typography>
                    </MenuItem>
                    
                    <MenuItem onClick={handleSettingsNavigation}>
                        <SettingsIcon sx={{ mr: 2, fontSize: 20, color: '#059669' }} />
                        <Typography variant="body2" sx={{ fontWeight: '500' }}>
                        {t('nav.settings')}
                        </Typography>
                    </MenuItem>
                    
                    <Divider sx={{ 
                        backgroundColor: darkMode ? 'rgba(71, 85, 105, 0.3)' : 'rgba(0, 0, 0, 0.1)',
                        margin: '8px 16px'
                    }} />
                    
                    <MenuItem 
                        onClick={handleLogout} 
                        sx={{ 
                            '&:hover': {
                                backgroundColor: 'rgba(239, 68, 68, 0.1) !important',
                                transform: 'translateX(4px)'
                            }
                        }}
                    >
                        <LogoutIcon sx={{ mr: 2, fontSize: 20, color: '#ef4444' }} />
                        <Typography variant="body2" sx={{ fontWeight: '500', color: '#ef4444' }}>
                        {t('nav.logout')}
                        </Typography>
                    </MenuItem>
                </Menu>

                {/* Settings icon removed */}

                {/* Show profile icon for all users except teacher admin (moved to navbar) */}
                
            </div>
        </nav>
    );
};

export default Navbar; 