import { create } from 'zustand';
import { notificationService } from '../api/notificationService';
import { chatService } from '../api/chatService';

/**
 * Unread counts shown on the tab bar and the Notifications page.
 *
 * `notifications` is the server's count of unread in-app notifications (not limited to the
 * page of 20 the Notifications screen loads). `chats` is how many conversations have unread
 * messages, the same measure the Discover header uses.
 */
interface UnreadState {
  notifications: number;
  chats: number;
  /**
   * Re-read both counts from the server. A failed request keeps the last known value.
   * Without `force`, a refresh is skipped when the counts are fresher than STALE_MS.
   */
  refresh: (options?: { force?: boolean }) => Promise<void>;
  setNotifications: (count: number) => void;
  /** Apply a local change (for example -1 after marking one as read). Never goes below 0. */
  adjustNotifications: (delta: number) => void;
  /** Forget everything, on logout. Also discards any refresh still in flight. */
  clear: () => void;
}

/** How long counts are considered fresh for non-forced refreshes (tab navigation). */
export const STALE_MS = 5000;

let inFlight: Promise<void> | null = null;
let rerunRequested = false;
let lastRefreshedAt = 0;
/** Bumped by clear() so a response that arrives after logout is ignored. */
let generation = 0;

const toCount = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;

export const useUnreadStore = create<UnreadState>((set, get) => ({
  notifications: 0,
  chats: 0,

  refresh: async (options) => {
    const force = options?.force === true;
    if (inFlight) {
      // Something changed while a request was out: run once more when it lands.
      if (force) rerunRequested = true;
      return inFlight;
    }
    if (!force && Date.now() - lastRefreshedAt < STALE_MS) return;

    const startedIn = generation;
    inFlight = (async () => {
      const [notifications, conversations] = await Promise.allSettled([
        notificationService.getUnreadCount(),
        chatService.getConversations(),
      ]);
      if (startedIn !== generation) return;

      const next: Partial<Pick<UnreadState, 'notifications' | 'chats'>> = {};
      if (notifications.status === 'fulfilled') {
        const count = toCount(notifications.value);
        if (count !== null) next.notifications = count;
      }
      if (conversations.status === 'fulfilled') {
        const chats = conversations.value?.data?.chats;
        if (Array.isArray(chats)) {
          next.chats = chats.filter((chat: any) => Number(chat?.unreadCount) > 0).length;
        }
      }
      set(next);
      lastRefreshedAt = Date.now();
    })().finally(() => {
      inFlight = null;
      if (rerunRequested) {
        rerunRequested = false;
        void get().refresh({ force: true });
      }
    });
    return inFlight;
  },

  setNotifications: (count) => {
    const safe = toCount(count);
    if (safe !== null) set({ notifications: safe });
  },

  adjustNotifications: (delta) => {
    set((state) => ({ notifications: Math.max(0, state.notifications + delta) }));
  },

  clear: () => {
    generation += 1;
    rerunRequested = false;
    lastRefreshedAt = 0;
    set({ notifications: 0, chats: 0 });
  },
}));
