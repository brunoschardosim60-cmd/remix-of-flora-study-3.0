import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// Server-to-server compatibility only. Never accept credentials in a browser payload.
Deno.serve(async (req) => {
  const reply = (status: number, body: unknown) =>
    Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (req.method !== "POST" || req.headers.has("Origin")) return reply(403, { error: "Forbidden" });
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!key || req.headers.get("Authorization") !== "Bearer " + key) return reply(403, { error: "Forbidden" });
  try {
    const { sql_query } = await req.json();
    if (typeof sql_query !== "string" || !sql_query.trim()) return reply(400, { error: "Invalid request" });
    const client = createClient(Deno.env.get("SUPABASE_URL")!, key);
    const { data, error } = await client.rpc("exec_sql", { sql_query });
    return error ? reply(400, { error: "Migration failed" }) : reply(200, data);
  } catch {
    return reply(400, { error: "Invalid request" });
  }
});
