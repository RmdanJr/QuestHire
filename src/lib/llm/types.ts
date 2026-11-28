/**
 * Provider-agnostic LLM access. Route handlers and components only see this interface;
 * a Bedrock, Grok or fake adapter sits behind it.
 */
export type CompletionRequest = {
  system: string;
  prompt: string;
  maxTokens: number;
  /** JSON Schema for structured output, when the provider supports it. */
  jsonSchema?: { name: string; schema: Record<string, unknown> };
};

export type CompletionResponse = {
  text: string;
  inputTokens: number;
  outputTokens: number;
};

export interface LLMClient {
  complete(request: CompletionRequest): Promise<CompletionResponse>;
}
