"use client";

import { motion } from "motion/react";
import clsx from "clsx";
import { COLS, ROWS, rankShort, rankName } from "@/lib/game";

export type Tile =
  | { kind: "mine"; piece: number; rank?: number }
  | { kind: "enemy"; piece: number; note?: number; revealed?: number };

export function Board(props: {
  tiles: Record<number, Tile>;
  /** 0 = you play from the bottom with rows 0..2; 1 = flipped. */
  perspective: 0 | 1;
  selected?: number | null;
  targets?: Set<number>;
  flash?: Set<number>;
  homeRows?: Set<number>;
  onSquare?: (sq: number) => void;
  disabled?: boolean;
}) {
  const { tiles, perspective, selected, targets, flash, homeRows, onSquare, disabled } = props;
  const rows = Array.from({ length: ROWS }, (_, i) => (perspective === 0 ? ROWS - 1 - i : i));
  return (
    <div
      className="board-grid grid w-full select-none gap-1 rounded-xl border border-line p-1.5 sm:gap-1.5 sm:p-2"
      style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
      role="grid"
      aria-label="Battlefield"
    >
      {rows.flatMap((r) =>
        Array.from({ length: COLS }, (_, c) => {
          const s = r * COLS + c;
          const t = tiles[s];
          const isTarget = targets?.has(s);
          const noMan = r === 3 || r === 4;
          return (
            <button
              key={s}
              type="button"
              role="gridcell"
              disabled={disabled}
              onClick={() => onSquare?.(s)}
              aria-label={describe(s, t)}
              className={clsx(
                "relative aspect-square rounded-[7px] outline-none transition focus-visible:ring-2 focus-visible:ring-brass",
                noMan ? "no-man bg-white/[0.015]" : "bg-white/[0.03]",
                homeRows?.has(s) && !t && "bg-brass/[0.06] ring-1 ring-inset ring-brass/15",
                isTarget && "ring-2 ring-inset ring-brass/70",
                !disabled && onSquare && "cursor-pointer hover:bg-white/[0.07]",
              )}
            >
              {isTarget && !t && <span className="absolute inset-0 m-auto h-2 w-2 rounded-full bg-brass/70" />}
              {t && <Piece tile={t} selected={selected === s} attackable={isTarget} flash={flash?.has(s)} />}
            </button>
          );
        }),
      )}
    </div>
  );
}

function Piece({ tile, selected, attackable, flash }: { tile: Tile; selected?: boolean; attackable?: boolean; flash?: boolean }) {
  if (tile.kind === "mine") {
    const known = tile.rank !== undefined;
    return (
      <motion.div
        layoutId={`p-${tile.piece}`}
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
        className={clsx(
          "absolute inset-[3px] grid place-items-center rounded-md border text-center font-bold leading-none shadow-sm",
          selected
            ? "z-10 scale-[1.06] border-brass bg-brass text-ink shadow-brass/40"
            : "border-brass/45 bg-gradient-to-br from-[#40371a] to-[#211d0c] text-brass",
          tile.rank === 0 && !selected && "border-brass bg-gradient-to-br from-[#5b4b0e] to-[#2b2409]",
          flash && "animate-pulse ring-2 ring-brass",
        )}
      >
        <span className="text-[clamp(7px,1.6vw,12px)] tracking-tight">{known ? rankShort(tile.rank!) : "•••"}</span>
      </motion.div>
    );
  }
  const shown = tile.revealed ?? tile.note;
  return (
    <motion.div
      layoutId={`p-${tile.piece}`}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      className={clsx(
        "absolute inset-[3px] grid place-items-center rounded-md border font-bold leading-none",
        tile.revealed !== undefined
          ? "border-steel bg-[#22304f] text-text"
          : "border-steel/40 bg-gradient-to-br from-[#26324d] to-[#161d2e] text-steel/80",
        attackable && "ring-2 ring-loss/80",
        flash && "animate-pulse ring-2 ring-steel",
      )}
    >
      {shown !== undefined ? (
        <span className={clsx("text-[clamp(7px,1.6vw,12px)]", tile.revealed === undefined && "italic opacity-70")}>
          {rankShort(shown)}
          {tile.revealed === undefined && "?"}
        </span>
      ) : (
        <span className="text-[clamp(9px,1.8vw,14px)]">?</span>
      )}
    </motion.div>
  );
}

function describe(s: number, t?: Tile) {
  const pos = `row ${Math.floor(s / COLS) + 1}, column ${(s % COLS) + 1}`;
  if (!t) return `Empty square, ${pos}`;
  if (t.kind === "mine") return `Your ${t.rank !== undefined ? rankName(t.rank) : "piece"}, ${pos}`;
  return `Enemy piece${t.revealed !== undefined ? ` (${rankName(t.revealed)})` : ""}, ${pos}`;
}
