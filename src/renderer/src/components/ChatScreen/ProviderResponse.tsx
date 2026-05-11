import React from 'react'
import { Clock, DollarSign, Star, AlertCircle, Loader2 } from 'lucide-react'
import { MarkdownRenderer } from './MarkdownRenderer'
import type { ProviderResponse as IProviderResponse } from '../../store/chat.store'
import { useChatStore } from '../../store/chat.store'

interface Props {
  response: IProviderResponse
  sessionId: string
  compact?: boolean
}

export function ProviderResponse({ response, sessionId, compact }: Props): React.ReactElement {
  const { setRating } = useChatStore()
  const isStreaming = response.status === 'streaming'
  const isLoading = response.status === 'loading'
  const isError = response.status === 'error'

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{
        background: '#111118',
        border: `1px solid ${response.color}25`,
        boxShadow: isStreaming ? `0 0 0 1px ${response.color}30` : undefined,
      }}
    >
      <div
        className="flex items-center justify-between px-3 py-2"
        style={{
          background: `${response.color}0f`,
          borderBottom: `1px solid ${response.color}20`,
        }}
      >
        <div className="flex items-center gap-2">
          <span className="text-sm">{response.emoji}</span>
          <span className="text-xs font-semibold" style={{ color: response.color }}>
            {response.providerName}
          </span>
          {isLoading && (
            <Loader2 size={10} className="animate-spin" style={{ color: response.color }} />
          )}
          {isStreaming && (
            <span
              className="w-1.5 h-1.5 rounded-full animate-pulse"
              style={{ background: response.color }}
            />
          )}
          {isError && <AlertCircle size={10} style={{ color: '#ef4444' }} />}
          {response.status === 'complete' && (
            <span
              className="text-xs px-1.5 py-0.5 rounded"
              style={{
                background: '#22c55e18',
                color: '#22c55e',
                fontFamily: 'IBM Plex Mono',
                fontSize: 9,
              }}
            >
              done
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {response.latencyMs && (
            <span className="flex items-center gap-1 text-xs" style={{ color: '#5050a0', fontFamily: 'IBM Plex Mono', fontSize: 10 }}>
              <Clock size={9} />
              {(response.latencyMs / 1000).toFixed(1)}s
            </span>
          )}
          {response.cost && response.cost.total > 0 && (
            <span className="flex items-center gap-1 text-xs" style={{ color: '#5050a0', fontFamily: 'IBM Plex Mono', fontSize: 10 }}>
              <DollarSign size={9} />
              {response.cost.total < 0.001
                ? '<$0.001'
                : `$${response.cost.total.toFixed(4)}`}
            </span>
          )}
          {response.usage && (
            <span style={{ color: '#5050a0', fontFamily: 'IBM Plex Mono', fontSize: 10 }}>
              {response.usage.total.toLocaleString()} tok
            </span>
          )}
          {response.status === 'complete' && (
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setRating(sessionId, response.provider, star)}
                  className="transition-colors"
                >
                  <Star
                    size={10}
                    fill={response.rating && response.rating >= star ? '#f59e0b' : 'none'}
                    style={{ color: response.rating && response.rating >= star ? '#f59e0b' : '#3a3a5e' }}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className={`${compact ? 'p-3' : 'p-4'}`}>
        {isLoading && (
          <div className="flex items-center gap-2" style={{ color: '#5050a0' }}>
            <Loader2 size={12} className="animate-spin" />
            <span className="text-xs">Connecting to {response.providerName}...</span>
          </div>
        )}
        {isError && (
          <div
            className="flex items-center gap-2 text-xs p-3 rounded-lg"
            style={{ background: 'rgba(239,68,68,0.08)', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.2)' }}
          >
            <AlertCircle size={12} />
            {response.error}
          </div>
        )}
        {(isStreaming || response.status === 'complete') && response.content && (
          <MarkdownRenderer content={response.content} streaming={isStreaming} />
        )}
      </div>
    </div>
  )
}
