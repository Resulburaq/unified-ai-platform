import type {
  AIModel,
  HealthStatus,
  IProviderAdapter,
  ProviderCapabilities,
  ProviderConfig,
  StreamChunk,
  UnifiedChatRequest,
} from './types'

interface OllamaModel {
  name: string
  modified_at: string
  size: number
}

export class OllamaAdapter implements IProviderAdapter {
  readonly id = 'ollama'
  readonly name = 'Ollama (Local)'
  readonly color = '#94a3b8'
  readonly emoji = '🏠'
  healthStatus: 'healthy' | 'degraded' | 'down' | 'unknown' = 'unknown'

  readonly capabilities: ProviderCapabilities = {
    streaming: true,
    vision: false,
    toolUse: false,
    embedding: true,
    maxContextTokens: 32_768,
  }

  models: AIModel[] = []
  private baseUrl = 'http://localhost:11434'

  async initialize(config: ProviderConfig): Promise<void> {
    this.baseUrl = config.baseUrl || 'http://localhost:11434'
    await this.discoverModels()
    this.healthStatus = 'healthy'
  }

  private async discoverModels(): Promise<void> {
    try {
      const res = await fetch(`${this.baseUrl}/api/tags`, {
        signal: AbortSignal.timeout(5_000),
      })
      if (!res.ok) return
      const data = await res.json() as { models: OllamaModel[] }
      this.models = (data.models || []).map((m) => ({
        id: m.name,
        name: m.name,
        inputCostPer1M: 0,
        outputCostPer1M: 0,
        maxTokens: 4096,
        supportsVision: m.name.includes('llava') || m.name.includes('vision'),
      }))
    } catch {
      this.models = []
    }
  }

  async healthCheck(): Promise<HealthStatus> {
    const start = Date.now()
    try {
      const res = await fetch(`${this.baseUrl}/api/tags`, {
        signal: AbortSignal.timeout(3_000),
      })
      if (res.ok) {
        this.healthStatus = 'healthy'
        return { healthy: true, latencyMs: Date.now() - start, checkedAt: Date.now() }
      }
      this.healthStatus = 'down'
      return { healthy: false, error: `HTTP ${res.status}`, checkedAt: Date.now() }
    } catch (error: any) {
      this.healthStatus = 'down'
      return { healthy: false, error: 'Ollama not running — start with `ollama serve`', checkedAt: Date.now() }
    }
  }

  dispose(): void {
    this.healthStatus = 'unknown'
  }

  async *stream(request: UnifiedChatRequest): AsyncGenerator<StreamChunk> {
    const messages = request.messages.map((m) => ({ role: m.role, content: m.content }))
    if (request.systemPrompt) {
      messages.unshift({ role: 'system', content: request.systemPrompt })
    }

    try {
      const res = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: request.model || this.models[0]?.id || 'llama3',
          messages,
          stream: true,
          options: {
            temperature: request.temperature ?? 0.7,
            num_predict: request.maxTokens ?? 4096,
          },
        }),
        signal: AbortSignal.timeout(120_000),
      })

      if (!res.ok) {
        throw new Error(`Ollama error: ${res.status} ${res.statusText}`)
      }

      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let inputTokens = 0
      let outputTokens = 0

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const lines = decoder.decode(value).split('\n').filter(Boolean)
        for (const line of lines) {
          try {
            const data = JSON.parse(line)
            if (data.message?.content) {
              yield {
                type: 'text_delta',
                delta: data.message.content,
                provider: this.id,
                requestId: request.conversationId,
              }
            }
            if (data.done && data.eval_count) {
              outputTokens = data.eval_count
              inputTokens = data.prompt_eval_count ?? 0
            }
          } catch {}
        }
      }

      const usage = { input: inputTokens, output: outputTokens, total: inputTokens + outputTokens }
      yield {
        type: 'done',
        usage,
        cost: { inputCost: 0, outputCost: 0, total: 0, currency: 'USD' },
        provider: this.id,
        requestId: request.conversationId,
      }
    } catch (error: any) {
      this.healthStatus = 'degraded'
      yield { type: 'error', error: error.message, provider: this.id, requestId: request.conversationId }
    }
  }
}
