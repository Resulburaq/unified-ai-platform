import { ipcMain, BrowserWindow } from 'electron'
import { v4 as uuid } from 'uuid'
import type { AdapterRegistry } from '../providers/registry'
import type { OrchestrationEngine } from '../orchestrator/engine'
import type { DatabaseService } from '../database/db'
import { encryptWithOSKeychain, decryptWithOSKeychain } from '../security/vault'

export function registerIpcHandlers(
  win: BrowserWindow,
  registry: AdapterRegistry,
  engine: OrchestrationEngine,
  db: DatabaseService
): void {
  engine.on('provider:start', (data) => win.webContents.send('ai:provider:start', data))
  engine.on('provider:chunk', (data) => win.webContents.send('ai:provider:chunk', data))
  engine.on('provider:complete', (data) => win.webContents.send('ai:provider:complete', data))
  engine.on('provider:error', (data) => win.webContents.send('ai:provider:error', data))
  engine.on('provider:fallback', (data) => win.webContents.send('ai:provider:fallback', data))
  engine.on('session:complete', (data) => win.webContents.send('ai:session:complete', data))

  ipcMain.handle('ai:send', async (_, payload) => {
    const { prompt, providerIds, mode, conversationId, model, systemPrompt, temperature } = payload

    const convId = conversationId ?? uuid()
    if (!conversationId) {
      db.createConversation({
        id: convId,
        title: prompt.slice(0, 60) || 'New Conversation',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        providerIds: Array.isArray(providerIds) ? providerIds : [],
        mode: mode || 'single',
        isArchived: false,
      })
    }

    db.saveMessage({
      id: uuid(),
      conversationId: convId,
      role: 'user',
      content: prompt,
      inputTokens: 0,
      outputTokens: 0,
      costUSD: 0,
      latencyMs: 0,
      createdAt: Date.now(),
    })

    const targetProviders =
      mode === 'all' ? 'all' :
      Array.isArray(providerIds) && providerIds.length > 1 ? providerIds :
      'single'

    const sessionId = await engine.orchestrate({
      id: uuid(),
      chatRequest: {
        conversationId: convId,
        messages: db.getMessages(convId).map((m) => ({
          role: m.role,
          content: m.content,
          timestamp: m.createdAt,
        })),
        model: model || '',
        temperature,
        systemPrompt,
      },
      targetProviders,
      primaryProvider: Array.isArray(providerIds) ? providerIds[0] : providerIds,
    })

    return { sessionId, conversationId: convId }
  })

  ipcMain.handle('conversations:list', () => db.getConversations())
  ipcMain.handle('conversations:messages', (_, convId) => db.getMessages(convId))
  ipcMain.handle('conversations:archive', (_, convId) => db.archiveConversation(convId))
  ipcMain.handle('conversations:rename', (_, { id, title }) => db.updateConversationTitle(id, title))
  ipcMain.handle('conversations:search', (_, query) => db.searchMessages(query))

  ipcMain.handle('providers:list', () => {
    return registry.getAll().map((a) => ({
      id: a.id,
      name: a.name,
      color: a.color,
      emoji: a.emoji,
      models: a.models,
      capabilities: a.capabilities,
      healthStatus: a.healthStatus,
      isActive: registry.isActive(a.id),
    }))
  })

  ipcMain.handle('providers:activate', async (_, { providerId, apiKey, model, baseUrl }) => {
    const encrypted = encryptWithOSKeychain(apiKey)
    db.saveProviderConfig({
      providerId,
      isEnabled: true,
      apiKeyEnc: encrypted,
      selectedModel: model,
      timeoutMs: 60_000,
      dailyBudget: 0,
      baseUrl,
    })
    await registry.activate(providerId, { apiKey, baseUrl })
    return { success: true }
  })

  ipcMain.handle('providers:deactivate', (_, providerId) => {
    registry.deactivate(providerId)
    db.saveProviderConfig({
      providerId,
      isEnabled: false,
      timeoutMs: 60_000,
      dailyBudget: 0,
    })
    return { success: true }
  })

  ipcMain.handle('providers:health', async () => {
    const results = await registry.healthCheckAll()
    return Object.fromEntries(results)
  })

  ipcMain.handle('analytics:usage', (_, days) => db.getUsageStats(days ?? 30))
  ipcMain.handle('analytics:total-cost', (_, days) => db.getTotalCost(days ?? 30))

  ipcMain.handle('settings:load', () => {
    const configs = db.getProviderConfigs()
    return configs.map((c) => ({
      ...c,
      apiKey: c.apiKeyEnc ? '••••••••' : undefined,
    }))
  })
}
