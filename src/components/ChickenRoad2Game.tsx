import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronDown, Menu, Check, X, Volume2, BookOpen, History, HelpCircle } from "lucide-react";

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

// ---- field geometry (design units, scaled to screen) ----
const LANE_W = 155;
const FIELD_H = 620;
const START_W = 260;
const FINISH_W = 440;
const ROAD_Y = 330; // manhole centre line
const CHICK_SCREEN_X = 175;
const VIEW_PX = 340; // field height on screen

const C = {
  page: "#18191b",
  header: "#26272a",
  strip: "#1f2023",
  panel: "#2b2c30",
  card: "#35363b",
  chip: "#46474d",
  text: "#ffffff",
  sub: "#9a9ba1",
  asphalt: "#6f6e6c",
  green: "#3dbb57",
  greenDark: "#2c8f42",
  yellow: "#f7c43f",
  navy: "#3d4c7b",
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
const chickX = (pos: number, n: number) => (pos < 0 ? CHICK_SCREEN_X : pos >= n ? START_W + n * LANE_W + 150 : laneX(pos));

type Phase = "idle" | "playing" | "moving" | "dead" | "won";
type Round = { id: string; betId: string; amount: number; level: Level; pos: number };
type Rec = { id: string; time: number; amount: number; level: Level; steps: number; coef: number; win: number };
type Car = { id: number; lane: number; kind: number; dur: number; killer?: boolean };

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
function ChickenArt({ dead, blink }: { dead?: boolean; blink?: boolean }) {
  if (dead) {
    return (
      <svg viewBox="0 0 160 160" width="160" height="160">
        <ellipse cx="80" cy="128" rx="62" ry="10" fill="rgba(0,0,0,.25)" />
        <g transform="rotate(-18 80 90)">
          <path d="M22 96 C 18 60, 60 46, 92 52 C 130 58, 146 84, 138 108 C 128 132, 40 134, 22 96 Z" fill="#fff" stroke="#3a2a1f" strokeWidth="5" />
          <path d="M60 80 l14 14 M74 80 l-14 14 M54 87 h26 M58 100 l10 10 M68 100 l-10 10" stroke="#3a2a1f" strokeWidth="4" strokeLinecap="round" />
          <path d="M96 60 q6 -18 18 -12 q6 -14 18 -4 q10 -6 12 8 q-20 4 -48 8z" fill="#e8322e" stroke="#3a2a1f" strokeWidth="4" strokeLinejoin="round" />
          <circle cx="116" cy="78" r="13" fill="#ffe9a6" stroke="#3a2a1f" strokeWidth="4" />
          <path d="M110 72 l12 12 M122 72 l-12 12" stroke="#3a2a1f" strokeWidth="4" strokeLinecap="round" />
          <path d="M130 90 l20 4 l-18 8z" fill="#f6b21a" stroke="#3a2a1f" strokeWidth="4" strokeLinejoin="round" />
          <path d="M40 124 l-8 18 M48 124 l2 18 M112 120 l12 16 M104 122 l2 18" stroke="#f39c1a" strokeWidth="6" strokeLinecap="round" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 160 160" width="160" height="160">
      <ellipse cx="78" cy="148" rx="44" ry="8" fill="rgba(0,0,0,.25)" />
      <path d="M64 128 v16 m-8 0 h16 M92 128 v16 m-8 0 h16" stroke="#f39c1a" strokeWidth="7" strokeLinecap="round" />
      <path d="M30 96 C 22 54, 52 30, 86 34 C 122 38, 136 70, 130 100 C 124 132, 40 140, 30 96 Z" fill="#fff" stroke="#3a2a1f" strokeWidth="5" />
      <path d="M36 92 c-14 -4 -22 8 -14 18 c8 10 22 6 26 -4" fill="#f1f1f1" stroke="#3a2a1f" strokeWidth="4" />
      <path d="M50 104 c10 10 30 12 42 2" stroke="#d9d9d9" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M70 38 q2 -22 18 -16 q8 -16 22 -2 q14 -4 12 12 q-26 0 -52 6z" fill="#e8322e" stroke="#3a2a1f" strokeWidth="4" strokeLinejoin="round" />
      <g>
        <circle cx="96" cy="62" r="17" fill="#fff4c8" stroke="#3a2a1f" strokeWidth="4" />
        <circle cx="122" cy="60" r="15" fill="#fff4c8" stroke="#3a2a1f" strokeWidth="4" />
        {blink ? (
          <path d="M88 62 h14 M115 60 h13" stroke="#3a2a1f" strokeWidth="4" strokeLinecap="round" />
        ) : (
          <>
            <circle cx="100" cy="63" r="5.5" fill="#2a1d14" />
            <circle cx="124" cy="61" r="5" fill="#2a1d14" />
          </>
        )}
      </g>
      <path d="M118 74 l24 6 l-22 10z" fill="#f6b21a" stroke="#3a2a1f" strokeWidth="4" strokeLinejoin="round" />
      <path d="M116 88 q4 14 -6 16 q-8 -6 0 -16z" fill="#e8322e" stroke="#3a2a1f" strokeWidth="3.5" />
    </svg>
  );
}

function Manhole({ text, state }: { text: string; state: "next" | "far" | "gold" | "crash" }) {
  if (state === "gold") {
    return (
      <svg viewBox="0 0 130 130" width="130" height="130">
        <circle cx="65" cy="65" r="60" fill="#b8860b" stroke="#3a2a1f" strokeWidth="4" />
        <circle cx="65" cy="65" r="50" fill="#f4c430" stroke="#c9961a" strokeWidth="5" />
        {[-30, -18, -6, 6, 18, 30].map((x) => (
          <g key={x}>
            <rect x={63 + x} y="24" width="5" height="14" rx="2" fill="#9a6d0b" />
            <rect x={63 + x} y="92" width="5" height="14" rx="2" fill="#9a6d0b" />
          </g>
        ))}
        <ellipse cx="62" cy="68" rx="24" ry="16" fill="#c98a2b" stroke="#7a4f12" strokeWidth="3" />
        <path d="M80 58 l12 -8 m-6 10 l12 -4" stroke="#7a4f12" strokeWidth="5" strokeLinecap="round" />
        <path d="M44 58 l-10 -8" stroke="#7a4f12" strokeWidth="5" strokeLinecap="round" />
      </svg>
    );
  }
  const crash = state === "crash";
  return (
    <svg viewBox="0 0 130 130" width="130" height="130" style={{ opacity: state === "far" ? 0.75 : 1 }}>
      <circle cx="65" cy="65" r="60" fill={crash ? "#7a2020" : "#4a4a4a"} stroke="#2b2b2b" strokeWidth="4" />
      <circle cx="65" cy="65" r="50" fill={crash ? "#b03030" : "#5c5c5c"} stroke={crash ? "#6e1717" : "#3e3e3e"} strokeWidth="5" />
      {[-30, -18, -6, 6, 18, 30].map((x) => (
        <g key={x}>
          <rect x={63 + x} y="22" width="5" height="16" rx="2" fill={crash ? "#6e1717" : "#3b3b3b"} />
          <rect x={63 + x} y="92" width="5" height="16" rx="2" fill={crash ? "#6e1717" : "#3b3b3b"} />
        </g>
      ))}
      <path d="M78 22 L52 108" stroke="rgba(255,255,255,.12)" strokeWidth="10" />
      <text x="65" y="76" textAnchor="middle" fontSize={text.length > 7 ? 20 : text.length > 5 ? 25 : 30} fontWeight="900" fill="#fff" stroke="#2b2b2b" strokeWidth="5" paintOrder="stroke" fontFamily="Montserrat, Arial, sans-serif">
        {text}
      </text>
    </svg>
  );
}

function Barrier() {
  return (
    <svg viewBox="0 0 140 70" width="140" height="70">
      <rect x="22" y="44" width="16" height="24" rx="3" fill="#d8dbe2" stroke="#3a2a1f" strokeWidth="3" />
      <rect x="102" y="44" width="16" height="24" rx="3" fill="#d8dbe2" stroke="#3a2a1f" strokeWidth="3" />
      <rect x="4" y="12" width="132" height="36" rx="6" fill="#f6b21a" stroke="#3a2a1f" strokeWidth="3.5" />
      <clipPath id="cr2bar"><rect x="6" y="22" width="128" height="24" rx="3" /></clipPath>
      <g clipPath="url(#cr2bar)">
        <rect x="6" y="22" width="128" height="24" fill="#3c4250" />
        {Array.from({ length: 9 }).map((_, i) => (
          <path key={i} d={`M${i * 18 - 8} 46 l14 -24 h10 l-14 24z`} fill="#f6b21a" />
        ))}
      </g>
      <rect x="22" y="4" width="16" height="12" rx="3" fill="#d8dbe2" stroke="#3a2a1f" strokeWidth="3" />
      <rect x="102" y="4" width="16" height="12" rx="3" fill="#d8dbe2" stroke="#3a2a1f" strokeWidth="3" />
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
      <rect x="-32" y="-28" width="64" height="58" rx="16" fill="#5ea12a" stroke="#3a6b1a" strokeWidth="3" />
      <circle cx="-14" cy="-10" r="4" fill="#79bf3c" />
      <circle cx="12" cy="4" r="4" fill="#79bf3c" />
      <circle cx="-4" cy="16" r="3" fill="#79bf3c" />
    </g>
  );
}
function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="6" cy="60" rx="50" ry="22" fill="rgba(0,0,0,.15)" />
      <path d="M-6 50 L-2 20 L6 20 L10 50 L18 58 L-14 58 Z" fill="#7b4a2a" />
      <circle cx="0" cy="-6" r="56" fill="#7eae2f" stroke="#4f7a1d" strokeWidth="3" />
      {[[-20, -24], [18, -18], [-8, 14], [26, 12], [-30, 4]].map(([a, b], i) => (
        <circle key={i} cx={a} cy={b} r="4" fill="#9ccc45" />
      ))}
    </g>
  );
}

function StartArea() {
  return (
    <svg width={START_W} height={FIELD_H} viewBox={`0 0 ${START_W} ${FIELD_H}`} style={{ position: "absolute", left: 0, top: 0 }}>
      <rect width="70" height={FIELD_H} fill="#86c540" />
      {[60, 210, 380, 540].map((y) => (
        <Bush key={y} x={36} y={y} s={0.9} />
      ))}
      <rect x="70" width={START_W - 70} height={FIELD_H} fill="#bdbdbd" />
      {Array.from({ length: 16 }).map((_, r) => (
        <g key={r}>
          <line x1="70" x2={START_W - 22} y1={r * 40} y2={r * 40} stroke="#a3a3a3" strokeWidth="3" />
          <line x1={r % 2 ? 120 : 160} x2={r % 2 ? 120 : 160} y1={r * 40} y2={r * 40 + 40} stroke="#a3a3a3" strokeWidth="3" />
          <line x1={r % 2 ? 200 : 230} x2={r % 2 ? 200 : 230} y1={r * 40} y2={r * 40 + 40} stroke="#a3a3a3" strokeWidth="3" />
        </g>
      ))}
      <rect x={START_W - 22} width="22" height={FIELD_H} fill="#8e8e8e" />
      <rect x={START_W - 22} width="5" height={FIELD_H} fill="#a9a9a9" />
      {/* lamp post */}
      <g>
        <ellipse cx="118" cy="300" rx="22" ry="10" fill="rgba(0,0,0,.2)" />
        <path d="M118 296 V 70 Q118 50 140 50 H 190" stroke="#7d7d7d" strokeWidth="16" fill="none" strokeLinecap="round" />
        <path d="M118 296 V 70 Q118 50 140 50 H 190" stroke="#9b9b9b" strokeWidth="6" fill="none" strokeLinecap="round" />
        <rect x="168" y="38" width="54" height="22" rx="6" fill="#8a8a8a" stroke="#555" strokeWidth="3" />
        <circle cx="195" cy="66" r="34" fill="rgba(255,240,170,.18)" />
        <circle cx="118" cy="296" r="16" fill="#8a8a8a" stroke="#555" strokeWidth="3" />
      </g>
    </svg>
  );
}

function FinishArea({ left }: { left: number }) {
  return (
    <svg width={FINISH_W} height={FIELD_H} viewBox={`0 0 ${FINISH_W} ${FIELD_H}`} style={{ position: "absolute", left, top: 0 }}>
      <rect width="22" height={FIELD_H} fill="#8e8e8e" />
      <rect x="17" width="5" height={FIELD_H} fill="#a9a9a9" />
      <rect x="22" width="120" height={FIELD_H} fill="#c2c2c2" />
      {Array.from({ length: 16 }).map((_, r) => (
        <g key={r}>
          <line x1="22" x2="142" y1={r * 40} y2={r * 40} stroke="#a7a7a7" strokeWidth="3" />
          <line x1={r % 2 ? 70 : 100} x2={r % 2 ? 70 : 100} y1={r * 40} y2={r * 40 + 40} stroke="#a7a7a7" strokeWidth="3" />
        </g>
      ))}
      <rect x="142" width={FINISH_W - 142} height={FIELD_H} fill="#8fcb45" />
      {Array.from({ length: 26 }).map((_, i) => (
        <circle key={i} cx={160 + ((i * 97) % (FINISH_W - 170))} cy={(i * 61) % FIELD_H} r="3" fill="#c9d64a" />
      ))}
      <rect x="142" y="420" width={FINISH_W - 142} height="90" fill="#c2c2c2" />
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1={170 + i * 70} x2={170 + i * 70} y1="420" y2="510" stroke="#a7a7a7" strokeWidth="3" />
      ))}
      <Tree x={240} y={90} s={1} />
      <Tree x={380} y={200} s={0.9} />
      <Bush x={190} y={250} s={1} />
      <Bush x={310} y={560} s={1} />
      <Tree x={240} y={560} s={0.8} />
      {/* trophy statue */}
      <g transform="translate(320 330)">
        <ellipse cx="0" cy="62" rx="34" ry="10" fill="rgba(0,0,0,.2)" />
        <rect x="-16" y="10" width="32" height="52" rx="6" fill="#ededed" stroke="#888" strokeWidth="3" />
        <path d="M-30 -40 h60 v18 a30 30 0 0 1 -60 0z" fill="#f4c430" stroke="#a87b10" strokeWidth="4" />
        <rect x="-6" y="-2" width="12" height="14" fill="#f4c430" stroke="#a87b10" strokeWidth="3" />
        <path d="M-30 -34 q-18 2 -12 18 q4 8 14 6 M30 -34 q18 2 12 18 q-4 8 -14 6" stroke="#a87b10" strokeWidth="4" fill="none" />
      </g>
      {/* finish flag line */}
      <g transform="translate(36 0)">
        {Array.from({ length: 31 }).map((_, i) => (
          <rect key={i} x={i % 2 ? 0 : 12} y={i * 20} width="12" height="20" fill="#fff" opacity=".85" />
        ))}
      </g>
    </svg>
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
      return JSON.parse(localStorage.getItem(SET_KEY) || "null") as { bet?: number; level?: Level; sound?: boolean } | null;
    } catch {
      return null;
    }
  }, [SET_KEY]);

  const [level, setLevel] = useState<Level>(saved?.level || "EASY");
  const [betStr, setBetStr] = useState(String(saved?.bet || DEFAULT_BET));
  const [sound, setSound] = useState(saved?.sound !== false);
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
  const S = VIEW_PX / FIELD_H;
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
      localStorage.setItem(SET_KEY, JSON.stringify({ bet: Number(betStr) || DEFAULT_BET, level, sound }));
    } catch {
      /* ignore */
    }
  }, [SET_KEY, betStr, level, sound]);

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
      const from = p + 2;
      const to = Math.min(N - 1, p + 6);
      if (from > to) return;
      const lane = from + Math.floor(rnd() * (to - from + 1));
      setCars((cs) => {
        if (cs.some((c) => c.lane === lane) || cs.length > 6) return cs;
        return [...cs, { id: carId.current++, lane, kind: Math.floor(rnd() * 6), dur: lv.carMs * (0.9 + rnd() * 0.35) }];
      });
    }, 520);
    return () => clearInterval(t);
  }, [activeLevel, N]);

  const removeCar = (id: number) => setCars((cs) => cs.filter((c) => c.id !== id));

  const resetToStart = () => {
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
      setCars((cs) => [...cs.filter((c) => c.lane !== next), { id: carId.current++, lane: next, kind: Math.floor(rnd() * 6), dur: 620, killer: true }]);
      later(() => {
        setPhase("dead");
        setCrashLane(next);
        sfx("crash");
      }, 300);
      later(resetToStart, 2000);
      return;
    }
    // traffic stops in a lane once the chicken is in it
    later(() => setCars((cs) => cs.filter((c) => c.lane !== next || c.killer)), 120);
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

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto select-none" style={{ background: C.page, color: C.text, fontFamily: "Montserrat, Inter, Arial, sans-serif" }}>
      <style>{`
        @keyframes cr2jump { 0%{transform:translateY(0) scale(1,1)} 15%{transform:translateY(4px) scale(1.08,.9)} 50%{transform:translateY(-60px) scale(.95,1.06)} 85%{transform:translateY(0) scale(1.06,.92)} 100%{transform:translateY(0) scale(1,1)} }
        @keyframes cr2bob { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-4px)} }
        @keyframes cr2drop { 0%{transform:translateY(-260px)} 70%{transform:translateY(12px)} 85%{transform:translateY(-6px)} 100%{transform:translateY(0)} }
        @keyframes cr2car { from{transform:translateY(-300px)} to{transform:translateY(${FIELD_H + 80}px)} }
        @keyframes cr2flat { 0%{transform:scale(1,1)} 40%{transform:scale(1.3,.5)} 100%{transform:scale(1.1,.85) rotate(-8deg)} }
        @keyframes cr2feather { 0%{transform:translate(0,0) rotate(0);opacity:1} 100%{transform:translate(var(--dx),var(--dy)) rotate(260deg);opacity:0} }
        @keyframes cr2win { 0%{transform:translateX(-50%) scale(.8);opacity:0} 20%{transform:translateX(-50%) scale(1.1);opacity:1} 40%{transform:translateX(-50%) scale(1)} 60%{transform:translateX(-50%) scale(1.05)} 100%{transform:translateX(-50%) scale(1);opacity:1} }
        @keyframes cr2tag { from{transform:translateY(-14px);opacity:0} to{transform:translateY(0);opacity:1} }
        @keyframes cr2glow { 0%,100%{filter:drop-shadow(0 0 0 rgba(255,255,255,0))} 50%{filter:drop-shadow(0 0 10px rgba(255,255,255,.55))} }
        @keyframes cr2conf { 0%{transform:translateY(0) rotate(0);opacity:1} 100%{transform:translateY(240px) rotate(540deg);opacity:0} }
      `}</style>

      <div className="mx-auto w-full" style={{ maxWidth: 480 }}>
        {/* header */}
        <div className="flex items-center gap-2 px-2" style={{ height: 46, background: C.header }}>
          <button onClick={onClose} className="p-1 -ml-1" aria-label="Back">
            <ChevronLeft size={24} />
          </button>
          <div className="flex items-center font-black italic tracking-tight" style={{ fontSize: 17, textShadow: "0 2px 0 #000" }}>
            <span>CHICKEN</span>
            <span className="mx-0.5 inline-flex items-center justify-center rounded-full" style={{ width: 20, height: 20, background: "#e8322e", fontSize: 13, fontStyle: "normal" }}>2</span>
            <span>ROAD</span>
          </div>
          <div className="ml-auto flex items-center gap-1.5 rounded-md px-2.5" style={{ height: 30, background: "#3a3b40", minWidth: 110, justifyContent: "flex-end" }}>
            <span className="font-bold text-sm">{fmt(balance)}</span>
            <span className="inline-flex items-center justify-center rounded-full text-[9px] font-black" style={{ width: 18, height: 18, background: "#e9e9e9", color: "#333" }}>{CUR}</span>
          </div>
          <button onClick={() => setMenu((m) => !m)} className="p-1" aria-label="Menu">
            <Menu size={22} color="#c9c9c9" />
          </button>
        </div>

        {/* strip: my recent wins */}
        <div className="flex items-center gap-3 px-2 overflow-hidden whitespace-nowrap" style={{ height: 24, background: C.strip, fontSize: 10.5 }}>
          <span style={{ color: C.sub }} className="font-bold">My wins:</span>
          {hist.filter((h) => h.win > 0).slice(0, 6).map((h) => (
            <span key={h.id} className="font-bold">
              <span style={{ color: C.sub }}>{h.coef.toFixed(2)}x</span> <span style={{ color: "#5fe07a" }}>+{CUR}{fmt(h.win)}</span>
            </span>
          ))}
          {!hist.some((h) => h.win > 0) && <span style={{ color: C.sub }}>no wins yet</span>}
        </div>

        {/* game field */}
        <div ref={viewRef} className="relative overflow-hidden" style={{ height: VIEW_PX, background: C.asphalt }}>
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: totalW,
              height: FIELD_H,
              transformOrigin: "0 0",
              transform: `scale(${S}) translateX(${-camera}px)`,
              transition: phase === "idle" && pos === -1 ? "transform .6s ease-in-out" : "transform .4s ease-out",
            }}
          >
            <StartArea />
            {/* lanes */}
            {Array.from({ length: lastLane - firstLane + 1 }).map((_, k) => {
              const i = firstLane + k;
              const x = START_W + i * LANE_W;
              const passed = round ? i < pos && pos <= N : false;
              const current = i === pos && (phase === "playing" || phase === "moving" || phase === "won");
              const st: "next" | "far" | "gold" | "crash" = crashLane === i ? "crash" : passed ? "gold" : i === pos + 1 ? "next" : "far";
              const label = `${(coefs[i] ?? 0) >= 10000 ? fmt(Math.round((coefs[i] ?? 0))) : (coefs[i] ?? 0).toFixed(2)}x`;
              return (
                <div key={i} style={{ position: "absolute", left: x, top: 0, width: LANE_W, height: FIELD_H }}>
                  {i < N - 1 && (
                    <div style={{ position: "absolute", right: -3, top: 0, width: 6, height: FIELD_H, backgroundImage: "linear-gradient(#f2f2f2 0 50%, transparent 50% 100%)", backgroundSize: "6px 64px" }} />
                  )}
                  {!current && (
                    <div
                      onClick={() => st === "next" && (phase === "playing" ? go() : phase === "idle" ? play() : undefined)}
                      style={{ position: "absolute", left: (LANE_W - 130) / 2, top: ROAD_Y - 65, cursor: st === "next" ? "pointer" : "default", animation: st === "next" && phase === "playing" ? "cr2glow 1.2s infinite" : undefined }}
                    >
                      <Manhole text={label} state={st} />
                    </div>
                  )}
                  {(passed || current) && crashLane !== i && (
                    <div key={`b${i}`} style={{ position: "absolute", left: (LANE_W - 140) / 2, top: 150, animation: current ? "cr2drop .45s ease-out" : undefined }}>
                      <Barrier />
                    </div>
                  )}
                  {current && phase !== "won" && (
                    <div key={`t${i}${pos}`} style={{ position: "absolute", left: LANE_W / 2 - 62, top: 430, width: 124, animation: "cr2tag .3s ease-out" }}>
                      <div style={{ width: 0, height: 0, margin: "0 auto", borderLeft: "14px solid transparent", borderRight: "14px solid transparent", borderBottom: `14px solid ${C.navy}` }} />
                      <div className="text-center font-black" style={{ background: C.navy, borderRadius: 8, padding: "8px 0", fontSize: (coefs[i] ?? 0) >= 1000 ? 24 : 32, boxShadow: "0 5px 0 #2a355a" }}>
                        {(coefs[i] ?? 0) >= 10000 ? fmt(Math.round(coefs[i] ?? 0)) : (coefs[i] ?? 0).toFixed(2)}x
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
                style={{ position: "absolute", left: laneX(c.lane) - 55, top: 0, zIndex: c.killer ? 6 : 4, animation: `cr2car ${c.dur}ms linear forwards` }}
              >
                <CarArt kind={c.kind} />
              </div>
            ))}

            {/* chicken */}
            <div
              style={{
                position: "absolute",
                left: chickX(pos, N) - 80,
                top: ROAD_Y - 115,
                zIndex: 5,
                transition: phase === "idle" && pos === -1 ? "left .6s ease-in-out" : "left .25s ease-out",
              }}
            >
              <div key={jumpKey} style={{ animation: phase === "dead" ? "cr2flat .3s ease-out forwards" : jumpKey ? "cr2jump .25s ease-out" : undefined, transformOrigin: "50% 90%" }}>
                <div style={{ animation: phase === "playing" || phase === "idle" ? "cr2bob 1.4s ease-in-out infinite" : undefined }}>
                  <ChickenArt dead={phase === "dead"} blink={blink} />
                </div>
              </div>
              {phase === "dead" &&
                [[-90, -120], [70, -140], [120, -40], [-120, 10], [20, -170]].map(([dx, dy], i) => (
                  <svg key={i} viewBox="0 0 40 16" width="44" height="18" style={{ position: "absolute", left: 60, top: 50, ["--dx" as string]: `${dx}px`, ["--dy" as string]: `${dy}px`, animation: `cr2feather 1.1s ease-out ${i * 0.04}s forwards` } as React.CSSProperties}>
                    <path d="M2 8 Q20 -4 38 8 Q20 18 2 8z" fill="#fff" stroke="#bbb" strokeWidth="1.5" />
                  </svg>
                ))}
              {phase === "won" && pos >= N &&
                Array.from({ length: 14 }).map((_, i) => (
                  <div key={i} style={{ position: "absolute", left: 10 + ((i * 37) % 150), top: -80 - ((i * 23) % 60), width: 10, height: 14, background: ["#f4c430", "#e8322e", "#3dbb57", "#3aa0ff"][i % 4], animation: `cr2conf 1.6s ease-in ${i * 0.05}s forwards` }} />
                ))}
            </div>
          </div>

          {/* win notification */}
          {win && (
            <div key={win.key} className="absolute flex flex-col items-center" style={{ left: "50%", top: 8, zIndex: 20, animation: "cr2win 1.5s ease-out forwards" }}>
              <div className="font-black uppercase" style={{ background: "#ffd23a", color: "#342d24", borderRadius: 999, padding: "1px 22px", fontSize: 12, position: "relative", top: 8, zIndex: 1, boxShadow: "0 2px 0 #b8901a" }}>WIN!</div>
              <div className="flex items-center gap-1 font-black" style={{ background: "rgba(56,94,66,.95)", border: "2px solid #5fc274", borderRadius: 10, padding: "12px 34px 6px", fontSize: 20, textShadow: "0 1.5px 0 #141b15", minWidth: 160, justifyContent: "center" }}>
                {fmt(win.amount)}
                <span className="inline-flex items-center justify-center rounded-full text-[8px] font-black" style={{ width: 16, height: 16, background: "#e9e9e9", color: "#333", textShadow: "none" }}>{CUR}</span>
              </div>
            </div>
          )}

          {/* menu */}
          {menu && (
            <>
              <div className="absolute inset-0" style={{ zIndex: 29 }} onClick={() => setMenu(false)} />
              <div className="absolute right-2 top-1 rounded-xl p-3" style={{ zIndex: 30, width: 220, background: "#2c2d31", boxShadow: "0 10px 30px rgba(0,0,0,.5)", fontSize: 13 }}>
                <div className="flex items-center gap-2 pb-2 mb-1" style={{ borderBottom: "1px solid #3d3e43" }}>
                  <div className="rounded-full flex items-center justify-center" style={{ width: 26, height: 26, background: "#4a4b50" }}>🐔</div>
                  <span className="font-bold truncate">{phone ? `${phone.slice(0, 3)}****${phone.slice(-3)}` : "Player"}</span>
                </div>
                <button className="flex w-full items-center gap-2 py-2" onClick={() => setSound((s) => !s)}>
                  <Volume2 size={15} color={C.sub} /> Sound
                  <span className="ml-auto rounded-full relative" style={{ width: 32, height: 18, background: sound ? C.green : "#55565b" }}>
                    <span className="absolute rounded-full bg-white" style={{ width: 14, height: 14, top: 2, left: sound ? 16 : 2, transition: "left .15s" }} />
                  </span>
                </button>
                <button className="flex w-full items-center gap-2 py-2" onClick={() => { setModal("rules"); setMenu(false); }}>
                  <BookOpen size={15} color={C.sub} /> Game rules
                </button>
                <button className="flex w-full items-center gap-2 py-2" onClick={() => { setModal("history"); setMenu(false); }}>
                  <History size={15} color={C.sub} /> My bet history
                </button>
                <div style={{ borderTop: "1px solid #3d3e43" }} className="mt-1 pt-1">
                  <button className="flex w-full items-center gap-2 py-2" onClick={() => { setModal("how"); setMenu(false); }}>
                    <HelpCircle size={15} color={C.sub} /> How to play?
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* control panel */}
        <div className="p-3" style={{ background: C.page }}>
          <div className="rounded-xl p-3 space-y-2.5" style={{ background: C.panel }}>
            {/* bet input */}
            <div className="flex items-center rounded-lg px-1.5" style={{ height: 40, background: C.card, opacity: busy ? 0.55 : 1 }}>
              <button disabled={busy} onClick={() => { sfx("click"); setBetClamped(MIN_BET); }} className="rounded px-2.5 py-1 text-xs font-bold" style={{ background: C.chip, color: "#d6d6d6" }}>MIN</button>
              <input
                disabled={busy}
                inputMode="decimal"
                value={betStr}
                onChange={(e) => setBetStr(e.target.value.replace(/[^0-9.]/g, ""))}
                onBlur={() => setBetClamped(Number(betStr) || MIN_BET)}
                className="flex-1 min-w-0 bg-transparent text-center font-bold outline-none"
                style={{ fontSize: 15, color: "#fff" }}
              />
              <button disabled={busy} onClick={() => { sfx("click"); setBetClamped(Math.min(MAX_BET, Math.max(MIN_BET, Math.floor(balance)))); }} className="rounded px-2.5 py-1 text-xs font-bold" style={{ background: C.chip, color: "#d6d6d6" }}>MAX</button>
            </div>
            {/* presets */}
            <div className="grid grid-cols-4 gap-2" style={{ opacity: busy ? 0.55 : 1 }}>
              {PRESETS.map((p) => (
                <button key={p} disabled={busy} onClick={() => { sfx("click"); setBetStr(String(p)); }} className="flex items-center justify-center gap-1 rounded-lg font-bold" style={{ height: 34, background: C.card, fontSize: 13, outline: bet === p ? "1.5px solid #6a6b72" : "none" }}>
                  {p}
                  <span className="inline-flex items-center justify-center rounded-full text-[7px] font-black" style={{ width: 14, height: 14, background: "#d0d0d0", color: "#333" }}>{CUR}</span>
                </button>
              ))}
            </div>

            {!inRound ? (
              <>
                {/* difficulty */}
                <div className="relative">
                  <button disabled={busy} onClick={() => { sfx("click"); setLvlOpen((o) => !o); }} className="flex w-full items-center rounded-lg px-3 font-semibold" style={{ height: 40, background: C.card, fontSize: 14, opacity: busy ? 0.55 : 1 }}>
                    {LEVELS.find((l) => l.key === level)!.label}
                    <ChevronDown size={18} className="ml-auto" style={{ transform: lvlOpen ? "rotate(180deg)" : undefined }} />
                  </button>
                  {lvlOpen && (
                    <>
                      <div className="fixed inset-0" style={{ zIndex: 39 }} onClick={() => setLvlOpen(false)} />
                      <div className="absolute left-0 right-0 bottom-[46px] rounded-lg py-1" style={{ zIndex: 40, background: C.card, boxShadow: "0 -6px 20px rgba(0,0,0,.4)" }}>
                        {LEVELS.map((l) => (
                          <button key={l.key} onClick={() => { sfx("click"); setLevel(l.key); setLvlOpen(false); setPos(-1); }} className="flex w-full items-center gap-2 px-3 py-2 text-left" style={{ fontSize: 14 }}>
                            {l.label}
                            <span className="text-[11px]" style={{ color: C.sub }}>{COEFS[l.key].length} lanes · up to {fmt(cf(l.key, COEFS[l.key].length - 1))}x</span>
                            {level === l.key && <Check size={15} className="ml-auto" color={C.yellow} />}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
                <button
                  disabled={busy}
                  onClick={play}
                  className="w-full rounded-xl font-black"
                  style={{ height: 52, fontSize: 22, background: C.green, boxShadow: `0 4px 0 ${C.greenDark}`, opacity: busy ? 0.6 : 1 }}
                >
                  Play
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  disabled={phase !== "playing"}
                  onClick={cashOut}
                  className="rounded-xl font-black leading-tight"
                  style={{ height: 76, background: C.yellow, color: "#2b2410", boxShadow: "0 4px 0 #b88d1c", opacity: phase === "playing" ? 1 : 0.6, fontSize: 17 }}
                >
                  CASH OUT
                  <div style={{ fontSize: 16 }}>{fmt(cashAmount)} {CUR}</div>
                </button>
                <button
                  disabled={phase !== "playing"}
                  onClick={go}
                  className="rounded-xl font-black"
                  style={{ height: 76, background: C.green, boxShadow: `0 4px 0 ${C.greenDark}`, opacity: phase === "playing" ? 1 : 0.6, fontSize: 20 }}
                >
                  GO
                </button>
              </div>
            )}
          </div>

          {/* level info */}
          <div className="mt-3 rounded-xl p-3" style={{ background: C.panel, fontSize: 12 }}>
            <div className="flex justify-between" style={{ color: C.sub }}>
              <span>Min {CUR}{MIN_BET} · Max {CUR}{fmt(MAX_BET)}</span>
              <span>Max win {CUR}{fmt(MAX_WIN)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* modals */}
      {modal && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center" style={{ background: "rgba(0,0,0,.65)" }} onClick={() => setModal(null)}>
          <div className="w-full rounded-t-2xl sm:rounded-2xl p-4 overflow-y-auto" style={{ maxWidth: 480, maxHeight: "80vh", background: "#26272b" }} onClick={(e) => e.stopPropagation()}>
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
                    <div key={h.id} className="grid grid-cols-4 items-center rounded-lg px-2 py-2 text-xs" style={{ background: "#323338" }}>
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
