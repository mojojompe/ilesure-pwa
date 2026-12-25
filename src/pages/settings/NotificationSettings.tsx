import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { MobileHeader } from '../../components/layout/MobileHeader';
import { clsx } from 'clsx';
import notificationService from '../../api/notificationService';
import { customAlert } from '../../stores/alertStore';
import { getApiErrorMessage, apiClient } from '../../api/client';

import { pushNotificationService } from '../../api/pushNotificationService';
import { isPushOptedOutOnDevice, isPushSupported, setPushOptedOutOnDevice } from '../../utils/pushSupport';

const NOTIFICATION_SETTINGS = [
  { id: 'bookings', title: 'Booking Updates', description: 'Get notified about booking status changes', hasSwitch: true },
  { id: 'messages', title: 'New Messages', description: 'Receive alerts when you get new messages', hasSwitch: true },
  { id: 'listings', title: 'New Listings & Updates', description: 'Instant alerts for new verified listings in your area', hasSwitch: true },
  { id: 'matches', title: 'Roommate Matches', description: 'Alerts about new roommate compatibility', hasSwitch: true },
  { id: 'security', title: 'Account Security', description: 'Alerts for verifications, suspensions, and KYC', hasSwitch: true },
  { id: 'reminders', title: 'Payment Reminders', description: 'Reminders for upcoming payments', hasSwitch: true },
];

const PUSH_NOTIFICATIONS = [
  { id: 'push', title: 'Push Notifications', description: 'Receive notifications on your device', hasSwitch: true },
  { id: 'email', title: 'Email Notifications', description: 'Receive notifications via email', hasSwitch: true },
];

const DEFAULTS: Record<string, boolean> = {
  bookings: true,
  messages: true,
  listings: true,
  matches: true,
  security: true,
  reminders: true,
  // Shown only until the real state loads; the switch then reflects this device's subscription.
  push: false,
  email: true,
};

/** The categories "Reset to Default" restores. Delivery methods are left as the user set them. */
const CATEGORY_IDS = NOTIFICATION_SETTINGS.map((item) => item.id);

export function NotificationSettings() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<Record<string, boolean>>(DEFAULTS);
  /** Notifications are blocked for this app in the phone or browser settings. */
  const [pushBlocked, setPushBlocked] = useState(false);
  const pushSupported = isPushSupported();

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await notificationService.getSettings();
        // The switch shows what this device actually does: on only when it holds a push
        // subscription and push has not been switched off here.
        const pushStatus =
          !isPushOptedOutOnDevice() &&
          'Notification' in window &&
          Notification.permission === 'granted' &&
          (await pushNotificationService.hasSubscription());
        setPushBlocked('Notification' in window && Notification.permission === 'denied');

        setSettings(prev => ({ ...prev, ...(response.data || {}), push: pushStatus }));
      } catch (error: any) {
        customAlert(getApiErrorMessage(error, 'Failed to load settings'), 'Error', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const toggleSetting = async (id: string) => {
    const newValue = !settings[id];
    const changes: Record<string, boolean> = { [id]: newValue };

    // Push is a device permission plus a subscription, not only a saved preference.
    if (id === 'push') {
      if (newValue) {
        const permission = await pushNotificationService.requestPermission();
        if (permission !== 'granted') {
          setPushBlocked(permission === 'denied');
          customAlert(
            'Notifications are blocked for iléSure on this device. Allow them in your phone or browser settings, then switch this on again.',
            'Notifications blocked',
            'warning'
          );
          return;
        }
        setPushBlocked(false);
        const success = await pushNotificationService.subscribeUserToPush();
        if (!success) {
          customAlert('We could not turn on push notifications. Check your connection and try again.', 'Error', 'error');
          return;
        }
      } else {
        const success = await pushNotificationService.unsubscribeUserFromPush();
        if (!success) {
          console.warn('Failed to unsubscribe from push');
        }
      }
      // Push is a per-device choice: remembered on this device so the app never switches it
      // back on by itself, and other devices on the same account keep their own setting.
      // Nothing is saved to the account for it.
      setPushOptedOutOnDevice(!newValue);
      setSettings({ ...settings, push: newValue });
      return;
    }

    const previous = settings;
    setSettings({ ...settings, [id]: newValue });
    try {
      // Send only what changed: the server merges per key.
      await notificationService.updateSettings(changes);
    } catch (error: any) {
      setSettings(previous); // Revert on failure
      customAlert('Failed to update setting', 'Error', 'error');
    }
  };

  const handleReset = async () => {
    const changes: Record<string, boolean> = {};
    for (const id of CATEGORY_IDS) changes[id] = DEFAULTS[id];
    const previous = settings;
    setSettings({ ...settings, ...changes });
    try {
      await notificationService.updateSettings(changes);
    } catch (error: any) {
      setSettings(previous);
      customAlert('Failed to reset settings', 'Error', 'error');
    }
  };

  if (loading) {
    return (
      <AppShell hideTabBar>
        <div className="flex flex-col h-full items-center justify-center bg-background">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell hideTabBar>
      <div className="flex flex-col h-full bg-background relative">
        <MobileHeader title="Notification Settings" onBack={() => navigate(-1)} />
        
        <div className="flex-1 overflow-y-auto px-4 pb-12">
          
          <h3 className="text-xs font-bold tracking-wide text-textTertiary mb-2 mt-6 uppercase">
            NOTIFICATION TYPES
          </h3>
          <div className="bg-surface rounded-2xl border border-border overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.04)] mb-6">
            {NOTIFICATION_SETTINGS.map((item, idx) => (
              <div 
                key={item.id} 
                className={clsx(
                  "flex justify-between items-center px-4 py-4",
                  idx < NOTIFICATION_SETTINGS.length - 1 && "border-b border-borderLight"
                )}
              >
                <div className="flex-1 mr-4">
                  <h4 className="text-[15px] font-semibold text-textPrimary mb-0.5">{item.title}</h4>
                  <p className="text-sm text-textSecondary leading-snug">{item.description}</p>
                </div>
                {item.hasSwitch && (
                  <button 
                    role="switch"
                    aria-checked={!!settings[item.id]}
                    aria-label={item.title}
                    className={clsx(
                      "w-12 h-6 rounded-full flex items-center p-0.5 transition-colors duration-300 shrink-0",
                      settings[item.id] ? "bg-accent" : "bg-border"
                    )}
                    onClick={() => toggleSetting(item.id)}
                  >
                    <div className={clsx(
                      "w-5 h-5 bg-surface rounded-full shadow-sm transition-transform duration-300",
                      settings[item.id] ? "translate-x-6" : ""
                    )} />
                  </button>
                )}
              </div>
            ))}
          </div>

          <h3 className="text-xs font-bold tracking-wide text-textTertiary mb-2 mt-4 uppercase">
            DELIVERY METHODS
          </h3>
          <div className="bg-surface rounded-2xl border border-border overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
            {PUSH_NOTIFICATIONS.map((item, idx) => (
              <div 
                key={item.id} 
                className={clsx(
                  "flex justify-between items-center px-4 py-4",
                  idx < PUSH_NOTIFICATIONS.length - 1 && "border-b border-borderLight"
                )}
              >
                <div className="flex-1 mr-4">
                  <h4 className="text-[15px] font-semibold text-textPrimary mb-0.5">{item.title}</h4>
                  <p className="text-sm text-textSecondary leading-snug">
                    {item.id === 'push' && !pushSupported
                      ? 'This browser cannot receive push notifications. Install the app to your home screen to get them.'
                      : item.id === 'push' && pushBlocked
                        ? 'Blocked for iléSure on this device. Allow notifications in your phone or browser settings, then switch this on.'
                        : item.description}
                  </p>
                </div>
                {item.hasSwitch && (
                  <button 
                    role="switch"
                    aria-checked={!!settings[item.id]}
                    aria-label={item.title}
                    disabled={item.id === 'push' && !pushSupported}
                    className={clsx(
                      "w-12 h-6 rounded-full flex items-center p-0.5 transition-colors duration-300 shrink-0 disabled:opacity-50",
                      settings[item.id] ? "bg-accent" : "bg-border"
                    )}
                    onClick={() => toggleSetting(item.id)}
                  >
                    <div className={clsx(
                      "w-5 h-5 bg-surface rounded-full shadow-sm transition-transform duration-300",
                      settings[item.id] ? "translate-x-6" : ""
                    )} />
                  </button>
                )}
              </div>
            ))}
          </div>

          {settings.push && (
            <div className="mt-4">
              <button
                onClick={async () => {
                  try {
                    const res = await apiClient.post<{ success: boolean; message: string }>('/notifications/test-push');
                    customAlert(res.data?.message || 'Test push sent!', 'Test Notification', 'success');
                  } catch (err: any) {
                    customAlert(getApiErrorMessage(err, 'Failed to trigger test push'), 'Test Failed', 'error');
                  }
                }}
                className="w-full py-3 px-4 rounded-xl bg-surface border border-border text-sm font-bold text-textPrimary hover:bg-surfaceLight active:scale-98 transition-all flex items-center justify-center gap-2 shadow-xs"
              >
                <span>🔔 Send Test Notification</span>
              </button>
            </div>
          )}

          <button 
            onClick={handleReset}
            className="w-full text-center py-6 mt-4 active:opacity-70 transition-opacity"
          >
            <span className="text-[15px] font-bold text-error">Reset to Default</span>
          </button>
          
        </div>
      </div>
    </AppShell>
  );
}
