"use client";

import { useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import { Group } from "three";
import { Figurine } from "./pieces";

/** The army in a row, weakest to strongest, slowly turning so each silhouette reads. */
export const LINEUP = [0, 1, 2, 3, 6, 9, 14];

function Turning({ rank, x, size, still }: { rank: number; x: number; size: number; still: boolean }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current && !still) ref.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.5 + x) * 0.5;
  });
  return <group ref={ref} position={[x, 0, 0]} scale={size}><Figurine rank={rank} /></group>;
}

/** Spreads the pieces to match the seven label columns below the canvas, at any width. */
function Row({ still }: { still: boolean }) {
  const { viewport } = useThree();
  const gap = viewport.width / LINEUP.length;
  const size = Math.min(gap * 0.75, viewport.height * 0.42);
  return <group position={[0, -viewport.height * 0.32, 0]}>
    {LINEUP.map((r, i) => <Turning key={r} rank={r} x={(i - (LINEUP.length - 1) / 2) * gap} size={size} still={still} />)}
  </group>;
}

export default function LineupScene() {
  const still = !!useReducedMotion();
  return (
    <Canvas dpr={[1, 1.6]} camera={{ position: [0, 1.2, 6.6], fov: 38 }} onCreated={({ camera }) => camera.lookAt(0, 0.4, 0)}>
      <ambientLight intensity={0.85} />
      <spotLight position={[0, 8, 5]} angle={0.9} penumbra={0.9} intensity={160} color="#ffe7c2" />
      <directionalLight position={[-5, 2, -4]} intensity={1.6} color="#7aa2ff" />
      <Row still={still} />
    </Canvas>
  );
}
