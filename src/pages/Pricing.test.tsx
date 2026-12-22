import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import Pricing from "./Pricing";

describe("Pricing", () => {
  afterEach(cleanup);

  it("mostra os acentos e não promete o que não existe", () => {
    render(<MemoryRouter><Pricing /></MemoryRouter>);
    const text = document.body.textContent ?? "";
    expect(text).toContain("Comece grátis");
    expect(text).not.toMatch(/\\u[0-9a-f]{4}/i);
    expect(text).not.toMatch(/Stripe|GPT|Mentoria|Aulão|ilimitad|Mais escolhido/i);
  });

  it("só o plano grátis pode ser escolhido", () => {
    render(<MemoryRouter><Pricing /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Começar grátis" }).getAttribute("href")).toBe("/auth");
    const soon = screen.getAllByRole<HTMLButtonElement>("button", { name: "Em breve" });
    expect(soon).toHaveLength(2);
    expect(soon.every((b) => b.disabled)).toBe(true);
  });
});
