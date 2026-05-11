import OpenAI from 'openai'
import { calculate } from '../cost/calculator'
import type {
  AIModel,
  HealthStatus,
  IProviderAdapter,
  ProviderCapabilities,
  ProviderConfig,
  StreamChunk,
  UnifiedChatRequest,
} from './types'

export class GrokAdapter implements IProviderAdapter {
  readonly id = 'grok'
  readonly name = 'Grok (xAI)'
  readonly color = '#38bdf8'
  readonly emoji = '🔷'
  healthStatus: 'healthy' | 'degraded' | 'down' | 'unknown' = 'unknown'

  readonly capabilities: ProviderCapabilities = {
    streaming: true,
    vision: true,
    toolUse: true,
    embedding: false,
    maxContextTokens: 131_072,
  }

  readonly models: AIModel[] = [
    {
      id: 'grok-2',
      name: 'Grok-2',
      inputCostPer1M: 2.0,
      outputCostPer1M: 10.0,
      maxTokens: 4096,
      supportsVision: false,
    },
    {
      id: 'grok-2-mini',
      name: 'Grok-2 Mini',
      inputCostPer1M: 0.2,
      outputCostPer1M: 0.4,
      maxTokens: 4096,
      supportsVision: false,
    },
  ]

  private client: OpenAI | null = null

  async initialize(config: ProviderConfig): Promise<void> {
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseUrl || 'https://api.x.ai/v1',
      timeout: config.timeoutMs ?? 60_000,
      maxRetries: 0,
    })
    this.healthStatus = 'healthy'
  }

  async healthCheck(): Promise<HealthStatus> {
    if (!this.client) return { healthy: false, error: 'Not initialized', checkedAt: Date.now() }
    return { healthy: true, checkedAt: Date.now() }
  }

  dispose(): void {
    this.client = null
    this.healthStatus = 'unknown'
  }

  async *stream(request: UnifiedChatRequest): AsyncGenerator<StreamChunk> {
    if (!this.client) throw new Error('Grok adapter not initialized')

    const messages = request.messages.map((m) => ({ role: m.role, content: m.content }))
    if (request.systemPrompt) {
      messages.unshift({ role: 'system', content: request.systemPrompt })
    }

    let inputTokens = 0
    let outputTokens = 0

    try {
      const stream = await this.client.chat.completions.create({
        model: request.model || 'grok-2',
        max_tokens: request.maxTokens ?? 4096,
        temperature: request.temperature,
        messages: messages as OpenAI.ChatCompletionMessageParam[],
        stream: true,
      })

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content
        if (delta) {
          yield { type: 'text_delta', delta, provider: this.id, requestId: request.conversationId }
        }
        if (chunk.usage) {
          inputTokens = chunk.usage.prompt_tokens
          outputTokens = chunk.usage.completion_tokens
        }
      }

      const usage = { input: inputTokens, output: outputTokens, total: inputTokens + outputTokens }
      yield {
        type: 'done',
        usage,
        cost: calculate(this.id, request.model, usage),
        provider: this.id,
        requestId: request.conversationId,
      }
    } catch (error: any) {
      this.healthStatus = 'degraded'
      yield { type: 'error', error: error.message, provider: this.id, requestId: request.conversationId }
    }
  }
}
