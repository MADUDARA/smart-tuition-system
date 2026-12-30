// Isolate authentication session keys per browser tab using sessionStorage,
// so different user roles (Super Admin, Sub Admin, Teacher, Student, Custom Roles)
// can stay logged in simultaneously across separate tabs without overwriting each other.
// Non-auth preferences (organizationSettings, darkMode, appLanguage) remain shared in localStorage.

const TAB_SCOPED_AUTH_KEYS = new Set(['token', 'user', 'role', 'userEmail']);

if (
    typeof window !== 'undefined' &&
    window.localStorage &&
    window.sessionStorage &&
    !window.__tabSessionIsolated
) {
    window.__tabSessionIsolated = true;

    const nativeGet = Storage.prototype.getItem;
    const nativeSet = Storage.prototype.setItem;
    const nativeRemove = Storage.prototype.removeItem;
    const nativeClear = Storage.prototype.clear;

    // Remove any legacy shared auth keys from localStorage so tabs cannot collide
    TAB_SCOPED_AUTH_KEYS.forEach((key) => {
        try {
            nativeRemove.call(window.localStorage, key);
        } catch {
            // ignore storage errors
        }
    });

    Storage.prototype.getItem = function getItem(key) {
        if (this === window.localStorage && TAB_SCOPED_AUTH_KEYS.has(String(key))) {
            return nativeGet.call(window.sessionStorage, key);
        }
        return nativeGet.call(this, key);
    };

    Storage.prototype.setItem = function setItem(key, value) {
        if (this === window.localStorage && TAB_SCOPED_AUTH_KEYS.has(String(key))) {
            return nativeSet.call(window.sessionStorage, key, value);
        }
        return nativeSet.call(this, key, value);
    };

    Storage.prototype.removeItem = function removeItem(key) {
        if (this === window.localStorage && TAB_SCOPED_AUTH_KEYS.has(String(key))) {
            return nativeRemove.call(window.sessionStorage, key);
        }
        return nativeRemove.call(this, key);
    };

    Storage.prototype.clear = function clear() {
        if (this === window.localStorage) {
            TAB_SCOPED_AUTH_KEYS.forEach((key) => nativeRemove.call(window.sessionStorage, key));
            return;
        }
        return nativeClear.call(this);
    };
}
