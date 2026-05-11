import React from 'react'
import { Minus, Square, X } from 'lucide-react'

export function TitleBar(): React.ReactElement {
  return (
    <div
      className="flex items-center justify-between h-9 px-4 select-none flex-shrink-0"
      style={{
        background: 'linear-gradient(135deg, #0d0d1a 0%, #110a1f 50%, #0a0a0f 100%)',
        borderBottom: '1px solid #1e1e2e',
        WebkitAppRegion: 'drag' as any,
      }}
    >
      <div className="flex items-center gap-2" style={{ WebkitAppRegion: 'no-drag' as any }}>
        <div
          className="w-7 h-7 rounded-lg flex items-center justify-center text-base"
          style={{ background: 'linear-gradient(135deg, #7c3aed, #4f46e5)' }}
        >
          🧠
        </div>
        <span className="text-xs font-semibold" style={{ color: '#e2e2f0' }}>
          Unified AI Platform
        </span>
        <span
          className="text-xs px-2 py-0.5 rounded-full"
          style={{
            background: 'rgba(124,58,237,0.2)',
            color: '#a78bfa',
            border: '1px solid rgba(124,58,237,0.3)',
            fontFamily: 'IBM Plex Mono',
          }}
        >
          v1.0
        </span>
      </div>

      <div
        className="flex items-center gap-1"
        style={{ WebkitAppRegion: 'no-drag' as any }}
      >
        <button
          onClick={() => window.api.window.minimize()}
          className="w-7 h-7 flex items-center justify-center rounded transition-colors hover:bg-white/10"
          style={{ color: '#9090b0' }}
        >
          <Minus size={12} />
        </button>
        <button
          onClick={() => window.api.window.maximize()}
          className="w-7 h-7 flex items-center justify-center rounded transition-colors hover:bg-white/10"
          style={{ color: '#9090b0' }}
        >
          <Square size={10} />
        </button>
        <button
          onClick={() => window.api.window.close()}
          className="w-7 h-7 flex items-center justify-center rounded transition-colors hover:bg-red-500/20"
          style={{ color: '#9090b0' }}
        >
          <X size={12} />
        </button>
      </div>
    </div>
  )
}
