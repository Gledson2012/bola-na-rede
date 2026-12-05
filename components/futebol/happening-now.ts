import { eventKind, localizeEventDetail, localizeEventType, type MatchEventKind } from "@/lib/pt-br"
import type { Match, MatchDetail, MatchEvent } from "@/types"

/**
 * "Acontecendo agora": lances reais da API em frases curtas.
 *
 * A fonte só devolve o que aconteceu (gol, cartão, substituição, ...),
 * com minuto, jogador e time — nada aqui é inventado: sem placar no
 * momento do lance (a API não envia), o placar exibido ao lado é o
 * placar atual da partida.
 */

export interface HappeningNowItem {
  id: string
  matchId: string
  matchLabel: string
  competition: string
  minute: number | null
  kind: MatchEventKind
  text: string
  homeScore: number | null
  awayScore: number | null
  status: Match["status"]
}

function teamLabel(event: MatchEvent): string | null {
  return event.team?.shortName || event.team?.name || null
}

/** Lance em uma frase curta, em pt-BR. Ex.: "Gol do Pedro!" */
export function formatEventSentence(event: MatchEvent): string {
  const kind = eventKind(event.type)
  const team = teamLabel(event)
  const player = event.player?.trim() || null
  const normalized = (event.type ?? "").toLowerCase()
  const detail = localizeEventDetail(event.detail, event.type)

  switch (kind) {
    case "goal": {
      if (normalized.includes("penalty")) {
        if (player) return `Gol de pênalti do ${player}!`
        return team ? `Gol de pênalti do ${team}!` : "Gol de pênalti!"
      }
      if (player) return `Gol do ${player}!`
      return team ? `Gol do ${team}!` : "Gol!"
    }
    case "ownGoal":
      if (player) return `Gol contra de ${player}!`
      return team ? `Gol contra do ${team}!` : "Gol contra!"
    case "red":
      if (player) return `Cartão vermelho para ${player}${team ? ` (${team})` : ""}`
      return team ? `Cartão vermelho para o ${team}` : "Cartão vermelho!"
    case "yellow":
      if (player) return `Cartão amarelo para ${player}${team ? ` (${team})` : ""}`
      return team ? `Cartão amarelo para o ${team}` : "Cartão amarelo!"
    case "sub":
      if (player) return `Entra ${player}${team ? ` no ${team}` : ""}`
      return team ? `Substituição no ${team}` : "Substituição"
    default: {
      const label = localizeEventType(event.type) || "Lance"
      const parts = [label]
      if (player) parts.push(`— ${player}`)
      if (team) parts.push(`(${team})`)
      const sentence = parts.join(" ")
      return detail ? `${sentence} · ${detail}` : sentence
    }
  }
}

/**
 * Só lances que valem mostrar no feed: gol, cartão e substituição, mais
 * os "outros" de destaque (pênalti perdido/defendido, decisão do VAR).
 * "Início do jogo", "Intervalo" e "Fim de jogo" ficam fora — são
 * marcadores, não lances.
 */
function isNotableEvent(event: MatchEvent): boolean {
  const kind = eventKind(event.type)
  if (kind !== "other") return true
  const normalized = (event.type ?? "").toLowerCase()
  return normalized.includes("penalty") || normalized.includes("var")
}

/**
 * Junta os eventos de várias partidas, do lance mais recente para o mais
 * antigo (pelo minuto), limitado a `limit` itens. Eventos sem minuto vão
 * para o fim da lista.
 */
export function buildHappeningNowItems(
  details: MatchDetail[],
  limit = 8
): HappeningNowItem[] {
  const items: HappeningNowItem[] = []

  for (const detail of details) {
    for (const event of detail.events ?? []) {
      if (!isNotableEvent(event)) continue
      items.push({
        id: event.id,
        matchId: detail.id,
        matchLabel: `${detail.homeTeam.shortName} x ${detail.awayTeam.shortName}`,
        competition: detail.competition,
        minute: event.minute,
        kind: eventKind(event.type),
        text: formatEventSentence(event),
        homeScore: detail.homeScore,
        awayScore: detail.awayScore,
        status: detail.status,
      })
    }
  }

  // `Array.sort` é estável: minutos iguais mantêm a ordem de chegada.
  items.sort((a, b) => (b.minute ?? -1) - (a.minute ?? -1))
  return items.slice(0, limit)
}
