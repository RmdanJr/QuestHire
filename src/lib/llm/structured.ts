import { z } from "zod";
import type { CompletionResponse, LLMClient } from "./types";

export class LLMValidationError extends Error {
  constructor(
    message: string,
    readonly attempts: number,
  ) {
    super(message);
    this.name = "LLMValidationError";
  }
}

/** Pull a JSON object out of text that may be wrapped in a code fence or prose. */
export function extractJson(text: string): unknown {
  // The first "{" to the last "}" covers plain, fenced and prose-wrapped replies without backtracking.
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("No JSON object found");
  return JSON.parse(text.slice(start, end + 1));
}

export type StructuredResult<T> = {
  value: T;
  attempts: number;
  inputTokens: number;
  outputTokens: number;
};

/**
 * Ask for JSON, validate it with Zod, and retry with the validation error as feedback.
 * Zod enforces the bounds that Bedrock's schema subset cannot (see bedrock-schema-rules.md).
 */
export async function generateValidated<T>(
  client: LLMClient,
  options: {
    system: string;
    prompt: string;
    schemaName: string;
    schema: z.ZodType<T>;
    maxTokens?: number;
    maxAttempts?: number;
  },
): Promise<StructuredResult<T>> {
  const maxAttempts = options.maxAttempts ?? 2;
  const jsonSchema = z.toJSONSchema(options.schema) as Record<string, unknown>;
  let feedback = "";
  let inputTokens = 0;
  let outputTokens = 0;
  let lastError = "unknown error";
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res: CompletionResponse = await client.complete({
      system: `${options.system}\nReply with one JSON object only, no other text.`,
      prompt: options.prompt + feedback,
      maxTokens: options.maxTokens ?? 1500,
      jsonSchema: { name: options.schemaName, schema: jsonSchema },
    });
    inputTokens += res.inputTokens;
    outputTokens += res.outputTokens;
    try {
      const parsed = options.schema.safeParse(extractJson(res.text));
      if (parsed.success) return { value: parsed.data, attempts: attempt, inputTokens, outputTokens };
      lastError = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Invalid JSON";
    }
    feedback = `\n\nYour previous reply was invalid (${lastError}). Reply again with valid JSON only.`;
  }
  throw new LLMValidationError(`Model output failed validation: ${lastError}`, maxAttempts);
}
