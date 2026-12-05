"use client"

import { useState, useMemo, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ErrorBoundary, ErrorFallback } from "@/components/ErrorBoundary"
import { LeagueTableSkeleton } from "@/components/Skeleton"
import { LeagueTable } from "@/components/futebol/LeagueTable"
import { TableStats } from "@/components/futebol/TableStats"
import { TopScorers } from "@/components/futebol/TopScorers"
import { useCompetitions, useCompetitionTable, useTopScorers } from "@/lib/queries"
import { ALL_COMPETITIONS, getCompetitionMeta } from "@/lib/competitions"
import { Trophy, RefreshCw, Search, X, Medal } from "lucide-react"
import { cn } from "@/lib/utils"
import { PageHeader } from "@/components/ui/page-header"
import { FilterChip } from "@/components/ui/filter-chip"
import { EmptyState } from "@/components/ui/empty-state"
import type { Standing, TopScorer } from "@/types"

type RegionFilter = "all" | "Brasil" | "Europa" | "América do Sul" | "América do Norte"

const REGION_TABS: Array<{
  value: RegionFilter
  label: string
  flag: string
}> = [
  { value: "all", label: "Todas", flag: "🌐" },
  { value: "Brasil", label: "Brasil", flag: "🇧🇷" },
  { value: "Europa", label: "Europa", flag: "🇪🇺" },
  { value: "América do Sul", label: "América do Sul", flag: "🌎" },
  { value: "América do Norte", label: "América do Norte", flag: "🇲🇽" },
]

interface ClassificacaoClientProps {
  /** Liga escolhida na URL pelo servidor (ponto de partida do seletor). */
  initialLeagueId: string
  /** Tabela e artilharia já carregadas no servidor para essa liga. */
  initialStandings?: Standing[]
  initialScorers?: TopScorer[]
}

function ClassificacaoContent({
  initialLeagueId,
  initialStandings,
  initialScorers,
}: ClassificacaoClientProps) {
  const searchParams = useSearchParams()
  const router = useRouter()
  const leagueParam = searchParams.get("league")

  const { refetch: refetchComps } = useCompetitions()

  // Só aceita ligas conhecidas: "?league=lixo" geraria uma requisição inválida
  // à API e um título de fallback sem sentido.
  const isKnownLeague = (value: string | null): value is string =>
    !!value && ALL_COMPETITIONS.some((competition) => competition.id === value)

  const [selectedCompetitionId, setSelectedCompetitionId] = useState<string>(() =>
    isKnownLeague(leagueParam) ? leagueParam : initialLeagueId
  )
  const [lastLeagueParam, setLastLeagueParam] = useState<string | null>(
    leagueParam
  )
  const [selectedRegion, setSelectedRegion] = useState<RegionFilter>("all")
  const [tableSearch, setTableSearch] = useState("")

  // Sincroniza com a URL sem efeito: quando o Header navega para
  // /classificacao?league=X, o parâmetro muda e o estado acompanha no mesmo
  // render. Cliques locais continuam respondendo na hora.
  if (leagueParam !== lastLeagueParam) {
    setLastLeagueParam(leagueParam)
    if (isKnownLeague(leagueParam)) {
      setSelectedCompetitionId(leagueParam)
    }
  }

  const selectCompetition = (competitionId: string) => {
    setSelectedCompetitionId(competitionId)
    router.replace(`/classificacao?league=${encodeURIComponent(competitionId)}`, {
      scroll: false,
    })
  }

  const activeCompId = selectedCompetitionId
  const compMeta = useMemo(() => getCompetitionMeta(activeCompId), [activeCompId])

  const {
    data: standings = [],
    // `isPending` (e não `isLoading`): no SSR não há fetch em andamento, então
    // `isLoading` já chega `false` e a tela mostrava "Tabela não disponível"
    // antes do dado existir. `isPending` cobre o estado sem dados.
    isPending: tableLoading,
    error,
    refetch: refetchTable,
    isRefetching,
    // O dado do servidor só vale para a liga que ele buscou: trocar de chip
    // descarta o initial data e cai no estado normal (skeleton → busca).
  } = useCompetitionTable(
    activeCompId,
    activeCompId === initialLeagueId ? initialStandings : undefined
  )

  const {
    data: scorers = [],
    isPending: scorersPending,
    refetch: refetchScorers,
  } = useTopScorers(
    activeCompId,
    10,
    activeCompId === initialLeagueId ? initialScorers : undefined
  )

  const [view, setView] = useState<"tabela" | "artilharia">("tabela")

  // A artilharia só existe para um subconjunto das ligas do catálogo; a aba
  // aparece apenas quando a fonte respondeu com goleiros (ou ainda está
  // carregando, para o seletor não piscar sem ela).
  const hasScorers = scorers.length > 0 || scorersPending
  const scorersLoading = scorersPending && scorers.length === 0
  const activeView = view === "artilharia" && !hasScorers ? "tabela" : view

  // Filter competitions by region tab
  const filteredCompetitions = useMemo(() => {
    if (selectedRegion === "all") return ALL_COMPETITIONS
    if (selectedRegion === "Brasil") return ALL_COMPETITIONS.filter((c) => c.country === "Brasil")
    return ALL_COMPETITIONS.filter((c) => c.continent === selectedRegion)
  }, [selectedRegion])

  const regionCounts = useMemo(
    () => ({
      all: ALL_COMPETITIONS.length,
      brasil: ALL_COMPETITIONS.filter((c) => c.country === "Brasil").length,
      europa: ALL_COMPETITIONS.filter((c) => c.continent === "Europa").length,
      americaSul: ALL_COMPETITIONS.filter((c) => c.continent === "América do Sul").length,
      americaNorte: ALL_COMPETITIONS.filter((c) => c.continent === "América do Norte").length,
    }),
    []
  )

  const regionCountByFilter = useMemo(() => {
    const counts: Record<RegionFilter, number> = {
      all: regionCounts.all,
      Brasil: regionCounts.brasil,
      Europa: regionCounts.europa,
      "América do Sul": regionCounts.americaSul,
      "América do Norte": regionCounts.americaNorte,
    }
    return counts
  }, [regionCounts])

  const handleRefresh = () => {
    refetchTable()
    refetchComps()
    refetchScorers()
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      <PageHeader
        eyebrow="Classificação"
        title={
          <span className="flex items-center gap-2">
            <span className="text-2xl leading-none">{compMeta.flag}</span>
            <span className="truncate">{compMeta.name}</span>
          </span>
        }
        subtitle={`${compMeta.country} · ${compMeta.continent}`}
        action={
          <button
            onClick={handleRefresh}
            disabled={isRefetching}
            className="press flex h-9 w-9 items-center justify-center rounded-full border border-border/80 bg-card text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
            title="Atualizar classificação"
            aria-label="Atualizar classificação"
          >
            <RefreshCw className={cn("h-4 w-4", isRefetching && "animate-spin")} />
          </button>
        }
      />

      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide">
        {REGION_TABS.map((tab) => (
          <FilterChip
            key={tab.value}
            active={selectedRegion === tab.value}
            onClick={() => setSelectedRegion(tab.value)}
            count={regionCountByFilter[tab.value]}
          >
            <span>{tab.flag}</span>
            <span>{tab.label}</span>
          </FilterChip>
        ))}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide">
        {filteredCompetitions.map((c) => (
          <FilterChip
            key={c.id}
            active={c.id === activeCompId}
            onClick={() => {
              selectCompetition(c.id)
              setTableSearch("")
            }}
          >
            <span>{c.flag}</span>
            <span>{c.shortName}</span>
          </FilterChip>
        ))}
      </div>

      {hasScorers && (
        <div
          role="tablist"
          aria-label="Visão da competição"
          className="flex items-center gap-1 rounded-3xl border border-border/70 bg-background/90 p-1 text-[11px] font-bold shadow-card"
        >
          <button
            role="tab"
            aria-selected={activeView === "tabela"}
            aria-controls="view-tabela"
            id="view-btn-tabela"
            onClick={() => setView("tabela")}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 transition-all",
              activeView === "tabela"
                ? "bg-card text-foreground shadow-sm ring-1 ring-border/70"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Trophy className="h-3.5 w-3.5" />
            <span>Tabela</span>
          </button>
          <button
            role="tab"
            aria-selected={activeView === "artilharia"}
            aria-controls="view-artilharia"
            id="view-btn-artilharia"
            onClick={() => setView("artilharia")}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 transition-all",
              activeView === "artilharia"
                ? "bg-card text-foreground shadow-sm ring-1 ring-border/70"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Medal className="h-3.5 w-3.5" />
            <span>Artilharia</span>
          </button>
        </div>
      )}

      {activeView === "artilharia" ? (
        <div id="view-artilharia" role="tabpanel" aria-labelledby="view-btn-artilharia">
          {scorersLoading && scorers.length === 0 ? (
            <div className="surface space-y-3 p-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="h-6 w-6 animate-pulse rounded-lg bg-muted" />
                  <div className="h-9 w-9 animate-pulse rounded-full bg-muted" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
                    <div className="h-2.5 w-1/3 animate-pulse rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : scorers.length > 0 ? (
            <TopScorers
              scorers={scorers}
              flag={compMeta.flag}
              competitionName={compMeta.shortName}
            />
          ) : (
            <EmptyState
              icon={Medal}
              title="Artilharia indisponível"
              description={`A fonte não publica o ranking de goleiros de ${compMeta.name} no momento.`}
            />
          )}
        </div>
      ) : (
        <>
          {standings.length > 0 && <TableStats standings={standings} />}

          {standings.length > 0 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Filtrar clube na tabela"
                aria-label="Filtrar clube na tabela"
                className="h-11 w-full rounded-3xl border border-border/80 bg-card pl-10 pr-10 text-[12px] font-medium shadow-card outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:shadow-lift"
              />
              {tableSearch && (
                <button
                  onClick={() => setTableSearch("")}
                  className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Limpar filtro"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {error && standings.length === 0 ? (
            <EmptyState
              icon={Trophy}
              tone="error"
              title={`Erro ao carregar ${compMeta.name}`}
              description="Não foi possível buscar a classificação agora."
              action={
                <button
                  onClick={() => refetchTable()}
                  className="press rounded-full bg-primary px-4 py-2 text-[11px] font-black text-primary-foreground"
                >
                  Tentar novamente
                </button>
              }
            />
          ) : tableLoading ? (
            <LeagueTableSkeleton />
          ) : standings.length > 0 ? (
            <LeagueTable
              standings={standings}
              competitionId={activeCompId}
              filterText={tableSearch}
            />
          ) : (
            <EmptyState
              icon={Trophy}
              title="Tabela não disponível"
              description="A classificação desta competição não está disponível no momento."
            />
          )}
        </>
      )}
    </div>
  )
}

export default function ClassificacaoClient(props: ClassificacaoClientProps) {
  const router = useRouter()
  return (
    <ErrorBoundary fallback={(reset) => (<ErrorFallback message="Erro ao carregar classificação" onRetry={() => { reset(); router.refresh() }} />)}>
      <Suspense fallback={<LeagueTableSkeleton />}>
        <ClassificacaoContent {...props} />
      </Suspense>
    </ErrorBoundary>
  )
}
