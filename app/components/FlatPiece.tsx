"use client";

/** Light SVG silhouettes for the 2D fallback and devices without WebGL. */
export function FlatPiece({ rank, sealed = false }: { rank?: number; sealed?: boolean }) {
  const hidden = sealed || rank === undefined;
  const officer = rank !== undefined && rank >= 4 && rank <= 6;
  const field = rank !== undefined && rank >= 7 && rank <= 9;
  const general = rank !== undefined && rank >= 10;
  const stars = general ? rank - 9 : 0;
  return <svg viewBox="0 0 64 64" aria-hidden="true" className="h-[88%] w-[88%] drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]">
    <path d="M11 54h42v5H11zM15 50h34v4H15z" fill={hidden ? "#7aa2ff" : "#c9a345"} />
    {hidden ? <>
      <path d="M15 49 19 25q2-9 13-10 11 1 13 10l4 24Z" fill="#1a1d24" stroke="#7aa2ff" strokeWidth="2" />
      <path d="M25 18q7-9 14 0l4 8H21Z" fill="#242a34" />
      <circle cx="32" cy="36" r="8" fill="#9d3432" stroke="#c65b4b" strokeWidth="2" />
      <path d="M29 35v-3a3 3 0 0 1 6 0v3m-7 0h8v7h-8z" fill="none" stroke="#efe6d2" strokeWidth="2" />
    </> : rank === 0 ? <>
      <path d="M31 12v39" stroke="#c9a345" strokeWidth="3" />
      <path d="M33 15q11-5 20 1-4 8 0 14-10-6-20-1Z" fill="#efe6d2" />
    </> : <>
      <path d={general ? "M20 49 17 29q2-8 15-8t15 8l-3 20Z" : field ? "M21 49 19 31q1-10 13-10t13 10l-2 18Z" : officer ? "M22 49 20 33q2-10 12-10t12 10l-2 16Z" : rank === 1 ? "M16 49 19 28q3-12 13-13 10 1 13 13l3 21Z" : "M22 49 23 34q2-8 9-8t9 8l1 15Z"} fill="#efe6d2" stroke="#c9a345" strokeWidth="1.5" />
      {rank === 1 && <><path d="M23 26q0-13 9-14 9 1 9 14Z" fill="#24262b" /><path d="M28 24h8" stroke="#ffd208" strokeWidth="2" /></>}
      {rank === 2 && <circle cx="32" cy="24" r="9" fill="#efe6d2" />}
      {rank === 3 && <><circle cx="32" cy="24" r="9" fill="#efe6d2" /><path d="M21 22h22" stroke="#c9a345" strokeWidth="4" /><path d="m28 36 4 3 4-3m-8 4 4 3 4-3m-8 4 4 3 4-3" fill="none" stroke="#8d6c22" strokeWidth="1.4" /></>}
      {officer && <><path d="m23 23 9-12 9 12Z" fill="#efe6d2" /><path d="M20 25h24" stroke="#c9a345" strokeWidth="3" />{Array.from({ length: rank! - 3 }, (_, i) => <path key={i} d={`M${27 + i * 5 - (rank! - 4) * 2.5} 34v7`} stroke="#8d6c22" strokeWidth="2" />)}</>}
      {field && <><path d="M21 20q11-17 22 0l-3 6H24Z" fill="#efe6d2" /><path d="m30 16 2-8 2 8" stroke="#c9a345" strokeWidth="3" />{Array.from({ length: rank === 9 ? 3 : rank! - 6 }, (_, i) => <ellipse key={i} cx={26 + i * 6} cy="38" rx="2" ry="4" transform={`rotate(35 ${26 + i * 6} 38)`} fill="#8d6c22" />)}</>}
      {general && <><path d="M20 23V13l5 4 7-9 7 9 5-4v10Z" fill="#c9a345" />{Array.from({ length: stars }, (_, i) => <circle key={i} cx={32 + (i - (stars - 1) / 2) * 5.5} cy="35" r="1.8" fill="#8d6c22" />)}</>}
    </>}
  </svg>;
}
