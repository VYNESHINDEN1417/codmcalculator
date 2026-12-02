import { createFileRoute } from "@tanstack/react-router";
import { BoosterHelp } from "@/components/booster-help";
import { useEffect, useState, type CSSProperties } from "react";
import { Github } from "lucide-react";
import { Button } from "@/components/ui/button";
import chatgptLogo from "../../chatgpt.png";
import githubLogo from "../../github.png";
import lovableLogo from "../../lovable ai.webp";
import vercelLogo from "../../vercel.jpg";
import { Checkbox } from "@/components/ui/checkbox";
import { SigilTasks } from "@/components/sigil-tasks";
import { type TaskPlan, WEEK_MS } from "@/lib/sigil-tasks";
import gun1 from "@/assets/gun1.png";
import gun2 from "@/assets/gun2.png";
import gun3 from "@/assets/gun3.png";
import { countdownParts, formatManila, EVENT_DEADLINE_MS } from "@/lib/ph-time";
import { acquisitionPhrase, BOOSTER_SIGILS, calcSigils, parseSigils, STATUS_LABEL, TARGET_SIGILS, WEEKLY_SIGILS } from "@/lib/sigils";
import { trackCalculatorEvent } from "@/lib/analytics";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Weapon Event Countdown & Sigil Calculator" },
      { name: "description", content: "Featured weapons, live Philippine time, event countdown and sigil calculator." },
      { property: "og:title", content: "Weapon Event Countdown & Sigil Calculator" },
      { property: "og:description", content: "Featured weapons, live Philippine time, event countdown and sigil calculator." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});


const WEAPONS = [
  { name: "BAL27 CORE OF REASON", img: gun1 },
  { name: "STATIC-HV CORE OF FIRE", img: gun2 },
  { name: "ISO HEMLOCK CORE OF THUNDER", img: gun3 },
];

const FIRE_DUST = Array.from({ length: 124 }, (_, i) => {
  const random = (seed: number) => {
    const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return value - Math.floor(value);
  };
  const fromLeft = i < 78;
  // Emit along the full left and bottom edges, with a natural lower-left bias.
  const left = fromLeft
    ? -1 + random(i + 1) * 5
    : Math.pow(random(i + 211), 1.65) * 102;
  const bottom = fromLeft
    ? Math.pow(random(i + 421), 1.45) * 102
    : -1 + random(i + 631) * 5;
  const driftX = 115 + random(i + 841) * 285;
  const driftY = 155 + random(i + 1051) * 365;
  // A single continuous multi-bezier flight path: gentle wind drift, never
  // sharp waypoint corners or evenly spaced zigzags.
  const points: Array<[number, number]> = [[0, 0]];
  for (let segment = 1; segment <= 3; segment++) {
    const t = segment / 3;
    const x = driftX * t + (random(i * 17 + segment * 31) - 0.5) * 22;
    const y = -driftY * t + (random(i * 23 + segment * 43) - 0.5) * 26;
    points.push([x, y]);
  }
  const [p0, p1, p2, p3] = points;
  const controls = (a: [number, number], b: [number, number], seed: number) => {
    const dx = (b[0] - a[0]) / 3;
    const dy = (b[1] - a[1]) / 3;
    return [
      [a[0] + dx + (random(seed) - 0.5) * 30, a[1] + dy + (random(seed + 1) - 0.5) * 34],
      [a[0] + dx * 2 + (random(seed + 2) - 0.5) * 30, a[1] + dy * 2 + (random(seed + 3) - 0.5) * 34],
    ];
  };
  const pathParts = [`M 0 0`];
  [[p0!, p1!, i + 2901], [p1!, p2!, i + 3101], [p2!, p3!, i + 3301]].forEach(([a, b, seed]) => {
    const [c1, c2] = controls(a as [number, number], b as [number, number], seed as number);
    pathParts.push(`C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${(b as [number, number])[0].toFixed(1)} ${(b as [number, number])[1].toFixed(1)}`);
  });
  return {
    left,
    bottom,
    size: 1.1 + random(i + 1261) * 2.7,
    duration: 6.5 + random(i + 1471) * 8,
    delay: random(i + 1681) * -14,
    path: `path("${pathParts.join(" ")}")`,
    opacity: 0.32 + random(i + 2521) * 0.68,
  };
});

function FireDust() {
  return (
    <div className="fire-dust-layer" aria-hidden="true">
      <div className="fire-dust-glow" />
      {FIRE_DUST.map((particle, i) => (
        <span
          key={i}
          className="fire-dust-particle"
          style={{
            left: `${particle.left}%`,
            bottom: `${particle.bottom}%`,
            width: `${particle.size}px`,
            height: `${particle.size}px`,
            opacity: particle.opacity,
            animationDuration: `${particle.duration}s`,
            animationDelay: `${particle.delay}s`,
            offsetPath: particle.path,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}

function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function PhClock() {
  const now = useNow();
  const { date } = now ? formatManila(new Date(now)) : { date: "—" };
  return (
    <div className="text-center font-mono" aria-label="Current Philippine date">
      <div className="mt-1 text-[10px] text-foreground">{date}</div>
    </div>
  );
}

function Countdown() {
  const now = useNow();
  const c = countdownParts(now ?? 0);
  const cells = [
    ["DAYS", c.days],
    ["HRS", c.hours],
    ["MIN", c.minutes],
    ["SEC", c.seconds],
  ] as const;
  return (
    <div className="mx-auto w-full max-w-lg text-center" aria-label="Event countdown">
      <div className="text-[10px] text-foreground sm:text-xs">
        EVENT ENDS · DEC 10, 2026 · 8:00 AM PHT
      </div>
      {c.ended && now ? (
        <div className="mt-4 font-mono text-4xl font-bold text-primary">EVENT EXPIRED</div>
      ) : (
        <div className="mt-4 grid grid-cols-4 gap-2 font-mono">
          {cells.map(([l, v]) => (
            <div key={l} className="text-center">
              <div className="text-4xl font-bold tabular-nums text-primary sm:text-5xl">
                {now ? String(v).padStart(2, "0") : "--"}
              </div>
              <div className="text-[10px] text-foreground">{l}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SigilCalc({ onWarningChange }: { onWarningChange: (visible: boolean) => void }) {
  const now = useNow();
  const [raw, setRaw] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [res, setRes] = useState<ReturnType<typeof calcSigils> | null>(null);
  const [booster, setBooster] = useState(false);
  const [taskPlan, setTaskPlan] = useState<TaskPlan>();
  const calculate = (withBooster = booster, withPlan = taskPlan, quiet = false) => {
    const p = parseSigils(raw);
    if ("error" in p) {
      if (quiet) return;
      setError(p.error);
      setRes(null);
      return;
    }
    if (!Number.isSafeInteger(p.value + (withBooster ? BOOSTER_SIGILS : 0))) {
      setError("That number is too large.");
      setRes(null);
      onWarningChange(false);
      return;
    }
    setError(null);
    const result = calcSigils(p.value, Date.now(), undefined, withBooster, withPlan);
    setRes(result);
    trackCalculatorEvent("calculate");
    onWarningChange(result.status === "NOT ON TRACK");
  };
  return (
    <section className="mx-auto max-w-md text-center">
      <h2 aria-live="polite" className="font-mono text-sm font-bold text-foreground">
        EVENT STATUS: <span className="text-yellow-400">{res ? STATUS_LABEL[res.status] : "—"}</span>
      </h2>
      <p
        aria-live="polite"
        className="mt-1 font-mono text-xs font-bold text-foreground sm:text-sm"
      >
        SIGILS MO SA DEC 10: <span className="text-yellow-400">{res ? res.deadlineProjection : "—"}</span>
      </p>
      {res?.status === "ON TRACK" && (
        <p className="mt-1 font-mono text-xs font-bold uppercase text-foreground sm:text-sm" aria-live="polite">
          {(() => { const match = acquisitionPhrase(res.projectedAtMs).match(/^(500 sigils ka na sa )(.+?)( week of .+)$/); return match ? <>{match[1]}<span className="text-yellow-400">{match[2]}</span>{match[3]}</> : acquisitionPhrase(res.projectedAtMs); })()}
        </p>
      )}
      <p className="mt-3 font-mono text-xs font-bold tracking-[0.08em] text-yellow-400" aria-live="polite">
        <span className="inline-block" style={{ transform: "scale(2.4375)", transformOrigin: "center" }}>MINIMUM SIGIL: {Math.max(0, TARGET_SIGILS - Math.floor(Math.max(0, EVENT_DEADLINE_MS - (now ?? Date.now())) / WEEK_MS) * WEEKLY_SIGILS - (booster ? BOOSTER_SIGILS : 0))}</span>
      </p>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] items-center gap-2">
        <div className="flex min-w-0 items-center gap-1">
          <div className="flex h-8 min-w-0 flex-1 items-center justify-center rounded-md border border-primary bg-transparent px-1">
            <div className="flex min-w-0 items-center justify-center gap-1 whitespace-nowrap font-mono text-[9px] font-bold leading-none text-foreground sm:text-xs">
              <Checkbox
                id="new-sigil-booster"
                checked={booster}
                onCheckedChange={(checked) => {
                  const enabled = checked === true;
                  setBooster(enabled);
                  if (res) calculate(enabled);
                }}
                className="h-4 w-4 shrink-0"
              />
              <label htmlFor="new-sigil-booster" className="flex cursor-pointer items-center whitespace-nowrap leading-none">70 booster sigils</label>
            </div>
          </div>
          <BoosterHelp newBooster />
        </div>
        <div aria-hidden="true" className="h-8 w-px bg-white/80" />
        <div className="relative left-2 min-w-0">
          <SigilTasks plan={taskPlan} onChange={(plan) => {
            setTaskPlan(plan);
            calculate(booster, plan, true);
          }} />
        </div>
      </div>
      <input
        id="sigils"
        inputMode="numeric"
        maxLength={3}
        placeholder="Type mo dito Sigils mo"
        value={raw}
        onChange={(e) => {
          const digits = e.target.value.replace(/\\D/g, "").slice(0, 3);
          const limited = digits !== "" && Number(digits) > 500 ? "500" : digits;
          setRaw(limited);
          setRes(null);
          setError(null);
          onWarningChange(false);
        }}
        onKeyDown={(e) => e.key === "Enter" && calculate()}
        className="mt-1 w-full border-0 border-b border-border bg-transparent py-1 text-center font-mono text-3xl text-foreground outline-none placeholder:text-xl placeholder:text-foreground focus:border-primary"
      />
      <Button
        onClick={() => calculate()}
        className="calculate-btn mt-3 h-auto w-full rounded-full bg-primary py-2 font-mono font-bold tracking-[0.3em] text-primary-foreground hover:opacity-90"
      >
        CALCULATE
      </Button>
      {error && <p className="mt-4 font-mono text-sm text-destructive">{error}</p>}
      {res && (
        <div className="mt-3">
          <p className={`font-mono font-bold ${res.status === "NOT ON TRACK" ? "whitespace-nowrap text-xs leading-tight tracking-tight sm:text-sm text-destructive" : "text-xl sm:text-2xl text-live"}`}>
            {res.status === "MYTHIC UNLOCKED"
              ? "MYTHIC UNLOCKED"
              : res.status === "NOT ON TRACK"
                ? `${res.deadlineProjection} lang ang aabutin ng sigil mo sa Deadline`
                : `${res.weeksRequired} WEEK${res.weeksRequired === 1 ? "" : "S"} LEFT TO GRIND`}
          </p>
        </div>
      )}
    </section>
  );
}

export function Index() {
  const [uiScale, setUiScale] = useState(1);
  const [isLandscape, setIsLandscape] = useState(false);
  useEffect(() => {
    const orientation = window.matchMedia("(orientation: landscape)");
    const updateLayout = () => {
      const landscape = orientation.matches;
      setIsLandscape(landscape);
      setUiScale(landscape ? 1 : Math.max(0.65, Math.min(1.5, window.innerWidth / 390)));
    };
    updateLayout();
    orientation.addEventListener("change", updateLayout);
    window.addEventListener("resize", updateLayout);
    return () => {
      orientation.removeEventListener("change", updateLayout);
      window.removeEventListener("resize", updateLayout);
    };
  }, []);
  const [rotation, setRotation] = useState(0);
  const [showWarning, setShowWarning] = useState(false);
  const n = WEAPONS.length;
  const sel = ((rotation % n) + n) % n;
  const w = WEAPONS[sel];
  if (!w) return null;
  return (
    <div className="fixed inset-0 flex justify-center overflow-hidden"><main className="desktop-adaptive-main relative flex w-[390px] max-w-none flex-col overflow-hidden px-4 py-4" style={{ width: isLandscape ? "100%" : "390px", height: isLandscape ? "100dvh" : `${100 / uiScale}dvh`, transform: isLandscape ? "none" : `scale(${uiScale})`, transformOrigin: "top center" }}>
      <FireDust />
      <header className="desktop-left-header flex flex-col items-center gap-3">
        <PhClock />
        <Countdown />
      </header>

      <section className="desktop-left-weapons mt-4 text-center">
        <h1 className={`flex h-7 items-center justify-center whitespace-nowrap font-bold text-foreground sm:h-9 ${sel === 2 ? "text-[15px]" : "text-xl sm:text-3xl"}`} aria-live="polite">{w.name}</h1>
        <div className="weapon-carousel mt-2" aria-label="Featured weapons">
          {WEAPONS.map((weapon, i) => (
            <Button
              key={weapon.name}
              variant="ghost"
              onClick={() => {
                trackCalculatorEvent("weapon_select", { weapon: weapon.name });
                const offset = (i - sel + n) % n;
                if (offset === 1) setRotation((value) => value + 1);
                if (offset === 2) setRotation((value) => value - 1);
              }}
              aria-label={`Show ${weapon.name}`}
              aria-pressed={i === sel}
              className={`weapon-orbit ${i === 0 ? "weapon-orbit-bal27" : i === 1 ? "weapon-orbit-static-hv" : "weapon-orbit-iso-hemlock"}`}
              style={{ "--orbit-angle": `${(rotation - i) * 120}deg` } as CSSProperties}
            >
              <img src={weapon.img} alt={weapon.name} className="h-full w-full object-contain" draggable={false} />
            </Button>
          ))}
          {showWarning && (
            <p role="alert" className="carousel-warning pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-4 text-center text-3xl font-black leading-tight text-destructive sm:text-5xl">
              Sorry par, di ka aabot
            </p>
          )}
        </div>
      </section>

      <div className="desktop-right-content mt-4">
        <SigilCalc onWarningChange={setShowWarning} />
      </div>

      <div className="absolute bottom-3 left-3 z-10 w-[150px] text-left font-mono">
        <p className="mb-1 text-[8px] tracking-[0.16em] text-foreground/60">VIBE CODED WITH</p>
        <div className="grid grid-cols-4 gap-x-1">
          <div className="flex flex-col items-center gap-0.5 whitespace-nowrap text-[6px] tracking-tight text-foreground/65">
            <img src={lovableLogo} alt="" className="h-5 w-5 rounded-[5px] object-contain" />
            <span className="whitespace-nowrap">Lovable AI</span>
          </div>
          <div className="flex flex-col items-center gap-0.5 text-[6px] tracking-tight text-foreground/65">
            <img src={chatgptLogo} alt="" className="h-5 w-5 rounded-[5px] object-contain" />
            <span>ChatGPT</span>
          </div>
          <div className="flex flex-col items-center gap-0.5 text-[6px] tracking-tight text-foreground/65">
            <img src={githubLogo} alt="" className="h-5 w-5 rounded-[5px] object-contain" />
            <span>GitHub</span>
          </div>
          <div className="flex flex-col items-center gap-0.5 text-[6px] tracking-tight text-foreground/65">
            <img src={vercelLogo} alt="" className="h-5 w-5 rounded-[5px] object-contain" />
            <span>Vercel</span>
          </div>
        </div>
      </div>
      <footer className="desktop-right-footer mt-6 flex flex-col items-center gap-2 pt-1 pb-1 text-center font-mono text-xs tracking-[0.2em] text-foreground">
        <span className="-translate-y-5">VYNESHINDEN/TIMOTHY LOMIBAO</span>
        <Button asChild variant="outline" className="github-pulse mt-1 h-9 translate-y-2 rounded-full border-primary bg-transparent px-4 font-mono text-[10px] tracking-normal text-foreground hover:bg-primary/10 hover:text-foreground">
          <a href="https://github.com/VYNESHINDEN1417/codmcalculator" target="_blank" rel="noopener noreferrer" onClick={() => trackCalculatorEvent("github_repository_click")}>
            <Github aria-hidden="true" />
            View Github Repository
          </a>
        </Button>
      </footer>
    </main></div>
  );
}
