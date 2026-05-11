import React, { useState } from 'react'
import { Eye, EyeOff, Check, AlertCircle, Loader2, Trash2, ExternalLink } from 'lucide-react'
import { useProvidersStore } from '../../store/providers.store'
import { useSettingsStore } from '../../store/settings.store'
import type { ProviderInfo } from '../../store/providers.store'

export function Settings(): React.ReactElement {
  const { providers, activateProvider, deactivateProvider } = useProvidersStore()
  const settings = useSettingsStore()
  const [activeTab, setActiveTab] = useState<'providers' | 'general'>('providers')

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <h2 className="text-base font-semibold" style={{ color: '#e2e2f0' }}>Settings</h2>
          <p className="text-xs mt-0.5" style={{ color: '#5050a0' }}>
            Configure AI providers and application preferences
          </p>
        </div>

        <div className="flex gap-1 mb-6" style={{ borderBottom: '1px solid #1e1e2e' }}>
          {(['providers', 'general'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className="px-4 py-2 text-xs font-medium capitalize transition-colors"
              style={{
                color: activeTab === tab ? '#a78bfa' : '#9090b0',
                borderBottom: activeTab === tab ? '2px solid #7c3aed' : '2px solid transparent',
                marginBottom: -1,
              }}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === 'providers' && (
          <div className="space-y-4">
            {providers.map((provider) => (
              <ProviderCard
                key={provider.id}
                provider={provider}
                onActivate={activateProvider}
                onDeactivate={deactivateProvider}
              />
            ))}
          </div>
        )}

        {activeTab === 'general' && (
          <GeneralSettings settings={settings} />
        )}
      </div>
    </div>
  )
}

interface ProviderCardProps {
  provider: ProviderInfo
  onActivate: (id: string, key: string, model?: string, url?: string) => Promise<void>
  onDeactivate: (id: string) => Promise<void>
}

function ProviderCard({ provider, onActivate, onDeactivate }: ProviderCardProps): React.ReactElement {
  const [apiKey, setApiKey] = useState('')
  const [baseUrl, setBaseUrl] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [selectedModel, setSelectedModel] = useState(provider.models[0]?.id ?? '')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  async function handleActivate(): Promise<void> {
    if (!apiKey.trim() && provider.id !== 'ollama') return
    setStatus('loading')
    setErrorMsg('')
    try {
      await onActivate(provider.id, apiKey.trim() || 'local', selectedModel, baseUrl || undefined)
      setStatus('success')
      setApiKey('')
      setTimeout(() => setStatus('idle'), 2000)
    } catch (e: any) {
      setStatus('error')
      setErrorMsg(e.message)
    }
  }

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{
        background: '#111118',
        border: `1px solid ${provider.isActive ? provider.color + '30' : '#1e1e2e'}`,
      }}
    >
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ borderBottom: '1px solid #1e1e2e' }}
      >
        <div className="flex items-center gap-3">
          <span className="text-xl">{provider.emoji}</span>
          <div>
            <div className="text-sm font-semibold" style={{ color: '#e2e2f0' }}>
              {provider.name}
            </div>
            <div className="text-xs flex items-center gap-2" style={{ color: '#5050a0' }}>
              {provider.models.length} models
              <span>·</span>
              {(provider.capabilities.maxContextTokens / 1000).toFixed(0)}K ctx
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {provider.isActive && (
            <span
              className="flex items-center gap-1 text-xs px-2 py-0.5 rounded"
              style={{
                background: 'rgba(34,197,94,0.1)',
                color: '#22c55e',
                fontFamily: 'IBM Plex Mono',
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              Active
            </span>
          )}
          {provider.isActive && (
            <button
              onClick={() => onDeactivate(provider.id)}
              className="p-1.5 rounded-lg transition-colors hover:bg-red-500/10"
              style={{ color: '#5050a0' }}
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>

      {!provider.isActive && (
        <div className="p-4 space-y-3">
          {provider.id !== 'ollama' ? (
            <div>
              <label className="text-xs mb-1.5 block" style={{ color: '#5050a0' }}>
                API Key
              </label>
              <div
                className="flex items-center gap-2 px-3 py-2 rounded-lg"
                style={{ background: '#0a0a0f', border: '1px solid #2a2a3e' }}
              >
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={`Enter ${provider.name} API key...`}
                  className="flex-1 bg-transparent text-xs outline-none"
                  style={{ color: '#e2e2f0', fontFamily: 'IBM Plex Mono' }}
                  onKeyDown={(e) => e.key === 'Enter' && handleActivate()}
                />
                <button onClick={() => setShowKey(!showKey)} style={{ color: '#5050a0' }}>
                  {showKey ? <EyeOff size={12} /> : <Eye size={12} />}
                </button>
              </div>
            </div>
          ) : (
            <div>
              <label className="text-xs mb-1.5 block" style={{ color: '#5050a0' }}>
                Ollama URL
              </label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="http://localhost:11434"
                className="w-full px-3 py-2 rounded-lg text-xs outline-none"
                style={{
                  background: '#0a0a0f',
                  border: '1px solid #2a2a3e',
                  color: '#e2e2f0',
                  fontFamily: 'IBM Plex Mono',
                }}
              />
            </div>
          )}

          {provider.models.length > 0 && provider.id !== 'ollama' && (
            <div>
              <label className="text-xs mb-1.5 block" style={{ color: '#5050a0' }}>
                Default Model
              </label>
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-xs outline-none"
                style={{
                  background: '#0a0a0f',
                  border: '1px solid #2a2a3e',
                  color: '#e2e2f0',
                  fontFamily: 'IBM Plex Mono',
                }}
              >
                {provider.models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — ${m.inputCostPer1M}/${ m.outputCostPer1M} per 1M tok
                  </option>
                ))}
              </select>
            </div>
          )}

          {errorMsg && (
            <div
              className="flex items-center gap-2 text-xs p-2 rounded-lg"
              style={{ background: 'rgba(239,68,68,0.08)', color: '#fca5a5' }}
            >
              <AlertCircle size={11} />
              {errorMsg}
            </div>
          )}

          <button
            onClick={handleActivate}
            disabled={status === 'loading' || (!apiKey.trim() && provider.id !== 'ollama')}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-all"
            style={{
              background:
                status === 'success'
                  ? 'rgba(34,197,94,0.2)'
                  : 'linear-gradient(135deg, #7c3aed, #4f46e5)',
              color: status === 'success' ? '#22c55e' : '#fff',
              opacity: status === 'loading' ? 0.7 : 1,
            }}
          >
            {status === 'loading' && <Loader2 size={12} className="animate-spin" />}
            {status === 'success' && <Check size={12} />}
            {status === 'success' ? 'Connected!' : `Connect ${provider.name}`}
          </button>
        </div>
      )}
    </div>
  )
}

function GeneralSettings({ settings }: { settings: ReturnType<typeof useSettingsStore> }): React.ReactElement {
  return (
    <div className="space-y-4">
      <SettingCard title="System Prompt" description="Default system prompt sent with every request">
        <textarea
          value={settings.defaultSystemPrompt}
          onChange={(e) => settings.setDefaultSystemPrompt(e.target.value)}
          placeholder="You are a helpful assistant..."
          rows={4}
          className="w-full px-3 py-2 rounded-lg text-xs outline-none resize-none"
          style={{
            background: '#0a0a0f',
            border: '1px solid #2a2a3e',
            color: '#e2e2f0',
            fontFamily: 'IBM Plex Sans',
          }}
        />
      </SettingCard>

      <SettingCard title="Temperature" description={`Controls randomness: ${settings.defaultTemperature}`}>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.defaultTemperature}
          onChange={(e) => settings.setDefaultTemperature(parseFloat(e.target.value))}
          className="w-full accent-purple-500"
        />
        <div className="flex justify-between text-xs mt-1" style={{ color: '#5050a0', fontFamily: 'IBM Plex Mono' }}>
          <span>0 (Deterministic)</span>
          <span>1 (Creative)</span>
        </div>
      </SettingCard>

      <SettingCard title="Max Tokens" description="Maximum response length">
        <select
          value={settings.defaultMaxTokens}
          onChange={(e) => settings.setDefaultMaxTokens(parseInt(e.target.value))}
          className="px-3 py-2 rounded-lg text-xs outline-none"
          style={{
            background: '#0a0a0f',
            border: '1px solid #2a2a3e',
            color: '#e2e2f0',
            fontFamily: 'IBM Plex Mono',
          }}
        >
          {[1024, 2048, 4096, 8192, 16384].map((v) => (
            <option key={v} value={v}>{v.toLocaleString()} tokens</option>
          ))}
        </select>
      </SettingCard>

      <SettingCard title="Auto-title Conversations" description="Automatically name new conversations">
        <button
          onClick={() => settings.setAutoTitle(!settings.autoTitle)}
          className="w-10 h-5 rounded-full transition-colors relative"
          style={{ background: settings.autoTitle ? '#7c3aed' : '#2a2a3e' }}
        >
          <span
            className="absolute w-4 h-4 bg-white rounded-full top-0.5 transition-transform"
            style={{ left: settings.autoTitle ? '1.25rem' : '0.125rem' }}
          />
        </button>
      </SettingCard>
    </div>
  )
}

function SettingCard({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}): React.ReactElement {
  return (
    <div
      className="rounded-xl p-4"
      style={{ background: '#111118', border: '1px solid #1e1e2e' }}
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="text-sm font-medium" style={{ color: '#e2e2f0' }}>{title}</div>
          <div className="text-xs mt-0.5" style={{ color: '#5050a0' }}>{description}</div>
        </div>
      </div>
      {children}
    </div>
  )
}
