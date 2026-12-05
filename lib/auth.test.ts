import { afterEach, describe, expect, it, vi } from "vitest"
import { sign } from "jsonwebtoken"
import {
  comparePassword,
  extractToken,
  getJwtSecret,
  hashPassword,
  isSessionActive,
  sessionKey,
  signToken,
  verifyToken,
} from "@/lib/auth"

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("getJwtSecret", () => {
  it("usa o segredo configurado no ambiente", () => {
    vi.stubEnv("JWT_SECRET", "segredo-de-teste")
    expect(getJwtSecret()).toBe("segredo-de-teste")
  })

  it("não cai no segredo de desenvolvimento em produção", () => {
    vi.stubEnv("JWT_SECRET", "")
    vi.stubEnv("NODE_ENV", "production")
    expect(() => getJwtSecret()).toThrow(/JWT_SECRET/)
  })

  it("mantém o segredo de desenvolvimento fora de produção", () => {
    vi.stubEnv("JWT_SECRET", "")
    vi.stubEnv("NODE_ENV", "test")
    expect(getJwtSecret().length).toBeGreaterThan(0)
  })
})

describe("verifyToken", () => {
  it("valida um token gerado pelo próprio app", () => {
    vi.stubEnv("JWT_SECRET", "segredo-de-teste")
    const token = signToken({ userId: "u1", email: "a@b.c" })
    expect(verifyToken(token)).toEqual({ userId: "u1", email: "a@b.c" })
  })

  it("recusa token assinado com outro segredo", () => {
    vi.stubEnv("JWT_SECRET", "segredo-de-teste")
    const forged = sign({ userId: "u1", email: "a@b.c" }, "outro-segredo")
    expect(verifyToken(forged)).toBeNull()
  })

  it("recusa token sem os claims de usuário", () => {
    vi.stubEnv("JWT_SECRET", "segredo-de-teste")
    const token = sign({ foo: "bar" }, "segredo-de-teste")
    expect(verifyToken(token)).toBeNull()
  })

  it("recusa token expirado", () => {
    vi.stubEnv("JWT_SECRET", "segredo-de-teste")
    const token = sign({ userId: "u1", email: "a@b.c" }, "segredo-de-teste", {
      expiresIn: -10,
    })
    expect(verifyToken(token)).toBeNull()
  })
})

describe("hashPassword/comparePassword", () => {
  it("aceita a senha correta e recusa a errada", () => {
    const stored = hashPassword("senha-forte")
    expect(stored).toMatch(/^[0-9a-f]+:[0-9a-f]+$/)
    expect(comparePassword("senha-forte", stored)).toBe(true)
    expect(comparePassword("senha-errada", stored)).toBe(false)
  })

  it("não lança com hash corrompido (timingSafeEqual exige mesmo tamanho)", () => {
    expect(comparePassword("x", "salt:zz")).toBe(false)
    expect(comparePassword("x", "sem-separador")).toBe(false)
    expect(comparePassword("x", "")).toBe(false)
    expect(comparePassword("x", "salt:nao-hex")).toBe(false)
  })
})

describe("sessionKey", () => {
  it("não expõe o token cru na chave do Redis", () => {
    const token = "cabecalho.payload.assinatura"
    const key = sessionKey(token)
    expect(key).not.toContain(token)
    expect(key).toBe(sessionKey(token))
    expect(sessionKey("outro-token")).not.toBe(key)
  })
})

describe("isSessionActive", () => {
  it("sem Redis não há revogação: a sessão vale pela assinatura", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "")
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "")
    await expect(isSessionActive("token")).resolves.toBe(true)
  })
})

describe("extractToken", () => {
  it("lê o esquema Bearer sem diferenciar maiúsculas", () => {
    expect(extractToken("Bearer abc.def.ghi")).toBe("abc.def.ghi")
    expect(extractToken("bearer abc")).toBe("abc")
  })

  it("devolve null sem header válido", () => {
    expect(extractToken(undefined)).toBeNull()
    expect(extractToken("Basic abc")).toBeNull()
    expect(extractToken("Bearer")).toBeNull()
  })
})
