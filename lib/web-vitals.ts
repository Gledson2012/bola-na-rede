/**
 * Medição de Web Vitals em produção.
 *
 * Usa a API web-vitals nativa do navegador (PerformanceObserver) para
 * capturar LCP, CLS, FID/INP e TTFB. Os valores são enviados para o
 * analytics apenas em produção, para não poluir o ambiente de dev.
 *
 * Referência: https://web.dev/vitals/
 */

import { trackEvent, trackTiming } from "@/lib/analytics"

/** Limiares considerados "bons" segundo as recomendações do Web Vitals. */
const THRESHOLDS = {
  LCP: 2500, // ms
  CLS: 0.1,
  INP: 200, // ms (sucessor do FID)
  TTFB: 800, // ms
} as const

type VitalName = "LCP" | "CLS" | "INP" | "TTFB"

/** Classifica o valor da métrica como "good", "ni" (precisa melhorar) ou "poor". */
function classify(name: VitalName, value: number): "good" | "ni" | "poor" {
  const threshold = THRESHOLDS[name]
  if (value <= threshold) return "good"
  if (value <= threshold * 2) return "ni"
  return "poor"
}

/**
 * Inicia a coleta de Web Vitals.
 *
 * Deve ser chamado uma vez no layout raiz (client component).
 * Só envia dados em produção (process.env.NODE_ENV === "production").
 */
export function initWebVitals(): void {
  if (typeof window === "undefined") return
  if (process.env.NODE_ENV === "production") {
    // Em produção, observa silenciosamente e envia via analytics
    observeVitals((entry) => {
      const category = classify(entry.name, entry.value)
      trackEvent({
        name: "web_vital",
        params: {
          vital: entry.name,
          value: Math.round(entry.value),
          rating: category,
          event_category: "Web Vitals",
        },
      })
    })
  } else {
    // Em desenvolvimento, apenas loga
    observeVitals((entry) => {
      console.log(`[Web Vitals] ${entry.name}: ${Math.round(entry.value)}`)
    })
  }
}

/**
 * Observa métricas de performance usando PerformanceObserver.
 *
 * Os valores são acumulados e enviados uma única vez (ao esconder/sair da
 * página): antes, cada entrada do observer disparava um evento novo — dezenas
 * de eventos de LCP por página, sempre com o mesmo nome.
 */
function observeVitals(callback: (entry: { name: VitalName; value: number }) => void): void {
  if (!("PerformanceObserver" in window) || typeof document === "undefined") return

  const values: Partial<Record<VitalName, number>> = {}
  const observers: PerformanceObserver[] = []

  const observe = (
    entryTypes: string[],
    onEntries: (entries: PerformanceEntryList) => void
  ) => {
    try {
      const observer = new PerformanceObserver((list) => onEntries(list.getEntries()))
      observer.observe({ entryTypes })
      observers.push(observer)
    } catch {
      // Tipo de entrada não suportado neste navegador.
    }
  }

  // Largest Contentful Paint: interessa o maior (último) candidato.
  observe(["largest-contentful-paint"], (entries) => {
    const last = entries[entries.length - 1]
    if (last) values.LCP = last.startTime
  })

  // Cumulative Layout Shift: soma dos deslocamentos sem entrada do usuário.
  observe(["layout-shift"], (entries) => {
    for (const entry of entries) {
      const shift = entry as PerformanceEntry & {
        hadRecentInput?: boolean
        value?: number
      }
      if (!shift.hadRecentInput) {
        values.CLS = (values.CLS ?? 0) + (shift.value ?? 0)
      }
    }
  })

  // Interaction to Next Paint (sucessor do FID): pior interação observada.
  observe(["event"], (entries) => {
    const last = entries[entries.length - 1] as
      | (PerformanceEntry & { processingStart?: number; duration?: number })
      | undefined
    if (!last) return
    const duration = last.processingStart
      ? last.processingStart - last.startTime
      : (last.duration ?? 0)
    values.INP = Math.max(values.INP ?? 0, duration)
  })

  // Time to First Byte (via navigation timing).
  const nav = performance.getEntriesByType("navigation")[0] as
    | PerformanceNavigationTiming
    | undefined
  if (nav) values.TTFB = nav.responseStart - nav.requestStart

  let flushed = false
  const flush = () => {
    if (flushed) return
    flushed = true

    for (const name of ["LCP", "CLS", "INP", "TTFB"] as VitalName[]) {
      const value = values[name]
      if (value !== undefined) callback({ name, value })
    }

    observers.forEach((observer) => observer.disconnect())
    document.removeEventListener("visibilitychange", onVisibilityChange)
    window.removeEventListener("pagehide", flush)
  }

  const onVisibilityChange = () => {
    if (document.visibilityState === "hidden") flush()
  }

  document.addEventListener("visibilitychange", onVisibilityChange)
  window.addEventListener("pagehide", flush)
}