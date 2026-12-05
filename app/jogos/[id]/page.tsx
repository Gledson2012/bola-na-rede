import { mapApiMatchToMatchDetail, type ApiMatchDetails } from "@/lib/api"
import { getUpstreamJson } from "@/lib/upstream"
import type { MatchDetail, MatchStat, WinProbability } from "@/types"
import MatchDetailClient from "./MatchDetailClient"

/**
 * O detalhe é público e muda rápido: renderizar no servidor faz os lances
 * aparecerem no primeiro paint, e o cliente revalida em seguida (placar ao
 * vivo continua atualizando a cada 15 s).
 */
export const revalidate = 20

interface InitialMatchData {
  match: MatchDetail | null
  stats: MatchStat[]
  probability: WinProbability | null
}

/**
 * Busca partida, estatísticas e probabilidade em paralelo com falha
 * silenciosa: a página nunca fica branca por uma oscilação do upstream, e a
 * ausência de stats/probabilidade apenas esconde a aba correspondente.
 *
 * Usa `getUpstreamJson` (e não `api.*`): este módulo roda no servidor, onde
 * a URL relativa `/api/proxy` não resolve.
 */
async function loadInitialMatch(id: string): Promise<InitialMatchData> {
  const [match, stats, probability] = await Promise.allSettled([
    getUpstreamJson<ApiMatchDetails>(`/matches/${id}`, { revalidate: 15 }),
    getUpstreamJson<MatchStat[]>(`/matches/${id}/stats`, { revalidate: 15 }),
    getUpstreamJson<WinProbability>(`/matches/${id}/probabilities`, {
      revalidate: 15,
    }),
  ])

  return {
    match:
      match.status === "fulfilled"
        ? mapApiMatchToMatchDetail(match.value)
        : null,
    stats: stats.status === "fulfilled" ? stats.value : [],
    probability: probability.status === "fulfilled" ? probability.value : null,
  }
}

export default async function MatchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const initial = await loadInitialMatch(id)
  return (
    <MatchDetailClient
      id={id}
      initialMatch={initial.match}
      initialStats={initial.stats}
      initialProbability={initial.probability}
    />
  )
}
