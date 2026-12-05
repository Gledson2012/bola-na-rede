/**
 * Utilidades de sessão no navegador.
 *
 * O cliente **nunca** verifica a assinatura do JWT: o segredo vive só no
 * servidor. Aqui apenas decodificamos o payload para checar a expiração e
 * evitar manter no `localStorage` um token obviamente vencido. A validação
 * real acontece em cada chamada à API.
 */

export interface ClientTokenPayload {
  userId?: string
  email?: string
  exp?: number
}

function base64UrlDecode(value: string): string {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/")
  const padded = base64.padEnd(
    base64.length + ((4 - (base64.length % 4)) % 4),
    "="
  )
  return atob(padded)
}

/** Decodifica o payload de um JWT sem validar a assinatura. */
export function decodeTokenPayload(token: string): ClientTokenPayload | null {
  if (typeof atob !== "function") return null

  const parts = token.split(".")
  if (parts.length !== 3 || !parts[1]) return null

  try {
    const parsed = JSON.parse(base64UrlDecode(parts[1])) as unknown
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return null
    }
    return parsed as ClientTokenPayload
  } catch {
    return null
  }
}

/**
 * O token está expirado (ou não tem expiração legível)?
 *
 * Sem `exp` tratamos como expirado: um token sem validade conhecida não deve
 * manter uma sessão restaurada no cliente.
 */
export function isTokenExpired(
  payload: ClientTokenPayload | null,
  now = Date.now()
): boolean {
  if (!payload) return true
  if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) {
    return true
  }
  return payload.exp * 1000 <= now
}
