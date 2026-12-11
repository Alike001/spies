"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import { Group, MeshStandardMaterial } from "three";
import { Figurine } from "./pieces";

const light = new MeshStandardMaterial({ color: "#6a5641", roughness: 0.75 });
const darkSq = new MeshStandardMaterial({ color: "#3e3226", roughness: 0.8 });

/**
 * The landing hero: a low, cinematic close-up of the real game pieces. Your General faces two
 * sealed enemies across a few squares of the board, lit like a tabletop under a lamp.
 */
function Stage({ still }: { still: boolean }) {
  const rig = useRef<Group>(null);
  const ring = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (rig.current && !still) rig.current.rotation.y = -0.35 + Math.sin(t * 0.18) * 0.22;
    if (ring.current && !still) ring.current.rotation.z = t * 0.5;
  });
  const squares: [number, number][] = [];
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 2; z++) squares.push([x, z]);
  return (
    <group ref={rig}>
      {squares.map(([x, z]) => (
        <mesh key={`${x}:${z}`} position={[x, -0.05, z]} material={(x + z) % 2 === 0 ? light : darkSq} receiveShadow>
          <boxGeometry args={[1, 0.1, 1]} />
        </mesh>
      ))}
      {/* Your side: ivory, ranks you can read. */}
      <group position={[0, 0, 1]} scale={1.9}><Figurine rank={14} /></group>
      <group position={[-1.3, 0, 1.6]} scale={1.5}><Figurine rank={1} /></group>
      <group position={[1.4, 0, 1.7]} scale={1.5}><Figurine rank={7} /></group>
      {/* Their side: sealed. */}
      <group position={[0.1, 0, -1.2]} rotation={[0, Math.PI, 0]} scale={1.9}><Figurine sealed /></group>
      <group position={[-1.5, 0, -1.9]} rotation={[0, Math.PI, 0]} scale={1.5}><Figurine sealed /></group>
      <group position={[1.6, 0, -2.2]} rotation={[0, Math.PI, 0]} scale={1.5}><Figurine sealed /></group>
      {/* The encrypted clash between them. */}
      <group ref={ring} position={[0.05, 1.25, -0.1]} rotation={[Math.PI / 2.4, 0, 0]}>
        <mesh>
          <torusGeometry args={[0.62, 0.012, 8, 72]} />
          <meshStandardMaterial color="#ffd208" emissive="#ffb000" emissiveIntensity={1.4} />
        </mesh>
        <mesh rotation={[0, 0, 0.4]}>
          <torusGeometry args={[0.5, 0.006, 6, 60, Math.PI * 1.4]} />
          <meshStandardMaterial color="#7aa2ff" emissive="#4a6fe0" emissiveIntensity={1.2} />
        </mesh>
      </group>
    </group>
  );
}

export default function HeroScene() {
  const still = !!useReducedMotion();
  return (
    <Canvas shadows dpr={[1, 1.6]} camera={{ position: [0.6, 3.1, 9.2], fov: 32 }} gl={{ antialias: true }} onCreated={({ camera }) => camera.lookAt(0, 2.5, 0)}>
      <color attach="background" args={["#0b0a09"]} />
      <fog attach="fog" args={["#0b0a09", 9, 18]} />
      <ambientLight intensity={0.35} />
      <spotLight position={[1.5, 7, 4]} angle={0.42} penumbra={0.85} intensity={160} color="#ffe2b0" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      <directionalLight position={[-4, 3, -5]} intensity={2.2} color="#7aa2ff" />
      <pointLight position={[0, 1.3, -0.1]} intensity={4} distance={3} color="#ffc940" />
      <Stage still={still} />
    </Canvas>
  );
}
