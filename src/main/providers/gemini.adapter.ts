import { GoogleGenerativeAI } from '@google/generative-ai'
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

export class GeminiAdapter implements IProviderAdapter {
  readonly id = 'gemini'
  readonly name = 'Gemini (Google)'
  readonly color = '#60a5fa'
  readonly emoji = '🔵'
  healthStatus: 'healthy' | 'degraded' | 'down' | 'unknown' = 'unknown'

  readonly capabilities: ProviderCapabilities = {
    streaming: true,
    vision: true,
    toolUse: true,
    embedding: true,
    maxContextTokens: 1_000_000,
  }

  readonly models: AIModel[] = [
    {
      id: 'gemini-1.5-pro',
      name: 'Gemini 1.5 Pro',
      inputCostPer1M: 3.5,
      outputCostPer1M: 10.5,
      maxTokens: 8192,
      supportsVision: true,
    },
    {
      id: 'gemini-1.5-flash',
      name: 'Gemini 1.5 Flash',
      inputCostPer1M: 0.075,
      outputCostPer1M: 0.3,
      maxTokens: 8192,
      supportsVision: true,
    },
  ]

  private client: GoogleGenerativeAI | null = null

  async initialize(config: ProviderConfig): Promise<void> {
    this.client = new GoogleGenerativeAI(config.apiKey)
    this.healthStatus = 'healthy'
  }

  async healthCheck(): Promise<HealthStatus> {
    if (!this.client) return { healthy: false, error: 'Not initialized', checkedAt: Date.now() }
    const start = Date.now()
    try {
      const model = this.client.getGenerativeModel({ model: 'gemini-1.5-flash' })
      await model.generateContent('ping')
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
    if (!this.client) throw new Error('Gemini adapter not initialized')

    try {
      const model = this.client.getGenerativeModel({
        model: request.model || 'gemini-1.5-pro',
        systemInstruction: request.systemPrompt,
      })

      const history = request.messages
        .filter((m) => m.role !== 'system')
        .slice(0, -1)
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }))

      const lastMessage = request.messages.filter((m) => m.role !== 'system').at(-1)
      if (!lastMessage) throw new Error('No user message found')

      const chat = model.startChat({ history })
      const result = await chat.sendMessageStream(lastMessage.content)

      let inputTokens = 0
      let outputTokens = 0

      for await (const chunk of result.stream) {
        const delta = chunk.text()
        if (delta) {
          yield {
            type: 'text_delta',
            delta,
            provider: this.id,
            requestId: request.conversationId,
          }
        }
      }

      const finalResponse = await result.response
      inputTokens = finalResponse.usageMetadata?.promptTokenCount ?? 0
      outputTokens = finalResponse.usageMetadata?.candidatesTokenCount ?? 0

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
