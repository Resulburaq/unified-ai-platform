import type { HealthStatus, IProviderAdapter, ProviderConfig } from './types'
import { ClaudeAdapter } from './claude.adapter'
import { OpenAIAdapter } from './openai.adapter'
import { GeminiAdapter } from './gemini.adapter'
import { GrokAdapter } from './grok.adapter'
import { DeepSeekAdapter } from './deepseek.adapter'
import { MistralAdapter } from './mistral.adapter'
import { OllamaAdapter } from './ollama.adapter'

export class AdapterRegistry {
  private adapters = new Map<string, IProviderAdapter>()
  private configs = new Map<string, ProviderConfig>()

  constructor() {
    this.register(new ClaudeAdapter())
    this.register(new OpenAIAdapter())
    this.register(new GeminiAdapter())
    this.register(new GrokAdapter())
    this.register(new DeepSeekAdapter())
    this.register(new MistralAdapter())
    this.register(new OllamaAdapter())
  }

  register(adapter: IProviderAdapter): void {
    this.adapters.set(adapter.id, adapter)
  }

  async activate(providerId: string, config: ProviderConfig): Promise<void> {
    const adapter = this.adapters.get(providerId)
    if (!adapter) throw new Error(`Unknown provider: ${providerId}`)
    await adapter.initialize(config)
    this.configs.set(providerId, config)
  }

  deactivate(providerId: string): void {
    const adapter = this.adapters.get(providerId)
    if (adapter) {
      adapter.dispose()
      this.configs.delete(providerId)
    }
  }

  get(providerId: string): IProviderAdapter {
    const adapter = this.adapters.get(providerId)
    if (!adapter) throw new Error(`Unknown provider: ${providerId}`)
    return adapter
  }

  getAll(): IProviderAdapter[] {
    return [...this.adapters.values()]
  }

  getActive(): IProviderAdapter[] {
    return [...this.adapters.values()].filter((a) => this.configs.has(a.id))
  }

  isActive(providerId: string): boolean {
    return this.configs.has(providerId)
  }

  async healthCheckAll(): Promise<Map<string, HealthStatus>> {
    const results = new Map<string, HealthStatus>()
    await Promise.allSettled(
      [...this.adapters.values()].map(async (adapter) => {
        if (this.configs.has(adapter.id)) {
          const status = await adapter.healthCheck()
          results.set(adapter.id, status)
        }
      })
    )
    return results
  }

  disposeAll(): void {
    this.adapters.forEach((a) => a.dispose())
    this.configs.clear()
  }
}
