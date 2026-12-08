"use client";
/** Private guess tags on enemy pieces. Stored only in this browser: your deductions are your own. */
const k = (game: string, owner: string) => `spies.notes.${game}.${owner.toLowerCase()}`;
export function loadNotes(game: string, owner: string): Record<number, number> {
  try {
    return JSON.parse(localStorage.getItem(k(game, owner)) || "{}");
  } catch {
    return {};
  }
}
export function saveNotes(game: string, owner: string, notes: Record<number, number>) {
  localStorage.setItem(k(game, owner), JSON.stringify(notes));
}
