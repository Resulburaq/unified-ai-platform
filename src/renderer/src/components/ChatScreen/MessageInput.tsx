import React, { useState, useRef, useEffect } from 'react'
import { Send, Square } from 'lucide-react'
import { useChatStore } from '../../store/chat.store'
import { useProvidersStore } from '../../store/providers.store'
import { useSettingsStore } from '../../store/settings.store'

export function MessageInput(): React.ReactElement {
  const [value, setValue] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const { isStreaming, activeConversationId, addUserMessage } = useChatStore()
  const { selectedProviders, selectionMode } = useProvidersStore()
  const { defaultTemperature, defaultMaxTokens, defaultSystemPrompt } = useSettingsStore()

  useEffect(() => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`
  }, [value])

  async function handleSend(): Promise<void> {
    const prompt = value.trim()
    if (!prompt || isStreaming) return
    setValue('')

    const mode =
      selectionMode === 'all' ? 'all' :
      selectedProviders.length > 1 ? 'multi' :
      'single'

    const { sessionId, conversationId } = await window.api.ai.send({
      prompt,
      providerIds: selectionMode === 'all' ? 'all' : selectedProviders,
      mode,
      conversationId: activeConversationId ?? undefined,
      temperature: defaultTemperature,
      systemPrompt: defaultSystemPrompt || undefined,
      maxTokens: defaultMaxTokens,
    })

    addUserMessage(prompt, sessionId, conversationId)
  }

  function handleKeyDown(e: React.KeyboardEvent): void {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div
      className="px-4 pb-4 pt-2 flex-shrink-0"
      style={{ borderTop: '1px solid #1e1e2e' }}
    >
      <div
        className="flex items-end gap-2 rounded-xl p-2"
        style={{
          background: '#16161f',
          border: '1px solid #2a2a3e',
          boxShadow: isStreaming ? '0 0 0 1px rgba(124,58,237,0.3)' : undefined,
        }}
      >
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isStreaming}
          placeholder={isStreaming ? 'AI is responding...' : 'Send a message... (Enter to send, Shift+Enter for newline)'}
          rows={1}
          className="flex-1 bg-transparent outline-none resize-none text-sm"
          style={{
            color: '#e2e2f0',
            maxHeight: 200,
            fontFamily: 'IBM Plex Sans',
            fontSize: 13,
          }}
        />
        <button
          onClick={handleSend}
          disabled={isStreaming || !value.trim()}
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 transition-all"
          style={{
            background:
              isStreaming
                ? 'rgba(239,68,68,0.2)'
                : value.trim()
                ? 'linear-gradient(135deg, #7c3aed, #4f46e5)'
                : '#16161f',
            border: isStreaming ? '1px solid rgba(239,68,68,0.3)' : '1px solid transparent',
            cursor: isStreaming || !value.trim() ? 'not-allowed' : 'pointer',
          }}
        >
          {isStreaming ? (
            <Square size={12} style={{ color: '#ef4444' }} />
          ) : (
            <Send size={12} style={{ color: value.trim() ? '#fff' : '#5050a0' }} />
          )}
        </button>
      </div>
      <p className="text-center mt-1.5" style={{ fontSize: 10, color: '#3a3a5e' }}>
        Responses may be inaccurate. Verify important information.
      </p>
    </div>
  )
}
