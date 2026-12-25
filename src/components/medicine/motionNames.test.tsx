import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NamesSwitch, PinLayer, type NamesMode } from "./MotionScenes";

const pin = (index: number, left: boolean) => ({ id: index, key: "p" + index, index, x: 0.4, y: 0.3, row: 0.3, left, narrow: false });
const pick = vi.fn();
function Scene() {
  const [mode, setMode] = useState<NamesMode>("all");
  return (
    <div>
      <NamesSwitch mode={mode} onMode={setMode} />
      {mode !== "off" && <PinLayer key={mode} hide={mode === "quiz"} pins={[pin(0, true), pin(1, false)]} names={["Aorta", "Átrio direito"]} selected={0} onPick={pick} layout="" near={false} />}
    </div>
  );
}

describe("nomes no Em movimento", () => {
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, right: 800, bottom: 900, width: 800, height: 900, x: 0, y: 0, toJSON: () => "" });
    pick.mockClear();
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it("mostra, testa e esconde, cada um com o seu botão", () => {
    render(<Scene />);
    fireEvent.click(screen.getByText("Aorta"));
    expect(pick).toHaveBeenCalledWith(0);
    fireEvent.click(screen.getByRole("button", { name: "Testar" }));
    expect(screen.queryByText("Aorta")).toBeNull();
    expect(screen.getAllByText("?")).toHaveLength(2);
    // Nada na etiqueta escondida entrega a resposta, nem para leitor de tela.
    expect(document.querySelector(".mv-pins")!.innerHTML).not.toMatch(/Aorta|Átrio|aria-pressed/);
    fireEvent.click(screen.getAllByText("?")[1]);
    expect(screen.getByText("Átrio direito")).toBeTruthy();
    expect(screen.getAllByText("?")).toHaveLength(1);
    expect(pick).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText("Átrio direito", { selector: ".mv-pins button" }));
    expect(screen.getAllByText("?")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Sem nomes" }));
    expect(document.querySelector(".mv-pins")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Nomes" }));
    expect(screen.getByText("Aorta")).toBeTruthy();
  });

  it("no celular, a mesma escolha numa lista", () => {
    render(<Scene />);
    fireEvent.change(screen.getByRole("combobox", { name: "Nomes na cena" }), { target: { value: "quiz" } });
    expect(screen.getAllByText("?")).toHaveLength(2);
  });
});
