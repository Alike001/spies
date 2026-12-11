"use client";

import Link from "next/link";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Logo } from "./Logo";
import { MuteButton } from "./MuteButton";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-[#0b0a09]/75 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5">
          <Logo className="h-7 w-7 transition-transform group-hover:-rotate-6" />
          <span className="font-display text-xl font-extrabold tracking-tight">Spies</span>
          <span className="hidden rounded bg-raised px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted sm:inline">
            Sepolia
          </span>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <Link href="/play" className="hidden rounded px-3 py-2 text-muted transition hover:bg-raised hover:text-text sm:block">
            Play
          </Link>
          <Link href="/practice" className="hidden rounded px-3 py-2 text-muted transition hover:bg-raised hover:text-text sm:block">
            Practice
          </Link>
          <Link href="/play#games" className="hidden rounded px-3 py-2 text-muted transition hover:bg-raised hover:text-text lg:block">
            Watch
          </Link>
          <Link href="/learn" className="hidden rounded px-3 py-2 text-muted transition hover:bg-raised hover:text-text sm:block">
            Learn
          </Link>
          <Link href="/docs" className="hidden rounded px-3 py-2 text-muted transition hover:bg-raised hover:text-text sm:block">
            How it works
          </Link>
          <MuteButton />
          <div className="ml-2">
            <ConnectButton label="Connect" chainStatus="none" showBalance={false} accountStatus="address" />
          </div>
        </nav>
      </div>
      <nav aria-label="Sections" className="flex justify-around border-t border-line/60 px-2 text-xs sm:hidden">
        {[["/play", "Play"], ["/practice", "Practice"], ["/learn", "Learn"], ["/play#games", "Watch"]].map(([href, label]) => (
          <Link key={href} href={href} className="px-3 py-2.5 text-muted transition hover:text-text">{label}</Link>
        ))}
      </nav>
    </header>
  );
}
