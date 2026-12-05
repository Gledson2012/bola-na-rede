export type MatchStatus = "upcoming" | "live" | "finished"

export interface ApiTeam {
  id: string
  name: string
  shortName: string
  color: string
  logo: string
  matchesToday: number
  liveMatches: number
}

export interface ApiMatch {
  id: string
  competition: string
  competitionCountry: string
  competitionId: string
  kickoff: string
  date?: string
  status: MatchStatus
  minute: number
  home: {
    id: string
    name: string
    shortName: string
    color: string
    logo: string
  }
  away: {
    id: string
    name: string
    shortName: string
    color: string
    logo: string
  }
  homeScore: number | null
  awayScore: number | null
  venue: string | null
  weather: Record<string, unknown> | null
}

export interface ApiNews {
  id: string
  title: string
  summary: string
  content: string | null
  url: string
  image: string | null
  provider: string
  category: string
  publishedAt: string
}

export interface Team {
  id: string
  name: string
  shortName: string
  logo: string
  primaryColor: string
  secondaryColor: string
  matchesToday?: number
  liveMatches?: number
  description?: string
  founded?: number
  badge?: string
  venue?: {
    name?: string | null
    city?: string | null
    capacity?: number | null
  } | null
  points?: number
  position?: number
  /** Sigla da competição a que o clube pertence (opcional). */
  competition?: string
  /** Forma recente ("W"/"D"/"L"), quando a fonte fornecer. */
  form?: ("W" | "D" | "L")[]
  won?: number
  lost?: number
}

export interface Match {
  id: string
  homeTeam: Team
  awayTeam: Team
  homeScore: number | null
  awayScore: number | null
  status: MatchStatus
  minute: number | null
  date: string
  /**
   * `true` quando `date` é a data de calendário real (API ou enriquecimento).
   * `false` = data fabricada com "hoje" (a API não forneceu): é hora de
   * partida, não dia real — nada pode ser ordenado ou contado por ela.
   */
  dateIsReal: boolean
  competition: string
  competitionLogo?: string
  competitionCountry?: string
  competitionId?: string
  venue?: string | null
  kickoff?: string
}

export interface Standing {
  position: number
  team: Team
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  goalDifference: number
  points: number
  form: ("W" | "D" | "L")[]
}

export interface MatchEvent {
  id: string
  minute: number | null
  type: string
  team: Team | null
  player: string | null
  detail: string | null
}

export interface MatchDetail extends Match {
  events: MatchEvent[]
}

export interface News {
  id: string
  title: string
  excerpt: string
  image: string
  category: string
  date: string
  readTime: string
  url?: string
  provider?: string
  /** Data real de publicação (ISO 8601). */
  publishedAt?: string
  /** Texto integral quando a fonte fornece; pode ser nulo. */
  content?: string | null
}

export type Tab = "jogos" | "times" | "classificacao" | "noticias"

/**
 * Estatística de confronto vinda de `/matches/{id}/stats`.
 *
 * Os valores chegam como string ("43.3" de posse, "4" de finalizações):
 * a UI formata, mas o domínio guarda o valor cru para não perder precisão.
 */
export interface MatchStat {
  name: string
  home: string
  away: string
}

/** Probabilidade 1X2 de `/matches/{id}/probabilities` (percentuais). */
export interface WinProbability {
  matchId: string
  homeTeam: string
  awayTeam: string
  probabilities: {
    homeWin: number
    draw: number
    awayWin: number
  }
}

/** Artilheiro de `/standings/{id}/top-scorers`. */
export interface TopScorer {
  id: string
  name: string
  club: string
  nationalTeam?: string | null
  position?: string | null
  number?: number | null
  age?: number | null
  photo?: string | null
}

/** Contadores agregados de `/dashboard/summary`. */
export interface DashboardTotals {
  matches: number
  live: number
  finished: number
  upcoming: number
  countries: number
  competitions: number
}

/** Resumo do dia: totais + partidas em andamento. */
export interface DashboardSummary {
  date: string
  totals: DashboardTotals
  liveMatches: ApiMatch[]
}

/** Estatística da temporada de `/teams/{id}/stats`. */
export interface TeamSeasonStats {
  teamId: string
  matchesPlayed: number
  wins: number
  draws: number
  losses: number
  goalsFor: number
  goalsAgainst: number
  goalDifference: number
  points: number
  form: string
  homeRecord: { wins: number; draws: number; losses: number }
  awayRecord: { wins: number; draws: number; losses: number }
  winRate: number
  pointsPerGame: number
}

/** Partida resumida, usada para vincular notícias a jogos. */
export interface RelatedMatch {
  id: string
  label: string
  competition: string
  status: MatchStatus
  kickoff?: string
  homeTeam: { id: string; name: string; shortName: string; logo: string }
  awayTeam: { id: string; name: string; shortName: string; logo: string }
}

/** Notícia com as partidas às quais ela se refere. */
export interface NewsWithMatches extends News {
  relatedMatches: RelatedMatch[]
}
