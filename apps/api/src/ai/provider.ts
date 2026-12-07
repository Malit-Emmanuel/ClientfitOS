/**
 * Provider-agnostic AI interface (Q-30). Anthropic is the first provider; another can be
 * added later only after it passes the golden test set. Clients never pick a provider.
 */
export interface CompletionRequest {
  system: string;
  user: string;
  maxTokens: number;
}

export interface CompletionResult {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  /** Why the model stopped; "max_tokens" means the answer was cut off. */
  stopReason?: string;
}

export interface AiProvider {
  readonly name: string;
  complete(req: CompletionRequest): Promise<CompletionResult>;
}

export class AnthropicProvider implements AiProvider {
  readonly name = "anthropic";

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async complete(req: CompletionRequest): Promise<CompletionResult> {
    const res = await this.fetchFn("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: req.maxTokens,
        system: req.system,
        messages: [{ role: "user", content: req.user }],
      }),
    });
    if (!res.ok) {
      // Never echo the response body: it could contain request details.
      throw new Error(`AI provider error (HTTP ${res.status})`);
    }
    const body = (await res.json()) as {
      model: string;
      content: { type: string; text?: string }[];
      usage: { input_tokens: number; output_tokens: number };
      stop_reason?: string;
    };
    const text = body.content
      .filter((c) => c.type === "text")
      .map((c) => c.text ?? "")
      .join("\n")
      .trim();
    return { text, model: body.model, inputTokens: body.usage.input_tokens, outputTokens: body.usage.output_tokens, stopReason: body.stop_reason };
  }
}
