"use client"

import { useMemo, type CSSProperties } from "react"
import Link from "next/link"
import { useQueries } from "@tanstack/react-query"
import { ArrowRightLeft, Zap } from "lucide-react"
import { api, mapApiMatchToMatchDetail } from "@/lib/api"
import { cn } from "@/lib/utils"
import type { Match, MatchDetail } from "@/types"
import { SoccerBallIcon } from "@/components/icons/soccer-ball"
import {
  buildHappeningNowItems,
  type HappeningNowItem,
} from "@/components/futebol/happening-now"

interface HappeningNowProps {
  liveMatches: Match[]
  recentMatches: Match[]
  style?: CSSProperties
}

/**
 * "Acontecendo agora": os lances mais recentes do dia em frases curtas.
 *
 * Com jogo ao vivo, busca o detalhe (que traz os eventos reais da API)
 * de até 6 partidas em andamento e atualiza a cada 15 s. Sem jogo ao
 * vivo, mostra os últimos lances dos jogos já encerrados hoje — sempre
 * sinalizando que não é ao vivo. O placar ao lado de cada lance é o
 * placar atual da partida: a API não envia o placar no minuto do lance,
 * então ele nunca é fabricado.
 */
export function HappeningNow({ liveMatches, recentMatches, style }: HappeningNowProps) {
  const isLiveMode = liveMatches.length > 0

  // Alvos: partidas ao vivo primeiro; sem elas, os últimos resultados.
  const targets = useMemo(
    () => (isLiveMode ? liveMatches.slice(0, 6) : recentMatches.slice(0, 4)),
    [isLiveMode, liveMatches, recentMatches]
  )

  const detailQueries = useQueries({
    queries: targets.map((match) => ({
      queryKey: ["matches", "detail", match.id],
      queryFn: () => api.matchById(match.id).then(mapApiMatchToMatchDetail),
      staleTime: isLiveMode ? 10_000 : 60_000,
      refetchInterval: isLiveMode ? 15_000 : false,
      retry: 1,
    })),
  })

  const details = useMemo(
    () =>
      detailQueries
        .map((query) => query.data)
        .filter((detail): detail is MatchDetail => !!detail),
    [detailQueries]
  )
  const items = useMemo(() => buildHappeningNowItems(details), [details])
  const isPending =
    isLiveMode && items.length === 0 && detailQueries.some((query) => query.isPending)

  return (
    <section aria-label="Acontecendo agora" className="anim-fade-up space-y-2" style={style}>
      <div className="flex items-center justify-between px-0.5">
        <h2 className="section-title">
          <Zap className="h-3.5 w-3.5 text-primary" />
          <span>Acontecendo agora</span>
          {isLiveMode && (
            <span className="live-badge">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
              Ao vivo
            </span>
          )}
        </h2>
        {!isLiveMode && (
          <span className="text-[10px] font-bold text-muted-foreground">
            Últimos lances do dia
          </span>
        )}
      </div>

      {isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={`happening-skeleton-${index}`}
              className="h-14 animate-pulse rounded-2xl border border-border bg-card"
            />
          ))}
        </div>
      ) : items.length > 0 ? (
        <ul className="space-y-2">
          {items.map((item) => (
            <HappeningNowRow key={item.id} item={item} />
          ))}
        </ul>
      ) : (
        <div className="surface flex items-center gap-3 p-4">
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-muted">
            <Zap className="h-4 w-4 text-muted-foreground" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-black text-foreground">
              {isLiveMode
                ? "Nenhum lance registrado ainda"
                : "Nenhum lance por enquanto"}
            </p>
            <p className="text-[10px] text-muted-foreground">
              {isLiveMode
                ? "Os lances aparecem aqui assim que acontecerem nos jogos ao vivo."
                : "Os lances ao vivo aparecem aqui assim que os jogos começarem."}
            </p>
          </div>
        </div>
      )}

      {!isLiveMode && items.length > 0 && (
        <p className="px-0.5 text-[10px] text-muted-foreground">
          Lances de jogos já encerrados hoje — não é ao vivo.
        </p>
      )}
    </section>
  )
}

function KindIcon({ kind }: { kind: HappeningNowItem["kind"] }) {
  if (kind === "goal" || kind === "ownGoal") {
    return (
      <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
        <SoccerBallIcon className="h-4 w-4" />
      </span>
    )
  }
  if (kind === "red") {
    return (
      <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-red-500/15">
        <span className="h-4 w-2.5 rounded-[3px] bg-red-500" />
      </span>
    )
  }
  if (kind === "yellow") {
    return (
      <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-yellow-400/15">
        <span className="h-4 w-2.5 rounded-[3px] bg-yellow-400" />
      </span>
    )
  }
  if (kind === "sub") {
    return (
      <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-500">
        <ArrowRightLeft className="h-4 w-4" />
      </span>
    )
  }
  return (
    <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
      <Zap className="h-4 w-4" />
    </span>
  )
}

function HappeningNowRow({ item }: { item: HappeningNowItem }) {
  const isGoal = item.kind === "goal" || item.kind === "ownGoal"
  const score =
    item.homeScore != null && item.awayScore != null
      ? `${item.homeScore} x ${item.awayScore}`
      : "sem placar"

  return (
    <li>
      <Link
        href={`/jogos/${item.matchId}`}
        className={cn(
          "surface surface-hover press flex items-center gap-3 p-3",
          isGoal && "border-primary/40 bg-primary/[0.05]"
        )}
      >
        <span className="tabular w-9 flex-shrink-0 text-center text-[11px] font-black text-foreground">
          {item.minute != null ? `${item.minute}'` : "•"}
        </span>
        <KindIcon kind={item.kind} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[12px] font-bold text-foreground">
            {item.text}
          </span>
          <span className="block truncate text-[10px] text-muted-foreground">
            {item.matchLabel} · {score} · {item.competition}
          </span>
        </span>
        {item.status === "live" && (
          <span className="live-ring h-2 w-2 flex-shrink-0 rounded-full bg-live" />
        )}
      </Link>
    </li>
  )
}
