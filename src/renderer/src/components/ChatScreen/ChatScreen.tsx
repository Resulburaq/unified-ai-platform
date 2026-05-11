import React, { useRef, useEffect } from 'react'
import { GitCompare, MessageSquare } from 'lucide-react'
import { useChatStore } from '../../store/chat.store'
import { ProviderResponse } from './ProviderResponse'
import { MessageInput } from './MessageInput'
import { ProviderPanel } from '../ProviderPanel/ProviderPanel'
import { CompareMode } from '../CompareMode/CompareMode'
import { MarkdownRenderer } from './MarkdownRenderer'

export function ChatScreen(): React.ReactElement {
  const { messages, viewMode, setViewMode, activeSession, isStreaming } = useChatStore()
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isStreaming])

  const lastAiMessage = messages.filter((m) => m.role === 'assistant').at(-1)
  const isMultiResponse = (lastAiMessage?.responses?.length ?? 0) > 1

  return (
    <div className="flex flex-col h-full">
      <div
        className="flex items-center justify-between px-4 py-2 flex-shrink-0"
        style={{ borderBottom: '1px solid #1e1e2e' }}
      >
        <span className="text-xs" style={{ color: '#5050a0', fontFamily: 'IBM Plex Mono' }}>
          {isStreaming ? (
            <span style={{ color: '#a78bfa' }}>● Streaming...</span>
          ) : messages.length > 0 ? (
            `${messages.filter((m) => m.role === 'user').length} messages`
          ) : (
            'New conversation'
          )}
        </span>

        {isMultiResponse && (
          <div
            className="flex rounded-lg overflow-hidden"
            style={{ border: '1px solid #1e1e2e' }}
          >
            {[
              { mode: 'chat' as const, icon: <MessageSquare size={11} />, label: 'Chat' },
              { mode: 'compare' as const, icon: <GitCompare size={11} />, label: 'Compare' },
            ].map(({ mode, icon, label }) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs transition-colors"
                style={{
                  background: viewMode === mode ? 'rgba(124,58,237,0.2)' : 'transparent',
                  color: viewMode === mode ? '#a78bfa' : '#9090b0',
                }}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <EmptyState />
        ) : viewMode === 'compare' && lastAiMessage ? (
          <CompareMode message={lastAiMessage} />
        ) : (
          <div className="p-4 space-y-6">
            {messages.map((msg) => (
              <div key={msg.id} className="animate-slide-up">
                {msg.role === 'user' ? (
                  <div className="flex justify-end">
                    <div
                      className="max-w-2xl px-4 py-3 rounded-2xl rounded-tr-sm text-sm"
                      style={{
                        background: 'linear-gradient(135deg, rgba(124,58,237,0.25), rgba(79,70,229,0.2))',
                        border: '1px solid rgba(124,58,237,0.3)',
                        color: '#e2e2f0',
                        userSelect: 'text',
                      }}
                    >
                      <MarkdownRenderer content={msg.content} />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {(msg.responses?.length ?? 0) === 0 && (
                      <div style={{ color: '#5050a0', fontSize: 12 }}>Waiting for providers...</div>
                    )}
                    {(msg.responses ?? []).map((r) => (
                      <ProviderResponse
                        key={r.provider}
                        response={r}
                        sessionId={msg.sessionId!}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <ProviderPanel />
      <MessageInput />
    </div>
  )
}

function EmptyState(): React.ReactElement {
  const suggestions = [
    'Write a Python function to parse JSON',
    'Explain the difference between TCP and UDP',
    'Draft a professional email declining a meeting',
    'What are the pros and cons of microservices?',
  ]

  const { } = useChatStore()

  return (
    <div className="flex flex-col items-center justify-center h-full p-8 gap-8">
      <div className="text-center">
        <div className="text-5xl mb-4">🧠</div>
        <h2 className="text-xl font-semibold mb-2" style={{ color: '#e2e2f0' }}>
          Unified AI Platform
        </h2>
        <p className="text-sm" style={{ color: '#9090b0' }}>
          Query multiple AI models simultaneously and compare responses in real-time
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 w-full max-w-lg">
        {suggestions.map((s) => (
          <button
            key={s}
            className="text-left px-4 py-3 rounded-xl text-xs transition-all"
            style={{
              background: '#111118',
              border: '1px solid #1e1e2e',
              color: '#9090b0',
            }}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}
