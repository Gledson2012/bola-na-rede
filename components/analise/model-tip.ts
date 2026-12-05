import { percent } from "@/lib/utils"
import type { MatchAnalysis } from "@/lib/prediction"

/**
 * Palpite do modelo em linguagem simples — só apresentação.
 *
 * Não muda nenhum cálculo: lê `probabilities`, `topScores`,
 * `expectedGoals` e `sample` que a API / lib/prediction já devolve e
 * transforma em frase. Não inventa odds reais: a API não fornece odds
 * de casas de apostas, só a odd justa do modelo.
 */

export type BestOutcomeKind = "home" | "draw" | "away"

export interface BestOutcome {
  kind: BestOutcomeKind
  /** "vitória do X", "empate" ou "vitória do Y" */
  label: string
  value: number
}

export function bestOutcome(analysis: MatchAnalysis): BestOutcome {
  const probabilities = analysis.live?.probabilities ?? analysis.probabilities
  if (probabilities.home >= probabilities.draw && probabilities.home >= probabilities.away) {
    return { kind: "home", label: `vitória do ${analysis.home.name}`, value: probabilities.home }
  }
  if (probabilities.away >= probabilities.home && probabilities.away >= probabilities.draw) {
    return { kind: "away", label: `vitória do ${analysis.away.name}`, value: probabilities.away }
  }
  return { kind: "draw", label: "empate", value: probabilities.draw }
}

/** "1-1" -> "1 x 1" */
export function formatScore(score: string): string {
  return score.replace("-", " x ")
}

function formatGoals(value: number): string {
  return value.toFixed(1).replace(".", ",")
}

export interface ModelTip {
  /** Ex.: "vitória do New England, 45% — placar mais provável 1 x 1" */
  headline: string
  /** Ex.: "O New England deve marcar cerca de 1,7 gol(s)..." */
  why: string
}

/**
 * Frase do palpite + explicação simples. Retorna null quando o modelo
 * não tem dados suficientes (available=false): nesses casos não há
 * palpite — as probabilidades ficam só na média (33% para cada resultado).
 */
export function modelTip(analysis: MatchAnalysis): ModelTip | null {
  if (!analysis.available) return null

  const best = bestOutcome(analysis)
  const topScore = analysis.topScores[0]
  const headline =
    `${best.label}, ${percent(best.value)}` +
    (topScore ? ` — placar mais provável ${formatScore(topScore.score)}` : "")

  const { home, away } = analysis.expectedGoals
  const homeGoals = formatGoals(home)
  const awayGoals = formatGoals(away)
  let why: string
  if (best.kind === "draw") {
    why = `Os dois times devem marcar parecido — cerca de ${homeGoals} gol(s) para o ${analysis.home.shortName} e ${awayGoals} para o ${analysis.away.shortName} — por isso o empate é o resultado mais provável do modelo.`
  } else if (best.kind === "home") {
    why = `O ${analysis.home.shortName} deve marcar cerca de ${homeGoals} gol(s), contra ${awayGoals} do ${analysis.away.shortName} — por isso o modelo vê mais chance de vitória em casa.`
  } else {
    why = `O ${analysis.away.shortName} deve marcar cerca de ${awayGoals} gol(s), contra ${homeGoals} do ${analysis.home.shortName} — por isso o modelo vê mais chance de vitória fora de casa.`
  }

  const { homePlayed, awayPlayed } = analysis.sample
  if (homePlayed > 0 || awayPlayed > 0) {
    why += ` Base: ${homePlayed} jogo(s) do ${analysis.home.shortName} e ${awayPlayed} do ${analysis.away.shortName} na tabela.`
  }
  if (analysis.confidence === "baixa") {
    why += " Amostra pequena: a estimativa é menos firme."
  }

  return { headline, why }
}

/**
 * As 3 dicas mais fortes do dia: só partidas com dados suficientes,
 * ainda não encerradas, ordenadas pela maior probabilidade do palpite.
 * Se nenhuma tiver confiança alta, usa as disponíveis com maior
 * probabilidade, para a seção não ficar vazia.
 */
export function topTips(matches: MatchAnalysis[], count = 3): MatchAnalysis[] {
  const playable = matches.filter(
    (match) => match.available && match.status !== "finished"
  )
  const byStrength = (a: MatchAnalysis, b: MatchAnalysis) =>
    bestOutcome(b).value - bestOutcome(a).value ||
    b.confidenceScore - a.confidenceScore

  const strong = playable
    .filter((match) => match.confidenceScore >= 0.7)
    .sort(byStrength)
    .slice(0, count)
  if (strong.length > 0) return strong

  return [...playable].sort(byStrength).slice(0, count)
}
