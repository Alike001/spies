import type { Metadata } from "next";
import { Practice } from "@/components/Practice";

export const metadata: Metadata = {
  title: "Practice · Spies",
  description: "Play a full game of Spies against the computer in your browser. No wallet, no sign-up.",
};

export default function PracticePage() {
  return <Practice />;
}
