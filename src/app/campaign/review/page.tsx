import type { Metadata } from "next";
import { ReviewClient } from "./ReviewClient";

export const metadata: Metadata = { title: "Review chamber | QuestHire" };

export default function ReviewPage() {
  return <ReviewClient />;
}
