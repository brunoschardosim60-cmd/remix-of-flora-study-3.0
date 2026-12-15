import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, content-type, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const knownFunctionNames = [
  "account-data",
  "admin-actions",
  "admin-vault",
  "classify-question-temas",
  "concurso-questions",
  "essay-corrector",
  "explain-question",
  "extract-question-from-pdf",
  "flora-engine",
  "flora-images",
  "flora-transcribe",
  "flora-tts",
  "generate-personalized-plan",
  "generate-questions-user",
  "generate-questions",
  "generate-saved-lesson",
  "import-enem-questions",
  "lesson-on-demand",
  "migrate-sql",
  "notebook-audio-summary",
  "ocr-notebook",
  "painel-migracao",
  "quiz-battle",
  "search-related-content",
  "seed-content-cache",
  "solve-math",
  "weekly-adaptive-quiz",
];

Deno.serve(async (req) => {
  const headers = { ...corsHeaders, "Cache-Control": "no-store" };
  const reply = (status: number, body: unknown) => Response.json(body, { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  const token = req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return reply(401, { error: "Unauthorized" });
  try {
    const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: "Bearer " + token } },
    });
    const { data: { user }, error } = await client.auth.getUser(token);
    if (error || !user) return reply(401, { error: "Unauthorized" });
    const { data: admin, error: denied } = await client.rpc("is_admin_user");
    if (denied || admin !== true) return reply(403, { error: "Forbidden" });
    const { data, error: unavailable } = await client.rpc("flora_migration_inventory");
    if (unavailable) return reply(503, { error: "Inventory unavailable" });
    return reply(200, { database_tables: data, expected_functions: knownFunctionNames });
  } catch {
    return reply(500, { error: "Inventory unavailable" });
  }
});
