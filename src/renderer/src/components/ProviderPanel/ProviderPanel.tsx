import React from 'react'
import { Zap, Globe, Home, CheckSquare, Square } from 'lucide-react'
import { useProvidersStore } from '../../store/providers.store'

export function ProviderPanel(): React.ReactElement {
  const { providers, selectedProviders, selectionMode, setSelectedProviders, setSelectionMode } =
    useProvidersStore()

  const activeProviders = providers.filter((p) => p.isActive)

  const presets = [
    { id: 'all', label: 'All Active', icon: <Zap size={10} />, color: '#f59e0b' },
    { id: 'cloud', label: 'Cloud Only', icon: <Globe size={10} />, color: '#3b82f6' },
    { id: 'local', label: 'Local Only', icon: <Home size={10} />, color: '#22c55e' },
  ]

  function toggleProvider(id: string): void {
    if (selectionMode === 'all') {
      setSelectionMode('multi')
      setSelectedProviders([id])
      return
    }
    const isSelected = selectedProviders.includes(id)
    if (isSelected && selectedProviders.length === 1) return
    const next = isSelected
      ? selectedProviders.filter((p) => p !== id)
      : [...selectedProviders, id]
    setSelectedProviders(next)
    setSelectionMode(next.length === 1 ? 'single' : 'multi')
  }

  function applyPreset(presetId: string): void {
    if (presetId === 'all') {
      setSelectionMode('all')
      setSelectedProviders(activeProviders.map((p) => p.id))
    } else if (presetId === 'cloud') {
      const cloud = activeProviders.filter((p) => p.id !== 'ollama').map((p) => p.id)
      setSelectionMode(cloud.length === 1 ? 'single' : 'multi')
      setSelectedProviders(cloud)
    } else if (presetId === 'local') {
      const local = activeProviders.filter((p) => p.id === 'ollama').map((p) => p.id)
      if (local.length > 0) {
        setSelectionMode('single')
        setSelectedProviders(local)
      }
    }
  }

  return (
    <div
      className="flex-shrink-0 flex flex-col"
      style={{
        background: '#0d0d15',
        borderTop: '1px solid #1e1e2e',
        padding: '10px 12px',
      }}
    >
      <div className="flex items-center justify-between mb-2">
        <span
          className="text-xs font-semibold uppercase tracking-widest"
          style={{ color: '#5050a0', fontFamily: 'IBM Plex Mono' }}
        >
          Providers
        </span>
        <div className="flex gap-1">
          {presets.map((p) => (
            <button
              key={p.id}
              onClick={() => applyPreset(p.id)}
              className="flex items-center gap-1 px-2 py-0.5 rounded text-xs transition-colors"
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid #1e1e2e',
                color: '#9090b0',
              }}
            >
              {p.icon}
              <span style={{ fontSize: 9, fontFamily: 'IBM Plex Mono' }}>{p.label}</span>
            </button>
          ))}
        </div>
      </div>

      {activeProviders.length === 0 ? (
        <p className="text-xs" style={{ color: '#5050a0' }}>
          No providers active — go to Settings to add API keys
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {activeProviders.map((p) => {
            const isSelected = selectionMode === 'all' || selectedProviders.includes(p.id)
            return (
              <button
                key={p.id}
                onClick={() => toggleProvider(p.id)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all"
                style={{
                  background: isSelected ? `${p.color}18` : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${isSelected ? p.color + '50' : '#1e1e2e'}`,
                  color: isSelected ? p.color : '#5050a0',
                }}
              >
                <span style={{ fontSize: 13 }}>{p.emoji}</span>
                <span>{p.name.split(' ')[0]}</span>
                {isSelected ? <CheckSquare size={10} /> : <Square size={10} />}
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    background:
                      p.healthStatus === 'healthy' ? '#22c55e' :
                      p.healthStatus === 'degraded' ? '#f59e0b' :
                      '#ef4444',
                  }}
                />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
