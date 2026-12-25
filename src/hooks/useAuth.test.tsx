import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const link = vi.hoisted(() => ({ emit: (_event: string, _session: unknown) => {} }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: (listener: typeof link.emit) => { link.emit = listener; return { data: { subscription: { unsubscribe: () => {} } } }; },
      getSession: () => new Promise(() => {}),
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  },
}));

import { AuthProvider } from "./useAuth";

describe("link de recuperar a senha", () => {
  beforeEach(() => { window.localStorage.clear(); window.history.replaceState({}, "", "/"); });

  it("abre a tela da senha nova mesmo quando o link cai na página inicial", async () => {
    const moved = vi.fn();
    window.addEventListener("popstate", moved);
    render(<AuthProvider><span /></AuthProvider>);
    await act(async () => link.emit("PASSWORD_RECOVERY", { user: { id: "aluno-1" } }));
    expect(window.location.pathname).toBe("/reset-password");
    expect(moved).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem("studyflow.last-user-id")).toBe("aluno-1");
    window.removeEventListener("popstate", moved);
  });

  it("entrar normalmente não muda de página", async () => {
    window.history.replaceState({}, "", "/medicina");
    render(<AuthProvider><span /></AuthProvider>);
    await act(async () => link.emit("SIGNED_IN", { user: { id: "aluno-1" } }));
    expect(window.location.pathname).toBe("/medicina");
  });
});
