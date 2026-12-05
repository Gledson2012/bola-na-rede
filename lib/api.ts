import type {
  ApiTeam,
  ApiMatch,
  ApiNews,
  Team,
  Match,
  MatchDetail,
  MatchEvent,
  News,
  Standing,
  MatchStat,
  WinProbability,
  TopScorer,
  DashboardSummary,
  TeamSeasonStats,
} from "@/types"
import {
  localizeCompetition,
  localizeCountry,
  localizeNewsCategory,
} from "@/lib/pt-br"
import { unwrapApiPayload } from "@/lib/api-envelope"
import {
  combineDateAndKickoff,
  fabricateTodayDate,
  isCalendarDate,
} from "@/lib/dates"

const API_BASE = "/api/proxy"
const REQUEST_TIMEOUT_MS = 15_000

/**
 * `fetch` com timeout.
 *
 * Sem isso, uma conexão móvel instável deixava a tela presa no skeleton para
 * sempre (o WebView não cancela a requisição sozinho). O sinal externo, quando
 * existir, também é respeitado.
 */
export function fetchWithTimeout(
  input: string,
  init: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => {
    controller.abort(
      new DOMException("A requisição excedeu o tempo limite.", "TimeoutError")
    )
  }, timeoutMs)

  const externalSignal = init.signal
  const forwardAbort = () => controller.abort(externalSignal?.reason)
  if (externalSignal?.aborted) {
    // Sinal já cancelado antes do fetch: o listener nunca dispararia.
    controller.abort(externalSignal.reason)
  } else {
    externalSignal?.addEventListener("abort", forwardAbort, { once: true })
  }

  return fetch(input, { ...init, signal: controller.signal }).finally(() => {
    clearTimeout(timer)
    externalSignal?.removeEventListener("abort", forwardAbort)
  })
}

export function isTimeoutError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "TimeoutError"
}

async function fetchApi<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetchWithTimeout(`${API_BASE}${path}`, {
      ...init,
      headers: { Accept: "application/json", ...init?.headers },
      cache: "no-store",
    })
  } catch (error) {
    if (isTimeoutError(error)) {
      throw new Error(
        "A conexão demorou demais. Verifique sua internet e tente novamente."
      )
    }
    throw error
  }

  if (!res.ok) {
    // A API upstream devolve `{ code, message }`; a mensagem ajuda a distinguir
    // "partida encerrada não está mais disponível" de uma falha real.
    let detail = ""
    try {
      const body = (await res.json()) as { message?: unknown }
      if (typeof body.message === "string" && body.message.trim()) {
        detail = ` — ${body.message.trim()}`
      }
    } catch {
      // Corpo não-JSON: mantém a mensagem padrão.
    }
    throw new Error(`API error: ${res.status}${detail}`)
  }

  try {
    return unwrapApiPayload<T>(await res.json())
  } catch {
    throw new Error("A resposta do servidor não pôde ser lida.")
  }
}

// Tipos internos da API (conforme OpenAPI)
export interface ApiMatchDetails extends ApiMatch {
  events?: ApiMatchEvent[]
}

/** Shape parcial do time no upstream: nem todos os campos vêm em todas as rotas. */
export interface ApiTeamLike {
  id?: string
  name?: string
  shortName?: string
  logo?: string
  badge?: string
  color?: string
  matchesToday?: number
  liveMatches?: number
  description?: string
  founded?: number | string
  venue?: unknown
}

export interface ApiMatchEvent {
  id: string
  minute: number | null
  type: string
  team?: ApiTeamLike | null
  player: string | null
  detail: string | null
}

export interface ApiStanding {
  position: number
  team: ApiTeam
  played: number | null
  wins: number | null
  draws: number | null
  losses: number | null
  goalsFor: number | null
  goalsAgainst: number | null
  goalDifference: number | null
  points: number | null
  form?: string | null
}

export const api = {
  teams: () => fetchApi<ApiTeamLike[]>("/teams"),
  teamDetails: (id: string) => fetchApi<ApiTeamLike>(`/teams/${id}`),
  teamForm: (id: string, limit = 10) =>
    fetchApi<ApiMatch[]>(`/teams/${id}/form?limit=${limit}`),
  teamNext: (id: string) => fetchApi<ApiMatch | null>(`/teams/${id}/next`),
  teamLast: (id: string) => fetchApi<ApiMatch | null>(`/teams/${id}/last`),
  teamStats: (id: string) => fetchApi<unknown>(`/teams/${id}/stats`),

  matchesToday: () => fetchApi<ApiMatch[]>("/matches/today"),
  matchesLive: () => fetchApi<ApiMatch[]>("/matches/live"),
  matchesGlobal: () => fetchApi<ApiMatch[]>("/matches/global"),
  matchById: (id: string) => fetchApi<ApiMatchDetails>(`/matches/${id}`),

  /** Resultados já encerrados, mais recentes primeiro. */
  matchesRecent: (limit = 12) => fetchApi<ApiMatch[]>(`/matches/recent?limit=${limit}`),
  matchStats: (id: string) => fetchApi<MatchStat[]>(`/matches/${id}/stats`),
  matchProbabilities: (id: string) =>
    fetchApi<WinProbability>(`/matches/${id}/probabilities`),

  /** Visão agregada do dia: contadores + partidas em andamento. */
  dashboardSummary: () => fetchApi<DashboardSummary>("/dashboard/summary"),

  competitions: () => fetchApi<CompetitionDto[]>("/competitions"),
  competitionTable: (id: string) =>
    fetchApi<ApiStanding[]>(`/competitions/${id}/table`),
  /** Artilharia da competição (fonte oficial do campeonato). */
  topScorers: (id: string, limit = 10) =>
    fetchApi<TopScorer[]>(`/standings/${id}/top-scorers?limit=${limit}`),

  /** Estatísticas acumuladas da temporada do clube. */
  teamSeasonStats: (id: string) => fetchApi<TeamSeasonStats>(`/teams/${id}/stats`),

  /**
   * Partidas dos times e ligas favoritos.
   *
   * Os IDs chegam como listas separadas por vírgula; sem parâmetro a fonte
   * devolve a agenda geral do dia.
   */
  favoritesMatches: (teamIds: string[] = [], competitionIds: string[] = []) => {
    const params = new URLSearchParams()
    if (teamIds.length > 0) params.set("teams", teamIds.join(","))
    if (competitionIds.length > 0) params.set("competitions", competitionIds.join(","))
    const query = params.toString()
    return fetchApi<ApiMatch[]>(`/favorites/matches${query ? `?${query}` : ""}`)
  },

  news: () => fetchApi<ApiNews[]>("/news"),
  newsCategories: () => fetchApi<NewsCategoryDto[]>("/news/categories"),
}

export interface CompetitionDto {
  id?: string
  name?: string
  shortName?: string
  totalMatches?: number
  liveMatches?: number
  upcomingMatches?: number
  finishedMatches?: number
}

export interface NewsCategoryDto {
  id?: string
  name?: string
  slug?: string
}

// Mapeadores da API para os tipos internos do app

function parseVenue(value: unknown): Team["venue"] {
  if (!value || typeof value !== "object") return undefined
  const venue = value as { name?: unknown; city?: unknown; capacity?: unknown }
  return {
    name: typeof venue.name === "string" ? venue.name : undefined,
    city: typeof venue.city === "string" ? venue.city : undefined,
    capacity: typeof venue.capacity === "number" ? venue.capacity : undefined,
  }
}

export function mapApiTeamToTeam(t: ApiTeamLike): Team {
  return {
    id: t.id ?? "",
    name: t.name ?? "",
    shortName: t.shortName || (t.name ? t.name.slice(0, 3).toUpperCase() : ""),
    logo: t.logo || t.badge || "https://a.espncdn.com/i/teamlogos/soccer/500/default-team-logo-500.png",
    primaryColor: t.color || "#0ea5e9",
    secondaryColor: t.color || "#0369a1",
    matchesToday: t.matchesToday ?? 0,
    liveMatches: t.liveMatches ?? 0,
    description: t.description || undefined,
    founded:
      typeof t.founded === "number"
        ? t.founded
        : typeof t.founded === "string" && /^\d{4}$/.test(t.founded)
          ? Number(t.founded)
          : undefined,
    badge: t.badge || undefined,
    venue: parseVenue(t.venue),
  }
}

/**
 * Constrói a data ISO de uma partida.
 *
 * A API agora fornece a data real no campo `date` ("YYYY-MM-DD"). Quando
 * disponível e válida (de calendário), usamos essa data com o horário do
 * `kickoff`.
 *
 * Se não vier, fabricamos com "hoje" no fuso do app — mas isso **não** é uma
 * data de calendário confiável: uma partida de ontem ficaria marcada como
 * hoje (e atrás disso mora a inconsistência em `history.ts`, que guarda
 * `playedOn` separado). O sinal é propagado em `Match.dateIsReal` para a UI
 * não tratar a data fabricada como real.
 */
function buildMatchDate(
  kickoff?: string,
  realDate?: string
): { iso: string; isReal: boolean } {
  if (realDate && isCalendarDate(realDate)) {
    return {
      iso: combineDateAndKickoff(realDate, kickoff),
      isReal: true,
    }
  }

  return {
    iso: fabricateTodayDate(kickoff),
    isReal: false,
  }
}

/**
 * The API reports the current match minute in SECONDS (e.g. 3060),
 * while match events already use real minutes.
 */
function toMatchMinute(seconds?: number | null): number | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return null
  return Math.floor(seconds / 60)
}

export function mapApiMatchToMatch(m: ApiMatch): Match {
  const built = buildMatchDate(m.kickoff, m.date)
  return {
    id: m.id,
    homeTeam: mapApiTeamToTeam(m.home),
    awayTeam: mapApiTeamToTeam(m.away),
    homeScore: m.homeScore,
    awayScore: m.awayScore,
    status: m.status,
    minute: toMatchMinute(m.minute),
    date: built.iso,
    dateIsReal: built.isReal,
    competition: localizeCompetition(m.competition),
    competitionCountry: localizeCountry(m.competitionCountry),
    competitionId: m.competitionId,
    venue: m.venue,
    kickoff: m.kickoff,
  }
}

/**
 * Versão assíncrona de `mapApiMatchToMatch` que tenta enriquecer a data
 * da partida com uma fonte alternativa configurada via variável de ambiente.
 * Se a fonte não estiver configurada ou falhar, usa a data de hoje (fallback).
 */
export async function mapApiMatchToMatchAsync(m: ApiMatch): Promise<Match> {
  // Se a API fornece data real válida, usa-a diretamente
  if (m.date && isCalendarDate(m.date)) {
    return mapApiMatchToMatch(m)
  }

  // Caso contrário, tenta enriquecimento externo
  const { buildEnrichedMatchDate } = await import("@/lib/date-enrichment")
  const enriched = await buildEnrichedMatchDate(m.id, m.kickoff)
  const base = mapApiMatchToMatch(m)
  return {
    ...base,
    date: enriched.iso,
    dateIsReal: enriched.isReal,
  }
}

export function mapApiMatchToMatchDetail(m: ApiMatchDetails): MatchDetail {
  const match = mapApiMatchToMatch(m)
  const events: MatchEvent[] = (m.events || []).map((e) => ({
    id: e.id,
    minute: e.minute,
    type: e.type,
    team: e.team ? mapApiTeamToTeam(e.team) : null,
    player: e.player,
    detail: e.detail,
  }))
  return {
    ...match,
    events,
  }
}

export function mapApiNewsToNews(n: ApiNews): News {
  const excerpt = n.summary || n.title
  const image = n.image || "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=800&q=80"
  const date = new Date(n.publishedAt).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
  // O tempo de leitura usa o texto mais longo disponível: o conteúdo integral
  // quando a fonte fornece, senão o resumo.
  const words = (n.content || n.summary || "").split(/\s+/).filter(Boolean).length
  const readTime = `${Math.max(1, Math.ceil(words / 200))} min`
  return {
    id: n.id,
    title: n.title,
    excerpt,
    image,
    category: localizeNewsCategory(n.category),
    date,
    readTime,
    url: n.url,
    provider: n.provider || "Notícias",
    publishedAt: n.publishedAt,
    content: n.content ?? null,
  }
}

export function mapApiStandingToStanding(s: ApiStanding): Standing {
  return {
    position: s.position,
    team: mapApiTeamToTeam(s.team),
    played: s.played ?? 0,
    won: s.wins ?? 0,
    drawn: s.draws ?? 0,
    lost: s.losses ?? 0,
    goalsFor: s.goalsFor ?? 0,
    goalsAgainst: s.goalsAgainst ?? 0,
    goalDifference: s.goalDifference ?? 0,
    points: s.points ?? 0,
    form: parseFormString(s.form),
  }
}

/** The API returns form as a string like "WWDLW". */
function parseFormString(form?: string | null): ("W" | "D" | "L")[] {
  if (!form || typeof form !== "string") return []
  return form
    .toUpperCase()
    .split("")
    .filter((c): c is "W" | "D" | "L" => c === "W" || c === "D" || c === "L")
}
