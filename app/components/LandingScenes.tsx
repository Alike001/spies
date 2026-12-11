"use client";

import dynamic from "next/dynamic";

const Hero = dynamic(() => import("./three/HeroScene"), { ssr: false, loading: () => <div className="h-full w-full bg-[#0b0a09]" /> });
const Lineup = dynamic(() => import("./three/LineupScene"), { ssr: false, loading: () => <div className="h-full w-full" /> });

export function HeroStage() {
  return <Hero />;
}

export function ArmyLineup() {
  return <Lineup />;
}
