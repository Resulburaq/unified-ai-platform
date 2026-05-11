import { join } from 'path'
import { app } from 'electron'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import initSqlJs from 'sql.js'
import type { Database, SqlJsStatic } from 'sql.js'
import { is } from '@electron-toolkit/utils'
import { SCHEMA } from './schema'

export interface ConversationRow {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  providerIds: string[]
  mode: 'single' | 'multi' | 'compare'
  isArchived: boolean
}

export interface MessageRow {
  id: string
  conversationId: string
  role: 'user' | 'assistant' | 'system'
  content: string
  providerId?: string
  model?: string
  inputTokens: number
  outputTokens: number
  costUSD: number
  latencyMs: number
  createdAt: number
}

export interface ProviderConfigRow {
  providerId: string
  isEnabled: boolean
  apiKeyEnc?: string
  selectedModel?: string
  timeoutMs: number
  dailyBudget: number
  baseUrl?: string
}

export interface UsageStatsRow {
  providerId: string
  model: string
  date: string
  inputTokens: number
  outputTokens: number
  costUSD: number
  requestCount: number
  errorCount: number
}

export class DatabaseService {
  private db!: Database
  private SQL!: SqlJsStatic
  private dbPath: string
  private saveTimer: ReturnType<typeof setTimeout> | null = null
  private initialized = false

  constructor(dbPath?: string) {
    this.dbPath = dbPath ?? join(app.getPath('userData'), 'uap.db')
  }

  async init(): Promise<void> {
    if (this.initialized) return
    const wasmDir = is.dev
      ? join(process.cwd(), 'node_modules', 'sql.js', 'dist')
      : join(process.resourcesPath, 'node_modules', 'sql.js', 'dist')

    this.SQL = await initSqlJs({
      locateFile: (file: string) => join(wasmDir, file),
    })

    if (existsSync(this.dbPath)) {
      const data = readFileSync(this.dbPath)
      this.db = new this.SQL.Database(data)
    } else {
      this.db = new this.SQL.Database()
    }

    this.db.run(SCHEMA)
    this.initialized = true
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => this.persist(), 500)
  }

  private persist(): void {
    const data = this.db.export()
    writeFileSync(this.dbPath, Buffer.from(data))
  }

  private rowsToObjects(result: { columns: string[]; values: any[][] }[]): any[] {
    if (!result || result.length === 0) return []
    const { columns, values } = result[0]
    return values.map((row) =>
      Object.fromEntries(columns.map((col, i) => [col, row[i]]))
    )
  }

  private query(sql: string, params: any[] = []): any[] {
    const result = this.db.exec(sql, params)
    return this.rowsToObjects(result)
  }

  private run(sql: string, params: any[] = []): void {
    this.db.run(sql, params)
    this.scheduleSave()
  }

  createConversation(conv: ConversationRow): void {
    this.run(
      `INSERT OR IGNORE INTO conversations (id, title, created_at, updated_at, provider_ids, mode, is_archived, metadata)
       VALUES (?, ?, ?, ?, ?, ?, 0, '{}')`,
      [conv.id, conv.title, conv.createdAt, conv.updatedAt, JSON.stringify(conv.providerIds), conv.mode]
    )
  }

  getConversations(limit = 50): ConversationRow[] {
    const rows = this.query(
      `SELECT id, title, created_at, updated_at, provider_ids, mode, is_archived
       FROM conversations WHERE is_archived = 0
       ORDER BY updated_at DESC LIMIT ?`,
      [limit]
    )
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      providerIds: JSON.parse(r.provider_ids || '[]'),
      mode: r.mode,
      isArchived: r.is_archived === 1,
    }))
  }

  updateConversationTitle(id: string, title: string): void {
    this.run(`UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?`, [title, Date.now(), id])
  }

  archiveConversation(id: string): void {
    this.run(`UPDATE conversations SET is_archived = 1, updated_at = ? WHERE id = ?`, [Date.now(), id])
  }

  saveMessage(msg: MessageRow): void {
    this.run(
      `INSERT OR IGNORE INTO messages
       (id, conversation_id, role, content, provider_id, model, input_tokens, output_tokens, cost_usd, latency_ms, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        msg.id, msg.conversationId, msg.role, msg.content,
        msg.providerId ?? null, msg.model ?? null,
        msg.inputTokens, msg.outputTokens, msg.costUSD, msg.latencyMs, msg.createdAt,
      ]
    )
    this.run(`UPDATE conversations SET updated_at = ? WHERE id = ?`, [Date.now(), msg.conversationId])
    if (msg.providerId && msg.model) {
      this.upsertUsageStats(msg.providerId, msg.model, msg.inputTokens, msg.outputTokens, msg.costUSD)
    }
  }

  getMessages(conversationId: string): MessageRow[] {
    const rows = this.query(
      `SELECT id, conversation_id, role, content, provider_id, model,
              input_tokens, output_tokens, cost_usd, latency_ms, created_at
       FROM messages WHERE conversation_id = ? ORDER BY created_at ASC`,
      [conversationId]
    )
    return rows.map((r) => ({
      id: r.id,
      conversationId: r.conversation_id,
      role: r.role,
      content: r.content,
      providerId: r.provider_id,
      model: r.model,
      inputTokens: r.input_tokens ?? 0,
      outputTokens: r.output_tokens ?? 0,
      costUSD: r.cost_usd ?? 0,
      latencyMs: r.latency_ms ?? 0,
      createdAt: r.created_at,
    }))
  }

  searchMessages(query: string, limit = 20): MessageRow[] {
    const rows = this.query(
      `SELECT id, conversation_id, role, content, provider_id, model,
              input_tokens, output_tokens, cost_usd, latency_ms, created_at
       FROM messages WHERE content LIKE ? ORDER BY created_at DESC LIMIT ?`,
      [`%${query}%`, limit]
    )
    return rows.map((r) => ({
      id: r.id,
      conversationId: r.conversation_id,
      role: r.role,
      content: r.content,
      providerId: r.provider_id,
      model: r.model,
      inputTokens: r.input_tokens ?? 0,
      outputTokens: r.output_tokens ?? 0,
      costUSD: r.cost_usd ?? 0,
      latencyMs: r.latency_ms ?? 0,
      createdAt: r.created_at,
    }))
  }

  saveProviderConfig(config: ProviderConfigRow): void {
    const now = Date.now()
    const existing = this.query(`SELECT created_at FROM provider_configs WHERE provider_id = ?`, [config.providerId])
    const createdAt = existing[0]?.created_at ?? now

    this.run(
      `INSERT OR REPLACE INTO provider_configs
       (provider_id, is_enabled, api_key_enc, selected_model, timeout_ms, daily_budget, base_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        config.providerId, config.isEnabled ? 1 : 0,
        config.apiKeyEnc ?? null, config.selectedModel ?? null,
        config.timeoutMs, config.dailyBudget, config.baseUrl ?? null,
        createdAt, now,
      ]
    )
  }

  getProviderConfigs(): ProviderConfigRow[] {
    const rows = this.query(`SELECT * FROM provider_configs`)
    return rows.map((r) => ({
      providerId: r.provider_id,
      isEnabled: r.is_enabled === 1,
      apiKeyEnc: r.api_key_enc,
      selectedModel: r.selected_model,
      timeoutMs: r.timeout_ms,
      dailyBudget: r.daily_budget,
      baseUrl: r.base_url,
    }))
  }

  private upsertUsageStats(
    providerId: string,
    model: string,
    inputTokens: number,
    outputTokens: number,
    costUSD: number
  ): void {
    const date = new Date().toISOString().slice(0, 10)
    const existing = this.query(
      `SELECT id FROM usage_stats WHERE provider_id = ? AND model = ? AND date = ?`,
      [providerId, model, date]
    )
    if (existing.length > 0) {
      this.run(
        `UPDATE usage_stats SET
         input_tokens = input_tokens + ?,
         output_tokens = output_tokens + ?,
         cost_usd = cost_usd + ?,
         request_count = request_count + 1
         WHERE provider_id = ? AND model = ? AND date = ?`,
        [inputTokens, outputTokens, costUSD, providerId, model, date]
      )
    } else {
      this.run(
        `INSERT INTO usage_stats (provider_id, model, date, input_tokens, output_tokens, cost_usd, request_count, error_count)
         VALUES (?, ?, ?, ?, ?, ?, 1, 0)`,
        [providerId, model, date, inputTokens, outputTokens, costUSD]
      )
    }
  }

  getUsageStats(days = 30): UsageStatsRow[] {
    const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)
    const rows = this.query(
      `SELECT provider_id, model, date, input_tokens, output_tokens, cost_usd, request_count, error_count
       FROM usage_stats WHERE date >= ? ORDER BY date DESC`,
      [since]
    )
    return rows.map((r) => ({
      providerId: r.provider_id,
      model: r.model,
      date: r.date,
      inputTokens: r.input_tokens,
      outputTokens: r.output_tokens,
      costUSD: r.cost_usd,
      requestCount: r.request_count,
      errorCount: r.error_count,
    }))
  }

  getTotalCost(days = 30): number {
    const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)
    const rows = this.query(
      `SELECT COALESCE(SUM(cost_usd), 0) as total FROM usage_stats WHERE date >= ?`,
      [since]
    )
    return rows[0]?.total ?? 0
  }

  close(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
      this.persist()
    }
    this.db.close()
  }
}
