import { useEffect } from 'react'
import { useChatStore } from '../store/chat.store'
import { useProvidersStore } from '../store/providers.store'

export function useIpcListeners(): void {
  const chat = useChatStore()
  const { providers } = useProvidersStore()

  useEffect(() => {
    const getProvider = (id: string) => providers.find((p) => p.id === id)

    window.api.ai.onProviderStart((data) => {
      const p = getProvider(data.provider)
      chat.onProviderStart(
        data.provider,
        data.sessionId,
        p?.name ?? data.provider,
        p?.color ?? '#a78bfa',
        p?.emoji ?? '🤖'
      )
    })

    window.api.ai.onProviderChunk((data) => {
      chat.onProviderChunk(data.provider, data.sessionId, data.delta)
    })

    window.api.ai.onProviderComplete((data) => {
      chat.onProviderComplete(
        data.provider,
        data.sessionId,
        data.usage,
        data.cost,
        data.latencyMs
      )
    })

    window.api.ai.onProviderError((data) => {
      chat.onProviderError(data.provider, data.sessionId, data.error)
    })

    window.api.ai.onSessionComplete((data) => {
      chat.onSessionComplete(data.sessionId)
    })

    return () => {
      window.api.ai.removeAllListeners()
    }
  }, [providers])
}
