/**
 * Where to send someone once they finish signing in or signing up.
 *
 * A guest viewing a shared listing (`/l/<id>`) or agent page (`/a/<id>`) can tap Sign in / Sign up. Sign-up runs through
 * several screens (role, school, register, OTP) before they are signed in, so the path is kept in
 * sessionStorage rather than passed along in router state. AuthProvider picks it up once they are signed in.
 */
const KEY = '@return_to';

/** Only in-app listing and agent pages, so a stored value can never send anyone off-site. */
const isSafe = (path: string) => /^\/(listing|agent)\/[A-Za-z0-9_-]+$/.test(path);

export function setReturnTo(path: string) {
  if (!isSafe(path)) return;
  try { sessionStorage.setItem(KEY, path); } catch { /* storage blocked: they land on Discover */ }
}

/** Read and clear the stored path. */
export function takeReturnTo(): string | null {
  try {
    const path = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return path && isSafe(path) ? path : null;
  } catch {
    return null;
  }
}
