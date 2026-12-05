"use client"

import { Target } from "lucide-react"
import type { WinProbability } from "@/types"

interface WinProbabilityPanelProps {
  probability: WinProbability
  homeShort: string
  awayShort: string
}

interface Segment {
  key: "home" | "draw" | "away"
  label: string
  value: number
}

/**
 * Probabilidade 1X2 da partida.
 *
 * Os três valores vêm em percentual da fonte; quando somam mais ou menos
 * que 100 (arredondamento do provedor) a barra usa a soma real como
 * denominador, para a proporção continuar visivelmente correta.
 */
export function WinProbabilityPanel({
  probability,
  homeShort,
  awayShort,
}: WinProbabilityPanelProps) {
  const { homeWin, draw, awayWin } = probability.probabilities

  const segments: Segment[] = [
    { key: "home", label: homeShort, value: homeWin },
    { key: "draw", label: "Empate", value: draw },
    { key: "away", label: awayShort, value: awayWin },
  ]

  const total = segments.reduce((sum, segment) => sum + segment.value, 0)
  const best = segments.reduce((top, segment) =>
    segment.value > top.value ? segment : top
  )

  return (
    <div className="surface overflow-hidden p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">
          <Target className="h-3.5 w-3.5 text-primary" />
          <span>Probabilidade de resultado</span>
        </h3>
      </div>

      <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-muted">
        {segments.map((segment) => (
          <span
            key={segment.key}
            className="h-full transition-all duration-500"
            style={{
              width: `${total > 0 ? (segment.value / total) * 100 : 0}%`,
              backgroundColor:
                segment.key === "home"
                  ? "hsl(var(--primary))"
                  : segment.key === "draw"
                    ? "hsl(var(--warning) / 0.85)"
                    : "hsl(var(--muted-foreground) / 0.5)",
            }}
          />
        ))}
      </div>

      <ul className="mt-3 space-y-2">
        {segments.map((segment) => (
          <li key={segment.key} className="flex items-center gap-2 text-xs">
            <span
              aria-hidden="true"
              className="h-2 w-2 flex-shrink-0 rounded-full"
              style={{
                backgroundColor:
                  segment.key === "home"
                    ? "hsl(var(--primary))"
                    : segment.key === "draw"
                      ? "hsl(var(--warning) / 0.85)"
                      : "hsl(var(--muted-foreground) / 0.5)",
              }}
            />
            <span
              className={
                segment.key === best.key
                  ? "min-w-0 flex-1 truncate font-black text-foreground"
                  : "min-w-0 flex-1 truncate font-semibold text-muted-foreground"
              }
            >
              {segment.label}
              {segment.key === best.key && (
                <span className="ml-1.5 text-[9px] font-black uppercase tracking-wider text-primary">
                  favorito
                </span>
              )}
            </span>
            <span
              className={
                segment.key === best.key
                  ? "tabular font-black text-foreground"
                  : "tabular font-semibold text-muted-foreground"
              }
            >
              {segment.value.toFixed(0)}%
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-3 border-t border-border/60 pt-2 text-[9.5px] leading-relaxed text-muted-foreground">
        Estimativa da fonte com base em forma recente e histórico de
        confrontos. Não é recomendação de aposta.
      </p>
    </div>
  )
}
