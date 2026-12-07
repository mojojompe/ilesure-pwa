import { useEffect } from 'react';
import { notificationService } from '../api/notificationService';
import { pushNotificationService } from '../api/pushNotificationService';
import { decideAutoEnable, isPushSupported, isStandalone } from '../utils/pushSupport';

/** Set once the system permission dialog has been opened on this install, so it is not reopened every launch. */
const ASKED_KEY = 'push-auto-asked';

const readAsked = (): boolean => {
  try {
    return localStorage.getItem(ASKED_KEY) === 'true';
  } catch {
    return false;
  }
};

const markAsked = (): void => {
  try {
    localStorage.setItem(ASKED_KEY, 'true');
  } catch {
    /* private mode: worst case the dialog is offered again next launch */
  }
};

/**
 * Push notifications are on by default for people using the installed app.
 *
 *  - Permission already granted: this device is (re)subscribed quietly on every launch, which
 *    also repairs a subscription made with an outdated key.
 *  - Installed app, never asked: the system permission dialog opens on the user's first tap.
 *    Browsers only allow that dialog from a tap (iOS strictly), and no site can skip it.
 *  - Browser tab: never asked automatically. Notification Settings is the way in.
 *  - Switched off in Notification Settings: left off. Nothing here turns it back on.
 */
export function usePushAutoEnable(isAuthenticated: boolean): void {
  useEffect(() => {
    if (!isAuthenticated || !isPushSupported()) return;

    let cancelled = false;
    let removeTapListener: (() => void) | null = null;

    const run = async () => {
      let optedOut: boolean;
      try {
        const settings = await notificationService.getSettings();
        optedOut = settings.data?.pushOptedOut === true;
      } catch {
        // Unknown preference (offline, server error): do nothing now, try again next launch.
        return;
      }
      if (cancelled) return;

      const action = decideAutoEnable({
        supported: true,
        standalone: isStandalone(),
        permission: Notification.permission,
        optedOut,
        alreadyAsked: readAsked(),
      });

      if (action === 'subscribe') {
        void pushNotificationService.subscribeUserToPush();
        return;
      }
      if (action !== 'ask') return;

      const onFirstTap = () => {
        removeTapListener = null;
        markAsked();
        // Called straight from the tap handler: iOS refuses the dialog otherwise.
        void pushNotificationService.requestPermission().then(async (permission) => {
          if (permission !== 'granted') return;
          const subscribed = await pushNotificationService.subscribeUserToPush();
          if (subscribed) {
            await notificationService.updateSettings({ push: true }).catch(() => {});
          }
        });
      };
      window.addEventListener('pointerup', onFirstTap, { once: true });
      removeTapListener = () => window.removeEventListener('pointerup', onFirstTap);
    };

    void run();
    // Installing from a browser tab turns this tab into the app: apply the rules again.
    const onInstalled = () => void run();
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      cancelled = true;
      removeTapListener?.();
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [isAuthenticated]);
}
