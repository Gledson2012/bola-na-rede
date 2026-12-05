import type { Match, News, TopScorer } from "@/types"

/**
 * Stories no topo da Home (inspirado no Zunoscore).
 *
 * Só apresentação: monta a lista de stories a partir de dados que a Home
 * já busca (`/news`, partidas ao vivo/próximas, artilharia e a dica do
 * modelo da Análise). Nenhuma notícia, jogo ou dado é inventado: um story
 * só existe quando há conteúdo real para ele — sem jogo ao vivo e sem
 * próximo jogo, por exemplo, não há story de partida.
 */

export type StoryKind = "news" | "match" | "scorer" | "tip"

export interface StoryItem {
  id: string
  kind: StoryKind
  /** Rótulo pequeno, ex.: "Notícia", "Ao vivo", "Artilharia", "Dica do modelo" */
  label: string
  title: string
  subtitle: string
  /** Imagem de capa (notícia) ou foto (artilheiro); pode faltar. */
  image?: string | null
  /** Para onde o story leva: rota interna ou URL externa da notícia. */
  href: string
  external?: boolean
  /** Texto do botão do visualizador, ex.: "Ler matéria". */
  actionLabel: string
}

export interface TipStoryInput {
  headline: string
  why: string
  matchLabel: string
  competition: string
  kickoff?: string
  matchId: string
}

export interface BuildStoriesInput {
  news?: News | null
  liveMatch?: Match | null
  upcomingMatch?: Match | null
  topScorer?: TopScorer | null
  tip?: TipStoryInput | null
}

function matchScore(match: Match): string | null {
  if (match.homeScore == null || match.awayScore == null) return null
  return `${match.homeScore} x ${match.awayScore}`
}

function matchStory(match: Match, live: boolean): StoryItem {
  const score = matchScore(match)
  const teams = `${match.homeTeam.shortName} x ${match.awayTeam.shortName}`
  return {
    id: `match-${match.id}`,
    kind: "match",
    label: live ? "Ao vivo" : "Próximo jogo",
    title: score ? `${teams} · ${score}` : teams,
    subtitle: live
      ? `${match.competition} · ${match.minute ?? ""}'`
      : `${match.competition}${match.kickoff ? ` · ${match.kickoff}` : ""}`,
    image: null,
    href: `/jogos/${match.id}`,
    actionLabel: "Ver detalhes",
  }
}

/**
 * Monta os stories na ordem: notícia, partida (ao vivo, senão a próxima),
 * artilheiro, dica do modelo. Itens sem conteúdo real são omitidos.
 */
export function buildStories({
  news,
  liveMatch,
  upcomingMatch,
  topScorer,
  tip,
}: BuildStoriesInput): StoryItem[] {
  const stories: StoryItem[] = []

  if (news) {
    stories.push({
      id: `news-${news.id}`,
      kind: "news",
      label: "Notícia",
      title: news.title,
      subtitle: news.excerpt,
      image: news.image || null,
      href: news.url || "/noticias",
      external: Boolean(news.url),
      actionLabel: news.url ? "Ler matéria" : "Ver notícias",
    })
  }

  const match = liveMatch ?? upcomingMatch ?? null
  if (match) {
    stories.push(matchStory(match, Boolean(liveMatch)))
  }

  if (topScorer) {
    stories.push({
      id: `scorer-${topScorer.id}`,
      kind: "scorer",
      label: "Artilharia",
      title: topScorer.name,
      subtitle: `${topScorer.club} · Brasileirão${
        topScorer.number != null ? ` · camisa ${topScorer.number}` : ""
      }`,
      image: topScorer.photo || null,
      href: "/classificacao",
      actionLabel: "Ver tabela",
    })
  }

  if (tip) {
    stories.push({
      id: `tip-${tip.matchId}`,
      kind: "tip",
      label: "Dica do modelo",
      title: tip.headline,
      subtitle: tip.why,
      image: null,
      href: "/analise",
      actionLabel: "Ver análise",
    })
  }

  return stories
}
