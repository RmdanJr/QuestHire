import type { Metadata } from "next";
import { CampaignClient } from "./CampaignClient";

export const metadata: Metadata = { title: "The dungeon map | QuestHire" };

export default function CampaignPage() {
  return <CampaignClient />;
}
