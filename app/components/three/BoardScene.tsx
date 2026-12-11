"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls, RoundedBox } from "@react-three/drei";
import { useReducedMotion } from "motion/react";
import { Group, MathUtils, MeshStandardMaterial } from "three";
import { COLS, ROWS, rankShort } from "@/lib/game";
import type { BoardProps, Tile } from "@/components/Board";
import type { BattleMoment } from "@/components/BattleCinematic";
import { Figurine } from "./pieces";

// Warm walnut squares so ivory and obsidian pieces both read; the misty strip is no-man's land.
const squareMaterials = [
  new MeshStandardMaterial({ color: "#6a5641", roughness: 0.78 }),
  new MeshStandardMaterial({ color: "#4f3f2f", roughness: 0.8 }),
  new MeshStandardMaterial({ color: "#39404a", roughness: 0.92 }),
];
const lastMoveMaterial = new MeshStandardMaterial({ color: "#8a7434", emissive: "#4a3b08", emissiveIntensity: 0.5, roughness: 0.7 });
const glow = new MeshStandardMaterial({ color: "#b39305", emissive: "#a48100", emissiveIntensity: 0.65, roughness: 0.55 });
const danger = new MeshStandardMaterial({ color: "#843e42", emissive: "#7a1c28", emissiveIntensity: 0.6 });
const brass = new MeshStandardMaterial({ color: "#b99743", metalness: 0.7, roughness: 0.35 });

/** Default 3/4 view from the player's side, framed so the whole board fills the canvas. */
const CAM_Y = 10.9;
const CAM_Z = 7.9;

const positionOf = (square: number) => ({ x: (square % COLS) - 4, z: 3.5 - Math.floor(square / COLS) });

function CameraRig({ perspective, resetViewKey, battle, reduceMotion, calmCamera }: { perspective: 0 | 1; resetViewKey: number; battle?: BattleMoment | null; reduceMotion: boolean; calmCamera?: boolean }) {
  const { camera } = useThree();
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const returning = useRef(false);
  useEffect(() => {
    camera.position.set(0, CAM_Y, perspective === 0 ? CAM_Z : -CAM_Z);
    camera.lookAt(0, 0, 0);
    controls.current?.target.set(0, 0, 0);
    controls.current?.update();
    returning.current = false;
  }, [camera, perspective, resetViewKey]);
  useFrame((_, delta) => {
    const control = controls.current;
    if (!control) return;
    battle = calmCamera === false ? battle : null;
    if (battle) returning.current = true;
    if (!battle && !returning.current) return;
    const from = battle ? positionOf(battle.from) : { x: 0, z: 0 };
    const to = battle ? positionOf(battle.to) : { x: 0, z: 0 };
    const x = (from.x + to.x) / 2;
    const z = (from.z + to.z) / 2;
    const targetX = battle ? x : 0;
    const targetZ = battle ? z : 0;
    const cameraZ = battle ? z + (perspective === 0 ? 5.5 : -5.5) : perspective === 0 ? CAM_Z : -CAM_Z;
    const cameraY = battle ? 7.8 : CAM_Y;
    const speed = reduceMotion ? 1 : 1 - Math.exp(-delta * 3.6);
    camera.position.x = MathUtils.lerp(camera.position.x, targetX, speed);
    camera.position.y = MathUtils.lerp(camera.position.y, cameraY, speed);
    camera.position.z = MathUtils.lerp(camera.position.z, cameraZ, speed);
    control.target.x = MathUtils.lerp(control.target.x, targetX, speed);
    control.target.z = MathUtils.lerp(control.target.z, targetZ, speed);
    control.update();
    if (!battle && Math.abs(camera.position.y - CAM_Y) < 0.02 && Math.abs(control.target.z) < 0.02) returning.current = false;
  });
  return <OrbitControls ref={controls} target={[0, 0, 0]} minPolarAngle={0.35} maxPolarAngle={1.35} minDistance={7} maxDistance={18} enablePan={false} enableDamping dampingFactor={0.1} enabled={!battle} />;
}

function CipherRing({ battle, reduceMotion }: { battle: BattleMoment; reduceMotion: boolean }) {
  const ref = useRef<Group>(null);
  const from = positionOf(battle.from);
  const to = positionOf(battle.to);
  const ticks = useMemo(() => Array.from({ length: 16 }, (_, i) => Number.parseInt(battle.handle.slice(2 + i * 2, 4 + i * 2), 16) || 0), [battle.handle]);
  useFrame((_, delta) => { if (ref.current && !reduceMotion) ref.current.rotation.y += delta * 0.32; });
  if (battle.stage === "settled") return null;
  return <group ref={ref} position={[(from.x + to.x) / 2, 1.2, (from.z + to.z) / 2]}>
    <mesh rotation={[0.25, 0, 0]}><torusGeometry args={[0.74, 0.012, 6, 64]} /><meshBasicMaterial color="#ffd208" transparent opacity={0.8} /></mesh>
    <mesh rotation={[-0.3, 0.4, 0]}><torusGeometry args={[0.93, 0.008, 6, 64]} /><meshBasicMaterial color="#7aa2ff" transparent opacity={0.45} /></mesh>
    {ticks.map((byte, i) => {
      const angle = i * Math.PI / 8;
      return <mesh key={i} position={[Math.sin(angle) * 0.86, Math.cos(angle) * 0.86, 0]} rotation={[0, 0, -angle]}>
        <boxGeometry args={[0.025, 0.045 + byte / 1200, 0.025]} />
        <meshBasicMaterial color={byte % 2 ? "#ffd208" : "#7aa2ff"} transparent opacity={0.7} />
      </mesh>;
    })}
  </group>;
}

/** Chess-style coordinates on the brass rim: files a–i along Gold's edge, ranks 1–8 up the side. */
function Coordinates() {
  const label = "pointer-events-none select-none font-mono text-[11px] font-bold text-[#e6cf8f]/80";
  return <>
    {Array.from({ length: COLS }, (_, c) => <Html zIndexRange={[20, 0]} key={`f${c}`} center position={[c - 4, 0.06, 4.08]} distanceFactor={9} ><span className={label}>{"abcdefghi"[c]}</span></Html>)}
    {Array.from({ length: ROWS }, (_, r) => <Html zIndexRange={[20, 0]} key={`r${r}`} center position={[-4.62, 0.06, 3.5 - r]} distanceFactor={9} ><span className={label}>{r + 1}</span></Html>)}
  </>;
}

function CrossedSwords() {
  return <group position={[0, 0.17, 0]}>
    {[-1, 1].map((direction) => <group key={direction} rotation={[0, direction * 0.55, direction * 0.7]}>
      <mesh position={[0, 0.1, 0]} material={brass}><boxGeometry args={[0.025, 0.35, 0.025]} /></mesh>
      <mesh position={[0, -0.075, 0]} material={brass}><boxGeometry args={[0.12, 0.025, 0.025]} /></mesh>
    </group>)}
  </group>;
}

function BoardSquare({ square, tile, target, home, last, disabled, onSquare }: {
  square: number; tile?: Tile; target: boolean; home: boolean; last: boolean; disabled?: boolean; onSquare?: (square: number) => void;
}) {
  const { x, z } = positionOf(square);
  const row = Math.floor(square / COLS);
  const noMan = row === 3 || row === 4;
  const material = target ? tile?.kind === "enemy" ? danger : glow : last ? lastMoveMaterial : squareMaterials[noMan ? 2 : (row + square % COLS) % 2];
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

function AnimatedPiece({ square, tile, selected, flash, perspective, disabled, onSquare, defeatedAt, approachTo, reduceMotion, showRanks }: {
  square: number; tile: Tile; selected: boolean; flash: boolean; perspective: 0 | 1; disabled?: boolean; onSquare?: (square: number) => void; defeatedAt?: number; approachTo?: number; reduceMotion: boolean; showRanks?: boolean;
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
    if (!g) return;
    if (t) {
      t.elapsed = reduceMotion ? 0.3 : Math.min(0.3, t.elapsed + delta);
      const p = t.elapsed / 0.3;
      const ease = 1 - (1 - p) ** 3;
      g.position.set(t.fromX + (t.toX - t.fromX) * ease, 0.12 + Math.sin(p * Math.PI) * 0.24, t.fromZ + (t.toZ - t.fromZ) * ease);
      if (p >= 1) travel.current = null;
    } else {
      const rest = positionOf(square);
      const approach = approachTo === undefined ? rest : positionOf(approachTo);
      const targetX = rest.x + (approach.x - rest.x) * (approachTo === undefined ? 0 : 0.38);
      const targetZ = rest.z + (approach.z - rest.z) * (approachTo === undefined ? 0 : 0.38);
      const speed = reduceMotion ? 1 : 1 - Math.exp(-delta * 5);
      g.position.x = MathUtils.lerp(g.position.x, targetX, speed);
      g.position.z = MathUtils.lerp(g.position.z, targetZ, speed);
      g.position.y = MathUtils.lerp(g.position.y, approachTo === undefined ? 0.12 : 0.32, speed);
    }
    const fall = defeatedAt ? reduceMotion ? 1 : Math.min(1, (Date.now() - defeatedAt) / 900) : 0;
    g.rotation.z = -1.25 * fall;
    g.scale.setScalar(1 - fall * 0.82);
  });
  const note = tile.kind === "enemy" && tile.revealed === undefined ? tile.note : undefined;
  const intel = tile.kind === "enemy" && tile.revealed === undefined && note === undefined ? tile.intel : undefined;
  const badge = showRanks && !defeatedAt ? tile.kind === "mine" ? tile.rank : tile.revealed : undefined;
  return <group ref={ref} position={[initial.current.x, 0.12, initial.current.z]}>
    <group rotation={[0, perspective === 1 ? Math.PI : 0, 0]} onClick={(event) => {
      event.stopPropagation();
      if (!disabled) onSquare?.(square);
    }} onPointerOver={(event) => { event.stopPropagation(); setHovered(true); }} onPointerOut={() => setHovered(false)}>
      <Figurine sealed={tile.kind === "enemy" && tile.revealed === undefined} rank={tile.kind === "mine" ? tile.rank : tile.revealed} selected={selected || hovered || flash} />
    </group>
    {note !== undefined && <Html zIndexRange={[20, 0]} center position={[0, 1.09, 0]} distanceFactor={8} style={{ pointerEvents: "none" }}>
      <span className="rounded-sm border border-[#b7a37a] bg-[#e8d7af] px-1.5 py-0.5 text-[10px] font-bold text-[#3b3326] shadow-md">{rankShort(note)}?</span>
    </Html>}
    {intel !== undefined && <Html zIndexRange={[20, 0]} center position={[0, 1.09, 0]} distanceFactor={8} style={{ pointerEvents: "none" }}>
      <span title="Proven by signed battle verdicts" className="whitespace-nowrap rounded-sm border border-steel/70 bg-[#16203a]/95 px-1.5 py-0.5 text-[10px] font-bold text-[#cfe0ff] shadow-md">{intel}</span>
    </Html>}
    {badge !== undefined && <Html zIndexRange={[20, 0]} center position={[0, 0.02, 0.42]} distanceFactor={8} style={{ pointerEvents: "none" }}>
      <span className={`whitespace-nowrap rounded-[3px] px-1 py-px font-mono text-[10px] font-bold leading-none shadow ${tile.kind === "mine" ? "bg-[#f3e9cf] text-[#3b2f14]" : "bg-[#cfe0ff] text-[#16203a]"}`}>{rankShort(badge)}</span>
    </Html>}
  </group>;
}

function Battlefield(props: BoardProps & { coordinates?: boolean; calmCamera?: boolean; resetViewKey: number; battle?: BattleMoment | null; reduceMotion: boolean }) {
  const squares = useMemo(() => Array.from({ length: COLS * ROWS }, (_, i) => i), []);
  const occupied = Object.entries(props.tiles).map(([square, tile]) => ({ square: Number(square), tile }));
  const remembered = useRef(new Map<number, Tile>());
  useEffect(() => {
    const battle = props.battle;
    if (!battle || battle.stage === "settled") return;
    const attacker = props.tiles[battle.from];
    const defender = props.tiles[battle.to];
    if (attacker?.piece === battle.attacker) remembered.current.set(battle.attacker, attacker);
    if (defender?.piece === battle.defender) remembered.current.set(battle.defender, defender);
  }, [props.battle, props.tiles]);
  const defeated = new Set<number>();
  if (props.battle?.stage === "settled") {
    if ([1, 2, 4].includes(props.battle.verdict ?? -1)) defeated.add(props.battle.attacker);
    if ([0, 2, 3].includes(props.battle.verdict ?? -1)) defeated.add(props.battle.defender);
  }
  const ghostPieces = props.battle?.stage === "settled" ? [...defeated].filter((piece) => !occupied.some((entry) => entry.tile.piece === piece)).map((piece) => ({ piece, tile: remembered.current.get(piece) })) : [];
  return <>
    <color attach="background" args={["#14120f"]} />
    <fog attach="fog" args={["#14120f", 18, 34]} />
    <ambientLight intensity={0.95} />
    <hemisphereLight args={["#fff1d6", "#1a1410", 0.55]} />
    <spotLight position={[-3, 11, 7]} intensity={120} angle={0.75} penumbra={0.7} color="#ffe7c2" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
    <directionalLight position={[5, 4, -5]} intensity={1.6} color="#7aa2ff" />
    <RoundedBox args={[9.5, 0.36, 8.5]} radius={0.15} position={[0, -0.17, 0]} receiveShadow castShadow>
      <meshStandardMaterial color="#30251e" roughness={0.64} metalness={0.08} />
    </RoundedBox>
    <RoundedBox args={[9.24, 0.04, 8.24]} radius={0.04} position={[0, 0.018, 0]} receiveShadow>
      <meshStandardMaterial color="#a38342" metalness={0.65} roughness={0.4} />
    </RoundedBox>
    {squares.map((square) => <BoardSquare key={square} square={square} tile={props.tiles[square]} target={!!props.targets?.has(square)} home={!!props.homeRows?.has(square)} last={!!props.lastMove?.includes(square)} disabled={props.disabled} onSquare={props.onSquare} />)}
    {occupied.map(({ square, tile }) => <AnimatedPiece key={tile.piece} square={square} tile={tile} selected={props.selected === square} flash={!!props.flash?.has(square)} perspective={props.perspective} disabled={props.disabled} onSquare={props.onSquare} defeatedAt={defeated.has(tile.piece) ? props.battle?.settledAt : undefined} approachTo={props.battle && props.battle.stage !== "settled" && tile.piece === props.battle.attacker ? props.battle.to : undefined} reduceMotion={props.reduceMotion} showRanks={props.showRanks} />)}
    {ghostPieces.map(({ piece, tile }) => tile && <AnimatedPiece key={`ghost-${piece}`} square={piece === props.battle?.attacker ? props.battle.from : props.battle!.to} tile={tile} selected={false} flash={false} perspective={props.perspective} disabled defeatedAt={props.battle?.settledAt} reduceMotion={props.reduceMotion} />)}
    {props.coordinates !== false && <Coordinates />}
    {props.battle && <CipherRing battle={props.battle} reduceMotion={props.reduceMotion} />}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.36, 0]} receiveShadow>
      <planeGeometry args={[200, 200]} /><meshStandardMaterial color="#11100f" roughness={1} />
    </mesh>
    <CameraRig perspective={props.perspective} resetViewKey={props.resetViewKey} battle={props.battle} reduceMotion={props.reduceMotion} calmCamera={props.calmCamera} />
  </>;
}

export default function BoardScene(props: BoardProps & { coordinates?: boolean; calmCamera?: boolean; resetViewKey?: number; battle?: BattleMoment | null }) {
  const { perspective, resetViewKey = 0 } = props;
  const reduceMotion = !!useReducedMotion();
  return <div className="relative aspect-[9/7] w-full overflow-hidden rounded-xl border border-[#5a4830] bg-[#121416]" role="img" aria-label="Three dimensional battlefield. Select a piece, then a highlighted square.">
    <Canvas shadows dpr={[1, 1.5]} camera={{ position: [0, CAM_Y, perspective === 0 ? CAM_Z : -CAM_Z], fov: 38, near: 0.1, far: 100 }} gl={{ antialias: true, powerPreference: "high-performance" }}>
      <Battlefield {...props} resetViewKey={resetViewKey} reduceMotion={reduceMotion} />
    </Canvas>
  </div>;
}
