import { BedrockClient } from "./bedrock";
import type { LLMClient } from "./types";

/** Bulk work (lessons, questions, structuring). Chosen in docs/model-spike.md. */
export const DEFAULT_MODEL_ID = "us.amazon.nova-lite-v1:0";
/** Grading and critique. Chosen in docs/model-spike.md. */
export const DEFAULT_GRADING_MODEL_ID = "global.amazon.nova-2-lite-v1:0";

export type LlmPurpose = "bulk" | "grading";

export type LlmEnv = {
  LLM_PROVIDER?: string;
  AWS_REGION?: string;
  BEDROCK_MODEL_ID?: string;
};

/** Returns a client only when the app is explicitly configured for one. Otherwise the game runs offline. */
export function createLlmClient(env: LlmEnv, purpose: LlmPurpose = "bulk"): LLMClient | null {
  if (env.LLM_PROVIDER !== "bedrock") return null;
  const fallback = purpose === "grading" ? DEFAULT_GRADING_MODEL_ID : DEFAULT_MODEL_ID;
  return new BedrockClient(env.BEDROCK_MODEL_ID || fallback, env.AWS_REGION || "us-east-1");
}
