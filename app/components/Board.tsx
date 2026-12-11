"use client";

import { motion } from "motion/react";
import clsx from "clsx";
import { COLS, ROWS, rankShort, rankName } from "@/lib/game";
import { FlatPiece } from "./FlatPiece";

export type Tile =
  | { kind: "mine"; piece: number; rank?: number }
  | { kind: "enemy"; piece: number; note?: number; revealed?: number; /** What signed verdicts prove, e.g. "MAJ+ / SPY". */ intel?: string };

export type BoardProps = {
  tiles: Record<number, Tile>;
  /** 0 = you play from the bottom with rows 0..2; 1 = flipped. */
  perspective: 0 | 1;
  selected?: number | null;
  targets?: Set<number>;
  flash?: Set<number>;
  homeRows?: Set<number>;
  /** [from, to] of the most recent move, highlighted like a chess board. */
  lastMove?: number[] | null;
  /** Show rank labels on known pieces. */
  showRanks?: boolean;
  onSquare?: (sq: number) => void;
  disabled?: boolean;
};

export function Board(props: BoardProps) {
  const { tiles, perspective, selected, targets, flash, homeRows, onSquare, disabled, lastMove } = props;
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
                lastMove?.includes(s) && "bg-brass/[0.14]",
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
    return (
      <motion.div
        layoutId={`p-${tile.piece}`}
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
        className={clsx(
          "absolute inset-[3px] grid place-items-center rounded-md border text-center font-bold leading-none shadow-sm",
          selected
            ? "z-10 scale-[1.06] border-brass bg-[#453c29] shadow-brass/40"
            : "border-brass/45 bg-[#2e2921] text-brass",
          tile.rank === 0 && !selected && "border-brass bg-[#3a3220]",
          flash && "animate-pulse ring-2 ring-brass",
        )}
      >
        <FlatPiece rank={tile.rank} />
      </motion.div>
    );
  }
  return (
    <motion.div
      layoutId={`p-${tile.piece}`}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      className={clsx(
        "absolute inset-[3px] grid place-items-center rounded-md border font-bold leading-none",
        tile.revealed !== undefined
          ? "border-steel bg-[#22304f] text-text"
          : "border-steel/40 bg-[#1c232f] text-steel/80",
        attackable && "ring-2 ring-loss/80",
        flash && "animate-pulse ring-2 ring-steel",
      )}
    >
      <FlatPiece rank={tile.revealed} sealed={tile.revealed === undefined} />
      {tile.revealed === undefined && tile.note === undefined && tile.intel && <span className="absolute -right-1 -top-1 whitespace-nowrap rounded-sm border border-steel/70 bg-[#16203a] px-0.5 text-[7px] text-[#cfe0ff]">{tile.intel}</span>}
      {tile.revealed === undefined && tile.note !== undefined && <span className="absolute -right-1 -top-1 rounded-sm border border-[#b7a37a] bg-[#e8d7af] px-0.5 text-[7px] text-[#3b3326]">{rankShort(tile.note)}?</span>}
    </motion.div>
  );
}

function describe(s: number, t?: Tile) {
  const pos = `row ${Math.floor(s / COLS) + 1}, column ${(s % COLS) + 1}`;
  if (!t) return `Empty square, ${pos}`;
  if (t.kind === "mine") return `Your ${t.rank !== undefined ? rankName(t.rank) : "piece"}, ${pos}`;
  return `Enemy piece${t.revealed !== undefined ? ` (${rankName(t.revealed)})` : ""}, ${pos}`;
}
