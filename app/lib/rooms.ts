/**
 * Friend rooms that were never joined. The contract has no "delete", and nothing is staked, so
 * closing a room is a local choice: it is hidden from your lobby. Open rooms also expire from the
 * public list after ROOM_TTL so stale invites don't clutter it for everyone.
 */
const KEY = "spies.closedRooms";
export const ROOM_TTL = 30 * 60; // seconds

export function closedRooms(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}

export function closeRoom(id: string) {
  const s = closedRooms();
  s.add(id);
  localStorage.setItem(KEY, JSON.stringify([...s]));
}

/** Whether an open (lobby-phase) room should still be listed. */
export function roomListed(id: string, lastActionAt: number, now = Date.now() / 1000, closed = closedRooms()) {
  return !closed.has(id) && now - lastActionAt < ROOM_TTL;
}
