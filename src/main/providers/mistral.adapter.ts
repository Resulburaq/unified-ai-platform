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

export class MistralAdapter implements IProviderAdapter {
  readonly id = 'mistral'
  readonly name = 'Mistral AI'
  readonly color = '#fb923c'
  readonly emoji = '🟠'
  healthStatus: 'healthy' | 'degraded' | 'down' | 'unknown' = 'unknown'

  readonly capabilities: ProviderCapabilities = {
    streaming: true,
    vision: false,
    toolUse: true,
    embedding: true,
    maxContextTokens: 128_000,
  }

  readonly models: AIModel[] = [
    {
      id: 'mistral-large-latest',
      name: 'Mistral Large',
      inputCostPer1M: 3.0,
      outputCostPer1M: 9.0,
      maxTokens: 4096,
      supportsVision: false,
    },
    {
      id: 'mistral-small-latest',
      name: 'Mistral Small',
      inputCostPer1M: 0.1,
      outputCostPer1M: 0.3,
      maxTokens: 4096,
      supportsVision: false,
    },
  ]

  private client: OpenAI | null = null

  async initialize(config: ProviderConfig): Promise<void> {
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseUrl || 'https://api.mistral.ai/v1',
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
    if (!this.client) throw new Error('Mistral adapter not initialized')

    const messages = request.messages.map((m) => ({ role: m.role, content: m.content }))
    if (request.systemPrompt) {
      messages.unshift({ role: 'system', content: request.systemPrompt })
    }

    let inputTokens = 0
    let outputTokens = 0

    try {
      const stream = await this.client.chat.completions.create({
        model: request.model || 'mistral-large-latest',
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
