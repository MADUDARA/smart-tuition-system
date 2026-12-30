const DEVICE_ID_STORAGE_KEY = 'sts_device_id_v1';

const generateFallbackUuid = () => {
    const chars = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx';
    return chars.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
};

/**
 * Returns a persistent unique identifier for this browser/device.
 * Stored in localStorage so tabs in the same browser share the same device ID,
 * while another browser, device, or incognito session receives a different ID.
 */
export const getDeviceId = () => {
    try {
        let existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
        if (existing && existing.trim().length >= 16) {
            return existing.trim();
        }
        const created =
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                ? crypto.randomUUID()
                : generateFallbackUuid();
        localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
        return created;
    } catch {
        return generateFallbackUuid();
    }
};

/**
 * Builds a clean, human-readable label for the current device (e.g., "Windows • Chrome" or "Android Phone • Chrome").
 */
export const getDeviceName = () => {
    try {
        const ua = navigator.userAgent || '';
        let deviceLabel = 'Desktop';

        if (/iPad/i.test(ua)) deviceLabel = 'iPad';
        else if (/iPhone/i.test(ua)) deviceLabel = 'iPhone';
        else if (/Android/i.test(ua)) {
            deviceLabel = /Mobile/i.test(ua) ? 'Android Phone' : 'Android Tablet';
        } else if (/Windows NT/i.test(ua)) deviceLabel = 'Windows PC';
        else if (/Mac OS X/i.test(ua)) deviceLabel = 'Mac';
        else if (/Linux/i.test(ua)) deviceLabel = 'Linux PC';

        let browser = 'Browser';
        if (/Edg\//i.test(ua)) browser = 'Edge';
        else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = 'Opera';
        else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
        else if (/Firefox\//i.test(ua)) browser = 'Firefox';
        else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

        return `${deviceLabel} • ${browser}`;
    } catch {
        return 'Web Browser';
    }
};
