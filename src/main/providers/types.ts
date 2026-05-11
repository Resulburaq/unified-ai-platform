export interface ProviderCapabilities {
  streaming: boolean
  vision: boolean
  toolUse: boolean
  embedding: boolean
  maxContextTokens: number
}

export interface AIModel {
  id: string
  name: string
  inputCostPer1M: number
  outputCostPer1M: number
  maxTokens: number
  supportsVision: boolean
}

export interface NormalizedMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
}

export interface UnifiedChatRequest {
  conversationId: string
  messages: NormalizedMessage[]
  model: string
  temperature?: number
  maxTokens?: number
  systemPrompt?: string
  stream?: boolean
}

export interface TokenUsage {
  input: number
  output: number
  total: number
}

export interface CostBreakdown {
  inputCost: number
  outputCost: number
  total: number
  currency: 'USD'
}

export interface StreamChunk {
  type: 'text_delta' | 'done' | 'error'
  delta?: string
  usage?: TokenUsage
  cost?: CostBreakdown
  error?: string
  provider: string
  requestId: string
}

export interface HealthStatus {
  healthy: boolean
  latencyMs?: number
  error?: string
  checkedAt: number
}

export interface ProviderConfig {
  apiKey: string
  baseUrl?: string
  timeoutMs?: number
  requestsPerMinute?: number
  tokensPerMinute?: number
  dailyBudgetUSD?: number
}

export interface IProviderAdapter {
  readonly id: string
  readonly name: string
  readonly color: string
  readonly emoji: string
  readonly capabilities: ProviderCapabilities
  readonly models: AIModel[]
  healthStatus: 'healthy' | 'degraded' | 'down' | 'unknown'

  initialize(config: ProviderConfig): Promise<void>
  healthCheck(): Promise<HealthStatus>
  dispose(): void
  stream(request: UnifiedChatRequest): AsyncGenerator<StreamChunk>
}
