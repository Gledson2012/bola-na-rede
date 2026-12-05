"use client"
import { useEffect, useRef } from "react"
import { useLiveMatches } from "@/lib/queries"
import { useToast } from "@/lib/use-toast"
import { Toast } from "@/components/ui/toast"

export function GoalMonitor() {
  const { data: matches = [] } = useLiveMatches()
  const { message, show } = useToast(5000)
  const prevScores = useRef<Record<string, { home: number | null, away: number | null }>>({})

  useEffect(() => {
    matches.forEach((match) => {
      // Só anuncia gol de partida que está ao vivo: uma correção de placar
      // depois do apito final não é um gol novo.
      if (match.status !== "live") {
        delete prevScores.current[match.id]
        return
      }

      const prev = prevScores.current[match.id]
      if (prev && (prev.home !== match.homeScore || prev.away !== match.awayScore)) {
        show(`⚽ GOL! ${match.homeTeam.shortName} ${match.homeScore} - ${match.awayScore} ${match.awayTeam.shortName}`)
      }
      prevScores.current[match.id] = { home: match.homeScore, away: match.awayScore }
    })

    // Descarta partidas que saíram da lista para o mapa não crescer sem limite.
    const currentIds = new Set(matches.map((match) => match.id))
    for (const id of Object.keys(prevScores.current)) {
      if (!currentIds.has(id)) delete prevScores.current[id]
    }
  }, [matches, show])

  return message ? <Toast>{message}</Toast> : null
}
