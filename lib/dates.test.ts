import { describe, expect, it } from "vitest"
import {
  APP_TIME_ZONE,
  calendarDateOfIso,
  isCalendarDate,
  shiftDate,
  todayInTimeZone,
} from "@/lib/dates"

describe("todayInTimeZone", () => {
  it("usa o fuso de Brasília, não UTC", () => {
    // 01:30 UTC do dia 23 ainda é 22:30 do dia 22 em Brasília.
    expect(APP_TIME_ZONE).toBe("America/Sao_Paulo")
    expect(todayInTimeZone(new Date("2026-10-23T01:30:00.000Z"))).toBe(
      "2026-10-22"
    )
  })

  it("vira o dia à meia-noite de Brasília", () => {
    expect(todayInTimeZone(new Date("2026-10-23T02:59:59.000Z"))).toBe(
      "2026-10-22"
    )
    expect(todayInTimeZone(new Date("2026-10-23T03:00:00.000Z"))).toBe(
      "2026-10-23"
    )
  })

  it("formata com dois dígitos", () => {
    expect(todayInTimeZone(new Date("2026-01-05T15:00:00.000Z"))).toBe(
      "2026-01-05"
    )
  })
})

describe("shiftDate", () => {
  it("avança e recua dias", () => {
    expect(shiftDate("2026-03-01", 1)).toBe("2026-03-02")
    expect(shiftDate("2026-01-01", -1)).toBe("2025-12-31")
  })

  it("atravessa anos bissextos", () => {
    expect(shiftDate("2028-02-28", 1)).toBe("2028-02-29")
    expect(shiftDate("2028-02-29", 1)).toBe("2028-03-01")
  })
})

describe("isCalendarDate", () => {
  it("aceita datas que existem de fato", () => {
    expect(isCalendarDate("2026-02-28")).toBe(true)
    expect(isCalendarDate("2028-02-29")).toBe(true)
    expect(isCalendarDate("2026-12-31")).toBe(true)
  })

  it("recusa datas que o Date avançaria para outro mês", () => {
    expect(isCalendarDate("2026-02-31")).toBe(false)
    expect(isCalendarDate("2026-04-31")).toBe(false)
    expect(isCalendarDate("2026-13-01")).toBe(false)
    expect(isCalendarDate("2026-00-10")).toBe(false)
  })

  it("recusa formato inválido em vez de adivinhar", () => {
    expect(isCalendarDate("2026-2-3")).toBe(false)
    expect(isCalendarDate("2026-02-03T15:00:00.000Z")).toBe(false)
    expect(isCalendarDate("03/02/2026")).toBe(false)
    expect(isCalendarDate("")).toBe(false)
  })
})

describe("calendarDateOfIso", () => {
  it("extrai o dia da parte da data", () => {
    expect(calendarDateOfIso("2026-11-17T21:00:00.000Z")).toBe("2026-11-17")
  })

  it("não aceita data inexistente disfarçada de ISO", () => {
    expect(calendarDateOfIso("2026-02-31T21:00:00.000Z")).toBeNull()
  })

  it("devolve null para string inválida", () => {
    expect(calendarDateOfIso("hoje")).toBeNull()
    expect(calendarDateOfIso("")).toBeNull()
  })
})