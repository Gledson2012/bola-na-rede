"use client"

import { useMemo } from "react"
import Link from "next/link"
import { ErrorBoundary, ErrorFallback } from "@/components/ErrorBoundary"
import { MatchCard } from "@/components/futebol/MatchCard"
import { HappeningNow } from "@/components/futebol/HappeningNow"
import { Stories } from "@/components/futebol/Stories"
import { buildStories, type TipStoryInput } from "@/components/futebol/stories"
import { useAnalysis, useDashboardSummary, useRecentMatches, useTodayMatches, useTopScorers, useNews } from "@/lib/queries"
import { modelTip, topTips } from "@/components/analise/model-tip"
import { TopScorers } from "@/components/futebol/TopScorers"
import { NewsCard } from "@/components/futebol/NewsCard"
import { mapApiMatchToMatch } from "@/lib/api"
import { cn } from "@/lib/utils"
import {
  ChevronRight,
  Radio,
  RefreshCw,
  Sparkles,
  Newspaper,
  Users,
  Trophy,
  Activity,
  CalendarClock,
  Medal,
} from "lucide-react"
import { SoccerBallIcon } from "@/components/icons/soccer-ball"
import { ALL_COMPETITIONS } from "@/lib/competitions"
import type { DashboardSummary, Match } from "@/types"

interface HomeClientProps {
  initialSummary?: DashboardSummary | null
  initialRecent?: Match[]
}

/** Data do resumo ("YYYY-MM-DD") em pt-BR, com dia da semana. */
function formatSummaryDate(date?: string): string {
  if (!date) return "Hoje"
  const parsed = new Date(`${date}T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return "Hoje"
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(parsed)
}

function StatTile({
  label,
  value,
  tone = "default",
  hint,
}: {
  label: string
  value: number | string
  tone?: "default" | "live" | "primary" | "warning"
  hint?: string
}) {
  const toneClass =
    tone === "live"
      ? "text-live"
      : tone === "primary"
        ? "text-primary"
        : tone === "warning"
          ? "text-warning"
          : "text-foreground"

  return (
    <div className="surface-strong flex flex-col gap-0.5 p-3">
      <span className={cn("tabular text-2xl font-black leading-none", toneClass)}>
        {value}
      </span>
      <span className="text-[10px] font-black uppercase tracking-[0.1em] text-muted-foreground">
        {label}
      </span>
      {hint && <span className="text-[9px] text-muted-foreground/70">{hint}</span>}
    </div>
  )
}

const QUICK_LINKS = [
  { href: "/jogos", label: "Jogos", icon: SoccerBallIcon, tone: "bg-primary/10 text-primary" },
  { href: "/analise", label: "Análise", icon: Activity, tone: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
  { href: "/classificacao", label: "Tabela", icon: Trophy, tone: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
  { href: "/times", label: "Times", icon: Users, tone: "bg-sky-500/10 text-sky-600 dark:text-sky-400" },
  { href: "/noticias", label: "Notícias", icon: Newspaper, tone: "bg-violet-500/10 text-violet-600 dark:text-violet-400" },
]

/**
 * Home do app: visão agregada do dia.
 *
 * Os totais vêm de `/dashboard/summary` (uma chamada para tudo), as partidas
 * em andamento atualizam a cada minuto e os últimos resultados completam o
 * panorama. Sem dado da fonte, a tela degrada para os atalhos — nunca fica
 * vazia só porque o upstream oscilou.
 */
export default function HomeClient({ initialSummary, initialRecent }: HomeClientProps) {
  const {
    data: summary,
    isPending: summaryPending,
    error: summaryError,
    refetch: refetchSummary,
    isRefetching,
  } = useDashboardSummary(initialSummary)

  const { data: recent = [], refetch: refetchRecent } = useRecentMatches(8, initialRecent)

  // Próximos jogos do dia (`/matches/today`): a Home mostrava só o contador
  // de agendados; agora lista os próximos 4 com card e horário.
  const { data: todayMatches = [] } = useTodayMatches()
  const upcomingMatches = useMemo(
    () =>
      todayMatches
        .filter((match) => match.status === "upcoming")
        .sort((a, b) => (a.date || "").localeCompare(b.date || ""))
        .slice(0, 4),
    [todayMatches]
  )

  // Artilharia do Brasileirão (`/standings/bra.1/top-scorers`) e a notícia
  // mais recente (`/news`): novos destaques da Home, sem endpoint novo.
  const { data: topScorers = [] } = useTopScorers("bra.1", 5)
  const { data: news = [] } = useNews()
  const featuredNews = news[0] ?? null

  // Dica do modelo do dia (`/api/analise`, mesmo hook da tela de Análise):
  // só a mais forte, para o story — sem dados suficientes, não há story.
  const { data: analysis } = useAnalysis()
  const topTip = useMemo((): TipStoryInput | null => {
    if (!analysis) return null
    const [best] = topTips(analysis.matches)
    if (!best) return null
    const tip = modelTip(best)
    if (!tip) return null
    return {
      headline: tip.headline,
      why: tip.why,
      matchLabel: `${best.home.name} x ${best.away.name}`,
      competition: best.competition,
      kickoff: best.kickoff,
      matchId: best.matchId,
    }
  }, [analysis])

  const totals = summary?.totals
  // `liveMatches` chega no shape cru da API: mapear aqui mantém o cache do
  // React Query intacto e reaproveita a mesma conversão das outras telas.
  const liveMatches = useMemo(
    () => (summary?.liveMatches ?? []).map(mapApiMatchToMatch),
    [summary]
  )

  // Stories do dia: só os que têm conteúdo real (notícia, partida ao
  // vivo/próxima, artilheiro, dica do modelo) — sem story vazio.
  const stories = useMemo(
    () =>
      buildStories({
        news: featuredNews,
        liveMatch: liveMatches[0] ?? null,
        upcomingMatch: upcomingMatches[0] ?? null,
        topScorer: topScorers[0] ?? null,
        tip: topTip,
      }),
    [featuredNews, liveMatches, upcomingMatches, topScorers, topTip]
  )

  const handleRefresh = () => {
    refetchSummary()
    refetchRecent()
  }

  return (
    <ErrorBoundary
      fallback={(reset) => (
        <ErrorFallback
          message="Erro ao carregar a página inicial"
          onRetry={() => {
            reset()
            handleRefresh()
          }}
        />
      )}
    >
      <div className="flex flex-col gap-5 pb-6 animate-in fade-in duration-300">
        {/* Hero */}
        <div className="hero-pitch hero-shine anim-fade-up relative overflow-hidden rounded-[1.75rem] p-5 text-white shadow-glow">
          <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-amber-400/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-1/3 h-40 w-40 rounded-full bg-sky-400/10 blur-3xl" />

          <div className="relative z-10 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-amber-300 backdrop-blur-md">
                <Sparkles className="h-3 w-3" />
                <span>Visão do dia</span>
              </div>

              <button
                onClick={handleRefresh}
                disabled={isRefetching}
                aria-label="Atualizar resumo"
                title="Atualizar resumo"
                className="press flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/80 transition-colors hover:bg-white/20 disabled:opacity-60"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", isRefetching && "animate-spin")} />
              </button>
            </div>

            <div className="space-y-1">
              <h1 className="text-2xl font-black tracking-tight">Bola na Rede</h1>
              <p className="text-[11px] font-medium capitalize text-white/70">
                {formatSummaryDate(summary?.date)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {summaryPending && !summary ? (
                <span className="h-6 w-40 animate-pulse rounded-full bg-white/10" />
              ) : totals ? (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/90">
                    <SoccerBallIcon className="h-3 w-3" />
                    <span className="tabular">{totals.matches}</span> jogos hoje
                  </span>
                  {totals.live > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-live px-2.5 py-1 text-[11px] font-black text-white shadow-sm">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                      <span className="tabular">{totals.live}</span> ao vivo
                    </span>
                  )}
                </>
              ) : (
                <span className="text-[11px] font-semibold text-white/60">
                  {summaryError
                    ? "Resumo indisponível no momento"
                    : "Carregando o resumo do dia…"}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Stories do dia — bolhas tocáveis no topo da Home */}
        <Stories stories={stories} />

        {/* Partidas ao vivo — sempre logo após o hero, no topo da Home */}
        <section aria-label="Partidas ao vivo" className="anim-fade-up space-y-2" style={{ animationDelay: "60ms" }}>
          <div className="flex items-center justify-between px-0.5">
            <h2 className="section-title !text-live">
              <Radio className="h-3.5 w-3.5" />
              <span>Ao vivo agora</span>
              {liveMatches.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-live px-2 py-0.5 text-[10px] font-black normal-case tracking-normal text-white">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  {liveMatches.length} {liveMatches.length === 1 ? "jogo" : "jogos"}
                </span>
              )}
            </h2>
            <Link href="/jogos" className="flex items-center gap-0.5 rounded-full bg-primary/10 px-2.5 py-1.5 text-[11px] font-black text-primary hover:bg-primary/20">
              Ver todos
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {liveMatches.length > 0 ? (
            <div className="space-y-2">
              {liveMatches.slice(0, 4).map((match) => (
                <MatchCard key={match.id} match={match} showCompetition />
              ))}
            </div>
          ) : (
            <div className="surface flex items-center gap-3 p-4">
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-muted">
                <Radio className="h-4 w-4 text-muted-foreground" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-black text-foreground">
                  Nenhuma partida em andamento
                </p>
                <p className="text-[10px] text-muted-foreground">
                  Os placares ao vivo aparecem aqui assim que os jogos começarem.
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Acontecendo agora: lances recentes em frases curtas */}
        <HappeningNow
          liveMatches={liveMatches}
          recentMatches={recent}
          style={{ animationDelay: "120ms" }}
        />

        {/* Totais do dia */}
        {totals && (
          <section aria-label="Totais do dia" className="anim-fade-up grid grid-cols-3 gap-2" style={{ animationDelay: "180ms" }}>
            <StatTile label="Ao vivo" value={totals.live} tone={totals.live > 0 ? "live" : "default"} />
            <StatTile label="Encerrados" value={totals.finished} tone="primary" />
            <StatTile label="Agendados" value={totals.upcoming} tone="warning" />
            <StatTile label="Ligas" value={totals.competitions} />
            <StatTile label="Países" value={totals.countries} />
            <StatTile label="Total" value={totals.matches} hint="partidas" />
          </section>
        )}

        {/* Próximos jogos */}
        {upcomingMatches.length > 0 && (
          <section aria-label="Próximos jogos" className="anim-fade-up space-y-2" style={{ animationDelay: "240ms" }}>
            <div className="flex items-center justify-between px-0.5">
              <h2 className="section-title">
                <CalendarClock className="h-3 w-3 text-primary" />
                <span>Próximos jogos</span>
              </h2>
              <Link href="/jogos" className="flex items-center gap-0.5 text-[11px] font-black text-primary hover:underline">
                Ver todos
                <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="space-y-2">
              {upcomingMatches.map((match) => (
                <MatchCard key={`next-${match.id}`} match={match} showCompetition compact />
              ))}
            </div>
          </section>
        )}

        {/* Últimos resultados */}
        {recent.length > 0 && (
          <section aria-label="Últimos resultados" className="anim-fade-up space-y-2" style={{ animationDelay: "300ms" }}>
            <div className="flex items-center justify-between px-0.5">
              <h2 className="section-title">
                <Trophy className="h-3 w-3 text-primary" />
                <span>Últimos resultados</span>
              </h2>
              <Link href="/jogos" className="flex items-center gap-0.5 text-[11px] font-black text-primary hover:underline">
                Ver todos
                <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="space-y-2">
              {recent.slice(0, 6).map((match) => (
                <MatchCard key={`recent-${match.id}`} match={match} showCompetition compact />
              ))}
            </div>
          </section>
        )}

        {/* Destaques: artilharia + notícia */}
        {(topScorers.length > 0 || featuredNews) && (
          <section aria-label="Destaques" className="anim-fade-up space-y-2" style={{ animationDelay: "360ms" }}>
            <div className="flex items-center justify-between px-0.5">
              <h2 className="section-title">
                <Medal className="h-3 w-3 text-warning" />
                <span>Destaques</span>
              </h2>
              <Link href="/classificacao" className="flex items-center gap-0.5 text-[11px] font-black text-primary hover:underline">
                Ver tabela
                <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
            {topScorers.length > 0 && (
              <TopScorers scorers={topScorers} flag="🇧🇷" competitionName="Brasileirão" />
            )}
            {featuredNews && (
              <NewsCard news={featuredNews} featured />
            )}
          </section>
        )}

        {/* Atalhos */}
        <section aria-label="Seções do app" className="anim-fade-up grid grid-cols-5 gap-1.5" style={{ animationDelay: "420ms" }}>
          {QUICK_LINKS.map((link) => {
            const Icon = link.icon
            return (
              <Link
                key={link.href}
                href={link.href}
                className="surface surface-hover press flex flex-col items-center gap-1.5 p-3 text-center"
              >
                <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", link.tone)}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-[10.5px] font-black leading-tight text-foreground">{link.label}</span>
              </Link>
            )
          })}
        </section>

        {/* Ligas em destaque */}
        <section aria-label="Ligas em destaque" className="surface anim-fade-up p-4" style={{ animationDelay: "480ms" }}>
          <div className="flex items-center justify-between">
            <h3 className="text-[10px] font-black uppercase tracking-[0.12em] text-muted-foreground">
              Ligas em destaque
            </h3>
            <Link href="/classificacao" className="text-[11px] font-black text-primary hover:underline">
              Ver todas →
            </Link>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {ALL_COMPETITIONS.slice(0, 6).map((c) => (
              <Link
                key={c.id}
                href={`/classificacao?league=${c.id}`}
                className="press flex items-center gap-2 rounded-xl border border-border/70 bg-muted/30 p-2.5 transition-colors hover:bg-muted"
              >
                <span className="text-lg">{c.flag}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] font-bold text-foreground">
                    {c.shortName}
                  </span>
                  <span className="block truncate text-[9px] text-muted-foreground">
                    {c.country}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </ErrorBoundary>
  )
}
