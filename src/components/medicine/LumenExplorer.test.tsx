import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Anatomy3DStudio } from "./Anatomy3DStudio";
import type { LumenFrame } from "./lumenScene";
import type { LumenRoute, PreparedRoute } from "./lumenRoutes";

type Fake = { route: LumenRoute; prepared: PreparedRoute; reverse: boolean; emit: (s: number) => void; play: ReturnType<typeof vi.fn> };
const { engines } = vi.hoisted(() => ({ engines: [] as Fake[] }));

// O jsdom não tem WebGL: o motor vira um controle remoto que diz onde a câmera está.
vi.mock("./lumenScene", async () => {
  const { prepareRoute, travelOf } = await vi.importActual<typeof import("./lumenRoutes")>("./lumenRoutes");
  return {
    lumenScene: (_: unknown, route: LumenRoute, onFrame: (f: LumenFrame) => void, start: string | number | undefined, { reverse }: { reverse: boolean }) => {
      const prepared = prepareRoute(route, 0.2);
      const travel = travelOf(prepared, start, reverse);
      const emit = (s: number) => onFrame({ s, length: prepared.length, stop: prepared.stop, breath: 0, beat: 0, swallow: 0, reverse, floor: travel.floor, labels: [] });
      const play = vi.fn();
      engines.push({ route, prepared, reverse, emit, play });
      queueMicrotask(() => emit(travel.from));
      return { prepared, play, work: vi.fn(), slow: vi.fn(), names: vi.fn(), pace: vi.fn(), step: vi.fn(), center: vi.fn(), seek: vi.fn(), dispose: vi.fn() };
    },
  };
});

const Where = () => <output data-testid="url">{useLocation().search}</output>;
async function open(search: string) {
  render(
    <MemoryRouter initialEntries={["/medicina/anatomia/3d" + search]}>
      <Routes>
        <Route
          path="*"
          element={
            <>
              <Anatomy3DStudio />
              <Where />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByLabelText(/Posição (na viagem|no trajeto)/, { selector: "input" });
  await act(async () => {});
}
const url = () => screen.getByTestId("url").textContent;
const last = () => engines[engines.length - 1];
const finish = () => act(async () => last().emit(last().reverse ? 0 : last().prepared.stop));

describe("viagem por dentro num caminho só", () => {
  beforeEach(() => {
    engines.length = 0;
    localStorage.clear();
  });
  afterEach(cleanup);

  it.each(["ar", "alimento", "sangue", "agua"])("percorre %s até o fim sem parar entre os trechos", async (id) => {
    await open(`?viagem=${id}`);
    for (let guard = 0; guard < 12 && !screen.queryByText("Fim da viagem"); guard++) {
      const before = engines.length;
      await finish();
      // Ou começou o trecho seguinte, ou a viagem acabou.
      expect(engines.length > before || !!screen.queryByText("Fim da viagem")).toBe(true);
    }
    expect(screen.getByText("Fim da viagem")).toBeTruthy();
  });

  it("com a caixinha marcada, para na explicação e só segue no Continuar", async () => {
    localStorage.setItem("flora.lumen.paradas", "1");
    await open("?viagem=ar");
    expect(last().play).toHaveBeenLastCalledWith(false);
    fireEvent.click(screen.getByRole("button", { name: /Continuar/ }));
    expect(last().play).toHaveBeenLastCalledWith(true);
    const { prepared, route } = last();
    await act(async () => last().emit(prepared.sAt(...route.stations[1].at) + 0.1));
    expect(last().play).toHaveBeenLastCalledWith(false);
  });

  it("troca nariz por boca no mesmo trecho e guarda a escolha até a volta", async () => {
    await open("?viagem=ar");
    fireEvent.click(screen.getByRole("button", { name: "Boca" }));
    await act(async () => {});
    expect(last().route.id).toBe("via-aerea-boca");
    expect(url()).toContain("via=via-aerea-boca");
    for (let i = 0; i < 3; i++) await finish();
    expect(last().route.id).toBe("via-aerea-boca");
    expect(last().reverse).toBe(true);
  });
});
