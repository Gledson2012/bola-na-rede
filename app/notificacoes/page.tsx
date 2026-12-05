"use client"

import { useEffect, useState } from "react"
import { Bell, BellOff, Check, Loader2 } from "lucide-react"
import { PageHeader } from "@/components/ui/page-header"
import { fetchWithTimeout } from "@/lib/api"

interface PushConfig {
  pushConfigured: boolean
  redisConfigured: boolean
  aiConfigured: boolean
  vapidPublicKey: string | null
}

export default function NotificacoesPage() {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    typeof Notification === "undefined" ? "unsupported" : Notification.permission
  )
  const [config, setConfig] = useState<PushConfig | null>(null)
  const [subscribed, setSubscribed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        const res = await fetchWithTimeout("/api/push/config", { cache: "no-store" })
        if (res.ok) {
          const data = (await res.json()) as PushConfig
          if (!cancelled) setConfig(data)
        }
      } catch {
        // A configuração será verificada de novo ao tentar ativar.
      }

      // O estado real é a inscrição do navegador, não a permissão: depois de
      // cancelar, a permissão continua "granted".
      try {
        if ("serviceWorker" in navigator && "PushManager" in window) {
          const registration = await navigator.serviceWorker.getRegistration("/")
          const subscription = await registration?.pushManager.getSubscription()
          if (!cancelled) setSubscribed(Boolean(subscription))
        }
      } catch {
        // Sem service worker: segue como não inscrito.
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const enableNotifications = async () => {
    setError(null)
    setMessage(null)

    if (typeof Notification === "undefined") {
      setError("Este navegador não suporta notificações.")
      return
    }
    if (!config?.pushConfigured || !config.vapidPublicKey) {
      setError("O serviço de notificações ainda não foi configurado pelo servidor.")
      return
    }
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setError("Este navegador não oferece notificações push.")
      return
    }

    setLoading(true)
    try {
      const result = await Notification.requestPermission()
      setPermission(result)
      if (result !== "granted") {
        throw new Error("Permissão de notificação não concedida.")
      }

      const registration =
        (await navigator.serviceWorker.getRegistration("/")) ??
        (await navigator.serviceWorker.register("/push-service-worker.js", {
          scope: "/",
        }))

      // Reaproveita a inscrição existente: criar outra quando já existe
      // falhava com "already subscribed".
      const existing = await registration.pushManager.getSubscription()
      const subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(
            config.vapidPublicKey
          ) as unknown as BufferSource,
        }))

      const response = await fetchWithTimeout("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      })

      if (!response.ok) {
        if (!existing) await subscription.unsubscribe()
        const body = await response.json().catch(() => null)
        throw new Error(
          typeof body?.error === "string"
            ? body.error
            : `Não foi possível registrar a inscrição (${response.status}).`
        )
      }

      setSubscribed(true)
      setMessage("Notificações ativadas neste dispositivo.")
    } catch (enableError) {
      setError(
        enableError instanceof Error
          ? enableError.message
          : "Não foi possível ativar as notificações."
      )
    } finally {
      setLoading(false)
    }
  }

  const disableNotifications = async () => {
    setError(null)
    setMessage(null)
    setLoading(true)

    try {
      if ("serviceWorker" in navigator && "PushManager" in window) {
        const registration = await navigator.serviceWorker.getRegistration("/")
        const subscription = await registration?.pushManager.getSubscription()

        if (subscription) {
          // Remove no servidor antes: o endpoint some quando a inscrição é
          // cancelada no navegador.
          await fetchWithTimeout("/api/push/subscribe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: subscription.endpoint }),
          }).catch(() => undefined)
          await subscription.unsubscribe()
        }
      }

      setSubscribed(false)
      setMessage("Notificações desativadas neste dispositivo.")
    } catch (disableError) {
      setError(
        disableError instanceof Error
          ? disableError.message
          : "Não foi possível desativar as notificações."
      )
    } finally {
      setLoading(false)
    }
  }

  const permissionText =
    permission === "unsupported"
      ? "Seu navegador não suporta notificações."
      : permission === "denied"
        ? "Bloqueadas — altere nas configurações do navegador."
        : subscribed
          ? "Ativadas neste dispositivo."
          : permission === "granted"
            ? "Permissão concedida, mas sem inscrição ativa."
            : "Desativadas — clique para ativar."

  return (
    <div className="space-y-6 pb-24">
      <PageHeader
        title="Notificações"
        subtitle="Gerencie alertas de partidas e gols"
        eyebrow="Push"
      />

      {!config && (
        <div className="rounded-2xl border border-border bg-card p-4 text-center">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
          <p className="text-xs text-muted-foreground">Verificando configuração…</p>
        </div>
      )}

      {config && !config.pushConfigured && (
        <section className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
          <div className="flex items-center gap-3">
            <BellOff className="h-5 w-5 text-destructive" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-destructive">Notificações não configuradas</p>
              <p className="text-xs text-muted-foreground">
                O servidor ainda não configurou o serviço de push (Redis + VAPID).
                Ative as variáveis de ambiente e faça o deploy novamente.
              </p>
            </div>
          </div>
        </section>
      )}

      {config && config.pushConfigured && (
        <>
          <section className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                {subscribed ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-foreground">Notificações push</p>
                <p className="text-xs text-muted-foreground">{permissionText}</p>
              </div>

              {subscribed ? (
                <button
                  onClick={disableNotifications}
                  disabled={loading}
                  className="press flex items-center gap-1 rounded-lg bg-destructive/10 px-3 py-2 text-xs font-bold text-destructive hover:bg-destructive/20 disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <BellOff className="h-3.5 w-3.5" />
                  )}
                  Desativar
                </button>
              ) : (
                <button
                  onClick={enableNotifications}
                  disabled={loading || permission === "denied" || permission === "unsupported"}
                  className="press rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                  {loading ? "Ativando…" : "Ativar"}
                </button>
              )}

              {subscribed && !loading && (
                <span className="flex items-center gap-1 text-xs font-bold text-emerald-500">
                  <Check className="h-3.5 w-3.5" /> Ativo
                </span>
              )}
            </div>

            {message && (
              <p className="mt-3 text-[11px] text-primary" role="status">
                {message}
              </p>
            )}
            {error && (
              <p className="mt-3 text-[11px] text-destructive" role="alert">
                {error}
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-2 text-sm font-black uppercase tracking-wide text-muted-foreground">
              Como funciona
            </h2>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li>• Você recebe alertas de gols, pênaltis e expulsões das partidas ao vivo.</li>
              <li>• O envio é feito pelo servidor via Web Push, mesmo com o app fechado.</li>
              <li>• Você pode desativar a qualquer momento nesta tela ou no navegador.</li>
              <li>• As notificações exigem Service Worker e permissão do usuário.</li>
            </ul>
          </section>
        </>
      )}
    </div>
  )
}

/**
 * Converte uma chave VAPID base64url para Uint8Array.
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}
