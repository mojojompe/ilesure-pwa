import { describe, it, expect, vi, beforeEach } from 'vitest';

// The real services pull in the API client (axios, localStorage); the store only needs these two calls.
vi.mock('../api/notificationService', () => ({
  notificationService: { getUnreadCount: vi.fn() },
}));
vi.mock('../api/chatService', () => ({
  chatService: { getConversations: vi.fn() },
}));

import { notificationService } from '../api/notificationService';
import { chatService } from '../api/chatService';
import { useUnreadStore } from './unreadStore';

const getUnreadCount = vi.mocked(notificationService.getUnreadCount);
const getConversations = vi.mocked(chatService.getConversations);

const chats = (...unread: number[]) =>
  ({ data: { chats: unread.map((unreadCount, i) => ({ id: String(i), unreadCount })) } }) as any;

beforeEach(() => {
  vi.clearAllMocks();
  useUnreadStore.getState().clear();
});

describe('useUnreadStore.refresh', () => {
  it('reads the notification count and counts conversations with unread messages', async () => {
    getUnreadCount.mockResolvedValue(7);
    getConversations.mockResolvedValue(chats(0, 3, 1));

    await useUnreadStore.getState().refresh({ force: true });

    expect(useUnreadStore.getState().notifications).toBe(7);
    expect(useUnreadStore.getState().chats).toBe(2);
  });

  it('keeps the last known values when a request fails', async () => {
    getUnreadCount.mockResolvedValue(5);
    getConversations.mockResolvedValue(chats(2));
    await useUnreadStore.getState().refresh({ force: true });

    getUnreadCount.mockRejectedValue(new Error('offline'));
    getConversations.mockRejectedValue(new Error('offline'));
    await useUnreadStore.getState().refresh({ force: true });

    expect(useUnreadStore.getState().notifications).toBe(5);
    expect(useUnreadStore.getState().chats).toBe(1);
  });

  it('updates one count when only the other request fails', async () => {
    getUnreadCount.mockRejectedValue(new Error('offline'));
    getConversations.mockResolvedValue(chats(1, 1));

    await useUnreadStore.getState().refresh({ force: true });

    expect(useUnreadStore.getState().notifications).toBe(0);
    expect(useUnreadStore.getState().chats).toBe(2);
  });

  it('skips a non-forced refresh while the counts are still fresh', async () => {
    getUnreadCount.mockResolvedValue(1);
    getConversations.mockResolvedValue(chats());
    await useUnreadStore.getState().refresh({ force: true });

    await useUnreadStore.getState().refresh();

    expect(getUnreadCount).toHaveBeenCalledTimes(1);
  });

  it('runs once more after an in-flight request when a forced refresh arrives meanwhile', async () => {
    let release!: (count: number) => void;
    getUnreadCount.mockReturnValueOnce(new Promise<number>((resolve) => (release = resolve)));
    getUnreadCount.mockResolvedValue(9);
    getConversations.mockResolvedValue(chats());

    const first = useUnreadStore.getState().refresh({ force: true });
    void useUnreadStore.getState().refresh({ force: true });
    release(2);
    await first;
    await vi.waitFor(() => expect(useUnreadStore.getState().notifications).toBe(9));

    expect(getUnreadCount).toHaveBeenCalledTimes(2);
  });

  it('ignores a response that lands after clear() (logout)', async () => {
    let release!: (count: number) => void;
    getUnreadCount.mockReturnValueOnce(new Promise<number>((resolve) => (release = resolve)));
    getConversations.mockResolvedValue(chats(4));

    const pending = useUnreadStore.getState().refresh({ force: true });
    useUnreadStore.getState().clear();
    release(12);
    await pending;

    expect(useUnreadStore.getState().notifications).toBe(0);
    expect(useUnreadStore.getState().chats).toBe(0);
  });
});

describe('useUnreadStore local changes', () => {
  it('adjusts the notification count and never goes below zero', () => {
    useUnreadStore.getState().setNotifications(2);
    useUnreadStore.getState().adjustNotifications(-1);
    expect(useUnreadStore.getState().notifications).toBe(1);

    useUnreadStore.getState().adjustNotifications(-5);
    expect(useUnreadStore.getState().notifications).toBe(0);
  });

  it('ignores a count that is not a non-negative number', () => {
    useUnreadStore.getState().setNotifications(3);
    useUnreadStore.getState().setNotifications(-1);
    useUnreadStore.getState().setNotifications(NaN);
    expect(useUnreadStore.getState().notifications).toBe(3);
  });
});
