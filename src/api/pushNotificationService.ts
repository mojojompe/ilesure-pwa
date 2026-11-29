import { apiClient } from "./client";

const VAPID_CACHE_KEY = "ilesure_web_push_vapid_key";

export const pushNotificationService = {
  // Convert base64 url-safe VAPID key to a Uint8Array
  urlBase64ToUint8Array(base64String: string) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding)
      .replace(/\-/g, "+")
      .replace(/_/g, "/");

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  },

  /**
   * Request notification permission from the browser/OS
   */
  async requestPermission(): Promise<NotificationPermission> {
    if (!("Notification" in window)) {
      console.warn("Notifications not supported in this browser.");
      return "denied";
    }
    try {
      return await Notification.requestPermission();
    } catch (error) {
      console.warn("Failed to request notification permission:", error);
      return "denied";
    }
  },

  /**
   * Retrieve the server's public VAPID key
   */
  async getVapidPublicKey(): Promise<string | null> {
    try {
      const res = await apiClient.get<{
        success: boolean;
        data: { enabled: boolean; publicKey: string | null };
      }>("/notifications/vapid-public-key");
      if (res.data?.data?.enabled && res.data.data.publicKey) {
        localStorage.setItem(VAPID_CACHE_KEY, res.data.data.publicKey);
        return res.data.data.publicKey;
      }
      console.warn("[Push] Web push is disabled by the backend.");
    } catch (err) {
      console.warn("[Push] Could not fetch the backend VAPID key:", err);
    }
    return null;
  },

  async hasActiveSubscription(): Promise<boolean> {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window))
        return false;
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
      ]);
      return registration
        ? Boolean(await registration.pushManager.getSubscription())
        : false;
    } catch {
      return false;
    }
  },

  /**
   * Subscribe user to web push and register the endpoint with the backend
   */
  async subscribeUserToPush(): Promise<boolean> {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        return false;
      }

      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
      ]);

      if (!registration) {
        const existing = await navigator.serviceWorker
          .getRegistration()
          .catch(() => undefined);
        if (!existing) {
          console.warn("[Push] Service worker is not ready within timeout.");
          return false;
        }
      }

      const activeRegistration =
        registration || (await navigator.serviceWorker.getRegistration());
      if (!activeRegistration) return false;

      const vapidKey = await this.getVapidPublicKey();
      if (!vapidKey) return false;
      const applicationServerKey = this.urlBase64ToUint8Array(vapidKey);

      let subscription = await activeRegistration.pushManager.getSubscription();

      if (subscription) {
        // Verify that the existing subscription's key matches the current VAPID key
        const rawKey = subscription.options?.applicationServerKey;
        let isMatching = false;
        if (rawKey) {
          const keyArray = new Uint8Array(rawKey);
          isMatching =
            keyArray.length === applicationServerKey.length &&
            keyArray.every((val, i) => val === applicationServerKey[i]);
        }

        if (!isMatching) {
          try {
            await subscription.unsubscribe();
            subscription = null;
          } catch (e) {
            console.warn("[Push] Error resetting outdated subscription:", e);
          }
        } else {
          try {
            // Re-sync existing valid subscription with backend
            await apiClient.post("/notifications/subscribe", subscription);
            return true;
          } catch {
            try {
              await subscription.unsubscribe();
              subscription = null;
            } catch {
              // ignore
            }
          }
        }
      }

      if (!subscription) {
        subscription = await activeRegistration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        });
      }

      // Send the subscription to the backend
      await apiClient.post("/notifications/subscribe", subscription);
      return true;
    } catch (error) {
      console.error("Failed to subscribe to push notifications:", error);
      return false;
    }
  },

  /**
   * Unsubscribe user from web push and notify backend
   */
  async unsubscribeUserFromPush(): Promise<boolean> {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        return false;
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();

      if (subscription) {
        await subscription.unsubscribe();
        // Tell backend to remove subscription
        await apiClient.post("/notifications/unsubscribe", {
          endpoint: subscription.endpoint,
        });
      }

      return true;
    } catch (error) {
      console.error("Failed to unsubscribe from push notifications:", error);
      return false;
    }
  },
};

export default pushNotificationService;
