import type { CostBreakdown, TokenUsage } from '../providers/types'

const PRICING: Record<string, Record<string, { input: number; output: number }>> = {
  claude: {
    'claude-3-5-sonnet-20241022': { input: 3.0, output: 15.0 },
    'claude-3-opus-20240229': { input: 15.0, output: 75.0 },
    'claude-3-haiku-20240307': { input: 0.25, output: 1.25 },
    default: { input: 3.0, output: 15.0 },
  },
  openai: {
    'gpt-4o': { input: 5.0, output: 15.0 },
    'gpt-4o-mini': { input: 0.15, output: 0.6 },
    'gpt-4-turbo': { input: 10.0, output: 30.0 },
    default: { input: 5.0, output: 15.0 },
  },
  gemini: {
    'gemini-1.5-pro': { input: 3.5, output: 10.5 },
    'gemini-1.5-flash': { input: 0.075, output: 0.3 },
    'gemini-pro': { input: 0.5, output: 1.5 },
    default: { input: 3.5, output: 10.5 },
  },
  grok: {
    'grok-2': { input: 2.0, output: 10.0 },
    'grok-2-mini': { input: 0.2, output: 0.4 },
    default: { input: 2.0, output: 10.0 },
  },
  deepseek: {
    'deepseek-chat': { input: 0.27, output: 1.1 },
    'deepseek-reasoner': { input: 0.55, output: 2.19 },
    default: { input: 0.27, output: 1.1 },
  },
  mistral: {
    'mistral-large-latest': { input: 3.0, output: 9.0 },
    'mistral-small-latest': { input: 0.1, output: 0.3 },
    default: { input: 3.0, output: 9.0 },
  },
  ollama: {
    default: { input: 0, output: 0 },
  },
  perplexity: {
    'sonar-pro': { input: 1.0, output: 1.0 },
    sonar: { input: 0.5, output: 0.5 },
    default: { input: 1.0, output: 1.0 },
  },
}

export function calculate(
  providerId: string,
  modelId: string,
  usage: TokenUsage,
): CostBreakdown {
  const providerPricing = PRICING[providerId] ?? { default: { input: 0, output: 0 } }
  const modelPricing = providerPricing[modelId] ?? providerPricing['default'] ?? { input: 0, output: 0 }

  const inputCost = (usage.input / 1_000_000) * modelPricing.input
  const outputCost = (usage.output / 1_000_000) * modelPricing.output

  return {
    inputCost,
    outputCost,
    total: inputCost + outputCost,
    currency: 'USD',
  }
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}
