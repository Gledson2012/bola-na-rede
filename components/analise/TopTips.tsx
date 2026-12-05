"use client"

import Link from "next/link"
import { percent } from "@/lib/utils"
import type { MatchAnalysis } from "@/lib/prediction"
import { bestOutcome, formatScore, modelTip, topTips } from "@/components/analise/model-tip"

/**
 * Top 3 dicas do dia: as estimativas mais fortes do modelo para os
 * jogos de hoje, em linguagem simples. Só entram partidas com dados
 * suficientes e ainda não encerradas. É estimativa estatística, não
 * recomendação de aposta.
 */
export function TopTips({ matches }: { matches: MatchAnalysis[] }) {
  const tips = topTips(matches)
  if (tips.length === 0) return null

  return (
    <section aria-label="Top 3 dicas do dia" className="anim-fade-up">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 className="section-title">
          <span aria-hidden="true">🎯</span>
          <span>Top 3 dicas do dia</span>
        </h2>
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Maior confiança
        </p>
      </div>

      <ol className="space-y-2">
        {tips.map((match, index) => {
          const tip = modelTip(match)
          const best = bestOutcome(match)
          const topScore = match.topScores[0]
          if (!tip) return null
          return (
            <li key={match.matchId}>
              <Link
                href={`/jogos/${match.matchId}`}
                className="flex gap-3 rounded-2xl border border-primary/25 bg-primary/[0.05] p-3.5 shadow-card transition-all hover:border-primary/40 hover:shadow-lift"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-black text-primary-foreground">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-bold text-foreground">
                    {match.home.name} x {match.away.name}
                  </span>
                  <span className="block truncate text-[10px] font-semibold text-muted-foreground">
                    {match.competition}
                    {match.kickoff ? ` · ${match.kickoff}` : ""}
                  </span>
                  <span className="mt-1 block text-xs font-black leading-snug text-primary">
                    Palpite: {tip.headline}
                  </span>
                  <span className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] font-semibold text-muted-foreground">
                    <span>
                      {best.label} {percent(best.value)}
                    </span>
                    {topScore && (
                      <span>
                        Placar mais provável: {formatScore(topScore.score)} (
                        {percent(topScore.probability)})
                      </span>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>

      <p className="mt-2 text-center text-[9px] text-muted-foreground">
        Estimativa do modelo (Poisson + Dixon-Coles) — não é garantia de
        resultado nem recomendação de aposta.
      </p>
    </section>
  )
}
