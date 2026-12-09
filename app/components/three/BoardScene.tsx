"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls, RoundedBox } from "@react-three/drei";
import { Group, MeshStandardMaterial } from "three";
import { COLS, ROWS, rankShort } from "@/lib/game";
import type { BoardProps, Tile } from "@/components/Board";
import { Figurine } from "./pieces";

const squareMaterials = [
  new MeshStandardMaterial({ color: "#30353c", roughness: 0.85 }),
  new MeshStandardMaterial({ color: "#252a31", roughness: 0.85 }),
  new MeshStandardMaterial({ color: "#1d232a", roughness: 0.94 }),
];
const glow = new MeshStandardMaterial({ color: "#b39305", emissive: "#a48100", emissiveIntensity: 0.65, roughness: 0.55 });
const danger = new MeshStandardMaterial({ color: "#843e42", emissive: "#7a1c28", emissiveIntensity: 0.6 });
const brass = new MeshStandardMaterial({ color: "#b99743", metalness: 0.7, roughness: 0.35 });

const positionOf = (square: number) => ({ x: (square % COLS) - 4, z: 3.5 - Math.floor(square / COLS) });

function CameraRig({ perspective, resetViewKey }: { perspective: 0 | 1; resetViewKey: number }) {
  const { camera } = useThree();
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  useEffect(() => {
    camera.position.set(0, 12, perspective === 0 ? 8 : -8);
    camera.lookAt(0, 0, 0);
    controls.current?.target.set(0, 0, 0);
    controls.current?.update();
  }, [camera, perspective, resetViewKey]);
  return <OrbitControls ref={controls} target={[0, 0, 0]} minPolarAngle={0.35} maxPolarAngle={1.35} minDistance={8.5} maxDistance={18} enablePan={false} enableDamping dampingFactor={0.1} />;
}

function CrossedSwords() {
  return <group position={[0, 0.17, 0]}>
    {[-1, 1].map((direction) => <group key={direction} rotation={[0, direction * 0.55, direction * 0.7]}>
      <mesh position={[0, 0.1, 0]} material={brass}><boxGeometry args={[0.025, 0.35, 0.025]} /></mesh>
      <mesh position={[0, -0.075, 0]} material={brass}><boxGeometry args={[0.12, 0.025, 0.025]} /></mesh>
    </group>)}
  </group>;
}

function BoardSquare({ square, tile, target, home, disabled, onSquare }: {
  square: number; tile?: Tile; target: boolean; home: boolean; disabled?: boolean; onSquare?: (square: number) => void;
}) {
  const { x, z } = positionOf(square);
  const row = Math.floor(square / COLS);
  const noMan = row === 3 || row === 4;
  const material = target ? tile?.kind === "enemy" ? danger : glow : squareMaterials[noMan ? 2 : (row + square % COLS) % 2];
  const handle = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (!disabled) onSquare?.(square);
  };
  return <group position={[x, 0, z]}>
    <mesh position={[0, 0.065, 0]} material={material} receiveShadow onClick={handle}>
      <boxGeometry args={[0.985, 0.09, 0.985]} />
    </mesh>
    {home && !tile && <mesh position={[0, 0.113, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.37, 0.42, 4]} /><meshBasicMaterial color="#b99743" transparent opacity={0.25} />
    </mesh>}
    {target && !tile && <mesh position={[0, 0.115, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.12, 24]} /><meshBasicMaterial color="#ffd208" transparent opacity={0.85} />
    </mesh>}
    {target && tile?.kind === "enemy" && <CrossedSwords />}
  </group>;
}

function AnimatedPiece({ square, tile, selected, flash, perspective, disabled, onSquare }: {
  square: number; tile: Tile; selected: boolean; flash: boolean; perspective: 0 | 1; disabled?: boolean; onSquare?: (square: number) => void;
}) {
  const ref = useRef<Group>(null);
  const [hovered, setHovered] = useState(false);
  const travel = useRef<{ fromX: number; fromZ: number; toX: number; toZ: number; elapsed: number } | null>(null);
  const initial = useRef(positionOf(square));
  // The parent is keyed by piece index, so a polled destination changes this prop without remounting.
  useEffect(() => {
    const g = ref.current;
    if (!g) return;
    const to = positionOf(square);
    if (Math.abs(g.position.x - to.x) < 0.001 && Math.abs(g.position.z - to.z) < 0.001) return;
    travel.current = { fromX: g.position.x, fromZ: g.position.z, toX: to.x, toZ: to.z, elapsed: 0 };
  }, [square]);
  useFrame((_, delta) => {
    const g = ref.current;
    const t = travel.current;
    if (!g || !t) return;
    t.elapsed = Math.min(0.3, t.elapsed + delta);
    const p = t.elapsed / 0.3;
    const ease = 1 - (1 - p) ** 3;
    g.position.set(t.fromX + (t.toX - t.fromX) * ease, 0.12 + Math.sin(p * Math.PI) * 0.24, t.fromZ + (t.toZ - t.fromZ) * ease);
    if (p >= 1) travel.current = null;
  });
  const note = tile.kind === "enemy" && tile.revealed === undefined ? tile.note : undefined;
  return <group ref={ref} position={[initial.current.x, 0.12, initial.current.z]}>
    <group rotation={[0, perspective === 1 ? Math.PI : 0, 0]} onClick={(event) => {
      event.stopPropagation();
      if (!disabled) onSquare?.(square);
    }} onPointerOver={(event) => { event.stopPropagation(); setHovered(true); }} onPointerOut={() => setHovered(false)}>
      <Figurine sealed={tile.kind === "enemy" && tile.revealed === undefined} rank={tile.kind === "mine" ? tile.rank : tile.revealed} selected={selected || hovered || flash} />
    </group>
    {note !== undefined && <Html center position={[0, 1.09, 0]} distanceFactor={8} style={{ pointerEvents: "none" }}>
      <span className="rounded-sm border border-[#b7a37a] bg-[#e8d7af] px-1.5 py-0.5 text-[10px] font-bold text-[#3b3326] shadow-md">{rankShort(note)}?</span>
    </Html>}
  </group>;
}

function Battlefield(props: BoardProps & { resetViewKey: number }) {
  const squares = useMemo(() => Array.from({ length: COLS * ROWS }, (_, i) => i), []);
  const occupied = Object.entries(props.tiles).map(([square, tile]) => ({ square: Number(square), tile }));
  return <>
    <color attach="background" args={["#121416"]} />
    <ambientLight intensity={1.35} />
    <spotLight position={[-3, 10, 7]} intensity={75} angle={0.8} penumbra={0.65} />
    <directionalLight position={[5, 4, -5]} intensity={2} color="#7aa2ff" />
    <RoundedBox args={[9.5, 0.36, 8.5]} radius={0.15} position={[0, -0.17, 0]} receiveShadow castShadow>
      <meshStandardMaterial color="#30251e" roughness={0.64} metalness={0.08} />
    </RoundedBox>
    <RoundedBox args={[9.24, 0.04, 8.24]} radius={0.04} position={[0, 0.018, 0]} receiveShadow>
      <meshStandardMaterial color="#a38342" metalness={0.65} roughness={0.4} />
    </RoundedBox>
    {squares.map((square) => <BoardSquare key={square} square={square} tile={props.tiles[square]} target={!!props.targets?.has(square)} home={!!props.homeRows?.has(square)} disabled={props.disabled} onSquare={props.onSquare} />)}
    {occupied.map(({ square, tile }) => <AnimatedPiece key={tile.piece} square={square} tile={tile} selected={props.selected === square} flash={!!props.flash?.has(square)} perspective={props.perspective} disabled={props.disabled} onSquare={props.onSquare} />)}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.36, 0]} receiveShadow>
      <planeGeometry args={[200, 200]} /><meshStandardMaterial color="#11100f" roughness={1} />
    </mesh>
    <CameraRig perspective={props.perspective} resetViewKey={props.resetViewKey} />
  </>;
}

export default function BoardScene(props: BoardProps & { resetViewKey?: number }) {
  const { perspective, resetViewKey = 0 } = props;
  return <div className="relative aspect-[9/7] w-full overflow-hidden rounded-xl border border-[#5a4830] bg-[#121416]" role="img" aria-label="Three dimensional battlefield. Select a piece, then a highlighted square.">
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 12, perspective === 0 ? 8 : -8], fov: 42, near: 0.1, far: 100 }} gl={{ antialias: true, powerPreference: "high-performance" }}>
      <Battlefield {...props} resetViewKey={resetViewKey} />
    </Canvas>
  </div>;
}
