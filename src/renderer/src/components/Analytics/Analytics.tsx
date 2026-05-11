import React, { useEffect, useState } from 'react'
import { TrendingUp, DollarSign, Zap, Clock } from 'lucide-react'

interface UsageRow {
  providerId: string
  model: string
  date: string
  inputTokens: number
  outputTokens: number
  costUSD: number
  requestCount: number
  errorCount: number
}

const PROVIDER_COLORS: Record<string, string> = {
  claude: '#a78bfa',
  openai: '#34d399',
  gemini: '#60a5fa',
  grok: '#38bdf8',
  deepseek: '#f87171',
  mistral: '#fb923c',
  ollama: '#94a3b8',
}

const PROVIDER_EMOJIS: Record<string, string> = {
  claude: '🟣', openai: '🟢', gemini: '🔵', grok: '🔷',
  deepseek: '🔴', mistral: '🟠', ollama: '🏠',
}

export function Analytics(): React.ReactElement {
  const [usage, setUsage] = useState<UsageRow[]>([])
  const [totalCost, setTotalCost] = useState(0)
  const [days, setDays] = useState(30)

  useEffect(() => {
    window.api.analytics.usage(days).then(setUsage)
    window.api.analytics.totalCost(days).then(setTotalCost)
  }, [days])

  const totalTokens = usage.reduce((s, r) => s + r.inputTokens + r.outputTokens, 0)
  const totalRequests = usage.reduce((s, r) => s + r.requestCount, 0)
  const totalErrors = usage.reduce((s, r) => s + r.errorCount, 0)

  const byProvider = usage.reduce<Record<string, { cost: number; tokens: number; requests: number }>>((acc, r) => {
    if (!acc[r.providerId]) acc[r.providerId] = { cost: 0, tokens: 0, requests: 0 }
    acc[r.providerId].cost += r.costUSD
    acc[r.providerId].tokens += r.inputTokens + r.outputTokens
    acc[r.providerId].requests += r.requestCount
    return acc
  }, {})

  const sortedProviders = Object.entries(byProvider).sort(([, a], [, b]) => b.cost - a.cost)
  const maxCost = Math.max(...sortedProviders.map(([, v]) => v.cost), 0.0001)

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-base font-semibold" style={{ color: '#e2e2f0' }}>
              Usage & Analytics
            </h2>
            <p className="text-xs mt-0.5" style={{ color: '#5050a0' }}>
              Token usage and cost tracking
            </p>
          </div>
          <div
            className="flex rounded-lg overflow-hidden"
            style={{ border: '1px solid #1e1e2e' }}
          >
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className="px-3 py-1.5 text-xs transition-colors"
                style={{
                  background: days === d ? 'rgba(124,58,237,0.2)' : 'transparent',
                  color: days === d ? '#a78bfa' : '#9090b0',
                }}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3 mb-6">
          {[
            { icon: <DollarSign size={14} />, label: 'Total Cost', value: `$${totalCost.toFixed(4)}`, color: '#f59e0b' },
            { icon: <Zap size={14} />, label: 'Total Tokens', value: totalTokens.toLocaleString(), color: '#a78bfa' },
            { icon: <TrendingUp size={14} />, label: 'Requests', value: totalRequests.toString(), color: '#34d399' },
            { icon: <Clock size={14} />, label: 'Error Rate', value: totalRequests > 0 ? `${((totalErrors / totalRequests) * 100).toFixed(1)}%` : '0%', color: '#ef4444' },
          ].map(({ icon, label, value, color }) => (
            <div
              key={label}
              className="rounded-xl p-4"
              style={{ background: '#111118', border: '1px solid #1e1e2e' }}
            >
              <div className="flex items-center gap-2 mb-2" style={{ color }}>
                {icon}
                <span className="text-xs uppercase tracking-widest" style={{ color: '#5050a0', fontFamily: 'IBM Plex Mono' }}>
                  {label}
                </span>
              </div>
              <div className="text-xl font-bold font-mono" style={{ color }}>
                {value}
              </div>
            </div>
          ))}
        </div>

        <div
          className="rounded-xl p-5 mb-4"
          style={{ background: '#111118', border: '1px solid #1e1e2e' }}
        >
          <div className="text-xs font-mono uppercase tracking-widest mb-4" style={{ color: '#5050a0' }}>
            // Cost by Provider
          </div>
          {sortedProviders.length === 0 ? (
            <p className="text-xs" style={{ color: '#5050a0' }}>No usage data for this period</p>
          ) : (
            <div className="space-y-3">
              {sortedProviders.map(([id, stats]) => {
                const color = PROVIDER_COLORS[id] ?? '#9090b0'
                const emoji = PROVIDER_EMOJIS[id] ?? '🤖'
                const pct = (stats.cost / maxCost) * 100
                return (
                  <div key={id}>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm">{emoji}</span>
                        <span className="text-xs capitalize" style={{ color }}>{id}</span>
                        <span className="text-xs" style={{ color: '#5050a0', fontFamily: 'IBM Plex Mono' }}>
                          {stats.requests} req
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span style={{ color: '#5050a0', fontSize: 10, fontFamily: 'IBM Plex Mono' }}>
                          {(stats.tokens / 1000).toFixed(1)}K tok
                        </span>
                        <span style={{ color, fontSize: 12, fontFamily: 'IBM Plex Mono', fontWeight: 600 }}>
                          ${stats.cost.toFixed(4)}
                        </span>
                      </div>
                    </div>
                    <div style={{ height: 6, background: '#1e1e2e', borderRadius: 3, overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${pct}%`,
                          background: color,
                          borderRadius: 3,
                          transition: 'width 0.8s ease',
                          opacity: 0.8,
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div
          className="rounded-xl overflow-hidden"
          style={{ background: '#111118', border: '1px solid #1e1e2e' }}
        >
          <div className="px-5 py-3" style={{ borderBottom: '1px solid #1e1e2e' }}>
            <span className="text-xs font-mono uppercase tracking-widest" style={{ color: '#5050a0' }}>
              // Detailed Usage Log
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid #1e1e2e' }}>
                  {['Date', 'Provider', 'Model', 'Input Tok', 'Output Tok', 'Cost', 'Requests'].map((h) => (
                    <th key={h} className="text-left px-4 py-2 text-xs" style={{ color: '#5050a0', fontFamily: 'IBM Plex Mono', fontWeight: 600 }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {usage.slice(0, 50).map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #1a1a28' }}>
                    <td className="px-4 py-2 text-xs" style={{ color: '#9090b0', fontFamily: 'IBM Plex Mono' }}>{row.date}</td>
                    <td className="px-4 py-2 text-xs" style={{ color: PROVIDER_COLORS[row.providerId] ?? '#9090b0' }}>
                      {PROVIDER_EMOJIS[row.providerId]} {row.providerId}
                    </td>
                    <td className="px-4 py-2 text-xs" style={{ color: '#9090b0', fontFamily: 'IBM Plex Mono' }}>{row.model}</td>
                    <td className="px-4 py-2 text-xs" style={{ color: '#9090b0', fontFamily: 'IBM Plex Mono' }}>{row.inputTokens.toLocaleString()}</td>
                    <td className="px-4 py-2 text-xs" style={{ color: '#9090b0', fontFamily: 'IBM Plex Mono' }}>{row.outputTokens.toLocaleString()}</td>
                    <td className="px-4 py-2 text-xs" style={{ color: '#f59e0b', fontFamily: 'IBM Plex Mono' }}>${row.costUSD.toFixed(4)}</td>
                    <td className="px-4 py-2 text-xs" style={{ color: '#9090b0', fontFamily: 'IBM Plex Mono' }}>{row.requestCount}</td>
                  </tr>
                ))}
                {usage.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-xs" style={{ color: '#5050a0' }}>
                      No usage data yet — start chatting to see analytics
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
