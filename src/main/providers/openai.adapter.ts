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

export class OpenAIAdapter implements IProviderAdapter {
  readonly id = 'openai'
  readonly name = 'ChatGPT (OpenAI)'
  readonly color = '#34d399'
  readonly emoji = '🟢'
  healthStatus: 'healthy' | 'degraded' | 'down' | 'unknown' = 'unknown'

  readonly capabilities: ProviderCapabilities = {
    streaming: true,
    vision: true,
    toolUse: true,
    embedding: true,
    maxContextTokens: 128_000,
  }

  readonly models: AIModel[] = [
    {
      id: 'gpt-4o',
      name: 'GPT-4o',
      inputCostPer1M: 5.0,
      outputCostPer1M: 15.0,
      maxTokens: 4096,
      supportsVision: true,
    },
    {
      id: 'gpt-4o-mini',
      name: 'GPT-4o mini',
      inputCostPer1M: 0.15,
      outputCostPer1M: 0.6,
      maxTokens: 16384,
      supportsVision: true,
    },
    {
      id: 'gpt-4-turbo',
      name: 'GPT-4 Turbo',
      inputCostPer1M: 10.0,
      outputCostPer1M: 30.0,
      maxTokens: 4096,
      supportsVision: true,
    },
  ]

  private client: OpenAI | null = null

  async initialize(config: ProviderConfig): Promise<void> {
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseUrl,
      timeout: config.timeoutMs ?? 60_000,
      maxRetries: 0,
    })
    this.healthStatus = 'healthy'
  }

  async healthCheck(): Promise<HealthStatus> {
    if (!this.client) return { healthy: false, error: 'Not initialized', checkedAt: Date.now() }
    const start = Date.now()
    try {
      await this.client.chat.completions.create({
        model: 'gpt-4o-mini',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'ping' }],
      })
      this.healthStatus = 'healthy'
      return { healthy: true, latencyMs: Date.now() - start, checkedAt: Date.now() }
    } catch (error: any) {
      this.healthStatus = 'down'
      return { healthy: false, error: error.message, checkedAt: Date.now() }
    }
  }

  dispose(): void {
    this.client = null
    this.healthStatus = 'unknown'
  }

  async *stream(request: UnifiedChatRequest): AsyncGenerator<StreamChunk> {
    if (!this.client) throw new Error('OpenAI adapter not initialized')

    const messages = request.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }))

    if (request.systemPrompt) {
      messages.unshift({ role: 'system', content: request.systemPrompt })
    }

    let inputTokens = 0
    let outputTokens = 0

    try {
      const stream = await this.client.chat.completions.create({
        model: request.model || 'gpt-4o',
        max_tokens: request.maxTokens ?? 4096,
        temperature: request.temperature,
        messages: messages as OpenAI.ChatCompletionMessageParam[],
        stream: true,
        stream_options: { include_usage: true },
      })

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content
        if (delta) {
          yield {
            type: 'text_delta',
            delta,
            provider: this.id,
            requestId: request.conversationId,
          }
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
      yield {
        type: 'error',
        error: error.message,
        provider: this.id,
        requestId: request.conversationId,
      }
    }
  }
}
