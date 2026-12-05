import { getUpstreamJson } from "@/lib/upstream"
import { mapApiStandingToStanding, type ApiStanding } from "@/lib/api"
import { ALL_COMPETITIONS } from "@/lib/competitions"
import type { Standing, TopScorer } from "@/types"
import ClassificacaoClient from "./ClassificacaoClient"

const DEFAULT_LEAGUE = "bra.1"

interface InitialTable {
  standings?: Standing[]
  scorers?: TopScorer[]
}

/**
 * Pré-carrega tabela e artilharia da liga pedida na URL.
 *
 * Falha silenciosa: sem resposta do upstream a tela degrada para o skeleton
 * e o cliente refaz a busca, em vez de travar o primeiro paint.
 */
async function loadInitialTable(leagueId: string): Promise<InitialTable> {
  const [table, scorers] = await Promise.allSettled([
    getUpstreamJson<ApiStanding[]>(`/competitions/${leagueId}/table`, {
      revalidate: 60,
    }),
    getUpstreamJson<TopScorer[]>(`/standings/${leagueId}/top-scorers?limit=10`, {
      revalidate: 60,
    }),
  ])

  return {
    standings:
      table.status === "fulfilled" && table.value.length > 0
        ? table.value.map(mapApiStandingToStanding)
        : undefined,
    scorers:
      scorers.status === "fulfilled" && scorers.value.length > 0
        ? scorers.value
        : undefined,
  }
}

/**
 * A classificação é pública: renderizar no servidor entrega a tabela no
 * primeiro paint (sem skeleton) e o cliente revalida em seguida. A liga vem
 * de `?league=` — o servidor já busca a certa para o HTML bater com o
 * restante da navegação.
 */
export default async function ClassificacaoPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const params = await searchParams
  const leagueParam = typeof params.league === "string" ? params.league : null

  // Só aceita ligas conhecidas: "?league=lixo" geraria uma requisição
  // inválida à API e um título de fallback sem sentido.
  const leagueId =
    leagueParam && ALL_COMPETITIONS.some((competition) => competition.id === leagueParam)
      ? leagueParam
      : DEFAULT_LEAGUE

  const initial = await loadInitialTable(leagueId)

  return (
    <ClassificacaoClient
      initialLeagueId={leagueId}
      initialStandings={initial.standings}
      initialScorers={initial.scorers}
    />
  )
}
