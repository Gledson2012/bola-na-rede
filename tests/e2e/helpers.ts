import type { Page } from "@playwright/test"

/**
 * Navega para a rota e espera a hidratação do React terminar.
 *
 * Interagir antes da hidratação perde o evento: um `select` controlado, por
 * exemplo, volta ao estado inicial do servidor e a mudança "não acontece".
 * O app marca o fim da hidratação com `data-app-ready` no `<html>`
 * (components/providers/Providers.tsx).
 */
export async function gotoApp(page: Page, path: string): Promise<void> {
  await page.goto(path)
  await page.waitForLoadState("domcontentloaded")
  await page.waitForSelector("html[data-app-ready]", { state: "attached" })
}
