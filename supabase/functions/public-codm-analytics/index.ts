import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
let cached: { at: number; body: Record<string, unknown> } | null = null;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "public, max-age=120, s-maxage=120" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);
  if (cached && Date.now() - cached.at < 120_000) return json(cached.body);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const secretMap = Deno.env.get("SUPABASE_SECRET_KEYS");
    const secret = secretMap ? JSON.parse(secretMap).default : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    if (!url || !secret) throw new Error("Analytics service is not configured.");
    const client = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data, error } = await client.rpc("get_public_codm_analytics");
    if (error) throw error;
    if (!data || typeof data !== "object") throw new Error("Analytics database function returned an invalid response.");
    cached = { at: Date.now(), body: data as Record<string, unknown> };
    return json(cached.body);
  } catch (error) {
    console.error("Public analytics aggregation failed:", error);
    return json({ error: "Unable to load public analytics right now." }, 500);
  }
});
