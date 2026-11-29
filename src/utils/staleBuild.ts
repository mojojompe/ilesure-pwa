/**
 * Recover from a deploy that happened while the app was open.
 *
 * Every build renames its JS/CSS chunks (RoleSelection-Dscf6Yux.js...). A tab or installed
 * app still running the previous build asks for the old names when it lazy-loads a screen;
 * they no longer exist, the import fails, and with no error boundary the user is left on a
 * blank screen. Reloading fetches the new index.html, which points at the new chunks.
 *
 * Reload at most once per 30 seconds, so a chunk that is genuinely missing (a broken
 * deploy, or offline) cannot put the page in a reload loop.
 */
const KEY = '@stale_build_reload_at';
const WINDOW_MS = 30_000;

const CHUNK_ERROR =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|Loading chunk .* failed/i;

function reloadOnce(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY)) || 0;
    if (Date.now() - last < WINDOW_MS) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Storage blocked: still worth one reload; the browser's own history stops a loop here
    // only in theory, so bail rather than risk it.
    return false;
  }
  window.location.reload();
  return true;
}

export function installStaleBuildRecovery() {
  // Vite fires this when a lazy import or its preloaded CSS fails to load.
  window.addEventListener('vite:preloadError', (event) => {
    if (reloadOnce()) event.preventDefault();
  });

  // Fallback for failures that surface as a plain rejected promise instead.
  window.addEventListener('unhandledrejection', (event) => {
    const message = String((event.reason as any)?.message || event.reason || '');
    if (CHUNK_ERROR.test(message) && reloadOnce()) event.preventDefault();
  });
}
