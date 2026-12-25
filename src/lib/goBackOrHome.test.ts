import { describe, expect, it, vi } from "vitest";
import type { NavigateFunction } from "react-router-dom";
import { goBackOrHome } from "./goBackOrHome";

describe("goBackOrHome", () => {
  it("abre o início quando a página foi aberta diretamente", () => {
    const navigate = vi.fn();
    goBackOrHome(navigate as unknown as NavigateFunction, { idx: 0 });
    expect(navigate).toHaveBeenCalledWith("/", { replace: true });
  });

  it("abre o início quando não há índice de navegação", () => {
    const navigate = vi.fn();
    goBackOrHome(navigate as unknown as NavigateFunction, null);
    expect(navigate).toHaveBeenCalledWith("/", { replace: true });
  });

  it("volta para a página anterior quando existe histórico interno", () => {
    const navigate = vi.fn();
    goBackOrHome(navigate as unknown as NavigateFunction, { idx: 2 });
    expect(navigate).toHaveBeenCalledWith(-1);
  });
});
