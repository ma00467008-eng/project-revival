import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronDown, Check, X, Volume2, Music, BookOpen, History, HelpCircle } from "lucide-react";

/* =====================================================================
   Chicken Road 2 – crossing game (InOut-style layout, original artwork)
   Play = place bet + first jump. GO = next lane. CASH OUT any time.
   ===================================================================== */

type Level = "EASY" | "MEDIUM" | "HARD" | "DAREDEVIL";

// Multipliers per lane – same tables the original game uses
const COEFS: Record<Level, number[]> = {
  EASY: [1.01, 1.03, 1.06, 1.1, 1.15, 1.19, 1.24, 1.3, 1.35, 1.42, 1.48, 1.56, 1.65, 1.75, 1.85, 1.98, 2.12, 2.28, 2.47, 2.7, 2.96, 3.28, 3.7, 4.11, 4.64, 5.39, 6.5, 8.36, 12.08, 23.24],
  MEDIUM: [1.08, 1.21, 1.37, 1.56, 1.78, 2.05, 2.37, 2.77, 3.24, 3.85, 4.62, 5.61, 6.91, 8.64, 10.99, 14.29, 18.96, 26.07, 37.24, 53.82, 82.36, 137.59, 265.35, 638.82, 2457.0],
  HARD: [1.18, 1.46, 1.83, 2.31, 2.95, 3.82, 5.02, 6.66, 9.04, 12.52, 17.74, 25.8, 38.71, 60.21, 97.34, 166.87, 305.94, 595.86, 1283.03, 3267.64, 10898.54, 62162.09],
  DAREDEVIL: [1.44, 2.21, 3.45, 5.53, 9.09, 15.3, 26.78, 48.7, 92.54, 185.08, 391.25, 894.28, 2235.72, 6096.15, 18960.33, 72432.75, 379632.82, 3608855.25],
};
const LEVELS: { key: Level; label: string; carMs: number }[] = [
  { key: "EASY", label: "Easy", carMs: 1500 },
  { key: "MEDIUM", label: "Medium", carMs: 1300 },
  { key: "HARD", label: "Hard", carMs: 1200 },
  { key: "DAREDEVIL", label: "Hardcore", carMs: 1000 },
];

// ---- game settings (edit here) ----
const RTP = 0.955; // return to player (InOut lists 95.5%)
const MIN_BET = 5;
const MAX_BET = 55000;
const MAX_WIN = 3000000;
const PRESETS = [80, 120, 300, 800];
const DEFAULT_BET = 120;
const CUR = "Rs";

// ---- field geometry (design units = screen px on a 420px wide phone) ----
const DESIGN_W = 420;
const LANE_W = 193;
const FIELD_H = 470;
const START_W = 176;
const FINISH_W = 460;
const ROAD_Y = 292; // manhole centre line
const CHICK_SCREEN_X = 90;
const HOLE = 126; // manhole size

const C = {
  page: "#313131",
  header: "#424242",
  balance: "#555555",
  panel: "#424242",
  panelBorder: "#4d4d4d",
  card: "#4b4b4b",
  chip: "#767676",
  text: "#ffffff",
  sub: "#a9a9a9",
  asphalt: "#716c69",
  green: "#3dc55b",
  greenDark: "#2f9c48",
  yellow: "#ffd04a",
  navy: "#3f5380",
};

const cf = (lvl: Level, i: number): number => COEFS[lvl][i] ?? 0;
const fmt = (n: number) => {
  const r = Math.round(n * 100) / 100;
  return r.toLocaleString("en-US", { minimumFractionDigits: r % 1 ? 2 : 0, maximumFractionDigits: 2 });
};
const rnd = () => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return (a[0] ?? 0) / 4294967296;
};
// chance to survive lane i (0-based): overall survival to lane i = RTP / coef[i]
const survive = (lvl: Level, i: number) => {
  const c = COEFS[lvl];
  const prev = i === 0 ? 1 : Math.min(1, RTP / (c[i - 1] ?? 1));
  const now = Math.min(1, RTP / (c[i] ?? 1));
  return prev <= 0 ? 0 : now / prev;
};
const laneX = (i: number) => START_W + i * LANE_W + LANE_W / 2;
const chickX = (pos: number, n: number) => (pos < 0 ? 88 : pos >= n ? START_W + n * LANE_W + 170 : laneX(pos));

type Phase = "idle" | "playing" | "moving" | "dead" | "won";
type Round = { id: string; betId: string; amount: number; level: Level; pos: number };
type Rec = { id: string; time: number; amount: number; level: Level; steps: number; coef: number; win: number };
type Car = { id: number; lane: number; kind: number; dur: number; t0: number; killer?: boolean; stopY?: number };
const CAR_H = [172, 172, 222, 222, 252, 236];
const CAR_FROM = -300;
const carY = (c: Car, now: number) => CAR_FROM + (FIELD_H + 360) * Math.min(1, (now - c.t0) / c.dur);

/* ---------------------------- sounds ---------------------------- */
let actx: AudioContext | null = null;
function beep(freqs: number[], dur = 0.08, type: OscillatorType = "square", vol = 0.05) {
  try {
    actx = actx || new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    let t = actx.currentTime;
    freqs.forEach((f) => {
      const o = actx!.createOscillator();
      const g = actx!.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(actx!.destination);
      o.start(t);
      o.stop(t + dur);
      t += dur * 0.9;
    });
  } catch {
    /* no audio */
  }
}

/* ---------------------------- artwork ---------------------------- */
const INK = "#3b2a20";

function ChickenArt({ dead, blink, size = 140 }: { dead?: boolean; blink?: boolean; size?: number }) {
  if (dead) {
    // flattened chicken lying on its back with tyre marks
    return (
      <svg viewBox="0 0 160 160" width={size} height={size}>
        <ellipse cx="80" cy="132" rx="60" ry="9" fill="rgba(0,0,0,.22)" />
        <g transform="rotate(-28 80 86)">
          <path d="M26 92 C 20 52, 64 36, 98 44 C 136 52, 148 82, 136 108 C 124 134, 34 134, 26 92 Z" fill="#fff" stroke={INK} strokeWidth="5" />
          <path d="M58 70 l10 22 M70 68 l10 22 M50 82 h36 M54 94 h34" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M70 108 l8 16 M82 106 l8 16 M64 118 h28" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <circle cx="40" cy="62" r="17" fill="#ffe873" stroke={INK} strokeWidth="4.5" />
          <path d="M33 55 l14 14 M47 55 l-14 14" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M98 44 q4 -20 18 -14 q8 -14 20 -2 q12 -2 10 12 q-24 0 -48 4z" fill="#e8322e" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M140 40 l20 -6 l-10 16z" fill="#f6b21a" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M120 128 l14 18 m-4 -20 l18 10 M36 120 l-14 18 m6 -22 l-20 8" stroke="#f39c1a" strokeWidth="7" strokeLinecap="round" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 160 160" width={size} height={size}>
      <ellipse cx="80" cy="150" rx="46" ry="7" fill="rgba(0,0,0,.22)" />
      <path d="M66 132 v14 m-9 0 h18 M94 132 v14 m-9 0 h18" stroke="#f39c1a" strokeWidth="7" strokeLinecap="round" />
      {/* body */}
      <path d="M24 98 C 16 58, 44 26, 84 28 C 124 30, 142 64, 136 100 C 130 138, 34 146, 24 98 Z" fill="#fff" stroke={INK} strokeWidth="5" />
      <path d="M30 112 c 20 18 70 22 98 0" stroke="#e4e4e4" strokeWidth="7" fill="none" strokeLinecap="round" />
      {/* tail */}
      <path d="M26 74 c -14 -8 -20 6 -14 14 c -10 6 -4 18 8 14" fill="#fff" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
      {/* wing */}
      <path d="M40 92 c 6 -18 34 -22 44 -4 c 6 12 -4 26 -20 26 c -14 0 -28 -8 -24 -22z" fill="#f4f4f4" stroke={INK} strokeWidth="4.5" />
      <path d="M52 100 c 8 6 18 6 24 0" stroke="#cfcfcf" strokeWidth="4" fill="none" strokeLinecap="round" />
      {/* comb */}
      <path d="M72 34 q-2 -22 16 -18 q6 -16 22 -4 q16 -6 14 12 q-6 6 -10 10 q-20 -4 -42 0z" fill="#e8322e" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      {/* eyes */}
      <circle cx="96" cy="60" r="18" fill="#ffe873" stroke={INK} strokeWidth="4.5" />
      <circle cx="124" cy="58" r="16" fill="#ffe873" stroke={INK} strokeWidth="4.5" />
      {blink ? (
        <path d="M86 60 h18 M115 58 h16" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="101" cy="61" r="6.5" fill="#20160f" />
          <circle cx="128" cy="59" r="6" fill="#20160f" />
          <circle cx="103" cy="58" r="2" fill="#fff" />
          <circle cx="130" cy="56" r="1.8" fill="#fff" />
        </>
      )}
      {/* beak + wattle */}
      <path d="M120 72 l26 4 l-22 12z" fill="#f6b21a" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M118 86 q6 16 -6 18 q-10 -8 0 -18z" fill="#e8322e" stroke={INK} strokeWidth="3.5" />
      <ellipse cx="88" cy="80" rx="7" ry="4" fill="#ffb3a8" opacity=".8" />
    </svg>
  );
}

function Grate({ dark, light, slot }: { dark: string; light: string; slot: string }) {
  const s = HOLE / 2;
  const xs = [-36, -26, -16, -6, 4, 14, 24, 34];
  return (
    <>
      <circle cx={s} cy={s} r={s - 2} fill={dark} stroke="#2a2a2a" strokeWidth="3" />
      <circle cx={s} cy={s} r={s - 10} fill={light} stroke="rgba(0,0,0,.35)" strokeWidth="3" />
      {xs.map((x) => {
        const h1 = 20 - Math.abs(x + 1) * 0.18;
        return (
          <g key={x}>
            <rect x={s + x - 2.5} y={s - 44 + Math.abs(x + 1) * 0.16} width="5" height={h1} rx="2.5" fill={slot} />
            <rect x={s + x - 2.5} y={s + 24} width="5" height={h1} rx="2.5" fill={slot} />
          </g>
        );
      })}
      <path d={`M${s + 22} ${s - 50} L${s - 14} ${s + 52}`} stroke="rgba(255,255,255,.10)" strokeWidth="12" />
    </>
  );
}

function Manhole({ text, state }: { text: string; state: "next" | "far" | "gold" | "crash" }) {
  const s = HOLE / 2;
  if (state === "gold") {
    return (
      <svg viewBox={`0 0 ${HOLE} ${HOLE}`} width={HOLE} height={HOLE}>
        <circle cx={s} cy={s} r={s - 2} fill="#d99a12" stroke={INK} strokeWidth="3" />
        <circle cx={s} cy={s} r={s - 10} fill="#f7c531" stroke="#c88d10" strokeWidth="4" />
        {[-36, -26, -16, -6, 4, 14, 24, 34].map((x) => (
          <g key={x}>
            <rect x={s + x - 2.5} y={s - 44} width="5" height="16" rx="2.5" fill="#8f6408" />
            <rect x={s + x - 2.5} y={s + 28} width="5" height="16" rx="2.5" fill="#8f6408" />
          </g>
        ))}
        {/* roast chicken emblem */}
        <ellipse cx={s - 2} cy={s + 2} rx="26" ry="17" fill="#c98a2b" stroke="#7a4f12" strokeWidth="3" />
        <ellipse cx={s - 8} cy={s - 2} rx="10" ry="6" fill="#dca350" />
        <path d={`M${s + 18} ${s - 8} l12 -10 m-4 14 l14 -6 M${s - 20} ${s - 10} l-8 -10`} stroke="#7a4f12" strokeWidth="5" strokeLinecap="round" />
        <circle cx={s + 30} cy={s - 18} r="4" fill="#fff3d6" stroke="#7a4f12" strokeWidth="2" />
        <circle cx={s + 32} cy={s - 6} r="4" fill="#fff3d6" stroke="#7a4f12" strokeWidth="2" />
        <path d={`M${s + 4} ${s + 4} l8 8 m0 -8 l-8 8`} stroke="#7a4f12" strokeWidth="2.5" />
        <path d={`M${s + 22} ${s - 50} L${s - 14} ${s + 52}`} stroke="rgba(255,255,255,.16)" strokeWidth="12" />
      </svg>
    );
  }
  const crash = state === "crash";
  return (
    <svg viewBox={`0 0 ${HOLE} ${HOLE}`} width={HOLE} height={HOLE}>
      {crash ? <Grate dark="#6e2a22" light="#8e3a30" slot="#4e1a14" /> : <Grate dark="#4d4d4f" light="#5e5f61" slot="#38393b" />}
      <text
        x={s}
        y={s + 10}
        textAnchor="middle"
        fontSize={text.length > 9 ? 17 : text.length > 7 ? 21 : text.length > 5 ? 27 : 31}
        fontWeight="800"
        fill={state === "far" ? "#e6e6e6" : "#fff"}
        stroke="#3a3a3c"
        strokeWidth="6"
        paintOrder="stroke"
        fontFamily="Montserrat, Arial, sans-serif"
      >
        {text}
      </text>
    </svg>
  );
}

function Barrier() {
  return (
    <svg viewBox="0 0 152 78" width="152" height="78">
      <rect x="24" y="50" width="18" height="26" rx="4" fill="#d6dae3" stroke={INK} strokeWidth="3" />
      <rect x="110" y="50" width="18" height="26" rx="4" fill="#d6dae3" stroke={INK} strokeWidth="3" />
      <rect x="4" y="14" width="144" height="42" rx="7" fill="#f8b324" stroke={INK} strokeWidth="3.5" />
      <rect x="6" y="16" width="140" height="10" rx="4" fill="#ffd25a" />
      <clipPath id="cr2bar"><rect x="7" y="27" width="138" height="26" rx="3" /></clipPath>
      <g clipPath="url(#cr2bar)">
        <rect x="7" y="27" width="138" height="26" fill="#404654" />
        {Array.from({ length: 10 }).map((_, i) => (
          <path key={i} d={`M${i * 18 - 8} 53 l15 -26 h10 l-15 26z`} fill="#f8b324" />
        ))}
      </g>
      <rect x="24" y="4" width="18" height="14" rx="4" fill="#d6dae3" stroke={INK} strokeWidth="3" />
      <rect x="110" y="4" width="18" height="14" rx="4" fill="#d6dae3" stroke={INK} strokeWidth="3" />
    </svg>
  );
}

// top-down vehicles, front facing down
function CarArt({ kind }: { kind: number }) {
  const o = "#2b2b2b";
  const wheels = (w: number, h: number) => (
    <g fill="#222">
      <rect x="-4" y={h * 0.18} width="8" height="22" rx="3" />
      <rect x={w - 4} y={h * 0.18} width="8" height="22" rx="3" />
      <rect x="-4" y={h * 0.72} width="8" height="22" rx="3" />
      <rect x={w - 4} y={h * 0.72} width="8" height="22" rx="3" />
    </g>
  );
  if (kind === 0 || kind === 1) {
    // taxi / police
    const body = kind === 0 ? "#f5b81c" : "#2f3238";
    return (
      <svg viewBox="-6 -4 102 172" width="102" height="172">
        {wheels(90, 164)}
        <rect x="0" y="0" width="90" height="164" rx="22" fill={body} stroke={o} strokeWidth="4" />
        {kind === 1 && <rect x="4" y="44" width="82" height="70" rx="6" fill="#f2f2f2" />}
        <rect x="12" y="20" width="66" height="24" rx="8" fill="#3c5c5c" stroke={o} strokeWidth="3" />
        <rect x="10" y="50" width="70" height="56" rx="10" fill={kind === 0 ? "#f8c943" : "#f2f2f2"} stroke={o} strokeWidth="3" />
        {kind === 0 ? (
          <rect x="30" y="68" width="30" height="16" rx="4" fill="#d9531e" stroke={o} strokeWidth="2.5" />
        ) : (
          <g>
            <rect x="18" y="70" width="18" height="12" rx="3" fill="#e5262a" />
            <rect x="36" y="70" width="18" height="12" fill="#444" />
            <rect x="54" y="70" width="18" height="12" rx="3" fill="#2f5bea" />
          </g>
        )}
        <rect x="12" y="110" width="66" height="28" rx="8" fill="#3c5c5c" stroke={o} strokeWidth="3" />
        <rect x="10" y="148" width="16" height="9" rx="3" fill="#fff6c4" stroke={o} strokeWidth="2" />
        <rect x="64" y="148" width="16" height="9" rx="3" fill="#fff6c4" stroke={o} strokeWidth="2" />
      </svg>
    );
  }
  if (kind === 2 || kind === 3) {
    // ice-cream truck
    const cab = kind === 2 ? "#2f8fd8" : "#4aa3e0";
    return (
      <svg viewBox="-6 -4 112 222" width="112" height="222">
        {wheels(100, 214)}
        <rect x="0" y="0" width="100" height="140" rx="10" fill={kind === 2 ? "#bfe3fb" : "#f1f1f1"} stroke={o} strokeWidth="4" />
        <rect x="-2" y="10" width="10" height="110" fill="#ef5da8" />
        <circle cx="50" cy="78" r="28" fill="#f37cbf" stroke="#c94894" strokeWidth="4" />
        <circle cx="50" cy="100" r="16" fill="#f9a9d6" stroke="#c94894" strokeWidth="3" />
        <path d="M30 70 L50 10 L70 70 Z" fill="#e7a35a" stroke="#a5672a" strokeWidth="3" />
        <rect x="4" y="140" width="92" height="74" rx="14" fill={cab} stroke={o} strokeWidth="4" />
        <rect x="14" y="150" width="72" height="34" rx="6" fill="#5aa9a6" stroke={o} strokeWidth="3" />
        <rect x="12" y="196" width="18" height="10" rx="3" fill="#fff6c4" stroke={o} strokeWidth="2" />
        <rect x="70" y="196" width="18" height="10" rx="3" fill="#fff6c4" stroke={o} strokeWidth="2" />
      </svg>
    );
  }
  if (kind === 4) {
    // fire truck
    return (
      <svg viewBox="-6 -4 112 252" width="112" height="252">
        {wheels(100, 244)}
        <rect x="0" y="0" width="100" height="244" rx="14" fill="#e3342f" stroke={o} strokeWidth="4" />
        <rect x="30" y="8" width="8" height="170" fill="#d9d9d9" stroke={o} strokeWidth="2" />
        <rect x="62" y="8" width="8" height="170" fill="#d9d9d9" stroke={o} strokeWidth="2" />
        {Array.from({ length: 10 }).map((_, i) => (
          <rect key={i} x="38" y={14 + i * 16} width="24" height="4" fill="#d9d9d9" />
        ))}
        <rect x="12" y="186" width="76" height="36" rx="6" fill="#4b6bd6" stroke={o} strokeWidth="3" />
        <circle cx="22" cy="180" r="6" fill="#3aa0ff" />
        <circle cx="78" cy="180" r="6" fill="#3aa0ff" />
      </svg>
    );
  }
  // green box truck
  return (
    <svg viewBox="-6 -4 112 236" width="112" height="236">
      {wheels(100, 228)}
      <rect x="0" y="0" width="100" height="150" rx="8" fill="#f4f4f4" stroke={o} strokeWidth="4" />
      {[20, 40, 60, 80].map((x) => (
        <rect key={x} x={x - 2} y="12" width="4" height="40" rx="2" fill="#dcdcdc" />
      ))}
      <rect x="4" y="150" width="92" height="78" rx="14" fill="#6cc73a" stroke={o} strokeWidth="4" />
      <rect x="14" y="160" width="72" height="30" rx="6" fill="#3e6f7a" stroke={o} strokeWidth="3" />
      <rect x="12" y="210" width="18" height="10" rx="4" fill="#fff6c4" stroke={o} strokeWidth="2" />
      <rect x="70" y="210" width="18" height="10" rx="4" fill="#fff6c4" stroke={o} strokeWidth="2" />
    </svg>
  );
}

function Bush({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle cx="-14" cy="4" r="22" fill="#4f9a2c" stroke="#386e1e" strokeWidth="3" />
      <circle cx="14" cy="0" r="24" fill="#5aa832" stroke="#386e1e" strokeWidth="3" />
      <circle cx="0" cy="-14" r="20" fill="#66b63a" stroke="#386e1e" strokeWidth="3" />
      <circle cx="-6" cy="-18" r="4" fill="#8fd35a" />
      <circle cx="16" cy="-4" r="4" fill="#8fd35a" />
    </g>
  );
}
function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="10" cy="14" rx="66" ry="56" fill="rgba(0,0,0,.14)" />
      <circle cx="-26" cy="-8" r="38" fill="#5aa832" stroke="#3b7a1f" strokeWidth="3" />
      <circle cx="22" cy="-22" r="42" fill="#62b136" stroke="#3b7a1f" strokeWidth="3" />
      <circle cx="18" cy="24" r="40" fill="#56a22f" stroke="#3b7a1f" strokeWidth="3" />
      <circle cx="-22" cy="30" r="32" fill="#5aa832" stroke="#3b7a1f" strokeWidth="3" />
      {[[-28, -18], [26, -34], [8, 18], [34, 30], [-30, 30], [-6, -2]].map(([a, b], i) => (
        <circle key={i} cx={a} cy={b} r="4.5" fill="#8fd35a" />
      ))}
    </g>
  );
}
function Bricks({ x0, x1, color = "#afaca7", line = "#9a9792" }: { x0: number; x1: number; color?: string; line?: string }) {
  const rows = Math.ceil(FIELD_H / 34);
  return (
    <g>
      <rect x={x0} width={x1 - x0} height={FIELD_H} fill={color} />
      {Array.from({ length: rows }).map((_, r) => (
        <g key={r}>
          <line x1={x0} x2={x1} y1={r * 34} y2={r * 34} stroke={line} strokeWidth="2.5" />
          {Array.from({ length: Math.ceil((x1 - x0) / 46) + 1 }).map((__, k) => {
            const bx = x0 + k * 46 + (r % 2 ? 23 : 0);
            return bx > x0 && bx < x1 ? <line key={k} x1={bx} x2={bx} y1={r * 34} y2={r * 34 + 34} stroke={line} strokeWidth="2.5" /> : null;
          })}
        </g>
      ))}
    </g>
  );
}
function Curb({ x }: { x: number }) {
  return (
    <g>
      <rect x={x} width="16" height={FIELD_H} fill="#8f8d89" />
      <rect x={x} width="4" height={FIELD_H} fill="#c4c1bb" />
      {Array.from({ length: Math.ceil(FIELD_H / 60) }).map((_, i) => (
        <line key={i} x1={x} x2={x + 16} y1={i * 60} y2={i * 60} stroke="#77756f" strokeWidth="2" />
      ))}
    </g>
  );
}

function StartArea() {
  return (
    <svg width={START_W} height={FIELD_H} viewBox={`0 0 ${START_W} ${FIELD_H}`} style={{ position: "absolute", left: 0, top: 0 }}>
      <rect width="24" height={FIELD_H} fill="#7cc243" />
      <Bricks x0={24} x1={START_W - 16} />
      <Curb x={START_W - 16} />
      <Bush x={6} y={330} s={0.9} />
      <Bush x={4} y={440} s={0.9} />
      <Tree x={-10} y={70} s={1} />
      {/* street lamp */}
      <g>
        <circle cx="150" cy="40" r="44" fill="rgba(255,244,170,.20)" />
        <ellipse cx="96" cy="222" rx="24" ry="10" fill="rgba(0,0,0,.18)" />
        <path d="M96 218 V 46 Q96 22 120 22 H 150" stroke="#6b6b6d" strokeWidth="18" fill="none" strokeLinecap="round" />
        <path d="M92 214 V 48 Q92 18 120 18 H 148" stroke="#9a9a9c" strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M134 12 h34 a6 6 0 0 1 6 6 v12 a6 6 0 0 1 -6 6 h-34 z" fill="#7d7d80" stroke="#4d4d50" strokeWidth="3" />
        <rect x="140" y="32" width="26" height="6" rx="3" fill="#fff4b0" />
        <circle cx="96" cy="218" r="18" fill="#848487" stroke="#4d4d50" strokeWidth="3" />
        <circle cx="96" cy="218" r="9" fill="#9c9ca0" />
      </g>
    </svg>
  );
}

function FinishArea({ left }: { left: number }) {
  return (
    <svg width={FINISH_W} height={FIELD_H} viewBox={`0 0 ${FINISH_W} ${FIELD_H}`} style={{ position: "absolute", left, top: 0 }}>
      <Curb x={0} />
      <Bricks x0={16} x1={150} />
      <rect x="150" width={FINISH_W - 150} height={FIELD_H} fill="#7cc243" />
      {Array.from({ length: 30 }).map((_, i) => (
        <circle key={i} cx={165 + ((i * 97) % (FINISH_W - 180))} cy={(i * 61) % FIELD_H} r="3" fill="#a3d65a" />
      ))}
      {/* checkered finish line */}
      <g transform="translate(30 0)">
        {Array.from({ length: Math.ceil(FIELD_H / 18) }).map((_, r) =>
          [0, 1].map((c) => <rect key={`${r}-${c}`} x={c * 14} y={r * 18} width="14" height="18" fill={(r + c) % 2 ? "#ffffff" : "#2c2c2c"} opacity=".9" />),
        )}
      </g>
      <Tree x={250} y={70} s={0.95} />
      <Tree x={400} y={200} s={0.85} />
      <Bush x={190} y={210} s={1} />
      <Bush x={330} y={420} s={1} />
      {/* trophy */}
      <g transform="translate(300 300)">
        <ellipse cx="0" cy="64" rx="38" ry="10" fill="rgba(0,0,0,.2)" />
        <rect x="-26" y="40" width="52" height="22" rx="5" fill="#8b5a2b" stroke={INK} strokeWidth="3" />
        <rect x="-8" y="8" width="16" height="34" fill="#f7c531" stroke="#a87b10" strokeWidth="3" />
        <path d="M-32 -42 h64 v20 a32 32 0 0 1 -64 0z" fill="#f7c531" stroke="#a87b10" strokeWidth="4" />
        <path d="M-32 -34 q-20 2 -14 20 q4 8 16 6 M32 -34 q20 2 14 20 q-4 8 -16 6" stroke="#a87b10" strokeWidth="4" fill="none" />
        <path d="M-12 -36 v18" stroke="#fff3c0" strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function CoinBadge({ size = 18 }: { size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-extrabold"
      style={{ width: size, height: size, background: "#f2f2f2", color: "#3a3a3a", fontSize: size * 0.42, lineHeight: 1 }}
    >
      {CUR}
    </span>
  );
}

function Logo() {
  const word = (t: string) => (
    <span style={{ WebkitTextStroke: "1px #1b1b1b", textShadow: "0 2px 0 #1b1b1b", letterSpacing: "-.3px" }}>{t}</span>
  );
  return (
    <div className="relative flex items-end font-black uppercase leading-none" style={{ fontSize: 17, fontFamily: "Montserrat, Arial, sans-serif" }}>
      {word("Chicken")}
      <span
        className="relative mx-[-3px]"
        style={{ color: "#e8322e", fontSize: 30, lineHeight: 0.8, top: -2, WebkitTextStroke: "1.5px #1b1b1b", textShadow: "0 2px 0 #1b1b1b", zIndex: 0 }}
      >
        2
      </span>
      {word("Road")}
    </div>
  );
}

/* ----------------------------- component ----------------------------- */
export default function ChickenRoad2Game({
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
  void onWithdraw;
  const ROUND_KEY = `cr2_round_${phone}`;
  const HIST_KEY = `cr2_hist_${phone}`;
  const SET_KEY = `cr2_settings_${phone}`;

  const saved = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(SET_KEY) || "null") as { bet?: number; level?: Level; sound?: boolean; music?: boolean } | null;
    } catch {
      return null;
    }
  }, [SET_KEY]);

  const [level, setLevel] = useState<Level>(saved?.level || "EASY");
  const [betStr, setBetStr] = useState(String(saved?.bet || DEFAULT_BET));
  const [sound, setSound] = useState(saved?.sound !== false);
  const [music, setMusic] = useState(!!saved?.music);
  const [phase, setPhase] = useState<Phase>("idle");
  const [pos, setPos] = useState(-1);
  const [round, setRound] = useState<Round | null>(null);
  const [crashLane, setCrashLane] = useState<number | null>(null);
  const [cars, setCars] = useState<Car[]>([]);
  const [win, setWin] = useState<{ amount: number; key: number } | null>(null);
  const [hist, setHist] = useState<Rec[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(HIST_KEY) || "[]");
    } catch {
      return [];
    }
  });
  const [lvlOpen, setLvlOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [modal, setModal] = useState<null | "rules" | "history" | "how">(null);
  const [blink, setBlink] = useState(false);
  const [tickIdx, setTickIdx] = useState(0);
  const [jumpKey, setJumpKey] = useState(0);
  const [viewW, setViewW] = useState(400);
  const viewRef = useRef<HTMLDivElement>(null);
  const carId = useRef(1);
  const timers = useRef<number[]>([]);
  const soundRef = useRef(sound);
  soundRef.current = sound;

  const activeLevel = round?.level || level;
  const coefs = COEFS[activeLevel];
  const N = coefs.length;
  const S = viewW / DESIGN_W;
  const bet = Number(betStr) || 0;
  const busy = phase !== "idle";

  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(fn, ms);
    timers.current.push(t);
  };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const sfx = useCallback((k: "step" | "crash" | "win" | "click") => {
    if (!soundRef.current) return;
    if (k === "step") beep([520, 780], 0.06, "triangle", 0.06);
    if (k === "click") beep([660], 0.04, "triangle", 0.04);
    if (k === "crash") beep([220, 160, 110], 0.12, "sawtooth", 0.06);
    if (k === "win") beep([660, 880, 1100, 1320], 0.08, "triangle", 0.06);
  }, []);

  // save settings
  useEffect(() => {
    try {
      localStorage.setItem(SET_KEY, JSON.stringify({ bet: Number(betStr) || DEFAULT_BET, level, sound, music }));
    } catch {
      /* ignore */
    }
  }, [SET_KEY, betStr, level, sound, music]);

  // soft background music loop
  useEffect(() => {
    if (!music) return;
    const notes = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1046, 784, 659, 587, 523];
    let i = 0;
    const t = setInterval(() => {
      beep([notes[i % notes.length] ?? 523], 0.22, "sine", 0.025);
      i++;
    }, 260);
    return () => clearInterval(t);
  }, [music]);

  // restore a round left open
  useEffect(() => {
    try {
      const r = JSON.parse(localStorage.getItem(ROUND_KEY) || "null") as Round | null;
      if (r && r.pos >= 0) {
        setRound(r);
        setPos(r.pos);
        setPhase("playing");
      }
    } catch {
      /* ignore */
    }
  }, [ROUND_KEY]);

  const saveRound = (r: Round | null) => {
    try {
      if (r) localStorage.setItem(ROUND_KEY, JSON.stringify(r));
      else localStorage.removeItem(ROUND_KEY);
    } catch {
      /* ignore */
    }
  };
  const pushHist = (rec: Rec) => {
    setHist((h) => {
      const next = [rec, ...h].slice(0, 50);
      try {
        localStorage.setItem(HIST_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  // measure view width
  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setViewW(el.clientWidth));
    ro.observe(el);
    setViewW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // blink
  useEffect(() => {
    const t = setInterval(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 140);
    }, 3200);
    return () => clearInterval(t);
  }, []);

  // rotate the "my wins" ticker
  useEffect(() => {
    const t = setInterval(() => setTickIdx((n) => n + 1), 2800);
    return () => clearInterval(t);
  }, []);

  // ambient traffic
  const posRef = useRef(pos);
  posRef.current = pos;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  useEffect(() => {
    const lv = LEVELS.find((l) => l.key === activeLevel)!;
    const t = setInterval(() => {
      if (phaseRef.current === "dead" || phaseRef.current === "won") return;
      const p = posRef.current;
      const from = p + 1;
      const to = Math.min(N - 1, p + 4);
      if (from > to) return;
      const lane = from + Math.floor(rnd() * (to - from + 1));
      setCars((cs) => {
        if (cs.some((c) => c.lane === lane) || cs.filter((c) => c.stopY === undefined).length > 6) return cs;
        return [...cs, { id: carId.current++, lane, kind: Math.floor(rnd() * 6), dur: lv.carMs * (0.9 + rnd() * 0.35), t0: performance.now() }];
      });
    }, 520);
    return () => clearInterval(t);
  }, [activeLevel, N]);

  const removeCar = (id: number) => setCars((cs) => cs.filter((c) => c.id !== id));

  const resetToStart = () => {
    setCars((cs) => cs.filter((c) => c.stopY === undefined));
    setPhase("idle");
    setPos(-1);
    setRound(null);
    setCrashLane(null);
  };

  const finishWin = (r: Round, at: number, toFinish: boolean) => {
    const amount = Math.min(Math.round(r.amount * cf(r.level, at) * 100) / 100, MAX_WIN);
    onAdjustBalance(amount);
    onSettleBet?.(r.betId, true, amount);
    saveRound(null);
    pushHist({ id: r.id, time: Date.now(), amount: r.amount, level: r.level, steps: at + 1, coef: cf(r.level, at), win: amount });
    setWin({ amount, key: Date.now() });
    sfx("win");
    later(() => setWin(null), 1500);
    if (toFinish) {
      setPhase("won");
      later(() => {
        setJumpKey((k) => k + 1);
        setPos(COEFS[r.level].length);
      }, 350);
      later(resetToStart, 2600);
    } else {
      setPhase("won");
      later(resetToStart, 900);
    }
  };

  const step = (r: Round, next: number) => {
    const lv = r.level;
    const alive = rnd() < survive(lv, next);
    setPhase("moving");
    setJumpKey((k) => k + 1);
    setPos(next);
    sfx("step");
    if (!alive) {
      // settle immediately so closing the game can't undo a loss
      onSettleBet?.(r.betId, false, 0);
      saveRound(null);
      pushHist({ id: r.id, time: Date.now(), amount: r.amount, level: lv, steps: next, coef: 0, win: 0 });
      setCars((cs) => [...cs.filter((c) => c.lane !== next), { id: carId.current++, lane: next, kind: Math.floor(rnd() * 6), dur: 620, t0: performance.now(), killer: true }]);
      later(() => {
        setPhase("dead");
        setCrashLane(next);
        sfx("crash");
      }, 300);
      later(resetToStart, 2000);
      return;
    }
    // traffic stops in a lane once the chicken is in it
    // the barrier drops: cars still above it brake and wait, cars already past drive on
    setCars((cs) => {
      const now = performance.now();
      return cs.flatMap((c) => {
        if (c.lane !== next || c.killer || c.stopY !== undefined) return [c];
        const y = carY(c, now);
        const h = CAR_H[c.kind] ?? 200;
        const stopAt = 128 - h + 6;
        if (y <= stopAt) return [{ ...c, stopY: Math.max(y, stopAt - 60) }];
        if (y > ROAD_Y + 70) return [c];
        return [];
      });
    });
    const nr = { ...r, pos: next };
    setRound(nr);
    saveRound(nr);
    const isLast = next === COEFS[lv].length - 1;
    const capped = r.amount * cf(lv, next) >= MAX_WIN;
    later(() => {
      if (isLast || capped) finishWin(nr, next, isLast);
      else setPhase("playing");
    }, 300);
  };

  const play = () => {
    if (busy) return;
    sfx("click");
    if (!bet || bet < MIN_BET) return onToast?.(`Minimum bet is ${CUR} ${MIN_BET}`, "error");
    if (bet > MAX_BET) return onToast?.(`Maximum bet is ${CUR} ${fmt(MAX_BET)}`, "error");
    if (bet > balance) {
      onToast?.("Insufficient balance", "error");
      onDeposit();
      return;
    }
    const amount = Math.round(bet * 100) / 100;
    const id = `CR2${Date.now()}${Math.floor(rnd() * 1000)}`;
    onAdjustBalance(-amount);
    const lvlLabel = LEVELS.find((l) => l.key === level)!.label;
    const betId = (onRecordBet?.(amount, { round: id, pick: `Chicken Road 2 · ${lvlLabel}` }) as string) || id;
    const r: Round = { id, betId, amount, level, pos: -1 };
    setRound(r);
    setCrashLane(null);
    setWin(null);
    saveRound(r);
    step(r, 0);
  };

  const go = () => {
    if (phase !== "playing" || !round) return;
    step(round, round.pos + 1);
  };

  const cashOut = () => {
    if (phase !== "playing" || !round || round.pos < 0) return;
    finishWin(round, round.pos, false);
  };

  const curCoef = round && round.pos >= 0 ? (coefs[round.pos] ?? 0) : 0;
  const cashAmount = round && round.pos >= 0 ? Math.min(round.amount * curCoef, MAX_WIN) : 0;
  const camera = Math.max(0, chickX(pos, N) - CHICK_SCREEN_X);
  const totalW = START_W + N * LANE_W + FINISH_W;
  const viewDesignW = viewW / S;
  const firstLane = Math.max(0, Math.floor((camera - START_W) / LANE_W) - 1);
  const lastLane = Math.min(N - 1, Math.ceil((camera + viewDesignW - START_W) / LANE_W) + 1);
  const inRound = phase === "playing" || phase === "moving" || (phase === "won" && !!round) ;

  const setBetClamped = (v: number) => setBetStr(String(Math.max(MIN_BET, Math.min(MAX_BET, Math.round(v * 100) / 100))));

  const myWins = hist.filter((h) => h.win > 0);
  const tick = myWins.length ? myWins[tickIdx % Math.min(myWins.length, 10)] : undefined;
  const coefText = (v: number) => (v >= 10000 ? fmt(Math.round(v)) : v.toFixed(2)) + "x";
  const fieldH = FIELD_H * S;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto select-none" style={{ background: C.page, color: C.text, fontFamily: "Montserrat, 'Roboto Flex', Inter, Arial, sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700;800;900&display=swap');
        @keyframes cr2jump { 0%{transform:translateY(0) scale(1,1)} 15%{transform:translateY(4px) scale(1.08,.9)} 50%{transform:translateY(-70px) scale(.95,1.06)} 85%{transform:translateY(0) scale(1.08,.9)} 100%{transform:translateY(0) scale(1,1)} }
        @keyframes cr2breath { 0%,100%{transform:scale(1,1)} 50%{transform:scale(1.02,.975)} }
        @keyframes cr2drop { 0%{transform:translateY(-300px)} 70%{transform:translateY(10px)} 85%{transform:translateY(-5px)} 100%{transform:translateY(0)} }
        @keyframes cr2car { from{transform:translateY(${CAR_FROM}px)} to{transform:translateY(${FIELD_H + 60}px)} }
        @keyframes cr2flat { 0%{transform:scale(1,1)} 35%{transform:scale(1.35,.45)} 100%{transform:scale(1,1)} }
        @keyframes cr2feather { 0%{transform:translate(0,0) rotate(0);opacity:1} 100%{transform:translate(var(--dx),var(--dy)) rotate(260deg);opacity:0} }
        @keyframes cr2win { 0%{transform:translateX(-50%) scale(.6);opacity:0} 18%{transform:translateX(-50%) scale(1.08);opacity:1} 30%{transform:translateX(-50%) scale(1)} 85%{opacity:1} 100%{transform:translateX(-50%) scale(1);opacity:0} }
        @keyframes cr2tag { from{transform:translateY(-12px);opacity:0} to{transform:translateY(0);opacity:1} }
        @keyframes cr2tick { from{transform:translateY(8px);opacity:0} to{transform:translateY(0);opacity:1} }
        @keyframes cr2conf { 0%{transform:translateY(0) rotate(0);opacity:1} 100%{transform:translateY(260px) rotate(540deg);opacity:0} }
        @keyframes cr2drop2 { from{transform:translateY(8px);opacity:0} to{transform:translateY(0);opacity:1} }
        .cr2btn{transition:transform .08s, filter .15s}
        .cr2btn:active:not(:disabled){transform:translateY(2px) scale(.985)}
      `}</style>

      <div className="mx-auto w-full" style={{ maxWidth: 480 }}>
        {/* header */}
        <div className="flex items-center gap-2 pl-1 pr-2" style={{ height: 44, background: C.header }}>
          <button onClick={onClose} className="p-1" aria-label="Back">
            <ChevronLeft size={22} color="#d9d9d9" />
          </button>
          <Logo />
          <div className="ml-auto flex items-center justify-end gap-2 rounded-md pl-3 pr-2" style={{ height: 32, background: C.balance, width: "44%", maxWidth: 190 }}>
            <span className="font-semibold truncate" style={{ fontSize: 16 }}>{fmt(balance)}</span>
            <CoinBadge size={18} />
          </div>
          <button onClick={() => { sfx("click"); setMenu((m) => !m); }} className="flex flex-col justify-center gap-[4px] px-1.5 py-2" aria-label="Menu">
            {[0, 1, 2].map((i) => (
              <span key={i} className="block rounded" style={{ width: 18, height: 2, background: "#d9d9d9" }} />
            ))}
          </button>
        </div>

        {/* game field */}
        <div ref={viewRef} className="relative overflow-hidden" style={{ height: fieldH, background: C.asphalt }}>
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: totalW,
              height: FIELD_H,
              transformOrigin: "0 0",
              transform: `scale(${S}) translateX(${-camera}px)`,
              transition: phase === "idle" && pos === -1 ? "transform .7s ease-in-out" : "transform .45s ease-out",
            }}
          >
            <StartArea />
            {/* lanes */}
            {Array.from({ length: Math.max(0, lastLane - firstLane + 1) }).map((_, k) => {
              const i = firstLane + k;
              const x = START_W + i * LANE_W;
              const passed = round ? i < pos && pos <= N : false;
              const current = i === pos && (phase === "playing" || phase === "moving" || phase === "won");
              const st: "next" | "far" | "gold" | "crash" = crashLane === i ? "crash" : passed ? "gold" : i === pos + 1 ? "next" : "far";
              return (
                <div key={i} style={{ position: "absolute", left: x, top: 0, width: LANE_W, height: FIELD_H }}>
                  {i < N - 1 && (
                    <div style={{ position: "absolute", right: -3, top: 0, width: 6, height: FIELD_H, backgroundImage: "linear-gradient(#ececec 0 56%, transparent 56% 100%)", backgroundSize: "6px 80px", backgroundPosition: "0 -10px" }} />
                  )}
                  {!current && (
                    <div
                      onClick={() => st === "next" && (phase === "playing" ? go() : phase === "idle" ? play() : undefined)}
                      style={{ position: "absolute", left: (LANE_W - HOLE) / 2, top: ROAD_Y - HOLE / 2, cursor: st === "next" ? "pointer" : "default" }}
                    >
                      <Manhole text={coefText(coefs[i] ?? 0)} state={st} />
                    </div>
                  )}
                  {(passed || current) && crashLane !== i && (
                    <div key={`b${i}`} style={{ position: "absolute", left: (LANE_W - 152) / 2, top: 128, zIndex: 3, animation: current && phase === "moving" ? "cr2drop .45s ease-out" : undefined }}>
                      <Barrier />
                    </div>
                  )}
                  {current && phase !== "won" && (
                    <div key={`t${i}${pos}`} style={{ position: "absolute", left: LANE_W / 2 - 56, top: 358, width: 112, zIndex: 6, animation: "cr2tag .3s ease-out" }}>
                      <div style={{ width: 0, height: 0, margin: "0 auto", borderLeft: "13px solid transparent", borderRight: "13px solid transparent", borderBottom: `13px solid ${C.navy}` }} />
                      <div className="text-center font-extrabold" style={{ background: C.navy, borderRadius: 6, height: 48, lineHeight: "48px", fontSize: (coefs[i] ?? 0) >= 1000 ? 20 : 28, boxShadow: "0 4px 0 #2b3a5e", textShadow: "0 2px 0 #26324f" }}>
                        {coefText(coefs[i] ?? 0)}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            <FinishArea left={START_W + N * LANE_W} />

            {/* cars */}
            {cars.map((c) => (
              <div
                key={c.id}
                onAnimationEnd={() => removeCar(c.id)}
                style={
                  c.stopY !== undefined
                    ? { position: "absolute", left: laneX(c.lane) - 54, top: 0, zIndex: 2, transform: `translateY(${c.stopY}px)`, transition: "transform .25s ease-out" }
                    : { position: "absolute", left: laneX(c.lane) - 54, top: 0, zIndex: c.killer ? 8 : 4, animation: `cr2car ${c.dur}ms linear forwards` }
                }
              >
                <CarArt kind={c.kind} />
              </div>
            ))}

            {/* chicken */}
            <div
              style={{
                position: "absolute",
                left: chickX(pos, N) - 72,
                top: ROAD_Y - 98,
                zIndex: 5,
                transition: phase === "idle" && pos === -1 ? "left .7s ease-in-out" : "left .28s ease-out",
              }}
            >
              <div key={jumpKey} style={{ animation: phase === "dead" ? "cr2flat .35s ease-out" : jumpKey ? "cr2jump .28s ease-out" : undefined, transformOrigin: "50% 92%" }}>
                <div style={{ animation: phase === "playing" || phase === "idle" ? "cr2breath 1.6s ease-in-out infinite" : undefined, transformOrigin: "50% 95%" }}>
                  <ChickenArt dead={phase === "dead"} blink={blink} size={144} />
                </div>
              </div>
              {phase === "dead" &&
                [[-90, -120], [70, -140], [120, -40], [-120, 10], [20, -170], [-40, -150]].map(([dx, dy], i) => (
                  <svg key={i} viewBox="0 0 40 16" width="46" height="18" style={{ position: "absolute", left: 50, top: 50, ["--dx" as string]: `${dx}px`, ["--dy" as string]: `${dy}px`, animation: `cr2feather 1.1s ease-out ${i * 0.04}s forwards` } as React.CSSProperties}>
                    <path d="M2 8 Q20 -4 38 8 Q20 18 2 8z" fill="#fff" stroke="#bbb" strokeWidth="1.5" />
                  </svg>
                ))}
              {phase === "won" && pos >= N &&
                Array.from({ length: 16 }).map((_, i) => (
                  <div key={i} style={{ position: "absolute", left: ((i * 37) % 160) - 10, top: -90 - ((i * 23) % 60), width: 10, height: 14, background: ["#f7c531", "#e8322e", "#3dc55b", "#3aa0ff"][i % 4], animation: `cr2conf 1.6s ease-in ${i * 0.05}s forwards` }} />
                ))}
            </div>
          </div>

          {/* top overlay: my wins */}
          <div className="pointer-events-none absolute left-0 right-0 top-0" style={{ zIndex: 12, background: "linear-gradient(rgba(40,40,40,.55), rgba(40,40,40,0))", paddingBottom: 8 }}>
            <div className="flex items-center gap-3 px-3 font-semibold" style={{ height: 26, fontSize: 11.5, color: "#e6e6e6" }}>
              <span>My wins:</span>
              <span className="flex items-center gap-1.5" style={{ color: "#d0d0d0" }}>
                <span className="inline-block rounded-full" style={{ width: 6, height: 6, background: "#36d35a" }} />
                Rounds: {hist.length}
              </span>
            </div>
            {tick && (
              <div key={`${tick.id}-${tickIdx}`} className="ml-2 inline-flex items-center gap-2 rounded px-1.5 py-0.5 font-semibold" style={{ fontSize: 11.5, background: "rgba(40,40,40,.45)", animation: "cr2tick .3s ease-out" }}>
                <span className="inline-flex items-center justify-center rounded-full" style={{ width: 18, height: 18, background: "#e8322e", fontSize: 11 }}>🐔</span>
                <span>{tick.coef.toFixed(2)}x</span>
                <span style={{ color: "#4ee06e" }}>+{CUR}{fmt(tick.win)}</span>
              </div>
            )}
          </div>

          {/* win notification */}
          {win && (
            <div key={win.key} className="absolute flex flex-col items-center" style={{ left: "50%", top: 72 * S, zIndex: 20, animation: "cr2win 1.6s ease-out forwards" }}>
              <div className="font-extrabold uppercase" style={{ background: "#ffe03a", color: "#3a2f10", borderRadius: 999, padding: "2px 26px", fontSize: 12, position: "relative", top: 10, zIndex: 1, boxShadow: "0 2px 0 #c5a01c" }}>WIN!</div>
              <div className="flex items-center justify-center gap-1.5 font-extrabold" style={{ background: "rgba(48,104,64,.92)", border: "2px solid #5fd27a", borderRadius: 12, padding: "16px 38px 10px", fontSize: 20, minWidth: 230, textShadow: "0 1.5px 0 #13261a" }}>
                {fmt(win.amount)}
                <CoinBadge size={16} />
              </div>
            </div>
          )}

          {/* menu */}
          {menu && (
            <>
              <div className="absolute inset-0" style={{ zIndex: 29 }} onClick={() => setMenu(false)} />
              <div className="absolute right-3 rounded-xl px-4 py-3" style={{ top: 18, zIndex: 30, width: 268, background: "#3c3c3c", boxShadow: "0 12px 30px rgba(0,0,0,.45)", fontSize: 14, animation: "cr2drop2 .18s ease-out" }}>
                <div className="flex items-center gap-2.5 pb-3" style={{ borderBottom: "1px solid #4c4c4c" }}>
                  <div className="flex items-center justify-center rounded-full" style={{ width: 30, height: 30, background: "#f2f2f2", fontSize: 17 }}>🐔</div>
                  <span className="font-bold truncate">{phone ? `${phone.slice(0, 3)}****${phone.slice(-3)}` : "Player"}</span>
                </div>
                {[
                  { label: "Sound", icon: <Volume2 size={16} color="#cfcfcf" />, on: sound, set: () => setSound((s) => !s) },
                  { label: "Music", icon: <Music size={16} color="#cfcfcf" />, on: music, set: () => setMusic((m) => !m) },
                ].map((t) => (
                  <button key={t.label} className="flex w-full items-center gap-2.5 py-2.5" onClick={t.set}>
                    {t.icon} {t.label}
                    <span className="ml-auto relative rounded-full" style={{ width: 30, height: 18, background: t.on ? "#2ecc56" : "#6a6a6a", transition: "background .15s" }}>
                      <span className="absolute rounded-full bg-white" style={{ width: 14, height: 14, top: 2, left: t.on ? 14 : 2, transition: "left .15s" }} />
                    </span>
                  </button>
                ))}
                <div className="mt-1 pt-1" style={{ borderTop: "1px solid #4c4c4c" }}>
                  <button className="flex w-full items-center gap-2.5 py-2.5" onClick={() => { setModal("rules"); setMenu(false); }}>
                    <BookOpen size={16} color="#cfcfcf" /> Game rules
                  </button>
                  <button className="flex w-full items-center gap-2.5 py-2.5" onClick={() => { setModal("history"); setMenu(false); }}>
                    <History size={16} color="#cfcfcf" /> My bet history
                  </button>
                </div>
                <div className="mt-1 pt-1" style={{ borderTop: "1px solid #4c4c4c" }}>
                  <button className="flex w-full items-center gap-2.5 py-2.5" onClick={() => { setModal("how"); setMenu(false); }}>
                    <HelpCircle size={16} color="#cfcfcf" /> How to play?
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* control panel */}
        <div style={{ background: C.page, padding: "18px 18px 24px" }}>
          <div className="rounded-xl" style={{ background: C.panel, border: `1px solid ${C.panelBorder}`, padding: 16 }}>
            {/* bet input */}
            <div className="flex items-center rounded-lg px-2" style={{ height: 54, background: C.card, opacity: busy ? 0.5 : 1 }}>
              <button disabled={busy} onClick={() => { sfx("click"); setBetClamped(MIN_BET); }} className="cr2btn rounded-md px-2.5 font-semibold" style={{ height: 38, background: C.chip, color: "#f0f0f0", fontSize: 15 }}>MIN</button>
              <input
                disabled={busy}
                inputMode="decimal"
                value={betStr}
                onChange={(e) => setBetStr(e.target.value.replace(/[^0-9.]/g, ""))}
                onBlur={() => setBetClamped(Number(betStr) || MIN_BET)}
                className="flex-1 min-w-0 bg-transparent text-center font-medium outline-none"
                style={{ fontSize: 16, color: "#fff" }}
              />
              <button disabled={busy} onClick={() => { sfx("click"); setBetClamped(Math.min(MAX_BET, Math.max(MIN_BET, Math.floor(balance)))); }} className="cr2btn rounded-md px-2.5 font-semibold" style={{ height: 38, background: C.chip, color: "#f0f0f0", fontSize: 15 }}>MAX</button>
            </div>
            {/* presets */}
            <div className="mt-3.5 grid grid-cols-4 gap-3.5" style={{ opacity: busy ? 0.5 : 1 }}>
              {PRESETS.map((p) => (
                <button key={p} disabled={busy} onClick={() => { sfx("click"); setBetStr(String(p)); }} className="cr2btn flex items-center justify-center gap-1.5 rounded-lg font-semibold" style={{ height: 52, background: C.card, fontSize: 15 }}>
                  {p}
                  <CoinBadge size={18} />
                </button>
              ))}
            </div>

            {!inRound ? (
              <>
                {/* difficulty */}
                <div className="relative mt-3.5">
                  <button disabled={busy} onClick={() => { sfx("click"); setLvlOpen((o) => !o); }} className="flex w-full items-center rounded-lg px-4 font-medium" style={{ height: 54, background: C.card, fontSize: 16, opacity: busy ? 0.5 : 1 }}>
                    {LEVELS.find((l) => l.key === level)!.label}
                    <ChevronDown size={20} className="ml-auto" style={{ transform: lvlOpen ? "rotate(180deg)" : undefined, transition: "transform .15s" }} />
                  </button>
                  {lvlOpen && (
                    <>
                      <div className="fixed inset-0" style={{ zIndex: 39 }} onClick={() => setLvlOpen(false)} />
                      <div className="absolute left-0 right-0 bottom-[60px] rounded-lg py-1.5" style={{ zIndex: 40, background: "#4b4b4b", boxShadow: "0 -8px 24px rgba(0,0,0,.4)", animation: "cr2drop2 .15s ease-out" }}>
                        {LEVELS.map((l) => (
                          <button key={l.key} onClick={() => { sfx("click"); setLevel(l.key); setLvlOpen(false); setPos(-1); }} className="flex w-full items-center gap-2 px-4 py-2.5 text-left" style={{ fontSize: 15 }}>
                            {l.label}
                            {level === l.key && <Check size={16} color={C.yellow} />}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
                <button
                  disabled={busy}
                  onClick={play}
                  className="cr2btn mt-3.5 w-full rounded-[10px] font-bold"
                  style={{ height: 68, fontSize: 30, background: C.green, textShadow: "0 1px 0 rgba(0,0,0,.15)", opacity: busy ? 0.6 : 1 }}
                >
                  Play
                </button>
              </>
            ) : (
              <div className="mt-3.5 grid grid-cols-2 gap-3.5">
                <button
                  disabled={phase !== "playing"}
                  onClick={cashOut}
                  className="cr2btn rounded-[10px] font-bold leading-tight"
                  style={{ height: 118, background: C.yellow, color: "#2c2616", opacity: phase === "playing" ? 1 : 0.62, fontSize: 22 }}
                >
                  CASH OUT
                  <div style={{ fontSize: 22 }}>{fmt(cashAmount)} {CUR}</div>
                </button>
                <button
                  disabled={phase !== "playing"}
                  onClick={go}
                  className="cr2btn rounded-[10px] font-extrabold"
                  style={{ height: 118, background: C.green, color: "#eafbee", opacity: phase === "playing" ? 1 : 0.62, fontSize: 24 }}
                >
                  GO
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      {/* modals */}
      {modal && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center" style={{ background: "rgba(0,0,0,.65)" }} onClick={() => setModal(null)}>
          <div className="w-full rounded-t-2xl sm:rounded-2xl p-4 overflow-y-auto" style={{ maxWidth: 480, maxHeight: "80vh", background: "#3a3a3a" }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center mb-3">
              <div className="font-bold text-base">{modal === "rules" ? "Game rules" : modal === "history" ? "My bet history" : "How to play?"}</div>
              <button className="ml-auto p-1" onClick={() => setModal(null)}><X size={20} /></button>
            </div>
            {modal === "history" ? (
              hist.length === 0 ? (
                <div className="text-center py-10 text-sm" style={{ color: C.sub }}>No bets yet</div>
              ) : (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-4 text-[11px] px-2" style={{ color: C.sub }}>
                    <span>Time</span><span className="text-center">Bet</span><span className="text-center">Multiplier</span><span className="text-right">Win</span>
                  </div>
                  {hist.map((h) => (
                    <div key={h.id} className="grid grid-cols-4 items-center rounded-lg px-2 py-2 text-xs" style={{ background: "#474747" }}>
                      <span style={{ color: C.sub }}>
                        {new Date(h.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        <div className="text-[10px]">{LEVELS.find((l) => l.key === h.level)?.label}</div>
                      </span>
                      <span className="text-center font-semibold">{fmt(h.amount)}</span>
                      <span className="text-center">
                        <span className="rounded px-1.5 py-0.5 font-bold" style={{ background: h.win > 0 ? "#2f6b3e" : "#5a2a2a" }}>{h.win > 0 ? `${h.coef.toFixed(2)}x` : "0.00x"}</span>
                      </span>
                      <span className="text-right font-bold" style={{ color: h.win > 0 ? "#5fe07a" : "#9a9ba1" }}>{h.win > 0 ? `+${fmt(h.win)}` : "0"}</span>
                    </div>
                  ))}
                </div>
              )
            ) : modal === "how" ? (
              <div className="space-y-2 text-sm" style={{ color: "#d7d7d7" }}>
                <p>1. Enter your bet amount or tap a preset.</p>
                <p>2. Choose a difficulty: Easy, Medium, Hard or Hardcore.</p>
                <p>3. Press <b>Play</b>. The chicken jumps onto the first manhole.</p>
                <p>4. Press <b>GO</b> (or tap the next manhole) to cross one more lane. Each lane raises your multiplier.</p>
                <p>5. Press <b>CASH OUT</b> at any moment to take your bet × current multiplier. If a car hits the chicken, the bet is lost.</p>
              </div>
            ) : (
              <div className="space-y-3 text-sm" style={{ color: "#d7d7d7" }}>
                <p>Help the chicken cross the road. Every lane it survives raises the multiplier. The risk of being hit grows with each lane and with the difficulty.</p>
                <table className="w-full text-xs">
                  <thead><tr style={{ color: C.sub }}><th className="text-left py-1">Difficulty</th><th>Lanes</th><th>1st lane</th><th className="text-right">Max</th></tr></thead>
                  <tbody>
                    {LEVELS.map((l) => (
                      <tr key={l.key} style={{ borderTop: "1px solid #393a3f" }}>
                        <td className="py-1.5">{l.label}</td>
                        <td className="text-center">{COEFS[l.key].length}</td>
                        <td className="text-center">{cf(l.key, 0).toFixed(2)}x</td>
                        <td className="text-right">{fmt(cf(l.key, COEFS[l.key].length - 1))}x</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p>Minimum bet {CUR} {MIN_BET}, maximum bet {CUR} {fmt(MAX_BET)}. Maximum win per round {CUR} {fmt(MAX_WIN)}; reaching it cashes out automatically. Crossing the last lane cashes out automatically at the top multiplier.</p>
                <p>If you leave the game during a round, the round stays open and you can continue when you come back.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
