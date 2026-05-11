import React from 'react'
import { ProviderResponse } from '../ChatScreen/ProviderResponse'
import type { ChatMessage } from '../../store/chat.store'

interface Props {
  message: ChatMessage
}

export function CompareMode({ message }: Props): React.ReactElement {
  const responses = message.responses ?? []

  if (responses.length === 0) {
    return (
      <div className="flex items-center justify-center h-full" style={{ color: '#5050a0' }}>
        No responses to compare
      </div>
    )
  }

  const gridCols =
    responses.length === 1 ? 'grid-cols-1' :
    responses.length === 2 ? 'grid-cols-2' :
    responses.length <= 4 ? 'grid-cols-2' :
    'grid-cols-3'

  return (
    <div className="h-full flex flex-col p-4 gap-4 overflow-y-auto">
      <div className="flex items-center gap-3 flex-shrink-0">
        <span className="text-xs font-mono uppercase tracking-widest" style={{ color: '#5050a0' }}>
          // Compare Mode
        </span>
        <span
          className="text-xs px-2 py-0.5 rounded"
          style={{ background: 'rgba(124,58,237,0.15)', color: '#a78bfa', fontFamily: 'IBM Plex Mono' }}
        >
          {responses.length} responses
        </span>
      </div>

      <div className={`grid ${gridCols} gap-4`} style={{ flex: 1 }}>
        {responses.map((r) => (
          <ProviderResponse
            key={r.provider}
            response={r}
            sessionId={message.sessionId!}
            compact
          />
        ))}
      </div>

      {responses.some((r) => r.rating) && (
        <div
          className="flex-shrink-0 p-3 rounded-xl"
          style={{ background: '#111118', border: '1px solid #1e1e2e' }}
        >
          <div className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: '#5050a0' }}>
            Ratings
          </div>
          <div className="flex flex-wrap gap-3">
            {responses
              .filter((r) => r.rating)
              .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
              .map((r) => (
                <div key={r.provider} className="flex items-center gap-2 text-xs">
                  <span>{r.emoji}</span>
                  <span style={{ color: r.color }}>{r.providerName.split(' ')[0]}</span>
                  <span style={{ color: '#f59e0b' }}>{'★'.repeat(r.rating ?? 0)}</span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  )
}
