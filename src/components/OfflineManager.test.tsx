import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OfflineManager } from "./OfflineManager";

const { success, error, student } = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), student: { id: "student" } }));
vi.mock("sonner", () => ({ toast: { success, error, warning: vi.fn(), info: vi.fn() } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: student }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({
  select: () => ({ eq: () => ({ order: () => ({ limit: () => Promise.resolve({ data: [{ id: "topic", tema: "Tema A", materia: "Anatomia", notas: "Nota com texto suficiente para download offline.", flashcards: [] }], error: null }) }) }) }),
}) } }));

describe("OfflineManager", () => {
  beforeEach(() => { localStorage.clear(); success.mockClear(); error.mockClear(); });
  afterEach(() => vi.restoreAllMocks());

  it("não mostra sucesso nem adiciona item quando o armazenamento está cheio", async () => {
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (key, value) {
      if (key === "flora-offline-content") throw new DOMException("full", "QuotaExceededError");
      return original.call(this, key, value);
    });
    render(<OfflineManager />);
    fireEvent.click(screen.getByRole("button", { name: "Gerenciar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Baixar Tema A" }));
    await waitFor(() => expect(error).toHaveBeenCalled());
    expect(success).not.toHaveBeenCalled();
    expect(screen.getByText(/0 itens salvos/)).toBeTruthy();
  });
});
