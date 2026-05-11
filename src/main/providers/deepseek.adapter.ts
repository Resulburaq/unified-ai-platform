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

export class DeepSeekAdapter implements IProviderAdapter {
  readonly id = 'deepseek'
  readonly name = 'DeepSeek'
  readonly color = '#f87171'
  readonly emoji = '🔴'
  healthStatus: 'healthy' | 'degraded' | 'down' | 'unknown' = 'unknown'

  readonly capabilities: ProviderCapabilities = {
    streaming: true,
    vision: false,
    toolUse: true,
    embedding: false,
    maxContextTokens: 64_000,
  }

  readonly models: AIModel[] = [
    {
      id: 'deepseek-chat',
      name: 'DeepSeek V3',
      inputCostPer1M: 0.27,
      outputCostPer1M: 1.1,
      maxTokens: 4096,
      supportsVision: false,
    },
    {
      id: 'deepseek-reasoner',
      name: 'DeepSeek R1',
      inputCostPer1M: 0.55,
      outputCostPer1M: 2.19,
      maxTokens: 8192,
      supportsVision: false,
    },
  ]

  private client: OpenAI | null = null

  async initialize(config: ProviderConfig): Promise<void> {
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseUrl || 'https://api.deepseek.com/v1',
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
    if (!this.client) throw new Error('DeepSeek adapter not initialized')

    const messages = request.messages.map((m) => ({ role: m.role, content: m.content }))
    if (request.systemPrompt) {
      messages.unshift({ role: 'system', content: request.systemPrompt })
    }

    let inputTokens = 0
    let outputTokens = 0

    try {
      const stream = await this.client.chat.completions.create({
        model: request.model || 'deepseek-chat',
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
