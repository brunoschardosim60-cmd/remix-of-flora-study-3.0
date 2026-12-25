import { describe, expect, it } from "vitest";
import { authErrorMessage, isExpiredLink } from "./authErrors";

describe("mensagens de quem está entrando", () => {
  it("usa o código quando ele vem", () => {
    expect(authErrorMessage({ code: "invalid_credentials", message: "Invalid login credentials" }, "x")).toContain("não conferem");
    expect(authErrorMessage({ code: "email_not_confirmed" }, "x")).toContain("confirmar o e-mail");
  });
  it("entende a frase em inglês quando não há código", () => {
    expect(authErrorMessage(new Error("User already registered"), "x")).toContain("já tem conta");
    expect(authErrorMessage(new Error("Auth session missing!"), "x")).toContain("venceu");
    expect(authErrorMessage(new Error("For security purposes, you can only request this after 41 seconds."), "x")).toContain("Espere");
  });
  it("reconhece falta de internet no Chrome, no iPhone e no Firefox", () => {
    for (const text of ["Failed to fetch", "Load failed", "NetworkError when attempting to fetch resource."])
      expect(authErrorMessage(new TypeError(text), "x")).toContain("internet");
  });
  it("nunca mostra inglês: caso novo cai na frase padrão", () => {
    expect(authErrorMessage(new Error("Database error saving new user"), "Não deu certo. Tente de novo.")).toBe("Não deu certo. Tente de novo.");
    expect(authErrorMessage(null, "Não deu certo.")).toBe("Não deu certo.");
  });
  it("reconhece o link vencido pelo endereço", () => {
    expect(isExpiredLink("#error=access_denied&error_code=otp_expired&error_description=x")).toBe(true);
    expect(isExpiredLink("#access_token=a&type=recovery")).toBe(false);
  });
});
