"use client"

import { useState } from "react"
import Image from "next/image"
import { Medal } from "lucide-react"
import type { TopScorer } from "@/types"
import { cn } from "@/lib/utils"

interface TopScorersProps {
  scorers: TopScorer[]
  flag?: string
  competitionName?: string
}

/** Cor do medalho por posição no ranking. */
const MEDAL_TONES = ["text-amber-500", "text-slate-400", "text-amber-700 dark:text-amber-600"]

/**
 * Posição por emoji para o pódio, número normal para o resto.
 * Mantém o leitor de tela anunciando a posição de forma explícita.
 */
function rankLabel(position: number): string {
  if (position === 1) return "1º lugar"
  if (position === 2) return "2º lugar"
  if (position === 3) return "3º lugar"
  return `${position}º lugar`
}

/** Avatar com fallback na inicial: a fonte nem sempre envia a foto. */
function ScorerAvatar({ scorer, size = 36 }: { scorer: TopScorer; size?: number }) {
  const [error, setImageError] = useState(false)
  const initial = scorer.name.trim().charAt(0).toUpperCase()

  if (!scorer.photo || error) {
    return (
      <span
        style={{ width: size, height: size }}
        className="flex flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-black text-primary"
        aria-hidden="true"
      >
        {initial}
      </span>
    )
  }

  return (
    <span style={{ width: size, height: size }} className="relative flex-shrink-0">
      <Image
        src={scorer.photo}
        alt=""
        width={size}
        height={size}
        className="rounded-full bg-muted object-cover"
        onError={() => setImageError(true)}
        unoptimized
      />
    </span>
  )
}

/**
 * Artilharia da competição.
 *
 * Cada linha mostra a posição (com medalha no pódio), o avatar ou a inicial
 * do atleta, o nome, o clube e o número da camisa quando a fonte informa.
 */
export function TopScorers({ scorers, flag, competitionName }: TopScorersProps) {
  if (scorers.length === 0) return null

  return (
    <div className="surface overflow-hidden p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">
          <Medal className="h-3.5 w-3.5 text-warning" />
          <span>Artilharia</span>
        </h3>
        <span className="truncate text-[10px] font-bold text-muted-foreground">
          {[flag, competitionName].filter(Boolean).join(" ")}
        </span>
      </div>

      <ol className="mt-2 divide-y divide-border/60">
        {scorers.map((scorer, index) => {
          const position = index + 1

          return (
            <li key={`${scorer.id}-${index}`} className="flex items-center gap-3 py-2.5">
              <span
                className={cn(
                  "tabular flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg text-[11px] font-black",
                  position <= 3
                    ? "bg-warning/10 text-warning"
                    : "bg-muted text-muted-foreground"
                )}
                aria-label={rankLabel(position)}
              >
                {position}
              </span>

              <ScorerAvatar scorer={scorer} />

              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-[12px] font-black text-foreground">
                    {scorer.name}
                  </span>
                  {position <= 3 && (
                    <Medal
                      className={cn("h-3 w-3 flex-shrink-0", MEDAL_TONES[position - 1])}
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span className="block truncate text-[10px] font-medium text-muted-foreground">
                  {scorer.club}
                  {scorer.position ? ` · ${scorer.position}` : ""}
                </span>
              </span>

              {scorer.number != null && (
                <span
                  className="tabular flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-border/80 text-[10px] font-black text-muted-foreground"
                  title={`Camisa ${scorer.number}`}
                >
                  {scorer.number}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
