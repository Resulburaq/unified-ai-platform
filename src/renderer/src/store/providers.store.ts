import { create } from 'zustand'

export interface ProviderInfo {
  id: string
  name: string
  color: string
  emoji: string
  models: Array<{
    id: string
    name: string
    inputCostPer1M: number
    outputCostPer1M: number
    maxTokens: number
    supportsVision: boolean
  }>
  capabilities: {
    streaming: boolean
    vision: boolean
    toolUse: boolean
    embedding: boolean
    maxContextTokens: number
  }
  healthStatus: 'healthy' | 'degraded' | 'down' | 'unknown'
  isActive: boolean
}

interface ProvidersState {
  providers: ProviderInfo[]
  selectedProviders: string[]
  selectionMode: 'single' | 'multi' | 'all'
  isLoading: boolean

  loadProviders: () => Promise<void>
  activateProvider: (id: string, apiKey: string, model?: string, baseUrl?: string) => Promise<void>
  deactivateProvider: (id: string) => Promise<void>
  setSelectedProviders: (ids: string[]) => void
  setSelectionMode: (mode: 'single' | 'multi' | 'all') => void
  refreshHealth: () => Promise<void>
}

export const useProvidersStore = create<ProvidersState>((set, get) => ({
  providers: [],
  selectedProviders: [],
  selectionMode: 'single',
  isLoading: false,

  loadProviders: async () => {
    set({ isLoading: true })
    try {
      const providers = await window.api.providers.list()
      const active = providers.filter((p: ProviderInfo) => p.isActive)
      set({
        providers,
        selectedProviders: active.length > 0 ? [active[0].id] : [],
      })
    } finally {
      set({ isLoading: false })
    }
  },

  activateProvider: async (id, apiKey, model, baseUrl) => {
    await window.api.providers.activate({ providerId: id, apiKey, model, baseUrl })
    await get().loadProviders()
  },

  deactivateProvider: async (id) => {
    await window.api.providers.deactivate(id)
    await get().loadProviders()
  },

  setSelectedProviders: (ids) => {
    set({ selectedProviders: ids })
  },

  setSelectionMode: (mode) => {
    set({ selectionMode: mode })
  },

  refreshHealth: async () => {
    const health = await window.api.providers.health()
    set((state) => ({
      providers: state.providers.map((p) => ({
        ...p,
        healthStatus: health[p.id]?.healthy ? 'healthy' : health[p.id] ? 'down' : p.healthStatus,
      })),
    }))
  },
}))
