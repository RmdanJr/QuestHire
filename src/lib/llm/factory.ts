import { BedrockClient } from "./bedrock";
import type { LLMClient } from "./types";

export const DEFAULT_MODEL_ID = "us.amazon.nova-lite-v1:0";

export type LlmEnv = {
  LLM_PROVIDER?: string;
  AWS_REGION?: string;
  BEDROCK_MODEL_ID?: string;
};

/** Returns a client only when the app is explicitly configured for one. Otherwise the game runs offline. */
export function createLlmClient(env: LlmEnv): LLMClient | null {
  if (env.LLM_PROVIDER !== "bedrock") return null;
  return new BedrockClient(env.BEDROCK_MODEL_ID || DEFAULT_MODEL_ID, env.AWS_REGION || "us-east-1");
}
