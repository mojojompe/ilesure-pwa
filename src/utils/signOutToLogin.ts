import type { NavigateFunction } from 'react-router-dom';
import { customAlert } from '../stores/alertStore';

/**
 * After a password change or reset: send them to sign in with the new password, and drop
 * this device's session. The server has already revoked every session (it bumps the token
 * version), so staying signed in here would only fail on the next request.
 *
 * The session is cleared by AuthProvider once /login is showing (the `signOut` flag below).
 * Clearing it here, while still on a protected settings page, lets ProtectedRoute react
 * first and send them to /auth/choice instead of the sign-in page.
 */
export function signOutToLogin(navigate: NavigateFunction, message: string) {
  navigate('/login', { replace: true, state: { signOut: true } });
  customAlert(message, 'Password updated', 'success');
}
