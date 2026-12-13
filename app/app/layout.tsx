import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "./providers";
import { Header } from "@/components/Header";

// Self-hosted (latin subset, variable weight) so builds never depend on reaching Google Fonts.
const figtree = localFont({ src: "./fonts/figtree.woff2", variable: "--font-figtree", weight: "400 700", display: "swap" });
const bricolage = localFont({ src: "./fonts/bricolage.woff2", variable: "--font-bricolage", weight: "600 800", display: "swap" });
const fraunces = localFont({
  src: [
    { path: "./fonts/fraunces.woff2", style: "normal" },
    { path: "./fonts/fraunces-italic.woff2", style: "italic" },
  ],
  variable: "--font-fraunces",
  weight: "300 900",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://spies-lime.vercel.app"),
  title: "Spies: the war game where every piece is a secret",
  description:
    "A hidden-rank strategy game on Zama FHE. The blockchain judges each battle without exposing piece ranks during play; finished games can be audited.",
  openGraph: {
    title: "Spies",
    description: "The war game where every piece is a secret. The blockchain is the referee.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Spies: every piece a secret",
    description: "A hidden-rank war game on Sepolia. The blockchain judges encrypted battles.",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${figtree.variable} ${bricolage.variable} ${fraunces.variable}`}>
      <body className="antialiased min-h-screen">
        <Providers>
          <Header />
          {children}
          <p className="px-4 pb-6 pt-2 text-center text-[11px] text-[#8b8577]">This project is not audited, endorsed or operated by Zama. Use at your own risk.</p>
        </Providers>
      </body>
    </html>
  );
}
