import type { Metadata } from "next";
import { SceneBackground } from "@/components/art/SceneBackground";
import { SummonClient } from "./SummonClient";

export const metadata: Metadata = { title: "The summoning circle | QuestHire" };

export default function SummonPage() {
  return (
    <>
      <SceneBackground id="bg-summon" />
      <SummonClient />
    </>
  );
}
