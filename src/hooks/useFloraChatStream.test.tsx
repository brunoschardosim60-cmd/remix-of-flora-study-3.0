import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFloraChatStream } from "./useFloraChatStream";
import { toLocalDateStr } from "@/lib/dateUtils";

const { invokeMock, student } = vi.hoisted(() => ({ invokeMock: vi.fn(), student: { id: "student" } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  functions: { invoke: invokeMock },
  auth: { getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: "token" } } }) },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: null }) }) }) }),
} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: student }) }));
vi.mock("@/hooks/useFloraActionExecutor", () => ({ useFloraActionExecutor: () => vi.fn() }));

beforeEach(() => { localStorage.clear(); invokeMock.mockReset(); });
afterEach(() => vi.unstubAllGlobals());

async function mountStreamingChat() {
  localStorage.setItem("flora-active-thread", "old");
  localStorage.setItem(`flora-daily-summary-student-${toLocalDateStr(new Date())}`, "1");
  invokeMock.mockImplementation((_name, options) => {
    if (options.body.action === "list_threads") return Promise.resolve({ data: { threads: [{ id: "old" }, { id: "new" }] } });
    if (options.body.action === "load_chat") return Promise.resolve({ data: { messages: [] } });
    return Promise.resolve({ data: {} });
  });
  const read = vi.fn().mockResolvedValueOnce({ done: false, value: new TextEncoder().encode('data: {"choices":[{"delta":{"content":"Parte"}}]}\n') });
  let rejectRead: (reason?: unknown) => void = () => {};
  read.mockImplementation(() => new Promise<never>((_resolve, reject) => { rejectRead = reject; }));
  vi.stubGlobal("fetch", vi.fn((_url: string, options: RequestInit) => {
    options.signal?.addEventListener("abort", () => rejectRead(new DOMException("cancelled", "AbortError")));
    return Promise.resolve({ ok: true, body: { getReader: () => ({ read }) } });
  }));
  const onClose = vi.fn();
  const hook = renderHook(({ isOpen }) => useFloraChatStream({ isOpen, onClose }), { initialProps: { isOpen: true } });
  await act(async () => { await Promise.resolve(); });
  act(() => { void hook.result.current.send("Pergunta"); });
  await waitFor(() => expect(hook.result.current.messages.some((m) => m.content === "Parte")).toBe(true));
  return hook;
}

describe("useFloraChatStream", () => {
  it("mantém o resumo diário ativo até receber a resposta", async () => {
    invokeMock.mockImplementation((_name, options) => Promise.resolve(options.body.action === "list_threads" ? { data: { threads: [] } } : { data: { messages: [] } }));
    const read = vi.fn().mockResolvedValueOnce({ done: false, value: new TextEncoder().encode('data: {"choices":[{"delta":{"content":"Resumo de hoje"}}]}\n') }).mockResolvedValue({ done: true });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, body: { getReader: () => ({ read }) } }));
    const { result } = renderHook(() => useFloraChatStream({ isOpen: true, onClose: vi.fn() }));
    await waitFor(() => expect(result.current.messages.some(m => m.content === "Resumo de hoje")).toBe(true));
  });

  it("ignora histórico da conversa anterior que chegou tarde", async () => {
    localStorage.setItem("flora-active-thread", "old");
    localStorage.setItem(`flora-daily-summary-student-${toLocalDateStr(new Date())}`, "1");
    let resolveOld!: (value: unknown) => void;
    invokeMock.mockImplementation((_name, options) => {
      if (options.body.action === "list_threads") return Promise.resolve({ data: { threads: [{ id: "old" }, { id: "new" }] } });
      if (options.body.action === "load_chat" && options.body.data.threadId === "old") return new Promise(resolve => { resolveOld = resolve; });
      if (options.body.action === "load_chat") return Promise.resolve({ data: { messages: [{ role: "assistant", content: "Nova" }] } });
      return Promise.resolve({ data: {} });
    });
    const { result } = renderHook(() => useFloraChatStream({ isOpen: true, onClose: vi.fn() }));
    await waitFor(() => expect(resolveOld).toBeTypeOf("function"));
    act(() => result.current.selectThread("new"));
    await waitFor(() => expect(result.current.messages[0]?.content).toBe("Nova"));
    await act(async () => resolveOld({ data: { messages: [{ role: "assistant", content: "Antiga" }] } }));
    expect(result.current.messages[0]?.content).toBe("Nova");
  });

  it("descarta texto parcial ao fechar o painel", async () => {
    const { result, rerender } = await mountStreamingChat();
    rerender({ isOpen: false });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(result.current.messages.some((m) => m.content.includes("Parte"))).toBe(false);
  });

  it("descarta texto parcial ao trocar de conversa", async () => {
    const { result } = await mountStreamingChat();
    act(() => result.current.selectThread("new"));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(result.current.messages.some((m) => m.content.includes("Parte"))).toBe(false);
  });

  it("guarda a resposta parada com marca de interrupção", async () => {
    const { result } = await mountStreamingChat();
    act(() => result.current.stop());
    expect(result.current.messages.at(-1)?.content).toBe("Parte _(interrompido)_");
    await waitFor(() => expect(invokeMock.mock.calls.some(([, options]) => options.body.action === "save_chat")).toBe(true), { timeout: 3000 });
    const saved = invokeMock.mock.calls.find(([, options]) => options.body.action === "save_chat")?.[1].body.data.messages;
    expect(saved.at(-1).content).toBe("Parte _(interrompido)_");
  });

  it("guarda a pergunta mesmo com a resposta ainda pela metade", async () => {
    await mountStreamingChat();
    const saved = () => invokeMock.mock.calls.filter(([, options]) => options.body.action === "save_chat").map(([, options]) => options.body.data.messages);
    await waitFor(() => expect(saved()).toHaveLength(1), { timeout: 3000 });
    expect(saved()[0].map((m: { content: string }) => m.content)).toEqual(["Pergunta"]);
  });

  it("não mistura o resumo do dia com a resposta à pergunta", async () => {
    invokeMock.mockImplementation((_name, options) => Promise.resolve(options.body.action === "list_threads" ? { data: { threads: [] } } : { data: { messages: [] } }));
    const chunk = (content: string) => ({ done: false, value: new TextEncoder().encode(`data: {"choices":[{"delta":{"content":"${content}"}}]}\n`) });
    let moreSummary: (value: unknown) => void = () => {};
    const summary = vi.fn().mockResolvedValueOnce(chunk("Resumo")).mockImplementation(() => new Promise((resolve) => { moreSummary = resolve; }));
    const answer = vi.fn().mockResolvedValueOnce(chunk("Resposta")).mockResolvedValue({ done: true, value: undefined });
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce({ ok: true, body: { getReader: () => ({ read: summary }) } })
      .mockResolvedValue({ ok: true, body: { getReader: () => ({ read: answer }) } }));
    const { result } = renderHook(() => useFloraChatStream({ isOpen: true, onClose: vi.fn() }));
    await waitFor(() => expect(result.current.messages.at(-1)?.content).toBe("Resumo"));
    await act(async () => { await result.current.send("Pergunta"); });
    await act(async () => { moreSummary(chunk(" atrasado")); await new Promise((resolve) => setTimeout(resolve, 120)); });
    expect(result.current.messages.map((m) => m.content)).toEqual(["Pergunta", "Resposta"]);
  });

  it("guarda a pergunta da conversa antiga ao trocar logo de conversa", async () => {
    const { result } = await mountStreamingChat();
    act(() => result.current.selectThread("new"));
    const saved = invokeMock.mock.calls.map(([, options]) => options.body).filter((body) => body.action === "save_chat");
    expect(saved).toHaveLength(1);
    expect(saved[0].data.threadId).toBe("old");
    expect(saved[0].data.messages.map((m: { content: string }) => m.content)).toEqual(["Pergunta"]);
  });
});
