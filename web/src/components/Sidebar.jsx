import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    Box,
    Drawer,
    List,
    ListItem,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Typography,
    Divider,
    Collapse,
    IconButton,
    useTheme,
    Avatar,
    Tooltip,
    useMediaQuery,
} from '@mui/material';
import {
    Dashboard as DashboardIcon,
    People as PeopleIcon,
    School as SchoolIcon,
    Settings as SettingsIcon,
    Menu as MenuIcon,
    ExpandLess as ExpandLessIcon,
    ExpandMore as ExpandMoreIcon,
    AccountCircle as AccountCircleIcon,
    Assessment as AssessmentIcon,
    CalendarToday as CalendarIcon,
    Notifications as NotificationsIcon,
    Help as HelpIcon,
    Assignment as AssignmentIcon,
    AdminPanelSettings as AdminIcon,
    SupervisorAccount as SubAdminIcon,
    Person as TeacherAdminIcon,
    Group as UsersIcon,
    AccountBalance as FinanceIcon,
    CameraAlt as CameraIcon,
    Class as ClassIcon,
    Close as CloseIcon,
    Quiz as QuizIcon,
    Description as PaperIcon,
    Logout as LogoutIcon,
    Payment as PaymentIcon,
    EmojiEvents as LeaderboardIcon,
    LocalShipping as LocalShippingIcon,
    QrCode as QrCodeIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useOrganization } from '../context/OrganizationContext';
import AddSubAdminDialog from './AddSubAdminDialog';
import { isCustomRole, isCustomUserRole } from '../utils/customRoleUtils';

const drawerWidth = 280;

const Sidebar = () => {
    const theme = useTheme();
    const navigate = useNavigate();
    const location = useLocation();
    const { darkMode } = useThemeContext();
    const { t } = useLanguage();
    const { settings: orgSettings } = useOrganization();
    const orgName = orgSettings.organizationName || 'Genesis';
    const orgTagline =
        orgSettings.organizationTagline && orgSettings.organizationTagline !== 'Smart Tuition System'
            ? orgSettings.organizationTagline
            : t('brand.subtitle');
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const [mobileOpen, setMobileOpen] = useState(false);
    const [open, setOpen] = useState(true);
    // Settings state removed
    const [adminOpen, setAdminOpen] = useState(false);
    const [usersOpen, setUsersOpen] = useState(false);
    const [user, setUser] = useState(null);
    const [resolvedStudentType, setResolvedStudentType] = useState(null);
    const [addSubAdminOpen, setAddSubAdminOpen] = useState(false);

    // Dynamic menu items based on user role
    const getMenuItems = () => {
        // Return empty array if user is not loaded yet
        if (!user) {
            return [];
        }
        
        // Custom Admin / Custom User dynamic portal menu
        if (isCustomRole(user?.role)) {
            const perms = new Set(user?.customType?.permissions || ['dashboard']);
            const items = [];
            if (perms.has('dashboard')) {
                items.push({ title: 'Dashboard', icon: <DashboardIcon />, path: '/portal/dashboard' });
            }
            if (perms.has('teacher_admin')) {
                items.push({ title: "Teacher's Admin", icon: <TeacherAdminIcon />, path: '/portal/teacher-admin' });
            }
            if (perms.has('students')) {
                items.push({ title: 'Students', icon: <PeopleIcon />, path: '/portal/students' });
            }
            if (perms.has('teachers')) {
                items.push({ title: 'Teachers', icon: <SchoolIcon />, path: '/portal/teachers' });
            }
            if (perms.has('class')) {
                items.push({ title: 'Class', icon: <ClassIcon />, path: '/portal/class' });
            }
            if (perms.has('payments')) {
                items.push({ title: 'Payments', icon: <PaymentIcon />, path: '/portal/payments' });
            }
            if (perms.has('reports')) {
                items.push({ title: 'Reports', icon: <AssessmentIcon />, path: '/portal/reports' });
            }
            if (perms.has('notifications')) {
                items.push({ title: 'Notifications', icon: <NotificationsIcon />, path: '/portal/notifications' });
            }
            if (perms.has('help')) {
                items.push({ title: 'Help', icon: <HelpIcon />, path: '/portal/help' });
            }
            return items;
        }

        // Teacher-specific menu items (aligned with Teacher's Admin, Sub Admin, Super Admin)
        if (user?.role === 'teacher') {
            return [
                {
                    title: 'Dashboard',
                    icon: <DashboardIcon />,
                    path: '/teacher/dashboard',
                },
                {
                    title: 'My Classes',
                    icon: <ClassIcon />,
                    path: '/teacher/classes',
                },
                {
                    title: 'Students',
                    icon: <PeopleIcon />,
                    path: '/teacher/students',
                },
                {
                    title: "Teacher's Admin",
                    icon: <TeacherAdminIcon />,
                    path: '/teacher/teacher-admin',
                },
                {
                    title: 'Attendance',
                    icon: <CalendarIcon />,
                    path: '/teacher/attendance',
                },
                {
                    title: 'Reports',
                    icon: <AssessmentIcon />,
                    path: '/teacher/reports',
                },
                {
                    title: 'Notifications',
                    icon: <NotificationsIcon />,
                    path: '/teacher/notifications',
                },
                {
                    title: 'Help',
                    icon: <HelpIcon />,
                    path: '/teacher/help',
                },
            ];
        }

        // Student-specific menu items (Materials & MCQ Speed Tests are accessed inside each Class LMS)
        if (user?.role === 'student') {
            const isOnlineStudent = (resolvedStudentType || user?.student_type) === 'online';
            return [
                {
                    title: 'Dashboard',
                    icon: <DashboardIcon />,
                    path: '/student/dashboard',
                },
                {
                    title: 'Classes',
                    icon: <SchoolIcon />,
                    path: '/student/classes',
                },
                {
                    title: 'Attendance',
                    icon: <CalendarIcon />,
                    path: '/student/attendance',
                },
                {
                    title: 'Results',
                    icon: <AssessmentIcon />,
                    path: '/student/results',
                },
                {
                    title: 'Leaderboard',
                    icon: <LeaderboardIcon />,
                    path: '/student/leaderboard',
                },
                ...(isOnlineStudent
                    ? [
                          {
                              title: 'Material Tracking',
                              icon: <LocalShippingIcon />,
                              path: '/student/material-tracking',
                          },
                      ]
                    : []),
                {
                    title: 'Payments',
                    icon: <PaymentIcon />,
                    path: '/student/payments',
                },
                {
                    title: 'Physical Class QR',
                    icon: <QrCodeIcon />,
                    path: '/student/physical-class-qr',
                },
                {
                    title: 'Notifications',
                    icon: <NotificationsIcon />,
                    path: '/student/notifications',
                },
                {
                    title: 'Help',
                    icon: <HelpIcon />,
                    path: '/student/help',
                },

            ];
        }
        
        const baseMenuItems = [
            {
                title: 'Dashboard',
                icon: <DashboardIcon />,
                path: user?.role === 'subAdmin' ? '/subadmin/dashboard' : 
                      user?.role === 'teachersAdmin' ? '/teachers-admin/dashboard' : '/super-admin/dashboard',
            },
            {
                title: 'Admin',
                icon: <AdminIcon />,
                subItems: [
                    {
                        title: 'Sub Admin',
                        icon: <SubAdminIcon />,
                        path: '/super-admin/sub-admin',
                    },
                    {
                        title: "Teacher's Admin",
                        icon: <TeacherAdminIcon />,
                        path: user?.role === 'subAdmin' ? '/subadmin/teacher-admin' : 
                              user?.role === 'teachersAdmin' ? '/teachers-admin/teacher-admin' : '/super-admin/teacher-admin',
                    },
                    ...(user?.role === 'superAdmin'
                        ? (orgSettings.customAdminTypes || []).map((ct) => ({
                              title: ct.label,
                              icon: <AdminIcon fontSize="small" />,
                              path: `/super-admin/custom-admin/${ct.key}`,
                          }))
                        : []),
                ],
            },
            {
                title: 'Users',
                icon: <UsersIcon />,
                subItems: [
                    {
                        title: 'Students',
                        icon: <PeopleIcon />,
                        path: user?.role === 'subAdmin' ? '/subadmin/students' : 
                              user?.role === 'teachersAdmin' ? '/teachers-admin/students' : '/super-admin/students',
                    },
                    {
                        title: 'Teachers',
                        icon: <SchoolIcon />,
                        path: user?.role === 'subAdmin' ? '/subadmin/teachers' : 
                              user?.role === 'teachersAdmin' ? '/teachers-admin/teachers' : '/super-admin/teachers',
                    },
                    ...(user?.role === 'superAdmin'
                        ? (orgSettings.customUserTypes || []).map((ct) => ({
                              title: ct.label,
                              icon: <UsersIcon fontSize="small" />,
                              path: `/super-admin/custom-user/${ct.key}`,
                          }))
                        : []),
                ],
            },
            {
                title: 'Class',
                icon: <ClassIcon />,
                path: user?.role === 'subAdmin' ? '/subadmin/class' : 
                      user?.role === 'teachersAdmin' ? '/teachers-admin/classes' : '/super-admin/class',
            },
            // Payments tab for Super Admin and Sub Admin
            ...((user?.role === 'superAdmin' || user?.role === 'subAdmin') ? [
                {
                    title: 'Payments',
                    icon: <PaymentIcon />,
                    path: user?.role === 'subAdmin' ? '/subadmin/payments' : '/super-admin/payments',
                },
            ] : []),
            // Teacher Admin specific menu items (Materials & Question Papers are managed inside each Class LMS)
            ...(user?.role === 'teachersAdmin' ? [
                {
                    title: 'Attendance',
                    icon: <PeopleIcon />,
                    path: '/teachers-admin/attendance',
                },
            ] : []),
            {
                title: 'Finance',
                icon: <FinanceIcon />,
                path: user?.role === 'subAdmin' ? '/subadmin/finance' : 
                      user?.role === 'teachersAdmin' ? '/teachers-admin/finance' : '/super-admin/finance',
            },
            {
                title: 'Camera',
                icon: <CameraIcon />,
                path: '/super-admin/camera',
            },
            {
                title: 'Reports',
                icon: <AssessmentIcon />,
                path: user?.role === 'subAdmin' ? '/subadmin/reports' : 
                      user?.role === 'teachersAdmin' ? '/teachers-admin/reports' : '/super-admin/reports',
            },
            {
                title: 'Calendar',
                icon: <CalendarIcon />,
                path: user?.role === 'subAdmin' ? '/subadmin/calendar' : 
                      user?.role === 'teachersAdmin' ? '/teachers-admin/calendar' : '/super-admin/calendar',
            },
            {
                title: 'Notifications',
                icon: <NotificationsIcon />,
                path: user?.role === 'subAdmin' ? '/subadmin/notifications' : 
                      user?.role === 'teachersAdmin' ? '/teachers-admin/notifications' : 
                      user?.role === 'student' ? '/student/notifications' : '/super-admin/notifications',
            },
            {
                title: 'Help',
                icon: <HelpIcon />,
                path: user?.role === 'subAdmin' ? '/subadmin/help' : 
                      user?.role === 'teachersAdmin' ? '/teachers-admin/help' : 
                      user?.role === 'student' ? '/student/help' : '/super-admin/help',
            },
        ];

        // Filter menu items based on user role
        return baseMenuItems.filter(item => {
            // For teacher's admin, hide the Admin tab
            if (user?.role === 'teachersAdmin' && item.title === 'Admin') {
                return false;
            }
            // For sub admins, hide super admin specific pages, Finance, and Calendar
            if (user?.role === 'subAdmin') {
                // Hide Camera (super admin specific), Finance, and Calendar
                const hiddenPages = ['Camera', 'Finance', 'Calendar'];
                if (hiddenPages.includes(item.title)) {
                    return false;
                }
            }
            // For teacher's admin, hide super admin specific pages, Finance, and Calendar
            if (user?.role === 'teachersAdmin') {
                // Hide Camera (super admin specific), Finance, and Calendar
                const hiddenPages = ['Camera', 'Finance', 'Calendar'];
                if (hiddenPages.includes(item.title)) {
                    return false;
                }
            }
            // For super admin, hide Camera, Finance, and Calendar
            if (user?.role === 'superAdmin') {
                // Hide Camera, Finance, and Calendar tabs
                const hiddenPages = ['Camera', 'Finance', 'Calendar'];
                if (hiddenPages.includes(item.title)) {
                    return false;
                }
            }
            return true;
        }).map(item => {
            // For Admin section, filter out "Sub Admin" tab for sub admins and teacher's admin but keep "Teacher's Admin"
            if (item.title === 'Admin' && (user?.role === 'subAdmin' || user?.role === 'teachersAdmin')) {
                return {
                    ...item,
                    subItems: item.subItems.filter(sub => sub.title !== 'Sub Admin')
                };
            }
            // For Users section, filter out "Teachers" tab for teacher's admin
            if (item.title === 'Users' && user?.role === 'teachersAdmin') {
                return {
                    ...item,
                    subItems: item.subItems.filter(sub => sub.title !== 'Teachers')
                };
            }
            return item;
        });
    };

    useEffect(() => {
        // Get user data from sessionStorage (multi-tab safe) with localStorage fallback
        const userData = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
        setUser(userData);
        if (userData?.role === 'student') {
            if (userData.student_type) {
                setResolvedStudentType(userData.student_type);
            }
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            if (token) {
                fetch('http://localhost:5000/api/materials/purchases/my', {
                    headers: { Authorization: `Bearer ${token}` },
                })
                    .then((r) => (r.ok ? r.json() : null))
                    .then((data) => {
                        if (data?.student_type) {
                            setResolvedStudentType(data.student_type);
                            if (userData.student_type !== data.student_type) {
                                const updated = { ...userData, student_type: data.student_type };
                                try {
                                    sessionStorage.setItem('user', JSON.stringify(updated));
                                } catch {}
                            }
                        }
                    })
                    .catch(() => {});
            }
        }

        // Set initial state of admin/users sections based on current path
        if (
            location.pathname.includes('/sub-admin') ||
            location.pathname.includes('/teacher-admin') ||
            location.pathname.includes('/custom-admin/')
        ) {
            setAdminOpen(true);
        }
        if (
            location.pathname.includes('/students') ||
            location.pathname.includes('/teachers') ||
            location.pathname.includes('/custom-user/')
        ) {
            setUsersOpen(true);
        }
    }, [location.pathname]);

    // Get filtered menu items
    const filteredMenuItems = getMenuItems();

    // Dynamic settings items based on user role
    const getSettingsItems = () => {
        // Return empty array if user is not loaded yet
        if (!user) {
            return [];
        }
        
        const basePath = user.role === 'subAdmin' ? '/subadmin' : 
                         user.role === 'teachersAdmin' ? '/teachers-admin' : 
                         user.role === 'teacher' ? '/teacher' :
                         user.role === 'student' ? '/student' : '/super-admin';
        
        const baseItems = [
            // Settings item removed from sidebar
        ];
        
        // Profile item removed from sidebar for all users (moved to navbar)
        
        // Additional filter to ensure Profile is removed for teacher admin
        if (user.role === 'teachersAdmin') {
            return baseItems.filter(item => item.title !== 'Profile');
        }
        
        return baseItems;
    };

    // Settings items removed

    const handleDrawerToggle = () => {
        setMobileOpen(!mobileOpen);
    };

    // Settings toggle function removed

    const handleAdminToggle = () => {
        setAdminOpen(!adminOpen);
    };

    const handleUsersToggle = () => {
        setUsersOpen(!usersOpen);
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
        if (user?.role === 'student' || isCustomUserRole(user?.role)) {
            navigate('/login');
        } else {
            navigate('/admin/login');
        }
    };

    const handleNavigation = (path) => {
        navigate(path);
        // Keep admin section open when navigating to sub-admin
        if (path.includes('/sub-admin') || path.includes('/teacher-admin')) {
            setAdminOpen(true);
        }
        if (isMobile) {
            setMobileOpen(false);
        }
    };

    const isActive = (path) => {
        if (!path) return false;

        // Exact route match or nested child route (e.g., /teacher/classes/:classId highlights /teacher/classes)
        return location.pathname === path || location.pathname.startsWith(`${path}/`);
    };

    const isSubItemActive = (subItemPath) => {
        if (!subItemPath) return false;
        return location.pathname === subItemPath;
    };

    const isParentActive = (subItems) => {
        if (!subItems) return false;

        // Check if any sub-item is active
        const hasActiveSubItem = subItems.some(subItem => isSubItemActive(subItem.path));

        // For Admin section, also check if we're in the sub-admin section
        if (subItems.some(item => item.path.includes('/sub-admin'))) {
            return hasActiveSubItem || location.pathname.includes('/sub-admin');
        }

        return hasActiveSubItem;
    };

    const accentColor = 'var(--org-sidebar-active-text, #4F46E5)';
    const activeBg = 'var(--org-sidebar-active-bg, #EEF2FF)';
    const hoverBg = 'var(--org-sidebar-hover, #F1F5F9)';
    const sidebarText = 'var(--org-sidebar-text, #1E293B)';
    const sidebarMuted = 'var(--org-sidebar-muted, #64748B)';

    const drawer = (
        <Box
            sx={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: 'var(--org-sidebar-bg, #FFFFFF)',
                color: sidebarText,
                transition: 'all 0.25s ease',
            }}
        >
            {isMobile && (
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        px: 2.5,
                        height: '64px',
                        backgroundColor: 'var(--org-sidebar-bg, #FFFFFF)',
                        borderBottom: '1px solid var(--org-sidebar-border, #E2E8F0)',
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Avatar
                            src={orgSettings.organizationLogo || undefined}
                            sx={{
                                width: 34,
                                height: 34,
                                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            }}
                        >
                            {!orgSettings.organizationLogo && <SchoolIcon sx={{ fontSize: 18, color: 'var(--org-primary-text, #FFFFFF)' }} />}
                        </Avatar>
                        <Box>
                            <Typography
                                variant="subtitle1"
                                sx={{
                                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                    fontWeight: 800,
                                    color: sidebarText,
                                    lineHeight: 1.1,
                                }}
                            >
                                {orgName}
                            </Typography>
                            <Typography
                                variant="caption"
                                sx={{
                                    color: sidebarMuted,
                                    fontSize: '0.7rem',
                                }}
                            >
                                {orgTagline}
                            </Typography>
                        </Box>
                    </Box>
                    <IconButton onClick={handleDrawerToggle} size="small" sx={{ color: sidebarText }}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </Box>
            )}

            <Box sx={{
                flex: 1,
                overflowY: 'auto',
                p: 1.5,
                '&::-webkit-scrollbar': {
                    width: '6px',
                },
                '&::-webkit-scrollbar-track': {
                    background: 'transparent',
                },
                '&::-webkit-scrollbar-thumb': {
                    background: darkMode ? '#334155' : '#CBD5E1',
                    borderRadius: '3px',
                    '&:hover': {
                        background: darkMode ? '#475569' : '#94A3B8',
                    },
                },
                scrollbarWidth: 'thin',
                scrollbarColor: `${darkMode ? '#334155' : '#CBD5E1'} transparent`,
            }}>
                <List>
                    {user && filteredMenuItems.map((item) => (
                            <React.Fragment key={item.title}>
                                {item.subItems ? (
                                    <>
                                        <ListItem disablePadding sx={{ mb: 1 }}>
                                            <ListItemButton
                                                onClick={item.title === 'Admin' ? handleAdminToggle : handleUsersToggle}
                                                sx={{
                                                    borderRadius: '10px',
                                                    backgroundColor: isParentActive(item.subItems)
                                                        ? activeBg
                                                        : 'transparent',
                                                    '&:hover': {
                                                        backgroundColor: hoverBg,
                                                    },
                                                }}
                                            >
                                                <ListItemIcon
                                                    sx={{
                                                        color: isParentActive(item.subItems)
                                                            ? accentColor
                                                            : sidebarMuted,
                                                        minWidth: '40px',
                                                    }}
                                                >
                                                    {item.icon}
                                                </ListItemIcon>
                                                <ListItemText
                                                    primary={t(`sidebar.${item.title}`, item.title)}
                                                    sx={{
                                                        color: isParentActive(item.subItems)
                                                            ? accentColor
                                                            : sidebarText,
                                                        '& .MuiTypography-root': {
                                                            fontWeight: isParentActive(item.subItems) ? 600 : 500,
                                                            fontSize: '0.925rem',
                                                        },
                                                    }}
                                                />
                                                {(item.title === 'Admin' ? adminOpen : usersOpen) ? (
                                                    <ExpandLessIcon sx={{ color: sidebarMuted }} />
                                                ) : (
                                                    <ExpandMoreIcon sx={{ color: sidebarMuted }} />
                                                )}
                                            </ListItemButton>
                                        </ListItem>
                                        <Collapse
                                            in={item.title === 'Admin' ? adminOpen : usersOpen}
                                            timeout="auto"
                                            unmountOnExit
                                        >
                                            <List component="div" disablePadding>
                                                {item.subItems.map((subItem) => (
                                                    <ListItem key={subItem.title} disablePadding sx={{ pl: 2, mb: 0.5 }}>
                                                        <ListItemButton
                                                            onClick={() => handleNavigation(subItem.path)}
                                                            sx={{
                                                                borderRadius: '10px',
                                                                backgroundColor: isSubItemActive(subItem.path)
                                                                    ? activeBg
                                                                    : 'transparent',
                                                                '&:hover': {
                                                                    backgroundColor: hoverBg,
                                                                },
                                                            }}
                                                        >
                                                            <ListItemIcon
                                                                sx={{
                                                                    color: isSubItemActive(subItem.path)
                                                                        ? accentColor
                                                                        : sidebarMuted,
                                                                    minWidth: '36px',
                                                                }}
                                                            >
                                                                {subItem.icon}
                                                            </ListItemIcon>
                                                            <ListItemText
                                                                primary={t(`sidebar.${subItem.title}`, subItem.title)}
                                                                sx={{
                                                                    color: isSubItemActive(subItem.path)
                                                                        ? accentColor
                                                                        : sidebarText,
                                                                    '& .MuiTypography-root': {
                                                                        fontWeight: isSubItemActive(subItem.path) ? 600 : 500,
                                                                        fontSize: '0.875rem',
                                                                    },
                                                                }}
                                                            />
                                                        </ListItemButton>
                                                    </ListItem>
                                                ))}
                                            </List>
                                        </Collapse>
                                    </>
                                ) : (
                                    <ListItem key={item.title} disablePadding sx={{ mb: 0.5 }}>
                                        <ListItemButton
                                            onClick={() => handleNavigation(item.path)}
                                            sx={{
                                                borderRadius: '10px',
                                                backgroundColor: isActive(item.path)
                                                    ? activeBg
                                                    : 'transparent',
                                                '&:hover': {
                                                    backgroundColor: hoverBg,
                                                },
                                            }}
                                        >
                                            <ListItemIcon
                                                sx={{
                                                    color: isActive(item.path)
                                                        ? accentColor
                                                        : sidebarMuted,
                                                    minWidth: '40px',
                                                }}
                                            >
                                                {item.icon}
                                            </ListItemIcon>
                                            <ListItemText
                                                primary={t(`sidebar.${item.title}`, item.title)}
                                                sx={{
                                                    color: isActive(item.path)
                                                        ? accentColor
                                                        : sidebarText,
                                                    '& .MuiTypography-root': {
                                                        fontWeight: isActive(item.path) ? 600 : 500,
                                                        fontSize: '0.925rem',
                                                    },
                                                }}
                                            />
                                        </ListItemButton>
                                    </ListItem>
                                )}
                            </React.Fragment>
                        ))}
                    </List>

                {/* Settings section removed from sidebar */}
            </Box>

            {/* Logout & Footer Section */}
            <Box
                sx={{
                    p: 1.5,
                    borderTop: '1px solid var(--org-sidebar-border, #E2E8F0)',
                    flexShrink: 0,
                }}
            >
                {user && (
                    <ListItem disablePadding sx={{ mb: 1 }}>
                        <ListItemButton
                            onClick={handleLogout}
                            sx={{
                                borderRadius: '10px',
                                color: '#EF4444',
                                py: 1,
                                '&:hover': {
                                    backgroundColor: darkMode
                                        ? 'rgba(239, 68, 68, 0.14)'
                                        : 'rgba(239, 68, 68, 0.08)',
                                },
                            }}
                        >
                            <ListItemIcon
                                sx={{
                                    color: '#EF4444',
                                    minWidth: '38px',
                                }}
                            >
                                <LogoutIcon fontSize="small" />
                            </ListItemIcon>
                            <ListItemText
                                primary={t('sidebar.Logout', 'Logout')}
                                sx={{
                                    color: '#EF4444',
                                    '& .MuiTypography-root': {
                                        fontWeight: 600,
                                        fontSize: '0.9rem',
                                    },
                                }}
                            />
                        </ListItemButton>
                    </ListItem>
                )}

                <Typography
                    variant="caption"
                    sx={{
                        color: sidebarMuted,
                        textAlign: 'center',
                        display: 'block',
                    }}
                >
                    © {new Date().getFullYear()} {orgName} {orgTagline}
                </Typography>
            </Box>
        </Box>
    );

    return (
        <>
            {isMobile && (
                <IconButton
                    color="inherit"
                    aria-label="open drawer"
                    edge="start"
                    onClick={handleDrawerToggle}
                    sx={{
                        position: 'fixed',
                        top: 10,
                        left: 12,
                        zIndex: 10002,
                        width: 40,
                        height: 40,
                        borderRadius: '10px',
                        color: darkMode ? '#F8FAFC' : '#0F172A',
                        backgroundColor: darkMode ? 'rgba(30, 41, 59, 0.6)' : 'rgba(241, 245, 249, 0.85)',
                        '&:hover': {
                            backgroundColor: darkMode ? 'rgba(51, 65, 85, 0.85)' : '#E2E8F0',
                        },
                        display: { md: 'none' },
                    }}
                >
                    <MenuIcon />
                </IconButton>
            )}
            <Box
                component="nav"
                sx={{
                    width: { md: drawerWidth },
                    flexShrink: { md: 0 },
                }}
            >
                <Drawer
                    variant={isMobile ? 'temporary' : 'permanent'}
                    open={isMobile ? mobileOpen : open}
                    onClose={handleDrawerToggle}
                    ModalProps={{
                        keepMounted: true,
                    }}
                    sx={{
                        zIndex: isMobile ? 10020 : 'auto',
                        '& .MuiDrawer-paper': {
                            boxSizing: 'border-box',
                            width: isMobile ? 'min(280px, 85vw)' : drawerWidth,
                            borderRadius: 0,
                            top: isMobile ? 0 : '70px',
                            height: isMobile ? '100%' : 'calc(100vh - 70px)',
                            borderRight: '1px solid var(--org-sidebar-border, #E2E8F0)',
                            backgroundColor: 'var(--org-sidebar-bg, #FFFFFF)',
                            transition: 'all 0.25s ease',
                        },
                    }}
                >
                    {drawer}
                </Drawer>
            </Box>
            <AddSubAdminDialog
                open={addSubAdminOpen}
                onClose={() => setAddSubAdminOpen(false)}
                onSuccess={() => {
                    setAddSubAdminOpen(false);
                    // Optionally refresh the sub-admins list if needed
                }}
            />
        </>
    );
};

export default Sidebar; 