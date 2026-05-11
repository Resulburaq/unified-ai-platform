import { EventEmitter } from 'events'
import { v4 as uuid } from 'uuid'
import type { AdapterRegistry } from '../providers/registry'
import type { UnifiedChatRequest, StreamChunk, CostBreakdown, TokenUsage } from '../providers/types'
import { CircuitBreaker } from './circuit-breaker'
import { DatabaseService } from '../database/db'

export interface OrchestrationRequest {
  id: string
  chatRequest: UnifiedChatRequest
  targetProviders: string[] | 'all' | 'single'
  primaryProvider?: string
  fallbackChain?: string[]
}

export interface ProviderResult {
  provider: string
  status: 'loading' | 'streaming' | 'complete' | 'error'
  content: string
  usage?: TokenUsage
  cost?: CostBreakdown
  latencyMs?: number
  error?: string
}

export class OrchestrationEngine extends EventEmitter {
  private circuitBreakers = new Map<string, CircuitBreaker>()
  private fallbackChains: Record<string, string[]> = {
    claude: ['openai', 'gemini', 'deepseek'],
    openai: ['claude', 'gemini', 'deepseek'],
    gemini: ['claude', 'openai', 'deepseek'],
    grok: ['openai', 'claude'],
    deepseek: ['openai', 'gemini'],
    mistral: ['openai', 'claude'],
  }

  constructor(
    private registry: AdapterRegistry,
    private db: DatabaseService
  ) {
    super()
  }

  private getCircuitBreaker(providerId: string): CircuitBreaker {
    if (!this.circuitBreakers.has(providerId)) {
      this.circuitBreakers.set(providerId, new CircuitBreaker(providerId))
    }
    return this.circuitBreakers.get(providerId)!
  }

  async orchestrate(request: OrchestrationRequest): Promise<string> {
    const sessionId = uuid()
    const targets = this.resolveTargets(request)

    if (targets.length === 0) {
      this.emit('error', { sessionId, error: 'No active providers configured' })
      return sessionId
    }

    const tasks = targets.map((providerId) =>
      this.runProvider(providerId, request, sessionId)
    )

    Promise.allSettled(tasks).then(() => {
      this.emit('session:complete', { sessionId })
    })

    return sessionId
  }

  private resolveTargets(request: OrchestrationRequest): string[] {
    const active = this.registry.getActive().map((a) => a.id)
    if (request.targetProviders === 'all') return active
    if (request.targetProviders === 'single') {
      return request.primaryProvider && active.includes(request.primaryProvider)
        ? [request.primaryProvider]
        : active.slice(0, 1)
    }
    return request.targetProviders.filter((id) => active.includes(id))
  }

  private async runProvider(
    providerId: string,
    request: OrchestrationRequest,
    sessionId: string
  ): Promise<void> {
    const startTime = Date.now()
    const adapter = this.registry.get(providerId)
    const cb = this.getCircuitBreaker(providerId)

    this.emit('provider:start', { sessionId, provider: providerId })

    let fullContent = ''

    try {
      await cb.execute(async () => {
        for await (const chunk of adapter.stream(request.chatRequest)) {
          if (chunk.type === 'text_delta') {
            fullContent += chunk.delta
            this.emit('provider:chunk', {
              sessionId,
              provider: providerId,
              delta: chunk.delta,
            })
          }
          if (chunk.type === 'done') {
            const latencyMs = Date.now() - startTime
            this.emit('provider:complete', {
              sessionId,
              provider: providerId,
              content: fullContent,
              usage: chunk.usage,
              cost: chunk.cost,
              latencyMs,
            })
            await this.db.saveMessage({
              id: uuid(),
              conversationId: request.chatRequest.conversationId,
              role: 'assistant',
              content: fullContent,
              providerId,
              model: request.chatRequest.model,
              inputTokens: chunk.usage?.input ?? 0,
              outputTokens: chunk.usage?.output ?? 0,
              costUSD: chunk.cost?.total ?? 0,
              latencyMs,
              createdAt: Date.now(),
            })
          }
          if (chunk.type === 'error') {
            throw new Error(chunk.error)
          }
        }
      })
    } catch (error: any) {
      const isFallback = request.fallbackChain?.includes(providerId)
      if (!isFallback) {
        await this.tryFallback(providerId, request, sessionId)
      }
      this.emit('provider:error', {
        sessionId,
        provider: providerId,
        error: error.message,
      })
    }
  }

  private async tryFallback(
    failedProvider: string,
    request: OrchestrationRequest,
    sessionId: string
  ): Promise<void> {
    const chain = this.fallbackChains[failedProvider] ?? []
    const activeIds = this.registry.getActive().map((a) => a.id)

    for (const fallbackId of chain) {
      if (activeIds.includes(fallbackId)) {
        this.emit('provider:fallback', { sessionId, from: failedProvider, to: fallbackId })
        await this.runProvider(fallbackId, {
          ...request,
          fallbackChain: [...(request.fallbackChain ?? []), failedProvider],
        }, sessionId)
        return
      }
    }
  }
}
