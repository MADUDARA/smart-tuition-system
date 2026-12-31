import axios from 'axios';

const LOCAL_BACKEND_RE = /^https?:\/\/(?:localhost|127\.0\.0\.1):5000(?=\/|$|\?)/i;

/**
 * Returns the backend origin matching whichever host/protocol the user opened the app on:
 *  - Over HTTPS (`https://localhost:3001` or `https://192.168.x.x:3001`) -> same-origin (`window.location.origin`),
 *    which proxies `/api`, `/uploads`, and `/socket.io` cleanly to the local backend (port 5000) with zero
 *    Mixed-Content errors and full Camera/Mic/Screen-Share support on every LAN device!
 *  - Over HTTP on another LAN machine (`http://192.168.x.x:3001`) -> `http://192.168.x.x:5000`
 *  - Over HTTP on localhost (`http://localhost:3001`) -> `http://localhost:5000`
 */
export const getBackendUrl = () => {
  if (process.env.REACT_APP_API_URL) {
    return String(process.env.REACT_APP_API_URL).replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location && window.location.hostname) {
    if (window.location.hostname.endsWith('.github.io')) {
      return 'https://smart-tuition-backend.onrender.com';
    }
    if (window.location.protocol === 'https:') {
      return window.location.origin;
    }
    return `http://${window.location.hostname}:5000`;
  }
  return 'http://localhost:5000';
};

export const rewriteBackendUrl = (url) => {
  if (typeof url !== 'string') return url;
  const targetOrigin = getBackendUrl();
  if (targetOrigin === 'http://localhost:5000') return url;
  return url.replace(LOCAL_BACKEND_RE, targetOrigin);
};

// Install transparent HTTPS/LAN auto-routing whenever the app is accessed over HTTPS or a LAN IP
if (typeof window !== 'undefined' && window.location) {
  const host = window.location.hostname;
  const isHttps = window.location.protocol === 'https:';
  const isRemoteHost = host && host !== 'localhost' && host !== '127.0.0.1';

  if ((isHttps || isRemoteHost) && !window.__lanBackendRouterInstalled) {
    window.__lanBackendRouterInstalled = true;
    const targetOrigin = getBackendUrl();

    // 1) Patch window.fetch
    const origFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (typeof input === 'string') {
        return origFetch(rewriteBackendUrl(input), init);
      }
      if (input instanceof Request && LOCAL_BACKEND_RE.test(input.url)) {
        return origFetch(new Request(rewriteBackendUrl(input.url), input), init);
      }
      return origFetch(input, init);
    };

    // 2) Patch default axios + any future axios.create(...) instances
    const attachAxiosRewriter = (instance) => {
      if (!instance || !instance.interceptors || instance.__lanRewriterAttached) return instance;
      instance.__lanRewriterAttached = true;
      instance.interceptors.request.use((config) => {
        if (config.baseURL) config.baseURL = rewriteBackendUrl(config.baseURL);
        if (config.url) config.url = rewriteBackendUrl(config.url);
        return config;
      });
      return instance;
    };

    attachAxiosRewriter(axios);
    const origCreate = axios.create.bind(axios);
    axios.create = (...args) => attachAxiosRewriter(origCreate(...args));

    // 3) Patch XMLHttpRequest.prototype.open (covers XHR uploads, PDF.js, legacy axios calls)
    const origXhrOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function patchedOpen(method, url, ...rest) {
      const nextUrl = typeof url === 'string' ? rewriteBackendUrl(url) : url;
      return origXhrOpen.call(this, method, nextUrl, ...rest);
    };

    // 4) Rewrite any DOM media/link attributes (<img>, <iframe>, <video>, <source>, <a>) pointing to localhost:5000
    const fixElementUrls = (root) => {
      if (!root || root.nodeType !== 1) return;
      const fixAttr = (el, attr) => {
        const val = el.getAttribute && el.getAttribute(attr);
        if (val && LOCAL_BACKEND_RE.test(val)) {
          el.setAttribute(attr, val.replace(LOCAL_BACKEND_RE, targetOrigin));
        }
      };
      fixAttr(root, 'src');
      fixAttr(root, 'href');
      if (root.querySelectorAll) {
        root.querySelectorAll('[src*="localhost:5000"],[src*="127.0.0.1:5000"]').forEach((el) => fixAttr(el, 'src'));
        root.querySelectorAll('[href*="localhost:5000"],[href*="127.0.0.1:5000"]').forEach((el) => fixAttr(el, 'href'));
      }
    };

    const startObserver = () => {
      if (!document.body) return;
      fixElementUrls(document.body);
      const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type === 'attributes') {
            fixElementUrls(m.target);
          } else if (m.addedNodes) {
            m.addedNodes.forEach((node) => fixElementUrls(node));
          }
        }
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['src', 'href'],
      });
    };

    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', startObserver, { once: true });
    } else {
      startObserver();
    }

    console.info(`🌐 LAN auto-router active: forwarding backend requests to ${targetOrigin}`);
  }
}
