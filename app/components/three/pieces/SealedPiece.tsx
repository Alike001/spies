"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BoxGeometry, Group, InstancedMesh, Object3D } from "three";
import { cloakGeometry } from "./geometry";
import { dark, eye, steel, wax } from "./materials";

const glyphGeometry = new BoxGeometry(0.018, 0.018, 0.006);

// This component deliberately has no rank or piece identity prop.
export function SealedPiece() {
  const glyphs = useRef<Group>(null);
  const instances = useRef<InstancedMesh>(null);
  useEffect(() => {
    const mesh = instances.current;
    if (!mesh) return;
    const dummy = new Object3D();
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      dummy.position.set(Math.sin(angle) * 0.246, 0.32 + (i % 3) * 0.095, Math.cos(angle) * 0.246);
      dummy.rotation.set(0, angle, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame(({ clock }) => {
    if (glyphs.current) glyphs.current.rotation.y = Math.sin(clock.elapsedTime * 0.7) * 0.28;
  });
  return <>
    <mesh geometry={cloakGeometry} material={dark} castShadow />
    <mesh position={[0, 0.57, 0]} material={dark} castShadow><sphereGeometry args={[0.145, 12, 10]} /></mesh>
    <mesh position={[0, 0.51, 0.196]} material={wax} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.105, 0.105, 0.025, 20]} />
    </mesh>
    <group position={[0, 0.51, 0.217]}>
      <mesh position={[0, -0.018, 0]} material={eye}><boxGeometry args={[0.07, 0.065, 0.014]} /></mesh>
      <mesh position={[0, 0.03, 0]} material={eye}>
        <torusGeometry args={[0.028, 0.009, 6, 12, Math.PI]} />
      </mesh>
    </group>
    <group ref={glyphs}><instancedMesh ref={instances} args={[glyphGeometry, steel, 6]} /></group>
  </>;
}
