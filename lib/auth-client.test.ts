import { describe, expect, it } from "vitest"
import { decodeTokenPayload, isTokenExpired } from "@/lib/auth-client"

function makeToken(payload: unknown): string {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" })
  ).toString("base64url")
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url")
  return `${header}.${body}.assinatura`
}

describe("decodeTokenPayload", () => {
  it("decodifica o payload sem validar a assinatura", () => {
    const token = makeToken({ userId: "u1", email: "a@b.c", exp: 123 })
    expect(decodeTokenPayload(token)).toEqual({
      userId: "u1",
      email: "a@b.c",
      exp: 123,
    })
  })

  it("devolve null para token malformado", () => {
    expect(decodeTokenPayload("sem-partes")).toBeNull()
    expect(decodeTokenPayload("a.b")).toBeNull()
    expect(decodeTokenPayload("a.@@@.c")).toBeNull()
  })

  it("devolve null quando o payload não é um objeto", () => {
    expect(decodeTokenPayload(makeToken([1, 2, 3]))).toBeNull()
    expect(decodeTokenPayload(makeToken("texto"))).toBeNull()
    expect(decodeTokenPayload(makeToken(null))).toBeNull()
  })
})

describe("isTokenExpired", () => {
  const now = Date.UTC(2026, 0, 1, 12, 0, 0)

  it("aceita token com expiração no futuro", () => {
    expect(isTokenExpired({ exp: now / 1000 + 60 }, now)).toBe(false)
  })

  it("recusa token expirado", () => {
    expect(isTokenExpired({ exp: now / 1000 - 1 }, now)).toBe(true)
    expect(isTokenExpired({ exp: now / 1000 }, now)).toBe(true)
  })

  it("recusa payload ausente ou sem expiração numérica", () => {
    expect(isTokenExpired(null, now)).toBe(true)
    expect(isTokenExpired({}, now)).toBe(true)
    expect(isTokenExpired({ exp: Number.NaN }, now)).toBe(true)
  })
})
