/** Unread counts the tab bar can show. */
export interface UnreadCounts {
  notifications: number;
  chats: number;
}

/** Which unread count belongs to which tab. Tabs not listed here never show a badge. */
const COUNT_BY_PATH: Record<string, keyof UnreadCounts> = {
  '/notifications': 'notifications',
  '/chats': 'chats',
};

/** Unread count for one tab, 0 when the tab has none or does not carry a badge. */
export function tabUnreadCount(path: string, counts: UnreadCounts): number {
  const key = COUNT_BY_PATH[path];
  if (!key) return 0;
  const value = counts[key];
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/** Text for a count pill: nothing at 0, capped at "99+". */
export function formatBadgeCount(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  return count > 99 ? '99+' : String(Math.floor(count));
}

/** True when any tab tucked under "More" has something unread, so More shows a dot. */
export function moreHasUnread(morePaths: string[], counts: UnreadCounts): boolean {
  return morePaths.some((path) => tabUnreadCount(path, counts) > 0);
}
