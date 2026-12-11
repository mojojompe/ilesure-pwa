/**
 * Pure helpers behind push enablement, kept free of React and of the API client so they can
 * be unit-tested.
 */

/** True when the app runs as an installed PWA (home-screen app), not in a browser tab. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** True when this browser can receive web push at all. */
export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}

/** Convert a base64url VAPID public key to the bytes `pushManager.subscribe` expects. */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Whether an existing subscription was created with the server's current VAPID key.
 *
 * A subscription made with a different key is accepted by the backend but every push to it
 * is rejected by the push service, so it must be replaced. Some browsers do not expose the
 * key a subscription was made with; that is reported as 'unknown' and the subscription kept.
 */
export function subscriptionKeyStatus(
  existingKey: ArrayBuffer | null | undefined,
  currentKey: Uint8Array
): 'match' | 'mismatch' | 'unknown' {
  if (!existingKey) return 'unknown';
  const existing = new Uint8Array(existingKey);
  if (existing.length !== currentKey.length) return 'mismatch';
  for (let i = 0; i < existing.length; i++) {
    if (existing[i] !== currentKey[i]) return 'mismatch';
  }
  return 'match';
}

/** localStorage key recording that push was switched off on THIS device. */
const DEVICE_OPT_OUT_KEY = 'push-device-opted-out';

/**
 * Whether the user switched push off on this device. The choice is per device: switching it
 * off on a phone does not silence the same account's tablet or laptop.
 */
export function isPushOptedOutOnDevice(): boolean {
  try {
    return localStorage.getItem(DEVICE_OPT_OUT_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setPushOptedOutOnDevice(optedOut: boolean): void {
  try {
    if (optedOut) localStorage.setItem(DEVICE_OPT_OUT_KEY, 'true');
    else localStorage.removeItem(DEVICE_OPT_OUT_KEY);
  } catch {
    /* storage unavailable (private mode): the choice lasts for this session only */
  }
}

export interface AutoEnableInput {
  /** The browser can do web push. */
  supported: boolean;
  /** Running as an installed app. */
  standalone: boolean;
  permission: NotificationPermission;
  /** The user switched push off on this device in Notification Settings. */
  optedOut: boolean;
  /** The system permission dialog was already opened once on this install. */
  alreadyAsked: boolean;
}

/**
 * What to do about push on launch.
 *
 *  - 'subscribe': permission is already granted, quietly (re)register this device.
 *  - 'ask':       installed app that has never been asked, open the system dialog on the
 *                 user's next tap. Browser tabs are never asked automatically.
 *  - 'none':      unsupported, opted out, blocked, or already asked.
 */
export function decideAutoEnable(input: AutoEnableInput): 'subscribe' | 'ask' | 'none' {
  if (!input.supported || input.optedOut) return 'none';
  if (input.permission === 'granted') return 'subscribe';
  if (input.permission === 'default' && input.standalone && !input.alreadyAsked) return 'ask';
  return 'none';
}
