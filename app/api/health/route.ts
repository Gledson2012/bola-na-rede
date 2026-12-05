import { NextResponse } from "next/server"
import { getUpstreamSourcesStatus, UPSTREAM_BASE } from "@/lib/upstream"

export const dynamic = "force-dynamic"

/** Timeout curto: health check não pode pendurar o monitoramento. */
const PROBE_TIMEOUT_MS = 4_000

/**
 * Health check com sondagem real da API externa.
 *
 * Antes bastava olhar `getSourcesStatus()`: como os contadores de falha
 * começam zerados, o endpoint respondia "ok" mesmo com o deployment da API
 * inteiro fora do ar. Agora uma requisição leve confirma se a fonte primária
 * responde antes de declarar saúde.
 */
export async function GET() {
  const sources = getUpstreamSourcesStatus()
  const allSourcesDown = sources.length > 0 && sources.every((s) => !s.available)

  let upstreamStatus: number | null = null
  let upstreamReachable = false
  try {
    const response = await fetch(`${UPSTREAM_BASE}/matches/global`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    })
    upstreamStatus = response.status
    upstreamReachable = response.ok
  } catch {
    // Timeout/rede: permanece inalcançável.
  }

  const degraded = allSourcesDown || !upstreamReachable

  return NextResponse.json(
    {
      status: degraded ? "degraded" : "ok",
      upstream: { reachable: upstreamReachable, status: upstreamStatus },
      sources,
      checkedAt: new Date().toISOString(),
    },
    {
      status: degraded ? 503 : 200,
      headers: { "Cache-Control": "no-store" },
    }
  )
}
