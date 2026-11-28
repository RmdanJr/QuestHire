import type { Metadata } from "next";
import { RoomClient } from "./RoomClient";

export const metadata: Metadata = { title: "The room | QuestHire" };

export default function RoomPage() {
  return <RoomClient />;
}
