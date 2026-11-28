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

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    const command = new ConverseCommand({
      modelId: this.modelId,
      system: [{ text: request.system }],
      messages: [{ role: "user", content: [{ text: request.prompt }] }],
      inferenceConfig: { maxTokens: request.maxTokens, temperature: 0.2 },
      ...(request.jsonSchema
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
