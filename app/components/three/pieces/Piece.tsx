"use client";

import { useMemo } from "react";
import { ExtrudeGeometry, Shape } from "three";
import { FlagPiece } from "./FlagPiece";
import { SealedPiece } from "./SealedPiece";
import { baseGeometry, contactGeometry, fieldGeometry, generalGeometry, officerGeometry, pawnGeometry, rimGeometry } from "./geometry";
import { brass, contact, dark, eye, ivory, slate, steel } from "./materials";

export type FigurineProps = { rank?: number; sealed?: boolean; selected?: boolean; enemy?: boolean; onClick?: () => void };

const starShape = new Shape();
for (let i = 0; i < 10; i++) {
  const a = Math.PI / 2 + i * Math.PI / 5;
  const r = i % 2 ? 0.023 : 0.049;
  const x = Math.cos(a) * r;
  const y = Math.sin(a) * r;
  if (i === 0) starShape.moveTo(x, y);
  else starShape.lineTo(x, y);
}
starShape.closePath();
const starGeometry = new ExtrudeGeometry(starShape, { depth: 0.008, bevelEnabled: false });

/** A single local figurine. The caller owns board position and orientation. */
export function Figurine({ rank, sealed = false, selected = false, enemy = false, onClick }: FigurineProps) {
  const skin = enemy ? slate : ivory;
  const body = rank === undefined ? null : rank < 4 ? pawnGeometry : rank < 7 ? officerGeometry : rank < 10 ? fieldGeometry : generalGeometry;
  const scale = rank !== undefined && rank >= 10 ? 1 + (rank - 10) * 0.1 : rank !== undefined && rank >= 4 ? 1 + (rank - 4) * 0.023 : 1;
  const crown = useMemo(() => rank !== undefined && rank >= 10 ? Array.from({ length: rank - 9 }, (_, i) => {
    const a = (i / (rank - 9)) * Math.PI * 2;
    return { x: Math.sin(a) * 0.155, z: Math.cos(a) * 0.155 };
  }) : [], [rank]);
  return <group onClick={onClick}>
    <mesh geometry={contactGeometry} material={contact} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} />
    {selected && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.013, 0]}>
      <ringGeometry args={[0.35, 0.42, 32]} />
      <meshBasicMaterial color="#ffd208" transparent opacity={0.75} />
    </mesh>}
    <group position={[0, selected ? 0.07 : 0, 0]} scale={scale}>
      <mesh geometry={baseGeometry} material={sealed ? dark : skin} castShadow receiveShadow />
      <mesh geometry={rimGeometry} material={sealed || enemy ? steel : brass} />
      {sealed || rank === undefined ? <SealedPiece /> : rank === 0 ? <FlagPiece /> : <>
        <mesh geometry={body!} material={skin} castShadow receiveShadow />
        {rank === 1 && <>
          <mesh position={[0, 0.63, 0.115]} material={dark}><sphereGeometry args={[0.11, 14, 10]} /></mesh>
          <mesh position={[0, 0.62, 0.213]} material={eye}><boxGeometry args={[0.09, 0.015, 0.012]} /></mesh>
          <mesh position={[0, 0.55, 0]} material={skin} rotation={[0, 0, Math.PI]}><coneGeometry args={[0.175, 0.34, 16]} /></mesh>
        </>}
        {rank === 2 && <mesh position={[0, 0.66, 0]} material={skin} castShadow><sphereGeometry args={[0.126, 16, 12]} /></mesh>}
        {rank === 3 && <>
          <mesh position={[0, 0.65, 0]} material={skin} castShadow><sphereGeometry args={[0.13, 16, 10]} /></mesh>
          <mesh position={[0, 0.655, 0]} material={brass}><cylinderGeometry args={[0.155, 0.155, 0.035, 18]} /></mesh>
          <Insignia rank={rank} />
        </>}
        {rank >= 4 && rank <= 6 && <>
          <mesh position={[0, 0.754, 0]} material={skin} castShadow><coneGeometry args={[0.145, 0.19, 16]} /></mesh>
          <mesh position={[0, 0.695, 0]} material={brass}><cylinderGeometry args={[0.18, 0.18, 0.025, 18]} /></mesh>
          <Insignia rank={rank} />
        </>}
        {rank >= 7 && rank <= 9 && <>
          <mesh position={[0, 0.785, 0]} material={skin} castShadow><sphereGeometry args={[0.15, 16, 10]} /></mesh>
          <mesh position={[0, 0.86, 0]} material={brass} rotation={[0, 0, -0.22]}><coneGeometry args={[0.053, 0.22, 10]} /></mesh>
          <Insignia rank={rank} />
        </>}
        {rank >= 10 && <>
          <mesh position={[0, 0.82, 0]} material={brass}><cylinderGeometry args={[0.16, 0.17, 0.1, 20]} /></mesh>
          {crown.map((p, i) => <mesh key={i} position={[p.x, 0.94, p.z]} material={brass} castShadow><coneGeometry args={[0.045, 0.22, 7]} /></mesh>)}
          <mesh position={[0, 0.82, 0.165]} material={dark}><boxGeometry args={[0.29, 0.075, 0.012]} /></mesh>
          <Insignia rank={rank} />
        </>}
      </>}
    </group>
  </group>;
}

function Insignia({ rank }: { rank: number }) {
  const count = rank === 3 ? 3 : rank <= 6 ? rank - 3 : rank <= 8 ? rank - 6 : rank === 9 ? 3 : rank - 9;
  const y = rank >= 10 ? 0.82 : rank >= 7 ? 0.47 : rank >= 4 ? 0.44 : 0.43;
  const z = rank >= 10 ? 0.174 : rank >= 7 ? 0.175 : 0.15;
  return <group position={[0, y, z]}>
    {rank < 10 && <mesh material={dark}><boxGeometry args={[0.245, 0.16, 0.025]} /></mesh>}
    {rank === 3 && [0, 1, 2].map((i) => <group key={i} position={[0, 0.05 - i * 0.045, 0.02]}>
      <mesh position={[-0.027, 0, 0]} rotation={[0, 0, -0.5]} material={brass}><boxGeometry args={[0.065, 0.012, 0.008]} /></mesh>
      <mesh position={[0.027, 0, 0]} rotation={[0, 0, 0.5]} material={brass}><boxGeometry args={[0.065, 0.012, 0.008]} /></mesh>
    </group>)}
    {rank >= 4 && rank <= 6 && Array.from({ length: count }, (_, i) => <mesh key={i} position={[(i - (count - 1) / 2) * 0.065, 0, 0.02]} material={brass}><boxGeometry args={[0.025, 0.095, 0.008]} /></mesh>)}
    {rank >= 7 && rank <= 8 && Array.from({ length: count }, (_, i) => <mesh key={i} position={[(i - (count - 1) / 2) * 0.09, 0, 0.02]} rotation={[0, 0, 0.5]} material={brass}><sphereGeometry args={[0.033, 9, 6]} /></mesh>)}
    {rank === 9 && <>
      <mesh position={[0, 0, 0.02]} material={brass}><sphereGeometry args={[0.036, 9, 6]} /></mesh>
      <mesh position={[-0.065, 0.01, 0.02]} rotation={[0, 0, -0.5]} material={brass}><coneGeometry args={[0.025, 0.13, 6]} /></mesh>
      <mesh position={[0.065, 0.01, 0.02]} rotation={[0, 0, 0.5]} material={brass}><coneGeometry args={[0.025, 0.13, 6]} /></mesh>
    </>}
    {rank >= 10 && Array.from({ length: count }, (_, i) => <mesh key={i} geometry={starGeometry} material={brass} position={[(i - (count - 1) / 2) * 0.054, 0, 0.02]} scale={0.65} />)}
  </group>;
}
