import React, { useEffect, useMemo } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import AdminLogin from './pages/AdminLogin';
import StudentRegister from './pages/StudentRegister';
import LandingPage from './pages/LandingPage';
import SuperAdminDashboard from './pages/superAdmin/SuperAdminDashboard';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider as ContextThemeProvider, useTheme as useThemeContext } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import { OrganizationProvider, useOrganization } from './context/OrganizationContext';
import {
    applyThemeConfigToDOM,
    getActivePalette,
    getContrastText,
    getMutedText,
    shiftHexColor,
} from './utils/themeUtils';
import SubAdmin from './pages/superAdmin/admin/SubAdmin';
import TeacherAdmin from './pages/superAdmin/admin/TeacherAdmin';
import Students from './pages/superAdmin/Users/Students';
import Teachers from './pages/superAdmin/Users/Teachers';
import TeacherAdminStudents from './pages/teachersAdmin/Students';
import TeacherPage from './pages/teacher/TeacherPage';
import SubAdminTeachers from './pages/subAdmin/Teachers';
import Finance from './pages/superAdmin/Finance';
import AdminPayments from './pages/superAdmin/Payments';
import Camera from './pages/superAdmin/Camera';
import Profile from './pages/superAdmin/Profile/Profile';
import SubAdminProfile from './pages/subAdmin/Profile';
import Settings from './pages/superAdmin/Settings/Settings';
import Notifications from './pages/superAdmin/Notifications/Notifications';
import StudentNotifications from './pages/student/Notifications';
import Help from './pages/superAdmin/Help/Help';
import StudentHelp from './pages/student/Help';
import StudentPayments from './pages/student/Payments';
import PhysicalClassQR from './pages/student/PhysicalClassQR';
import Class from './pages/superAdmin/Class';
import Reports from './pages/superAdmin/Reports';
import Calendar from './pages/superAdmin/Calendar/Calendar';
import SubAdminDashboard from './pages/subAdmin/Dashboard';
import SubAdminActivities from './pages/subAdmin/Activities';
import SubAdminStudents from './pages/superAdmin/Users/Students';
import StudentDashboard from './pages/student/Dashboard';
import StudentProfile from './pages/student/Profile';
import StudentClasses from './pages/student/Classes';
import StudentClassLMS from './pages/student/ClassLMS';
import StudentMaterials from './pages/student/Materials';
import StudentAttendance from './pages/student/Attendance';

import TeachersAdminDashboard from './pages/teachersAdmin/Dashboard';
import TeacherAdminActivities from './pages/teachersAdmin/Activities';
import TeacherDashboard from './pages/teacher/TeacherDashboard';
import TeacherLayout from './layouts/TeacherLayout';
import TeacherAdminClasses from './pages/teachersAdmin/Classes';
import TeacherAdminClassLMS from './pages/teachersAdmin/ClassLMS';
import TeacherAdminAttendance from './pages/teachersAdmin/Attendance';
import TeacherAdminMaterials from './pages/teachersAdmin/Materials';
import TeacherAdminReports from './pages/teachersAdmin/Reports';

import QuestionPaperUpload from './pages/teachersAdmin/QuestionPaperUpload';
import QuestionPaperQuiz from './pages/student/QuestionPaperQuiz';
import MCQSpeedTest from './pages/student/MCQSpeedTest';
import Results from './pages/student/Results';
import StudentLeaderboard from './pages/student/Leaderboard';
import StudentMaterialTracking from './pages/student/MaterialTracking';
import DemoPayment from './pages/DemoPayment';
import { NotificationProvider } from './context/NotificationContext';

import AdminLayout from './layouts/AdminLayout';
import SubAdminLayout from './layouts/SubAdminLayout';
import TeacherAdminLayout from './layouts/TeacherAdminLayout';
import StudentLayout from './layouts/StudentLayout';
import CustomTypeUsers from './pages/superAdmin/CustomTypeUsers';
import CustomPortalDashboard from './pages/custom/CustomPortalDashboard';
import { isCustomRole, getCustomPortalLandingPath } from './utils/customRoleUtils';
import { isTokenValid, isTokenExpired, clearAuthSession } from './utils/auth';

// Dynamic MUI theme synced with OrganizationContext & Light/Dark mode
const DynamicMuiThemeProvider = ({ children }) => {
    const { darkMode } = useThemeContext();
    const { activeThemeConfig } = useOrganization();

    useEffect(() => {
        applyThemeConfigToDOM(activeThemeConfig, darkMode);
    }, [activeThemeConfig, darkMode]);

    const dynamicTheme = useMemo(() => {
        const palette = getActivePalette(activeThemeConfig, darkMode);
        return createTheme({
            palette: {
                primary: {
                    main: palette.primaryColor,
                    light: shiftHexColor(palette.primaryColor, 26),
                    dark: shiftHexColor(palette.primaryColor, -24),
                    contrastText: getContrastText(palette.primaryColor),
                },
                secondary: {
                    main: palette.secondaryColor,
                    light: shiftHexColor(palette.secondaryColor, 26),
                    dark: shiftHexColor(palette.secondaryColor, -24),
                    contrastText: getContrastText(palette.secondaryColor),
                },
                background: {
                    default: palette.pageBg,
                    paper: palette.cardBg,
                },
                text: {
                    primary: getContrastText(palette.cardBg),
                    secondary: getMutedText(palette.cardBg),
                },
            },
            typography: {
                fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif",
            },
            components: {
                MuiButton: {
                    styleOverrides: {
                        root: {
                            textTransform: 'none',
                            borderRadius: 10,
                            fontWeight: 600,
                        },
                    },
                },
                MuiPaper: {
                    styleOverrides: {
                        root: {
                            borderRadius: 12,
                        },
                    },
                },
            },
        });
    }, [activeThemeConfig, darkMode]);

    return (
        <ThemeProvider theme={dynamicTheme}>
            <CssBaseline />
            {children}
        </ThemeProvider>
    );
};

const validateStoredSession = (expectedRole, loginPath = '/login') => {
    const token = localStorage.getItem('token');
    let user = {};
    try {
        user = JSON.parse(localStorage.getItem('user') || '{}');
    } catch {
        user = {};
    }

    if (!token || !isTokenValid(token)) {
        const expired = Boolean(token && isTokenExpired(token));
        clearAuthSession();
        if (token) {
            try {
                sessionStorage.setItem(
                    'sessionExpiredNotice',
                    expired
                        ? 'Your session has expired. Please log in again.'
                        : 'Invalid authentication token. Please log in again.'
                );
            } catch {
                // ignore
            }
        }
        return { ok: false, redirectTo: loginPath };
    }

    if (typeof expectedRole === 'function') {
        if (!expectedRole(user.role)) {
            return { ok: false, redirectTo: loginPath };
        }
    } else if (expectedRole && user.role !== expectedRole) {
        return { ok: false, redirectTo: loginPath };
    }

    return { ok: true, user };
};

// Protected Route Component for Super Admin
const ProtectedRoute = ({ children }) => {
    const check = validateStoredSession('superAdmin', '/admin/login');
    if (!check.ok) {
        return <Navigate to={check.redirectTo} replace />;
    }
    return children;
};

// Protected Route Component for Sub Admin
const SubAdminProtectedRoute = ({ children }) => {
    const check = validateStoredSession('subAdmin', '/admin/login');
    if (!check.ok) {
        return <Navigate to={check.redirectTo} replace />;
    }
    return children;
};

// Protected Route Component for Student
const StudentProtectedRoute = ({ children }) => {
    const check = validateStoredSession('student', '/login');
    if (!check.ok) {
        return <Navigate to={check.redirectTo} replace />;
    }
    return children;
};

// Protected Route Component for Teacher's Admin
const TeacherAdminProtectedRoute = ({ children }) => {
    const check = validateStoredSession('teachersAdmin', '/admin/login');
    if (!check.ok) {
        return <Navigate to={check.redirectTo} replace />;
    }
    return children;
};

// Protected Route Component for Teacher
const TeacherProtectedRoute = ({ children }) => {
    const check = validateStoredSession('teacher', '/login');
    if (!check.ok) {
        return <Navigate to={check.redirectTo} replace />;
    }
    return children;
};

// Protected Route Component for Custom Admin & User Types
const CustomPortalProtectedRoute = ({ children }) => {
    const check = validateStoredSession((role) => isCustomRole(role), '/login');
    if (!check.ok) {
        return <Navigate to={check.redirectTo} replace />;
    }
    return children;
};

const PermissionGuard = ({ permission, children }) => {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const perms = user?.customType?.permissions || [];
    if (permission && !perms.includes(permission)) {
        const fallback = getCustomPortalLandingPath(user);
        return <Navigate to={fallback} replace />;
    }
    return children;
};

const App = () => {
    return (
        <ContextThemeProvider>
            <OrganizationProvider>
                <DynamicMuiThemeProvider>
                    <LanguageProvider>
                        <NotificationProvider>
                        <Router basename={process.env.PUBLIC_URL || '/'}>
                        <Routes>
                            <Route path="/" element={<LandingPage />} />
                            <Route path="/login" element={<Login />} />
                            <Route path="/register" element={<StudentRegister />} />
                            <Route path="/admin/login" element={<AdminLogin />} />

                            <Route path="/demo-payment" element={<DemoPayment />} />
                            
                            {/* Super Admin Routes with Layout */}
                            <Route
                                path="/super-admin"
                                element={
                                    <ProtectedRoute>
                                        <AdminLayout />
                                    </ProtectedRoute>
                                }
                            >
                                <Route path="dashboard" element={<SuperAdminDashboard />} />
                                <Route path="sub-admin" element={<SubAdmin />} />
                                <Route path="teacher-admin" element={<TeacherAdmin />} />
                                <Route path="custom-admin/:typeKey" element={<CustomTypeUsers category="admin" />} />
                                <Route path="students" element={<Students />} />
                                <Route path="teachers" element={<Teachers />} />
                                <Route path="custom-user/:typeKey" element={<CustomTypeUsers category="user" />} />
                                <Route path="finance" element={<Finance />} />
                                <Route path="payments" element={<AdminPayments />} />
                                <Route path="camera" element={<Camera />} />
                                <Route path="class" element={<Class />} />
                                <Route path="reports" element={<Reports />} />
                                <Route path="profile" element={<Profile />} />
                                <Route path="settings" element={<Settings />} />
                                <Route path="notifications" element={<Notifications />} />
                                <Route path="help" element={<Help />} />
                                <Route path="calendar" element={<Calendar />} />
                            </Route>

                            {/* Sub Admin Routes with Layout */}
                            <Route
                                path="/subadmin"
                                element={
                                    <SubAdminProtectedRoute>
                                        <SubAdminLayout />
                                    </SubAdminProtectedRoute>
                                }
                            >
                                <Route path="dashboard" element={<SubAdminDashboard />} />
                                <Route path="students" element={<SubAdminStudents />} />
                                <Route path="teachers" element={<Teachers />} />
                                <Route path="teacher-admin" element={<TeacherAdmin />} />
                                <Route path="class" element={<Class />} />
                                <Route path="finance" element={<Navigate to="/subadmin/dashboard" replace />} />
                                <Route path="payments" element={<AdminPayments />} />
                                <Route path="reports" element={<Reports />} />
                                <Route path="calendar" element={<Calendar />} />
                                <Route path="profile" element={<SubAdminProfile />} />
                                <Route path="settings" element={<Settings />} />
                                <Route path="notifications" element={<Notifications />} />
                                <Route path="payment-approvals" element={<Navigate to="/subadmin/payments" replace />} />
                                <Route path="activities" element={<SubAdminActivities />} />
                                <Route path="help" element={<Help />} />
                            </Route>

                            {/* Teacher's Admin Routes with Layout */}
                            <Route
                                path="/teachers-admin"
                                element={
                                    <TeacherAdminProtectedRoute>
                                        <TeacherAdminLayout />
                                    </TeacherAdminProtectedRoute>
                                }
                            >
                                <Route path="dashboard" element={<TeachersAdminDashboard />} />
                                <Route path="students" element={<TeacherAdminStudents />} />
                                <Route path="teacher-admin" element={<TeacherAdmin />} />
                                <Route path="class" element={<Class />} />
                                <Route path="classes" element={<TeacherAdminClasses />} />
                                <Route path="classes/:classId" element={<TeacherAdminClassLMS />} />
                                <Route path="attendance" element={<TeacherAdminAttendance />} />
                                <Route path="materials" element={<TeacherAdminMaterials />} />

                                <Route path="question-papers" element={<QuestionPaperUpload />} />
                                <Route path="activities" element={<TeacherAdminActivities />} />

                                <Route path="finance" element={<Finance />} />
                                <Route path="reports" element={<Reports />} />
                                <Route path="calendar" element={<Calendar />} />
                                <Route path="profile" element={<Profile />} />
                                <Route path="settings" element={<Settings />} />
                                <Route path="notifications" element={<Notifications />} />
                                <Route path="help" element={<Help />} />
                            </Route>

                            {/* Teacher Routes with Layout (fully aligned with Admin / Teacher's Admin pages) */}
                            <Route
                                path="/teacher"
                                element={
                                    <TeacherProtectedRoute>
                                        <TeacherLayout />
                                    </TeacherProtectedRoute>
                                }
                            >
                                <Route path="dashboard" element={<TeacherDashboard />} />
                                <Route path="classes" element={<TeacherAdminClasses />} />
                                <Route path="classes/:classId" element={<TeacherAdminClassLMS />} />
                                <Route path="students" element={<TeacherAdminStudents />} />
                                <Route path="teacher-admin" element={<TeacherAdmin />} />
                                <Route path="attendance" element={<TeacherAdminAttendance />} />
                                <Route path="materials" element={<Navigate to="/teacher/classes" replace />} />
                                <Route path="schedule" element={<Calendar />} />
                                <Route path="calendar" element={<Calendar />} />
                                <Route path="grades" element={<Navigate to="/teacher/reports" replace />} />
                                <Route path="reports" element={<Reports />} />
                                <Route path="profile" element={<Profile />} />
                                <Route path="settings" element={<Settings />} />
                                <Route path="notifications" element={<Notifications />} />
                                <Route path="help" element={<Help />} />
                            </Route>

                            {/* Student Routes with Layout */}
                            <Route
                                path="/student"
                                element={
                                    <StudentProtectedRoute>
                                        <StudentLayout />
                                    </StudentProtectedRoute>
                                }
                            >
                                <Route path="dashboard" element={<StudentDashboard />} />
                                <Route path="profile" element={<StudentProfile />} />
                                <Route path="classes" element={<StudentClasses />} />
                                <Route path="classes/:classId" element={<StudentClassLMS />} />
                                <Route path="materials" element={<StudentMaterials />} />
                                <Route path="attendance" element={<StudentAttendance />} />
                                <Route path="question-paper-quiz" element={<QuestionPaperQuiz />} />
                                <Route path="mcq-speed-test" element={<MCQSpeedTest />} />
                                <Route path="results" element={<Results />} />
                                <Route path="leaderboard" element={<StudentLeaderboard />} />
                                <Route path="material-tracking" element={<StudentMaterialTracking />} />
                                <Route path="payments" element={<StudentPayments />} />
                                <Route path="physical-class-qr" element={<PhysicalClassQR />} />

                                <Route path="settings" element={<Settings />} />
                                <Route path="notifications" element={<StudentNotifications />} />
                                <Route path="help" element={<StudentHelp />} />
                            </Route>

                            {/* Custom Admin & User Types Portal */}
                            <Route
                                path="/portal"
                                element={
                                    <CustomPortalProtectedRoute>
                                        <AdminLayout />
                                    </CustomPortalProtectedRoute>
                                }
                            >
                                <Route path="dashboard" element={<CustomPortalDashboard />} />
                                <Route
                                    path="students"
                                    element={
                                        <PermissionGuard permission="students">
                                            <Students />
                                        </PermissionGuard>
                                    }
                                />
                                <Route
                                    path="teachers"
                                    element={
                                        <PermissionGuard permission="teachers">
                                            <Teachers />
                                        </PermissionGuard>
                                    }
                                />
                                <Route
                                    path="teacher-admin"
                                    element={
                                        <PermissionGuard permission="teacher_admin">
                                            <TeacherAdmin />
                                        </PermissionGuard>
                                    }
                                />
                                <Route
                                    path="class"
                                    element={
                                        <PermissionGuard permission="class">
                                            <Class />
                                        </PermissionGuard>
                                    }
                                />
                                <Route
                                    path="payments"
                                    element={
                                        <PermissionGuard permission="payments">
                                            <AdminPayments />
                                        </PermissionGuard>
                                    }
                                />
                                <Route
                                    path="reports"
                                    element={
                                        <PermissionGuard permission="reports">
                                            <Reports />
                                        </PermissionGuard>
                                    }
                                />
                                <Route
                                    path="notifications"
                                    element={
                                        <PermissionGuard permission="notifications">
                                            <Notifications />
                                        </PermissionGuard>
                                    }
                                />
                                <Route
                                    path="help"
                                    element={
                                        <PermissionGuard permission="help">
                                            <Help />
                                        </PermissionGuard>
                                    }
                                />
                                <Route path="profile" element={<Profile />} />
                                <Route path="settings" element={<Settings />} />
                            </Route>

                            {/* Redirect old routes to new structure */}
                            <Route path="/super-admin/dashboard" element={<Navigate to="/super-admin/dashboard" replace />} />
                            <Route path="/superadmin/*" element={<Navigate to="/super-admin/dashboard" replace />} />
                            <Route path="/subadmin/dashboard" element={<Navigate to="/subadmin/dashboard" replace />} />
                        </Routes>
                    </Router>
                </NotificationProvider>
                    </LanguageProvider>
                </DynamicMuiThemeProvider>
            </OrganizationProvider>
        </ContextThemeProvider>
    );
};

export default App; 