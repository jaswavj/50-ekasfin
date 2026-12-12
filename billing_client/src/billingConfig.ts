const isDev: boolean = import.meta.env.DEV;

// Empty at domain root. Do not use '/' — '/' + '/login' becomes '//login' (https://login/).
let routerBaseUrl = import.meta.env.BASE_URL.replace(/\/$/, '');

const toHashPath = (path: string) => (path.startsWith('/') ? path : `/${path}`);

const appHref = (path: string) => {
  const hashPath = toHashPath(path);
  if (typeof window !== 'undefined') {
    try {
      const url = new URL(window.location.href);
      url.hash = hashPath;
      return url.href;
    } catch {
      /* keep fallback */
    }
  }
  return `${routerBaseUrl}/#${hashPath}`;
};

const hardNavigate = (path: string) => {
  if (typeof window === 'undefined') return;
  const next = appHref(path);
  try {
    const nextUrl = new URL(next, window.location.href);
    const sameDocument =
      nextUrl.protocol === window.location.protocol &&
      nextUrl.pathname === window.location.pathname &&
      nextUrl.search === window.location.search;
    if (sameDocument) {
      if (window.location.hash !== nextUrl.hash) {
        window.location.hash = nextUrl.hash;
      }
      window.location.reload();
      return;
    }
  } catch {
    /* fall through */
  }
  window.location.replace(next);
};

const desktopApi =
  typeof window !== 'undefined' && window.jasxDesktop?.apiBaseUrl
    ? String(window.jasxDesktop.apiBaseUrl).trim().replace(/\/$/, '')
    : '';
const envApi = desktopApi || import.meta.env.VITE_API_BASE_URL;
const apiBaseName =
  envApi && envApi !== 'auto'
    ? envApi.replace(/\/$/, '')
    : typeof window !== 'undefined'
      ? `${window.location.protocol}//${window.location.hostname}:9098`
      : 'http://localhost:9098';

const billingConfig = {
  apiBaseName,
  appName: import.meta.env.VITE_APP_NAME || 'JASXBILL',
};

export { routerBaseUrl, appHref, hardNavigate, isDev };

export default billingConfig;
