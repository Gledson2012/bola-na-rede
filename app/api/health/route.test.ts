import { afterEach, describe, expect, it, vi } from "vitest"
import { GET } from "./route"

vi.mock("@/lib/upstream", () => ({
  UPSTREAM_BASE: "https://upstream.test",
  getUpstreamSourcesStatus: vi.fn(() => [
    {
      baseUrl: "https://upstream.test",
      available: true,
      consecutiveFailures: 0,
      unavailableUntil: null,
    },
  ]),
}))

const originalFetch = global.fetch

afterEach(() => {
  global.fetch = originalFetch
  vi.restoreAllMocks()
})

describe("GET /api/health", () => {
  it("responde ok quando a API externa responde", async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValue({ ok: true, status: 200 } as Response) as unknown as typeof fetch

    const res = await GET()
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.status).toBe("ok")
    expect(body.upstream).toEqual({ reachable: true, status: 200 })
  })

  it("responde degraded quando a API externa está fora", async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValue({ ok: false, status: 404 } as Response) as unknown as typeof fetch

    const res = await GET()
    const body = await res.json()

    expect(res.status).toBe(503)
    expect(body.status).toBe("degraded")
    expect(body.upstream).toEqual({ reachable: false, status: 404 })
  })

  it("responde degraded quando a sondagem falha na rede", async () => {
    global.fetch = vi
      .fn()
      .mockRejectedValue(new TypeError("Failed to fetch")) as unknown as typeof fetch

    const res = await GET()
    const body = await res.json()

    expect(res.status).toBe(503)
    expect(body.status).toBe("degraded")
    expect(body.upstream).toEqual({ reachable: false, status: null })
  })
})
