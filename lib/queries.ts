import { useQuery } from "@tanstack/react-query"
import { api, fetchWithTimeout, mapApiMatchToMatch, mapApiMatchToMatchDetail, mapApiTeamToTeam, mapApiNewsToNews, mapApiStandingToStanding } from "@/lib/api"
import type { Match, MatchDetail, News, NewsWithMatches, RelatedMatch, MatchStat, WinProbability, TopScorer, DashboardSummary, TeamSeasonStats, Standing } from "@/types"
import type { AnalysisResponse } from "@/lib/prediction"
import { useFavoritesStore } from "@/lib/store"
import { ALL_COMPETITIONS } from "@/lib/competitions"
import { cacheStrategies, withInitialData } from "@/lib/cache-strategies"

export interface NewsWithMatchesResponse {
  generatedAt: string
  news: NewsWithMatches[]
  matches: RelatedMatch[]
}

// ===== MATCHES =====
export function useLiveMatches() {
  return useQuery({
    queryKey: ["matches", "live"],
    queryFn: () => api.matchesLive().then((r) => r.map(mapApiMatchToMatch)),
    ...cacheStrategies.liveMatches,
  })
}

export function useTodayMatches() {
  return useQuery({
    queryKey: ["matches", "today"],
    queryFn: () => api.matchesToday().then((r) => r.map(mapApiMatchToMatch)),
    ...cacheStrategies.todayMatches,
  })
}

/**
 * Lista global de partidas.
 *
 * `initialMatches` vem do server component da página: o HTML já sai com os
 * jogos (em vez de skeleton) e o cliente revalida em seguida. O timestamp 0
 * marca o dado inicial como vencido de propósito, para o refetch acontecer
 * no mount sem esconder o conteúdo já renderizado.
 */
export function useGlobalMatches(initialMatches?: Match[]) {
  return useQuery({
    queryKey: ["matches", "global"],
    queryFn: () => api.matchesGlobal().then((r) => r.map(mapApiMatchToMatch)),
    ...cacheStrategies.globalMatches,
    ...withInitialData(initialMatches),
  })
}

export function useMatch(id: string, initialDetail?: MatchDetail) {
  return useQuery({
    queryKey: ["matches", "detail", id],
    queryFn: async () => {
      const data = await api.matchById(id)
      return mapApiMatchToMatchDetail(data)
    },
    enabled: !!id,
    refetchInterval: (query) => {
      const isLive = query.state.data?.status === "live"
      const strategy = cacheStrategies.matchDetail(isLive)
      return typeof strategy.refetchInterval === "number" ? strategy.refetchInterval : false
    },
    staleTime: (query) => {
      const isLive = query.state.data?.status === "live"
      return cacheStrategies.matchDetail(isLive).staleTime
    },
    ...withInitialData(initialDetail),
  })
}

/**
 * Estatísticas do confronto (`/matches/{id}/stats`).
 *
 * Nem toda partida tem estatísticas na fonte (partidas encerradas há dias
 * respondem vazio): devolve `[]` em vez de lançar, para a UI mostrar o
 * estado "sem dados" sem quebrar a tela.
 */
export function useMatchStats(
  matchId: string,
  isLive = false,
  enabled = true,
  initialStats?: MatchStat[]
) {
  return useQuery({
    queryKey: ["matches", "stats", matchId],
    queryFn: (): Promise<MatchStat[]> =>
      api.matchStats(matchId).catch(() => []),
    enabled: !!matchId && enabled,
    ...cacheStrategies.matchStats(isLive),
    ...withInitialData(initialStats),
  })
}

/**
 * Probabilidade 1X2 da partida (`/matches/{id}/probabilities`).
 *
 * A fonte calcula a partir de forma e histórico; quando não há dados
 * suficientes ela pode devolver `null`, por isso o tipo aceita nulo.
 */
export function useMatchProbabilities(
  matchId: string,
  enabled = true,
  initialProbability?: WinProbability | null
) {
  return useQuery({
    queryKey: ["matches", "probabilities", matchId],
    queryFn: (): Promise<WinProbability | null> =>
      api.matchProbabilities(matchId).catch(() => null),
    enabled: !!matchId && enabled,
    ...cacheStrategies.matchStats(false),
    ...withInitialData(initialProbability ?? undefined),
  })
}

/** Resumo agregado do dia (`/dashboard/summary`): totais e jogos ao vivo. */
export function useDashboardSummary(initialSummary?: DashboardSummary | null) {
  return useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: (): Promise<DashboardSummary | null> =>
      api.dashboardSummary().catch(() => null),
    ...cacheStrategies.dashboard,
    ...withInitialData(initialSummary ?? undefined),
  })
}

/** Resultados mais recentes já encerrados (`/matches/recent`). */
export function useRecentMatches(limit = 10, initialMatches?: Match[]) {
  return useQuery({
    queryKey: ["matches", "recent", limit],
    queryFn: (): Promise<Match[]> =>
      api.matchesRecent(limit).then((r) => r.map(mapApiMatchToMatch)).catch(() => []),
    ...cacheStrategies.recentMatches,
    ...withInitialData(initialMatches),
  })
}

// ===== ANÁLISE ESTATÍSTICA =====
export function useAnalysis() {
  return useQuery({
    queryKey: ["analysis"],
    queryFn: async (): Promise<AnalysisResponse> => {
      const response = await fetchWithTimeout("/api/analise", { cache: "no-store" })
      if (!response.ok) {
        throw new Error(`Falha ao carregar análise: ${response.status}`)
      }
      return response.json()
    },
    ...cacheStrategies.analysis,
  })
}

// ===== TEAMS =====
export function useTeams(enabled = true) {
  return useQuery({
    queryKey: ["teams", "all"],
    queryFn: () => api.teams().then((r) => r.map(mapApiTeamToTeam)),
    enabled,
    ...cacheStrategies.teams,
  })
}

export function useTeam(id: string) {
  return useQuery({
    queryKey: ["teams", "detail", id],
    queryFn: async () => {
      try {
        const details = await api.teamDetails(id)
        return mapApiTeamToTeam(details)
      } catch (detailsError) {
        // Fallback: the team may exist in the list without a detail endpoint
        console.warn(`[useTeam] detail endpoint failed for ${id}, falling back to teams list:`, detailsError)
        try {
          const list = await api.teams()
          const found = list.find((t) => t.id === id)
          if (found) return mapApiTeamToTeam(found)
        } catch {
          throw detailsError
        }
        throw detailsError
      }
    },
    enabled: !!id,
    ...cacheStrategies.teams,
    retry: 1,
  })
}

export function useTeamForm(id: string, limit = 5) {
  return useQuery({
    queryKey: ["teams", "form", id, limit],
    queryFn: () =>
      api
        .teamForm(id, limit)
        .then((r) => r.map(mapApiMatchToMatch))
        .catch(() => []),
    enabled: !!id,
    ...cacheStrategies.teamForm,
  })
}

export function useTeamNext(id: string) {
  return useQuery({
    queryKey: ["teams", "next", id],
    queryFn: () =>
      api
        .teamNext(id)
        .then((r) => (r ? mapApiMatchToMatch(r) : null))
        .catch(() => null),
    enabled: !!id,
    ...cacheStrategies.teamForm,
  })
}

export function useTeamLast(id: string) {
  return useQuery({
    queryKey: ["teams", "last", id],
    queryFn: () =>
      api
        .teamLast(id)
        .then((r) => (r ? mapApiMatchToMatch(r) : null))
        .catch(() => null),
    enabled: !!id,
    ...cacheStrategies.teamForm,
  })
}

/**
 * Estatísticas da temporada do clube (`/teams/{id}/stats`).
 *
 * Devolve `null` quando a fonte não tem a temporada registrada, para a UI
 * ocultar o bloco em vez de mostrar zeros fabricados.
 */
export function useTeamSeasonStats(id: string) {
  return useQuery({
    queryKey: ["teams", "stats", id],
    queryFn: (): Promise<TeamSeasonStats | null> =>
      api.teamSeasonStats(id).catch(() => null),
    enabled: !!id,
    ...cacheStrategies.scorers,
  })
}

/**
 * Jogos do dia envolvendo os times favoritos (`/favorites/matches`).
 *
 * A chave inclui a lista ordenada de IDs: marcar/desmarcar um favorito
 * invalida o cache e refaz a busca, enquanto trocar a ordem da seleção não
 * dispara requisição nova.
 */
export function useFavoriteTeamMatches(teamIds: string[]) {
  const key = [...teamIds].sort().join(",")
  return useQuery({
    queryKey: ["favorites", "matches", key],
    queryFn: (): Promise<Match[]> =>
      api
        .favoritesMatches(teamIds)
        .then((r) => r.map(mapApiMatchToMatch))
        .catch(() => []),
    enabled: teamIds.length > 0,
    ...cacheStrategies.todayMatches,
  })
}

// ===== COMPETITIONS =====
export function useCompetitions() {
  return useQuery({
    queryKey: ["competitions"],
    queryFn: async () => {
      try {
        const liveComps = await api.competitions()
        return ALL_COMPETITIONS.map((c) => {
          const live = (liveComps || []).find((l) => {
            if (!l || typeof l.name !== "string") return false
            const name = l.name.toLowerCase()
            return (
              l.id === c.id ||
              name === c.name.toLowerCase() ||
              name === c.shortName.toLowerCase()
            )
          })
          return {
            ...c,
            totalMatches: live?.totalMatches ?? 0,
            liveMatches: live?.liveMatches ?? 0,
            upcomingMatches: live?.upcomingMatches ?? 0,
            finishedMatches: live?.finishedMatches ?? 0,
          }
        })
      } catch {
        return ALL_COMPETITIONS.map((c) => ({
          ...c,
          totalMatches: 0,
          liveMatches: 0,
          upcomingMatches: 0,
          finishedMatches: 0,
        }))
      }
    },
    ...cacheStrategies.competitions,
  })
}

export function useCompetitionTable(
  competitionId?: string,
  initialStandings?: Standing[]
) {
  return useQuery({
    queryKey: ["competitions", "table", competitionId],
    queryFn: () => (competitionId ? api.competitionTable(competitionId).then((r) => r.map(mapApiStandingToStanding)) : Promise.resolve([])),
    enabled: !!competitionId,
    ...cacheStrategies.competitionTable,
    // Só a liga que o servidor buscou recebe o dado inicial; nas demais a
    // consulta começa pendente e mostra o skeleton normal.
    ...withInitialData(initialStandings),
  })
}

/**
 * Artilharia da competição (`/standings/{id}/top-scorers`).
 *
 * A fonte responde `404` para competições fora do catálogo oficial e
 * `[]` quando não há goleiros registrados: os dois casos viram lista vazia
 * e a UI exibe o estado sem dados.
 */
export function useTopScorers(
  competitionId?: string,
  limit = 10,
  initialScorers?: TopScorer[]
) {
  return useQuery({
    queryKey: ["competitions", "scorers", competitionId, limit],
    queryFn: (): Promise<TopScorer[]> =>
      competitionId ? api.topScorers(competitionId, limit).catch(() => []) : Promise.resolve([]),
    enabled: !!competitionId,
    ...cacheStrategies.scorers,
    ...withInitialData(initialScorers),
  })
}

// ===== NEWS =====
export function useNews(initialNews?: News[]) {
  return useQuery({
    queryKey: ["news"],
    queryFn: () => api.news().then((r) => r.map(mapApiNewsToNews)),
    ...cacheStrategies.news,
    ...withInitialData(initialNews),
  })
}

/** Notícias já vinculadas às partidas em andamento. */
export function useNewsWithMatches() {
  return useQuery({
    queryKey: ["news", "with-matches"],
    queryFn: async (): Promise<NewsWithMatchesResponse> => {
      const response = await fetchWithTimeout("/api/noticias", { cache: "no-store" })
      if (!response.ok) {
        throw new Error(`Falha ao carregar as notícias: ${response.status}`)
      }
      return response.json()
    },
    ...cacheStrategies.news,
    retry: 1,
  })
}

// ===== FAVORITES & PINNED (Zustand persisted) =====

/**
 * Preferir os seletores finos (`useIsFavorite`, `useIsPinnedMatch`) quando o
 * componente só precisa saber se UM item está marcado: eles re-renderizam
 * apenas o card afetado. Este hook agregado serve para telas que exibem
 * listas/estatísticas do estado inteiro.
 */
export function useFavorites() {
  const favorites = useFavoritesStore((state) => state.favorites || [])
  const toggleFavorite = useFavoritesStore((state) => state.toggleFavorite)
  const isFavorite = useFavoritesStore((state) => state.isFavorite)
  const pinnedMatches = useFavoritesStore((state) => state.pinnedMatches || [])
  const togglePinnedMatch = useFavoritesStore((state) => state.togglePinnedMatch)
  const isPinnedMatch = useFavoritesStore((state) => state.isPinnedMatch)
  const reminders = useFavoritesStore((state) => state.reminders || [])
  const toggleReminder = useFavoritesStore((state) => state.toggleReminder)
  const hasReminder = useFavoritesStore((state) => state.hasReminder)
  const pinnedLeagues = useFavoritesStore((state) => state.pinnedLeagues || [])
  const togglePinnedLeague = useFavoritesStore((state) => state.togglePinnedLeague)
  const isPinnedLeague = useFavoritesStore((state) => state.isPinnedLeague)

  return {
    favorites,
    toggleFavorite,
    isFavorite,
    pinnedMatches,
    togglePinnedMatch,
    isPinnedMatch,
    reminders,
    toggleReminder,
    hasReminder,
    pinnedLeagues,
    togglePinnedLeague,
    isPinnedLeague,
  }
}