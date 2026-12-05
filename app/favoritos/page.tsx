"use client"

import { useMemo } from "react"
import { Heart, Pin, Bell, Star, Trophy, CalendarClock } from "lucide-react"
import { useFavoritesStore } from "@/lib/store"
import { useTeams, useGlobalMatches, useFavoriteTeamMatches } from "@/lib/queries"
import { PageHeader } from "@/components/ui/page-header"
import { EmptyState } from "@/components/ui/empty-state"
import { TeamCard } from "@/components/futebol/TeamCard"
import { MatchCard } from "@/components/futebol/MatchCard"
import { MatchCardSkeleton } from "@/components/Skeleton"
import type { Match } from "@/types"

export default function FavoritosPage() {
  const favorites = useFavoritesStore((s) => s.favorites)
  const pinnedMatches = useFavoritesStore((s) => s.pinnedMatches)
  const reminders = useFavoritesStore((s) => s.reminders)
  const { data: teams = [] } = useTeams()
  const { data: allMatches = [], isPending: matchesPending } = useGlobalMatches()

  const favoriteTeams = useMemo(
    () => teams.filter((t) => favorites.includes(t.id)),
    [teams, favorites]
  )

  // Jogos do dia dos clubes favoritos, direto do endpoint de favoritos.
  const { data: favoriteMatches = [], isPending: favoritesPending } =
    useFavoriteTeamMatches(favorites)

  // Fixados e lembretes guardam só o ID: resolver contra a lista do dia
  // permite renderizar o card real (times, placar, competição) em vez de
  // um link com o número cru.
  const matchById = useMemo(() => {
    const map = new Map<string, Match>()
    allMatches.forEach((match) => map.set(match.id, match))
    return map
  }, [allMatches])

  const resolveMatches = (ids: string[]) =>
    ids
      .map((id) => matchById.get(id))
      .filter((match): match is Match => Boolean(match))

  const pinned = resolveMatches(pinnedMatches)
  const reminded = resolveMatches(reminders)
  // IDs que não estão na lista do dia (partida de outro dia, por exemplo):
  // continuam listados como link, para o atalho não sumir.
  const unresolvedPinned = pinnedMatches.filter((id) => !matchById.has(id))
  const unresolvedReminders = reminders.filter((id) => !matchById.has(id))

  const hasAnyFavorite =
    favoriteTeams.length > 0 ||
    pinnedMatches.length > 0 ||
    reminders.length > 0 ||
    favoriteMatches.length > 0

  return (
    <div className="flex flex-col gap-6 pb-6 animate-in fade-in duration-300">
      <PageHeader
        title="Favoritos"
        subtitle="Times, partidas e lembretes salvos"
        eyebrow="Seus salvos"
      />

      {!hasAnyFavorite && !matchesPending && (
        <EmptyState
          icon={Heart}
          title="Nada salvo ainda"
          description="Toque na estrela de um time ou partida para montar sua central aqui."
        />
      )}

      {/* Jogos do dia dos clubes favoritos */}
      {favorites.length > 0 && (
        <section aria-label="Jogos dos seus clubes" className="space-y-2">
          <h2 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">
            <CalendarClock className="h-3.5 w-3.5 text-primary" />
            Jogos dos seus clubes
          </h2>

          {favoritesPending && favoriteMatches.length === 0 ? (
            <div className="space-y-2">
              {Array.from({ length: 2 }).map((_, index) => (
                <MatchCardSkeleton key={index} />
              ))}
            </div>
          ) : favoriteMatches.length > 0 ? (
            <div className="space-y-2">
              {favoriteMatches.map((match) => (
                <MatchCard key={`fav-${match.id}`} match={match} showCompetition />
              ))}
            </div>
          ) : (
            <div className="surface flex items-center gap-3 p-4">
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-muted">
                <Trophy className="h-4 w-4 text-muted-foreground" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-black text-foreground">
                  Nenhum jogo dos seus clubes hoje
                </p>
                <p className="text-[10px] text-muted-foreground">
                  Assim que seus times entrarem em campo, os jogos aparecem aqui.
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Times favoritos */}
      <section aria-label="Times favoritos" className="space-y-2">
        <h2 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">
          <Star className="h-3.5 w-3.5 text-warning" />
          Times favoritos ({favoriteTeams.length})
        </h2>
        {favoriteTeams.length === 0 ? (
          <EmptyState
            icon={Star}
            title="Nenhum time favorito"
            description="Toque na estrela em um time para salvá-lo aqui."
          />
        ) : (
          <div className="grid gap-2">
            {favoriteTeams.map((team) => (
              <TeamCard key={team.id} team={team} />
            ))}
          </div>
        )}
      </section>

      {/* Partidas fixadas */}
      <section aria-label="Partidas fixadas" className="space-y-2">
        <h2 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">
          <Pin className="h-3.5 w-3.5 text-primary" />
          Partidas fixadas ({pinnedMatches.length})
        </h2>
        {pinnedMatches.length === 0 ? (
          <EmptyState
            icon={Pin}
            title="Nenhuma partida fixada"
            description="Fixe partidas para acompanhá-las no topo da lista."
          />
        ) : (
          <div className="space-y-2">
            {pinned.map((match) => (
              <MatchCard key={`pinned-${match.id}`} match={match} showCompetition />
            ))}
            {unresolvedPinned.map((id) => (
              <a
                key={`pinned-raw-${id}`}
                href={`/jogos/${id}`}
                className="block rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold hover:border-primary/40"
              >
                Partida {id} (fora da agenda de hoje)
              </a>
            ))}
          </div>
        )}
      </section>

      {/* Lembretes */}
      <section aria-label="Lembretes" className="space-y-2">
        <h2 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">
          <Bell className="h-3.5 w-3.5 text-primary" />
          Lembretes ({reminders.length})
        </h2>
        {reminders.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="Nenhum lembrete"
            description="Ative lembretes em partidas para ser notificado."
          />
        ) : (
          <div className="space-y-2">
            {reminded.map((match) => (
              <MatchCard key={`reminder-${match.id}`} match={match} showCompetition />
            ))}
            {unresolvedReminders.map((id) => (
              <a
                key={`reminder-raw-${id}`}
                href={`/jogos/${id}`}
                className="block rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold hover:border-primary/40"
              >
                Lembrete: partida {id} (fora da agenda de hoje)
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
