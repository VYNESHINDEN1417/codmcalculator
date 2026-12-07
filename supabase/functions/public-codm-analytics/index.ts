import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const LEGACY_CUTOFF = "2026-11-14T00:00:00.000Z";
const PAGE_SIZE = 1000;
let cached: { at: number; body: Record<string, unknown> } | null = null;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "public, max-age=120, s-maxage=120" },
  });
}
function dayInManila(value: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
}
function periodKey(date: string, period: "day" | "week" | "month") {
  if (period === "day") return date;
  if (period === "month") return date.slice(0, 7);
  const day = new Date(date + "T12:00:00Z");
  const weekday = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() - weekday + 1);
  return day.toISOString().slice(0, 10);
}
async function readAll(client: ReturnType<typeof createClient>, table: string, columns: string, timeColumn: string, before?: string) {
  const build = () => {
    let query = client.from(table).select(columns, { count: "exact" }).order(timeColumn, { ascending: true });
    if (before) query = query.lt(timeColumn, before);
    return query;
  };
  const first = await build().range(0, PAGE_SIZE - 1);
  if (first.error) throw first.error;
  const count = first.count ?? first.data?.length ?? 0;
  const pages = await Promise.all(Array.from({ length: Math.ceil(count / PAGE_SIZE) - 1 }, (_, i) =>
    build().range((i + 1) * PAGE_SIZE, (i + 2) * PAGE_SIZE - 1)));
  for (const page of pages) if (page.error) throw page.error;
  return [...(first.data ?? []), ...pages.flatMap((page) => page.data ?? [])] as Record<string, unknown>[];
}
function countBy(rows: Record<string, unknown>[], key: string) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const label = String(row[key] || "unknown");
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}
function makeBuckets(visits: Record<string, unknown>[], events: Record<string, unknown>[], period: "day" | "week" | "month") {
  const buckets = new Map<string, { period: string; views: number; visitors: Set<string>; interactions: number }>();
  for (const visit of visits) {
    const key = periodKey(dayInManila(String(visit.visited_at)), period);
    const item = buckets.get(key) ?? { period: key, views: 0, visitors: new Set<string>(), interactions: 0 };
    item.views += 1;
    if (visit.bot_type !== "chatgpt" && visit.bot_type !== "worker") item.visitors.add(String(visit.visitor_id));
    buckets.set(key, item);
  }
  for (const event of events) {
    const key = periodKey(dayInManila(String(event.occurred_at)), period);
    const item = buckets.get(key) ?? { period: key, views: 0, visitors: new Set<string>(), interactions: 0 };
    item.interactions += 1;
    buckets.set(key, item);
  }
  return [...buckets.values()].sort((a, b) => a.period.localeCompare(b.period))
    .map((item) => ({ period: item.period, views: item.views, uniqueVisitors: item.visitors.size, interactions: item.interactions }));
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

    // Include legacy records only before the newer tracker started to avoid migration overlap.
    const [legacyVisits, currentVisits, events] = await Promise.all([
      readAll(client, "site_visits", "visited_at,visitor_id,session_id,traffic_source,bot_type,device_type", "visited_at", LEGACY_CUTOFF),
      readAll(client, "codm_calculator_visits", "visited_at,visitor_id,session_id,traffic_source,bot_type,device_type,browser,operating_system,device_family", "visited_at"),
      readAll(client, "codm_calculator_events", "occurred_at,visitor_id,session_id,event_name,weapon", "occurred_at"),
    ]);
    const visits = [...legacyVisits, ...currentVisits].sort((a, b) => new Date(String(a.visited_at)).getTime() - new Date(String(b.visited_at)).getTime());
    const humanVisits = visits.filter((row) => row.bot_type !== "chatgpt" && row.bot_type !== "worker");
    const visitorSessions = new Map<string, Set<string>>();
    for (const visit of humanVisits) {
      const id = String(visit.visitor_id);
      if (!visitorSessions.has(id)) visitorSessions.set(id, new Set());
      if (visit.session_id) visitorSessions.get(id)!.add(String(visit.session_id));
    }
    const returningVisitors = [...visitorSessions.values()].filter((sessions) => sessions.size >= 2).length;
    const visitorCount = visitorSessions.size;
    const sessionCount = [...visitorSessions.values()].reduce((sum, sessions) => sum + sessions.size, 0);
    const selectedWeapons = events.filter((row) => row.event_name === "weapon_select" && row.weapon);
    const result = {
      generatedAt: new Date().toISOString(),
      firstVisitAt: visits[0]?.visited_at ?? null,
      lastVisitAt: visits.at(-1)?.visited_at ?? null,
      totalViews: visits.length,
      uniqueVisitors: visitorCount,
      sessions: sessionCount,
      totalEvents: events.length,
      calculations: events.filter((row) => row.event_name === "calculate").length,
      weaponSelections: selectedWeapons.length,
      musicToggles: events.filter((row) => row.event_name === "music_toggle").length,
      shares: events.filter((row) => row.event_name === "share").length,
      githubClicks: events.filter((row) => row.event_name === "github_repository_click").length,
      returningVisitors,
      newVisitors: Math.max(0, visitorCount - returningVisitors),
      returningRate: visitorCount ? Math.round(returningVisitors / visitorCount * 100) : 0,
      averageSessions: visitorCount ? Number((sessionCount / visitorCount).toFixed(1)) : 0,
      frequentVisitors: [...visitorSessions.values()].filter((sessions) => sessions.size >= 3).length,
      daily: makeBuckets(visits, events, "day"),
      weekly: makeBuckets(visits, events, "week"),
      monthly: makeBuckets(visits, events, "month"),
      eventsByName: countBy(events, "event_name"),
      trafficSources: countBy(visits, "traffic_source"),
      devices: countBy(humanVisits, "device_type"),
      browsers: countBy(humanVisits, "browser"),
      operatingSystems: countBy(humanVisits, "operating_system"),
      deviceFamilies: countBy(humanVisits, "device_family"),
      weapons: countBy(selectedWeapons, "weapon").slice(0, 10),
    };
    cached = { at: Date.now(), body: result };
    return json(result);
  } catch (error) {
    console.error("Public analytics aggregation failed:", error);
    return json({ error: "Unable to load public analytics right now." }, 500);
  }
});
