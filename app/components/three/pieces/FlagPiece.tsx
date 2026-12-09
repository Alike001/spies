"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, Mesh, PlaneGeometry } from "three";
import { brass } from "./materials";

export function FlagPiece() {
  const cloth = useRef<Mesh<PlaneGeometry>>(null);
  useFrame(({ clock }) => {
    const mesh = cloth.current;
    if (!mesh) return;
    const attr = mesh.geometry.attributes.position;
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i);
      const y = attr.getY(i);
      attr.setZ(i, Math.max(0, x + 0.13) * 0.08 * Math.sin(clock.elapsedTime * 2.2 + x * 7 + y * 3));
    }
    attr.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  });
  return <>
    <mesh position={[0, 0.48, 0]} material={brass} castShadow><cylinderGeometry args={[0.023, 0.029, 0.59, 8]} /></mesh>
    <mesh position={[0, 0.79, 0]} material={brass}><sphereGeometry args={[0.052, 10, 8]} /></mesh>
    <mesh ref={cloth} position={[0.17, 0.65, 0]} castShadow>
      <planeGeometry args={[0.33, 0.22, 8, 3]} />
      <meshStandardMaterial color="#efe6d2" side={DoubleSide} roughness={0.7} />
    </mesh>
  </>;
}
