import type { Metadata } from "next";
import { SummonClient } from "./SummonClient";

export const metadata: Metadata = { title: "The summoning circle | QuestHire" };

export default function SummonPage() {
  return <SummonClient />;
}
