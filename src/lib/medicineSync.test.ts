import { afterEach, expect, it, vi } from "vitest";
import { medicineWriter, waitForMedicineSave } from "./medicineSync";
import { readFileSync } from "node:fs";

afterEach(() => vi.useRealTimers());

it("mantém o cliente público e as migrações no mesmo projeto", () => {
  const config = readFileSync("supabase/config.toml", "utf8");
  const ref = config.match(/^project_id\s*=\s*"([a-z0-9]+)"/m)?.[1];
  const env = readFileSync(".env", "utf8");
  expect(ref).toBeTruthy();
  expect(env.match(/^VITE_SUPABASE_PROJECT_ID="?([a-z0-9]+)/m)?.[1]).toBe(ref);
  expect(env.match(/^VITE_SUPABASE_URL="?([^"\s]+)/m)?.[1]).toBe("https://" + ref + ".supabase.co");
  const key = env.match(/^VITE_SUPABASE_PUBLISHABLE_KEY="?([^"\s]+)/m)?.[1] ?? "";
  if (key.startsWith("sb_publishable_")) return;
  const claims = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString());
  expect(claims.role).toBe("anon");
  expect(claims.ref).toBe(ref);
});

it("grava o último valor mesmo ao sair antes dos 650 ms e aguarda a conclusão ao voltar", async () => {
  vi.useFakeTimers();
  let complete!: () => void;
  const writing = new Promise<void>(resolve => { complete = resolve; });
  const write = vi.fn(async () => { await writing; return { error: null }; });
  const writer = medicineWriter("a", write, vi.fn());
  const close = writer.connect();
  writer.schedule({ user_id: "a", study_hours: 3 });
  writer.schedule({ user_id: "a", study_hours: 5 });
  close();
  expect(write).toHaveBeenCalledTimes(1);
  expect(write).toHaveBeenCalledWith({ user_id: "a", study_hours: 5 });
  const loaded = vi.fn();
  const ready = waitForMedicineSave("a").then(loaded);
  await waitForMedicineSave("b");
  expect(loaded).not.toHaveBeenCalled();
  complete();
  await ready;
  expect(loaded).toHaveBeenCalledOnce();
});

it("serializa atualizações lentas e ignora a resposta antiga", async () => {
  vi.useFakeTimers();
  let complete!: () => void;
  const writing = new Promise<void>(resolve => { complete = resolve; });
  const status = vi.fn();
  const write = vi.fn(async ({study_hours}: {study_hours?:number}) => {
    if (study_hours === 3) { await writing; return { error: "offline" }; }
    return { error: null };
  });
  const writer = medicineWriter("a", write, status);
  const close = writer.connect();
  writer.schedule({ user_id: "a", study_hours: 3 });
  await vi.advanceTimersByTimeAsync(700);
  writer.schedule({ user_id: "a", study_hours: 4 });
  await vi.advanceTimersByTimeAsync(700);
  expect(write).toHaveBeenCalledOnce();
  complete();
  await waitForMedicineSave("a");
  expect(write).toHaveBeenCalledTimes(2);
  expect(status.mock.calls).toEqual([[false]]);
  close();
});

it("repete a escrita na reconexão e recusa dados de outra conta", async () => {
  vi.useFakeTimers();
  const status = vi.fn();
  const write = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue({error:null});
  const writer = medicineWriter("a", write, status);
  const close = writer.connect();
  expect(() => writer.schedule({user_id:"b"})).toThrow();
  writer.schedule({ user_id:"a", case_progress: {caso:2} });
  await vi.advanceTimersByTimeAsync(700);
  expect(status).toHaveBeenCalledWith(true);
  window.dispatchEvent(new Event("online"));
  await waitForMedicineSave("a");
  expect(status).toHaveBeenLastCalledWith(false);
  expect(write.mock.calls[1]).toEqual(write.mock.calls[0]);
  close();
});
