import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, RefreshCw } from "lucide-react";

const SUPABASE_URL = "https://bmeddjzihcvraqmhkxen.supabase.co";
const SUPABASE_KEY = "sb_publishable_Y5Vkz3pQPuihk6qXt2w2bA_BOPEJJpm";

type Bucket = { period: string; views: number; uniqueVisitors: number; interactions: number };
type Breakdown = { name: string; count: number };
type PublicAnalytics = {
  generatedAt: string;
  firstVisitAt: string | null;
  lastVisitAt: string | null;
  totalViews: number;
  uniqueVisitors: number;
  sessions: number;
  totalEvents: number;
  calculations: number;
  weaponSelections: number;
  musicToggles: number;
  shares: number;
  githubClicks: number;
  returningVisitors: number;
  newVisitors: number;
  returningRate: number;
  averageSessions: number;
  frequentVisitors: number;
  daily: Bucket[];
  weekly: Bucket[];
  monthly: Bucket[];
  eventsByName: Breakdown[];
  trafficSources: Breakdown[];
  devices: Breakdown[];
  browsers: Breakdown[];
  operatingSystems: Breakdown[];
  deviceFamilies: Breakdown[];
  weapons: Breakdown[];
};

export const Route = createFileRoute("/public-analytics")({ component: PublicAnalyticsPage });

function number(value: number) {
  return value.toLocaleString("en-PH");
}
function dateLabel(value: string, period: "day" | "week" | "month") {
  if (period === "month") {
    const [year, month] = value.split("-").map(Number);
    return new Date(Date.UTC(year!, month! - 1, 1)).toLocaleDateString("en", { month: "long", year: "numeric", timeZone: "UTC" });
  }
  const date = new Date(value + "T12:00:00Z");
  if (period === "week") return "Week of " + date.toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  return date.toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}
function Stat({ label, value, note }: { label: string; value: number | string; note: string }) {
  return <div className="rounded-xl border border-white/10 bg-[#11151d] p-4 sm:p-5">
    <p className="text-xs text-slate-400">{label}</p>
    <p className="mt-3 text-3xl font-semibold tabular-nums sm:text-4xl">{typeof value === "number" ? number(value) : value}</p>
    <p className="mt-2 text-[11px] text-slate-500">{note}</p>
  </div>;
}
function Breakdown({ title, items }: { title: string; items: Breakdown[] }) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  return <section className="rounded-xl border border-white/10 bg-[#11151d] p-4 sm:p-5">
    <h2 className="font-semibold">{title}</h2>
    <div className="mt-5 space-y-4">
      {items.length ? items.map((item) => <div key={item.name}>
        <div className="mb-1.5 flex justify-between gap-3 text-xs">
          <span className="truncate text-slate-300">{item.name.replaceAll("_", " ")}</span>
          <span className="shrink-0 tabular-nums text-slate-400">{number(item.count)} · {Math.round(item.count / Math.max(1, total) * 100)}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#FF7300]" style={{ width: `${item.count / Math.max(1, total) * 100}%` }} /></div>
      </div>) : <p className="text-sm text-slate-500">No records available.</p>}
    </div>
  </section>;
}


function escapeHtml(value: unknown) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]!);
}

function buildAnalyticsPrintHtml(data: PublicAnalytics) {
  const generated = new Date(data.generatedAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" });
  const first = data.firstVisitAt ? new Date(data.firstVisitAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" }) : "No first visit";
  const last = data.lastVisitAt ? new Date(data.lastVisitAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" }) : "No latest visit";
  const stat = (label: string, value: number | string, note: string) =>
    '<div class="stat"><small>' + escapeHtml(label) + '</small><strong>' + escapeHtml(typeof value === "number" ? number(value) : value) + '</strong><span>' + escapeHtml(note) + '</span></div>';
  const periodReport = (title: string, rows: Bucket[], period: "day" | "week" | "month") => {
    const max = Math.max(1, ...rows.map((row) => row.views));
    const bars = rows.map((row) =>
      '<div class="bar-item"><div class="bar-track"><div class="bar" style="height:' +
      Math.max(1, row.views / max * 100) + '%"></div></div><small>' +
      escapeHtml(period === "day" ? row.period.slice(5) : period === "week" ? row.period.slice(5) : row.period) +
      '</small></div>'
    ).join("");
    const tableRows = rows.map((row) =>
      '<tr><td>' + escapeHtml(dateLabel(row.period, period)) + '</td><td>' + number(row.views) +
      '</td><td>' + number(row.uniqueVisitors) + '</td><td>' + number(row.interactions) + '</td></tr>'
    ).join("");
    return '<section class="panel"><h2>' + title + '</h2><div class="chart">' +
      (bars || '<p class="muted">No records available.</p>') + '</div><table><thead><tr><th>Period</th><th>Page views</th><th>Unique visitors</th><th>Interactions</th></tr></thead><tbody>' +
      (tableRows || '<tr><td colspan="4">No records available.</td></tr>') + '</tbody></table></section>';
  };
  const breakdown = (title: string, items: Breakdown[]) =>
    '<section class="panel"><h2>' + escapeHtml(title) + '</h2>' +
    (items.length ? '<table><thead><tr><th>Category</th><th>Count</th><th>Share</th></tr></thead><tbody>' +
      items.map((item) => '<tr><td>' + escapeHtml(item.name.replaceAll("_", " ")) + '</td><td>' +
        number(item.count) + '</td><td>' +
        Math.round(item.count / Math.max(1, items.reduce((sum, entry) => sum + entry.count, 0)) * 100) +
        '%</td></tr>').join("") + '</tbody></table>' : '<p class="muted">No records available.</p>') + '</section>';
  return '<!doctype html><html><head><meta charset="utf-8"><title>CODM Calculator Analytics</title><style>' +
    '@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font:11px Arial,sans-serif;color:#17202b;margin:0}' +
    'header{border-bottom:3px solid #ff7300;padding-bottom:12px;margin-bottom:16px}h1{font-size:24px;margin:4px 0}h2{font-size:15px;margin:0 0 10px;color:#202a36}' +
    '.eyebrow{font-size:9px;letter-spacing:2px;color:#d65f00;font-weight:bold}.muted,small, .meta{color:#66717d}' +
    '.meta{font-size:9px;line-height:1.6}.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0}' +
    '.stat{border:1px solid #d9dee5;border-radius:7px;padding:9px}.stat small,.stat span{display:block;font-size:9px}.stat strong{display:block;font-size:20px;margin:5px 0}' +
    '.panel{border:1px solid #d9dee5;border-radius:7px;padding:12px;margin:12px 0;break-inside:avoid}.chart{display:flex;align-items:flex-end;gap:4px;height:110px;overflow:hidden;border-bottom:1px solid #cbd2da;padding:4px 0}' +
    '.bar-item{height:100%;min-width:12px;flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px}.bar-track{height:85px;width:100%;display:flex;align-items:flex-end}.bar{width:100%;background:#ff7300;min-height:1px}.bar-item small{font-size:7px;white-space:nowrap}' +
    'table{width:100%;border-collapse:collapse;font-size:9px}th,td{padding:6px 5px;border-bottom:1px solid #e6e9ed;text-align:left}th{color:#586474;background:#f5f6f8}td:nth-child(n+2),th:nth-child(n+2){text-align:right}' +
    '.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.foot{border-top:1px solid #d9dee5;padding-top:8px;margin-top:18px;font-size:8px;color:#687380}' +
    '@media print{.panel{break-inside:avoid}thead{display:table-header-group}tr{break-inside:avoid}}' +
    '</style></head><body><header><div class="eyebrow">CODM CALCULATOR / OPEN ARCHIVE</div><h1>Website analytics report</h1>' +
    '<div class="meta">Historical coverage: ' + escapeHtml(first) + ' to ' + escapeHtml(last) +
    '<br>Generated: ' + escapeHtml(generated) + ' · All dates and times use Philippine Time (UTC+8)</div></header>' +
    '<div class="stats">' +
    stat("Page views", data.totalViews, "All recorded page loads") +
    stat("Unique visitors", data.uniqueVisitors, "Anonymous human visitor counts") +
    stat("Sessions", data.sessions, "Recorded human browsing sessions") +
    stat("Interactions", data.totalEvents, "All tracked website actions") +
    stat("Calculations", data.calculations, "Calculate button used") +
    stat("Weapon selections", data.weaponSelections, "Carousel selections") +
    stat("Music toggles", data.musicToggles, "Background music control") +
    stat("Shares", data.shares, "Share actions recorded") +
    stat("GitHub clicks", data.githubClicks, "Repository button clicks") +
    stat("Returning visitors", data.returningVisitors, "2+ recorded sessions") +
    stat("New visitors", data.newVisitors, "1 recorded session") +
    stat("Returning rate", data.returningRate + "%", "Of identified human visitors") +
    stat("Sessions per visitor", data.averageSessions.toFixed(1), "Average sessions") +
    stat("Frequent visitors", data.frequentVisitors, "3+ recorded sessions") +
    '</div>' +
    periodReport("Daily visitor history", data.daily, "day") +
    periodReport("Weekly visitor history", data.weekly, "week") +
    periodReport("Monthly visitor history", data.monthly, "month") +
    '<div class="grid">' +
    breakdown("Traffic sources", data.trafficSources) +
    breakdown("Most selected weapons", data.weapons) +
    breakdown("Device type", data.devices) +
    breakdown("Device family", data.deviceFamilies) +
    breakdown("Operating system", data.operatingSystems) +
    breakdown("Browser", data.browsers) +
    '</div>' +
    '<section class="panel"><h2>Tracked interactions</h2>' +
    (data.eventsByName.length ? '<table><thead><tr><th>Interaction</th><th>Count</th></tr></thead><tbody>' +
      data.eventsByName.map((item) => '<tr><td>' + escapeHtml(item.name.replaceAll("_", " ")) + '</td><td>' + number(item.count) + '</td></tr>').join("") +
      '</tbody></table>' : '<p class="muted">No interaction records available.</p>') +
    '</section><div class="foot">CODM CALCULATOR · PUBLIC AGGREGATE ANALYTICS · No raw IP addresses, visitor IDs, session IDs or individual activity trails are included.<br>Report snapshot refreshed ' +
    escapeHtml(generated) + ' · Historical records remain represented as returned by the analytics archive.</div>' +
    '<script>window.addEventListener("load",()=>{window.focus();window.print()});</script></body></html>';
}

function downloadAnalyticsPdf(data: PublicAnalytics) {
  const reportWindow = window.open("", "_blank");
  if (!reportWindow) {
    throw new Error("Allow pop-ups for this site to save the analytics PDF.");
  }
  reportWindow.document.open();
  reportWindow.document.write(buildAnalyticsPrintHtml(data));
  reportWindow.document.close();
}

function PublicAnalyticsPage() {
  const [data, setData] = useState<PublicAnalytics | null>(null);
  const [period, setPeriod] = useState<"day" | "week" | "month">("day");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/public-codm-analytics`, {
        headers: { apikey: SUPABASE_KEY, Accept: "application/json" },
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load analytics.");
      setData(result as PublicAnalytics);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load analytics.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  const buckets = useMemo(() => {
    if (!data) return [];
    return period === "day" ? data.daily : period === "week" ? data.weekly : data.monthly;
  }, [data, period]);
  const maxViews = Math.max(1, ...buckets.map((item) => item.views));

  return <main className="min-h-screen bg-[#080a0f] px-4 py-6 text-white sm:px-7 lg:px-10">
    <div className="mx-auto max-w-7xl">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <p className="text-xs font-bold tracking-[0.32em] text-[#FF7300]">CODM CALCULATOR / OPEN ARCHIVE</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Website analytics</h1>
          <p className="mt-1 text-sm text-slate-400">A complete aggregate view of the website's recorded history.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 transition hover:border-[#FF7300]/60 hover:text-white disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
          <Link to="/" className="inline-flex items-center gap-2 rounded-lg border border-[#FF7300] px-4 py-2 text-sm text-slate-200 transition hover:bg-[#FF7300]/10">
            <ArrowLeft className="h-4 w-4" /> Back to calculator
          </Link>
        </div>
      </header>

      {error && <div role="alert" className="mt-5 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-300">{error}</div>}
      {loading && !data ? <div className="py-20 text-center text-sm text-slate-400">Loading the complete analytics archive…</div> : null}
      {data && <>
        <div className="mt-6 flex justify-end">
          <button
            onClick={() => {
              try {
                downloadAnalyticsPdf(data);
              } catch (err) {
                setError(err instanceof Error ? err.message : "Unable to create the PDF report.");
              }
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-[#FF7300] bg-[#FF7300]/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#FF7300]/20"
          >
            <Download className="h-4 w-4" /> Download PDF
          </button>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-slate-300">Historical coverage</p>
            <p className="mt-1 text-xs text-slate-500">
              {data.firstVisitAt ? new Date(data.firstVisitAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" }) : "No first visit"} ·
              {" "}{data.lastVisitAt ? new Date(data.lastVisitAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" }) : "No latest visit"}
            </p>
          </div>
          <span className="text-[10px] tracking-wider text-slate-500">ALL AVAILABLE RECORDS · PHILIPPINE TIME</span>
        </div>

        <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Page views" value={data.totalViews} note="All recorded page loads" />
          <Stat label="Unique visitors" value={data.uniqueVisitors} note="Anonymous human visitor counts" />
          <Stat label="Sessions" value={data.sessions} note="Recorded human browsing sessions" />
          <Stat label="Interactions" value={data.totalEvents} note="All tracked website actions" />
        </section>

        <section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Stat label="Calculations" value={data.calculations} note="Calculate button used" />
          <Stat label="Weapon selections" value={data.weaponSelections} note="Carousel selections" />
          <Stat label="Music toggles" value={data.musicToggles} note="Background music control" />
          <Stat label="Shares" value={data.shares} note="Share actions recorded" />
          <Stat label="GitHub clicks" value={data.githubClicks} note="Repository button clicks" />
        </section>

        <section className="mt-4 rounded-xl border border-white/10 bg-[#11151d] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-semibold">Visitors over time</h2><p className="mt-1 text-xs text-slate-500">Switch between daily, weekly and monthly totals. Every available period is included.</p></div>
            <div className="flex rounded-lg border border-white/10 bg-[#080a0f] p-1">
              {(["day", "week", "month"] as const).map((value) => <button key={value} onClick={() => setPeriod(value)} className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${period === value ? "bg-[#FF7300] text-slate-950" : "text-slate-400 hover:text-white"}`}>{value === "day" ? "Daily" : value === "week" ? "Weekly" : "Monthly"}</button>)}
            </div>
          </div>
          <div className="mt-5 flex h-56 items-end gap-1 overflow-x-auto border-b border-white/10 pb-1 sm:gap-2">
            {buckets.map((item) => {
              const height = item.views ? Math.max(3, item.views / maxViews * 78) : 1;
              return <div key={item.period} className="flex h-full min-w-8 flex-1 flex-col items-center">
                <div className="relative flex w-full flex-1 items-end justify-center">
                  {item.views > 0 && <span className="absolute text-[9px] tabular-nums text-slate-400" style={{ bottom: `calc(${height}% + 4px)` }}>{item.views}</span>}
                  <div className="w-full max-w-10 rounded-t-sm bg-[#FF7300]/80" style={{ height: `${height}%` }} />
                </div>
                <span className="mt-2 max-w-full truncate text-[9px] text-slate-500">{period === "day" ? item.period.slice(5) : period === "week" ? item.period.slice(5) : item.period}</span>
              </div>;
            })}
          </div>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="border-b border-white/10 text-slate-500"><tr><th className="py-3 pr-3 font-medium">{period === "day" ? "Date" : period === "week" ? "Week starting" : "Month"}</th><th className="py-3 px-3 text-right font-medium">Page views</th><th className="py-3 px-3 text-right font-medium">Unique visitors</th><th className="py-3 pl-3 text-right font-medium">Interactions</th></tr></thead>
              <tbody className="divide-y divide-white/5">{buckets.map((item) => <tr key={item.period}>
                <td className="py-3 pr-3 text-slate-300">{dateLabel(item.period, period)}</td>
                <td className="px-3 py-3 text-right tabular-nums text-slate-300">{number(item.views)}</td>
                <td className="px-3 py-3 text-right tabular-nums text-slate-300">{number(item.uniqueVisitors)}</td>
                <td className="py-3 pl-3 text-right tabular-nums text-slate-300">{number(item.interactions)}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </section>

        <section className="mt-4 grid gap-4 lg:grid-cols-2">
          <Breakdown title="Traffic sources" items={data.trafficSources} />
          <Breakdown title="Most selected weapons" items={data.weapons} />
        </section>
        <section className="mt-4 rounded-xl border border-white/10 bg-[#11151d] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Device intelligence</h2><span className="text-[10px] text-slate-500">AGGREGATED · NO DEVICE IDENTIFIERS</span></div>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <Breakdown title="Device type" items={data.devices} />
            <Breakdown title="Device family" items={data.deviceFamilies} />
            <Breakdown title="Operating system" items={data.operatingSystems} />
            <Breakdown title="Browser" items={data.browsers} />
          </div>
          <p className="mt-4 text-[10px] text-slate-500">Some older records were collected before browser, operating-system and device-family details were added.</p>
        </section>
        <section className="mt-4 rounded-xl border border-white/10 bg-[#11151d] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Visitor loyalty</h2><span className="text-[10px] text-slate-500">AGGREGATED SESSION METRICS</span></div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Stat label="Returning" value={data.returningVisitors} note="2+ recorded sessions" />
            <Stat label="New" value={data.newVisitors} note="1 recorded session" />
            <Stat label="Returning rate" value={`${data.returningRate}%`} note="Of identified human visitors" />
            <Stat label="Sessions / visitor" value={data.averageSessions.toFixed(1)} note="Average sessions" />
            <Stat label="Frequent visitors" value={data.frequentVisitors} note="3+ recorded sessions" />
          </div>
        </section>
        <section className="mt-4 rounded-xl border border-white/10 bg-[#11151d] p-4 sm:p-5">
          <h2 className="font-semibold">Tracked interactions</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.eventsByName.map((item) => <div key={item.name} className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.035] p-3 text-sm"><span className="capitalize text-slate-300">{item.name.replaceAll("_", " ")}</span><span className="tabular-nums text-slate-400">{number(item.count)}</span></div>)}</div>
        </section>
      </>}

      <footer className="mt-8 border-t border-white/10 pt-4 text-center text-[11px] text-slate-500">
        CODM CALCULATOR · PUBLIC AGGREGATE ANALYTICS · No raw IP addresses, visitor IDs, session IDs or individual activity trails are displayed.
        {data && <p className="mt-2 text-[10px] text-slate-600">Last refreshed {new Date(data.generatedAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })} · Cached for up to two minutes</p>}
      </footer>
    </div>
  </main>;
}
