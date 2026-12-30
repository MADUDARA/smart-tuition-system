import React from 'react';
import { Outlet } from 'react-router-dom';
import { Box } from '@mui/material';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import SubAdminNotificationCenter from '../components/SubAdminNotificationCenter';

const SubAdminLayout = () => {
    const { darkMode } = useThemeContext();

    return (
        <>
            <Navbar />
            <Box sx={{
                display: 'flex',
                minHeight: '100vh',
                width: '100%',
                backgroundColor: 'var(--org-page-bg, #F8FAFC)',
            }}>
                <Box sx={{ width: { xs: 0, md: '280px' }, flexShrink: 0 }}>
                    <Sidebar />
                </Box>
                <Box
                    component="main"
                    sx={{
                        flexGrow: 1,
                        minWidth: 0,
                        pt: 3,
                        pb: 4,
                        mt: { xs: '60px', md: '70px' },
                        backgroundColor: 'var(--org-page-bg, #F8FAFC)',
                        height: { xs: 'calc(100vh - 60px)', md: 'calc(100vh - 70px)' },
                        overflowY: 'auto',
                        overflowX: 'hidden',
                        position: 'relative',
                        zIndex: 1,
                        '&::-webkit-scrollbar': {
                            width: '8px',
                        },
                        '&::-webkit-scrollbar-track': {
                            background: darkMode ? '#0F172A' : '#F1F5F9',
                        },
                        '&::-webkit-scrollbar-thumb': {
                            background: darkMode ? '#334155' : '#CBD5E1',
                            borderRadius: '4px',
                        },
                        '&::-webkit-scrollbar-thumb:hover': {
                            background: darkMode ? '#475569' : '#94A3B8',
                        },
                    }}
                >
                    <Outlet />
                    <SubAdminNotificationCenter />
                </Box>
            </Box>
        </>
    );
};

export default SubAdminLayout;
