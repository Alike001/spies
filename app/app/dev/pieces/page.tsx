"use client";

import dynamic from "next/dynamic";

const PiecesLab = dynamic(() => import("@/components/three/PiecesLab"), { ssr: false, loading: () => <p className="p-8 text-muted">Preparing the pieces…</p> });

export default function Page() {
  return <PiecesLab />;
}
