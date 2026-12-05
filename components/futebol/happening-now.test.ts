import { describe, expect, it } from "vitest"
import {
  buildHappeningNowItems,
  formatEventSentence,
} from "./happening-now"
import type { MatchDetail, MatchEvent, Team } from "@/types"

function team(id: string, name: string, shortName: string): Team {
  return {
    id,
    name,
    shortName,
    logo: "",
    primaryColor: "#000",
    secondaryColor: "#fff",
  }
}

function event(
  overrides: Partial<MatchEvent> & { id: string }
): MatchEvent {
  return {
    minute: 72,
    type: "Goal",
    team: team("fla", "Flamengo", "FLA"),
    player: "Pedro",
    detail: null,
    ...overrides,
  }
}

function detail(
  id: string,
  events: MatchEvent[],
  homeScore: number | null = 2,
  awayScore: number | null = 0
): MatchDetail {
  return {
    id,
    homeTeam: team("fla", "Flamengo", "FLA"),
    awayTeam: team("san", "Santos", "SAN"),
    homeScore,
    awayScore,
    status: "live",
    minute: 72,
    date: "2026-12-05T21:30:00.000Z",
    dateIsReal: true,
    competition: "Brasileirão",
    competitionCountry: "Brasil",
    events,
  } as MatchDetail
}

describe("formatEventSentence", () => {
  it("frase curta de gol com jogador", () => {
    expect(formatEventSentence(event({ id: "e1" }))).toBe("Gol do Pedro!")
  })

  it("gol sem jogador usa o time", () => {
    expect(
      formatEventSentence(event({ id: "e1", player: null }))
    ).toBe("Gol do FLA!")
  })

  it("gol de pênalti", () => {
    expect(
      formatEventSentence(event({ id: "e1", type: "Penalty scored" }))
    ).toBe("Gol de pênalti do Pedro!")
  })

  it("cartão amarelo com jogador e time", () => {
    expect(
      formatEventSentence(
        event({ id: "e1", type: "Yellow Card", player: "João" })
      )
    ).toBe("Cartão amarelo para João (FLA)")
  })

  it("cartão vermelho", () => {
    expect(
      formatEventSentence(
        event({ id: "e1", type: "Red Card", player: "João" })
      )
    ).toBe("Cartão vermelho para João (FLA)")
  })

  it("substituição com jogador", () => {
    expect(
      formatEventSentence(
        event({ id: "e1", type: "Substitution", player: "Neymar" })
      )
    ).toBe("Entra Neymar no FLA")
  })

  it("pênalti perdido usa o rótulo em português", () => {
    expect(
      formatEventSentence(
        event({ id: "e1", type: "Penalty missed", player: "João" })
      )
    ).toBe("Pênalti perdido — João (FLA)")
  })
})

describe("buildHappeningNowItems", () => {
  it("ordena do lance mais recente para o mais antigo", () => {
    const items = buildHappeningNowItems([
      detail("m1", [
        event({ id: "e1", minute: 10 }),
        event({ id: "e2", minute: 72 }),
        event({ id: "e3", minute: 45, type: "Yellow Card" }),
      ]),
    ])
    expect(items.map((item) => item.minute)).toEqual([72, 45, 10])
    expect(items[0].text).toBe("Gol do Pedro!")
    expect(items[0].matchLabel).toBe("FLA x SAN")
    expect(items[0].homeScore).toBe(2)
  })

  it("descarta marcadores como início e intervalo", () => {
    const items = buildHappeningNowItems([
      detail("m1", [
        event({ id: "e1", minute: 72 }),
        event({ id: "e2", minute: 0, type: "Kick Off" }),
        event({ id: "e3", minute: 45, type: "Half Time" }),
      ]),
    ])
    expect(items).toHaveLength(1)
    expect(items[0].id).toBe("e1")
  })

  it("limita a 8 lances", () => {
    const events = Array.from({ length: 12 }, (_, index) =>
      event({ id: `e${index}`, minute: 90 - index })
    )
    expect(buildHappeningNowItems([detail("m1", events)])).toHaveLength(8)
  })

  it("eventos sem minuto vão para o fim", () => {
    const items = buildHappeningNowItems([
      detail("m1", [
        event({ id: "e1", minute: null }),
        event({ id: "e2", minute: 30 }),
      ]),
    ])
    expect(items.map((item) => item.id)).toEqual(["e2", "e1"])
  })
})
