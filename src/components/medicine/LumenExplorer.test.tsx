import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Anatomy3DStudio } from "./Anatomy3DStudio";
import type { LumenFrame } from "./lumenScene";
import type { LumenRoute, PreparedRoute } from "./lumenRoutes";

type Fake = { route: LumenRoute; prepared: PreparedRoute; start: unknown; back: boolean; emit: (s: number, more?: Partial<LumenFrame>) => void; play: ReturnType<typeof vi.fn> };
const { engines, liquid, sound, fill } = vi.hoisted(() => ({ engines: [] as Fake[], liquid: vi.fn(), sound: vi.fn(), fill: vi.fn() }));

// O jsdom não tem WebGL: o motor vira um controle remoto que diz onde a câmera está.
vi.mock("./lumenScene", async () => {
  const { prepareRoute } = await vi.importActual<typeof import("./lumenRoutes")>("./lumenRoutes");
  return {
    lumenScene: (_: unknown, route: LumenRoute, report: (f: LumenFrame) => void, start: unknown, { back = false }: { back?: boolean } = {}) => {
      const prepared = prepareRoute(route, 0.2);
      const play = vi.fn();
      const emit: Fake["emit"] = (s, more) => report({ s, length: prepared.length, stop: prepared.stop, back, done: false, air: 0, beat: 0, labels: [], behind: false, ...more });
      engines.push({ route, prepared, start, back, emit, play });
      return { prepared, play, work: vi.fn(), slow: vi.fn(), names: vi.fn(), pace: vi.fn(), liquid, sound, fill, step: vi.fn(), center: vi.fn(), turn: vi.fn(), choose: vi.fn((name: string) => ({ name, region: prepared.route.regions[0].id })), unpick: vi.fn(), seek: vi.fn(), dispose: vi.fn() };
    },
  };
});

const Where = () => <output data-testid="url">{useLocation().search}</output>;
async function open(search: string) {
  render(
    <MemoryRouter initialEntries={["/medicina/anatomia/3d" + search]}>
      <Routes>
        <Route path="*" element={<><Anatomy3DStudio /><Where /></>} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByLabelText("Posição no caminho", { selector: "input" }, { timeout: 15000 });
  await act(async () => {});
}
const url = () => screen.getByTestId("url").textContent;
const last = () => engines[engines.length - 1];
const goTo = (s: number, more?: Partial<LumenFrame>) => act(async () => last().emit(s, more));

describe("viagem por dentro num caminho só", () => {
  beforeEach(() => {
    engines.length = 0;
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each(["digestao", "via-aerea", "urina", "sangue", "agua"])("%s toca sozinha até o fim, na mesma cena e sem Continuar", async (id) => {
    await open("?lumen=" + id);
    expect(last().play).toHaveBeenLastCalledWith(true);
    const { prepared } = last();
    for (let k = 0; k <= 8; k++) {
      await goTo((prepared.stop * k) / 8);
      expect(screen.queryByRole("button", { name: /continuar/i })).toBeNull();
    }
    expect(engines).toHaveLength(1);
    expect(last().play).toHaveBeenLastCalledWith(true);
    expect(screen.queryByRole("button", { name: /Recomeçar/ })).toBeNull();
    await goTo(prepared.stop, { done: true });
    expect(screen.getByRole("button", { name: /Recomeçar/ })).toBeTruthy();
  });

  it("olhar para trás pausa a viagem", async () => {
    await open("?lumen=via-aerea");
    await goTo(last().prepared.sAt("traqueia", 0.5));
    expect(last().play).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getByRole("button", { name: "Olhar para trás" }));
    await act(async () => {});
    expect(last().play).toHaveBeenLastCalledWith(false);
  });

  it("deixa entrar no pulmão esquerdo no mesmo lugar, sem parar", async () => {
    await open("?lumen=via-aerea");
    const { prepared } = last(),
      s = prepared.sAt("traqueia", 0.9);
    await goTo(s);
    fireEvent.click(screen.getByRole("button", { name: "Esquerdo" }));
    await act(async () => {});
    expect(last().route.id).toMatch(/^via-aerea-esquerda/);
    expect(String(last().start)).toMatch(/^traqueia:0\.9/);
    expect(last().play).toHaveBeenLastCalledWith(true);
    expect(url()).toContain("lumen=via-aerea-esquerda");
  });

  it("mostra na volta o texto da volta", async () => {
    await open("?lumen=via-aerea");
    const { prepared, route } = last();
    const station = route.stations.find((x) => x.back?.title)!;
    await goTo(prepared.sAt(...station.at) + 0.1, { back: true });
    expect(screen.getByRole("heading", { level: 2 }).textContent).toContain(station.back!.title);
  });

  it("explica o que a pessoa toca, para a viagem e continua ao fechar", async () => {
    await open("?lumen=via-aerea");
    await goTo(14, { labels: [{ name: "Epiglote", x: 100, y: 100 }] });
    fireEvent.click(screen.getByRole("button", { name: "O que é: Epiglote" }));
    await act(async () => {});
    expect(last().play).toHaveBeenLastCalledWith(false);
    expect(screen.getByText("Você tocou em", { exact: false })).toBeTruthy();
    expect(screen.getByText("Para que serve")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fechar a explicação" }));
    await act(async () => {});
    expect(last().play).toHaveBeenLastCalledWith(true);
    expect(screen.queryByText("Para que serve")).toBeNull();
  });

  it("mostra no mapa a parte do corpo e abre o mapa grande com todos os trechos", async () => {
    await open("?lumen=via-aerea");
    const { prepared } = last();
    await goTo(prepared.sAt("nasofaringe", 0.5));
    expect(screen.getByRole("button", { name: /Você está em: Nasofaringe\. Cabeça e garganta/ })).toBeTruthy();
    await goTo(prepared.sAt("traqueia", 0.5));
    fireEvent.click(screen.getByRole("button", { name: /Você está em: Traqueia\. Peito e pulmões/ }));
    expect(screen.getByRole("dialog", { name: "Mapa do caminho no corpo" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bronquíolo terminal" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cabeça e garganta" }));
    fireEvent.click(screen.getByRole("button", { name: "Laringe" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("abre os endereços antigos no trecho certo do caminho inteiro", async () => {
    await open("?lumen=rim");
    expect(last().route.id).toBe("urina");
    expect(last().start).toBe("calice-menor");
    cleanup();
    await open("?viagem=ar");
    expect(last().route.id).toBe("via-aerea");
  });
});
