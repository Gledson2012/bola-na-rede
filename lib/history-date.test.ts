import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { clearUpstreamCache } from "@/lib/upstream"
import type { ApiMatch } from "@/types"
import {
  fetchHistory,
  historyDateRange,
  recentFormForTeam,
  type DatedMatch,
} from "@/lib/history"

const originalFetch = global.fetch
const originalRevalidate = process.env.DATE_ENRICHMENT_URL

interface UpstreamCall {
  date?: string
  path: string
}

const calls: UpstreamCall[] = []

function responseWith(body: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ code: 200, data: body }),
  } as unknown as Response
}

/** Partida encerrada de 2x0 que a API reporta com data real no campo `date`. */
function apiMatch(id: string, date: string): ApiMatch {
  return {
    id,
    competition: "brasileirao",
    competitionCountry: "brazil",
    competitionId: "bra",
    kickoff: "21:00",
    status: "finished",
    minute: 0,
    home: { id: "h", name: "Casa", shortName: "CAS", color: "#000", logo: "" },
    away: { id: "a", name: "Fora", shortName: "FOR", color: "#fff", logo: "" },
    homeScore: 2,
    awayScore: 0,
    venue: null,
    weather: null,
    date,
  }
}

beforeEach(() => {
  calls.length = 0
  clearUpstreamCache()
  delete process.env.DATE_ENRICHMENT_URL
  global.fetch = vi.fn(async (input: string | URL) => {
    const url = String(input)
    const match = url.match(/matches\?date=(\d{4}-\d{2}-\d{2})/)
    if (match) {
      calls.push({ path: "/matches", date: match[1] })
      const date = match[1]
      const body = apiMatch(`m-${date}`, date)
      return responseWith([body])
    }
    calls.push({ path: url })
    return responseWith([])
  }) as unknown as typeof fetch
})

afterEach(() => {
  global.fetch = originalFetch
  if (originalRevalidate === undefined) delete process.env.DATE_ENRICHMENT_URL
  else process.env.DATE_ENRICHMENT_URL = originalRevalidate
  vi.restoreAllMocks()
})

describe("fetchHistory e a data real da partida", () => {
  it("usa o date da partida como playedOn quando a API fornece", async () => {
    const dates = historyDateRange(new Date("2026-11-18T12:00:00.000Z"), 3)
    // A API responde cada dia com a própria data (comportamento real).
    const history = await fetchHistory(dates)

    const [first] = history.matches
    expect(first.playedOn).toBe(first.match.date.slice(0, 10))
    expect(history.matches).toHaveLength(dates.length)
    expect(calls.map((c) => c.date)).toEqual(dates)
  })

  it("não usa a data fabricada com hoje quando a API não informa date", async () => {
    const dates = historyDateRange(new Date("2026-11-18T12:00:00.000Z"), 3)

    global.fetch = vi.fn(async (input: string | URL) => {
      const url = String(input)
      const match = url.match(/matches\?date=(\d{4}-\d{2}-\d{2})/)
      if (match) {
        calls.push({ path: "/matches", date: match[1] })
        // Mesmo time em 3 dias diferentes: ids distintos, data NAO vinda da API.
        return responseWith([
          apiMatch(`m-${match[1]}`, undefined as unknown as string),
        ])
      }
      return responseWith([])
    }) as unknown as typeof fetch

    const history = await fetchHistory(dates)

    // playedOn tem de ser o dia da janela, não "hoje" (17/11).
    expect(history.matches.map((m) => m.playedOn).sort()).toEqual(
      [...dates].sort()
    )
    // E nada pode vir de uma data fabricada no futuro.
    expect(history.matches.every((m) => !m.match.dateIsReal)).toBe(true)
  })

  it("a janela do backtest só conta partidas dos dias corretos", async () => {
    const now = new Date("2026-11-18T12:00:00.000Z")
    const dates = historyDateRange(now, 3)
    const history = await fetchHistory(dates)

    const ordered = [...history.matches].sort((a, b) =>
      a.playedOn.localeCompare(b.playedOn)
    )
    const { recentFormForTeam } = await import("@/lib/history")
    const form = recentFormForTeam(
      ordered as DatedMatch[],
      "h",
      10
    )

    expect(form.map((d) => d.playedOn)).toEqual([...dates].reverse())
  })

  it("um dia sem dados na API não vira data de hoje", async () => {
    const dates = historyDateRange(new Date("2026-11-18T12:00:00.000Z"), 3)

    global.fetch = vi.fn(async (input: string | URL) => {
      const url = String(input)
      if (url.includes("date=2026-11-17")) {
        return { ok: false, status: 500, json: async () => ({}) } as unknown as Response
      }
      const match = url.match(/matches\?date=(\d{4}-\d{2}-\d{2})/)
      if (match) return responseWith([apiMatch(`m-${match[1]}`, match[1])])
      return responseWith([])
    }) as unknown as typeof fetch

    const history = await fetchHistory(dates)
    expect(history.unavailableDays).toBe(1)
    expect(history.matches).toHaveLength(2)
    expect(history.matches.map((m) => m.playedOn).sort()).toEqual(
      dates.filter((d) => d !== "2026-11-17").sort()
    )
  })

  it("prefere a ocorrência com data real quando a partida aparece em dois dias", async () => {
    const dates = historyDateRange(new Date("2026-11-18T12:00:00.000Z"), 2)

    global.fetch = vi.fn(async (input: string | URL) => {
      const url = String(input)
      const match = url.match(/matches\?date=(\d{4}-\d{2}-\d{2})/)
      if (!match) return responseWith([])
      const date = match[1]
      // No dia mais antigo a API não informa a data; no mais novo, informa.
      return responseWith([
        date === dates[0]
          ? apiMatch("mesma-partida", undefined as unknown as string)
          : apiMatch("mesma-partida", date),
      ])
    }) as unknown as typeof fetch

    const history = await fetchHistory(dates)
    expect(history.matches).toHaveLength(1)
    expect(history.matches[0].match.dateIsReal).toBe(true)
    expect(history.matches[0].playedOn).toBe(dates[1])
  })
})