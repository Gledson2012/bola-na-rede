import { describe, expect, it, vi } from "vitest"
import { QueryClient } from "@tanstack/react-query"

const apiMock = vi.hoisted(() => ({
  matchById: vi.fn(),
  teamDetails: vi.fn(),
  teamForm: vi.fn(),
  competitionTable: vi.fn(),
}))

vi.mock("@/lib/api", () => ({
  api: apiMock,
  mapApiMatchToMatch: (m: object) => ({ mapped: "match", ...m }),
  mapApiMatchToMatchDetail: (m: object) => ({ mapped: "detail", ...m }),
  mapApiStandingToStanding: (s: object) => ({ mapped: "standing", ...s }),
  mapApiTeamToTeam: (t: object) => ({ mapped: "team", ...t }),
}))

import {
  prefetchCompetitionTable,
  prefetchMatchDetails,
  prefetchTeamDetails,
} from "@/lib/prefetch"

function client() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

describe("prefetch", () => {
  it("guarda o detalhe da partida já mapeado, igual ao useMatch", async () => {
    apiMock.matchById.mockResolvedValue({ id: "m1" })
    const queryClient = client()

    await prefetchMatchDetails(queryClient, "m1")

    expect(queryClient.getQueryData(["matches", "detail", "m1"])).toEqual({
      mapped: "detail",
      id: "m1",
    })
  })

  it("guarda time e forma já mapeados, igual aos hooks", async () => {
    apiMock.teamDetails.mockResolvedValue({ id: "t1" })
    apiMock.teamForm.mockResolvedValue([{ id: "m1" }])
    const queryClient = client()

    await prefetchTeamDetails(queryClient, "t1")

    expect(queryClient.getQueryData(["teams", "detail", "t1"])).toEqual({
      mapped: "team",
      id: "t1",
    })
    expect(queryClient.getQueryData(["teams", "form", "t1", 5])).toEqual([
      { mapped: "match", id: "m1" },
    ])
  })

  it("guarda a tabela já mapeada, igual ao useCompetitionTable", async () => {
    apiMock.competitionTable.mockResolvedValue([{ position: 1 }])
    const queryClient = client()

    await prefetchCompetitionTable(queryClient, "bra.1")

    expect(
      queryClient.getQueryData(["competitions", "table", "bra.1"])
    ).toEqual([{ mapped: "standing", position: 1 }])
  })
})
