import { apiClient } from './client';
import { setPushOptedOutOnDevice, subscriptionKeyStatus, urlBase64ToUint8Array } from '../utils/pushSupport';

/** How long to wait for the service worker before giving up on this launch. */
const SW_READY_TIMEOUT_MS = 10000;

export const pushNotificationService = {
  /**
   * Request notification permission from the browser/OS
   */
  async requestPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      console.warn('Notifications not supported in this browser.');
      return 'denied';
    }
    try {
      return await Notification.requestPermission();
    } catch (error) {
      console.warn('Failed to request notification permission:', error);
      return 'denied';
    }
  },

  /**
   * The server's public VAPID key, or null when it cannot be fetched right now.
   *
   * There is deliberately no built-in fallback key: a subscription made with a key that does
   * not match the server's private key is accepted everywhere and then never receives a
   * push. Failing here means "try again on the next launch".
   */
  async getVapidPublicKey(): Promise<string | null> {
    try {
      const res = await apiClient.get<{ success: boolean; data: { publicKey: string | null } }>(
        '/notifications/vapid-public-key'
      );
      return res.data?.data?.publicKey || null;
    } catch (err) {
      console.warn('[Push] Could not fetch the VAPID key:', err);
      return null;
    }
  },

  /**
   * Subscribe user to web push and register the endpoint with the backend.
   * Safe to call on every launch: it reuses a good subscription and replaces a bad one.
   */
  async subscribeUserToPush(): Promise<boolean> {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        return false;
      }

      // Race against a timeout so registration.ready never hangs indefinitely.
      const readyPromise = navigator.serviceWorker.ready;
      const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), SW_READY_TIMEOUT_MS));
      const registration = await Promise.race([readyPromise, timeoutPromise]);

      if (!registration) {
        console.warn('Service worker not ready within timeout.');
        return false;
      }

      const vapidKey = await this.getVapidPublicKey();
      if (!vapidKey) return false;
      const applicationServerKey = urlBase64ToUint8Array(vapidKey);

      let subscription = await registration.pushManager.getSubscription();

      // A subscription made with another key (an old fallback, or a rotated server key) can
      // never be delivered to. Drop it here and on the server, then make a fresh one.
      if (
        subscription &&
        subscriptionKeyStatus(subscription.options?.applicationServerKey, applicationServerKey) === 'mismatch'
      ) {
        const staleEndpoint = subscription.endpoint;
        await subscription.unsubscribe().catch(() => {});
        await apiClient.post('/notifications/unsubscribe', { endpoint: staleEndpoint }).catch(() => {});
        subscription = null;
      }

      if (subscription) {
        try {
          // Sync existing subscription with backend
          await apiClient.post('/notifications/subscribe', subscription);
          // Subscribed on purpose (e.g. the Discover banner): this device is no longer switched off.
          setPushOptedOutOnDevice(false);
          return true;
        } catch {
          // The server refused it; renew.
          try {
            await subscription.unsubscribe();
          } catch {
            // ignore
          }
          subscription = null;
        }
      }

      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey as BufferSource,
      });

      // Send the subscription to the backend
      await apiClient.post('/notifications/subscribe', subscription);
      // Subscribed on purpose (e.g. the Discover banner): this device is no longer switched off.
      setPushOptedOutOnDevice(false);
      return true;
    } catch (error) {
      console.error('Failed to subscribe to push notifications:', error);
      return false;
    }
  },

  /** Whether this device currently holds a push subscription. */
  async hasSubscription(): Promise<boolean> {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = registration ? await registration.pushManager.getSubscription() : null;
      return !!subscription;
    } catch {
      return false;
    }
  },

  /** Same as hasSubscription; the name the Discover opt-in banner uses. */
  async hasActiveSubscription(): Promise<boolean> {
    return pushNotificationService.hasSubscription();
  },

  /**
   * Unsubscribe user from web push and notify backend
   */
  async unsubscribeUserFromPush(): Promise<boolean> {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        return false;
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();

      if (subscription) {
        await subscription.unsubscribe();
        // Tell backend to remove subscription
        await apiClient.post('/notifications/unsubscribe', { endpoint: subscription.endpoint });
      }

      return true;
    } catch (error) {
      console.error('Failed to unsubscribe from push notifications:', error);
      return false;
    }
  },
};

export default pushNotificationService;
