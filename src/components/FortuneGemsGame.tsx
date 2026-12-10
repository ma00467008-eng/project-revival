import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, Minus, Plus, Zap, RefreshCw, Menu, X, Wallet } from "lucide-react";

/* =====================================================================
   Fortune Gems – 3x3 slot with a 4th multiplier reel (original artwork)
   - 3 reels x 3 rows, 5 fixed lines, 3 of a kind pays (Wild substitutes)
   - 4th reel: 1x 2x 3x 5x 10x 15x, the centre value multiplies the win
   - Extra Bet (EX): +50% stake, removes 1x and raises the high multipliers
   - Big / Mega / Super win at 5x / 10x / 20x the bet
   ===================================================================== */

// ---- game settings (edit here) ----
const BET_STEPS = [1, 2, 3, 5, 8, 10, 20, 50, 100, 200, 300, 400, 500, 700, 1000]; // same steps as the original
const DEFAULT_BET_IDX = 0;
const EXTRA_COST = 1.5; // Extra Bet pays an additional 50%
const CUR = "PKR";

type Sym = "W" | "R" | "P" | "G" | "A" | "K" | "Q" | "J";
const SYMS: Sym[] = ["W", "R", "P", "G", "A", "K", "Q", "J"];
// pay for 3 on a line, as a multiple of the bet (same table as the original game)
const PAY: Record<Sym, number> = { W: 5, R: 4, P: 3, G: 2.4, A: 2, K: 1.6, Q: 1, J: 0.4 };
// symbol weights on every cell (tuned to ~95.6% return, ~94% with Extra Bet)
const WEIGHT: Record<Sym, number> = { W: 7, R: 12, P: 14, G: 16, A: 18, K: 20, Q: 22, J: 28 };
const MULTS = [1, 2, 3, 5, 10, 15];
const MULT_W_NORMAL: Record<number, number> = { 1: 50, 2: 22, 3: 12, 5: 8, 10: 5, 15: 3 };
const MULT_W_EXTRA: Record<number, number> = { 1: 0, 2: 44, 3: 27, 5: 16, 10: 9, 15: 4 };
// cells are numbered row by row: 0 1 2 / 3 4 5 / 6 7 8
const LINES: number[][] = [
  [3, 4, 5], // 1 middle
  [0, 1, 2], // 2 top
  [6, 7, 8], // 3 bottom
  [0, 4, 8], // 4 diagonal down
  [6, 4, 2], // 5 diagonal up
];
const LINE_COLORS = ["#ffd54a", "#ff6b6b", "#5ad1ff", "#7dff7a", "#ff8cf0"];
const NAMES: Record<Sym, string> = { W: "Wild", R: "Red Gem", P: "Purple Gem", G: "Green Gem", A: "A", K: "K", Q: "Q", J: "J" };

type WinLine = { line: number; sym: Sym; amount: number };
type Spin = { id: string; grid: Sym[]; mult: number; lines: WinLine[]; base: number; win: number };
type HistRow = { id: string; time: number; bet: number; cost: number; extra: boolean; mult: number; win: number };
type AutoCfg = { spins: number; stopBelow: number | null; stopAbove: number | null; singleWin: number | null };

const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const round2 = (n: number) => Math.round(n * 100) / 100;

function pick<T extends string | number>(weights: Record<string, number>, keys: T[]): T {
  let total = 0;
  for (const k of keys) total += weights[String(k)] ?? 0;
  let r = Math.random() * total;
  for (const k of keys) {
    r -= weights[String(k)] ?? 0;
    if (r < 0) return k;
  }
  return keys[keys.length - 1]!;
}
const randSym = () => pick<Sym>(WEIGHT, SYMS);
const randMult = (extra: boolean) => pick<number>(extra ? MULT_W_EXTRA : MULT_W_NORMAL, MULTS);

function evaluate(grid: Sym[], bet: number) {
  const lines: WinLine[] = [];
  LINES.forEach((cells, i) => {
    const s = cells.map((c) => grid[c]!);
    const nonWild = s.filter((x) => x !== "W");
    if (nonWild.length === 0) lines.push({ line: i, sym: "W", amount: round2(PAY.W * bet) });
    else if (nonWild.every((x) => x === nonWild[0])) lines.push({ line: i, sym: nonWild[0]!, amount: round2(PAY[nonWild[0]!] * bet) });
  });
  return lines;
}

function makeSpin(bet: number, extra: boolean): Spin {
  const grid = Array.from({ length: 9 }, randSym);
  const mult = randMult(extra);
  const lines = evaluate(grid, bet);
  const base = round2(lines.reduce((a, l) => a + l.amount, 0));
  const id = `${Date.now()}${Math.floor(Math.random() * 900 + 100)}`;
  return { id, grid, mult, lines, base, win: round2(base * mult) };
}

/* ----------------------------- artwork (original SVG) ----------------------------- */
function Defs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <defs>
        <linearGradient id="fgGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6c2" />
          <stop offset=".35" stopColor="#ffd84a" />
          <stop offset=".7" stopColor="#e09a12" />
          <stop offset="1" stopColor="#a8600a" />
        </linearGradient>
        <linearGradient id="fgGoldDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7c531" />
          <stop offset="1" stopColor="#8c4f06" />
        </linearGradient>
        <radialGradient id="fgRed" cx=".4" cy=".35" r=".75">
          <stop offset="0" stopColor="#ffb3c0" />
          <stop offset=".35" stopColor="#ff3552" />
          <stop offset=".8" stopColor="#b3001f" />
          <stop offset="1" stopColor="#6d0012" />
        </radialGradient>
        <radialGradient id="fgPurple" cx=".4" cy=".35" r=".75">
          <stop offset="0" stopColor="#f0c8ff" />
          <stop offset=".35" stopColor="#b14dff" />
          <stop offset=".8" stopColor="#6a12b8" />
          <stop offset="1" stopColor="#3b0670" />
        </radialGradient>
        <radialGradient id="fgGreen" cx=".4" cy=".35" r=".75">
          <stop offset="0" stopColor="#d0ffc8" />
          <stop offset=".35" stopColor="#3ee35a" />
          <stop offset=".8" stopColor="#0d8f2b" />
          <stop offset="1" stopColor="#054d16" />
        </radialGradient>
        <linearGradient id="fgStone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2d5c" />
          <stop offset="1" stopColor="#1d1633" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function polygon(n: number, r: number, cx = 50, cy = 50, rot = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = rot + (i * 2 * Math.PI) / n;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

function Gem({ kind }: { kind: "R" | "P" | "G" }) {
  const n = kind === "R" ? 12 : kind === "P" ? 8 : 6;
  const rot = kind === "R" ? 0 : kind === "P" ? Math.PI / 8 : Math.PI / 6;
  const fill = kind === "R" ? "url(#fgRed)" : kind === "P" ? "url(#fgPurple)" : "url(#fgGreen)";
  const outer = polygon(n, 40, 50, 50, rot);
  const inner = polygon(n, 22, 50, 46, rot);
  const pts = (r: number, cy: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = rot + (i * 2 * Math.PI) / n;
      return [50 + r * Math.cos(a), cy + r * Math.sin(a)] as const;
    });
  const o = pts(40, 50);
  const ii = pts(22, 46);
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full" style={{ filter: "drop-shadow(0 3px 3px rgba(0,0,0,.5))" }}>
      <polygon points={outer} fill={fill} stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" />
      {o.map((p, i) => (
        <line key={i} x1={p[0]} y1={p[1]} x2={ii[i]![0]} y2={ii[i]![1]} stroke="#fff" strokeOpacity=".28" strokeWidth="1" />
      ))}
      <polygon points={inner} fill="#fff" fillOpacity=".18" stroke="#fff" strokeOpacity=".45" strokeWidth="1" />
      <ellipse cx="40" cy="34" rx="9" ry="5" fill="#fff" opacity=".55" transform="rotate(-25 40 34)" />
      <circle cx="62" cy="62" r="2" fill="#fff" opacity=".7" />
    </svg>
  );
}

function Letter({ ch }: { ch: "A" | "K" | "Q" | "J" }) {
  const dot = ch === "A" ? "url(#fgRed)" : ch === "K" ? "url(#fgPurple)" : ch === "Q" ? "#3aa7ff" : "url(#fgGreen)";
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full" style={{ filter: "drop-shadow(0 3px 2px rgba(0,0,0,.55))" }}>
      <text
        x="50"
        y="74"
        textAnchor="middle"
        fontSize="72"
        fontWeight="900"
        fontFamily="Georgia, 'Times New Roman', serif"
        fill="url(#fgGold)"
        stroke="#5a2a04"
        strokeWidth="4"
        style={{ paintOrder: "stroke" }}
      >
        {ch}
      </text>
      <polygon points={polygon(4, 8, ch === "J" ? 38 : 50, ch === "A" ? 56 : 50, 0)} fill={dot} stroke="#fff6c2" strokeWidth="1.5" />
    </svg>
  );
}

function WildMask() {
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full" style={{ filter: "drop-shadow(0 3px 3px rgba(0,0,0,.55))" }}>
      {/* side feathers */}
      <path d="M14 30 L4 22 L10 44 L4 52 L16 60 Z" fill="url(#fgGoldDark)" stroke="#6b3a05" strokeWidth="1.5" />
      <path d="M86 30 L96 22 L90 44 L96 52 L84 60 Z" fill="url(#fgGoldDark)" stroke="#6b3a05" strokeWidth="1.5" />
      {/* face */}
      <path d="M50 8 C72 8 86 22 86 44 C86 66 70 80 50 84 C30 80 14 66 14 44 C14 22 28 8 50 8 Z" fill="url(#fgGold)" stroke="#6b3a05" strokeWidth="2" />
      {/* crown */}
      <path d="M34 14 L40 4 L46 12 L50 2 L54 12 L60 4 L66 14 Z" fill="url(#fgGoldDark)" stroke="#6b3a05" strokeWidth="1.5" />
      <polygon points="50,18 58,26 50,34 42,26" fill="url(#fgRed)" stroke="#fff6c2" strokeWidth="1.5" />
      {/* brows */}
      <path d="M24 38 Q34 30 44 38" fill="none" stroke="#7a4306" strokeWidth="4" strokeLinecap="round" />
      <path d="M56 38 Q66 30 76 38" fill="none" stroke="#7a4306" strokeWidth="4" strokeLinecap="round" />
      {/* eyes */}
      <ellipse cx="34" cy="45" rx="7" ry="5.5" fill="#fffbe6" stroke="#6b3a05" strokeWidth="1.5" />
      <ellipse cx="66" cy="45" rx="7" ry="5.5" fill="#fffbe6" stroke="#6b3a05" strokeWidth="1.5" />
      <circle cx="35" cy="45" r="3" fill="#1b0e00" />
      <circle cx="65" cy="45" r="3" fill="#1b0e00" />
      {/* beak */}
      <path d="M50 44 C58 50 58 62 50 72 C42 62 42 50 50 44 Z" fill="url(#fgGoldDark)" stroke="#6b3a05" strokeWidth="1.5" />
      {/* cheeks */}
      <rect x="18" y="52" width="10" height="5" rx="1.5" fill="#ff4f8a" stroke="#6b3a05" strokeWidth="1" />
      <rect x="72" y="52" width="10" height="5" rx="1.5" fill="#ff4f8a" stroke="#6b3a05" strokeWidth="1" />
      {/* WILD ribbon */}
      <path d="M12 76 L88 76 L84 96 L16 96 Z" fill="#b5121b" stroke="#ffd84a" strokeWidth="2" />
      <text x="50" y="92" textAnchor="middle" fontSize="17" fontWeight="900" fontFamily="Georgia, serif" fill="url(#fgGold)" stroke="#4a0707" strokeWidth="1.2" style={{ paintOrder: "stroke" }}>
        WILD
      </text>
    </svg>
  );
}

function SymbolArt({ s }: { s: Sym }) {
  if (s === "W") return <WildMask />;
  if (s === "R" || s === "P" || s === "G") return <Gem kind={s} />;
  return <Letter ch={s} />;
}

const LOTUS: Record<number, [string, string]> = {
  1: ["#9aa3b5", "#5d6577"],
  2: ["#5ee36b", "#16852a"],
  3: ["#6f8bff", "#2b3fb8"],
  5: ["#c46bff", "#6d1fb5"],
  10: ["#ff5a5a", "#a51414"],
  15: ["#ff6ad5", "#a01385"],
};
function MultDisc({ v, dim }: { v: number; dim?: boolean }) {
  const [c1, c2] = LOTUS[v] ?? LOTUS[1]!;
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full" style={{ opacity: dim ? 0.45 : 1 }}>
      <circle cx="50" cy="50" r="44" fill="url(#fgGoldDark)" stroke="#5a2a04" strokeWidth="2" />
      <circle cx="50" cy="50" r="38" fill={c2} />
      {Array.from({ length: 8 }, (_, i) => (
        <ellipse key={i} cx="50" cy="28" rx="8" ry="17" fill={c1} opacity=".85" transform={`rotate(${i * 45} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="12" fill={c2} />
      <text
        x="50"
        y="62"
        textAnchor="middle"
        fontSize={v >= 10 ? 34 : 38}
        fontWeight="900"
        fontStyle="italic"
        fontFamily="Georgia, serif"
        fill="url(#fgGold)"
        stroke="#7a0d0d"
        strokeWidth="5"
        style={{ paintOrder: "stroke" }}
      >
        {v}x
      </text>
    </svg>
  );
}

function Logo({ small }: { small?: boolean }) {
  return (
    <div className="flex flex-col items-center select-none" style={{ lineHeight: 1 }}>
      <div style={{ width: small ? 54 : 110, height: small ? 54 : 110 }}>
        <WildMask />
      </div>
      <div
        className="font-black tracking-wide"
        style={{
          fontFamily: "Georgia, 'Times New Roman', serif",
          fontSize: small ? 24 : 44,
          marginTop: small ? -6 : -10,
          background: "linear-gradient(180deg,#fff6c2 0%,#ffd84a 40%,#e09a12 75%,#a8600a 100%)",
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
          WebkitTextStroke: small ? "1px #5a2a04" : "1.5px #5a2a04",
          filter: "drop-shadow(0 3px 2px rgba(0,0,0,.6))",
        }}
      >
        FORTUNE GEMS
      </div>
    </div>
  );
}

/* temple scene (drawn with CSS, not copied artwork) */
function Scene({ tall }: { tall?: boolean }) {
  const stars = useMemo(
    () => Array.from({ length: 46 }, () => ({ x: Math.random() * 100, y: Math.random() * 60, s: Math.random() * 1.8 + 0.6, d: Math.random() * 3 })),
    [],
  );
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: "linear-gradient(180deg,#071042 0%,#0d2a8a 45%,#1b5cc4 70%,#1f3f6e 100%)" }}>
      {stars.map((st, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-white"
          style={{ left: `${st.x}%`, top: `${st.y}%`, width: st.s, height: st.s, animation: `fgTwinkle 2.6s ${st.d}s ease-in-out infinite` }}
        />
      ))}
      <div className="absolute" style={{ left: "28%", top: tall ? "6%" : "-10%", width: "40%", height: "50%", background: "radial-gradient(ellipse at center, rgba(60,255,170,.45), transparent 65%)", filter: "blur(14px)", transform: "rotate(-25deg)" }} />
      {/* pyramid */}
      <div className="absolute left-1/2 -translate-x-1/2" style={{ bottom: tall ? "38%" : "6%", width: tall ? "62%" : "56%", height: tall ? "26%" : "62%" }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="absolute left-1/2 -translate-x-1/2"
            style={{
              bottom: `${i * 19}%`,
              width: `${100 - i * 17}%`,
              height: "21%",
              background: "linear-gradient(180deg,#e6b37a,#a8714a)",
              borderTop: "2px solid #f6d3a0",
              boxShadow: "inset 0 -4px 0 rgba(0,0,0,.18)",
            }}
          />
        ))}
        <div className="absolute left-1/2 -translate-x-1/2 bottom-0" style={{ width: "16%", height: "92%", background: "linear-gradient(180deg,#c48a57,#7d4d2c)", borderLeft: "2px solid #6b3f22", borderRight: "2px solid #6b3f22" }} />
      </div>
      {/* jungle */}
      <div className="absolute inset-x-0" style={{ bottom: tall ? "30%" : 0, height: tall ? "14%" : "30%", background: "radial-gradient(ellipse at 10% 100%, #0f6b3a 0 40%, transparent 41%), radial-gradient(ellipse at 90% 100%, #0f6b3a 0 42%, transparent 43%), radial-gradient(ellipse at 50% 140%, #13522f 0 60%, transparent 61%)" }} />
      <div className="absolute left-0" style={{ bottom: tall ? "30%" : 0, width: "18%", height: tall ? "34%" : "85%", background: "linear-gradient(180deg,#2e5b5c,#16333a)", borderRight: "3px solid #0d2226" }} />
      <div className="absolute right-0" style={{ bottom: tall ? "30%" : 0, width: "18%", height: tall ? "34%" : "85%", background: "linear-gradient(180deg,#2e5b5c,#16333a)", borderLeft: "3px solid #0d2226" }} />
      {tall && <div className="absolute inset-x-0 bottom-0" style={{ height: "31%", background: "linear-gradient(180deg,#2a1f45,#120c22)" }} />}
    </div>
  );
}

/* ----------------------------- component ----------------------------- */
export default function FortuneGemsGame({
  phone, balance, onClose, onAdjustBalance, onRecordBet, onSettleBet, onDeposit, onWithdraw, onToast,
}: {
  phone: string;
  balance: number;
  onClose: () => void;
  onAdjustBalance: (delta: number) => void;
  onRecordBet?: (amount: number, meta: { round: string; pick: string }) => string | void;
  onSettleBet?: (betId: string, won: boolean, winAmount: number) => void;
  onDeposit: () => void;
  onWithdraw?: () => void;
  onToast?: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  void onWithdraw;
  const SET_KEY = `fg_settings_${phone}`;
  const HIST_KEY = `fg_hist_${phone}`;

  const saved = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(SET_KEY) || "{}") as { betIdx?: number; turbo?: boolean; extra?: boolean };
    } catch {
      return {};
    }
  }, [SET_KEY]);

  const [started, setStarted] = useState(false);
  const [betIdx, setBetIdx] = useState(() => Math.min(BET_STEPS.length - 1, Math.max(0, saved.betIdx ?? DEFAULT_BET_IDX)));
  const [turbo, setTurbo] = useState(!!saved.turbo);
  const [extra, setExtra] = useState(!!saved.extra);
  const [grid, setGrid] = useState<Sym[]>(() => Array.from({ length: 9 }, randSym));
  const [spinNo, setSpinNo] = useState(0);
  const [falling, setFalling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mult, setMult] = useState(1);
  const [strip, setStrip] = useState<number[]>([2, 1, 3]);
  const [stripMove, setStripMove] = useState(false);
  const [result, setResult] = useState<Spin | null>(null);
  const [showLines, setShowLines] = useState(false);
  const [lineCycle, setLineCycle] = useState(-1);
  const [winShown, setWinShown] = useState(0);
  const [bigWin, setBigWin] = useState<{ label: string; amount: number } | null>(null);
  const [bigShown, setBigShown] = useState(0);
  const [autoLeft, setAutoLeft] = useState(0);
  const [autoCfg, setAutoCfg] = useState<AutoCfg | null>(null);
  const [autoOpen, setAutoOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState<null | "rules" | "history">(null);
  const [exTip, setExTip] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [hist, setHist] = useState<HistRow[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(HIST_KEY) || "[]") as HistRow[];
    } catch {
      return [];
    }
  });

  const bet = BET_STEPS[betIdx]!;
  const cost = round2(bet * (extra ? EXTRA_COST : 1));

  const balRef = useRef(balance);
  balRef.current = balance;
  const cb = useRef({ onAdjustBalance, onRecordBet, onSettleBet, onToast });
  cb.current = { onAdjustBalance, onRecordBet, onSettleBet, onToast };
  const pending = useRef<{ spin: Spin; betId: string; bet: number; cost: number; extra: boolean } | null>(null);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(fn, ms);
    timers.current.push(t);
  };

  useEffect(() => {
    try {
      localStorage.setItem(SET_KEY, JSON.stringify({ betIdx, turbo, extra }));
    } catch {}
  }, [SET_KEY, betIdx, turbo, extra]);

  useEffect(() => {
    try {
      localStorage.setItem(HIST_KEY, JSON.stringify(hist.slice(0, 100)));
    } catch {}
  }, [HIST_KEY, hist]);

  const flash = useCallback((m: string) => {
    setToast(m);
    window.setTimeout(() => setToast((t) => (t === m ? null : t)), 1600);
  }, []);

  // pay out the spin (also used if the player leaves mid-spin)
  const settle = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    if (p.spin.win > 0) cb.current.onAdjustBalance(p.spin.win);
    cb.current.onSettleBet?.(p.betId, p.spin.win > 0, p.spin.win);
    setHist((h) => [{ id: p.spin.id, time: Date.now(), bet: p.bet, cost: p.cost, extra: p.extra, mult: p.spin.mult, win: p.spin.win }, ...h].slice(0, 100));
  }, []);

  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      settle();
    },
    [settle],
  );

  const doSpin = useCallback(() => {
    if (busy || bigWin) return false;
    if (balRef.current < cost) {
      cb.current.onToast?.("Insufficient balance", "error");
      flash("Insufficient balance");
      setAutoLeft(0);
      return false;
    }
    const spin = makeSpin(bet, extra);
    cb.current.onAdjustBalance(-cost);
    const betId = (cb.current.onRecordBet?.(cost, { round: spin.id, pick: `Fortune Gems${extra ? " · EX" : ""} · bet ${fmt(bet)}` }) as string) || spin.id;
    pending.current = { spin, betId, bet, cost, extra };

    const k = turbo ? 0.45 : 1;
    setBusy(true);
    setResult(null);
    setShowLines(false);
    setLineCycle(-1);
    setWinShown(0);
    setFalling(true);

    // multiplier reel: long strip that ends on the result in the centre
    const filler = Array.from({ length: turbo ? 8 : 16 }, () => MULTS[Math.floor(Math.random() * MULTS.length)]!).filter((v) => !(extra && v === 1));
    const above = MULTS[Math.floor(Math.random() * MULTS.length)]!;
    const below = MULTS[Math.floor(Math.random() * MULTS.length)]!;
    setStripMove(false);
    setStrip((s) => [s[0] ?? 2, mult, s[2] ?? 3, ...filler, above, spin.mult, below]);
    requestAnimationFrame(() => requestAnimationFrame(() => setStripMove(true)));

    later(() => {
      setFalling(false);
      setGrid(spin.grid);
      setSpinNo((n) => n + 1);
    }, 200 * k);

    const landMs = (200 + 2 * 130 + 420) * k;
    const reelMs = 1350 * k;
    later(() => {
      setMult(spin.mult);
      setStrip([above, spin.mult, below]);
      setStripMove(false);
      setResult(spin);
      if (spin.win > 0) {
        setShowLines(true);
        const t0 = performance.now();
        const dur = 700 * k;
        const tick = () => {
          const f = Math.min(1, (performance.now() - t0) / dur);
          setWinShown(round2(spin.win * f));
          if (f < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        const ratio = spin.win / bet;
        if (ratio >= 5) {
          const label = ratio >= 20 ? "SUPER WIN" : ratio >= 10 ? "MEGA WIN" : "BIG WIN";
          later(() => setBigWin({ label, amount: spin.win }), 500 * k);
        }
      }
      settle();
      setBusy(false);
    }, Math.max(landMs, reelMs) + 80);
    return true;
  }, [busy, bigWin, cost, bet, extra, turbo, mult, flash, settle]);

  // big win count-up, auto close
  useEffect(() => {
    if (!bigWin) return;
    setBigShown(0);
    const t0 = performance.now();
    const dur = 2600;
    let raf = 0;
    const tick = () => {
      const f = Math.min(1, (performance.now() - t0) / dur);
      setBigShown(round2(bigWin.amount * (1 - Math.pow(1 - f, 3))));
      if (f < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const close = window.setTimeout(() => setBigWin(null), 4800);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(close);
    };
  }, [bigWin]);

  // cycle through winning lines while idle
  useEffect(() => {
    if (!result || result.lines.length < 2 || busy) return;
    const iv = window.setInterval(() => setLineCycle((c) => (c + 1) % result.lines.length), 1300);
    const start = window.setTimeout(() => setLineCycle(0), 1500);
    return () => {
      window.clearInterval(iv);
      window.clearTimeout(start);
    };
  }, [result, busy]);

  // auto spin loop
  useEffect(() => {
    if (autoLeft <= 0 || busy || bigWin || !started) return;
    const last = result;
    const cfg = autoCfg;
    if (cfg && last) {
      const stop =
        (cfg.singleWin !== null && last.win >= cfg.singleWin * bet && last.win > 0) ||
        (cfg.stopBelow !== null && balRef.current < cfg.stopBelow) ||
        (cfg.stopAbove !== null && balRef.current > cfg.stopAbove);
      if (stop && autoLeft < cfg.spins) {
        setAutoLeft(0);
        return;
      }
    }
    const t = window.setTimeout(() => {
      if (doSpin()) setAutoLeft((n) => n - 1);
    }, last && last.win > 0 ? (turbo ? 600 : 1200) : turbo ? 250 : 500);
    return () => window.clearTimeout(t);
  }, [autoLeft, busy, bigWin, started, result, autoCfg, bet, turbo, doSpin]);

  const changeBet = (d: number) => {
    if (busy || autoLeft > 0) return;
    setBetIdx((i) => Math.min(BET_STEPS.length - 1, Math.max(0, i + d)));
  };

  const toggleExtra = () => {
    if (busy || autoLeft > 0) return;
    setExtra((e) => {
      if (!e) setExTip(true);
      return !e;
    });
  };

  const winCells = useMemo(() => {
    const set = new Set<number>();
    if (!result || !showLines) return set;
    const ls = lineCycle >= 0 ? [result.lines[lineCycle]!].filter(Boolean) : result.lines;
    ls.forEach((l) => LINES[l.line]!.forEach((c) => set.add(c)));
    return set;
  }, [result, showLines, lineCycle]);
  const visibleLines = result && showLines ? (lineCycle >= 0 ? [result.lines[lineCycle]!].filter(Boolean) : result.lines) : [];

  const k = turbo ? 0.45 : 1;
  const centre = (c: number) => [50 + (c % 3) * 100, 50 + Math.floor(c / 3) * 100] as const;

  /* ----------------------------- render ----------------------------- */
  return (
    <div className="fixed inset-0 z-[60] flex justify-center select-none" style={{ background: "#05060f" }}>
      <style>{`
        @keyframes fgTwinkle { 0%,100% { opacity:.25 } 50% { opacity:1 } }
        @keyframes fgFall { from { transform: translateY(0); opacity:1 } to { transform: translateY(120%); opacity:0 } }
        @keyframes fgDrop { 0% { transform: translateY(-130%); } 70% { transform: translateY(6%); } 85% { transform: translateY(-2%); } 100% { transform: translateY(0); } }
        @keyframes fgPulse { 0%,100% { transform: scale(1) } 50% { transform: scale(1.1) } }
        @keyframes fgGlow { 0%,100% { box-shadow: 0 0 6px 2px rgba(255,214,74,.6), inset 0 0 8px rgba(255,214,74,.5) } 50% { box-shadow: 0 0 16px 5px rgba(255,214,74,.95), inset 0 0 14px rgba(255,214,74,.8) } }
        @keyframes fgSpinBtn { from { transform: rotate(0) } to { transform: rotate(360deg) } }
        @keyframes fgCoin { 0% { transform: translateY(-10vh) rotate(0); opacity:1 } 100% { transform: translateY(110vh) rotate(720deg); opacity:.9 } }
        @keyframes fgPop { 0% { transform: scale(.3); opacity:0 } 60% { transform: scale(1.12); opacity:1 } 100% { transform: scale(1) } }
        @keyframes fgShine { 0% { background-position: -150% 0 } 100% { background-position: 250% 0 } }
        @keyframes fgExGlow { 0%,100% { filter: drop-shadow(0 0 4px #4dff6a) } 50% { filter: drop-shadow(0 0 12px #4dff6a) } }
      `}</style>
      <Defs />
      <div className="relative w-full max-w-[480px] h-full flex flex-col overflow-hidden" style={{ background: "linear-gradient(180deg,#2a1f45 0%,#1a1330 60%,#120c22 100%)" }}>
        {/* ---------- scene + logo ---------- */}
        <div className="relative shrink-0" style={{ height: "24%" }}>
          <Scene />
          <button onClick={onClose} className="absolute left-2 top-2 z-10 w-9 h-9 rounded-full flex items-center justify-center bg-black/40 text-white active:scale-95" aria-label="Back">
            <ChevronLeft size={22} />
          </button>
          <div className="absolute inset-x-0 bottom-[-12px] flex justify-center z-10">
            <Logo small />
          </div>
        </div>

        {/* ---------- reels ---------- */}
        <div className="relative shrink-0 px-2 pt-6 pb-2">
          <div className="relative mx-auto rounded-[14px] p-[6px]" style={{ background: "linear-gradient(180deg,#ffe27a,#c47d10 50%,#7a4306)", boxShadow: "0 6px 18px rgba(0,0,0,.6)" }}>
            <div className="relative rounded-[10px] p-2 flex gap-2" style={{ background: "linear-gradient(180deg,#2f2450,#1b1431)" }}>
              {/* line numbers */}
              <div className="absolute -left-[13px] top-0 bottom-0 flex flex-col justify-around py-3 z-10">
                {[2, 4, 1, 5, 3].map((n) => (
                  <span key={n} className="w-[18px] h-[18px] rounded-full text-[10px] font-black flex items-center justify-center" style={{ background: LINE_COLORS[n - 1], color: "#2a1405", border: "1.5px solid #fff3" }}>
                    {n}
                  </span>
                ))}
              </div>

              {/* 3x3 grid */}
              <div className="relative flex-[3] grid grid-cols-3 gap-[6px]">
                {[0, 1, 2].map((col) => (
                  <div
                    key={`${col}-${spinNo}`}
                    className="flex flex-col gap-[6px]"
                    style={
                      falling
                        ? { animation: `fgFall ${200 * k}ms ease-in forwards` }
                        : spinNo > 0
                          ? { animation: `fgDrop ${420 * k}ms ${col * 130 * k}ms cubic-bezier(.3,.7,.4,1) both` }
                          : undefined
                    }
                  >
                    {[0, 1, 2].map((row) => {
                      const c = row * 3 + col;
                      const s = grid[c]!;
                      const lit = winCells.has(c);
                      const dim = showLines && !lit;
                      return (
                        <div
                          key={row}
                          className="relative aspect-square rounded-[8px] flex items-center justify-center"
                          style={{
                            background: "radial-gradient(circle at 50% 40%, #463a6e, #221a3d 75%)",
                            border: lit ? "2px solid #ffd84a" : "2px solid rgba(255,216,74,.25)",
                            animation: lit ? "fgGlow 1s ease-in-out infinite" : undefined,
                            opacity: dim ? 0.45 : 1,
                            transition: "opacity .25s",
                          }}
                        >
                          <div className="w-[84%] h-[84%]" style={{ animation: lit ? "fgPulse .9s ease-in-out infinite" : undefined }}>
                            <SymbolArt s={s} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
                {/* winning lines */}
                {visibleLines.length > 0 && (
                  <svg viewBox="0 0 300 300" className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
                    {visibleLines.map((l) => {
                      const pts = LINES[l.line]!.map((c) => centre(c).join(",")).join(" ");
                      return (
                        <g key={l.line}>
                          <polyline points={pts} fill="none" stroke="#000" strokeOpacity=".5" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
                          <polyline points={pts} fill="none" stroke={LINE_COLORS[l.line]} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                        </g>
                      );
                    })}
                  </svg>
                )}
              </div>

              {/* multiplier reel */}
              <div className="relative flex-1 flex flex-col">
                <div className="relative flex-1 rounded-[8px] overflow-hidden" style={{ background: "linear-gradient(180deg,#140f26,#2b2148 50%,#140f26)", border: "2px solid rgba(255,216,74,.35)" }}>
                  <div
                    className="absolute inset-x-0 top-0"
                    style={{
                      height: `${(strip.length / 3) * 100}%`,
                      transform: stripMove ? `translateY(-${((strip.length - 3) / strip.length) * 100}%)` : "translateY(0)",
                      transition: stripMove ? `transform ${1350 * k}ms cubic-bezier(.15,.6,.25,1.04)` : "none",
                    }}
                  >
                    {strip.map((v, i) => (
                      <div key={i} className="flex items-center justify-center" style={{ height: `${100 / strip.length}%` }}>
                        <div className="w-[86%] aspect-square">
                          <MultDisc v={v} dim={!stripMove && i !== 1} />
                        </div>
                      </div>
                    ))}
                  </div>
                  {/* centre frame */}
                  <div
                    className="absolute inset-x-[2px] rounded-[8px] pointer-events-none"
                    style={{
                      top: "33.3%",
                      height: "33.3%",
                      border: "3px solid #ffd84a",
                      boxShadow: result && result.win > 0 && !busy ? "0 0 14px 4px rgba(255,216,74,.9)" : "0 0 8px rgba(255,216,74,.5)",
                      animation: result && result.win > 0 && !busy ? "fgPulse 0.9s ease-in-out infinite" : undefined,
                    }}
                  />
                </div>
                {/* EX button */}
                <button
                  onClick={toggleExtra}
                  className="absolute -right-[4px] -top-[22px] z-10 px-2 h-[30px] rounded-full font-black italic text-[15px] flex items-center gap-0.5 active:scale-95"
                  style={{
                    background: extra ? "linear-gradient(180deg,#fff2a8,#ffb300 60%,#b86a00)" : "linear-gradient(180deg,#f2f2f2,#a9a9a9 60%,#5c5c5c)",
                    color: extra ? "#6a1c00" : "#2b2b2b",
                    border: extra ? "2px solid #4dff6a" : "2px solid #ffffff55",
                    animation: extra ? "fgExGlow 1.2s ease-in-out infinite" : undefined,
                    opacity: busy || autoLeft > 0 ? 0.7 : 1,
                  }}
                  aria-label="Extra bet"
                >
                  EX<span className="text-[12px] not-italic">↑</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ---------- win board ---------- */}
        <div className="shrink-0 px-4">
          <div className="relative mx-auto h-[54px] rounded-[12px] flex flex-col items-center justify-center overflow-hidden" style={{ background: "linear-gradient(180deg,#3a1d0a,#1e0e04)", border: "2px solid #c88a1c" }}>
            <div className="text-[11px] font-black tracking-[0.25em] text-[#ffd84a]">WIN</div>
            <div
              className="text-[22px] font-black leading-none"
              style={{
                fontFamily: "Georgia, serif",
                background: "linear-gradient(180deg,#fff6c2,#ffd84a 50%,#e09a12)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
              }}
            >
              {fmt(winShown)}
            </div>
            {result && result.win > 0 && !busy && (
              <div className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#ffe9a8]">
                {fmt(result.base)} × {result.mult}
              </div>
            )}
            <div className="absolute inset-0 pointer-events-none" style={{ background: "linear-gradient(100deg,transparent 30%,rgba(255,255,255,.12) 50%,transparent 70%)", backgroundSize: "200% 100%", animation: "fgShine 3.5s linear infinite" }} />
          </div>
          <div className="text-center text-[10px] text-white/35 mt-1 h-[14px]">{result ? `Round ID ${result.id}` : ""}</div>
        </div>

        {/* ---------- control panel (wooden dock) ---------- */}
        <div
          className="relative flex-1 min-h-[180px] mt-1 px-3 pt-3 pb-4 flex flex-col justify-between"
          style={{
            background:
              "repeating-linear-gradient(90deg, rgba(0,0,0,.18) 0 2px, transparent 2px 78px), linear-gradient(180deg,#a87443 0%,#7d5130 18%,#4a2c17 19%,#2a1a10 100%)",
            borderTop: "3px solid #d9a46a",
          }}
        >
          {/* balance + bet */}
          <div className="flex items-stretch gap-2">
            <div className="flex-1 rounded-[10px] px-3 py-1.5" style={{ background: "rgba(0,0,0,.45)", border: "1px solid #ffffff22" }}>
              <div className="text-[10px] font-bold text-white/55 flex items-center gap-1">
                <Wallet size={11} /> Balance
              </div>
              <div className="text-[15px] font-black text-white leading-tight">
                {fmt(balance)} <span className="text-[10px] text-white/60">{CUR}</span>
              </div>
            </div>
            <div className="flex-1 rounded-[10px] px-2 py-1.5 flex items-center justify-between" style={{ background: "rgba(0,0,0,.45)", border: "1px solid #ffffff22" }}>
              <button onClick={() => changeBet(-1)} disabled={betIdx === 0 || busy || autoLeft > 0} className="w-8 h-8 rounded-full flex items-center justify-center text-white disabled:opacity-30 active:scale-90" style={{ background: "linear-gradient(180deg,#7a5bd6,#3d2a85)" }} aria-label="Lower bet">
                <Minus size={16} />
              </button>
              <div className="text-center">
                <div className="text-[10px] font-bold text-white/55">Bet{extra ? " (EX)" : ""}</div>
                <div className="text-[15px] font-black text-[#ffd84a] leading-tight">{fmt(cost)}</div>
              </div>
              <button onClick={() => changeBet(1)} disabled={betIdx === BET_STEPS.length - 1 || busy || autoLeft > 0} className="w-8 h-8 rounded-full flex items-center justify-center text-white disabled:opacity-30 active:scale-90" style={{ background: "linear-gradient(180deg,#7a5bd6,#3d2a85)" }} aria-label="Raise bet">
                <Plus size={16} />
              </button>
            </div>
          </div>

          {/* buttons */}
          <div className="flex items-center justify-between px-1 mt-2">
            <button onClick={() => setMenuOpen("rules")} className="w-12 h-12 rounded-full flex items-center justify-center text-white active:scale-90" style={{ background: "rgba(0,0,0,.5)", border: "2px solid #ffffff30" }} aria-label="Menu">
              <Menu size={20} />
            </button>
            <button
              onClick={() => {
                const n = !turbo;
                setTurbo(n);
                flash(n ? "Turbo Spin Enabled" : "Turbo Spin Disabled");
              }}
              className="w-12 h-12 rounded-full flex items-center justify-center active:scale-90"
              style={{ background: turbo ? "linear-gradient(180deg,#ffe27a,#d18a0e)" : "rgba(0,0,0,.5)", border: turbo ? "2px solid #fff3b0" : "2px solid #ffffff30", color: turbo ? "#4a2200" : "#fff" }}
              aria-label="Turbo"
            >
              <Zap size={20} fill={turbo ? "#4a2200" : "none"} />
            </button>

            {/* spin */}
            <button
              onClick={() => {
                if (autoLeft > 0) {
                  setAutoLeft(0);
                  return;
                }
                doSpin();
              }}
              className="relative w-[92px] h-[92px] rounded-full flex items-center justify-center active:scale-95"
              style={{ background: "radial-gradient(circle at 50% 35%, #fff4b5, #ffc21a 45%, #c46a00 80%, #7a3a00)", boxShadow: "0 0 0 4px #5a2a04, 0 0 0 7px #ffd84a, 0 8px 18px rgba(0,0,0,.6)" }}
              aria-label="Spin"
            >
              <RefreshCw size={46} strokeWidth={3} color="#5a2a04" style={{ animation: busy ? `fgSpinBtn ${turbo ? 0.35 : 0.7}s linear infinite` : undefined }} />
              {autoLeft > 0 && (
                <span className="absolute inset-0 flex flex-col items-center justify-center rounded-full" style={{ background: "rgba(90,42,4,.82)" }}>
                  <span className="text-[24px] font-black text-[#ffd84a] leading-none">{autoLeft}</span>
                  <span className="text-[9px] font-bold text-white/80 mt-0.5">TAP TO STOP</span>
                </span>
              )}
            </button>

            <button
              onClick={() => {
                if (autoLeft > 0) setAutoLeft(0);
                else setAutoOpen(true);
              }}
              className="w-12 h-12 rounded-full flex items-center justify-center text-[11px] font-black active:scale-90"
              style={{ background: autoLeft > 0 ? "linear-gradient(180deg,#ffe27a,#d18a0e)" : "rgba(0,0,0,.5)", border: "2px solid #ffffff30", color: autoLeft > 0 ? "#4a2200" : "#fff" }}
              aria-label="Auto spin"
            >
              AUTO
            </button>
            <button onClick={() => setMenuOpen("history")} className="w-12 h-12 rounded-full flex items-center justify-center text-[10px] font-black text-white active:scale-90" style={{ background: "rgba(0,0,0,.5)", border: "2px solid #ffffff30" }} aria-label="History">
              REC
            </button>
          </div>
        </div>

        {/* ---------- toast ---------- */}
        {toast && (
          <div className="absolute left-1/2 top-[40%] -translate-x-1/2 z-[70] px-4 py-2 rounded-full text-[13px] font-bold text-white" style={{ background: "rgba(0,0,0,.8)", border: "1px solid #ffd84a66" }}>
            {toast}
          </div>
        )}

        {/* ---------- EX tip ---------- */}
        {exTip && (
          <div className="absolute inset-0 z-[75] bg-black/70 flex items-center justify-center px-6" onClick={() => setExTip(false)}>
            <div className="w-full max-w-[340px] rounded-2xl p-5 text-center" style={{ background: "linear-gradient(180deg,#3a2a66,#1d1535)", border: "2px solid #ffd84a" }} onClick={(e) => e.stopPropagation()}>
              <div className="text-[26px] font-black italic" style={{ color: "#ffd84a", textShadow: "0 0 10px #4dff6a" }}>EX</div>
              <p className="text-[13px] text-white/90 leading-relaxed mt-2 whitespace-pre-line">
                {"Extra bets need to pay an additional 50% of the betting amount.\nUpon activation:\nWin multiplier are guaranteed to be at least 2 times,\nwith significantly increased chances of other multiplier."}
              </p>
              <button onClick={() => setExTip(false)} className="mt-4 w-full h-10 rounded-full font-black text-[#4a2200]" style={{ background: "linear-gradient(180deg,#ffe27a,#d18a0e)" }}>
                OK
              </button>
            </div>
          </div>
        )}

        {/* ---------- big win ---------- */}
        {bigWin && (
          <div className="absolute inset-0 z-[80] flex items-center justify-center overflow-hidden" style={{ background: "radial-gradient(circle, rgba(60,30,0,.75), rgba(0,0,0,.88))" }} onClick={() => setBigWin(null)}>
            {Array.from({ length: 26 }, (_, i) => (
              <span
                key={i}
                className="absolute top-0 rounded-full"
                style={{
                  left: `${(i * 37) % 100}%`,
                  width: 18,
                  height: 18,
                  background: "radial-gradient(circle at 35% 35%, #fff6c2, #ffc21a 50%, #a8600a)",
                  border: "1.5px solid #7a4306",
                  animation: `fgCoin ${1.6 + (i % 5) * 0.3}s ${(i % 7) * 0.2}s linear infinite`,
                }}
              />
            ))}
            <div className="relative text-center" style={{ animation: "fgPop .6s ease-out both" }}>
              <div
                className="font-black italic"
                style={{
                  fontFamily: "Georgia, serif",
                  fontSize: 52,
                  lineHeight: 1,
                  background: bigWin.label === "SUPER WIN" ? "linear-gradient(180deg,#ffe0ff,#ff5ad8 50%,#9a0f7d)" : bigWin.label === "MEGA WIN" ? "linear-gradient(180deg,#e0f4ff,#5ac8ff 50%,#0f5f9a)" : "linear-gradient(180deg,#fff6c2,#ffd84a 50%,#c46a00)",
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                  WebkitTextStroke: "2px #3a1500",
                  filter: "drop-shadow(0 4px 6px rgba(0,0,0,.7))",
                }}
              >
                {bigWin.label}
              </div>
              <div className="mt-4 text-[40px] font-black" style={{ fontFamily: "Georgia, serif", color: "#ffd84a", textShadow: "0 3px 0 #7a3a00, 0 0 18px rgba(255,200,60,.8)" }}>
                {fmt(bigShown)}
              </div>
              <div className="mt-6 text-[12px] text-white/60">Tap to continue</div>
            </div>
          </div>
        )}

        {/* ---------- auto spin settings ---------- */}
        {autoOpen && (
          <AutoPanel
            onCancel={() => setAutoOpen(false)}
            onStart={(cfg) => {
              setAutoOpen(false);
              setAutoCfg(cfg);
              setResult(null);
              setAutoLeft(cfg.spins);
            }}
          />
        )}

        {/* ---------- menu: rules / history ---------- */}
        {menuOpen && (
          <div className="absolute inset-0 z-[85] flex flex-col" style={{ background: "#140f24" }}>
            <div className="flex items-center h-12 px-2 shrink-0" style={{ borderBottom: "1px solid #ffffff1a" }}>
              <div className="flex flex-1 gap-1">
                {(["rules", "history"] as const).map((t) => (
                  <button key={t} onClick={() => setMenuOpen(t)} className="px-4 h-9 rounded-full text-[13px] font-bold" style={{ background: menuOpen === t ? "linear-gradient(180deg,#ffe27a,#d18a0e)" : "transparent", color: menuOpen === t ? "#4a2200" : "#fff" }}>
                    {t === "rules" ? "Rules" : "History"}
                  </button>
                ))}
              </div>
              <button onClick={() => setMenuOpen(null)} className="w-9 h-9 rounded-full flex items-center justify-center text-white" aria-label="Close">
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4 text-white">
              {menuOpen === "rules" ? <Rules bet={bet} /> : <HistoryList rows={hist} />}
            </div>
          </div>
        )}

        {/* ---------- start screen ---------- */}
        {!started && (
          <div className="absolute inset-0 z-[90] flex flex-col items-center justify-end pb-[18%]">
            <Scene tall />
            <div className="relative" style={{ animation: "fgPop .7s ease-out both" }}>
              <Logo />
            </div>
            <button
              onClick={() => setStarted(true)}
              className="relative mt-8 px-10 h-[52px] rounded-full font-black text-[18px] tracking-wide text-[#4a2200] active:scale-95"
              style={{ background: "linear-gradient(180deg,#fff2a8,#ffc21a 55%,#c46a00)", boxShadow: "0 0 0 3px #5a2a04, 0 6px 16px rgba(0,0,0,.6)", animation: "fgPulse 1.4s ease-in-out infinite" }}
            >
              GET STARTED
            </button>
            {balance < BET_STEPS[0]! && (
              <button onClick={onDeposit} className="relative mt-4 text-[13px] font-bold text-[#ffd84a] underline">
                Deposit to play
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ----------------------------- auto panel ----------------------------- */
function AutoPanel({ onCancel, onStart }: { onCancel: () => void; onStart: (c: AutoCfg) => void }) {
  const OPTIONS = [10, 30, 50, 80, 100, 500];
  const [spins, setSpins] = useState(10);
  const [single, setSingle] = useState("");
  const [below, setBelow] = useState("");
  const [above, setAbove] = useState("");
  const num = (s: string) => {
    const n = parseFloat(s);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const field = (label: string, val: string, set: (s: string) => void, ph: string) => (
    <label className="flex items-center justify-between gap-3 py-2">
      <span className="text-[13px] text-white/80">{label}</span>
      <input value={val} onChange={(e) => set(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" placeholder={ph} className="w-[110px] h-9 rounded-lg px-2 text-right text-[14px] font-bold text-white outline-none" style={{ background: "#0d0a18", border: "1px solid #ffffff2a" }} />
    </label>
  );
  return (
    <div className="absolute inset-0 z-[85] bg-black/70 flex items-end" onClick={onCancel}>
      <div className="w-full rounded-t-2xl p-4" style={{ background: "linear-gradient(180deg,#2e2350,#171127)", borderTop: "2px solid #ffd84a" }} onClick={(e) => e.stopPropagation()}>
        <div className="text-[15px] font-black text-white mb-3">Total Spin</div>
        <div className="grid grid-cols-3 gap-2">
          {OPTIONS.map((o) => (
            <button key={o} onClick={() => setSpins(o)} className="h-10 rounded-xl text-[15px] font-black" style={{ background: spins === o ? "linear-gradient(180deg,#ffe27a,#d18a0e)" : "#0d0a18", color: spins === o ? "#4a2200" : "#fff", border: "1px solid #ffffff22" }}>
              {o}
            </button>
          ))}
        </div>
        <div className="mt-3">
          {field("Single win ratio exceeds", single, setSingle, "e.g. 20 (x bet)")}
          {field("Stop if balance <", below, setBelow, "off")}
          {field("Stop if balance >", above, setAbove, "off")}
        </div>
        <div className="flex gap-3 mt-4">
          <button onClick={onCancel} className="flex-1 h-11 rounded-full font-bold text-white" style={{ background: "#0d0a18", border: "1px solid #ffffff30" }}>
            Cancel
          </button>
          <button onClick={() => onStart({ spins, singleWin: num(single), stopBelow: num(below), stopAbove: num(above) })} className="flex-1 h-11 rounded-full font-black text-[#4a2200]" style={{ background: "linear-gradient(180deg,#ffe27a,#d18a0e)" }}>
            Start
          </button>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- rules ----------------------------- */
function Rules({ bet }: { bet: number }) {
  return (
    <div className="space-y-5 text-[13px] leading-relaxed">
      <section>
        <h3 className="text-[15px] font-black text-[#ffd84a] mb-2">Paytable (3 of a kind)</h3>
        <div className="grid grid-cols-2 gap-2">
          {SYMS.map((s) => (
            <div key={s} className="flex items-center gap-3 rounded-xl p-2" style={{ background: "#221a3d" }}>
              <div className="w-12 h-12 shrink-0">
                <SymbolArt s={s} />
              </div>
              <div>
                <div className="font-bold">{NAMES[s]}</div>
                <div className="text-[#ffd84a] font-black">x{PAY[s]}</div>
                <div className="text-[11px] text-white/50">
                  = {fmt(PAY[s] * bet)} {CUR}
                </div>
              </div>
            </div>
          ))}
        </div>
        <p className="text-white/60 mt-2">Wild substitutes for all symbols. Amounts shown for the current bet before the multiplier.</p>
      </section>
      <section>
        <h3 className="text-[15px] font-black text-[#ffd84a] mb-2">Paylines</h3>
        <div className="grid grid-cols-5 gap-2">
          {LINES.map((cells, i) => (
            <div key={i} className="text-center">
              <div className="grid grid-cols-3 gap-[2px] p-1 rounded" style={{ background: "#221a3d" }}>
                {Array.from({ length: 9 }, (_, c) => (
                  <span key={c} className="aspect-square rounded-[2px]" style={{ background: cells.includes(c) ? LINE_COLORS[i] : "#3a2f5c" }} />
                ))}
              </div>
              <div className="text-[11px] mt-1 text-white/70">Line {i + 1}</div>
            </div>
          ))}
        </div>
        <p className="text-white/60 mt-2">Wins pay from left to right on the 5 fixed lines. All line wins are added together.</p>
      </section>
      <section>
        <h3 className="text-[15px] font-black text-[#ffd84a] mb-2">Multiplier reel</h3>
        <div className="flex gap-2">
          {MULTS.map((m) => (
            <div key={m} className="w-12 h-12">
              <MultDisc v={m} />
            </div>
          ))}
        </div>
        <p className="text-white/60 mt-2">The value in the centre of the 4th reel multiplies the total win of the spin.</p>
      </section>
      <section>
        <h3 className="text-[15px] font-black text-[#ffd84a] mb-2">Extra Bet (EX)</h3>
        <p className="text-white/80 whitespace-pre-line">
          {"Extra bets need to pay an additional 50% of the betting amount.\nExtra bets will only appear the multiplier other than 1x.\nExtra bets will significantly increase the probability of the appearance of high-multiplier symbols."}
        </p>
      </section>
      <section>
        <h3 className="text-[15px] font-black text-[#ffd84a] mb-2">Big wins</h3>
        <p className="text-white/80">BIG WIN from 5x the bet, MEGA WIN from 10x, SUPER WIN from 20x. Maximum win is 375x the bet (Wild on all 5 lines with 15x).</p>
      </section>
    </div>
  );
}

function HistoryList({ rows }: { rows: HistRow[] }) {
  if (rows.length === 0) return <div className="text-center text-white/50 pt-16">No spins yet</div>;
  return (
    <div>
      <div className="grid grid-cols-[1.4fr_1fr_.7fr_1fr] text-[11px] text-white/50 px-2 pb-2">
        <span>Time</span>
        <span className="text-right">Bet</span>
        <span className="text-center">Multi</span>
        <span className="text-right">Win</span>
      </div>
      <div className="space-y-1.5">
        {rows.map((r) => {
          const d = new Date(r.time);
          return (
            <div key={r.id} className="grid grid-cols-[1.4fr_1fr_.7fr_1fr] items-center rounded-lg px-2 py-2 text-[12px]" style={{ background: r.win > 0 ? "rgba(255,216,74,.12)" : "#1f1836" }}>
              <span className="text-white/70">
                {d.toLocaleDateString("en-GB")} {d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                <span className="block text-[10px] text-white/35">{r.id}</span>
              </span>
              <span className="text-right font-bold">
                {fmt(r.cost)}
                {r.extra && <span className="ml-1 text-[9px] font-black text-[#ffd84a]">EX</span>}
              </span>
              <span className="text-center font-bold text-[#ffd84a]">{r.mult}x</span>
              <span className="text-right font-black" style={{ color: r.win > 0 ? "#7dff7a" : "#ffffff80" }}>
                {fmt(r.win)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
