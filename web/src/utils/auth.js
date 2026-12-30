// Authentication utility functions

const ADMIN_ROLES = new Set(['superAdmin', 'subAdmin', 'teachersAdmin', 'teacher_admin']);
const PUBLIC_PATHS = new Set(['/', '/login', '/register', '/admin/login', '/demo-payment']);

let redirectingToLogin = false;

/**
 * Safely decode the payload of a JWT without verifying signature.
 * Returns null if the token is missing or malformed.
 */
export const decodeJwtPayload = (token) => {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;

  try {
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const decoded = atob(padded);
    const parsed = JSON.parse(decoded);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
};

/**
 * Returns true if the token has an `exp` claim that is in the past.
 */
export const isTokenExpired = (token) => {
  const payload = decodeJwtPayload(token);
  if (!payload) return false;
  if (typeof payload.exp !== 'number') return false;
  return payload.exp * 1000 <= Date.now();
};

/**
 * Returns true ONLY if the token is a structurally valid JWT and not expired.
 */
export const isTokenValid = (token) => {
  const payload = decodeJwtPayload(token);
  if (!payload) return false;
  if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
    return false;
  }
  return true;
};

export const getLoginPathForContext = (roleHint = '') => {
  const role = String(roleHint || getUserRole() || '').trim();
  const pathname = typeof window !== 'undefined' ? window.location.pathname || '' : '';

  if (
    ADMIN_ROLES.has(role) ||
    role.startsWith('custom_admin:') ||
    pathname.startsWith('/super-admin') ||
    pathname.startsWith('/subadmin') ||
    pathname.startsWith('/teachers-admin') ||
    pathname.startsWith('/custom-admin') ||
    pathname.startsWith('/admin')
  ) {
    return '/admin/login';
  }
  return '/login';
};

export const clearAuthSession = () => {
  const keys = ['token', 'user', 'role', 'userEmail'];
  keys.forEach((key) => {
    try {
      sessionStorage.removeItem(key);
    } catch {
      // ignore
    }
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  });
};

export const redirectToLogin = ({
  reason = 'expired',
  message = '',
  roleHint = '',
} = {}) => {
  if (typeof window === 'undefined') return;

  const loginPath = getLoginPathForContext(roleHint);
  const currentPath = window.location.pathname || '';

  clearAuthSession();

  const noticeText =
    message ||
    (reason === 'invalid'
      ? 'Your session token is invalid. Please log in again.'
      : 'Your session has expired. Please log in again.');

  try {
    sessionStorage.setItem('sessionExpiredNotice', noticeText);
  } catch {
    // ignore storage errors
  }

  if (PUBLIC_PATHS.has(currentPath)) {
    return;
  }

  if (redirectingToLogin) return;
  redirectingToLogin = true;
  window.location.replace(loginPath);
};

export const isAuthenticated = () => {
  const token = sessionStorage.getItem('token') || localStorage.getItem('token');
  const user = sessionStorage.getItem('user') || localStorage.getItem('user');

  if (!token || !user) {
    return false;
  }

  try {
    if (!isTokenValid(token)) {
      return false;
    }

    // Check if user data is valid JSON
    JSON.parse(user);

    return true;
  } catch (error) {
    console.error('Token validation error:', error);
    return false;
  }
};

export const getUserRole = () => {
  try {
    const user = sessionStorage.getItem('user') || localStorage.getItem('user');
    if (!user) return null;

    const userData = JSON.parse(user);
    return userData.role;
  } catch (error) {
    console.error('Error getting user role:', error);
    return null;
  }
};

export const getUser = () => {
  try {
    const user = sessionStorage.getItem('user') || localStorage.getItem('user');
    if (!user) return null;

    return JSON.parse(user);
  } catch (error) {
    console.error('Error getting user data:', error);
    return null;
  }
};

export const logout = () => {
  const loginPath = getLoginPathForContext();
  clearAuthSession();
  window.location.href = loginPath;
};

export const checkAuthAndRole = (requiredRole) => {
  const token = sessionStorage.getItem('token') || localStorage.getItem('token');
  if (!isAuthenticated()) {
    redirectToLogin({
      reason: token && isTokenExpired(token) ? 'expired' : 'invalid',
    });
    return false;
  }

  const userRole = getUserRole();
  if (requiredRole && userRole !== requiredRole) {
    logout();
    return false;
  }

  return true;
};
