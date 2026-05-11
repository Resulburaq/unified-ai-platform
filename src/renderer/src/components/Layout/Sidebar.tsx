import React, { useState } from 'react'
import {
  MessageSquare,
  Plus,
  Settings,
  BarChart2,
  Trash2,
  Edit2,
  Check,
  X,
  Search,
} from 'lucide-react'
import { useChatStore } from '../../store/chat.store'

type Screen = 'chat' | 'analytics' | 'settings'

interface SidebarProps {
  activeScreen: Screen
  onScreenChange: (s: Screen) => void
}

export function Sidebar({ activeScreen, onScreenChange }: SidebarProps): React.ReactElement {
  const {
    conversations,
    activeConversationId,
    selectConversation,
    newConversation,
    archiveConversation,
    renameConversation,
  } = useChatStore()

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  const filtered = conversations.filter((c) =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  )

  function startEdit(conv: { id: string; title: string }, e: React.MouseEvent): void {
    e.stopPropagation()
    setEditingId(conv.id)
    setEditTitle(conv.title)
  }

  async function confirmEdit(id: string): Promise<void> {
    if (editTitle.trim()) {
      await renameConversation(id, editTitle.trim())
    }
    setEditingId(null)
  }

  const navItems: { id: Screen; icon: React.ElementType; label: string }[] = [
    { id: 'chat', icon: MessageSquare, label: 'Chat' },
    { id: 'analytics', icon: BarChart2, label: 'Analytics' },
    { id: 'settings', icon: Settings, label: 'Settings' },
  ]

  return (
    <aside
      className="flex flex-col w-56 flex-shrink-0 h-full"
      style={{ background: '#0d0d15', borderRight: '1px solid #1e1e2e' }}
    >
      <div className="p-3 flex-shrink-0" style={{ borderBottom: '1px solid #1e1e2e' }}>
        <button
          onClick={() => { newConversation(); onScreenChange('chat') }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors"
          style={{
            background: 'rgba(124,58,237,0.2)',
            border: '1px solid rgba(124,58,237,0.3)',
            color: '#a78bfa',
          }}
        >
          <Plus size={13} />
          New Conversation
        </button>
      </div>

      <div className="p-2 flex-shrink-0">
        <div
          className="flex items-center gap-2 px-2 py-1.5 rounded-lg"
          style={{ background: '#16161f', border: '1px solid #1e1e2e' }}
        >
          <Search size={11} style={{ color: '#5050a0' }} />
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 bg-transparent text-xs outline-none"
            style={{ color: '#e2e2f0' }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-1 px-2">
        {filtered.length === 0 && (
          <div className="text-center py-8 text-xs" style={{ color: '#5050a0' }}>
            No conversations yet
          </div>
        )}
        {filtered.map((conv) => (
          <div
            key={conv.id}
            onClick={() => { selectConversation(conv.id); onScreenChange('chat') }}
            className="group flex items-center gap-2 px-2 py-2 rounded-lg mb-0.5 cursor-pointer transition-colors"
            style={{
              background: activeConversationId === conv.id ? 'rgba(124,58,237,0.12)' : 'transparent',
              border: activeConversationId === conv.id
                ? '1px solid rgba(124,58,237,0.2)'
                : '1px solid transparent',
            }}
          >
            {editingId === conv.id ? (
              <div className="flex items-center gap-1 flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                <input
                  autoFocus
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') confirmEdit(conv.id)
                    if (e.key === 'Escape') setEditingId(null)
                  }}
                  className="flex-1 text-xs bg-transparent outline-none border-b"
                  style={{ color: '#e2e2f0', borderColor: '#7c3aed' }}
                />
                <button onClick={() => confirmEdit(conv.id)}><Check size={10} style={{ color: '#22c55e' }} /></button>
                <button onClick={() => setEditingId(null)}><X size={10} style={{ color: '#ef4444' }} /></button>
              </div>
            ) : (
              <>
                <MessageSquare size={12} style={{ color: activeConversationId === conv.id ? '#a78bfa' : '#5050a0', flexShrink: 0 }} />
                <span
                  className="flex-1 truncate text-xs"
                  style={{ color: activeConversationId === conv.id ? '#e2e2f0' : '#9090b0' }}
                >
                  {conv.title}
                </span>
                <div className="hidden group-hover:flex items-center gap-0.5">
                  <button
                    onClick={(e) => startEdit(conv, e)}
                    className="p-0.5 rounded hover:bg-white/10"
                    style={{ color: '#9090b0' }}
                  >
                    <Edit2 size={9} />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); archiveConversation(conv.id) }}
                    className="p-0.5 rounded hover:bg-red-500/20"
                    style={{ color: '#9090b0' }}
                  >
                    <Trash2 size={9} />
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      <div className="p-2 flex-shrink-0" style={{ borderTop: '1px solid #1e1e2e' }}>
        {navItems.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            onClick={() => onScreenChange(id)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs transition-colors mb-0.5"
            style={{
              background: activeScreen === id ? 'rgba(124,58,237,0.12)' : 'transparent',
              color: activeScreen === id ? '#a78bfa' : '#9090b0',
            }}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>
    </aside>
  )
}
