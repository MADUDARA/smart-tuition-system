import axios from 'axios';
import {
  isTokenExpired,
  isTokenValid,
  redirectToLogin,
} from './auth';

const AUTH_EXEMPT_URL_RE = /\/api\/(auth\/(login|register|forgot-password|reset-password|google)|students\/public-)/i;
const PUBLIC_PAGE_PATHS = new Set(['/', '/login', '/register', '/admin/login', '/demo-payment']);

const TOKEN_ERROR_CODES = new Set([
  'TOKEN_EXPIRED',
  'TOKEN_INVALID',
  'TOKEN_MISSING',
  'ACCOUNT_NOT_FOUND',
]);

const TOKEN_ERROR_MSG_RE =
  /(invalid or expired token|session has expired|token expired|invalid (?:authentication )?token|jwt expired|account not found\. please log in again)/i;

const getCurrentStoredToken = () => {
  try {
    return sessionStorage.getItem('token') || localStorage.getItem('token') || '';
  } catch {
    return '';
  }
};

const isOnPublicPage = () => {
  if (typeof window === 'undefined') return true;
  return PUBLIC_PAGE_PATHS.has(window.location.pathname || '');
};

const shouldTriggerAuthRedirect = (url, status, body) => {
  if (isOnPublicPage()) return false;
  if (url && AUTH_EXEMPT_URL_RE.test(String(url))) return false;
  if (!getCurrentStoredToken()) return false;

  const code = String(body?.code || '').trim().toUpperCase();
  const message = String(body?.message || '');

  if (status === 401) {
    return true;
  }

  if (
    status === 403 &&
    (TOKEN_ERROR_CODES.has(code) ||
      body?.tokenExpired === true ||
      body?.tokenInvalid === true ||
      TOKEN_ERROR_MSG_RE.test(message))
  ) {
    return true;
  }

  return false;
};

const handleAuthFailure = (body = {}) => {
  const isExpired =
    body?.code === 'TOKEN_EXPIRED' ||
    body?.tokenExpired === true ||
    /expired/i.test(String(body?.message || ''));

  redirectToLogin({
    reason: isExpired ? 'expired' : 'invalid',
    message:
      body?.message ||
      (isExpired
        ? 'Your session has expired. Please log in again.'
        : 'Invalid authentication token. Please log in again.'),
  });
};

const checkStoredTokenProactively = () => {
  if (isOnPublicPage()) return;
  const token = getCurrentStoredToken();
  if (!token) return;

  if (!isTokenValid(token)) {
    const expired = isTokenExpired(token);
    redirectToLogin({
      reason: expired ? 'expired' : 'invalid',
      message: expired
        ? 'Your session has expired. Please log in again.'
        : 'Invalid authentication token. Please log in again.',
    });
  }
};

if (typeof window !== 'undefined' && !window.__globalAuthInterceptorInstalled) {
  window.__globalAuthInterceptorInstalled = true;

  // 1) Wrap window.fetch to catch expired/invalid token responses globally
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const requestUrl =
      typeof input === 'string'
        ? input
        : input instanceof Request
          ? input.url
          : '';

    const response = await origFetch(input, init);

    if ((response.status === 401 || response.status === 403) && !AUTH_EXEMPT_URL_RE.test(requestUrl)) {
      try {
        const cloned = response.clone();
        const contentType = cloned.headers.get('content-type') || '';
        const body = contentType.includes('application/json')
          ? await cloned.json().catch(() => ({}))
          : {};
        if (shouldTriggerAuthRedirect(requestUrl, response.status, body)) {
          handleAuthFailure(body);
        }
      } catch {
        if (response.status === 401 && shouldTriggerAuthRedirect(requestUrl, 401, {})) {
          handleAuthFailure({});
        }
      }
    }

    return response;
  };

  // 2) Attach axios response interceptor (default + any axios.create instances)
  const attachAxiosAuthInterceptor = (instance) => {
    if (!instance || !instance.interceptors || instance.__authInterceptorAttached) {
      return instance;
    }
    instance.__authInterceptorAttached = true;
    instance.interceptors.response.use(
      (res) => res,
      (error) => {
        const status = error?.response?.status;
        const body = error?.response?.data || {};
        const reqUrl = error?.config?.url || '';
        if (shouldTriggerAuthRedirect(reqUrl, status, body)) {
          handleAuthFailure(body);
        }
        return Promise.reject(error);
      }
    );
    return instance;
  };

  attachAxiosAuthInterceptor(axios);
  const origCreate = axios.create.bind(axios);
  axios.create = (...args) => attachAxiosAuthInterceptor(origCreate(...args));

  // 3) Proactively check JWT expiration on tab focus / visibility and every 30s
  const onFocusOrVisible = () => {
    if (document.visibilityState === 'visible') {
      checkStoredTokenProactively();
    }
  };
  window.addEventListener('focus', checkStoredTokenProactively);
  document.addEventListener('visibilitychange', onFocusOrVisible);
  setInterval(checkStoredTokenProactively, 30000);
}
