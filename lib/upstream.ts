/**
 * Cliente único da API de futebol com failover de múltiplas fontes.
 *
 * Centraliza a URL do upstream (mesma variável de ambiente usada pelo rewrite
 * de `/api/proxy` no `next.config.js`) e o tratamento de erro, evitando que
 * cada rota repita o `fetch` e o tratamento de status.
 *
 * Inclui:
 * 1. Failover automático entre múltiplas fontes configuradas via variáveis de
 *    ambiente (FUTEBOL_API_URL + FUTEBOL_API_FALLBACK_URLS).
 * 2. Cache em memória com TTL como último recurso quando todas as fontes
 *    estão indisponíveis.
 */

import { unwrapApiPayload } from "@/lib/api-envelope"
import {
  fetchWithFailover,
  getSourcesStatus,
  resetSources,
  type ApiSource,
} from "@/lib/api-failover"

export const UPSTREAM_BASE =
  process.env.FUTEBOL_API_URL?.replace(/\/$/, "") ||
  "https://futebol-api-nine.vercel.app"

export class UpstreamError extends Error {
  readonly status: number

  constructor(status: number, path: string, message?: string) {
    super(message || `Upstream ${status} em ${path}`)
    this.name = "UpstreamError"
    this.status = status
  }
}

interface UpstreamJsonOptions {
  /** Janela de revalidação do cache de dados do Next (segundos). */
  revalidate?: number
  /** Timeout da requisição em milissegundos. */
  timeoutMs?: number
  /** TTL do cache de fallback em segundos (padrão: 300s = 5 min). */
  fallbackTtlSeconds?: number
}

/** Entrada do cache em memória. */
interface CacheEntry<T> {
  data: T
  expiry: number
}

/** Cache em memória compartilhado por instância do serverless. */
const memoryCache = new Map<string, CacheEntry<unknown>>()

/** Teto de entradas: o cache é um alívio de indisponibilidade, não um banco. */
const MAX_MEMORY_CACHE_ENTRIES = 200

/** Chave de cache baseada no caminho da requisição. */
function cacheKey(path: string): string {
  return `upstream:${path}`
}

/**
 * Lê do cache de fallback respeitando o TTL.
 *
 * Antes a expiração era gravada mas nunca consultada: uma falha de API servia
 * dados de qualquer idade para sempre e o Map crescia sem limite.
 */
function readMemoryCache<T>(path: string): T | null {
  const key = cacheKey(path)
  const cached = memoryCache.get(key)
  if (!cached) return null

  if (cached.expiry <= Date.now()) {
    memoryCache.delete(key)
    return null
  }

  return cached.data as T
}

/** Grava no cache com TTL e descarta as entradas mais antigas no teto. */
function writeMemoryCache(path: string, data: unknown, ttlSeconds: number): void {
  const key = cacheKey(path)
  // Reinsere no fim para o Map se comportar como fila LRU aproximada.
  memoryCache.delete(key)
  memoryCache.set(key, {
    data,
    expiry: Date.now() + ttlSeconds * 1000,
  })

  while (memoryCache.size > MAX_MEMORY_CACHE_ENTRIES) {
    const oldest = memoryCache.keys().next()
    if (oldest.done) break
    memoryCache.delete(oldest.value)
  }
}

/** TTL padrão do cache de fallback (5 minutos). */
const DEFAULT_FALLBACK_TTL_SECONDS = 300

export async function getUpstreamJson<T>(
  path: string,
  options: UpstreamJsonOptions = {}
): Promise<T> {
  const { revalidate, timeoutMs = 12_000, fallbackTtlSeconds = DEFAULT_FALLBACK_TTL_SECONDS } = options

  // Se revalidate está definido, usa o cache ISR do Next (sem failover,
  // pois o Next gerencia o cache de rota). Caso contrário, usa failover.
  if (revalidate !== undefined) {
    try {
      const response = await fetch(`${UPSTREAM_BASE}${path}`, {
        headers: { Accept: "application/json" },
        next: { revalidate },
        signal: AbortSignal.timeout(timeoutMs),
      })

      if (!response.ok) {
        let detail: string | undefined
        try {
          const body = (await response.json()) as { message?: unknown }
          if (typeof body.message === "string" && body.message.trim()) {
            detail = body.message.trim()
          }
        } catch {
          // Corpo não-JSON: mantém a mensagem padrão.
        }
        throw new UpstreamError(response.status, path, detail)
      }

      const data = unwrapApiPayload<T>(await response.json())

      writeMemoryCache(path, data, fallbackTtlSeconds)

      return data
    } catch (error) {
      // Fallback para cache se ISR falhar
      const cached = readMemoryCache<T>(path)
      if (cached !== null) {
        console.warn(
          `[upstream] ISR falhou para ${path}; servindo do cache de fallback`
        )
        return cached
      }
      throw error
    }
  }

  // Sem ISR: usa failover entre múltiplas fontes
  try {
    const data = await fetchWithFailover<T>(path, { timeoutMs })

    writeMemoryCache(path, data, fallbackTtlSeconds)

    return data
  } catch (error) {
    // Todas as fontes falharam: tenta servir do cache de fallback
    const cached = readMemoryCache<T>(path)
    if (cached !== null) {
      console.warn(
        `[upstream] Todas as fontes indisponíveis para ${path}; servindo do cache de fallback`
      )
      return cached
    }
    throw error
  }
}

/**
 * Limpa o cache de fallback de um caminho específico (útil para testes e invalidação manual).
 */
export function clearUpstreamCache(path?: string): void {
  if (path) {
    memoryCache.delete(cacheKey(path))
  } else {
    memoryCache.clear()
  }
}

/**
 * Retorna o status de cada fonte configurada (para health check).
 */
export function getUpstreamSourcesStatus() {
  return getSourcesStatus()
}

/**
 * Reinicia o estado de todas as fontes (útil para testes).
 */
export function resetUpstreamSources(): void {
  resetSources()
}

/** Reexporta o tipo para uso externo. */
export type { ApiSource }