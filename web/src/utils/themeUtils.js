export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export const DEFAULT_THEME_CONFIG = {
    light: {
        navbarBg: '#FFFFFF',
        sidebarBg: '#FFFFFF',
        pageBg: '#F8FAFC',
        cardBg: '#FFFFFF',
        primaryColor: '#4F46E5',
        secondaryColor: '#0D9488',
    },
    dark: {
        navbarBg: '#0F172A',
        sidebarBg: '#0F172A',
        pageBg: '#0B1120',
        cardBg: '#1E293B',
        primaryColor: '#6366F1',
        secondaryColor: '#14B8A6',
    },
};

export const THEME_AREA_FIELDS = [
    {
        key: 'navbarBg',
        label: 'Navbar',
        description: 'Top navigation bar background (text & icons auto-contrast)',
    },
    {
        key: 'sidebarBg',
        label: 'Sidebar',
        description: 'Left navigation drawer background & menu contrast',
    },
    {
        key: 'pageBg',
        label: 'Page Background',
        description: 'Main workspace canvas behind cards and content',
    },
    {
        key: 'cardBg',
        label: 'Cards & Panels',
        description: 'Dashboard widgets, settings cards, tables & surfaces',
    },
    {
        key: 'primaryColor',
        label: 'Primary / Accent',
        description: 'Primary buttons, active links, highlights & brand accents',
    },
    {
        key: 'secondaryColor',
        label: 'Secondary / Highlight',
        description: 'Secondary badges, tags, and complementary accents',
    },
];

export const THEME_PRESETS = [
    {
        id: 'default-indigo',
        name: 'Default Indigo',
        swatch: ['#4F46E5', '#0D9488', '#0F172A'],
        config: DEFAULT_THEME_CONFIG,
    },
    {
        id: 'ocean-academy',
        name: 'Ocean Academy',
        swatch: ['#0284C7', '#06B6D4', '#0C4A6E'],
        config: {
            light: {
                navbarBg: '#0C4A6E',
                sidebarBg: '#F0F9FF',
                pageBg: '#F8FAFC',
                cardBg: '#FFFFFF',
                primaryColor: '#0284C7',
                secondaryColor: '#06B6D4',
            },
            dark: {
                navbarBg: '#082F49',
                sidebarBg: '#0C2438',
                pageBg: '#071726',
                cardBg: '#0F2940',
                primaryColor: '#38BDF8',
                secondaryColor: '#22D3EE',
            },
        },
    },
    {
        id: 'emerald-campus',
        name: 'Emerald Campus',
        swatch: ['#059669', '#10B981', '#064E3B'],
        config: {
            light: {
                navbarBg: '#064E3B',
                sidebarBg: '#ECFDF5',
                pageBg: '#F6FBF9',
                cardBg: '#FFFFFF',
                primaryColor: '#059669',
                secondaryColor: '#0D9488',
            },
            dark: {
                navbarBg: '#062E24',
                sidebarBg: '#07261E',
                pageBg: '#041A14',
                cardBg: '#0C3127',
                primaryColor: '#10B981',
                secondaryColor: '#2DD4BF',
            },
        },
    },
    {
        id: 'royal-violet',
        name: 'Royal Violet',
        swatch: ['#7C3AED', '#EC4899', '#2E1065'],
        config: {
            light: {
                navbarBg: '#2E1065',
                sidebarBg: '#F5F3FF',
                pageBg: '#FAF8FF',
                cardBg: '#FFFFFF',
                primaryColor: '#7C3AED',
                secondaryColor: '#DB2777',
            },
            dark: {
                navbarBg: '#1E103D',
                sidebarBg: '#170C30',
                pageBg: '#0F0721',
                cardBg: '#241447',
                primaryColor: '#8B5CF6',
                secondaryColor: '#F472B6',
            },
        },
    },
    {
        id: 'crimson-scholar',
        name: 'Crimson Scholar',
        swatch: ['#DC2626', '#D97706', '#450A0A'],
        config: {
            light: {
                navbarBg: '#7F1D1D',
                sidebarBg: '#FEF2F2',
                pageBg: '#FAF9F8',
                cardBg: '#FFFFFF',
                primaryColor: '#DC2626',
                secondaryColor: '#D97706',
            },
            dark: {
                navbarBg: '#2A0F14',
                sidebarBg: '#1F0C10',
                pageBg: '#14080A',
                cardBg: '#2B1519',
                primaryColor: '#EF4444',
                secondaryColor: '#F59E0B',
            },
        },
    },
    {
        id: 'slate-pro',
        name: 'Executive Slate',
        swatch: ['#2563EB', '#475569', '#1E293B'],
        config: {
            light: {
                navbarBg: '#1E293B',
                sidebarBg: '#0F172A',
                pageBg: '#F1F5F9',
                cardBg: '#FFFFFF',
                primaryColor: '#2563EB',
                secondaryColor: '#0EA5E9',
            },
            dark: {
                navbarBg: '#111827',
                sidebarBg: '#0B1120',
                pageBg: '#030712',
                cardBg: '#1F2937',
                primaryColor: '#3B82F6',
                secondaryColor: '#38BDF8',
            },
        },
    },
];

export const normalizeHex = (value, fallback) => {
    const str = String(value || '').trim();
    return HEX_COLOR_REGEX.test(str) ? str.toUpperCase() : fallback.toUpperCase();
};

export const mergeThemeMode = (rawMode, fallbackMode) => {
    const src = rawMode && typeof rawMode === 'object' ? rawMode : {};
    return {
        navbarBg: normalizeHex(src.navbarBg, fallbackMode.navbarBg),
        sidebarBg: normalizeHex(src.sidebarBg, fallbackMode.sidebarBg),
        pageBg: normalizeHex(src.pageBg, fallbackMode.pageBg),
        cardBg: normalizeHex(src.cardBg, fallbackMode.cardBg),
        primaryColor: normalizeHex(src.primaryColor, fallbackMode.primaryColor),
        secondaryColor: normalizeHex(src.secondaryColor, fallbackMode.secondaryColor),
    };
};

export const mergeThemeConfig = (rawConfig) => {
    const src = rawConfig && typeof rawConfig === 'object' ? rawConfig : {};
    return {
        light: mergeThemeMode(src.light, DEFAULT_THEME_CONFIG.light),
        dark: mergeThemeMode(src.dark, DEFAULT_THEME_CONFIG.dark),
    };
};

export const hexToRgb = (hex) => {
    const clean = normalizeHex(hex, '#000000').replace('#', '');
    return {
        r: parseInt(clean.substring(0, 2), 16),
        g: parseInt(clean.substring(2, 4), 16),
        b: parseInt(clean.substring(4, 6), 16),
    };
};

export const hexToRgba = (hex, alpha = 1) => {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

export const getLuminance = (hex) => {
    const { r, g, b } = hexToRgb(hex);
    const toLinear = (channel) => {
        const c = channel / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
};

export const isLightColor = (hex) => getLuminance(hex) > 0.36;

export const getContrastText = (hex) => (isLightColor(hex) ? '#0F172A' : '#F8FAFC');

export const getMutedText = (hex) => (isLightColor(hex) ? '#64748B' : '#CBD5E1');

export const getSurfaceBorder = (hex) =>
    isLightColor(hex) ? 'rgba(15, 23, 42, 0.12)' : 'rgba(248, 250, 252, 0.15)';

export const getSurfaceHover = (hex) =>
    isLightColor(hex) ? 'rgba(15, 23, 42, 0.06)' : 'rgba(248, 250, 252, 0.1)';

export const shiftHexColor = (hex, amount = -20) => {
    const { r, g, b } = hexToRgb(hex);
    const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
    const toHex = (v) => clamp(v).toString(16).padStart(2, '0');
    return `#${toHex(r + amount)}${toHex(g + amount)}${toHex(b + amount)}`.toUpperCase();
};

export const getActivePalette = (themeConfig, darkMode) => {
    const merged = mergeThemeConfig(themeConfig);
    return darkMode ? merged.dark : merged.light;
};

export const getReadableAccentOnSurface = (accentHex, surfaceHex) => {
    const surfaceIsLight = isLightColor(surfaceHex);
    const accentLum = getLuminance(accentHex);
    if (!surfaceIsLight && accentLum < 0.18) {
        return shiftHexColor(accentHex, 75);
    }
    if (surfaceIsLight && accentLum > 0.65) {
        return shiftHexColor(accentHex, -65);
    }
    return accentHex;
};

export const applyThemeConfigToDOM = (themeConfig, darkMode) => {
    if (typeof document === 'undefined') return;
    const merged = mergeThemeConfig(themeConfig);
    const palette = darkMode ? merged.dark : merged.light;
    const defaults = darkMode ? DEFAULT_THEME_CONFIG.dark : DEFAULT_THEME_CONFIG.light;

    const root = document.documentElement;
    const body = document.body;

    const navbarText = getContrastText(palette.navbarBg);
    const navbarMuted = getMutedText(palette.navbarBg);
    const navbarBorder = getSurfaceBorder(palette.navbarBg);
    const navbarHover = getSurfaceHover(palette.navbarBg);

    const sidebarText = getContrastText(palette.sidebarBg);
    const sidebarMuted = getMutedText(palette.sidebarBg);
    const sidebarBorder = getSurfaceBorder(palette.sidebarBg);
    const sidebarHover = getSurfaceHover(palette.sidebarBg);
    const sidebarActiveText = getReadableAccentOnSurface(palette.primaryColor, palette.sidebarBg);
    const sidebarActiveBg = hexToRgba(palette.primaryColor, isLightColor(palette.sidebarBg) ? 0.12 : 0.22);

    const pageText = getContrastText(palette.pageBg);
    const pageMuted = getMutedText(palette.pageBg);

    const cardText = getContrastText(palette.cardBg);
    const cardMuted = getMutedText(palette.cardBg);
    const cardBorder = getSurfaceBorder(palette.cardBg);

    const primaryDark = shiftHexColor(palette.primaryColor, -24);
    const primaryLight = shiftHexColor(palette.primaryColor, 26);
    const primarySoft = hexToRgba(palette.primaryColor, darkMode ? 0.2 : 0.11);
    const primaryBorder = hexToRgba(palette.primaryColor, darkMode ? 0.45 : 0.32);
    const primaryShadow = hexToRgba(palette.primaryColor, darkMode ? 0.36 : 0.28);
    const primaryText = getContrastText(palette.primaryColor);

    const secondaryDark = shiftHexColor(palette.secondaryColor, -24);
    const secondarySoft = hexToRgba(palette.secondaryColor, darkMode ? 0.2 : 0.12);
    const secondaryBorder = hexToRgba(palette.secondaryColor, darkMode ? 0.45 : 0.32);
    const secondaryText = getContrastText(palette.secondaryColor);

    const vars = {
        '--org-navbar-bg': palette.navbarBg,
        '--org-navbar-text': navbarText,
        '--org-navbar-muted': navbarMuted,
        '--org-navbar-border': navbarBorder,
        '--org-navbar-hover': navbarHover,

        '--org-sidebar-bg': palette.sidebarBg,
        '--org-sidebar-text': sidebarText,
        '--org-sidebar-muted': sidebarMuted,
        '--org-sidebar-border': sidebarBorder,
        '--org-sidebar-hover': sidebarHover,
        '--org-sidebar-active-bg': sidebarActiveBg,
        '--org-sidebar-active-text': sidebarActiveText,

        '--org-page-bg': palette.pageBg,
        '--org-page-text': pageText,
        '--org-page-muted': pageMuted,

        '--org-card-bg': palette.cardBg,
        '--org-card-text': cardText,
        '--org-card-muted': cardMuted,
        '--org-card-border': cardBorder,

        '--org-primary': palette.primaryColor,
        '--org-primary-dark': primaryDark,
        '--org-primary-light': primaryLight,
        '--org-primary-soft': primarySoft,
        '--org-primary-border': primaryBorder,
        '--org-primary-shadow': primaryShadow,
        '--org-primary-text': primaryText,

        '--org-secondary': palette.secondaryColor,
        '--org-secondary-dark': secondaryDark,
        '--org-secondary-soft': secondarySoft,
        '--org-secondary-border': secondaryBorder,
        '--org-secondary-text': secondaryText,
    };

    Object.entries(vars).forEach(([key, value]) => {
        root.style.setProperty(key, value);
    });

    root.style.backgroundColor = palette.pageBg;
    body.style.backgroundColor = palette.pageBg;
    body.style.color = pageText;

    const customFlags = [
        ['custom-navbar-bg', palette.navbarBg !== defaults.navbarBg],
        ['custom-sidebar-bg', palette.sidebarBg !== defaults.sidebarBg],
        ['custom-page-bg', palette.pageBg !== defaults.pageBg],
        ['custom-card-bg', palette.cardBg !== defaults.cardBg],
        ['custom-primary', palette.primaryColor !== defaults.primaryColor],
        ['custom-secondary', palette.secondaryColor !== defaults.secondaryColor],
    ];

    customFlags.forEach(([className, isActive]) => {
        body.classList.toggle(className, isActive);
    });
};
