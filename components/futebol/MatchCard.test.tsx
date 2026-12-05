// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import { MatchCard } from "./MatchCard"
import type { Match, Team } from "@/types"

function team(id: string, name: string): Team {
  return {
    id,
    name,
    shortName: name.slice(0, 3).toUpperCase(),
    logo: "",
    primaryColor: "#000",
    secondaryColor: "#fff",
  }
}

afterEach(cleanup)

function match(overrides: Partial<Match> & { id: string }): Match {
  return {
    homeTeam: team("h", "Casa"),
    awayTeam: team("a", "Fora"),
    homeScore: null,
    awayScore: null,
    status: "upcoming",
    minute: null,
    date: "2026-11-17T21:00:00.000Z",
    dateIsReal: true,
    competition: "Brasileirão",
    kickoff: "21:00",
    ...overrides,
  }
}

describe("MatchCard — dia da partida", () => {
  it("rotula Hoje quando a data é real e é o dia corrente", () => {
    // Não fixa "agora": compara com o dia real do sistema.
    const today = new Date()
    const iso = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
      21,
      0
    ).toISOString()

    render(<MatchCard match={match({ id: "m1", date: iso, dateIsReal: true })} />)
    expect(screen.getByText("Hoje")).toBeInTheDocument()
  })

  it("não afirma Hoje quando a data foi fabricada", () => {
    const today = new Date()
    const iso = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
      21,
      0
    ).toISOString()

    render(<MatchCard match={match({ id: "m2", date: iso, dateIsReal: false })} />)
    expect(screen.queryByText("Hoje")).not.toBeInTheDocument()
    expect(screen.getByText("Data N/D")).toBeInTheDocument()
  })
})
