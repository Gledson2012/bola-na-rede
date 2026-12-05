// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { PlayerAvatar } from "./PlayerAvatar"

afterEach(cleanup)

describe("PlayerAvatar", () => {
  it("mostra a inicial em gradiente quando a API não envia foto", () => {
    render(<PlayerAvatar name="Pedro" />)
    expect(screen.getByLabelText("Foto de Pedro indisponível")).toBeInTheDocument()
    expect(screen.getByText("P")).toBeInTheDocument()
    expect(screen.queryByRole("img", { name: "Foto de Pedro" })).not.toBeInTheDocument()
  })

  it("mostra o número da camisa como selo no avatar sem foto", () => {
    render(<PlayerAvatar name="Pedro" number={9} />)
    expect(screen.getByLabelText("Camisa 9")).toHaveTextContent("9")
  })

  it("mostra a foto real quando a API envia", () => {
    render(<PlayerAvatar name="Pedro" photo="https://exemplo.test/pedro.png" number={9} />)
    expect(screen.getByRole("img", { name: "Foto de Pedro" })).toHaveAttribute(
      "src",
      "https://exemplo.test/pedro.png"
    )
  })

  it("volta para a inicial se a foto falhar ao carregar", () => {
    render(<PlayerAvatar name="Pedro" photo="https://exemplo.test/quebrada.png" />)
    fireEvent.error(screen.getByRole("img", { name: "Foto de Pedro" }))
    expect(screen.getByLabelText("Foto de Pedro indisponível")).toBeInTheDocument()
    expect(screen.getByText("P")).toBeInTheDocument()
  })
})
