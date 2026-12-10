import type { Metadata } from "next";
import { BootCamp } from "@/components/BootCamp";

export const metadata: Metadata = { title: "Boot Camp · Spies", description: "Learn Spies in five quick lessons. Free, no wallet needed." };

export default function LearnPage() {
  return <BootCamp />;
}
