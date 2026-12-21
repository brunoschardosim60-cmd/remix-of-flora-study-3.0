import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GuidedStudy, type PickHandler } from "./GuidedStudy";
import { guidedRoutes } from "./guidedRoutes";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "test" } }) }));

function openRoute() {
  const pick = { current: null as PickHandler };
  const show = vi.fn();
  const view = render(
    <GuidedStudy
      route={guidedRoutes.heart!}
      specimen="heart"
      pick={pick}
      show={show}
      close={vi.fn()}
      change={vi.fn()}
    />,
  );
  return { pick, show, ...view };
}
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

afterEach(() => {
  cleanup();
  localStorage.removeItem("flora.guided.v1.test.heart");
});

describe("Estudo guiado no atlas", () => {
  it("retira o destaque, registra o acerto independente e retoma na pendência", () => {
    const { pick, show, unmount } = openRoute();
    click("Praticar sem pistas");
    expect(show).toHaveBeenLastCalledWith(undefined, false);
    act(() => pick.current?.("Átrio direito"));
    click("Veia cava superior");
    expect(screen.getByText("1/8 sem ajuda")).toBeInTheDocument();
    unmount();
    expect(pick.current).toBeNull();
    openRoute();
    expect(screen.getByText("Valva tricúspide")).toBeInTheDocument();
  });

  it.each(["pista", "nova tentativa", "erro"])("mantém revisão após %s", (reason) => {
    const { pick } = openRoute();
    click("Praticar sem pistas");
    if (reason === "pista") click("Mostrar com ajuda");
    if (reason === "nova tentativa") act(() => pick.current?.("Átrio esquerdo"));
    act(() => pick.current?.("Átrio direito"));
    click(reason === "erro" ? "Aorta" : "Veia cava superior");
    click("Ver percurso");
    expect(screen.getByText("Rever")).toBeInTheDocument();
    expect(screen.getByText("0/8 sem ajuda")).toBeInTheDocument();
  });
});
