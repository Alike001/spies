"use client";
/** Your own ranks, remembered in this browser after you seal them (they are also decryptable from chain). */
const k = (game: string, owner: string) => `spies.army.${game}.${owner.toLowerCase()}`;
export function loadArmy(game: string, owner: string): Record<number, number> {
  try {
    return JSON.parse(localStorage.getItem(k(game, owner)) || "{}");
  } catch {
    return {};
  }
}
export function saveArmy(game: string, owner: string, ranks: Record<number, number>) {
  localStorage.setItem(k(game, owner), JSON.stringify(ranks));
}
