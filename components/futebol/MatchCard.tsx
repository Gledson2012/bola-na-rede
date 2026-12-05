"use client"

import { memo } from "react"
import Link from "next/link"
import { Star } from "lucide-react"
import { cn, formatTime, matchDayLabel } from "@/lib/utils"
import type { Match, Team } from "@/types"
import { useFavoritesStore, useIsPinnedMatch } from "@/lib/store"
import { TeamLogo } from "@/components/futebol/TeamLogo"
import { useToast } from "@/lib/use-toast"
import { Toast } from "@/components/ui/toast"

interface MatchCardProps {
  match: Match
  compact?: boolean
  showCompetition?: boolean
}

interface TeamLineProps {
  team: Team
  score: number | null
  hasScore: boolean
  isWinner: boolean
  isLoser: boolean
  isLive: boolean
}

const TeamLine = memo(function TeamLine({
  team,
  score,
  hasScore,
  isWinner,
  isLoser,
  isLive,
}: TeamLineProps) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <TeamLogo src={team.logo} name={team.name} size={18} />
      <span
        className={cn(
          "min-w-0 flex-1 truncate text-[13px] leading-none",
          isLoser ? "font-medium text-muted-foreground" : "font-bold text-foreground",
          isWinner && "font-black"
        )}
      >
        {team.name}
      </span>
      {hasScore && (
        <span
          // `key={score}` remonta o placar quando o número muda, então o
          // flash dourado toca de novo a cada gol (só em jogo ao vivo).
          key={score}
          className={cn(
            "tabular flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg text-[16px] leading-none",
            isLive && "anim-score-flash",
            isLive
              ? "bg-live/10 font-black text-live"
              : isWinner
                ? "bg-primary/10 font-black text-foreground"
                : "font-bold text-muted-foreground"
          )}
        >
          {score}
        </span>
      )}
    </div>
  )
})

export const MatchCard = memo(
  function MatchCard({ match, compact = false, showCompetition = false }: MatchCardProps) {
    const togglePinnedMatch = useFavoritesStore((state) => state.togglePinnedMatch)
    const isPinned = useIsPinnedMatch(match.id)
    const isTeamFavorite = useFavoritesStore(
      (state) =>
        (state.favorites || []).includes(match.homeTeam.id) ||
        (state.favorites || []).includes(match.awayTeam.id)
    )
    const { message, show: showFeedback } = useToast()

    const isLive = match.status === "live"
    const isFinished = match.status === "finished"
    const hasScore = match.homeScore !== null && match.awayScore !== null
    const pinned = isPinned || isTeamFavorite

    const matchTime = match.kickoff || (match.date ? formatTime(match.date) : "A definir")
    // "Hoje" só quando a data é real: quando a API não informou o dia, o horário
    // é conhecido mas o dia não (ver Match.dateIsReal).
    const day = matchDayLabel(match)
    const homeWinning = hasScore && (match.homeScore ?? 0) > (match.awayScore ?? 0)
    const awayWinning = hasScore && (match.awayScore ?? 0) > (match.homeScore ?? 0)

    const handlePin = (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      togglePinnedMatch(match.id)
      showFeedback(isPinned ? "Partida desafixada" : "Partida fixada ⭐")
    }

    return (
      <div
        className={cn(
          "group relative flex items-stretch overflow-hidden rounded-3xl border bg-card transition-all duration-150 hover:-translate-y-px hover:shadow-lift active:scale-[0.99]",
          isLive
            ? "border-live/40 bg-live/[0.04] shadow-[0_8px_24px_-12px_rgba(220,38,38,0.45)]"
            : "border-border/80 hover:border-primary/40"
        )}
      >
        {isLive && (
          <span className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-live via-live/70 to-transparent" aria-hidden="true" />
        )}

        <Link
          href={`/jogos/${match.id}`}
          aria-label={`${match.homeTeam.name} x ${match.awayTeam.name}`}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-3 pl-3 pr-1",
            compact ? "py-2" : "py-2.5"
          )}
        >
          {/* Horário / status */}
          <div className="flex w-11 flex-shrink-0 flex-col items-center justify-center gap-1 text-center">
            {isLive ? (
              <span className="live-badge live-ring !px-2 !py-0.5 !text-[9px]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                {match.minute ? `${match.minute}'` : "LIVE"}
              </span>
            ) : isFinished ? (
              <>
                <span className="text-[9px] font-black uppercase leading-none text-muted-foreground">
                  Fim
                </span>
                {hasScore && (
                  <span className="tabular text-[10px] font-bold leading-none text-muted-foreground">
                    {match.homeScore}-{match.awayScore}
                  </span>
                )}
              </>
            ) : (
              <>
                <span className="tabular text-[12px] font-black leading-none text-foreground">
                  {matchTime}
                </span>
                <span className="text-[8px] font-bold uppercase leading-none text-muted-foreground">
                  {day ?? "Data N/D"}
                </span>
              </>
            )}
          </div>

          {/* Times e placar */}
          <div className="min-w-0 flex-1 space-y-1.5" aria-live={isLive ? "polite" : undefined} aria-atomic="true">
            {showCompetition && (
              <p className="line-1 -mb-0.5 text-[8px] font-black uppercase tracking-[0.12em] text-muted-foreground">
                {match.competition}
              </p>
            )}
            <TeamLine
              team={match.homeTeam}
              score={match.homeScore}
              hasScore={hasScore}
              isWinner={homeWinning}
              isLoser={awayWinning}
              isLive={isLive}
            />
            <TeamLine
              team={match.awayTeam}
              score={match.awayScore}
              hasScore={hasScore}
              isWinner={awayWinning}
              isLoser={homeWinning}
              isLive={isLive}
            />
          </div>
        </Link>

        <div className="flex flex-shrink-0 items-center pr-1.5">
          <button
            type="button"
            onClick={handlePin}
            aria-label={pinned ? "Desafixar partida" : "Fixar partida"}
            aria-pressed={pinned}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full transition-colors",
              pinned
                ? "text-amber-500"
                : "text-muted-foreground/40 hover:bg-muted hover:text-foreground"
            )}
          >
            <Star className={cn("h-4 w-4", pinned && "fill-current")} />
          </button>
        </div>

        {message && <Toast>{message}</Toast>}
      </div>
    )
  },
  (prevProps, nextProps) => {
    const prev = prevProps.match
    const next = nextProps.match

    return (
      prev.id === next.id &&
      prev.status === next.status &&
      prev.homeScore === next.homeScore &&
      prev.awayScore === next.awayScore &&
      prev.minute === next.minute &&
      prev.date === next.date &&
      prev.dateIsReal === next.dateIsReal &&
      prev.kickoff === next.kickoff &&
      prev.competition === next.competition &&
      prevProps.compact === nextProps.compact &&
      prevProps.showCompetition === nextProps.showCompetition
    )
  }
)
