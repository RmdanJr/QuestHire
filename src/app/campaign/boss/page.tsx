import type { Metadata } from "next";
import { BossClient } from "./BossClient";

export const metadata: Metadata = { title: "The final boss | QuestHire" };

export default function BossPage() {
  return <BossClient />;
}
