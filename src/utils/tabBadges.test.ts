import { describe, it, expect } from 'vitest';
import { formatBadgeCount, moreHasUnread, tabUnreadCount } from './tabBadges';

describe('tabUnreadCount', () => {
  it('gives the notifications count to the Notifications tab and the chats count to Chats', () => {
    const counts = { notifications: 4, chats: 2 };
    expect(tabUnreadCount('/notifications', counts)).toBe(4);
    expect(tabUnreadCount('/chats', counts)).toBe(2);
  });

  it('is 0 for tabs that carry no badge', () => {
    expect(tabUnreadCount('/profile', { notifications: 4, chats: 2 })).toBe(0);
    expect(tabUnreadCount('/discover', { notifications: 4, chats: 2 })).toBe(0);
  });

  it('never returns a negative or non-numeric count', () => {
    expect(tabUnreadCount('/notifications', { notifications: -3, chats: 0 })).toBe(0);
    expect(tabUnreadCount('/notifications', { notifications: NaN, chats: 0 })).toBe(0);
  });
});

describe('formatBadgeCount', () => {
  it('shows nothing at zero', () => {
    expect(formatBadgeCount(0)).toBeNull();
  });

  it('shows the number up to 99', () => {
    expect(formatBadgeCount(1)).toBe('1');
    expect(formatBadgeCount(99)).toBe('99');
  });

  it('caps at 99+', () => {
    expect(formatBadgeCount(100)).toBe('99+');
    expect(formatBadgeCount(1234)).toBe('99+');
  });
});

describe('moreHasUnread', () => {
  const studentMore = ['/chats', '/my-apartments', '/notifications', '/profile'];
  const individualMore = ['/my-apartments', '/notifications', '/profile'];

  it('is false when nothing is unread', () => {
    expect(moreHasUnread(studentMore, { notifications: 0, chats: 0 })).toBe(false);
  });

  it('is true when there are unread notifications', () => {
    expect(moreHasUnread(individualMore, { notifications: 1, chats: 0 })).toBe(true);
  });

  it('counts unread chats only when Chats sits under More', () => {
    expect(moreHasUnread(studentMore, { notifications: 0, chats: 3 })).toBe(true);
    expect(moreHasUnread(individualMore, { notifications: 0, chats: 3 })).toBe(false);
  });
});
