import { describe, expect, it, vi } from "vitest"
import { mapApiMatchToMatch, mapApiMatchToMatchAsync } from "@/lib/api"
import { calendarDateOfIso, todayInTimeZone } from "@/lib/dates"
import type { ApiMatch } from "@/types"

function apiMatch(overrides: Partial<ApiMatch> = {}): ApiMatch {
  return {
    id: "m1",
    competition: "english premier league",
    competitionCountry: "england",
    competitionId: "pl",
    kickoff: "21:00",
    status: "finished",
    minute: 0,
    home: {
      id: "h",
      name: "Casa",
      shortName: "CAS",
      color: "#000",
      logo: "",
    },
    away: {
      id: "a",
      name: "Fora",
      shortName: "FOR",
      color: "#fff",
      logo: "",
    },
    homeScore: 2,
    awayScore: 1,
    venue: null,
    weather: null,
    ...overrides,
  }
}

describe("mapApiMatchToMatch", () => {
  it("usa a data real da API com o horário do kickoff (UTC)", () => {
    const mapped = mapApiMatchToMatch(
      apiMatch({ date: "2026-11-17", kickoff: "21:00" })
    )

    expect(mapped.date).toBe("2026-11-17T21:00:00.000Z")
    expect(mapped.dateIsReal).toBe(true)
  })

  it("usa UTC para não derivar a data do fuso do processo", () => {
    const mapped = mapApiMatchToMatch(
      apiMatch({ date: "2026-11-17", kickoff: "00:00" })
    )

    expect(mapped.date).toBe("2026-11-17T00:00:00.000Z")
  })

  it("quando falta a data, fabrica com hoje no fuso do app e marca como não real", () => {
    const mapped = mapApiMatchToMatch(apiMatch({ kickoff: "15:30" }))

    expect(mapped.dateIsReal).toBe(false)
    const data = new Date(mapped.date)
    // "Hoje" no fuso de Brasília, não em UTC: às 23:30 de 17/11 em
    // Brasília ainda é 17/11 (não 18/11 como UTC daria).
    expect(calendarDateOfIso(mapped.date)).toBe(todayInTimeZone())
    expect(data.getUTCHours()).toBe(15)
    expect(data.getUTCMinutes()).toBe(30)
  })

  it("trata data de calendário inexistente como ausente em vez de avançar o dia", () => {
    const mapped = mapApiMatchToMatch(
      apiMatch({ date: "2026-02-31", kickoff: "21:00" })
    )

    expect(mapped.dateIsReal).toBe(false)
    expect(mapped.date.slice(0, 10)).toBe(
      new Date().toISOString().slice(0, 10)
    )
  })

  it("não aceita data fora do formato YYYY-MM-DD", () => {
    const mapped = mapApiMatchToMatch(
      apiMatch({ date: "17/11/2026", kickoff: "21:00" })
    )
    expect(mapped.dateIsReal).toBe(false)
  })

  it("preserva hora e minuto quando o kickoff é inválido", () => {
    const mapped = mapApiMatchToMatch(apiMatch({ date: "2026-11-17", kickoff: "" }))
    // Sem kickoff, cai para 12:00 UTC.
    expect(mapped.date).toBe("2026-11-17T12:00:00.000Z")
    expect(mapped.dateIsReal).toBe(true)
  })
})

describe("mapApiMatchToMatchAsync", () => {
  it("sem DATE_ENRICHMENT_URL e sem data na API, segue marcando não real", async () => {
    const originalFetch = global.fetch
    delete process.env.DATE_ENRICHMENT_URL
    global.fetch = vi.fn() as unknown as typeof fetch

    try {
      const mapped = await mapApiMatchToMatchAsync(apiMatch())
      expect(mapped.dateIsReal).toBe(false)
      expect(calendarDateOfIso(mapped.date)).toBe(todayInTimeZone())
    } finally {
      global.fetch = originalFetch
    }
  })
})