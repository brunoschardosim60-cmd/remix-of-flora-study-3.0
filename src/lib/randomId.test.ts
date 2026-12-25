import { expect, it } from "vitest";
import { installRandomUUID } from "./randomId";

const old = () => ({ getRandomValues: <A extends ArrayBufferView | null>(list: A) => crypto.getRandomValues(list) }) as unknown as Crypto;

it("dá identificadores válidos e diferentes no navegador que não tem a função", () => {
  const target = old();
  installRandomUUID(target);
  const ids = Array.from({ length: 200 }, () => target.randomUUID());
  expect(new Set(ids).size).toBe(200);
  for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

it("não troca a função de quem já tem", () => {
  const target = old(), own = () => "a-b-c-d-e" as const;
  target.randomUUID = own;
  installRandomUUID(target);
  expect(target.randomUUID).toBe(own);
});
