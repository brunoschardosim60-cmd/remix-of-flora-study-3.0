import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ signInWithPassword: vi.fn(), signUp: vi.fn(), updateUser: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
vi.mock("@/integrations/lovable/index", () => ({ lovable: { auth: { signInWithOAuth: vi.fn() } } }));

import Auth from "./Auth";
import ResetPassword from "./ResetPassword";

const open = () => render(<MemoryRouter><Auth /></MemoryRouter>);
const fill = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("entrar no Flora pelo celular", () => {
  beforeEach(() => { vi.clearAllMocks(); window.location.hash = ""; });

  it("não oferece botões que levam a uma página que não existe", () => {
    open();
    expect(screen.queryByText(/Continuar com (Google|Apple)/)).toBeNull();
    expect(screen.getByRole("button", { name: /^Entrar/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Esqueci minha senha" }).getAttribute("href")).toBe("/forgot-password");
  });

  it("escreve o erro na tela, em português", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: Object.assign(new Error("Invalid login credentials"), { code: "invalid_credentials" }) });
    open();
    fill(/E-mail/, "aluno@exemplo.com"); fill(/^Senha$/, "Errada#1");
    fireEvent.submit(screen.getByLabelText(/E-mail/).closest("form")!);
    expect((await screen.findByRole("alert")).textContent).toContain("não conferem");
  });

  it("depois de criar a conta, explica o próximo passo e volta para Entrar", async () => {
    auth.signUp.mockResolvedValue({ error: null });
    open();
    fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));
    fill(/Nome/, "Aluno"); fill(/E-mail/, "aluno@exemplo.com"); fill(/^Senha$/, "Segura#12");
    fireEvent.submit(screen.getByLabelText(/E-mail/).closest("form")!);
    expect((await screen.findByRole("status")).textContent).toContain("aluno@exemplo.com");
    await waitFor(() => expect(screen.getByRole("button", { name: /^Entrar/ })).toBeTruthy());
  });

  it("mostra a senha sem deixar o teclado mudar a primeira letra", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Mostrar a senha" }));
    const field = screen.getByLabelText(/^Senha$/);
    expect(field.getAttribute("type")).toBe("text");
    expect(field.getAttribute("autocapitalize")).toBe("none");
  });

  it("link de senha vencido oferece pedir outro", () => {
    window.location.hash = "#error=access_denied&error_code=otp_expired";
    render(<MemoryRouter><ResetPassword /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Pedir outro link" }).getAttribute("href")).toBe("/forgot-password");
    expect(screen.queryByRole("button", { name: /Atualizar senha/ })).toBeNull();
  });
});
