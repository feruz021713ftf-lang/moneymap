/** MoneyMap Client-side Router */

const routes = {};
let currentRoute = null;
let onNavigate = null;

export function register(path, handler) {
  routes[path] = handler;
}

export function navigate(path, params = {}) {
  if (!routes[path]) {
    console.warn('Route not found:', path);
    path = 'dashboard';
  }
  currentRoute = path;
  window.location.hash = path;
  if (onNavigate) onNavigate(path, params);
  const handler = routes[path];
  if (handler) handler(params);
}

export function getCurrent() {
  return currentRoute || 'dashboard';
}

export function onRouteChange(fn) {
  onNavigate = fn;
}

export function init() {
  const hash = window.location.hash.slice(1) || 'dashboard';
  navigate(hash);

  window.addEventListener('hashchange', () => {
    const h = window.location.hash.slice(1) || 'dashboard';
    if (h !== currentRoute) navigate(h);
  });
}
