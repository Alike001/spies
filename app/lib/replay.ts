/**
 * Rebuilds a finished game move by move from chain data alone: the final piece squares (getPieces)
 * and the Moved / BattleResolved log. Undoing every move from the final squares gives the opening
 * position; replaying forward with each signed verdict gives every frame in between.
 */
import { Verdict } from "./game";

export type ReplayMove = { side: 0 | 1; piece: number; from: number; to: number; verdict?: number; tx?: string };
export type ReplayFrame = {
  /** Square of every piece still on the board after this frame, keyed by piece index. */
  squares: Record<number, number>;
  /** The move that produced this frame (undefined for the opening position). */
  move?: ReplayMove;
  /** Pieces that fell in this frame. */
  fell: number[];
};

export function buildReplay(finalSquares: number[], moves: ReplayMove[]): ReplayFrame[] {
  const start = [...finalSquares];
  for (let i = moves.length - 1; i >= 0; i--) start[moves[i].piece] = moves[i].from;

  const squares: Record<number, number> = {};
  start.forEach((sq, piece) => (squares[piece] = sq));
  const frames: ReplayFrame[] = [{ squares: { ...squares }, fell: [] }];

  for (const move of moves) {
    const defender = Object.keys(squares).map(Number).find((p) => p !== move.piece && squares[p] === move.to);
    const fell: number[] = [];
    if (defender === undefined) {
      squares[move.piece] = move.to;
    } else {
      const v = move.verdict;
      if (v === Verdict.AttackerWins || v === Verdict.FlagCaptured) {
        delete squares[defender];
        squares[move.piece] = move.to;
        fell.push(defender);
      } else if (v === Verdict.DefenderWins || v === Verdict.AttackerFlagLost) {
        delete squares[move.piece];
        fell.push(move.piece);
      } else if (v === Verdict.BothFall) {
        delete squares[move.piece];
        delete squares[defender];
        fell.push(move.piece, defender);
      }
      // No verdict yet (game ended mid-battle): both pieces stay where they were.
    }
    frames.push({ squares: { ...squares }, move, fell });
  }
  return frames;
}
