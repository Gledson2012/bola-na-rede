"use client"

import { useState } from "react"
import { Activity, AlertTriangle, Clock, Share2, TrendingDown, TrendingUp } from "lucide-react"
import { cn, formatOdd, percent } from "@/lib/utils"
import type { MatchAnalysis } from "@/lib/prediction"
import { TeamLogo } from "@/components/futebol/TeamLogo"
import { RadarChart } from "@/components/ui/radar-chart"
import { modelTip } from "@/components/analise/model-tip"

function odd(value: number | null): string {
  if (value === null || !Number.isFinite(value) || value <= 1) return "—"
  return formatOdd(value)
}

const CONFIDENCE_STYLES: Record<
  MatchAnalysis["confidence"],
  { label: string; className: string; dots: number }
> = {
  alta: {
    label: "Amostra alta",
    className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25",
    dots: 3,
  },
  media: {
    label: "Amostra média",
    className: "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/25",
    dots: 2,
  },
  baixa: {
    label: "Amostra baixa",
    className: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25",
    dots: 1,
  },
  insuficiente: {
    label: "Sem amostra",
    className: "bg-muted text-muted-foreground border-border",
    dots: 0,
  },
}

function ConfidenceBadge({ analysis }: { analysis: MatchAnalysis }) {
  const style = CONFIDENCE_STYLES[analysis.confidence]

  return (
    <span
      className={cn(
        "flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-bold",
        style.className
      )}
      title={`${style.label} (${analysis.sample.homePlayed}/${analysis.sample.awayPlayed} jogos na tabela)`}
    >
      <span className="flex items-center gap-0.5" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className={cn(
              "h-1 w-1 rounded-full",
              index < style.dots ? "bg-current" : "bg-current/25"
            )}
          />
        ))}
      </span>
      {style.label}
    </span>
  )
}

function OutcomeTile({
  label,
  probability,
  isFavorite,
  accent,
}: {
  label: string
  probability: number
  isFavorite: boolean
  accent: string
}) {
  const fairOdd = probability > 0.001 ? 1 / probability : null

  return (
    <div
      className={cn(
        "relative flex flex-col items-center justify-center rounded-xl border p-2 text-center transition-all duration-200",
        isFavorite
          ? "border-primary/40 bg-primary/[0.08] shadow-sm ring-1 ring-primary/10"
          : "border-border/40 bg-muted/20"
      )}
    >
      <div className="flex w-full items-center justify-between gap-1 text-[9px] font-bold uppercase text-muted-foreground">
        <span>{label}</span>
        {isFavorite && <span className="text-[10px]">🔥</span>}
      </div>
      <p
        className={cn(
          "mt-1 text-sm font-black tabular-nums tracking-tight",
          isFavorite ? "text-primary" : "text-foreground"
        )}
      >
        {percent(probability)}
      </p>
      <p className="text-[9px] font-medium text-muted-foreground">
        odd {odd(fairOdd)}
      </p>
    </div>
  )
}

function MarketRow({
  label,
  leftLabel,
  left,
  rightLabel,
  right,
  leftClassName,
  rightClassName,
}: {
  label: string
  leftLabel: string
  left: number
  rightLabel: string
  right: number
  leftClassName: string
  rightClassName: string
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold">{label}</span>
        <span className="text-[10px] tabular-nums text-muted-foreground">
          <span className={cn("font-bold", left >= right ? "text-foreground" : "text-muted-foreground")}>
            {percent(left)}
          </span>
          <span className="opacity-50"> / </span>
          <span className={cn("font-bold", right > left ? "text-foreground" : "text-muted-foreground")}>
            {percent(right)}
          </span>
        </span>
      </div>
      <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-muted">
        <span className={leftClassName} style={{ width: `${left * 100}%` }} />
        <span className={rightClassName} style={{ width: `${right * 100}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-[9px] text-muted-foreground">
        <span>{leftLabel}</span>
        <span>{rightLabel}</span>
      </div>
    </div>
  )
}

function LiveDelta({ analysis }: { analysis: MatchAnalysis }) {
  if (!analysis.live) return null

  const delta = analysis.live.deltaHome
  const positive = delta >= 0

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums",
        positive
          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          : "bg-red-500/10 text-red-700 dark:text-red-400"
      )}
      title="Variação da probabilidade do mandante desde o início da partida"
    >
      {positive ? (
        <TrendingUp className="h-3 w-3" />
      ) : (
        <TrendingDown className="h-3 w-3" />
      )}
      {positive ? "+" : ""}
      {delta.toFixed(1).replace(".", ",")} p.p. mandante
    </span>
  )
}

export function MatchAnalysisCard({ analysis }: { analysis: MatchAnalysis }) {
  const [showAllMarkets, setShowAllMarkets] = useState(false)

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? `${window.location.origin}/jogos/${analysis.matchId}` : ""
    const text = `${analysis.home.name} x ${analysis.away.name} — ${analysis.competition}`
    if (navigator.share) {
      try {
        await navigator.share({ title: text, text, url })
      } catch {
        // cancelado
      }
    } else if (url) {
      try {
        await navigator.clipboard.writeText(url)
      } catch {
        // ignore
      }
    }
  }
  const probabilities = analysis.live?.probabilities ?? analysis.probabilities
  const outcomes = [
    {
      label: analysis.home.shortName,
      value: probabilities.home,
      accent: "bg-primary",
    },
    { label: "Empate", value: probabilities.draw, accent: "bg-amber-400" },
    {
      label: analysis.away.shortName,
      value: probabilities.away,
      accent: "bg-sky-500",
    },
  ]
  const best = outcomes.reduce((a, b) => (b.value > a.value ? b : a))

  if (!analysis.available) {
    return (
      <article className="rounded-2xl border border-dashed border-border bg-card/60 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <TeamLogo src={analysis.home.logo} name={analysis.home.name} size={28} />
            <span className="truncate text-xs font-semibold">
              {analysis.home.shortName} x {analysis.away.shortName}
            </span>
            <TeamLogo src={analysis.away.logo} name={analysis.away.name} size={28} />
          </div>
          <ConfidenceBadge analysis={analysis} />
        </div>
        <p className="mt-2 truncate text-[10px] text-muted-foreground">
          {analysis.competition}
          {analysis.competitionCountry ? ` · ${analysis.competitionCountry}` : ""}
        </p>
        <div className="mt-3 rounded-xl border border-warning/25 bg-warning/[0.06] p-3">
          <p className="flex items-start gap-2 text-xs font-bold text-foreground">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
            Sem palpite confiável para este jogo
          </p>
          <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
            O modelo não tem dados suficientes aqui e fica só na média (33%
            para cada resultado) — por isso não há palpite. Não leve como
            certeza.
          </p>
          {analysis.reason && (
            <p className="mt-1 text-[10px] text-muted-foreground">
              {analysis.reason}
            </p>
          )}
        </div>
      </article>
    )
  }

  const tip = modelTip(analysis)

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all hover:shadow-lg hover:border-primary/30">
      {/* Cabeçalho: competição + amostra */}
      <div className="flex items-start justify-between gap-3 border-b border-border/70 bg-muted/40 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-foreground">
            {analysis.competition}
            {analysis.competitionCountry ? ` · ${analysis.competitionCountry}` : ""}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold text-muted-foreground">
            {analysis.status === "live" ? (
              <>
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                <span className="text-red-500 font-extrabold uppercase">Ao vivo</span>
                {analysis.live ? ` · ${analysis.live.minute}'` : ""}
              </>
            ) : analysis.status === "finished" ? (
              <span className="text-emerald-500 font-extrabold">Encerrado</span>
            ) : (
              <>
                <Clock className="h-3 w-3 text-primary" />
                {analysis.kickoff || "Horário indisponível"}
              </>
            )}
          </p>
        </div>
        <ConfidenceBadge analysis={analysis} />
        <button
          type="button"
          onClick={handleShare}
          aria-label="Compartilhar análise"
          className="press flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Share2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Palpite do modelo em linguagem simples */}
      {tip && (
        <div className="mx-4 mt-3 rounded-xl border border-primary/25 bg-primary/[0.06] px-3 py-2.5">
          <p className="text-[9px] font-black uppercase tracking-[0.12em] text-primary">
            Palpite do modelo
          </p>
          <p className="mt-1 text-[13px] font-black leading-snug text-foreground">
            {tip.headline}
          </p>
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
            Por quê: {tip.why}
          </p>
        </div>
      )}

      {/* Times e placar */}
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <TeamLogo src={analysis.home.logo} name={analysis.home.name} size={32} />
          <span className="truncate text-sm font-bold">{analysis.home.name}</span>
        </div>
        <div className="flex shrink-0 flex-col items-center px-1">
          {analysis.live ? (
            <span className="text-lg font-black tabular-nums leading-none">
              {analysis.live.homeScore}–{analysis.live.awayScore}
            </span>
          ) : (
            <RadarChart home={probabilities.home} draw={probabilities.draw} away={probabilities.away} className="w-10 h-10 opacity-80" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
          <span className="truncate text-right text-sm font-bold">
            {analysis.away.name}
          </span>
          <TeamLogo src={analysis.away.logo} name={analysis.away.name} size={32} />
        </div>
      </div>

      {/* Probabilidades 1X2 */}
      <div className="px-4 pt-3">
        <div className="grid grid-cols-3 gap-2">
          {outcomes.map((outcome) => (
            <OutcomeTile
              key={outcome.label}
              label={outcome.label}
              probability={outcome.value}
              isFavorite={outcome.label === best.label}
              accent={outcome.accent}
            />
          ))}
        </div>

        {/* Barra de proporção */}
        <div
          className="mt-2.5 flex h-2 overflow-hidden rounded-full bg-muted"
          role="img"
          aria-label={`Mandante ${percent(probabilities.home)}, empate ${percent(probabilities.draw)}, visitante ${percent(probabilities.away)}`}
        >
          <span
            className="bg-primary"
            style={{ width: `${probabilities.home * 100}%` }}
          />
          <span
            className="bg-amber-400"
            style={{ width: `${probabilities.draw * 100}%` }}
          />
          <span
            className="bg-sky-500"
            style={{ width: `${probabilities.away * 100}%` }}
          />
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] text-muted-foreground">
            Gols esperados pré-jogo:{" "}
            <strong className="tabular-nums text-foreground">
              {analysis.expectedGoals.home.toFixed(1).replace(".", ",")} –{" "}
              {analysis.expectedGoals.away.toFixed(1).replace(".", ",")}
            </strong>
          </span>
          <LiveDelta analysis={analysis} />
        </div>
      </div>

      {/* Mercados */}
      <div className="mt-3 space-y-2.5 border-t border-border/70 px-4 py-3">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
            Mercados pré-jogo
          </p>
          <button
            type="button"
            onClick={() => setShowAllMarkets(!showAllMarkets)}
            className="text-[10px] font-bold text-primary hover:underline"
          >
            {showAllMarkets ? "Menos mercados ▴" : "Mais mercados (Dupla Hipótese, 1.5, 3.5) ▾"}
          </button>
        </div>

        <MarketRow
          label="Total de gols (2.5)"
          leftLabel="Mais de 2,5"
          left={analysis.markets.over25.probability}
          rightLabel="Menos de 2,5"
          right={analysis.markets.under25.probability}
          leftClassName="bg-primary"
          rightClassName="bg-slate-400 dark:bg-slate-600"
        />
        <MarketRow
          label="Ambos marcam"
          leftLabel="Sim"
          left={analysis.markets.bttsYes.probability}
          rightLabel="Não"
          right={analysis.markets.bttsNo.probability}
          leftClassName="bg-emerald-500"
          rightClassName="bg-slate-400 dark:bg-slate-600"
        />

        {showAllMarkets && (
          <div className="space-y-2.5 pt-2 border-t border-border/50 animate-in fade-in">
            <MarketRow
              label="Total de gols (1.5)"
              leftLabel="Mais de 1,5"
              left={analysis.markets.over15.probability}
              rightLabel="Menos de 1,5"
              right={analysis.markets.under15.probability}
              leftClassName="bg-primary"
              rightClassName="bg-slate-400 dark:bg-slate-600"
            />
            <MarketRow
              label="Total de gols (3.5)"
              leftLabel="Mais de 3,5"
              left={analysis.markets.over35.probability}
              rightLabel="Menos de 3,5"
              right={analysis.markets.under35.probability}
              leftClassName="bg-primary"
              rightClassName="bg-slate-400 dark:bg-slate-600"
            />
            <MarketRow
              label="Dupla hipótese (1X / X2)"
              leftLabel="1X (Casa ou Empate)"
              left={analysis.markets.doubleChance1X.probability}
              rightLabel="X2 (Empate ou Fora)"
              right={analysis.markets.doubleChanceX2.probability}
              leftClassName="bg-amber-500"
              rightClassName="bg-sky-500"
            />
            <MarketRow
              label="Time sem sofrer gols (Clean Sheet)"
              leftLabel={`${analysis.home.shortName} (Sem sofrer)`}
              left={analysis.markets.homeCleanSheet.probability}
              rightLabel={`${analysis.away.shortName} (Sem sofrer)`}
              right={analysis.markets.awayCleanSheet.probability}
              leftClassName="bg-emerald-500"
              rightClassName="bg-sky-500"
            />
          </div>
        )}
      </div>

      {/* Placar mais provável + amostra */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-muted/20 px-4 py-2.5">
        {analysis.topScores.length > 0 ? (
          <div className="flex items-center gap-1.5">
            <Activity className="h-3 w-3 shrink-0 text-muted-foreground" />
            {analysis.topScores.map((score) => (
              <span
                key={score.score}
                className="rounded-md bg-card px-1.5 py-0.5 text-[10px] font-bold tabular-nums ring-1 ring-border"
                title={`Probabilidade ${percent(score.probability)}`}
              >
                {score.score}
                <span className="ml-1 font-normal text-muted-foreground">
                  {percent(score.probability)}
                </span>
              </span>
            ))}
          </div>
        ) : (
          <span />
        )}

        <p className="text-[10px] text-muted-foreground">
          {analysis.sample.recentHomeGames > 0 ||
          analysis.sample.recentAwayGames > 0
            ? `Forma: ${analysis.sample.recentHomeGames}/${analysis.sample.recentAwayGames} jogos`
            : `Tabela: ${analysis.sample.homePlayed}/${analysis.sample.awayPlayed} jogos`}
        </p>
      </div>

      {/* Aviso de amostra curta */}
      {analysis.sample.homePlayed < 6 && (
        <p className="flex items-start gap-1.5 border-t border-border/70 px-4 py-2 text-[10px] text-amber-700 dark:text-amber-400">
          <AlertTriangle className="mt-px h-3 w-3 shrink-0" />
          Amostra curta: a força de cada time foi encolhida em direção à média da
          competição, então a estimativa tende ao padrão do campeonato.
        </p>
      )}
    </article>
  )
}
