import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, Zap, X, Wallet, Coins, Play, List, Award, BookOpen, History, LogOut, Square } from "lucide-react";
import FG from "./fortuneGemsAssets";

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

function SymbolArt({ s }: { s: Sym }) {
  return <img src={FG.sym[s]} alt={NAMES[s]} draggable={false} className="w-full h-full object-contain pointer-events-none" style={{ filter: "drop-shadow(0 3px 3px rgba(60,25,0,.55))" }} />;
}

function MultDisc({ v, dim }: { v: number; dim?: boolean }) {
  return (
    <div className="relative w-full h-full" style={{ opacity: dim ? 0.55 : 1 }}>
      <img src={FG.mult[v] ?? FG.mult[1]} alt="" draggable={false} className="absolute inset-0 w-full h-full object-contain pointer-events-none" style={{ filter: "drop-shadow(0 3px 4px rgba(0,0,0,.6))" }} />
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full">
        <defs>
          <linearGradient id="fgMultTxt" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fffbe0" />
            <stop offset=".45" stopColor="#ffd84a" />
            <stop offset="1" stopColor="#f08c00" />
          </linearGradient>
        </defs>
        <text x="50" y="64" textAnchor="middle" fontSize={v >= 10 ? 36 : 42} fontWeight="900" fontStyle="italic" fontFamily="Georgia, 'Times New Roman', serif" fill="url(#fgMultTxt)" stroke="#6a0e04" strokeWidth="7" strokeLinejoin="round" style={{ paintOrder: "stroke", filter: "drop-shadow(0 2px 1px rgba(0,0,0,.6))" }}>
          {v}x
        </text>
      </svg>
    </div>
  );
}

function Logo({ small }: { small?: boolean }) {
  return <img src={FG.logo} alt="Fortune Gems" draggable={false} className="block select-none pointer-events-none" style={{ width: small ? "62%" : "84%", maxWidth: small ? 300 : 400, margin: "0 auto", filter: "drop-shadow(0 4px 4px rgba(0,0,0,.65))" }} />;
}

/* temple scene (original artwork) */
function Scene({ tall }: { tall?: boolean }) {
  if (tall)
    return (
      <div className="absolute inset-0 overflow-hidden" style={{ background: "#0b0820" }}>
        <img src={FG.temple} alt="" className="absolute inset-x-0 top-0 w-full h-[62%] object-cover" draggable={false} />
        <img src={FG.dock} alt="" className="absolute inset-x-0 bottom-0 w-full h-[45%] object-cover object-top" draggable={false} />
        <div className="absolute inset-x-0 top-[52%] h-[16%]" style={{ background: "linear-gradient(180deg,transparent,#0b0820 55%,transparent)" }} />
      </div>
    );
  return <img src={FG.temple} alt="" className="absolute inset-0 w-full h-full object-cover object-bottom" draggable={false} />;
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
  const [betOpen, setBetOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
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
      {/* blurred backdrop on wide screens, like the original */}
      <img src={FG.temple} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover pointer-events-none" style={{ filter: "blur(18px) brightness(.75)", transform: "scale(1.1)" }} draggable={false} />
      <div className="relative w-full max-w-[480px] h-full flex flex-col overflow-hidden" style={{ background: "#0b0820", boxShadow: "0 0 40px rgba(0,0,0,.6)" }}>
        {/* ---------- temple ---------- */}
        <div className="relative min-h-[90px]" style={{ flex: "1.08 1 0" }}>
          <Scene />
          <button onClick={onClose} className="absolute left-2 top-2 z-10 w-8 h-8 rounded-full flex items-center justify-center bg-black/35 text-white/90 active:scale-95" aria-label="Back">
            <ChevronLeft size={20} />
          </button>
        </div>

        {/* ---------- title bar ---------- */}
        <div className="relative shrink-0 z-[2]" style={{ height: "calc(min(100vw,480px) * 0.115)" }}>
          <div className="absolute inset-0" style={{ background: "linear-gradient(180deg,#8a6a4a 0%,#5c4330 12%,#4a3526 60%,#3a291d 100%)", borderTop: "3px solid #c99a3a", boxShadow: "inset 0 -2px 0 #2a1c12" }} />
          <div className="absolute left-0 top-0 bottom-0 w-[7%]" style={{ background: "linear-gradient(90deg,#6e675d,#9a9185 50%,#5a544c)", borderRight: "2px solid #c99a3a" }} />
          <div className="absolute right-0 top-0 bottom-0 w-[7%]" style={{ background: "linear-gradient(90deg,#5a544c,#9a9185 50%,#6e675d)", borderLeft: "2px solid #c99a3a" }} />
          <div className="absolute inset-x-0 -top-[42%] bottom-[-12%] flex items-center justify-center" style={{ animation: "fgPop .7s ease-out both" }}>
            <Logo small />
          </div>
        </div>

        {/* ---------- reels ---------- */}
        <div className="relative shrink-0" style={{ aspectRatio: "607 / 360", backgroundImage: `url(${FG.frame})`, backgroundSize: "100% 100%" }}>
          {/* line numbers */}
          {[
            { n: 4, t: 9 },
            { n: 2, t: 21 },
            { n: 1, t: 50 },
            { n: 3, t: 79 },
            { n: 5, t: 91 },
          ].map(({ n, t }) => (
            <span
              key={n}
              className="absolute z-10 flex items-center justify-center font-black italic"
              style={{
                left: "2.2%",
                top: `calc(7% + ${t * 0.86}%)`,
                transform: "translateY(-50%)",
                width: "5.2%",
                aspectRatio: "1/1.15",
                fontSize: "calc(min(100vw,480px) * 0.026)",
                color: "#3a1a04",
                background: "linear-gradient(180deg,#fff0a8,#e2a52a 55%,#9a5c0c)",
                border: "1px solid #4a2604",
                borderRadius: 3,
                boxShadow: "0 1px 2px rgba(0,0,0,.6)",
              }}
            >
              {n}
            </span>
          ))}

          <div className="absolute flex gap-[1.2%]" style={{ left: "8.5%", right: "8.5%", top: "7%", bottom: "7%" }}>
            {/* 3x3 grid */}
            <div className="relative flex-[3] grid grid-cols-3 grid-rows-1 gap-[1.6%] overflow-hidden min-h-0">
              {[0, 1, 2].map((col) => (
                <div
                  key={`${col}-${spinNo}`}
                  className="flex flex-col gap-[2%] h-full min-h-0"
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
                        className="relative flex-1 basis-0 min-h-0 flex items-center justify-center"
                        style={{
                          backgroundImage: `url(${FG.tile})`,
                          backgroundSize: "100% 100%",
                          boxShadow: lit ? "0 0 0 2px #fff3a0, 0 0 14px 4px rgba(255,220,90,.95)" : "inset 0 0 0 1px rgba(90,50,0,.55)",
                          filter: dim ? "brightness(.45)" : undefined,
                          transition: "filter .25s",
                          zIndex: lit ? 2 : 1,
                        }}
                      >
                        <div className="absolute inset-[6%]" style={{ animation: lit ? "fgPulse .9s ease-in-out infinite" : undefined }}>
                          <SymbolArt s={s} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
              {/* winning lines */}
              {visibleLines.length > 0 && (
                <svg viewBox="0 0 300 300" className="absolute inset-0 w-full h-full pointer-events-none z-[3]" preserveAspectRatio="none">
                  {visibleLines.map((l) => {
                    const pts = LINES[l.line]!.map((c) => centre(c).join(",")).join(" ");
                    return (
                      <g key={l.line}>
                        <polyline points={pts} fill="none" stroke="#5a2a00" strokeOpacity=".7" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
                        <polyline points={pts} fill="none" stroke="#ffe46b" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                      </g>
                    );
                  })}
                </svg>
              )}
            </div>

            {/* multiplier reel */}
            <div className="relative flex-1 overflow-hidden" style={{ background: "linear-gradient(90deg,#3a160c,#5a2414 50%,#3a160c)", boxShadow: "inset 0 0 10px rgba(0,0,0,.8), 0 0 0 2px #b98420" }}>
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
                    <div className="w-[94%] aspect-square">
                      <MultDisc v={v} dim={!stripMove && i !== 1} />
                    </div>
                  </div>
                ))}
              </div>
              {/* centre highlight */}
              <div
                className="absolute inset-x-0 pointer-events-none"
                style={{
                  top: "33.3%",
                  height: "33.4%",
                  border: "2px solid #ffd84a",
                  boxShadow: result && result.win > 0 && !busy ? "0 0 14px 4px rgba(255,216,74,.9), inset 0 0 10px rgba(255,216,74,.6)" : "inset 0 0 8px rgba(255,216,74,.35)",
                  animation: result && result.win > 0 && !busy ? "fgGlow 1s ease-in-out infinite" : undefined,
                }}
              />
            </div>
          </div>

        </div>

        {/* ---------- dock + controls ---------- */}
        <div className="relative min-h-[170px] flex flex-col" style={{ flex: "1 1 0", backgroundImage: `url(${FG.dock})`, backgroundSize: "100% auto", backgroundPosition: "top center", backgroundColor: "#0d0a22" }}>
          <div style={{ flex: "0.9 1 0" }} />
          {/* win amount on the dock */}
          {result && result.win > 0 && !busy && !bigWin && (
            <div className="absolute inset-x-0 top-[2px] z-20 flex justify-center pointer-events-none" style={{ animation: "fgPop .4s ease-out both" }}>
              <div className="px-4 py-0.5 rounded-full text-center flex items-baseline gap-2" style={{ background: "linear-gradient(180deg,rgba(40,14,0,.88),rgba(20,6,0,.88))", border: "2px solid #e8b13a" }}>
                <div
                  className="font-black leading-none"
                  style={{
                    fontFamily: "Georgia, serif",
                    fontSize: "calc(min(100vw,480px) * 0.06)",
                    background: "linear-gradient(180deg,#fff6c2,#ffd84a 50%,#e09a12)",
                    WebkitBackgroundClip: "text",
                    backgroundClip: "text",
                    color: "transparent",
                  }}
                >
                  {fmt(winShown)}
                </div>
                <div className="text-[10px] font-bold text-[#ffe9a8]">
                  {fmt(result.base)} × {result.mult}x
                </div>
              </div>
            </div>
          )}
          {/* balance / bet / win */}
          <div className="relative flex gap-[1.5%] px-[1.5%] shrink-0">
            {[
              { icon: <Wallet size={18} />, val: fmt(balance), key: "bal" },
              { icon: <Coins size={18} />, val: fmt(cost), key: "bet", extra },
              { icon: <Award size={18} />, val: fmt(winShown), key: "win" },
            ].map((b) => (
              <div key={b.key} className="flex-1 h-[34px] rounded-[8px] flex items-center gap-1.5 px-2" style={{ background: "linear-gradient(180deg,rgba(20,14,30,.82),rgba(8,6,16,.9))", border: "1px solid rgba(255,255,255,.08)" }}>
                <span className="text-[#e9b64a] shrink-0">{b.icon}</span>
                <span className="flex-1 text-center text-[15px] font-bold tabular-nums truncate" style={{ color: "#f3cf55" }}>
                  {b.val}
                </span>
                {b.key === "bet" && extra && <span className="text-[9px] font-black text-[#4dff6a]">EX</span>}
              </div>
            ))}
          </div>
          <div style={{ flex: "0.5 1 0" }} />

          {/* buttons */}
          <div className="relative flex items-center justify-between px-[3.5%] shrink-0">
            {(() => {
              const ring = (on = false): CSSProperties => ({
                background: on ? "radial-gradient(circle at 50% 35%, #7a4a12, #3a2008)" : "radial-gradient(circle at 50% 35%, #4a2c12, #24140a 75%)",
                boxShadow: "0 0 0 2.5px #e2a93a, 0 0 0 4px #6a3e0a, 0 4px 8px rgba(0,0,0,.6)",
                color: "#f1c24e",
              });
              const size = "calc(min(100vw,480px) * 0.125)";
              return (
                <>
                  <button onClick={() => { setNavOpen((o) => !o); setBetOpen(false); }} className="rounded-full flex items-center justify-center active:scale-90" style={{ ...ring(navOpen), width: size, height: size }} aria-label="Menu">
                    <List size={26} strokeWidth={2.6} />
                  </button>
                  <button onClick={() => { if (!busy && autoLeft <= 0) { setBetOpen((o) => !o); setNavOpen(false); } }} className="rounded-full flex items-center justify-center active:scale-90" style={{ ...ring(betOpen), width: size, height: size, opacity: busy || autoLeft > 0 ? 0.6 : 1 }} aria-label="Bet">
                    <Coins size={26} strokeWidth={2.4} />
                  </button>

                  {/* spin */}
                  <button
                    onClick={() => {
                      setBetOpen(false);
                      setNavOpen(false);
                      setAutoOpen(false);
                      if (autoLeft > 0) {
                        setAutoLeft(0);
                        return;
                      }
                      doSpin();
                    }}
                    className="relative rounded-full flex items-center justify-center active:scale-95"
                    style={{
                      width: "calc(min(100vw,480px) * 0.2)",
                      height: "calc(min(100vw,480px) * 0.2)",
                      background: "radial-gradient(circle at 50% 30%, #ffefb0, #e9a92e 40%, #9a5a0c 75%, #5a2e04)",
                      boxShadow: "0 0 0 3px #4a2604, 0 6px 14px rgba(0,0,0,.7), 0 0 18px rgba(255,190,60,.35)",
                    }}
                    aria-label="Spin"
                  >
                    <span className="absolute rounded-full" style={{ inset: "11%", background: "radial-gradient(circle at 45% 35%, #d9542e, #9a2410 60%, #5a1006)", boxShadow: "inset 0 3px 6px rgba(255,200,150,.45), inset 0 -4px 8px rgba(0,0,0,.5)" }} />
                    <svg viewBox="0 0 100 100" className="relative w-[58%] h-[58%]" style={{ animation: busy ? `fgSpinBtn ${turbo ? 0.35 : 0.7}s linear infinite` : undefined }}>
                      <path d="M50 14 A36 36 0 0 1 86 50 L74 50 A24 24 0 0 0 50 26 Z" fill="#fff4e0" />
                      <path d="M86 50 L96 38 L96 62 Z" fill="#fff4e0" transform="rotate(-8 86 50)" />
                      <path d="M50 86 A36 36 0 0 1 14 50 L26 50 A24 24 0 0 0 50 74 Z" fill="#fff4e0" />
                      <path d="M14 50 L4 62 L4 38 Z" fill="#fff4e0" transform="rotate(-8 14 50)" />
                    </svg>
                    {autoLeft > 0 && (
                      <span className="absolute inset-[11%] flex flex-col items-center justify-center rounded-full" style={{ background: "rgba(70,14,4,.85)" }}>
                        <span className="text-[22px] font-black text-[#ffd84a] leading-none">{autoLeft > 999 ? "∞" : autoLeft}</span>
                        <Square size={12} className="mt-1 text-white/85" fill="currentColor" />
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => {
                      setBetOpen(false);
                      setNavOpen(false);
                      if (autoLeft > 0) setAutoLeft(0);
                      else setAutoOpen((o) => !o);
                    }}
                    className="rounded-full flex items-center justify-center active:scale-90"
                    style={{ ...ring(autoLeft > 0 || autoOpen), width: size, height: size }}
                    aria-label="Auto spin"
                  >
                    {autoLeft > 0 ? <Square size={20} fill="currentColor" /> : <Play size={26} fill="currentColor" />}
                  </button>
                  <button
                    onClick={() => {
                      const n = !turbo;
                      setTurbo(n);
                      flash(n ? "Turbo Spin Enabled" : "Turbo Spin Disabled");
                    }}
                    className="relative rounded-full flex items-center justify-center active:scale-90"
                    style={{ ...ring(turbo), width: size, height: size, color: turbo ? "#ffe066" : "#b99a5a" }}
                    aria-label="Turbo"
                  >
                    <Zap size={26} fill={turbo ? "#ffe066" : "none"} strokeWidth={2.4} />
                    {!turbo && <span className="absolute w-[60%] h-[2.5px] rounded bg-[#b99a5a]" style={{ transform: "rotate(-45deg)" }} />}
                  </button>
                </>
              );
            })()}
          </div>
          <div style={{ flex: "0.6 1 0", minHeight: 10 }} />

          {/* bet picker */}
          {betOpen && (
            <>
              <div className="fixed inset-0 z-[30]" onClick={() => setBetOpen(false)} />
              <div className="absolute left-[3%] right-[3%] z-[31] rounded-[14px] p-3" style={{ bottom: "calc(min(100vw,480px) * 0.2 + 30px)", background: "rgba(12,9,24,.96)", border: "1.5px solid #c99a3a", animation: "fgPop .25s ease-out both" }}>
                <div className="text-center text-[13px] font-bold text-[#f3cf55] mb-2">Bet Amount</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {BET_STEPS.map((v, i) => (
                    <button
                      key={v}
                      onClick={() => {
                        setBetIdx(i);
                        setBetOpen(false);
                      }}
                      className="h-9 rounded-[8px] text-[14px] font-bold"
                      style={{ background: i === betIdx ? "linear-gradient(180deg,#ffe27a,#d18a0e)" : "#1d1730", color: i === betIdx ? "#3a1a00" : "#f3cf55", border: "1px solid rgba(255,255,255,.08)" }}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <button onClick={toggleExtra} className="mt-3 w-full h-10 rounded-[10px] flex items-center justify-between px-3" style={{ background: "#1d1730", border: extra ? "1.5px solid #4dff6a" : "1px solid rgba(255,255,255,.08)" }}>
                  <span className="text-[13px] font-bold text-white">Extra Bet <span className="text-white/50 font-normal">(+50%)</span></span>
                  <span className="w-10 h-5 rounded-full relative transition-colors" style={{ background: extra ? "#2fbf4a" : "#4a4458" }}>
                    <span className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all" style={{ left: extra ? 22 : 2 }} />
                  </span>
                </button>
              </div>
            </>
          )}

          {/* menu */}
          {navOpen && (
            <>
              <div className="fixed inset-0 z-[30]" onClick={() => setNavOpen(false)} />
              <div className="absolute z-[31] flex flex-col gap-3" style={{ left: "3.5%", bottom: "calc(min(100vw,480px) * 0.2 + 26px)", width: "calc(min(100vw,480px) * 0.125)", animation: "fgPop .25s ease-out both" }}>
                {[
                  { icon: <LogOut size={22} />, on: onClose, label: "Exit" },
                  { icon: <BookOpen size={22} />, on: () => setMenuOpen("rules"), label: "Guide" },
                  { icon: <History size={22} />, on: () => setMenuOpen("history"), label: "History" },
                ].map((m) => (
                  <button
                    key={m.label}
                    onClick={() => {
                      setNavOpen(false);
                      m.on();
                    }}
                    className="aspect-square rounded-full flex items-center justify-center active:scale-90"
                    style={{ background: "radial-gradient(circle at 50% 35%, #4a2c12, #24140a 75%)", boxShadow: "0 0 0 2.5px #e2a93a, 0 4px 8px rgba(0,0,0,.6)", color: "#f1c24e" }}
                    aria-label={m.label}
                  >
                    {m.icon}
                  </button>
                ))}
              </div>
            </>
          )}

          {/* auto spin choices */}
          {autoOpen && (
            <>
              <div className="fixed inset-0 z-[30]" onClick={() => setAutoOpen(false)} />
              {[
                { n: 30, x: "56%", y: 26 },
                { n: 50, x: "71%", y: 42 },
                { n: 9999, x: "84%", y: 26 },
              ].map((o) => (
                <button
                  key={o.n}
                  onClick={() => {
                    setAutoOpen(false);
                    setAutoCfg({ spins: o.n, singleWin: null, stopBelow: null, stopAbove: null });
                    setResult(null);
                    setAutoLeft(o.n);
                  }}
                  className="absolute z-[31] rounded-full flex items-center justify-center font-black active:scale-90"
                  style={{
                    left: o.x,
                    bottom: `calc(min(100vw,480px) * 0.16 + ${o.y}px)`,
                    width: "calc(min(100vw,480px) * 0.115)",
                    height: "calc(min(100vw,480px) * 0.115)",
                    fontSize: o.n > 999 ? 30 : 22,
                    color: "#fff6dc",
                    background: "radial-gradient(circle at 50% 35%, #a0661a, #5a3006 75%)",
                    boxShadow: "0 0 0 3px #f1c24e, 0 4px 10px rgba(0,0,0,.7)",
                    textShadow: "0 2px 0 #3a1a00",
                    animation: "fgPop .25s ease-out both",
                  }}
                >
                  {o.n > 999 ? "∞" : o.n}
                </button>
              ))}
            </>
          )}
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

        {/* ---------- guide / history ---------- */}
        {menuOpen && (
          <div className="absolute inset-0 z-[85] flex items-center justify-center px-3 py-[6%]" style={{ background: "rgba(0,0,0,.55)", backdropFilter: "blur(6px)" }}>
            <div className="relative w-full h-full rounded-[12px] flex flex-col overflow-hidden" style={{ background: "#050716" }}>
              <div className="relative flex items-center justify-center h-14 shrink-0">
                <div className="text-[17px] font-bold text-[#f5b515]">{menuOpen === "rules" ? "Game Guide" : "Game History Record"}</div>
                <button onClick={() => setMenuOpen(null)} className="absolute right-3 w-9 h-9 flex items-center justify-center text-[#f5b515]" aria-label="Close">
                  <X size={22} strokeWidth={3} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-4 pb-4 text-white">{menuOpen === "rules" ? <Rules bet={bet} /> : <HistoryList rows={hist} />}</div>
            </div>
          </div>
        )}

        {/* ---------- NG splash + loading + continue ---------- */}
        {!started && <FgLoader onContinue={() => setStarted(true)} lowBalance={balance < BET_STEPS[0]!} onDeposit={onDeposit} />}
      </div>
    </div>
  );
}

/* ----------------------------- loader ----------------------------- */
function FgLoader({ onContinue, lowBalance, onDeposit }: { onContinue: () => void; lowBalance: boolean; onDeposit?: () => void }) {
  const [phase, setPhase] = useState<"ng" | "load" | "ready">("ng");
  const [pct, setPct] = useState(1);

  // NG New Gaming intro
  useEffect(() => {
    if (phase !== "ng") return;
    const t = setTimeout(() => setPhase("load"), 3000);
    return () => clearTimeout(t);
  }, [phase]);

  // 1% -> 100% over 5-7 seconds, with small uneven pauses like a real loader
  useEffect(() => {
    if (phase !== "load") return;
    const total = 5000 + Math.random() * 2000;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / total);
      const eased = t < 1 ? t - Math.sin(t * Math.PI * 6) * 0.018 : 1;
      setPct(Math.max(1, Math.min(100, Math.floor(1 + eased * 99))));
      if (t < 1) raf = requestAnimationFrame(tick);
      else setTimeout(() => setPhase("ready"), 350);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const W = "min(100vw,480px)";
  return (
    <div className="absolute inset-0 z-[90] overflow-hidden select-none" style={{ background: "#000" }}>
      <style>{`
        @keyframes ngIn { 0% { transform: scale(.2) rotate(-20deg); opacity:0; filter: blur(8px) } 60% { transform: scale(1.12) rotate(3deg); opacity:1; filter: blur(0) } 100% { transform: scale(1) rotate(0) } }
        @keyframes ngRing { from { transform: rotate(0) } to { transform: rotate(360deg) } }
        @keyframes ngShine { 0% { transform: translateX(-160%) skewX(-20deg) } 100% { transform: translateX(260%) skewX(-20deg) } }
        @keyframes ngLetter { 0% { opacity:0; transform: translateY(14px); letter-spacing:.9em } 100% { opacity:1; transform: translateY(0); letter-spacing:.32em } }
        @keyframes ngOut { 0%,85% { opacity:1 } 100% { opacity:0 } }
        @keyframes ngOpen { from { max-width:0; opacity:0 } to { max-width:80vw; opacity:1 } }
        @keyframes ngText { from { opacity:0; transform: translateX(-18px) } to { opacity:1; transform: translateX(0) } }
        @keyframes ngSpark { 0% { transform: scale(0); opacity:1 } 100% { transform: scale(1); opacity:0 } }
        @keyframes fgLoadIn { from { opacity:0 } to { opacity:1 } }
        @keyframes fgBarShine { 0% { background-position: -120px 0 } 100% { background-position: 320px 0 } }
        @keyframes fgFloat { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
      `}</style>

      {phase === "ng" ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ background: "radial-gradient(circle at 50% 45%, #1d1240 0%, #07051a 55%, #000 100%)", animation: "ngOut 3s ease-in both" }}>
          {/* glow behind plate */}
          <div className="absolute rounded-full" style={{ width: "calc(" + W + " * .9)", height: "calc(" + W + " * .5)", background: "radial-gradient(ellipse, rgba(255,190,40,.28), transparent 70%)", animation: "fgLoadIn 1s .2s both" }} />
          {/* one rectangle: NG first, then it opens to reveal NEW GAMING */}
          <div
            className="relative flex items-center overflow-hidden rounded-[12px]"
            style={{
              height: "calc(" + W + " * .2)",
              padding: "0 calc(" + W + " * .035)",
              background: "linear-gradient(180deg,#2e2068 0%,#140b38 60%,#0b0624 100%)",
              boxShadow: "0 0 0 3px #ffcb3d, 0 0 0 5px #6a3a06, 0 0 28px rgba(255,190,40,.55), inset 0 2px 0 rgba(255,255,255,.18), inset 0 -10px 18px rgba(0,0,0,.55)",
              animation: "ngIn .8s cubic-bezier(.2,1.4,.4,1) both",
            }}
          >
            <span style={{ fontFamily: "'Arial Black', Impact, sans-serif", fontWeight: 900, fontStyle: "italic", fontSize: "calc(" + W + " * .13)", lineHeight: 1, background: "linear-gradient(180deg,#fffbe0 0%,#ffd84a 45%,#e07800 100%)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", WebkitTextStroke: "1px #5a2a04", filter: "drop-shadow(0 3px 2px rgba(0,0,0,.7))", paddingRight: "4px" }}>NG</span>
            <div className="flex items-center overflow-hidden whitespace-nowrap" style={{ animation: "ngOpen .7s 1s cubic-bezier(.3,.9,.3,1) both" }}>
              <div className="shrink-0" style={{ width: 3, height: "calc(" + W + " * .11)", margin: "0 calc(" + W + " * .03)", background: "linear-gradient(180deg,transparent,#ffcb3d,transparent)" }} />
              <span className="font-black uppercase" style={{ fontSize: "calc(" + W + " * .062)", letterSpacing: ".12em", color: "#fff", textShadow: "0 0 12px rgba(255,200,60,.6), 0 2px 2px rgba(0,0,0,.8)", animation: "ngText .6s 1.3s ease-out both" }}>
                New <span style={{ color: "#ffcb3d" }}>Gaming</span>
              </span>
            </div>
            {/* shine sweep across the whole plate */}
            <div className="absolute inset-y-0 left-0 w-[30%] pointer-events-none" style={{ background: "linear-gradient(90deg,transparent,rgba(255,255,255,.5),transparent)", animation: "ngShine 1s 1.9s ease-in-out both" }} />
          </div>
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-end pb-[16%]" style={{ animation: "fgLoadIn .5s ease-out both" }}>
          <Scene tall />
          <div className="relative" style={{ animation: "fgPop .7s ease-out both, fgFloat 3s 1s ease-in-out infinite" }}>
            <Logo />
          </div>

          <div className="relative mt-8 w-[78%] h-[64px] flex flex-col items-center justify-center">
            {phase === "load" ? (
              <>
                <div className="w-full h-[16px] rounded-full p-[3px]" style={{ background: "linear-gradient(180deg,#2a1300,#120800)", boxShadow: "0 0 0 2px #c58a1c, 0 4px 10px rgba(0,0,0,.6)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: pct + "%",
                      backgroundImage: "linear-gradient(100deg,transparent 0,rgba(255,255,255,.65) 40px,transparent 80px), linear-gradient(180deg,#fff2a8,#ffc21a 50%,#d27200)",
                      backgroundRepeat: "no-repeat, repeat",
                      animation: "fgBarShine 1.3s linear infinite",
                      boxShadow: "0 0 10px rgba(255,200,40,.8)",
                      transition: "width .12s linear",
                    }}
                  />
                </div>
                <div className="mt-2 flex w-full justify-between text-[13px] font-bold text-[#ffe9a8]" style={{ textShadow: "0 1px 2px #000" }}>
                  <span>Loading...</span>
                  <span>{pct}%</span>
                </div>
              </>
            ) : (
              <button
                onClick={onContinue}
                className="px-12 h-[52px] rounded-full font-black text-[18px] tracking-wide text-[#4a2200] active:scale-95"
                style={{ background: "linear-gradient(180deg,#fff2a8,#ffc21a 55%,#c46a00)", boxShadow: "0 0 0 3px #5a2a04, 0 6px 16px rgba(0,0,0,.6)", animation: "fgPop .45s ease-out both, fgPulse 1.4s .5s ease-in-out infinite" }}
              >
                CONTINUE
              </button>
            )}
          </div>
          {phase === "ready" && lowBalance && (
            <button onClick={onDeposit} className="relative mt-3 text-[13px] font-bold text-[#ffd84a] underline">
              Deposit to play
            </button>
          )}
          <div className="relative mt-4 text-[10px] tracking-[.3em] text-white/60 font-bold">NG · NEW GAMING</div>
        </div>
      )}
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
  return (
    <div>
      <div className="grid grid-cols-[1.25fr_1.15fr_.8fr_.8fr] text-[13px] font-semibold text-white/55 px-1 pb-3">
        <span>Time</span>
        <span className="text-center">ID</span>
        <span className="text-right">Bet</span>
        <span className="text-right">Payout</span>
      </div>
      {rows.length === 0 ? (
        <div className="text-center text-white/35 pt-16 text-[13px]">No records yet</div>
      ) : (
        <div>
          {rows.map((r) => {
            const d = new Date(r.time);
            return (
              <div key={r.id} className="grid grid-cols-[1.25fr_1.15fr_.8fr_.8fr] items-center px-1 py-2.5 text-[12px]" style={{ borderBottom: "1px solid rgba(255,255,255,.06)" }}>
                <span className="text-white/75 leading-tight">
                  {d.toLocaleDateString("en-GB")}
                  <span className="block text-white/45">{d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                </span>
                <span className="text-center text-white/55 text-[10px] tracking-tight whitespace-nowrap overflow-hidden text-ellipsis">{r.id}</span>
                <span className="text-right text-white/85">
                  {fmt(r.cost)}
                  {r.extra && <span className="block text-[9px] font-black text-[#4dff6a]">EX</span>}
                </span>
                <span className="text-right font-bold" style={{ color: r.win > 0 ? "#f5b515" : "rgba(255,255,255,.55)" }}>
                  {fmt(r.win)}
                  {r.win > 0 && <span className="block text-[9px] text-white/45 font-normal">{r.mult}x</span>}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
