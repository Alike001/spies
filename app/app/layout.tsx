import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "./providers";
import { Header } from "@/components/Header";

// Self-hosted (latin subset, variable weight) so builds never depend on reaching Google Fonts.
const figtree = localFont({ src: "./fonts/figtree.woff2", variable: "--font-figtree", weight: "400 700", display: "swap" });
const bricolage = localFont({ src: "./fonts/bricolage.woff2", variable: "--font-bricolage", weight: "600 800", display: "swap" });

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
    <html lang="en">
      <body className={`${figtree.variable} ${bricolage.variable} antialiased min-h-screen`}>
        <Providers>
          <Header />
          {children}
        </Providers>
      </body>
    </html>
  );
}
