import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

it("mantém credenciais e código do servidor fora do painel", () => {
  const panel = read("src/pages/PainelMigracao.tsx");
  const edge = read("supabase/functions/painel-migracao/index.ts");
  expect(panel + edge).not.toMatch(/service_role|env\.toObject|import\.meta\.glob|exec_sql|secrets\.ts/i);
  expect(read("src/App.tsx")).toContain("<AdminRoute><PainelMigracao /></AdminRoute>");
  expect(edge).toMatch(/getUser\(token\)[\s\S]*is_admin_user[\s\S]*admin !== true[\s\S]*flora_migration_inventory/);
});

it("restringe migração SQL ao processo servidor", () => {
  const edge = read("supabase/functions/migrate-sql/index.ts");
  expect(edge).toContain('!key || req.headers.get("Authorization") !== "Bearer " + key');
  expect(edge).not.toMatch(/allow-origin/i);
});
