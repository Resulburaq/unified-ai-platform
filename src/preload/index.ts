import { contextBridge, ipcRenderer } from 'electron'
import type { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    electron: ElectronAPI
    api: typeof api
  }
}

const api = {
  ai: {
    send: (payload: {
      prompt: string
      providerIds: string[] | 'all'
      mode: 'single' | 'multi' | 'all'
      conversationId?: string
      model?: string
      systemPrompt?: string
      temperature?: number
    }) => ipcRenderer.invoke('ai:send', payload),
    onProviderStart: (cb: (data: any) => void) => {
      ipcRenderer.on('ai:provider:start', (_, d) => cb(d))
      return () => ipcRenderer.removeAllListeners('ai:provider:start')
    },
    onProviderChunk: (cb: (data: any) => void) => {
      ipcRenderer.on('ai:provider:chunk', (_, d) => cb(d))
      return () => ipcRenderer.removeAllListeners('ai:provider:chunk')
    },
    onProviderComplete: (cb: (data: any) => void) => {
      ipcRenderer.on('ai:provider:complete', (_, d) => cb(d))
      return () => ipcRenderer.removeAllListeners('ai:provider:complete')
    },
    onProviderError: (cb: (data: any) => void) => {
      ipcRenderer.on('ai:provider:error', (_, d) => cb(d))
      return () => ipcRenderer.removeAllListeners('ai:provider:error')
    },
    onProviderFallback: (cb: (data: any) => void) => {
      ipcRenderer.on('ai:provider:fallback', (_, d) => cb(d))
      return () => ipcRenderer.removeAllListeners('ai:provider:fallback')
    },
    onSessionComplete: (cb: (data: any) => void) => {
      ipcRenderer.on('ai:session:complete', (_, d) => cb(d))
      return () => ipcRenderer.removeAllListeners('ai:session:complete')
    },
    removeAllListeners: () => {
      ;[
        'ai:provider:start',
        'ai:provider:chunk',
        'ai:provider:complete',
        'ai:provider:error',
        'ai:provider:fallback',
        'ai:session:complete',
      ].forEach((ch) => ipcRenderer.removeAllListeners(ch))
    },
  },
  conversations: {
    list: () => ipcRenderer.invoke('conversations:list'),
    messages: (id: string) => ipcRenderer.invoke('conversations:messages', id),
    archive: (id: string) => ipcRenderer.invoke('conversations:archive', id),
    rename: (id: string, title: string) => ipcRenderer.invoke('conversations:rename', { id, title }),
    search: (query: string) => ipcRenderer.invoke('conversations:search', query),
  },
  providers: {
    list: () => ipcRenderer.invoke('providers:list'),
    activate: (payload: {
      providerId: string
      apiKey: string
      model?: string
      baseUrl?: string
    }) => ipcRenderer.invoke('providers:activate', payload),
    deactivate: (providerId: string) => ipcRenderer.invoke('providers:deactivate', providerId),
    health: () => ipcRenderer.invoke('providers:health'),
  },
  analytics: {
    usage: (days?: number) => ipcRenderer.invoke('analytics:usage', days),
    totalCost: (days?: number) => ipcRenderer.invoke('analytics:total-cost', days),
  },
  settings: {
    load: () => ipcRenderer.invoke('settings:load'),
  },
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close: () => ipcRenderer.send('window:close'),
  },
}

contextBridge.exposeInMainWorld('api', api)
