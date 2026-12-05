import HomeClient from "./HomeClient"
import { getUpstreamJson } from "@/lib/upstream"
import { mapApiMatchToMatch } from "@/lib/api"
import type { ApiMatch, DashboardSummary } from "@/types"

/**
 * A home é igual para todos: renderizar no servidor deixa o HTML pronto com
 * os totais do dia e os últimos resultados, sem skeleton no primeiro paint.
 * O cache de rota evita uma chamada ao upstream por visitante e o cliente
 * revalida em seguida (staleTime baixo no hook).
 */
export const revalidate = 60

interface InitialData {
  summary: DashboardSummary | null
  recent: ReturnType<typeof mapApiMatchToMatch>[]
}

/**
 * Carrega o resumo e os resultados com falha silenciosa: a home nunca pode
 * ficar branca por causa de uma oscilação do upstream — os atalhos e as
 * ligas em destaque continuam renderizando.
 */
async function loadInitialData(): Promise<InitialData> {
  const [summary, recent] = await Promise.allSettled([
    getUpstreamJson<DashboardSummary>("/dashboard/summary", { revalidate }),
    getUpstreamJson<ApiMatch[]>("/matches/recent?limit=8", { revalidate }),
  ])

  return {
    summary: summary.status === "fulfilled" ? summary.value : null,
    recent:
      recent.status === "fulfilled" ? recent.value.map(mapApiMatchToMatch) : [],
  }
}

export default async function HomePage() {
  const initial = await loadInitialData()
  return <HomeClient initialSummary={initial.summary} initialRecent={initial.recent} />
}
