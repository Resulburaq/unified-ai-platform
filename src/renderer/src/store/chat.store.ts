import { create } from 'zustand'

export interface ProviderResponse {
  provider: string
  providerName: string
  color: string
  emoji: string
  status: 'loading' | 'streaming' | 'complete' | 'error' | 'fallback'
  content: string
  usage?: { input: number; output: number; total: number }
  cost?: { inputCost: number; outputCost: number; total: number; currency: string }
  latencyMs?: number
  error?: string
  rating?: number
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: number
  responses?: ProviderResponse[]
  sessionId?: string
}

export interface Conversation {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  providerIds: string[]
  mode: string
}

interface ChatState {
  conversations: Conversation[]
  activeConversationId: string | null
  messages: ChatMessage[]
  activeSession: string | null
  isStreaming: boolean
  viewMode: 'chat' | 'compare'

  loadConversations: () => Promise<void>
  selectConversation: (id: string) => Promise<void>
  newConversation: () => void
  archiveConversation: (id: string) => Promise<void>
  renameConversation: (id: string, title: string) => Promise<void>

  addUserMessage: (content: string, sessionId: string, conversationId: string) => void
  onProviderStart: (provider: string, sessionId: string, providerName: string, color: string, emoji: string) => void
  onProviderChunk: (provider: string, sessionId: string, delta: string) => void
  onProviderComplete: (provider: string, sessionId: string, usage: any, cost: any, latencyMs: number) => void
  onProviderError: (provider: string, sessionId: string, error: string) => void
  onSessionComplete: (sessionId: string) => void

  setRating: (sessionId: string, provider: string, rating: number) => void
  setViewMode: (mode: 'chat' | 'compare') => void
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messages: [],
  activeSession: null,
  isStreaming: false,
  viewMode: 'chat',

  loadConversations: async () => {
    const conversations = await window.api.conversations.list()
    set({ conversations })
  },

  selectConversation: async (id) => {
    const rawMessages = await window.api.conversations.messages(id)
    const messages = buildMessagesFromRaw(rawMessages)
    set({ activeConversationId: id, messages })
  },

  newConversation: () => {
    set({ activeConversationId: null, messages: [], activeSession: null })
  },

  archiveConversation: async (id) => {
    await window.api.conversations.archive(id)
    const { activeConversationId } = get()
    if (activeConversationId === id) {
      set({ activeConversationId: null, messages: [] })
    }
    await get().loadConversations()
  },

  renameConversation: async (id, title) => {
    await window.api.conversations.rename(id, title)
    await get().loadConversations()
  },

  addUserMessage: (content, sessionId, conversationId) => {
    const msg: ChatMessage = {
      id: `user-${sessionId}`,
      role: 'user',
      content,
      timestamp: Date.now(),
    }
    const aiMsg: ChatMessage = {
      id: `ai-${sessionId}`,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      responses: [],
      sessionId,
    }
    set((state) => ({
      messages: [...state.messages, msg, aiMsg],
      activeSession: sessionId,
      activeConversationId: state.activeConversationId ?? conversationId,
      isStreaming: true,
    }))
    get().loadConversations()
  },

  onProviderStart: (provider, sessionId, providerName, color, emoji) => {
    set((state) => ({
      messages: state.messages.map((m) => {
        if (m.sessionId !== sessionId) return m
        const existing = m.responses?.find((r) => r.provider === provider)
        if (existing) return m
        return {
          ...m,
          responses: [
            ...(m.responses ?? []),
            {
              provider,
              providerName,
              color,
              emoji,
              status: 'loading',
              content: '',
            },
          ],
        }
      }),
    }))
  },

  onProviderChunk: (provider, sessionId, delta) => {
    set((state) => ({
      messages: state.messages.map((m) => {
        if (m.sessionId !== sessionId) return m
        return {
          ...m,
          responses: (m.responses ?? []).map((r) =>
            r.provider === provider
              ? { ...r, status: 'streaming' as const, content: r.content + delta }
              : r
          ),
        }
      }),
    }))
  },

  onProviderComplete: (provider, sessionId, usage, cost, latencyMs) => {
    set((state) => ({
      messages: state.messages.map((m) => {
        if (m.sessionId !== sessionId) return m
        return {
          ...m,
          responses: (m.responses ?? []).map((r) =>
            r.provider === provider
              ? { ...r, status: 'complete' as const, usage, cost, latencyMs }
              : r
          ),
        }
      }),
    }))
  },

  onProviderError: (provider, sessionId, error) => {
    set((state) => ({
      messages: state.messages.map((m) => {
        if (m.sessionId !== sessionId) return m
        return {
          ...m,
          responses: (m.responses ?? []).map((r) =>
            r.provider === provider ? { ...r, status: 'error' as const, error } : r
          ),
        }
      }),
    }))
  },

  onSessionComplete: (_sessionId) => {
    set({ isStreaming: false })
  },

  setRating: (sessionId, provider, rating) => {
    set((state) => ({
      messages: state.messages.map((m) => {
        if (m.sessionId !== sessionId) return m
        return {
          ...m,
          responses: (m.responses ?? []).map((r) =>
            r.provider === provider ? { ...r, rating } : r
          ),
        }
      }),
    }))
  },

  setViewMode: (mode) => set({ viewMode: mode }),
}))

function buildMessagesFromRaw(rows: any[]): ChatMessage[] {
  const grouped = new Map<string, ChatMessage>()
  const result: ChatMessage[] = []

  for (const row of rows) {
    if (row.role === 'user') {
      result.push({
        id: row.id,
        role: 'user',
        content: row.content,
        timestamp: row.createdAt,
      })
    } else if (row.role === 'assistant') {
      const sessionId = `hist-${row.id}`
      if (!grouped.has(sessionId)) {
        const aiMsg: ChatMessage = {
          id: row.id,
          role: 'assistant',
          content: row.content,
          timestamp: row.createdAt,
          responses: [],
          sessionId,
        }
        grouped.set(sessionId, aiMsg)
        result.push(aiMsg)
      }
      if (row.providerId) {
        const msg = grouped.get(sessionId)!
        msg.responses!.push({
          provider: row.providerId,
          providerName: row.providerId,
          color: '#a78bfa',
          emoji: '🤖',
          status: 'complete',
          content: row.content,
          usage: { input: row.inputTokens, output: row.outputTokens, total: row.inputTokens + row.outputTokens },
          cost: { inputCost: 0, outputCost: 0, total: row.costUSD, currency: 'USD' },
          latencyMs: row.latencyMs,
        })
      }
    }
  }

  return result
}
