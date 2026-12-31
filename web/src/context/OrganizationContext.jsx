import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { DEFAULT_THEME_CONFIG, mergeThemeConfig } from '../utils/themeUtils';
import { getRealtimeSocket } from '../utils/realtimeSocket';
import useRealtimeSync from '../hooks/useRealtimeSync';

const API_URL = 'http://localhost:5000/api/organization-settings';
const STORAGE_KEY = 'organizationSettings';

export const DEFAULT_ORGANIZATION_SETTINGS = {
    organizationName: 'Genesis',
    organizationTagline: 'Smart Tuition System',
    organizationLogo: null,
    supportEmail: 'support@genesistuition.edu',
    supportPhone: '+94 11 234 5678',
    organizationAddress: '123 Education St, Colombo, Sri Lanka',
    currency: 'LKR',
    defaultInstituteShare: 20,
    subjects: [
        'Mathematics',
        'Physics',
        'Chemistry',
        'Biology',
        'ICT',
        'Business Studies',
        'Accounting',
        'Economics',
    ],
    classTypes: [
        'Theory',
        'Revision',
        'Paper Class',
        'Paper Discussion',
        'Group Class',
    ],
    alYears: [2026, 2027, 2028],
    shyAttempts: ['First Shy', 'Second Shy', 'Third Shy'],
    classrooms: [
        { id: 1, name: 'Room 101', building: 'Main Building', floor: '1st Floor', capacity: 30 },
        { id: 2, name: 'Room 102', building: 'Main Building', floor: '1st Floor', capacity: 25 },
        { id: 3, name: 'Room 201', building: 'Main Building', floor: '2nd Floor', capacity: 35 },
        { id: 4, name: 'Room 202', building: 'Main Building', floor: '2nd Floor', capacity: 40 },
        { id: 5, name: 'Lab A', building: 'Science Wing', floor: '1st Floor', capacity: 20 },
        { id: 6, name: 'Lab B', building: 'Science Wing', floor: '1st Floor', capacity: 20 },
        { id: 7, name: 'Computer Lab', building: 'IT Wing', floor: '2nd Floor', capacity: 25 },
        { id: 8, name: 'Auditorium', building: 'Main Building', floor: 'Ground Floor', capacity: 100 },
    ],
    themeConfig: DEFAULT_THEME_CONFIG,
    customAdminTypes: [],
    customUserTypes: [],
};

const mergeWithDefaults = (raw) => {
    if (!raw || typeof raw !== 'object') return { ...DEFAULT_ORGANIZATION_SETTINGS };
    return {
        ...DEFAULT_ORGANIZATION_SETTINGS,
        ...raw,
        subjects: Array.isArray(raw.subjects) && raw.subjects.length > 0 ? raw.subjects : DEFAULT_ORGANIZATION_SETTINGS.subjects,
        classTypes: Array.isArray(raw.classTypes) && raw.classTypes.length > 0 ? raw.classTypes : DEFAULT_ORGANIZATION_SETTINGS.classTypes,
        alYears: Array.isArray(raw.alYears) && raw.alYears.length > 0 ? raw.alYears : DEFAULT_ORGANIZATION_SETTINGS.alYears,
        shyAttempts: Array.isArray(raw.shyAttempts) && raw.shyAttempts.length > 0 ? raw.shyAttempts : DEFAULT_ORGANIZATION_SETTINGS.shyAttempts,
        classrooms: Array.isArray(raw.classrooms) && raw.classrooms.length > 0 ? raw.classrooms : DEFAULT_ORGANIZATION_SETTINGS.classrooms,
        themeConfig: mergeThemeConfig(raw.themeConfig || raw.theme_config),
        customAdminTypes: Array.isArray(raw.customAdminTypes)
            ? raw.customAdminTypes
            : Array.isArray(raw.custom_admin_types)
                ? raw.custom_admin_types
                : [],
        customUserTypes: Array.isArray(raw.customUserTypes)
            ? raw.customUserTypes
            : Array.isArray(raw.custom_user_types)
                ? raw.custom_user_types
                : [],
    };
};

const readCachedSettings = () => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            return mergeWithDefaults(JSON.parse(stored));
        }
    } catch {
        // Ignore storage read errors
    }
    return { ...DEFAULT_ORGANIZATION_SETTINGS };
};

const OrganizationContext = createContext({
    settings: DEFAULT_ORGANIZATION_SETTINGS,
    activeThemeConfig: DEFAULT_THEME_CONFIG,
    loading: false,
    saving: false,
    setPreviewThemeConfig: () => {},
    refreshOrganizationSettings: async () => {},
    updateOrganizationSettings: async () => ({ success: false }),
    uploadOrganizationLogo: async () => ({ success: false }),
    resetOrganizationSettings: async () => ({ success: false }),
});

export const OrganizationProvider = ({ children }) => {
    const [settings, setSettings] = useState(readCachedSettings);
    const [previewThemeConfig, setPreviewThemeConfig] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const activeThemeConfig = useMemo(
        () => mergeThemeConfig(previewThemeConfig || settings.themeConfig),
        [previewThemeConfig, settings.themeConfig]
    );

    const persistCache = useCallback((nextSettings) => {
        const merged = mergeWithDefaults(nextSettings);
        setSettings(merged);
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        } catch {
            // Ignore storage quota errors
        }
        return merged;
    }, []);

    // Keep browser tab title synced with the organization name & tagline
    useEffect(() => {
        if (typeof document !== 'undefined') {
            const name = settings.organizationName || DEFAULT_ORGANIZATION_SETTINGS.organizationName;
            const tagline = settings.organizationTagline || DEFAULT_ORGANIZATION_SETTINGS.organizationTagline;
            document.title = tagline ? `${name} — ${tagline}` : name;
        }
    }, [settings.organizationName, settings.organizationTagline]);

    // Keep browser tab favicon synced with uploaded organization logo or active brand theme colors
    useEffect(() => {
        if (typeof document === 'undefined') return;

        const primaryColor = activeThemeConfig?.light?.primaryColor || activeThemeConfig?.primary || '#0284C7';
        const secondaryColor = activeThemeConfig?.light?.secondaryColor || activeThemeConfig?.secondary || '#4F46E5';

        let iconHref = '';
        let iconType = 'image/svg+xml';

        if (settings.organizationLogo && String(settings.organizationLogo).trim()) {
            iconHref = String(settings.organizationLogo).trim();
            iconType = iconHref.startsWith('data:image/svg') || iconHref.endsWith('.svg')
                ? 'image/svg+xml'
                : 'image/png';
        } else {
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${primaryColor}"/><stop offset="100%" stop-color="${secondaryColor}"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#g)"/><path d="M32 15L10 26.5L32 38L50 28.6V41H54V26.5L32 15Z" fill="#FFFFFF"/><path d="M18 33.8V43.2C18 46.8 24.3 50 32 50C39.7 50 46 46.8 46 43.2V33.8L32 41.2L18 33.8Z" fill="#E0F2FE"/></svg>`;
            iconHref = `data:image/svg+xml,${encodeURIComponent(svg)}`;
            iconType = 'image/svg+xml';
        }

        // Remove any legacy icon links and set fresh favicon
        const existingIcons = document.querySelectorAll("link[rel*='icon']");
        existingIcons.forEach((node) => node.parentNode && node.parentNode.removeChild(node));

        const link = document.createElement('link');
        link.rel = 'icon';
        link.type = iconType;
        link.href = iconHref;
        document.head.appendChild(link);

        const themeMeta = document.querySelector("meta[name='theme-color']");
        if (themeMeta) {
            themeMeta.setAttribute('content', primaryColor);
        }
    }, [
        settings.organizationLogo,
        activeThemeConfig?.light?.primaryColor,
        activeThemeConfig?.light?.secondaryColor,
        activeThemeConfig?.primary,
        activeThemeConfig?.secondary,
    ]);

    const refreshOrganizationSettings = useCallback(async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            const response = await fetch(API_URL, { cache: 'no-store' });
            if (!response.ok) return;
            const data = await response.json();
            if (data?.settings) {
                persistCache(data.settings);
            }
        } catch (error) {
            console.warn('Could not load organization settings from API, using cached defaults:', error.message);
        } finally {
            if (!silent) setLoading(false);
        }
    }, [persistCache]);

    const silentRefreshOrganizationSettings = useCallback(() => {
        return refreshOrganizationSettings({ silent: true });
    }, [refreshOrganizationSettings]);

    useEffect(() => {
        refreshOrganizationSettings();
    }, [refreshOrganizationSettings]);

    // Real-time Socket.IO listener: instantly apply theme/logo/branding updates on all connected users without page reload
    useEffect(() => {
        const socket = getRealtimeSocket();
        const handleSettingsUpdated = (updatedSettings) => {
            if (updatedSettings && typeof updatedSettings === 'object') {
                persistCache(updatedSettings);
            } else {
                silentRefreshOrganizationSettings();
            }
        };

        socket.on('organization:settings-updated', handleSettingsUpdated);
        return () => {
            socket.off('organization:settings-updated', handleSettingsUpdated);
        };
    }, [persistCache, silentRefreshOrganizationSettings]);

    // Resilient sync fallback on data:updated, socket reconnect, and tab focus
    useRealtimeSync('organization_settings', silentRefreshOrganizationSettings, {
        debounceMs: 150,
        refetchOnReconnect: true,
        refetchOnFocus: true,
    });

    // Cross-tab instant sync within the same browser via localStorage events
    useEffect(() => {
        if (typeof window === 'undefined') return undefined;
        const handleStorageChange = (event) => {
            if (event.key === STORAGE_KEY && event.newValue) {
                try {
                    const parsed = JSON.parse(event.newValue);
                    setSettings(mergeWithDefaults(parsed));
                } catch {
                    // Ignore malformed storage payload
                }
            }
        };
        window.addEventListener('storage', handleStorageChange);
        return () => window.removeEventListener('storage', handleStorageChange);
    }, []);

    const updateOrganizationSettings = useCallback(
        async (payload) => {
            try {
                setSaving(true);
                const token = sessionStorage.getItem('token') || localStorage.getItem('token');
                const response = await fetch(API_URL, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify(payload),
                });
                const data = await response.json();
                if (!response.ok) {
                    throw new Error(data.message || 'Failed to save organization settings');
                }
                const updated = persistCache(data.settings || payload);
                setPreviewThemeConfig(null);
                return { success: true, settings: updated, message: data.message };
            } catch (error) {
                return { success: false, message: error.message || 'Failed to save organization settings' };
            } finally {
                setSaving(false);
            }
        },
        [persistCache]
    );

    const uploadOrganizationLogo = useCallback(
        async (file) => {
            try {
                setSaving(true);
                const token = sessionStorage.getItem('token') || localStorage.getItem('token');
                const formData = new FormData();
                formData.append('logo', file);

                const response = await fetch(`${API_URL}/logo`, {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    body: formData,
                });
                const data = await response.json();
                if (!response.ok) {
                    throw new Error(data.message || 'Failed to upload logo');
                }
                if (data.settings) {
                    persistCache(data.settings);
                } else if (data.logoUrl) {
                    persistCache({ ...settings, organizationLogo: data.logoUrl });
                }
                return { success: true, logoUrl: data.logoUrl, settings: data.settings };
            } catch (error) {
                return { success: false, message: error.message || 'Failed to upload logo' };
            } finally {
                setSaving(false);
            }
        },
        [persistCache, settings]
    );

    const resetOrganizationSettings = useCallback(async () => {
        try {
            setSaving(true);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const response = await fetch(`${API_URL}/reset`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.message || 'Failed to reset organization settings');
            }
            const updated = persistCache(data.settings || DEFAULT_ORGANIZATION_SETTINGS);
            setPreviewThemeConfig(null);
            return { success: true, settings: updated };
        } catch (error) {
            return { success: false, message: error.message || 'Failed to reset organization settings' };
        } finally {
            setSaving(false);
        }
    }, [persistCache]);

    return (
        <OrganizationContext.Provider
            value={{
                settings,
                activeThemeConfig,
                loading,
                saving,
                setPreviewThemeConfig,
                refreshOrganizationSettings,
                updateOrganizationSettings,
                uploadOrganizationLogo,
                resetOrganizationSettings,
            }}
        >
            {children}
        </OrganizationContext.Provider>
    );
};

export const useOrganization = () => useContext(OrganizationContext);

export default OrganizationContext;
