/**
 * Datas de calendário no fuso do aplicativo.
 *
 * A API expõe datas por dia (`/matches?date=YYYY-MM-DD`) e o app monta janelas
 * de histórico e de backtest a partir de "hoje". Usar `Date#toISOString()`
 * (UTC) fazia o dia virar às 21h de Brasília: no fim da noite a janela pulava
 * um dia, a rodada em andamento ficava de fora e o backtest deslocava.
 *
 * `shiftDate` continua sendo aritmética pura de calendário (`YYYY-MM-DD`), sem
 * fuso: somar dias a uma data já normalizada não depende de horário local.
 */

/** Fuso usado para decidir a que dia pertence uma partida. */
export const APP_TIME_ZONE = "America/Sao_Paulo"

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

/** Data de calendário (`YYYY-MM-DD`) de `now` no fuso do app. */
export function todayInTimeZone(now: Date = new Date()): string {
  const parts = dateFormatter.formatToParts(now)
  const value = (type: "year" | "month" | "day") =>
    parts.find((part) => part.type === type)?.value ?? ""

  return `${value("year")}-${value("month")}-${value("day")}`
}

/** Soma `days` a uma data `YYYY-MM-DD`, atravessando meses e anos. */
export function shiftDate(date: string, days: number): string {
  const shifted = new Date(`${date}T00:00:00.000Z`)
  shifted.setUTCDate(shifted.getUTCDate() + days)
  return shifted.toISOString().slice(0, 10)
}

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/**
 * Valida uma data `YYYY-MM-DD` de calendário real.
 *
 * `new Date("2026-02-31")` não lança: vira 03/03. Se a data for aceita como
 * string por um regex mas não existir, ela contaminaria o histórico e o
 * backtest (a partida apareceria em um dia errado) em silêncio.
 */
export function isCalendarDate(value: string): boolean {
  const match = CALENDAR_DATE.exec(value)
  if (!match) return false

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

/**
 * Data de calendário (`YYYY-MM-DD`) de um instante ISO, sem passar pelo fuso
 * local do processo.
 *
 * `iso.slice(0, 10)` daria o dia errado para datas finitas fora do range do
 * calendário (ex.: "2026-02-31T..."), por isso valida antes de devolver.
 */
export function calendarDateOfIso(iso: string): string | null {
  const candidate = iso.slice(0, 10)
  return isCalendarDate(candidate) ? candidate : null
}

const KICKOFF = /^(\d{1,2}):(\d{2})$/

/**
 * Normaliza um kickoff ("HH:MM") em horas/minutos UTC.
 *
 * Kickoff ausente, vazio ou fora do formato cai para 12:00: um horário de
 * partida em dia a meio (meio-dia) não é confundido com meia-noite, que
 * leitura de calendário atribuiria ao início do dia.
 */
export function normalizeKickoff(kickoff?: string): { hours: number; minutes: number } {
  const match = kickoff ? KICKOFF.exec(kickoff.trim()) : null
  if (!match) return { hours: 12, minutes: 0 }

  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return { hours: 12, minutes: 0 }

  return { hours, minutes }
}

/** Junta data "YYYY-MM-DD" com horário "HH:MM" no instante UTC. */
export function combineDateAndKickoff(date: string, kickoff?: string): string {
  const [year, month, day] = date.split("-").map(Number)
  const { hours, minutes } = normalizeKickoff(kickoff)
  const matchDate = new Date(Date.UTC(year, month - 1, day))
  matchDate.setUTCHours(hours, minutes, 0, 0)
  return matchDate.toISOString()
}

/**
 * Data fabricada com "hoje" no fuso do app, com o horário do kickoff.
 *
 * Não é um calendário confiável (a API não informou o dia), mas é ao menos o
 * dia local correto: usar `new Date()` em UTC deslocava para o dia seguinte
 * depois das 21h (no fuso de Brasília) e a partida ficava "amanhã".
 */
export function fabricateTodayDate(kickoff?: string): string {
  const [year, month, day] = todayInTimeZone().split("-").map(Number)
  const { hours, minutes } = normalizeKickoff(kickoff)
  const matchDate = new Date(Date.UTC(year, month - 1, day))
  matchDate.setUTCHours(hours, minutes, 0, 0)
  return matchDate.toISOString()
}
