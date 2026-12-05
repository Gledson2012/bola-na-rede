import { NextRequest, NextResponse } from "next/server"
import { mapApiMatchToMatchAsync } from "@/lib/api"
import { getUpstreamJson } from "@/lib/upstream"
import { checkRateLimit, clientKey } from "@/lib/rate-limit"
import type { ApiMatch } from "@/types"

export const dynamic = "force-dynamic"

interface EnrichInput {
  matchIds?: string[]
}

/** O enriquecimento faz uma chamada externa por partida: limita o abuso. */
const RATE_LIMIT = { limit: 30, windowSeconds: 60 }
/** Teto de partidas por requisição. */
const MAX_MATCH_IDS = 50

export async function POST(request: NextRequest) {
  const limit = await checkRateLimit(
    `enrich:${clientKey(request.headers)}`,
    RATE_LIMIT.limit,
    RATE_LIMIT.windowSeconds
  )
  if (limit.limited) {
    return NextResponse.json(
      { error: "Muitas solicitações. Tente novamente em instantes." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter || 60) } }
    )
  }

  let input: EnrichInput
  try {
    input = (await request.json()) as EnrichInput
  } catch {
    return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 })
  }

  const matchIds = new Set(
    (Array.isArray(input.matchIds) ? input.matchIds : [])
      .filter(
        (id): id is string =>
          typeof id === "string" && id.length > 0 && id.length <= 100
      )
      .slice(0, MAX_MATCH_IDS)
  )
  if (matchIds.size === 0) {
    return NextResponse.json({ error: "matchIds é obrigatório." }, { status: 400 })
  }

  try {
    const allMatches = await getUpstreamJson<ApiMatch[]>("/matches/global", {
      revalidate: 30,
    })

    const enriched = await Promise.all(
      allMatches
        .filter((m) => matchIds.has(m.id))
        .map((m) => mapApiMatchToMatchAsync(m))
    )

    return NextResponse.json({
      matches: enriched,
      enrichedCount: enriched.length,
    })
  } catch (error) {
    console.error("[enrich] falha ao enriquecer partidas:", error)
    return NextResponse.json(
      { error: "Não foi possível enriquecer as partidas." },
      { status: 502 }
    )
  }
}