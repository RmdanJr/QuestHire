import { connection, NextResponse } from "next/server";
import { createLlmClient } from "@/lib/llm/factory";
import { critiquePrompt, critiqueRequestSchema, critiqueSchema } from "@/lib/llm/schemas";
import { generateValidated, LLMValidationError } from "@/lib/llm/structured";
import { parseCap, TokenCap } from "@/lib/llm/token-cap";

const cap = new TokenCap(parseCap(process.env.GUEST_TOKEN_CAP));

function guestKey(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

/**
 * Optional AI critique of a system-design stage. When no model is configured the route
 * answers 503 with `fallback: true` and the page uses the offline rubric instead.
 */
export async function POST(request: Request) {
  await connection();
  const body = critiqueRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const client = createLlmClient(
    {
      LLM_PROVIDER: process.env.LLM_PROVIDER,
      AWS_REGION: process.env.AWS_REGION,
      BEDROCK_MODEL_ID: process.env.BEDROCK_MODEL_ID,
    },
    "grading",
  );
  if (!client) return NextResponse.json({ fallback: true }, { status: 503 });

  const key = guestKey(request);
  if (!cap.allows(key)) return NextResponse.json({ fallback: true, reason: "cap" }, { status: 429 });

  try {
    const { system, prompt } = critiquePrompt(body.data);
    const result = await generateValidated(client, { system, prompt, schemaName: "critique", schema: critiqueSchema });
    cap.record(key, result.inputTokens + result.outputTokens);
    return NextResponse.json({ critique: result.value });
  } catch (error) {
    const status = error instanceof LLMValidationError ? 502 : 500;
    return NextResponse.json({ fallback: true }, { status });
  }
}
