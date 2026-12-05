"use client"

import { Activity } from "lucide-react"
import type { MatchStat } from "@/types"

/** Métricas que já chegam em percentual e somam ~100. */
const PERCENT_STAT = /posse/i

interface MatchStatsPanelProps {
  stats: MatchStat[]
  homeName: string
  awayName: string
}

interface ParsedStat {
  name: string
  homeLabel: string
  awayLabel: string
  /** Fração de 0 a 1 do lado da casa no barra dividida. */
  homeShare: number
  homeLeads: boolean
  awayLeads: boolean
}

/**
 * Converte o valor cru da API em número.
 *
 * Os campos chegam como string ("4", "43.3") e podem vir com unidade ou
 * separador de milhar dependendo do provedor da partida. Falhou a leitura,
 * ficamos com `null` e a UI mostra os rótulos sem barra proporcional.
 */
function toNumber(value: string): number | null {
  const normalized = value.replace(/\s+/g, "").replace("%", "").replace(",", ".")
  if (!normalized) return null
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

function parseStat(stat: MatchStat): ParsedStat {
  const homeValue = toNumber(stat.home)
  const awayValue = toNumber(stat.away)

  const isPercent = PERCENT_STAT.test(stat.name)
  let homeShare = 0.5

  if (isPercent && homeValue != null && awayValue != null) {
    const total = homeValue + awayValue
    homeShare = total > 0 ? homeValue / total : 0.5
  } else if (homeValue != null && awayValue != null && homeValue + awayValue > 0) {
    homeShare = homeValue / (homeValue + awayValue)
  }

  const homeLeads =
    homeValue != null && awayValue != null && homeValue > awayValue
  const awayLeads =
    homeValue != null && awayValue != null && awayValue > homeValue

  return {
    name: stat.name,
    homeLabel: stat.home || "–",
    awayLabel: stat.away || "–",
    homeShare,
    homeLeads,
    awayLeads,
  }
}

/**
 * Estatísticas do confronto em barras divididas.
 *
 * Cada linha mostra o valor de cada lado ao redor do nome da métrica e uma
 * barra proporcional: o lado que lidera fica em cor de destaque, o outro em
 * tom apagado. Sem valores numéricos a barra fica neutra — o rótulo continua
 * verdadeiro mesmo quando a fonte muda o formato.
 */
export function MatchStatsPanel({
  stats,
  homeName,
  awayName,
}: MatchStatsPanelProps) {
  if (stats.length === 0) return null

  const parsed = stats.map(parseStat)

  return (
    <div className="surface overflow-hidden p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">
          <Activity className="h-3.5 w-3.5 text-primary" />
          <span>Estatísticas</span>
        </h3>
        <span className="tabular text-[10px] font-bold text-muted-foreground">
          {parsed.length}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 pb-1 text-[10px] font-black uppercase tracking-wider">
        <span className="min-w-0 flex-1 truncate text-foreground">{homeName}</span>
        <span className="flex-shrink-0 text-muted-foreground/70">×</span>
        <span className="min-w-0 flex-1 truncate text-right text-foreground">
          {awayName}
        </span>
      </div>

      <ul className="mt-1 space-y-3">
        {parsed.map((stat) => (
          <li key={stat.name} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <span
                className={
                  stat.homeLeads
                    ? "tabular w-14 text-left text-xs font-black text-foreground"
                    : "tabular w-14 text-left text-xs font-semibold text-muted-foreground"
                }
              >
                {stat.homeLabel}
              </span>
              <span className="flex-1 text-center text-[10px] font-bold text-muted-foreground">
                {stat.name}
              </span>
              <span
                className={
                  stat.awayLeads
                    ? "tabular w-14 text-right text-xs font-black text-foreground"
                    : "tabular w-14 text-right text-xs font-semibold text-muted-foreground"
                }
              >
                {stat.awayLabel}
              </span>
            </div>

            <div
              className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-muted"
              role="img"
              aria-label={`${stat.name}: ${stat.homeLabel} a ${homeName}, ${stat.awayLabel} a ${awayName}`}
            >
              <span
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(0, Math.min(100, stat.homeShare * 100))}%`,
                  backgroundColor: stat.homeLeads
                    ? "hsl(var(--primary))"
                    : stat.awayLeads
                      ? "hsl(var(--muted-foreground) / 0.35)"
                      : "hsl(var(--muted-foreground) / 0.55)",
                }}
              />
              <span
                className="h-full flex-1 rounded-full transition-all duration-500"
                style={{
                  backgroundColor: stat.awayLeads
                    ? "hsl(var(--primary))"
                    : "hsl(var(--muted-foreground) / 0.35)",
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
