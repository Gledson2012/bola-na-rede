import { describe, expect, it } from "vitest"
import { buildStories } from "@/components/futebol/stories"
import type { Match, News, TopScorer } from "@/types"

function fakeMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: "m1",
    homeTeam: { id: "h", name: "Flamengo", shortName: "FLA", logo: "", primaryColor: "", secondaryColor: "" },
    awayTeam: { id: "a", name: "Palmeiras", shortName: "PAL", logo: "", primaryColor: "", secondaryColor: "" },
    homeScore: 2,
    awayScore: 1,
    status: "live",
    minute: 72,
    date: "2026-12-05",
    dateIsReal: true,
    competition: "Brasileirão",
    kickoff: "18:30",
    ...overrides,
  }
}

function fakeNews(): News {
  return {
    id: "n1",
    title: "Flamengo vence e assume a liderança",
    excerpt: "Com dois gols no segundo tempo, o Rubro-Negro venceu em casa.",
    image: "https://example.com/foto.jpg",
    category: "Brasileirão",
    date: "05/12/2026",
    readTime: "2 min",
    url: "https://example.com/materia",
    provider: "ge.globo",
  }
}

function fakeScorer(): TopScorer {
  return { id: "s1", name: "Pedro", club: "Flamengo", number: 9, photo: null }
}

describe("buildStories", () => {
  it("monta notícia, partida, artilheiro e dica, nessa ordem", () => {
    const stories = buildStories({
      news: fakeNews(),
      liveMatch: fakeMatch(),
      topScorer: fakeScorer(),
      tip: {
        headline: "vitória do Flamengo, 60% — placar mais provável 2 x 1",
        why: "O FLA deve marcar cerca de 1,7 gol(s).",
        matchLabel: "Flamengo x Palmeiras",
        competition: "Brasileirão",
        matchId: "m1",
      },
    })
    expect(stories.map((s) => s.kind)).toEqual(["news", "match", "scorer", "tip"])
    expect(stories[0].actionLabel).toBe("Ler matéria")
    expect(stories[0].external).toBe(true)
  })

  it("omite os stories sem conteúdo real", () => {
    expect(buildStories({})).toEqual([])
    expect(buildStories({ news: fakeNews() }).map((s) => s.kind)).toEqual(["news"])
  })

  it("prefere a partida ao vivo à próxima partida", () => {
    const upcoming = fakeMatch({
      id: "m2",
      status: "upcoming",
      homeScore: null,
      awayScore: null,
      minute: null,
      kickoff: "21:30",
    })
    const stories = buildStories({ liveMatch: fakeMatch(), upcomingMatch: upcoming })
    expect(stories).toHaveLength(1)
    expect(stories[0].id).toBe("match-m1")
    expect(stories[0].label).toBe("Ao vivo")
    expect(stories[0].title).toContain("2 x 1")
  })

  it("usa a próxima partida quando não há jogo ao vivo", () => {
    const upcoming = fakeMatch({
      id: "m2",
      status: "upcoming",
      homeScore: null,
      awayScore: null,
      minute: null,
      kickoff: "21:30",
    })
    const stories = buildStories({ upcomingMatch: upcoming })
    expect(stories[0].label).toBe("Próximo jogo")
    expect(stories[0].title).toBe("FLA x PAL")
    expect(stories[0].subtitle).toContain("21:30")
  })

  it("mantém a notícia mesmo sem imagem e sem URL externa", () => {
    const news = fakeNews()
    news.image = ""
    news.url = undefined
    const stories = buildStories({ news })
    expect(stories[0].href).toBe("/noticias")
    expect(stories[0].external).toBe(false)
    expect(stories[0].actionLabel).toBe("Ver notícias")
  })

  it("monta o story do artilheiro sem foto e com a camisa", () => {
    const stories = buildStories({ topScorer: fakeScorer() })
    expect(stories[0].subtitle).toContain("camisa 9")
    expect(stories[0].href).toBe("/classificacao")
  })
})
