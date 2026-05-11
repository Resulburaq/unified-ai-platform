import Anthropic from '@anthropic-ai/sdk'
import { calculate, estimateTokens } from '../cost/calculator'
import type {
  AIModel,
  HealthStatus,
  IProviderAdapter,
  ProviderCapabilities,
  ProviderConfig,
  StreamChunk,
  UnifiedChatRequest,
} from './types'

export class ClaudeAdapter implements IProviderAdapter {
  readonly id = 'claude'
  readonly name = 'Claude (Anthropic)'
  readonly color = '#a78bfa'
  readonly emoji = '🟣'
  healthStatus: 'healthy' | 'degraded' | 'down' | 'unknown' = 'unknown'

  readonly capabilities: ProviderCapabilities = {
    streaming: true,
    vision: true,
    toolUse: true,
    embedding: false,
    maxContextTokens: 200_000,
  }

  readonly models: AIModel[] = [
    {
      id: 'claude-3-5-sonnet-20241022',
      name: 'Claude 3.5 Sonnet',
      inputCostPer1M: 3.0,
      outputCostPer1M: 15.0,
      maxTokens: 8192,
      supportsVision: true,
    },
    {
      id: 'claude-3-opus-20240229',
      name: 'Claude 3 Opus',
      inputCostPer1M: 15.0,
      outputCostPer1M: 75.0,
      maxTokens: 4096,
      supportsVision: true,
    },
    {
      id: 'claude-3-haiku-20240307',
      name: 'Claude 3 Haiku',
      inputCostPer1M: 0.25,
      outputCostPer1M: 1.25,
      maxTokens: 4096,
      supportsVision: true,
    },
  ]

  private client: Anthropic | null = null

  async initialize(config: ProviderConfig): Promise<void> {
    this.client = new Anthropic({
      apiKey: config.apiKey,
      maxRetries: 0,
      timeout: config.timeoutMs ?? 60_000,
      baseURL: config.baseUrl,
    })
    this.healthStatus = 'healthy'
  }

  async healthCheck(): Promise<HealthStatus> {
    if (!this.client) return { healthy: false, error: 'Not initialized', checkedAt: Date.now() }
    const start = Date.now()
    try {
      await this.client.messages.create({
        model: 'claude-3-haiku-20240307',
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
    if (!this.client) throw new Error('Claude adapter not initialized')

    const messages = request.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

    const systemMessage = request.messages.find((m) => m.role === 'system')

    let inputTokens = 0
    let outputTokens = 0

    try {
      const stream = this.client.messages.stream({
        model: request.model || 'claude-3-5-sonnet-20241022',
        max_tokens: request.maxTokens ?? 4096,
        system: request.systemPrompt || systemMessage?.content,
        messages,
        temperature: request.temperature,
      })

      for await (const event of stream) {
        if (event.type === 'message_start') {
          inputTokens = event.message.usage.input_tokens
        }
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          yield {
            type: 'text_delta',
            delta: event.delta.text,
            provider: this.id,
            requestId: request.conversationId,
          }
        }
        if (event.type === 'message_delta') {
          outputTokens = event.usage.output_tokens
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
