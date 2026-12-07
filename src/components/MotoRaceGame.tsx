import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ChevronDown, Volume2, VolumeX, X, Check } from "lucide-react";

// ============================================================== //
// MOTO RACE 1Min  - PakVIP style layout & race flow               //
// Timeline of every 60s period (seconds left on the clock):       //
//   60 > 23  betting + driver showcase (blue stage)                //
//   23 > 21  track slides in                                       //
//   21 > 18  start lights, bikes on the grid                       //
//   18 > 6   race (finish order = global result)                   //
//    6 > 0   podium                                                //
// Betting closes at 22s. Results come from the global feed:        //
// https://draw.ar-lottery01.com/MotoRace/MotoRace_1M/...           //
// All artwork is drawn in code (SVG/CSS), no external images.      //
// ============================================================== //

const MODE = { label: "MotoRace 1Min", sec: 60, code: "10501", feed: "MotoRace_1M" };
const DAY = 86400000;
const FEE = 0.02;
const LOCK_AT = 22;
const PLACES = [0, 1, 2] as const;
type Place = (typeof PLACES)[number];
const PLACE_NAME = ["1st", "2nd", "3rd"];

// ---------- server clock ----------
let serverOffset = 0;
let offsetLoaded = false;
async function syncServerTime() {
  if (offsetLoaded) return;
  offsetLoaded = true;
  try {
    const t0 = Date.now();
    const res = await fetch(window.location.origin + "/?t=" + t0, { method: "HEAD", cache: "no-store" });
    const date = res.headers.get("date");
    if (date) {
      const t1 = Date.now();
      const server = new Date(date).getTime() + 500;
      serverOffset = server - (t0 + t1) / 2;
      if (Math.abs(serverOffset) < 1500) serverOffset = 0;
    }
  } catch {}
}
const serverNow = () => Date.now() + serverOffset;
const pad = (n: number, l: number) => String(n).padStart(l, "0");
function ymd(dayStart: number) {
  const d = new Date(dayStart);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1, 2)}${pad(d.getUTCDate(), 2)}`;
}
function periodAt(now: number) {
  const dayStart = Math.floor(now / DAY) * DAY;
  const elapsed = Math.floor((now - dayStart) / 1000);
  const idx = Math.floor(elapsed / MODE.sec);
  const id = `${ymd(dayStart)}${MODE.code}${pad(idx + 1, 4)}`;
  const endAt = dayStart + (idx + 1) * MODE.sec * 1000;
  return { id, endAt, remaining: Math.max(0, Math.floor((endAt - now) / 1000)) };
}
const currentPeriod = () => periodAt(serverNow());

// ---------- colors ----------
const C = {
  bg: "#15131E", card: "#201D2B", card2: "#282537", card3: "#1A1824",
  border: "rgba(255,255,255,0.08)", text: "#E6EBF0", text2: "#9EA2A8", text3: "#6B6F78",
  green: "#18B660", red: "#FD565C", cyan: "#21D9CC", lime: "#BED921",
};
const GRAD = `linear-gradient(90deg, ${C.cyan}, ${C.lime})`;
// Driver colors 1-10
const BIKE: Record<number, string> = {
  1: "#EF2B2D", 2: "#4A5BF0", 3: "#F2A71B", 4: "#2DBE3C", 5: "#3AA0F0",
  6: "#B044E8", 7: "#B8642A", 8: "#20D2B4", 9: "#5C8FB0", 10: "#F2632A",
};
const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

// ---------- odds ----------
const ODDS = { num: 9.8, bsoe: 2 };

// ---------- picks ----------
type Side = "big" | "small" | "odd" | "even";
type Pick = { place: Place; kind: "num"; n: number } | { place: Place; kind: Side };
const SIDE_LABEL: Record<Side, string> = { big: "Big", small: "Small", odd: "Odd", even: "Even" };
const pickLabel = (p: Pick) => `${PLACE_NAME[p.place]} ${p.kind === "num" ? p.n : SIDE_LABEL[p.kind]}`;
const oddsOf = (p: Pick) => (p.kind === "num" ? ODDS.num : ODDS.bsoe);
const isBig = (v: number) => v >= 6;
function checkWin(p: Pick, order: number[]): boolean {
  const v = order[p.place]!;
  switch (p.kind) {
    case "num": return v === p.n;
    case "big": return isBig(v);
    case "small": return !isBig(v);
    case "odd": return v % 2 === 1;
    case "even": return v % 2 === 0;
  }
}

// ---------- seeded random ----------
function seedOf(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- sound ----------
let audioCtx: AudioContext | null = null;
function beep(freq: number, dur: number, vol = 0.2) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch {}
}

// ---------- storage ----------
type DrawRow = { id: string; order: number[] };
type Stats = Record<string, number[]>;
type BetRecord = {
  betId: string; period: string; pick: Pick; amount: number; contract: number;
  createdAt: number; settled: boolean; won?: boolean; order?: number[]; payout?: number;
};
const FEED_KEY = "winzo_moto_feed_1m";
const BET_KEY = "winzo_moto_user_bets";
const validOrder = (o: unknown): o is number[] =>
  Array.isArray(o) && o.length === 10 && new Set(o).size === 10 && o.every((n) => Number.isInteger(n) && n >= 1 && n <= 10);
function loadHistory(): DrawRow[] {
  try {
    const v = JSON.parse(localStorage.getItem(FEED_KEY) || "[]");
    return Array.isArray(v) ? v.filter((r) => r && typeof r.id === "string" && validOrder(r.order)) : [];
  } catch { return []; }
}
function saveHistory(rows: DrawRow[]) {
  try { localStorage.setItem(FEED_KEY, JSON.stringify(rows.slice(0, 200))); } catch {}
}
function loadBets(): BetRecord[] {
  try {
    const v = JSON.parse(localStorage.getItem(BET_KEY) || "[]");
    return Array.isArray(v) ? v.filter((b) => b && typeof b.betId === "string" && b.pick && typeof b.period === "string") : [];
  } catch { return []; }
}
function saveBets(list: BetRecord[]) {
  try { localStorage.setItem(BET_KEY, JSON.stringify(list.slice(0, 200))); } catch {}
}
const money = (n: number) => n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtTime = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)} ${pad(d.getHours(), 2)}:${pad(d.getMinutes(), 2)}:${pad(d.getSeconds(), 2)}`;
};

// ============================================================== //
// ARTWORK (pure SVG)                                              //
// ============================================================== //

function Wheel({ cx, cy, r, spin = 0 }: { cx: number; cy: number; r: number; spin?: number }) {
  return (
    <g transform={`rotate(${spin} ${cx} ${cy})`}>
      <circle cx={cx} cy={cy} r={r} fill="#16161a" />
      <circle cx={cx} cy={cy} r={r * 0.72} fill="#3a3a42" />
      <circle cx={cx} cy={cy} r={r * 0.62} fill="#cfd3da" />
      <circle cx={cx} cy={cy} r={r * 0.5} fill="#2a2a30" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <line key={a} x1={cx} y1={cy} x2={cx + Math.cos((a * Math.PI) / 180) * r * 0.58} y2={cy + Math.sin((a * Math.PI) / 180) * r * 0.58} stroke="#e8ebf0" strokeWidth={r * 0.12} strokeLinecap="round" />
      ))}
      <circle cx={cx} cy={cy} r={r * 0.14} fill="#9aa0aa" />
    </g>
  );
}

// Racer crouched on a sport bike, facing right. viewBox 200x140
function RiderBike({ n, width, spin = 0, flip = false }: { n: number; width: number; spin?: number; flip?: boolean }) {
  const col = BIKE[n]!;
  const dark = shade(col, -0.35);
  const light = shade(col, 0.25);
  return (
    <svg width={width} height={width * 0.7} viewBox="0 0 200 140" style={{ display: "block", overflow: "visible", transform: flip ? "scaleX(-1)" : undefined }}>
      <ellipse cx="100" cy="134" rx="80" ry="5" fill="rgba(0,0,0,.25)" />
      <path d="M45 108 L92 92 L100 100 L52 114 Z" fill="#2b2b31" />
      <path d="M150 64 L162 108" stroke="#b9bec7" strokeWidth="6" strokeLinecap="round" />
      <Wheel cx={45} cy={108} r={26} spin={spin} />
      <Wheel cx={160} cy={108} r={26} spin={spin} />
      <path d="M70 96 Q98 104 126 96 L120 84 L78 86 Z" fill="#33343c" />
      <path d="M14 58 L58 52 L80 60 L66 70 L30 70 Z" fill={col} stroke={dark} strokeWidth="1.5" />
      <circle cx="30" cy="61" r="7" fill="#fff" />
      <text x="30" y="64.5" fontSize="9" fontWeight="900" textAnchor="middle" fill={dark} fontStyle="italic" transform={flip ? "translate(60 0) scale(-1 1)" : undefined}>{n}</text>
      <path d="M60 66 Q78 54 112 56 L150 52 Q176 54 190 70 Q178 92 150 100 L128 102 Q100 100 80 92 Z" fill={col} stroke={dark} strokeWidth="1.5" />
      <path d="M150 52 Q176 54 190 70 L170 72 Q160 60 146 58 Z" fill={light} opacity=".7" />
      <path d="M148 52 L160 36 L168 40 L158 55 Z" fill="rgba(200,215,230,.75)" stroke="#8a95a5" strokeWidth="1" />
      <circle cx="122" cy="80" r="15" fill="#15151b" stroke="#fff" strokeWidth="2.5" />
      <text x="121" y="87" fontSize="19" fontWeight="900" textAnchor="middle" fill={light} fontStyle="italic" transform={flip ? "translate(242 0) scale(-1 1)" : undefined}>{n}</text>
      {/* rider */}
      <path d="M66 54 Q88 30 128 30 L136 44 Q110 48 92 60 Z" fill="#1d1c22" />
      <path d="M128 36 L152 54 L146 60 L124 46 Z" fill="#1d1c22" />
      <path d="M74 58 L108 74 L100 96 L90 94 L96 78 L70 66 Z" fill="#232228" />
      <path d="M90 94 L104 98 L100 104 L86 102 Z" fill="#f2f2f2" />
      <path d="M80 40 Q96 34 112 36" stroke={col} strokeWidth="4" fill="none" />
      <circle cx="138" cy="24" r="15" fill="#f4f6fa" stroke="#9aa3b2" strokeWidth="1.2" />
      <path d="M127 16 Q138 10 150 18" stroke={col} strokeWidth="4" fill="none" />
      <path d="M140 22 Q152 22 153 30 L141 32 Z" fill="#1a2230" />
    </svg>
  );
}

// Standing driver + bike, used on the showcase stage. viewBox 240x170
function DriverWithBike({ n, width }: { n: number; width: number }) {
  const col = BIKE[n]!;
  const dark = shade(col, -0.35);
  const light = shade(col, 0.3);
  const r = rng(n * 977);
  const skin = ["#f1c7a5", "#e2b08a", "#c98d66", "#f5d1b5"][Math.floor(r() * 4)]!;
  const hair = ["#3b2a20", "#1e1a18", "#6b3e22", "#8a5a2b"][Math.floor(r() * 4)]!;
  const beard = r() > 0.55;
  return (
    <svg width={width} height={width * (170 / 240)} viewBox="0 0 240 170" style={{ display: "block", overflow: "visible" }}>
      <ellipse cx="120" cy="164" rx="110" ry="6" fill="rgba(0,0,0,.3)" />
      {/* bike */}
      <Wheel cx={38} cy={134} r={28} />
      <Wheel cx={202} cy={134} r={28} />
      <path d="M190 84 L202 134" stroke="#b9bec7" strokeWidth="7" strokeLinecap="round" />
      <path d="M8 80 L60 72 L84 84 L64 94 L26 92 Z" fill={col} stroke={dark} strokeWidth="1.5" />
      <path d="M58 92 Q86 72 130 74 L186 70 Q216 74 232 92 Q218 118 186 126 L150 128 Q110 124 82 112 Z" fill={col} stroke={dark} strokeWidth="1.5" />
      <path d="M186 70 Q216 74 232 92 L208 94 Q196 80 182 78 Z" fill={light} opacity=".7" />
      <path d="M184 70 L198 50 L208 54 L196 74 Z" fill="rgba(200,215,230,.75)" stroke="#8a95a5" strokeWidth="1" />
      <circle cx="150" cy="104" r="17" fill="#15151b" stroke="#fff" strokeWidth="2.5" />
      <text x="149" y="112" fontSize="22" fontWeight="900" textAnchor="middle" fill={light} fontStyle="italic">{n}</text>
      <circle cx="24" cy="82" r="7" fill="#fff" />
      <text x="24" y="85.5" fontSize="9" fontWeight="900" textAnchor="middle" fill={dark} fontStyle="italic">{n}</text>
      {/* driver */}
      <DriverFigure x={92} y={6} scale={1} col={col} skin={skin} hair={hair} beard={beard} helmet />
    </svg>
  );
}

function DriverFigure({ x, y, scale, col, skin, hair, beard, helmet = false, medal }: {
  x: number; y: number; scale: number; col: string; skin: string; hair: string; beard: boolean; helmet?: boolean; medal?: string;
}) {
  const dark = shade(col, -0.3);
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {/* legs */}
      <path d="M14 92 L26 92 L27 146 L15 146 Z" fill={col} stroke={dark} strokeWidth="1" />
      <path d="M30 92 L42 92 L41 146 L29 146 Z" fill={col} stroke={dark} strokeWidth="1" />
      <path d="M19 96 L21 144 M35 96 L35 144" stroke="#fff" strokeWidth="2" opacity=".8" />
      <path d="M12 146 L28 146 L28 154 L8 154 Z" fill="#17171c" />
      <path d="M28 146 L44 146 L48 154 L28 154 Z" fill="#17171c" />
      {/* torso */}
      <path d="M8 40 Q28 32 48 40 L46 94 L10 94 Z" fill={col} stroke={dark} strokeWidth="1" />
      <path d="M9 52 L47 52 L47 62 L9 62 Z" fill="#fff" opacity=".9" />
      <path d="M26 40 L30 40 L30 94 L26 94 Z" fill={dark} opacity=".5" />
      {/* arms on hips */}
      <path d="M8 42 L-4 64 L8 84 L13 80 L5 64 L14 50 Z" fill={col} stroke={dark} strokeWidth="1" />
      <path d="M48 42 L60 64 L48 84 L43 80 L51 64 L42 50 Z" fill={col} stroke={dark} strokeWidth="1" />
      <circle cx="9" cy="83" r="4" fill="#17171c" />
      <circle cx="47" cy="83" r="4" fill="#17171c" />
      {/* collar + head */}
      <rect x="21" y="30" width="14" height="10" rx="3" fill="#d23a3a" />
      <ellipse cx="28" cy="20" rx="11" ry="13" fill={skin} />
      <path d="M17 16 Q18 4 30 5 Q40 6 39 17 Q36 10 28 11 Q21 11 17 16 Z" fill={hair} />
      {beard && <path d="M18 22 Q20 33 28 34 Q36 33 38 22 Q36 28 28 29 Q20 28 18 22 Z" fill={hair} />}
      <circle cx="24" cy="20" r="1.3" fill="#222" />
      <circle cx="32" cy="20" r="1.3" fill="#222" />
      <path d="M24 26 Q28 28 32 26" stroke="#8a4a3a" strokeWidth="1.2" fill="none" />
      {helmet && (
        <g>
          <circle cx="56" cy="68" r="13" fill="#f4f6fa" stroke="#9aa3b2" strokeWidth="1" />
          <path d="M45 62 Q56 56 67 64" stroke={col} strokeWidth="3" fill="none" />
          <path d="M50 70 Q58 66 67 70 L66 76 Q58 78 50 76 Z" fill="#2a3342" />
        </g>
      )}
      {medal && <circle cx="28" cy="48" r="5" fill={medal} stroke="#fff" strokeWidth="1.2" />}
    </g>
  );
}

// Number tile (header ranking / result strip)
function Tile({ n, size = 22, radius }: { n: number; size?: number; radius?: number }) {
  return (
    <span className="inline-flex items-center justify-center font-black italic shrink-0 text-white"
      style={{
        width: size, height: size, fontSize: size * 0.56, borderRadius: radius ?? size * 0.2,
        background: `linear-gradient(180deg, ${shade(BIKE[n]!, 0.18)}, ${shade(BIKE[n]!, -0.15)})`,
        boxShadow: `inset 0 -${size * 0.08}px 0 ${shade(BIKE[n]!, -0.35)}, 0 1px 2px rgba(0,0,0,.35)`,
        textShadow: "0 1px 1px rgba(0,0,0,.55)",
      }}>{n}</span>
  );
}

// Glossy ball with white center (betting balls)
function Ball({ n, size = 55 }: { n: number; size?: number }) {
  const col = BIKE[n]!;
  return (
    <span className="relative inline-flex items-center justify-center rounded-full shrink-0"
      style={{
        width: size, height: size,
        background: `radial-gradient(circle at 35% 28%, ${shade(col, 0.55)} 0%, ${col} 45%, ${shade(col, -0.4)} 100%)`,
        boxShadow: `0 ${size * 0.06}px ${size * 0.12}px rgba(0,0,0,.35)`,
      }}>
      <span className="rounded-full flex items-center justify-center font-bold"
        style={{
          width: size * 0.56, height: size * 0.56, fontSize: size * 0.34, color: shade(col, -0.6),
          background: "radial-gradient(circle at 40% 30%, #fff 0%, #f1f1f1 60%, #d9d9d9 100%)",
          boxShadow: "inset 0 -1px 2px rgba(0,0,0,.15)",
        }}>{n}</span>
      <span className="absolute rounded-full" style={{ width: size * 0.3, height: size * 0.14, top: size * 0.1, left: size * 0.2, background: "rgba(255,255,255,.45)", filter: "blur(1px)" }} />
    </span>
  );
}

// ============================================================== //
// STAGE (750 x 484 design canvas, scaled to screen width)         //
// ============================================================== //
const SW = 750;
const SH = 484;
const HEAD = 88;
const BODY = 322;
const TRACK_D = 2400;
const FINISH_TIMES = [11.3, 11.8, 12.3, 12.6, 12.9, 13.2, 13.5, 13.8, 14.1, 14.4];
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeRace = (p: number) => (p <= 0 ? 0 : p < 0.1 ? (5 * p * p) / 0.95 : (p - 0.05) / 0.95);
const easeOut = (p: number) => 1 - Math.pow(1 - clamp01(p), 3);

function shuffled(seedStr: string) {
  const r = rng(seedOf(seedStr));
  const a = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}

type BikeState = { n: number; x: number; prog: number };
function raceState(order: number[], t: number, seedStr: string): BikeState[] {
  const r = rng(seedOf(seedStr + "race"));
  const rank = new Map(order.map((n, i) => [n, i]));
  const out: BikeState[] = [];
  for (let n = 1; n <= 10; n++) {
    const i = n - 1;
    const x0 = 42 + 5.2 * i;
    const xf = 604 + 5.2 * i;
    const tf = FINISH_TIMES[rank.get(n) ?? 9]!;
    const amp = 22 + r() * 26;
    const freq = 0.09 + r() * 0.1;
    const ph = r() * Math.PI * 2;
    let x: number;
    if (t <= 0) x = x0;
    else if (t < tf) {
      const p = t / tf;
      x = x0 + (xf - x0) * easeRace(p) + amp * Math.sin(Math.PI * p) * Math.sin(2 * Math.PI * freq * t + ph) * Math.min(1, t / 1.5);
    } else x = xf + (t - tf) * 300;
    out.push({ n, x, prog: (x - x0) / (xf - x0) });
  }
  return out;
}

const HexPattern = memo(function HexPattern({ id, opacity = 0.12 }: { id: string; opacity?: number }) {
  return (
    <svg className="absolute inset-0" width="100%" height="100%" style={{ opacity }}>
      <defs>
        <pattern id={id} width="56" height="97" patternUnits="userSpaceOnUse" patternTransform="scale(1.4)">
          <path d="M28 0 L56 16 L56 48 L28 64 L0 48 L0 16 Z M28 64 L28 97" fill="none" stroke="#bfe8ff" strokeWidth="1.5" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
});

const Showroom = memo(function Showroom({ plain = false }: { plain?: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: "radial-gradient(ellipse 60% 75% at 50% 78%, #b8fbff 0%, #49c4ff 22%, #2a7bf0 48%, #1d4fd6 72%, #1838b0 100%)" }}>
      <HexPattern id={plain ? "hexA" : "hexB"} opacity={0.14} />
      {!plain && (
        <>
          <div className="absolute" style={{ left: -40, top: -20, width: 120, height: 8, background: "linear-gradient(90deg,transparent,#ffe27a)", transform: "rotate(-55deg)", transformOrigin: "right", opacity: 0.9 }} />
          <div className="absolute" style={{ right: -40, top: -20, width: 120, height: 8, background: "linear-gradient(270deg,transparent,#ffe27a)", transform: "rotate(55deg)", transformOrigin: "left", opacity: 0.9 }} />
          <div className="absolute right-0 bottom-0" style={{ width: 260, height: 220, opacity: 0.18, backgroundImage: "repeating-conic-gradient(#fff 0 25%, transparent 0 50%)", backgroundSize: "28px 28px", transform: "skewY(-18deg)", maskImage: "linear-gradient(90deg,transparent,#000)" }} />
        </>
      )}
      {/* platform */}
      <div className="absolute" style={{ left: -20, right: -20, bottom: -30, height: 110, background: "linear-gradient(180deg,#7fc4ff 0%,#2f6fe0 60%,#1a46b8 100%)", clipPath: "polygon(4% 30%, 50% 0%, 96% 30%, 100% 100%, 0% 100%)", opacity: 0.95 }} />
      <div className="absolute" style={{ left: -20, right: -20, bottom: 52, height: 30, background: "linear-gradient(90deg,transparent,#fff7c8 20%,#ffd36a 50%,#fff7c8 80%,transparent)", clipPath: "polygon(4% 100%, 50% 0%, 96% 100%, 96% 100%, 50% 8%, 4% 100%)", opacity: 0.9 }} />
    </div>
  );
});

function Flame({ t, dir }: { t: number; dir: 1 | -1 }) {
  // dir = 1 → bike moves right, flame trails to the left
  const parts = Array.from({ length: 14 }, (_, k) => {
    const life = ((t * 2.4 + k / 14) % 1);
    const r = rng(k * 131 + 7);
    return { life, dy: (r() - 0.5) * 30, s: 8 + r() * 14 };
  });
  return (
    <div className="absolute" style={{ left: dir === 1 ? -250 : 250, top: -40, width: 0, height: 0 }}>
      <div className="absolute" style={{ left: -100, top: -40, width: 200, height: 80, borderRadius: "50%", background: `radial-gradient(ellipse at ${dir === 1 ? "85%" : "15%"} 50%, #fff6c0 0%, #ffb52e 25%, #ff5a1f 55%, transparent 75%)`, filter: "blur(2px)", opacity: 0.95 }} />
      {parts.map((p, k) => (
        <span key={k} className="absolute rounded-full" style={{
          left: -dir * p.life * 220 + (dir === 1 ? 60 : -60), top: p.dy - p.life * 18,
          width: p.s * (1 - p.life * 0.7), height: p.s * (1 - p.life * 0.7),
          background: p.life < 0.4 ? "#ffe066" : "#ff7a2a", opacity: 1 - p.life,
        }} />
      ))}
    </div>
  );
}

function StatsPanel({ n, stats, lt }: { n: number; stats: Stats; lt: number }) {
  const s = stats[String(n)] || [0, 0, 0];
  const drop = easeOut((lt - 1.5) / 0.3);
  return (
    <div className="absolute overflow-hidden" style={{ left: 486, top: 24, width: 240, height: 277 }}>
      <div className="absolute inset-0" style={{ transform: `translateY(${(drop - 1) * 277}px)` }}>
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg,#e3efff 0%,#f4f9ff 70%,#d9f0ff 100%)", clipPath: "polygon(0 0,100% 0,100% 94%,50% 100%,0 96%)" }} />
        <div className="absolute" style={{ left: 18, right: 18, top: 0, height: 50, background: "linear-gradient(180deg,#2f7bff,#4fa2ff)", clipPath: "polygon(0 0,100% 0,88% 100%,12% 100%)" }} />
        <div className="absolute inset-x-0 text-center text-white" style={{ top: 6, fontSize: 28 }}>NO.{n}</div>
        <div className="absolute inset-x-0 text-center" style={{ top: 62, fontSize: 24, color: "#2f7bff" }}>Last 100 races</div>
        {[0, 1, 2].map((k) => {
          const p = easeOut((lt - 1.8 - k * 0.3) / 0.3);
          return (
            <div key={k} className="absolute flex items-center" style={{ left: 21 - (1 - p) * 230, top: 106 + 44 * k, width: 197, height: 30 }}>
              <span style={{ fontSize: 24, color: "#04060A", width: 44 }}>{PLACE_NAME[k]}</span>
              <span style={{ fontSize: 32, color: "#FB5B5B", fontWeight: 700, width: 44, textAlign: "center" }}>{s[k] ?? 0}</span>
              <span className="flex-1 flex items-center">
                <span style={{ flex: 1, height: 2, background: "#f08a4b" }} />
                {Array.from({ length: 9 }, (_, j) => <span key={j} style={{ width: 4, height: 18, marginLeft: 2, background: "#f0764b", transform: "skewX(-20deg)" }} />)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const TrackStrip = memo(function TrackStrip({ width, crowd, finish, start }: { width: number; crowd: boolean; finish?: number; start?: number }) {
  const people = useMemo(() => {
    if (!crowd) return [];
    const r = rng(42);
    const arr: { x: number; c: string; h: number; skin: string }[] = [];
    const cols = ["#e94b5b", "#f2a33a", "#4a7bd8", "#2fb36b", "#b05ad8", "#ffffff", "#e7d24a", "#3cc2c8", "#d86a9a"];
    const skins = ["#f1c7a5", "#c98d66", "#e2b08a", "#8d5a3b"];
    for (let x = 4; x < width; x += 7 + r() * 9) arr.push({ x, c: cols[Math.floor(r() * cols.length)]!, h: 13 + r() * 7, skin: skins[Math.floor(r() * skins.length)]! });
    return arr;
  }, [crowd, width]);
  const numbers = useMemo(() => {
    const cols: number[] = [];
    for (let x = 30; x < width; x += 480) cols.push(x);
    return cols;
  }, [width]);
  const top = crowd ? 46 : 14;
  return (
    <div className="absolute top-0 left-0" style={{ width, height: BODY, background: "#2a2a2e" }}>
      {crowd && (
        <div className="absolute left-0 right-0 top-0 overflow-hidden" style={{ height: 46, background: "linear-gradient(180deg,#cfe6f7 0%,#d6ecfa 55%,#8fbf5a 56%,#86b552 100%)" }}>
          {people.map((p, k) => (
            <span key={k} className="absolute" style={{ left: p.x, bottom: 2, width: 6, height: p.h }}>
              <span className="absolute left-0 right-0 bottom-0 rounded-t-[3px]" style={{ height: p.h - 5, background: p.c }} />
              <span className="absolute rounded-full" style={{ left: 0.5, top: 0, width: 5, height: 5, background: p.skin }} />
            </span>
          ))}
        </div>
      )}
      <div className="absolute left-0 right-0" style={{ top: top - 8, height: 8, background: "repeating-linear-gradient(90deg,#d01e2a 0 14px,#fff 14px 28px)" }} />
      <div className="absolute left-0 right-0" style={{ top, bottom: 10, background: "radial-gradient(#ffffff08 1px, transparent 1px) 0 0/5px 5px, linear-gradient(180deg,#2d2d31,#252528)" }} />
      {Array.from({ length: 11 }, (_, i) => (
        <div key={i} className="absolute left-0 right-0" style={{ top: 72 + 26 * i - (crowd ? 0 : 0), height: 1.5, background: "repeating-linear-gradient(90deg,rgba(255,255,255,.22) 0 46px,transparent 46px 120px)" }} />
      ))}
      {numbers.map((x) => Array.from({ length: 10 }, (_, i) => (
        <span key={`${x}-${i}`} className="absolute font-bold" style={{ left: x + 5.2 * i, top: 52 + 26 * i, fontSize: 15, color: "rgba(255,255,255,.35)" }}>{i + 1}</span>
      )))}
      {start !== undefined && (
        <div className="absolute" style={{ left: start, top, width: 14, height: BODY - top - 10, backgroundImage: "repeating-conic-gradient(#e8e8e8 0 25%, #222 0 50%)", backgroundSize: "7px 7px", transform: "skewX(11deg)", transformOrigin: "top" }} />
      )}
      {finish !== undefined && (
        <>
          <div className="absolute" style={{ left: finish, top, width: 16, height: BODY - top - 10, backgroundImage: "repeating-conic-gradient(#e8e8e8 0 25%, #222 0 50%)", backgroundSize: "8px 8px", transform: "skewX(11deg)", transformOrigin: "top" }} />
          <span className="absolute font-black italic whitespace-nowrap" style={{ left: finish + 36, top: 150, fontSize: 30, color: "rgba(255,255,255,.28)", transform: "rotate(78deg)", transformOrigin: "left top" }}>Race finish</span>
        </>
      )}
      <div className="absolute left-0 right-0 bottom-0" style={{ height: 10, background: "repeating-linear-gradient(90deg,#f2c230 0 10px,#1b1b1b 10px 20px)" }} />
    </div>
  );
});

function StartLights({ s }: { s: number }) {
  if (s > 21.05 || s < 17.6) return null;
  const on = (k: number) => s <= 21 - k * 0.8;
  const green = s <= 18.4;
  const fade = s < 18 ? clamp01((s - 17.6) / 0.4) : 1;
  return (
    <div className="absolute flex items-center justify-center gap-3 rounded-2xl" style={{ left: 375 - 90, top: 161 - 34, width: 180, height: 68, background: "linear-gradient(180deg,#2b2f3a,#11131a)", border: "3px solid #4a5060", boxShadow: "0 6px 20px rgba(0,0,0,.5)", opacity: fade }}>
      {[0, 1, 2].map((k) => {
        const c = green ? "#2cff6a" : on(k) ? "#ff2b2b" : "#3a3d46";
        return <span key={k} className="rounded-full" style={{ width: 40, height: 40, background: `radial-gradient(circle at 40% 35%, #fff 0%, ${c} 35%, ${shade(c.length === 7 ? c : "#3a3d46", -0.4)} 100%)`, boxShadow: green || on(k) ? `0 0 18px ${c}` : "none" }} />;
      })}
    </div>
  );
}

function RankFlags({ order }: { order: number[] }) {
  const grads = [["#F5ECC6", "#CD941F"], ["#F4F6F7", "#549DB7"], ["#F9D9C6", "#E16B41"]];
  return (
    <>
      {order.slice(0, 3).map((n, k) => (
        <div key={k} className="absolute flex items-center" style={{ left: 490 + (n - 1) * 6, top: 55 + (n - 1) * 26, width: 96, height: 25.6, opacity: 0.92, animation: "mrfade .3s ease-out" }}>
          <div className="absolute inset-0" style={{ background: `linear-gradient(90deg,${grads[k]![0]},${grads[k]![1]})`, clipPath: "polygon(0 0, 90px 0, 96px 100%, 6px 100%)" }} />
          <span className="relative text-white font-bold" style={{ marginLeft: 16, fontSize: 22, transform: "rotate(90deg)" }}>{k + 1}</span>
        </div>
      ))}
    </>
  );
}

function Tunnel() {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: "radial-gradient(circle at 50% 30%, #8fd8ff 0%, #2f86f0 12%, #1748b8 35%, #0b1f66 70%, #061136 100%)" }}>
      <div className="absolute inset-0" style={{ background: "repeating-radial-gradient(circle at 50% 30%, transparent 0 18px, rgba(120,190,255,.35) 18px 21px, transparent 21px 34px)" }} />
      {[[40, 30], [90, 40], [660, 30], [710, 40]].map(([x, y], k) => (
        <span key={k} className="absolute rounded-full" style={{ left: x, top: y, width: 26, height: 26, background: "#fff", boxShadow: "0 0 30px 12px rgba(200,235,255,.8)" }} />
      ))}
      <div className="absolute left-0 right-0 bottom-0" style={{ height: 130, background: "linear-gradient(180deg,#1a6fd0,#0a3a8a)", clipPath: "polygon(42% 0, 58% 0, 100% 100%, 0 100%)" }} />
      <div className="absolute left-0 right-0 bottom-0" style={{ height: 130, opacity: 0.35, backgroundImage: "repeating-linear-gradient(90deg,#9fe6ff 0 2px,transparent 2px 22px), repeating-linear-gradient(0deg,#9fe6ff 0 1px,transparent 1px 16px)", clipPath: "polygon(42% 0, 58% 0, 100% 100%, 0 100%)" }} />
    </div>
  );
}

function PodiumScene({ order, pt }: { order: number[]; pt: number }) {
  // pt = seconds since podium start (s=6)
  const [a, b, c] = [order[0]!, order[1]!, order[2]!];
  const figure = (n: number, x: number, y: number, sc: number, medal: string) => {
    const r = rng(n * 977);
    const skin = ["#f1c7a5", "#e2b08a", "#c98d66", "#f5d1b5"][Math.floor(r() * 4)]!;
    const hair = ["#3b2a20", "#1e1a18", "#6b3e22", "#8a5a2b"][Math.floor(r() * 4)]!;
    return <DriverFigure x={x} y={y} scale={sc} col={BIKE[n]!} skin={skin} hair={hair} beard={r() > 0.55} medal={medal} />;
  };
  const bikes = [b, a, c];
  const targets = [49.5, 270, 520];
  const widths = [180, 210, 180];
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Tunnel />
      {/* banner + podium */}
      <svg className="absolute" style={{ left: 375 - 163, top: 10 }} width="327" height="174" viewBox="0 0 327 174">
        <defs>
          <pattern id="chk" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#ddd" /><rect x="8" y="8" width="8" height="8" fill="#ddd" /><rect x="8" width="8" height="8" fill="#333" /><rect y="8" width="8" height="8" fill="#333" /></pattern>
        </defs>
        <rect x="6" y="6" width="5" height="160" fill="#555" />
        <rect x="316" y="6" width="5" height="160" fill="#555" />
        <path d="M8 10 Q163 24 318 10 L318 62 Q163 76 8 62 Z" fill="url(#chk)" stroke="#444" strokeWidth="2" />
        <text x="163" y="52" textAnchor="middle" fontSize="34" fontWeight="900" fill="#cfcfcf" stroke="#333" strokeWidth="2" letterSpacing="4">FINISH</text>
        <rect x="88" y="132" width="52" height="38" rx="3" fill="#d9dde3" /><text x="114" y="160" textAnchor="middle" fontSize="24" fontWeight="700" fill="#8a919c">2</text>
        <rect x="138" y="116" width="52" height="54" rx="3" fill="#f2c230" /><text x="164" y="152" textAnchor="middle" fontSize="30" fontWeight="700" fill="#a07812">1</text>
        <rect x="188" y="140" width="52" height="30" rx="3" fill="#e2763a" /><text x="214" y="162" textAnchor="middle" fontSize="20" fontWeight="700" fill="#9a4318">3</text>
      </svg>
      <svg className="absolute" style={{ left: 375 - 163, top: 10 }} width="327" height="174" viewBox="0 0 327 174">
        {figure(b, 92, 46, 0.56, "#c9d0da")}
        {figure(a, 141, 26, 0.6, "#f2c230")}
        {figure(c, 192, 56, 0.52, "#e2763a")}
      </svg>
      {bikes.map((n, k) => {
        const p = easeOut(pt / (0.4 * (k + 1)));
        const x = SW + widths[k]! * (k + 1) + (targets[k]! - SW - widths[k]! * (k + 1)) * p;
        return (
          <div key={k} className="absolute" style={{ left: x, top: BODY - widths[k]! * 0.7 - 6, filter: p < 1 ? `blur(${(1 - p) * 4}px)` : undefined }}>
            <RiderBike n={n} width={widths[k]!} />
          </div>
        );
      })}
      {/* medals drop then fly to the result bar */}
      {[1, 0, 2].map((rk, k) => {
        const t0 = 1 + k * 0.1;
        if (pt < t0) return null;
        const d = clamp01((pt - t0) / 0.3);
        const fly = clamp01((pt - t0 - 0.3 - rk * 0.3) / 0.6);
        if (fly >= 1) return null;
        const x0 = [340 + 30, 116 + 28, 577 + 28][rk]!;
        const y0 = -40 + (160 + 40) * d;
        const tx = 288 + [24.5, 161, 298.5][rk]!;
        const ty = BODY + 37;
        const f2 = fly * fly;
        const cols = ["#f2c230", "#c9d0da", "#e2763a"];
        return (
          <div key={rk} className="absolute flex items-center justify-center rounded-full font-black text-white" style={{
            left: x0 + (tx - x0) * f2 - 26, top: y0 + (ty - y0) * f2 - 22, width: 52, height: 44, opacity: d, fontSize: 26,
            background: `linear-gradient(180deg, ${shade(cols[rk]!, 0.25)}, ${cols[rk]})`, border: "3px solid #fff", transform: `scale(${1 - fly * 0.6})`, zIndex: 8,
          }}>{rk + 1}</div>
        );
      })}
    </div>
  );
}

const Stage = memo(function Stage({ history, stats, sound, onToggleSound, showMore, onToggleMore }: {
  history: DrawRow[]; stats: Stats; sound: boolean; onToggleSound: () => void; showMore: boolean; onToggleMore: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(375);
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 375));
    ro.observe(el);
    setW(el.clientWidth || 375);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    let id = 0;
    const loop = () => { setNow(serverNow()); id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  const per = periodAt(now);
  const s = (per.endAt - now) / 1000; // exact seconds left
  const sec = Math.floor(s);
  const result = useMemo(() => history.find((h) => h.id === per.id)?.order, [history, per.id]);
  const prev = useMemo(() => history.find((h) => h.id < per.id), [history, per.id]);
  const phase: "bet" | "race" | "wait" | "podium" = s > 23 ? "bet" : !result ? "wait" : s > 6 ? "race" : "podium";

  // ---- sounds ----
  const lastS = useRef(s);
  useEffect(() => {
    const a = lastS.current;
    lastS.current = s;
    if (!sound || a < s) return;
    const crossed = (v: number) => a > v && s <= v;
    if (result && (crossed(21) || crossed(20.2) || crossed(19.4))) beep(440, 0.25, 0.15);
    if (result && crossed(18.4)) beep(880, 0.5, 0.18);
    if (s > 23 && s < 28.5 && Math.floor(a) !== Math.floor(s)) beep(sec === 23 ? 880 : 520, 0.12, 0.12);
  }, [s, sec, sound, result]);

  // ---- result strip (bottom) ----
  const showCurrent = !!result && s <= 5.5;
  const stripRow = showCurrent ? { id: per.id, order: result! } : prev;

  // ---- race ----
  const raceT = 18 - s;
  const bikes = result ? raceState(result, raceT, per.id) : null;
  const headerOrder = useMemo(() => {
    if (!bikes) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    if (phase === "podium") return [...result!].reverse();
    if (s > 21) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    return [...bikes].sort((p, q) => p.prog - q.prog || q.n - p.n).map((b) => b.n);
  }, [bikes, phase, result, s]);
  // Re-sort only every 400ms like the original
  const sortRef = useRef<{ at: number; order: number[] }>({ at: 0, order: headerOrder });
  if (now - sortRef.current.at > 400 || phase !== "race") sortRef.current = { at: now, order: headerOrder };
  const chips = sortRef.current.order;

  // ---- showcase (betting phase) ----
  const e = 60 - s;
  const setIdx = e < 15 ? 0 : e < 30 ? 1 : 2;
  const setStart = [0, 15, 30][setIdx]!;
  const deck = shuffled(per.id);
  const five = setIdx === 1 ? deck.slice(5) : deck.slice(0, 5);
  const cyc = Math.floor((e - setStart) / 3);
  const lt = (e - setStart) - cyc * 3;
  const hi = five[cyc % 5]!;
  const fromRight = hi % 2 === 0;

  const scale = w / SW;
  const tr = 23 - s;

  return (
    <div ref={wrapRef} className="relative w-full overflow-hidden" style={{ height: SH * scale, background: "#0d1633" }}>
      <div className="absolute top-0 left-0 origin-top-left" style={{ width: SW, height: SH, transform: `scale(${scale})` }}>
        {/* ================= BODY ================= */}
        <div className="absolute left-0 overflow-hidden" style={{ top: HEAD, width: SW, height: BODY }}>
          {phase === "bet" && (
            <>
              <Showroom />
              {/* standing driver */}
              <div className="absolute" style={{ left: 78, top: 18 }}>
                <DriverWithBike n={hi} width={405} />
              </div>
              {lt >= 1.5 && <StatsPanel n={hi} stats={stats} lt={lt} />}
              {/* intro overlay: bike rides in with flames */}
              {lt < 1.8 && (
                <div className="absolute inset-0" style={{ transform: `translateX(${lt > 1.5 ? (fromRight ? -1 : 1) * SW * clamp01((lt - 1.5) / 0.3) : 0}px)`, zIndex: 3 }}>
                  <Showroom plain />
                  {(() => {
                    const p = clamp01(lt / 1);
                    const startX = fromRight ? SW + 200 : -200;
                    const x = startX + (SW / 2 - startX) * p;
                    const sc = lt > 1 ? 1 - 0.1 * clamp01((lt - 1) / 0.5) : 1;
                    return (
                      <div className="absolute" style={{ left: x, top: BODY / 2, transform: `scale(${sc})` }}>
                        <Flame t={lt} dir={fromRight ? -1 : 1} />
                        <div className="absolute" style={{ left: -200, top: -150 }}>
                          <RiderBike n={hi} width={400} spin={lt * 1440} flip={fromRight} />
                        </div>
                        {[-118, 118].map((dx, k) => (
                          <span key={k} className="absolute rounded-full" style={{
                            left: (fromRight ? -dx : dx) - (k ? 34 : 40) + (fromRight ? 0 : 0), top: 66 - (k ? 34 : 40), width: k ? 68 : 80, height: k ? 68 : 80,
                            border: "4px dashed rgba(140,240,255,.9)", boxShadow: "0 0 18px rgba(120,230,255,.9)", transform: `rotate(${lt * 720}deg)`,
                          }} />
                        ))}
                      </div>
                    );
                  })()}
                </div>
              )}
              {/* driver list */}
              <div className="absolute" style={{ left: 13, top: 9, zIndex: 9 }}>
                {five.map((n, k) => {
                  const on = n === hi;
                  return (
                    <div key={`${setIdx}-${n}`} className="absolute overflow-hidden" style={{
                      left: 0, top: (BODY / 5) * k, width: 78, height: 52, borderRadius: 4,
                      background: on ? "linear-gradient(180deg,#a26bff,#3d6fe0)" : "linear-gradient(180deg,#3f78e6,#2a58c8)",
                      border: on ? "2px solid #e9dbff" : "1px solid rgba(160,200,255,.6)", boxShadow: on ? "0 0 12px rgba(200,170,255,.9)" : "none",
                    }}>
                      <div className="absolute inset-0" style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.35) 1px, transparent 1.2px)", backgroundSize: "5px 5px", maskImage: "linear-gradient(45deg,#000,transparent 60%)" }} />
                      <div className="absolute" style={{ left: 9, top: 4 }}><RiderBike n={n} width={60} /></div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {(phase === "race" || phase === "wait") && (
            <div className="absolute inset-0">
              <TrackStrip width={SW} crowd={false} />
              {phase === "wait" && (
                <div className="absolute inset-0 flex items-center justify-center" style={{ background: "rgba(10,14,30,.55)" }}>
                  <span style={{ fontSize: 28, color: "#FD565C" }}>Motorace in progress...</span>
                </div>
              )}
              {phase === "race" && (
                <div className="absolute inset-0" style={{ transform: `translateX(${-SW * (1 - easeOut(tr / 0.5))}px)` }}>
                  {/* panning start section */}
                  {tr < 2.7 && (
                    <div className="absolute inset-0" style={{ opacity: 1 - clamp01((tr - 1.85) / 0.8) }}>
                      <div className="absolute top-0" style={{ left: -(3042 - SW) * clamp01((tr - 0.55) / 1.3) }}>
                        <TrackStrip width={3042} crowd={false} start={1160} />
                      </div>
                    </div>
                  )}
                  {tr > 1.85 && (
                    <div className="absolute inset-0" style={{ opacity: clamp01((tr - 1.85) / 0.8) }}>
                      <div className="absolute top-0" style={{ left: -TRACK_D * clamp01(easeRace(raceT / 11)) }}>
                        <TrackStrip width={SW + TRACK_D} crowd start={96} finish={TRACK_D + 650} />
                      </div>
                    </div>
                  )}
                  {/* bikes */}
                  {s <= 21 && bikes && bikes.map((b) => (
                    <div key={b.n} className="absolute" style={{ left: b.x, top: 34 + 26 * (b.n - 1), zIndex: 5 + b.n, display: b.x > SW + 60 ? "none" : undefined }}>
                      <RiderBike n={b.n} width={50} spin={raceT > 0 ? raceT * 1800 : 0} />
                    </div>
                  ))}
                  {s <= 6.7 && result && <div className="absolute inset-0" style={{ zIndex: 20 }}><RankFlags order={result} /></div>}
                  <div className="absolute inset-0" style={{ zIndex: 30 }}><StartLights s={s} /></div>
                </div>
              )}
            </div>
          )}

          {phase === "podium" && result && <PodiumScene order={result} pt={6 - s} />}
        </div>

        {/* ================= HEADER ================= */}
        <div className="absolute top-0 left-0 overflow-hidden" style={{ width: SW, height: HEAD, background: "linear-gradient(180deg,#30333f,#1c1e28)" }}>
          <div className="absolute" style={{ left: -100, right: -100, top: -40, bottom: -10, opacity: 0.22, backgroundImage: "repeating-conic-gradient(#fff 0 25%, transparent 0 50%)", backgroundSize: "54px 54px", transform: "perspective(180px) rotateX(38deg)", transformOrigin: "bottom" }} />
          {phase === "bet" ? (
            <>
              <span className="absolute text-white" style={{ left: 26, top: 30, fontSize: 24, lineHeight: "28px" }}>{per.id}</span>
              <div className="absolute flex flex-col items-end" style={{ right: 88, top: 14 }}>
                <span style={{ fontSize: 24, color: "#f5faff", lineHeight: "26px" }}>Time left to buy</span>
                <span className="flex items-center" style={{ gap: 2, marginTop: 4 }}>
                  {["0", "0", ":", ...pad(Math.max(0, sec - 23), 2).split("")].map((d, k) => d === ":" ? (
                    <span key={k} style={{ color: "#ff4a4a", fontSize: 28, lineHeight: "36px", width: 12, textAlign: "center" }}>:</span>
                  ) : (
                    <span key={k} className="font-black italic text-center" style={{ width: 23, fontSize: 32, lineHeight: "36px", background: "linear-gradient(180deg,#ffffff 30%,#aac9ff)", WebkitBackgroundClip: "text", color: "transparent" }}>{d}</span>
                  ))}
                </span>
              </div>
            </>
          ) : phase === "wait" ? (
            <span className="absolute inset-x-0 text-center" style={{ top: 26, fontSize: 32, color: "#FD565C" }}>Motorace in progress...</span>
          ) : (
            <>
              {chips.map((n, k) => (
                <div key={n} className="absolute" style={{ left: 26 + k * 58, top: 20, transition: "left .2s linear" }}><Tile n={n} size={48} radius={8} /></div>
              ))}
              <span className="absolute text-white font-bold" style={{ left: 612, top: 26, fontSize: 32, lineHeight: "32px" }}>1st</span>
            </>
          )}
          <button onClick={onToggleSound} className="absolute flex items-center justify-center rounded-full" style={{ right: 20, top: 20, width: 48, height: 48, background: "rgba(0,0,0,.35)", color: "#fff" }}>
            {sound ? <Volume2 style={{ width: 28, height: 28 }} /> : <VolumeX style={{ width: 28, height: 28 }} />}
          </button>
        </div>

        {/* ================= RESULT STRIP ================= */}
        <div className="absolute left-0 overflow-hidden" style={{ top: HEAD + BODY, width: SW, height: SH - HEAD - BODY, background: "linear-gradient(180deg,#1d2030,#14161f)" }}>
          <div className="absolute rounded-full" style={{ left: -40, top: 6, width: 150, height: 150, border: "10px solid rgba(220,60,70,.45)", borderRightColor: "transparent", borderBottomColor: "transparent", transform: "rotate(10deg)" }} />
          <div className="absolute" style={{ left: 180, right: 60, top: 18, bottom: 0, opacity: 0.25, backgroundImage: "radial-gradient(#3b5bd6 2px, transparent 2.5px)", backgroundSize: "12px 10px", maskImage: "linear-gradient(90deg,transparent,#000 40%,transparent)" }} />
          <span className="absolute text-white" style={{ left: 26, top: 24, fontSize: 24 }}>{stripRow?.id ?? "***loading***"}</span>
          <div className="absolute" style={{ left: 288, top: 13, width: 390, height: 48 }}>
            {[0, 1, 2].map((k) => {
              const n = stripRow?.order[k];
              const x = [24.5, 161, 298.5][k]!;
              return (
                <div key={k}>
                  <span className="absolute" style={{ left: x, top: 24, transform: "translate(-50%,-50%)", fontSize: 32, color: ["#F5ECC3", "#B5CFDC", "#DEAD93"][k] }}>{PLACE_NAME[k]}</span>
                  {n && <div key={`${stripRow?.id}-${n}`} className="absolute" style={{ left: x + 36, top: 0, animation: showCurrent ? "mrpop .45s ease-out" : undefined }}><Tile n={n} size={48} radius={8} /></div>}
                </div>
              );
            })}
          </div>
          <button onClick={onToggleMore} className="absolute flex items-center justify-center" style={{ right: 4, top: 10, width: 56, height: 56, color: "#DBEAFF" }}>
            <ChevronDown style={{ width: 36, height: 36, transform: showMore ? "rotate(180deg)" : undefined, transition: "transform .2s" }} />
          </button>
        </div>
      </div>
    </div>
  );
});

// ============================================================== //
// MAIN                                                            //
// ============================================================== //
export default function MotoRaceGame({
  phone, balance, onClose, onAdjustBalance, onRecordBet, onSettleBet, onDeposit, onWithdraw, onToast,
}: {
  phone: string;
  balance: number;
  onClose: () => void;
  onAdjustBalance: (delta: number) => void;
  onRecordBet?: (amount: number, meta: { round: string; pick: string }) => string | void;
  onSettleBet?: (betId: string, won: boolean, winAmount: number) => void;
  onDeposit: () => void;
  onWithdraw: () => void;
  onToast?: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  void phone; void onDeposit; void onWithdraw;
  const [cur, setCur] = useState(currentPeriod);
  const [sound, setSound] = useState(true);
  const [history, setHistory] = useState<DrawRow[]>(loadHistory);
  const [stats, setStats] = useState<Stats>({});
  const [bets, setBets] = useState<BetRecord[]>(loadBets);
  const [tab, setTab] = useState<Place>(0);
  const [pick, setPick] = useState<Pick | null>(null);
  const [unit, setUnit] = useState(1);
  const [qty, setQty] = useState(1);
  const [agreed, setAgreed] = useState(true);
  const [popup, setPopup] = useState<{ won: boolean; order: number[]; total: number; period: string } | null>(null);
  const [pending, setPending] = useState<{ won: boolean; order: number[]; total: number; period: string } | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [hisPage, setHisPage] = useState(1);
  const [recPage, setRecPage] = useState(1);
  const [openRec, setOpenRec] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);

  useEffect(() => { syncServerTime(); }, []);

  // ---------- global feed ----------
  const fetchFeed = useCallback(async () => {
    try {
      const res = await fetch(`https://draw.ar-lottery01.com/MotoRace/${MODE.feed}/GetHistoryIssuePage.json?ts=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const list = data?.data?.list;
      const st = data?.data?.statistics;
      if (st && typeof st === "object") setStats(st as Stats);
      if (!Array.isArray(list)) return;
      const fresh: DrawRow[] = [];
      for (const it of list) {
        const order = String(it?.premium ?? "").split(",").map((v) => Number(v.trim()));
        if (!validOrder(order)) continue;
        fresh.push({ id: String(it.issueNumber), order });
      }
      if (!fresh.length) return;
      setHistory((prev) => {
        const map = new Map<string, DrawRow>();
        [...fresh, ...prev].forEach((r) => { if (!map.has(r.id)) map.set(r.id, r); });
        const merged = [...map.values()].sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, 200);
        if (merged[0]?.id === prev[0]?.id && merged.length === prev.length) return prev;
        saveHistory(merged);
        return merged;
      });
    } catch {}
  }, []);

  const hasCurrent = history[0]?.id === cur.id;
  const tickRef = useRef(0);
  useEffect(() => { fetchFeed(); }, [fetchFeed]);
  useEffect(() => {
    const t = setInterval(() => {
      const next = currentPeriod();
      setCur((p) => (p.id === next.id && p.remaining === next.remaining ? p : next));
      tickRef.current += 1;
    }, 250);
    return () => clearInterval(t);
  }, []);
  // poll: every second while waiting for this period's result, otherwise every 10s
  useEffect(() => {
    const r = cur.remaining;
    if (!hasCurrent && r <= 21 && r >= 1) { fetchFeed(); return; }
    if (r % 10 === 0 || r === 59) fetchFeed();
  }, [cur.remaining, hasCurrent, fetchFeed]);

  // ---------- settle ----------
  useEffect(() => {
    if (!history.length) return;
    const map = new Map(history.map((h) => [h.id, h.order]));
    setBets((prev) => {
      let changed = false;
      const won: Record<string, number> = {};
      const done: Record<string, boolean> = {};
      const next = prev.map((b) => {
        if (b.settled) return b;
        const order = map.get(b.period);
        if (!order) return b;
        changed = true;
        const w = checkWin(b.pick, order);
        const payout = w ? Math.round(b.contract * oddsOf(b.pick) * 100) / 100 : 0;
        if (w) onAdjustBalance(payout);
        onSettleBet?.(b.betId, w, payout);
        won[b.period] = (won[b.period] || 0) + payout;
        done[b.period] = true;
        return { ...b, settled: true, won: w, order, payout };
      });
      if (changed) {
        saveBets(next);
        const period = Object.keys(done).sort().pop();
        if (period) {
          const total = won[period] || 0;
          setPending({ won: total > 0, order: map.get(period)!, total, period });
        }
      }
      return changed ? next : prev;
    });
  }, [history, onAdjustBalance, onSettleBet]);

  // show the win/lose popup once the race of that period is over
  useEffect(() => {
    if (!pending) return;
    if (pending.period === cur.id && cur.remaining > 1) return;
    setPopup(pending);
    setPending(null);
    if (sound) beep(pending.won ? 987 : 300, 0.3);
  }, [pending, cur.id, cur.remaining, sound]);

  const locked = cur.remaining <= LOCK_AT;
  useEffect(() => { if (locked) setPick(null); }, [locked]);

  const openBet = (p: Pick) => {
    if (locked) { onToast?.("Motorace in progress...", "error"); return; }
    setPick(p); setUnit(1); setQty(1);
  };
  const total = unit * qty;
  const contract = Math.round(total * (1 - FEE) * 100) / 100;
  const confirmBet = () => {
    if (!pick) return;
    if (locked) { onToast?.("Motorace in progress...", "error"); return; }
    if (!agreed) { onToast?.("Please agree to the pre-sale rules", "error"); return; }
    if (total > balance) { onToast?.("Insufficient balance", "error"); return; }
    onAdjustBalance(-total);
    const id = (onRecordBet?.(total, { round: cur.id, pick: pickLabel(pick) }) as string) || `moto_${Date.now()}`;
    const rec: BetRecord = { betId: id, period: cur.id, pick, amount: total, contract, createdAt: serverNow(), settled: false };
    setBets((prev) => { const n = [rec, ...prev]; saveBets(n); return n; });
    onToast?.("Bet successful", "success");
    if (sound) beep(740, 0.12);
    setPick(null);
    setRecPage(1);
  };

  // ---------- lists ----------
  const hisSize = 10;
  const hisTotal = Math.max(1, Math.ceil(history.length / hisSize));
  const hisRows = history.slice((hisPage - 1) * hisSize, hisPage * hisSize);
  const recSize = 10;
  const recTotal = Math.max(1, Math.ceil(bets.length / recSize));
  const recRows = bets.slice((recPage - 1) * recSize, recPage * recSize);

  const rowBtn: React.CSSProperties = { height: 40, borderRadius: 8, background: C.card2, boxShadow: `0 2px 0 0 ${C.card3}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", lineHeight: 1.1 };
  const pagerBtn = (disabled: boolean): React.CSSProperties => ({ width: 35, height: 35, borderRadius: 5, display: "flex", alignItems: "center", justifyContent: "center", background: disabled ? C.card2 : C.cyan, color: disabled ? "#646c7b" : "#000", pointerEvents: disabled ? "none" : undefined });
  const SectionHead = ({ title }: { title: string }) => (
    <div className="relative overflow-hidden" style={{ height: 64, borderRadius: "16px 16px 0 0", background: GRAD }}>
      <svg className="absolute right-2 top-1 opacity-25" width="90" height="56" viewBox="0 0 200 140"><path d="M14 58 L58 52 L80 60 L66 70 L30 70 Z M60 66 Q78 54 112 56 L150 52 Q176 54 190 70 Q178 92 150 100 L128 102 Q100 100 80 92 Z" fill="#000" /><circle cx="45" cy="108" r="26" fill="#000" /><circle cx="160" cy="108" r="26" fill="#000" /></svg>
      <div className="absolute inset-0" style={{ backgroundImage: "repeating-linear-gradient(115deg, rgba(255,255,255,.12) 0 6px, transparent 6px 14px)", maskImage: "linear-gradient(90deg,transparent 50%,#000)" }} />
      <h1 className="relative font-bold" style={{ fontSize: 18, padding: "16px 12px", color: "#000" }}>{title}</h1>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto select-none" style={{ backgroundColor: C.bg, color: C.text }}>
      <div className="max-w-[430px] mx-auto relative pb-6">
        {/* NavBar */}
        <div className="sticky top-0 z-40 h-12 flex items-center justify-center relative" style={{ backgroundColor: C.card }}>
          <button onClick={onClose} className="absolute left-2 p-2 active:scale-95"><ChevronLeft className="w-6 h-6" /></button>
          <span className="font-bold text-[17px]">MotoRace</span>
        </div>

        {/* Game canvas */}
        <Stage history={history} stats={stats} sound={sound} onToggleSound={() => setSound((v) => !v)} showMore={showMore} onToggleMore={() => { setShowMore((v) => !v); setHisPage(1); }} />

        <div className="relative">
          {/* History issues drop-down */}
          {showMore && (
            <div className="absolute inset-x-0 top-0 z-30" style={{ minHeight: "100%" }}>
              <div className="absolute inset-0" style={{ background: "#00000080", minHeight: 600 }} onClick={() => setShowMore(false)} />
              <div className="relative mx-auto overflow-hidden" style={{ width: "calc(100% - 26px)", borderRadius: "0 0 8px 8px" }}>
                <div className="text-center font-medium" style={{ height: 44, lineHeight: "44px", fontSize: 14, background: C.card2, color: C.text2 }}>Game history</div>
                <div style={{ background: C.card, padding: "0 10px", maxHeight: 330, overflowY: "auto" }}>
                  <div className="flex items-center" style={{ height: 33, fontSize: 12, color: "#646c7b", fontWeight: 500 }}>
                    <div style={{ width: 128, textAlign: "center" }}>Issue</div>
                    <div className="flex justify-between" style={{ width: 70, marginRight: 8 }}><span>1st</span><span>2nd</span><span>3rd</span></div>
                    <div className="flex-1 text-center">Result</div>
                  </div>
                  {hisRows.map((h, k) => (
                    <div key={h.id} className="flex items-center" style={{ height: 33, background: k % 2 ? C.card2 : "transparent", margin: "0 -10px", padding: "0 10px" }}>
                      <div style={{ width: 128, fontSize: 11, textAlign: "center", color: C.text }}>{h.id}</div>
                      <div className="flex justify-between" style={{ width: 70, marginRight: 8 }}>{h.order.slice(0, 3).map((n, i) => <Tile key={i} n={n} size={18} radius={4} />)}</div>
                      <div className="flex-1 flex justify-between">{h.order.slice(3).map((n, i) => <Tile key={i} n={n} size={16} radius={3} />)}</div>
                    </div>
                  ))}
                  {!hisRows.length && <div className="py-6 text-center text-xs" style={{ color: C.text3 }}>Loading...</div>}
                </div>
                <div className="flex items-center justify-between mx-auto" style={{ width: 171, height: 46, background: C.card, borderTop: `1px solid ${C.border}`, padding: "0 0", boxSizing: "content-box", paddingLeft: "calc(50% - 85px)", paddingRight: "calc(50% - 85px)" }}>
                  <button style={pagerBtn(hisPage <= 1)} onClick={() => setHisPage((p) => p - 1)}><ChevronLeft className="w-5 h-5" /></button>
                  <span style={{ fontSize: 12, color: C.text2 }}>{hisPage}/{hisTotal}</span>
                  <button style={pagerBtn(hisPage >= hisTotal)} onClick={() => setHisPage((p) => p + 1)}><ChevronRight className="w-5 h-5" /></button>
                </div>
              </div>
            </div>
          )}

          {/* Betting area */}
          <div className="mx-auto pt-[22px]" style={{ width: "calc(100% - 26px)" }}>
            <div className="relative rounded-[12px]" style={{ background: C.card, boxShadow: "0 2px 3px rgba(0,0,0,.1)" }}>
              <SectionHead title="Betting Area" />
              <div className="relative rounded-[12px] -mt-3 p-3" style={{ background: C.card }}>
                <div className="flex gap-[18px] mb-1">
                  {PLACES.map((k) => (
                    <button key={k} onClick={() => setTab(k)} className="relative font-bold" style={{ fontSize: 16, lineHeight: "16px", paddingBottom: 3, color: tab === k ? C.text : C.text2 }}>
                      {PLACE_NAME[k]} Number
                      {tab === k && <span className="absolute left-0 bottom-0 w-full" style={{ height: 2, opacity: 0.5, background: C.red }} />}
                    </button>
                  ))}
                </div>
                <p style={{ color: C.text2, fontSize: 12, marginBottom: 12, marginTop: 6 }}>
                  Select {PLACE_NAME[tab]} number <span style={{ color: C.red, fontWeight: 600 }}>(Odds {ODDS.num}X)</span>
                </p>
                <div key={tab} className="grid grid-cols-5 gap-2 mb-4 justify-items-center" style={{ animation: "mrballs .5s ease-out" }}>
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <button key={n} onClick={() => openBet({ place: tab, kind: "num", n })} className="active:scale-90 transition">
                      <Ball n={n} size={55} />
                    </button>
                  ))}
                </div>

                {([["Odd or Even", "Select the rank number as odd or even", ["odd", "even"]], ["Big or Small", "Select the rank number as Big (6&over) or Small (under 6)", ["big", "small"]]] as const).map(([title, desc, sides]) => (
                  <div key={title} className="mb-5 last:mb-2">
                    <div className="relative inline-block font-bold" style={{ fontSize: 16, lineHeight: "16px", paddingBottom: 3, marginBottom: 4 }}>
                      {title}
                      <span className="absolute left-0 bottom-0 w-full" style={{ height: 2, opacity: 0.5, background: C.red }} />
                    </div>
                    <p style={{ color: C.text2, fontSize: 12, marginBottom: 12 }}>{desc}</p>
                    <div className="grid gap-3">
                      {PLACES.map((pl) => (
                        <div key={pl} className="grid items-center" style={{ gridTemplateColumns: "25px 1fr 1fr", gap: 13 }}>
                          <span className="font-bold" style={{ fontSize: 10 }}>{PLACE_NAME[pl]}</span>
                          {sides.map((sd) => (
                            <button key={sd} onClick={() => openBet({ place: pl, kind: sd })} className="active:scale-95 transition" style={rowBtn}>
                              <span className="font-bold" style={{ fontSize: 15, color: C.text }}>{SIDE_LABEL[sd]}</span>
                              <span style={{ fontSize: 12, opacity: 0.7, color: C.text2 }}>{ODDS.bsoe}X</span>
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* My record */}
          <div className="mx-auto my-6 relative rounded-[12px]" style={{ width: "calc(100% - 26px)", background: C.card, boxShadow: "0 2px 3px rgba(0,0,0,.1)" }}>
            <SectionHead title="My Record" />
            <div className="relative -mt-3 rounded-[18px]" style={{ background: C.card, minHeight: 228 }}>
              {!bets.length ? (
                <div className="flex flex-col items-center justify-center" style={{ height: 228 }}>
                  <svg width="120" height="90" viewBox="0 0 120 90" className="mb-2 opacity-60"><rect x="20" y="18" width="80" height="58" rx="8" fill={C.card2} /><rect x="32" y="32" width="40" height="6" rx="3" fill={C.text3} /><rect x="32" y="46" width="56" height="6" rx="3" fill={C.text3} /><circle cx="92" cy="70" r="14" fill={C.card3} stroke={C.text3} strokeWidth="3" /><path d="M102 80 L112 88" stroke={C.text3} strokeWidth="4" strokeLinecap="round" /></svg>
                  <div style={{ color: C.text2, fontSize: 14 }}>No data</div>
                </div>
              ) : recRows.map((b) => {
                const v = b.pick.kind === "num" ? String(b.pick.n) : SIDE_LABEL[b.pick.kind];
                const badgeBg = b.pick.kind === "num" ? BIKE[b.pick.n]! : b.pick.kind === "big" ? "#fbb84d" : b.pick.kind === "small" ? "#7b8eff" : b.pick.kind === "odd" ? "#fd5358" : "#3ac967";
                const open = openRec === b.betId;
                return (
                  <div key={b.betId} className="mx-auto" style={{ width: "calc(100% - 24px)", borderBottom: `1px solid ${C.border}` }}>
                    <button className="w-full flex items-center text-left" style={{ minHeight: 66 }} onClick={() => setOpenRec(open ? null : b.betId)}>
                      <span style={{ width: 25, marginRight: 10, fontSize: 14, fontWeight: 500 }}>{PLACE_NAME[b.pick.place]}</span>
                      <span className="rounded-full flex items-center justify-center text-white font-medium shrink-0" style={{ width: 36, height: 36, marginRight: 6, background: badgeBg, fontSize: b.pick.kind === "num" ? 22 : 12 }}>{v}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-medium truncate" style={{ fontSize: 15, marginBottom: 4 }}>{b.period}</span>
                        <span className="block" style={{ fontSize: 12, color: C.text2 }}>{fmtTime(b.createdAt)}</span>
                      </span>
                      <span className="flex flex-col items-end">
                        {b.settled ? (
                          <span className="rounded-[10px] font-medium" style={{ padding: "2px 6px", fontSize: 13, marginBottom: 2, background: b.won ? "rgba(24,182,96,.15)" : "rgba(253,86,92,.15)", color: b.won ? C.green : C.red }}>{b.won ? "Succeed" : "Failed"}</span>
                        ) : (
                          <span className="rounded-[10px] font-medium" style={{ padding: "2px 6px", fontSize: 13, marginBottom: 2, background: "rgba(33,217,204,.15)", color: C.cyan }}>Pending</span>
                        )}
                        <span className="font-bold" style={{ fontSize: 12, color: !b.settled ? C.text2 : b.won ? C.green : C.red }}>
                          {!b.settled ? `Rs${money(b.amount)}` : b.won ? `+Rs${money(b.payout || 0)}` : `-Rs${money(b.amount)}`}
                        </span>
                      </span>
                    </button>
                    {open && (
                      <div className="pb-3">
                        <div style={{ fontSize: 16, lineHeight: "24px", marginBottom: 6 }}>Details</div>
                        <div className="flex flex-col gap-1.5">
                          {([
                            ["Order number", b.betId],
                            ["Period", b.period],
                            ["Purchase amount", `Rs${money(b.amount)}`],
                            ["Amount after tax", `Rs${money(b.contract)}`],
                            ["Tax", `Rs${money(b.amount - b.contract)}`],
                            ["Select", pickLabel(b.pick)],
                            ["Status", !b.settled ? "Pending" : b.won ? "Succeed" : "Failed"],
                            ["Win/lose", !b.settled ? "-" : b.won ? `+Rs${money(b.payout || 0)}` : `-Rs${money(b.amount)}`],
                            ["Order time", fmtTime(b.createdAt)],
                          ] as const).map(([l, val]) => (
                            <div key={l} className="flex items-center justify-between rounded" style={{ height: 28, padding: "0 10px", background: C.card2 }}>
                              <span style={{ fontSize: 12, color: C.text2 }}>{l}</span>
                              <span className="truncate ml-2" style={{ fontSize: 12, color: l === "Win/lose" && b.settled ? (b.won ? C.green : C.red) : C.text }}>{val}</span>
                            </div>
                          ))}
                          {b.order && (
                            <div className="flex items-center justify-between rounded" style={{ height: 28, padding: "0 10px", background: C.card2 }}>
                              <span style={{ fontSize: 12, color: C.text2 }}>Result</span>
                              <span className="flex items-center gap-1">{b.order.slice(0, 3).map((n, i) => <Tile key={i} n={n} size={18} radius={9} />)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {bets.length > 0 && (
              <div className="flex items-center justify-between mx-auto" style={{ width: 171, height: 46, padding: "8px 0" }}>
                <button style={pagerBtn(recPage <= 1)} onClick={() => setRecPage((p) => p - 1)}><ChevronLeft className="w-5 h-5" /></button>
                <span style={{ fontSize: 12, color: C.text2 }}>{recPage}/{recTotal}</span>
                <button style={pagerBtn(recPage >= recTotal)} onClick={() => setRecPage((p) => p + 1)}><ChevronRight className="w-5 h-5" /></button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Betting dialog */}
      {pick && (
        <div className="fixed inset-0 z-[60] flex flex-col justify-end items-center" style={{ background: "rgba(0,0,0,.6)" }} onClick={() => setPick(null)}>
          <div className="w-full max-w-[430px] animate-[mrup_.2s_ease-out]" onClick={(ev) => ev.stopPropagation()}>
            <div className="p-3" style={{ background: C.card, borderRadius: "16px 16px 0 0" }}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold" style={{ fontSize: 18, color: C.text2 }}>Select</span>
                  {pick.kind === "num" ? <Ball n={pick.n} size={32} /> : (
                    <span className="text-center font-medium" style={{ width: 75, height: 32, lineHeight: "32px", borderRadius: 5, fontSize: 16, background: GRAD, color: "#000" }}>{SIDE_LABEL[pick.kind]}</span>
                  )}
                  <span className="font-bold" style={{ fontSize: 18, color: C.cyan }}>{PLACE_NAME[pick.place]}</span>
                </div>
                <button onClick={() => setPick(null)}><X className="w-5 h-5" style={{ color: C.text2 }} /></button>
              </div>
              <div className="text-right font-medium" style={{ fontSize: 12, color: C.red }}>
                Bet, {money(total)} to return {money(contract * oddsOf(pick))}
              </div>
              <div style={{ borderBottom: `1px dashed ${C.border}`, margin: "12px 0" }} />
              <div className="flex items-center justify-between mb-4">
                <span style={{ fontSize: 16 }}>Balance</span>
                <div className="flex gap-2">
                  {[1, 10, 100, 1000].map((u) => (
                    <button key={u} onClick={() => setUnit(u)} className="text-center" style={{ width: 52, height: 30, borderRadius: 5, fontSize: 14, background: unit === u ? C.cyan : C.card2, color: unit === u ? "#000" : "#9EA2A8" }}>{u}</button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between mb-4">
                <span style={{ fontSize: 16 }}>Quantity</span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="flex items-center justify-center" style={{ width: 28, height: 28, borderRadius: 4, background: C.card2 }}>
                    <span style={{ width: 16, height: 2, background: "#adafb8" }} />
                  </button>
                  <input value={qty} inputMode="numeric" onChange={(ev) => setQty(Math.max(1, Math.min(9999, Number(ev.target.value.replace(/\D/g, "")) || 1)))}
                    className="text-center font-bold outline-none" style={{ width: 79, height: 28, borderRadius: 5, fontSize: 15, background: C.card2, color: C.text }} />
                  <button onClick={() => setQty((q) => Math.min(9999, q + 1))} className="flex items-center justify-center relative" style={{ width: 28, height: 28, borderRadius: 4, background: C.cyan }}>
                    <span style={{ width: 16, height: 2, background: "#000" }} />
                    <span className="absolute" style={{ width: 2, height: 16, background: "#000" }} />
                  </button>
                </div>
              </div>
              <div className="flex justify-end gap-2 mb-4">
                {[1, 5, 10, 20, 50, 100].map((m) => (
                  <button key={m} onClick={() => setQty(m)} className="text-center" style={{ width: 38, height: 30, borderRadius: 5, fontSize: 14, background: qty === m ? C.cyan : C.card2, color: qty === m ? "#000" : C.text2 }}>X{m}</button>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <button onClick={() => setAgreed((a) => !a)} className="rounded-full flex items-center justify-center" style={{ width: 20, height: 20, border: `1px solid ${C.cyan}`, background: agreed ? C.cyan : "transparent" }}>
                    {agreed && <Check className="w-3.5 h-3.5" style={{ color: "#000" }} />}
                  </button>
                  <span style={{ fontSize: 12, color: C.text2 }}>I agree</span>
                  <button onClick={() => setShowRules(true)} style={{ fontSize: 12, color: C.red }}>《Pre-sale rules》</button>
                </div>
                <div style={{ fontSize: 12 }}>Balance: <span className="font-bold" style={{ color: C.cyan }}>Rs{money(balance)}</span></div>
              </div>
            </div>
            <div className="flex" style={{ height: 60, background: C.card }}>
              <button onClick={() => setPick(null)} className="font-bold" style={{ width: 125, fontSize: 18, color: C.cyan, background: C.card2 }}>Cancel</button>
              <button onClick={confirmBet} className="flex-1 font-bold" style={{ fontSize: 18, background: GRAD, color: "#000" }}>Total amount Rs{money(total)}</button>
            </div>
          </div>
        </div>
      )}

      {/* Win / lose popup */}
      {popup && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-5" style={{ background: "rgba(0,0,0,.7)" }} onClick={() => setPopup(null)}>
          <div className="w-[300px] rounded-[20px] overflow-hidden relative animate-[mrpop_.35s_ease-out]" onClick={(ev) => ev.stopPropagation()}
            style={{ background: popup.won ? "linear-gradient(180deg,#ffb36b 0%,#ff7a2f 38%,#fff 38.2%)" : "linear-gradient(180deg,#a9c3e6 0%,#6f8fbf 38%,#fff 38.2%)" }}>
            <div className="text-center pt-6 pb-4 text-white">
              <div className="font-black" style={{ fontSize: 28 }}>{popup.won ? "Winning" : "No Winning"}</div>
              {popup.won ? <div className="font-black mt-1" style={{ fontSize: 30 }}>Rs{money(popup.total)}</div> : <div className="mt-1 opacity-90" style={{ fontSize: 14 }}>Better luck next time</div>}
            </div>
            <div className="px-5 pt-4 pb-5" style={{ color: "#333" }}>
              <div className="text-center mb-3" style={{ fontSize: 13, color: "#768ca6" }}>winning results</div>
              {popup.order.slice(0, 3).map((n, k) => (
                <div key={k} className="flex items-center justify-between mb-2.5">
                  <span className="font-medium" style={{ fontSize: 12, color: popup.won ? "#f9561b" : "#768ca6", width: 30 }}>{PLACE_NAME[k]}</span>
                  <Ball n={n} size={32} />
                  <span className="text-center text-white font-medium" style={{ width: 70, height: 30, lineHeight: "30px", borderRadius: 4, fontSize: 15, background: popup.won ? "linear-gradient(180deg,#ff9350,#f9561b)" : "linear-gradient(180deg,#a5c2e4,#7194c7)" }}>{isBig(n) ? "Big" : "Small"}</span>
                  <span className="text-center text-white font-medium" style={{ width: 70, height: 30, lineHeight: "30px", borderRadius: 4, fontSize: 15, background: popup.won ? "linear-gradient(180deg,#59c896,#13ac66)" : "linear-gradient(180deg,#a5c2e4,#7194c7)" }}>{n % 2 ? "Odd" : "Even"}</span>
                </div>
              ))}
              <div className="flex items-center justify-between mt-3 pt-3" style={{ borderTop: "1px dashed #ddd", fontSize: 12, color: "#768ca6" }}>
                <span>Current period</span><span style={{ color: "#333" }}>{popup.period}</span>
              </div>
              <button onClick={() => setPopup(null)} className="w-full mt-4 text-white font-bold" style={{ height: 40, borderRadius: 20, fontSize: 16, background: popup.won ? "linear-gradient(90deg,#ff9350,#f9561b)" : "linear-gradient(90deg,#a5c2e4,#7194c7)" }}>GO it</button>
            </div>
          </div>
        </div>
      )}

      {/* Pre-sale rules */}
      {showRules && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-5" style={{ background: "rgba(0,0,0,.75)" }} onClick={() => setShowRules(false)}>
          <div className="w-full max-w-sm rounded-2xl overflow-hidden" style={{ backgroundColor: C.card }} onClick={(ev) => ev.stopPropagation()}>
            <div className="py-3 text-center font-extrabold text-sm" style={{ background: GRAD, color: "#000" }}>Pre-sale rules</div>
            <div className="p-4 text-xs leading-relaxed space-y-2 max-h-[60vh] overflow-y-auto" style={{ color: C.text2 }}>
              <p>1. One race every minute with 10 bikes numbered 1-10. The finishing order is the result.</p>
              <p>2. Betting closes {LOCK_AT} seconds before the end of each period, when the race starts.</p>
              <p>3. 1st / 2nd / 3rd Number: pick the bike in that place ({ODDS.num}X). Odd/Even and Big (6-10) / Small (1-5) on that place pay {ODDS.bsoe}X.</p>
              <p>4. A {Math.round(FEE * 100)}% service fee is taken from each bet. Example: bet Rs100 → Rs98 after tax.</p>
              <p>5. Results come from the global MotoRace draw and are the same for every player. Bets cannot be cancelled.</p>
            </div>
            <button onClick={() => setShowRules(false)} className="w-full py-3 font-bold text-xs" style={{ borderTop: `1px solid ${C.border}`, color: C.cyan }}>Close</button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes mrup { 0% { transform: translateY(100%); } 100% { transform: translateY(0); } }
        @keyframes mrpop { 0% { transform: scale(.6); opacity: 0; } 70% { transform: scale(1.06); opacity: 1; } 100% { transform: scale(1); } }
        @keyframes mrfade { 0% { opacity: 0; } 100% { opacity: .92; } }
        @keyframes mrballs { 0% { transform: scale(.9); opacity: .4; } 100% { transform: scale(1); opacity: 1; } }
      `}</style>
    </div>
  );
}
