"use client"

import { useEffect, useState } from "react"
import { useFavoritesStore } from "@/lib/store"
import { decodeTokenPayload, isTokenExpired } from "@/lib/auth-client"

interface StoredUser {
  id: string
  email: string
  name: string
}

function clearStoredSession(): void {
  try {
    localStorage.removeItem("auth_token")
    localStorage.removeItem("auth_user")
  } catch {
    // localStorage bloqueado: nada a limpar.
  }
}

function loadStoredUser(): {
  user: StoredUser | null
  token: string | null
} {
  if (typeof window === "undefined") return { user: null, token: null }

  let token: string | null = null
  let userJson: string | null = null
  try {
    token = localStorage.getItem("auth_token")
    userJson = localStorage.getItem("auth_user")
  } catch {
    return { user: null, token: null }
  }
  if (!token || !userJson) return { user: null, token: null }

  const payload = decodeTokenPayload(token)
  if (isTokenExpired(payload)) {
    clearStoredSession()
    return { user: null, token: null }
  }

  try {
    const parsed = JSON.parse(userJson) as Partial<StoredUser>
    if (
      typeof parsed.id !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.name !== "string" ||
      // O usuário salvo precisa ser o dono do token.
      (payload?.userId && parsed.id !== payload.userId)
    ) {
      clearStoredSession()
      return { user: null, token: null }
    }
    return { user: parsed as StoredUser, token }
  } catch {
    clearStoredSession()
    return { user: null, token: null }
  }
}

/**
 * Restaura a sessão de autenticação do localStorage ao montar o app.
 *
 * Se houver um token não expirado, carrega o usuário e dispara a sincronização
 * de favoritos com o servidor. Se o token estiver expirado ou corrompido,
 * limpa o localStorage.
 */
export function AuthInitializer() {
  const { setUser } = useFavoritesStore()
  const [initialized, setInitialized] = useState(false)
  const [restored, setRestored] = useState(false)

  // Restaura a sessão uma vez no mount (setState via setTimeout para evitar
  // cascading renders detectados pelo ESLint react-hooks/set-state-in-effect)
  useEffect(() => {
    if (restored) return
    const timer = setTimeout(() => {
      const { user, token } = loadStoredUser()
      if (user && token) {
        setUser(user, token)
      }
      setRestored(true)
      setInitialized(true)
    }, 0)
    return () => clearTimeout(timer)
  }, [restored, setUser])

  if (!initialized) return null
  return null
}
