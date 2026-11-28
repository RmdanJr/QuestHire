import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import type { CompletionRequest, CompletionResponse, LLMClient } from "./types";

/** First request with a new schema can take ~90 s while Bedrock compiles the grammar. */
export const BEDROCK_TIMEOUT_MS = 120_000;

type Sender = { send: (command: ConverseCommand) => Promise<unknown> };

export class BedrockClient implements LLMClient {
  private readonly sender: Sender;

  constructor(
    private readonly modelId: string,
    region: string,
    sender?: Sender,
  ) {
    this.sender =
      sender ??
      new BedrockRuntimeClient({
        region,
        requestHandler: { requestTimeout: BEDROCK_TIMEOUT_MS },
      });
  }

  /** Set once a model rejects `outputConfig` (for example Nova Micro); later calls skip it. */
  private nativeSchema = true;

  get usesNativeSchema(): boolean {
    return this.nativeSchema;
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    if (request.jsonSchema && this.nativeSchema) {
      try {
        return await this.send(request, true);
      } catch (error) {
        if (!/outputConfig/.test(error instanceof Error ? error.message : "")) throw error;
        this.nativeSchema = false;
      }
    }
    return this.send(request, false);
  }

  private async send(request: CompletionRequest, native: boolean): Promise<CompletionResponse> {
    // Without native structured output the schema goes into the prompt; Zod validation still decides.
    const system =
      request.jsonSchema && !native
        ? `${request.system}\nThe JSON object must match this JSON Schema:\n${JSON.stringify(request.jsonSchema.schema)}`
        : request.system;
    const command = new ConverseCommand({
      modelId: this.modelId,
      system: [{ text: system }],
      messages: [{ role: "user", content: [{ text: request.prompt }] }],
      inferenceConfig: { maxTokens: request.maxTokens, temperature: 0.2 },
      ...(request.jsonSchema && native
        ? {
            outputConfig: {
              textFormat: {
                type: "json_schema" as const,
                structure: {
                  jsonSchema: {
                    name: request.jsonSchema.name,
                    schema: JSON.stringify(request.jsonSchema.schema),
                  },
                },
              },
            },
          }
        : {}),
    });
    const res = (await this.sender.send(command)) as {
      output?: { message?: { content?: { text?: string }[] } };
      usage?: { inputTokens?: number; outputTokens?: number };
    };
    const text = (res.output?.message?.content ?? []).map((c) => c.text ?? "").join("");
    return {
      text,
      inputTokens: res.usage?.inputTokens ?? 0,
      outputTokens: res.usage?.outputTokens ?? 0,
    };
  }
}
