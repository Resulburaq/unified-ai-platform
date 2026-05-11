import { create } from 'zustand'

interface SettingsState {
  theme: 'dark'
  defaultSystemPrompt: string
  defaultTemperature: number
  defaultMaxTokens: number
  streamingBatchMs: number
  autoTitle: boolean
  showCostWarning: boolean
  costWarningThresholdUSD: number

  setDefaultSystemPrompt: (v: string) => void
  setDefaultTemperature: (v: number) => void
  setDefaultMaxTokens: (v: number) => void
  setAutoTitle: (v: boolean) => void
  setCostWarning: (show: boolean, threshold: number) => void
}

export const useSettingsStore = create<SettingsState>((set) => ({
  theme: 'dark',
  defaultSystemPrompt: '',
  defaultTemperature: 0.7,
  defaultMaxTokens: 4096,
  streamingBatchMs: 50,
  autoTitle: true,
  showCostWarning: true,
  costWarningThresholdUSD: 0.1,

  setDefaultSystemPrompt: (v) => set({ defaultSystemPrompt: v }),
  setDefaultTemperature: (v) => set({ defaultTemperature: v }),
  setDefaultMaxTokens: (v) => set({ defaultMaxTokens: v }),
  setAutoTitle: (v) => set({ autoTitle: v }),
  setCostWarning: (show, threshold) =>
    set({ showCostWarning: show, costWarningThresholdUSD: threshold }),
}))
