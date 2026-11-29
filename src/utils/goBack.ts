import type { NavigateFunction } from 'react-router-dom';

/**
 * Back, or home when there is nothing in the app to go back to.
 *
 * A page opened from a shared link (/l/<id>, /a/<id>) is the first app page in the tab; the
 * entry before it is WhatsApp or a blank tab, so navigate(-1) leaves the app or does nothing.
 * React Router keeps its own position in history.state.idx (0 for the first app page, and a
 * redirect replaces rather than adds), which location.key and history.length cannot tell.
 */
export function goBackOr(navigate: NavigateFunction, home: string) {
  const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
  if (idx > 0) navigate(-1);
  else navigate(home, { replace: true });
}
