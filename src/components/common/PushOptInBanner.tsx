import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Notification03Icon, Cancel01Icon } from "@hugeicons/react";
import { pushNotificationService } from "../../api/pushNotificationService";
import notificationService from "../../api/notificationService";
import { useAuthStore } from "../../stores/authStore";

const DISMISS_KEY = "ilesure_push_prompt_dismissed_at";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const PushOptInBanner: React.FC = () => {
  const { isAuthenticated } = useAuthStore();
  const [visible, setVisible] = useState(false);
  const [subscribing, setSubscribing] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (
      !("Notification" in window) ||
      !("PushManager" in window) ||
      !("serviceWorker" in navigator)
    )
      return;

    let cancelled = false;
    void pushNotificationService
      .hasActiveSubscription()
      .then((hasSubscription) => {
        if (cancelled) return;
        const shouldPrompt =
          Notification.permission === "default" ||
          (Notification.permission === "granted" && !hasSubscription);
        if (shouldPrompt) {
          const dismissed = localStorage.getItem(DISMISS_KEY);
          if (!dismissed || Date.now() - Number(dismissed) > SEVEN_DAYS_MS)
            setVisible(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const handleEnable = async () => {
    try {
      setSubscribing(true);
      const perm = await pushNotificationService.requestPermission();
      if (perm === "granted") {
        const ok = await pushNotificationService.subscribeUserToPush();
        if (ok) {
          try {
            await notificationService.updateSettings({ push: true });
          } catch {
            // ignore
          }
        }
      }
    } finally {
      setSubscribing(false);
      setVisible(false);
    }
  };

  const handleDismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className="w-full px-5 mb-3"
      >
        <div className="w-full rounded-[20px] bg-gradient-to-r from-[#FFF8E7] to-[#FFFDF7] border border-[#E1AD01]/30 p-3.5 shadow-sm flex items-center justify-between gap-3">
          <div className="w-9 h-9 rounded-full bg-[#E1AD01]/20 flex items-center justify-center text-[#3E1F0A] shrink-0">
            <Notification03Icon size={18} />
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-[#3E1F0A] leading-tight">
              Get notified of new listings & chats
            </p>
            <p className="text-[11px] text-[#6B4F3A] mt-0.5 leading-tight">
              Turn on push notifications to never miss an update.
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleEnable}
              disabled={subscribing}
              className="px-3 py-1.5 rounded-full bg-[#3E1F0A] text-[#FAF1CC] text-xs font-bold active:scale-95 transition-transform shadow-xs disabled:opacity-50"
            >
              {subscribing ? "Enabling..." : "Enable"}
            </button>
            <button
              onClick={handleDismiss}
              className="w-7 h-7 rounded-full flex items-center justify-center text-[#6B4F3A]/70 hover:text-[#3E1F0A] active:scale-90"
              title="Dismiss"
            >
              <Cancel01Icon size={15} />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
