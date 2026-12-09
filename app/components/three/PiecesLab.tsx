"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls, RoundedBox } from "@react-three/drei";
import { Group, OrthographicCamera } from "three";
import { RANKS } from "@/lib/game";
import { Figurine } from "./pieces";

function Turntable({ rank, name, position, showLabels }: { rank?: number; name: string; position: [number, number, number]; showLabels: boolean }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.36) * 0.33;
  });
  return <group position={position}>
    <RoundedBox args={[1.72, 0.12, 1.72]} radius={0.06} position={[0, -0.11, 0]} receiveShadow>
      <meshStandardMaterial color="#292e35" roughness={0.75} />
    </RoundedBox>
    <group ref={ref} scale={1.28}><Figurine rank={rank} sealed={rank === undefined} /></group>
    {showLabels && <Html position={[0, -0.2, 0.62]} center distanceFactor={5} style={{ pointerEvents: "none", whiteSpace: "nowrap", color: "#efe6d2", fontSize: 9, fontWeight: 700 }}>{name}</Html>}
  </group>;
}

function FitLabCamera() {
  const { camera, size } = useThree();
  useEffect(() => {
    const ortho = camera as OrthographicCamera;
    ortho.zoom = Math.min(size.width / 9.6, size.height / 6.6);
    ortho.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

export default function PiecesLab() {
  const [showLabels, setShowLabels] = useState(false);
  return <main className="min-h-screen bg-ink px-4 py-6 text-text">
    <div className="mx-auto mb-3 flex max-w-6xl flex-wrap items-center justify-between gap-4">
      <div><p className="text-xs uppercase tracking-[0.3em] text-brass">Art lab / 01</p><h1 className="font-display text-3xl font-bold">The ranks of Spies</h1></div>
      <button type="button" onClick={() => setShowLabels((v) => !v)} className="rounded-lg border border-brass/50 px-4 py-2 text-sm hover:bg-brass/10">{showLabels ? "Hide labels" : "Show labels"}</button>
    </div>
    <div className="mx-auto h-[min(78vh,850px)] min-h-[520px] max-w-6xl overflow-hidden rounded-2xl border border-line bg-[#14171c]">
      <Canvas orthographic dpr={[1, 1.5]} camera={{ position: [0, 10, 11], zoom: 70, near: 0.1, far: 100 }} gl={{ antialias: true }}>
        <FitLabCamera />
        <color attach="background" args={["#14171c"]} />
        <ambientLight intensity={1.3} />
        <spotLight position={[-4, 10, 6]} intensity={90} angle={0.7} penumbra={0.7} />
        <directionalLight position={[5, 4, -4]} color="#7aa2ff" intensity={2} />
        {RANKS.map((r, i) => <Turntable key={r.rank} rank={r.rank} name={r.name} position={[(i % 4 - 1.5) * 2.15, 0, (Math.floor(i / 4) - 1.5) * 2.1]} showLabels={showLabels} />)}
        <Turntable name="Sealed · rank unknown" position={[(3 - 1.5) * 2.15, 0, (3 - 1.5) * 2.1]} showLabels={showLabels} />
        <OrbitControls target={[0, 0, 0]} minPolarAngle={0.45} maxPolarAngle={1.4} minZoom={40} maxZoom={130} enablePan={false} />
      </Canvas>
    </div>
    <p className="mx-auto mt-3 max-w-6xl text-xs text-muted">Drag to inspect the silhouettes. Every enemy uses the same sealed figure until an audit reveal.</p>
  </main>;
}
