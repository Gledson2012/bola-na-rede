/**
 * Autenticação baseada em JWT para o Bola na Rede.
 *
 * Gera e valida tokens de acesso usando a biblioteca nativa `jsonwebtoken`
 * (via `node:crypto` para evitar dependência extra). O token contém o id do
 * usuário e expira em 7 dias. As sessões ativas são rastreadas no Redis para
 * permitir revogação (logout) e sincronização de favoritos entre dispositivos.
 *
 * Este módulo é **server-only**: usa `node:crypto` e um segredo que nunca pode
 * chegar ao navegador. O cliente valida a sessão chamando as rotas de API.
 */

import { sign, verify, type JwtPayload } from "jsonwebtoken"
import {
  createHash,
  randomBytes,
  timingSafeEqual,
  pbkdf2Sync,
} from "node:crypto"
import { hasRedisConfiguration, redisCommand } from "@/lib/live-monitor-storage"

export const JWT_EXPIRES_IN = "7d"
export const JWT_ALGORITHM = "HS256"

const DEV_JWT_SECRET = "dev-secret-change-in-production"

/**
 * Segredo de assinatura dos tokens.
 *
 * Fora de produção, cai num valor fixo para o desenvolvimento local funcionar
 * sem configuração. Em produção, a ausência do segredo é um erro fatal: usar o
 * valor de desenvolvimento permitiria forjar tokens (ele está no código).
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET
  if (secret && secret.length > 0) return secret
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "JWT_SECRET não configurado: defina um segredo forte antes de usar autenticação em produção."
    )
  }
  return DEV_JWT_SECRET
}

export interface TokenPayload {
  userId: string
  email: string
}

/** Gera um hash PBKDF2 da senha com salt aleatório. Retorna "salt:hash". */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex")
  const hash = pbkdf2Sync(password, salt, 100_000, 64, "sha256").toString("hex")
  return `${salt}:${hash}`
}

/**
 * Compara uma senha pura com um hash "salt:hash".
 *
 * `timingSafeEqual` lança se os buffers tiverem tamanhos diferentes; um hash
 * corrompido no armazenamento não pode virar erro 500 na rota de login.
 */
export function comparePassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":")
  if (!salt || !hash || hash.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hash)) {
    return false
  }

  const computed = pbkdf2Sync(password, salt, 100_000, 64, "sha256")
  const storedBuffer = Buffer.from(hash, "hex")
  if (computed.length !== storedBuffer.length) return false

  return timingSafeEqual(computed, storedBuffer)
}

/** Dados do usuário salvos no Redis (inclui senha hasheada). */
export interface StoredUser {
  email: string
  name: string
  passwordHash: string
}

/** E-mail já cadastrado (inclusive na corrida entre dois cadastros). */
export class EmailTakenError extends Error {
  constructor() {
    super("E-mail já cadastrado.")
    this.name = "EmailTakenError"
  }
}

/** Gera um JWT assinado para o usuário. */
export function signToken(payload: TokenPayload): string {
  return sign(payload, getJwtSecret(), {
    algorithm: JWT_ALGORITHM,
    expiresIn: JWT_EXPIRES_IN,
  })
}

/**
 * Valida um JWT e devolve o payload, ou null se inválido/expirado.
 *
 * O algoritmo é fixado em HS256 e o formato do payload é conferido: sem isso,
 * um token válido para outra finalidade (ou com claims faltando) passaria como
 * sessão de usuário.
 */
export function verifyToken(token: string): TokenPayload | null {
  try {
    const decoded = verify(token, getJwtSecret(), {
      algorithms: [JWT_ALGORITHM],
    }) as JwtPayload & Partial<TokenPayload>

    if (typeof decoded.userId !== "string" || decoded.userId.length === 0) {
      return null
    }
    if (typeof decoded.email !== "string" || decoded.email.length === 0) {
      return null
    }

    return { userId: decoded.userId, email: decoded.email }
  } catch {
    return null
  }
}

/** Chave Redis para os dados do usuário. */
export function userKey(userId: string): string {
  return `auth:user:${userId}`
}

/** Chave Redis para o índice de e-mail -> userId. */
export function emailKey(email: string): string {
  return `auth:email:${email.toLowerCase()}`
}

/**
 * Chave Redis para o token de sessão ativo.
 *
 * Guarda o hash do token, não o token: um dump do Redis não entrega JWTs
 * utilizáveis. O Redis só precisa comparar a presença da chave.
 */
export function sessionKey(token: string): string {
  const fingerprint = createHash("sha256").update(token).digest("hex")
  return `auth:session:${fingerprint}`
}

/** Formato antigo (token cru como chave), mantido para não derrubar sessões existentes. */
function legacySessionKey(token: string): string {
  return `auth:session:${token}`
}

/**
 * Cria os dados do usuário no Redis.
 *
 * A conta não expira: o que expira é a sessão (7 dias). Antes, usuário e
 * índice de e-mail tinham o mesmo TTL da sessão e uma conta sumia em silêncio
 * após uma semana sem login. O índice de e-mail é reservado com SET NX para
 * que dois cadastros simultâneos com o mesmo e-mail não criem contas duplicadas.
 */
export async function saveUser(userId: string, data: StoredUser): Promise<void> {
  if (!hasRedisConfiguration()) {
    throw new Error("Redis não configurado para persistir usuários.")
  }

  await redisCommand(["SET", userKey(userId), JSON.stringify(data)])
  const reserved = await redisCommand<string | null>([
    "SET",
    emailKey(data.email),
    userId,
    "NX",
  ])
  if (reserved !== "OK") {
    await redisCommand(["DEL", userKey(userId)])
    throw new EmailTakenError()
  }
}

/** Renova os registros de um usuário que já existe (ex.: no login). */
export async function touchUser(userId: string, data: StoredUser): Promise<void> {
  if (!hasRedisConfiguration()) return
  await redisCommand(["SET", userKey(userId), JSON.stringify(data)])
  await redisCommand(["SET", emailKey(data.email), userId])
}

/** Busca os dados do usuário pelo ID no Redis. */
export async function getUser(userId: string): Promise<StoredUser | null> {
  if (!hasRedisConfiguration()) return null
  const raw = await redisCommand<string | null>(["GET", userKey(userId)])
  if (!raw) return null
  try {
    return JSON.parse(raw) as StoredUser
  } catch {
    return null
  }
}

/** Busca o userId pelo e-mail. */
export async function getUserIdByEmail(email: string): Promise<string | null> {
  if (!hasRedisConfiguration()) return null
  return redisCommand<string | null>(["GET", emailKey(email)])
}

/** Registra uma sessão ativa no Redis (para logout e detecção de dispositivo). */
export async function registerSession(token: string, userId: string): Promise<void> {
  if (!hasRedisConfiguration()) return
  await redisCommand(["SET", sessionKey(token), userId, "EX", 7 * 24 * 60 * 60])
}

/**
 * Uma sessão ainda está ativa?
 *
 * Sem Redis não há onde guardar revogações: o token (já validado pela
 * assinatura) vale até expirar. Uma falha do Redis também não pode derrubar a
 * rota autenticada inteira; nesse caso segue-se com a validação da assinatura.
 */
export async function isSessionActive(token: string): Promise<boolean> {
  if (!hasRedisConfiguration()) return true

  try {
    const active = await redisCommand<string | null>(["GET", sessionKey(token)])
    if (active) return true
    // Sessões gravadas antes da migração para chave com hash.
    const legacy = await redisCommand<string | null>(["GET", legacySessionKey(token)])
    return Boolean(legacy)
  } catch (error) {
    console.warn("[auth] falha ao consultar a sessão no Redis:", error)
    return true
  }
}

/** Remove uma sessão ativa (logout). */
export async function removeSession(token: string): Promise<void> {
  if (!hasRedisConfiguration()) return
  await redisCommand(["DEL", sessionKey(token), legacySessionKey(token)])
}

/** Extrai o token do header Authorization: Bearer <token>. */
export function extractToken(authorization?: string | null): string | null {
  if (!authorization) return null
  const match = authorization.match(/^Bearer\s+(.+)$/i)
  return match ? match[1] : null
}
