import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, History, Info, Settings, Volume2, VolumeX, X, Zap, RotateCw, Minus, Plus } from "lucide-react";

/* =====================================================================
   Money Coming – one-line number slot (3 number reels + 1 special reel)
   Original artwork drawn with CSS/SVG. Layout and rules follow the
   reference game: the numbers on the centre line are read left to right
   (blanks are skipped) and paid as points; the special reel on the right
   adds 2x / 5x / 10x, an All Respin, or a Lucky Wheel scatter.
   ===================================================================== */

type NumSym = "" | "0" | "00" | "1" | "5" | "10";
type SpSym = "" | "2x" | "5x" | "10x" | "re" | "sc";

const BET_STEPS = [1, 5, 10, 50, 100];
const DEFAULT_BET_IDX = 2;
const UNLOCK_10X = 10; // bet >= 10 unlocks the 10x symbol
const UNLOCK_RED = 50; // bet >= 50 upgrades green scatter -> red scatter (bigger wheel)
const MAX_MULT = 10100; // max payout multiplier of the bet

// reel weights (tuned for ~79-95% return depending on bet tier)
const R1: [NumSym, number][] = [["", 40], ["1", 14], ["5", 6], ["10", 2]]; // no 0 / 00 on the left reel
const RN: [NumSym, number][] = [["", 58], ["0", 8], ["00", 2], ["1", 12], ["5", 5], ["10", 0.8]];
const SP: [SpSym, number][] = [["", 70], ["2x", 12], ["5x", 4], ["10x", 1.2], ["re", 8], ["sc", 0.5]];

// Lucky Wheel prizes in points (points x bet / 100 = money)
const GREEN_WHEEL = [500, 3000, 1000, 8000, 1500, 5000, 2000, 10000];
const RED_WHEEL = [1000, 20000, 2000, 50000, 3000, 100000, 5000, 10000];
const WHEEL_W: Record<number, number> = { 500: 40, 1000: 40, 1500: 16, 2000: 16, 3000: 8, 5000: 4, 8000: 2, 10000: 0.7, 20000: 2, 50000: 0.7, 100000: 0.2 };
const RED_W: Record<number, number> = { 1000: 40, 2000: 28, 3000: 16, 5000: 8, 10000: 4, 20000: 2, 50000: 0.7, 100000: 0.2 };

const round2 = (n: number) => Math.round(n * 100) / 100;
const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtInt = (n: number) => (Number.isInteger(n) ? n.toLocaleString("en-US") : n.toLocaleString("en-US", { maximumFractionDigits: 2 }));

function pick<T>(list: [T, number][]): T {
  const tot = list.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * tot;
  for (const [v, w] of list) {
    r -= w;
    if (r <= 0) return v;
  }
  return list[list.length - 1]![0];
}
const randN = (first: boolean) => pick(first ? R1 : RN);
const readNumber = (row: NumSym[]) => {
  const s = row.join("");
  return s ? parseInt(s, 10) || 0 : 0;
};

type Spin = {
  id: string;
  left: NumSym[];
  sp: SpSym;
  value: number; // points read from the line
  mult: number;
  respin: NumSym[] | null;
  respinValue: number;
  wheelIdx: number; // -1 = no wheel
  wheelRed: boolean;
  wheelPts: number;
  win: number;
};

function makeSpin(bet: number): Spin {
  const left = [randN(true), randN(false), randN(false)];
  const value = readNumber(left);
  const sp = pick(SP);
  let mult = 1;
  if (sp === "2x") mult = 2;
  if (sp === "5x") mult = 5;
  if (sp === "10x" && bet >= UNLOCK_10X) mult = 10;
  let respin: NumSym[] | null = null;
  let respinValue = 0;
  if (sp === "re") {
    respin = [randN(true), randN(false), randN(false)];
    respinValue = readNumber(respin);
  }
  let wheelIdx = -1;
  let wheelPts = 0;
  const wheelRed = bet >= UNLOCK_RED;
  if (sp === "sc") {
    const wheel = wheelRed ? RED_WHEEL : GREEN_WHEEL;
    const wts = wheelRed ? RED_W : WHEEL_W;
    wheelPts = pick(wheel.map((v) => [v, wts[v] ?? 1] as [number, number]));
    wheelIdx = wheel.indexOf(wheelPts);
  }
  const pts = value * mult + respinValue + wheelPts;
  const win = round2(Math.min(pts * (bet / 100), bet * MAX_MULT));
  return { id: `MC${Date.now().toString().slice(-9)}${Math.floor(Math.random() * 90 + 10)}`, left, sp, value, mult, respin, respinValue, wheelIdx, wheelRed, wheelPts, win };
}

/* ------------------------------ artwork ------------------------------ */
const GOLD_TEXT: React.CSSProperties = {
  fontFamily: "Georgia, 'Times New Roman', serif",
  fontWeight: 900,
  background: "linear-gradient(180deg,#fff6c8 0%,#ffd64a 38%,#d48a0c 62%,#ffe58a 82%,#a85f00 100%)",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
  WebkitTextStroke: "1px #5b3002",
  filter: "drop-shadow(0 2px 1px rgba(0,0,0,.6))",
};

function NumGlyph({ s, h, dim }: { s: NumSym; h: number; dim?: boolean }) {
  if (!s) return null;
  return (
    <span style={{ ...GOLD_TEXT, fontSize: h * 0.82, lineHeight: 1, letterSpacing: "-0.04em", opacity: dim ? 0.35 : 1, transition: "opacity .3s" }}>{s}</span>
  );
}

function Badge({ s, h, locked, red, dim }: { s: SpSym; h: number; locked?: boolean; red?: boolean; dim?: boolean }) {
  if (!s) return null;
  const w = h * 1.25;
  const hh = h * 0.78;
  const style: React.CSSProperties = { width: w, height: hh, opacity: dim ? 0.35 : 1, filter: locked ? "grayscale(.85) brightness(.7)" : undefined, transition: "opacity .3s" };
  if (s === "sc") {
    const c = red ? ["#ff5a4a", "#b30f12", "#5a0005"] : ["#6ee26a", "#139a2c", "#04400f"];
    return (
      <div className="relative flex items-center justify-center" style={{ ...style, width: h * 0.95, height: h * 0.95 }}>
        <div className="absolute inset-0 rounded-full" style={{ background: `radial-gradient(circle at 40% 35%, ${c[0]}, ${c[1]} 55%, ${c[2]})`, boxShadow: "0 0 0 3px #ffd34a, 0 0 0 5px #7a4300, 0 3px 6px rgba(0,0,0,.6)" }} />
        <span className="absolute" style={{ top: "12%", ...GOLD_TEXT, fontSize: h * 0.26 }}>$</span>
        <span className="relative px-1 rounded-sm" style={{ marginTop: h * 0.18, fontFamily: "Impact, 'Arial Black', sans-serif", fontSize: h * 0.2, color: "#fff4c4", background: red ? "#7a0508" : "#0c5a1a", border: "1.5px solid #ffd34a", letterSpacing: ".02em", textShadow: "0 1px 0 #000" }}>SCATTER</span>
      </div>
    );
  }
  const map: Record<string, { bg: string; top?: string; mid: string; bot?: string }> = {
    "10x": { bg: "radial-gradient(ellipse at 50% 30%,#ff7fd6,#c4148f 60%,#5d0244)", mid: "10x", bot: "WIN" },
    "5x": { bg: "radial-gradient(ellipse at 50% 30%,#c48aff,#7420c9 60%,#33046a)", mid: "5x", bot: "WIN" },
    "2x": { bg: "radial-gradient(ellipse at 50% 30%,#7fe67a,#1d9a2a 60%,#064010)", mid: "2x", bot: "WIN" },
    re: { bg: "radial-gradient(ellipse at 50% 30%,#7fd0ff,#1567c9 60%,#06296a)", top: "WHEEL", mid: "ALL", bot: "RESPIN" },
  };
  const m = map[s]!;
  return (
    <div className="relative flex flex-col items-center justify-center rounded-[50%]" style={{ ...style, background: m.bg, boxShadow: "0 0 0 2.5px #ffd34a, 0 0 0 4px #7a4300, inset 0 3px 4px rgba(255,255,255,.45), inset 0 -4px 6px rgba(0,0,0,.45), 0 3px 6px rgba(0,0,0,.6)" }}>
      {m.top && <span style={{ ...GOLD_TEXT, fontSize: hh * 0.17, lineHeight: 1, fontFamily: "Impact, sans-serif", WebkitTextStroke: "0.5px #5b3002" }}>{m.top}</span>}
      <span style={{ ...GOLD_TEXT, fontSize: hh * (m.top ? 0.38 : 0.5), lineHeight: 0.95 }}>{m.mid}</span>
      {m.bot && <span style={{ fontFamily: "Impact, 'Arial Black', sans-serif", fontSize: hh * 0.17, lineHeight: 1, color: "#fff", textShadow: "0 1px 1px #000" }}>{m.bot}</span>}
      {locked && <span className="absolute -bottom-1 -right-1 text-[10px] bg-black/80 text-yellow-300 rounded px-1">🔒</span>}
    </div>
  );
}

function Wheel({ size, values, red, rot, spinning, bet, hiIdx }: { size: number; values: number[]; red: boolean; rot: number; spinning: boolean; bet: number; hiIdx: number }) {
  const n = values.length;
  const R = 100;
  const seg = (i: number) => {
    const a0 = ((i - 0.5) / n) * Math.PI * 2 - Math.PI / 2;
    const a1 = ((i + 0.5) / n) * Math.PI * 2 - Math.PI / 2;
    return `M0 0 L${Math.cos(a0) * R} ${Math.sin(a0) * R} A${R} ${R} 0 0 1 ${Math.cos(a1) * R} ${Math.sin(a1) * R} Z`;
  };
  const colors = red ? ["#f2c230", "#c4161c", "#f2c230", "#1e9a35"] : ["#1e9a35", "#f2c230", "#1e9a35", "#f2c230"];
  return (
    <div className="relative" style={{ width: size, height: size }}>
      {/* outer rim with lights */}
      <div className="absolute inset-0 rounded-full" style={{ background: "radial-gradient(circle,#d01d22 62%,#7a0408 70%,#ffd34a 71%,#a86400 74%,#ffe48a 76%,#6a3a00 79%)", boxShadow: "0 6px 18px rgba(0,0,0,.6)" }} />
      {Array.from({ length: 24 }).map((_, i) => {
        const a = (i / 24) * Math.PI * 2;
        const r = size * 0.445;
        return (
          <span key={i} className="absolute rounded-full" style={{ width: size * 0.024, height: size * 0.024, left: size / 2 + Math.cos(a) * r - size * 0.012, top: size / 2 + Math.sin(a) * r - size * 0.012, background: "#fff", boxShadow: "0 0 6px 2px rgba(255,240,180,.9)", animation: `mcBlink 1.2s ${(i % 2) * 0.6}s infinite` }} />
        );
      })}
      <svg viewBox="-100 -100 200 200" className="absolute" style={{ inset: size * 0.085, width: size * 0.83, height: size * 0.83, transform: `rotate(${rot}deg)`, transition: spinning ? "transform 5.2s cubic-bezier(.12,.6,.1,1)" : "none" }}>
        <defs>
          <radialGradient id="mcShade" cx="50%" cy="50%" r="50%">
            <stop offset="55%" stopColor="rgba(0,0,0,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,.35)" />
          </radialGradient>
        </defs>
        {values.map((v, i) => (
          <g key={i}>
            <path d={seg(i)} fill={colors[i % 4]} stroke="#8a5a00" strokeWidth="1.2" />
            {hiIdx === i && <path d={seg(i)} fill="rgba(255,255,255,.35)" style={{ animation: "mcBlink .5s infinite" }} />}
            <text transform={`rotate(${(i / n) * 360}) translate(0 -58) rotate(90)`} textAnchor="middle" dominantBaseline="middle" fontFamily="Georgia, serif" fontWeight="900" fontSize={String(fmtInt(round2((v * bet) / 100))).length > 6 ? 13 : 16} fill={colors[i % 4] === "#f2c230" ? "#145a1e" : "#fff2b0"} stroke={colors[i % 4] === "#f2c230" ? "none" : "#4a2a00"} strokeWidth="0.6">
              {fmtInt(round2((v * bet) / 100))}
            </text>
          </g>
        ))}
        <circle r="100" fill="url(#mcShade)" />
      </svg>
      {/* centre $ coin */}
      <div className="absolute rounded-full flex items-center justify-center" style={{ width: size * 0.2, height: size * 0.2, left: size * 0.4, top: size * 0.4, background: "radial-gradient(circle at 40% 35%,#ff6a5a,#c4161c 60%,#6a0005)", boxShadow: "0 0 0 4px #ffd34a, 0 0 0 6px #7a4300, 0 4px 8px rgba(0,0,0,.6)" }}>
        <span style={{ ...GOLD_TEXT, fontSize: size * 0.13 }}>$</span>
      </div>
      {/* pointer */}
      <div className="absolute left-1/2 -translate-x-1/2" style={{ top: -size * 0.02, width: size * 0.12, height: size * 0.11 }}>
        <svg viewBox="0 0 40 36" className="w-full h-full drop-shadow-[0_3px_3px_rgba(0,0,0,.6)]">
          <path d="M2 2 H38 L20 34 Z" fill="#c4161c" stroke="#ffd34a" strokeWidth="3" strokeLinejoin="round" />
          <text x="20" y="15" textAnchor="middle" fontSize="12" fontWeight="900" fill="#ffd34a">$</text>
        </svg>
      </div>
    </div>
  );
}

function Title({ w }: { w: number }) {
  return (
    <div className="relative text-center select-none" style={{ fontFamily: "'Brush Script MT', 'Segoe Script', cursive", fontStyle: "italic", fontWeight: 900, fontSize: w * 0.085, lineHeight: 1, color: "#ff2a1e", WebkitTextStroke: "1.5px #ffd84a", textShadow: "0 0 0 #000, 0 3px 0 #6a0a00, 0 5px 8px rgba(0,0,0,.8)", letterSpacing: ".01em" }}>
      Money Coming
    </div>
  );
}

/* --------------------------------------------------------------------- */
type HistRow = { id: string; time: number; bet: number; nums: string; sp: SpSym; win: number };

export default function SuperAceGame({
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
  const SET_KEY = `mc_settings_${phone}`;
  const HIST_KEY = `mc_hist_${phone}`;
  const saved = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(SET_KEY) || "{}") as { betIdx?: number; turbo?: boolean; sound?: boolean };
    } catch {
      return {};
    }
  }, [SET_KEY]);

  // sizing
  const [W, setW] = useState(() => Math.min(typeof window !== "undefined" ? window.innerWidth : 420, 480));
  useEffect(() => {
    const f = () => setW(Math.min(window.innerWidth, 480));
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  const CELL = Math.round(W * 0.15); // reel cell height
  const WIN_H = Math.round(CELL * 2.05); // visible reel window
  const center = (i: number) => WIN_H / 2 - CELL / 2 - i * CELL;

  const [started, setStarted] = useState(false);
  const [betIdx, setBetIdx] = useState(() => Math.min(BET_STEPS.length - 1, Math.max(0, saved.betIdx ?? DEFAULT_BET_IDX)));
  const [turbo, setTurbo] = useState(!!saved.turbo);
  const [sound, setSound] = useState(saved.sound !== false);
  const bet = BET_STEPS[betIdx]!;
  const red = bet >= UNLOCK_RED;

  // reel strips: 3 number reels + special reel
  const [strips, setStrips] = useState<NumSym[][]>(() => [
    ["5", "", "1"],
    ["10", "", "5"],
    ["0", "", "10"],
  ].map((s, i) => s.map((x) => (x === "" ? randN(i === 0) || "" : x)) as NumSym[]));
  const [spStrip, setSpStrip] = useState<SpSym[]>(["10x", "", "2x"]);
  const [moving, setMoving] = useState<boolean[]>([false, false, false, false]);
  const [durs, setDurs] = useState<number[]>([0, 0, 0, 0]);

  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Spin | null>(null);
  const [showWin, setShowWin] = useState(false);
  const [winShown, setWinShown] = useState(0);
  const [banner, setBanner] = useState<string | null>(null);
  const [wheelRot, setWheelRot] = useState(0);
  const [wheelSpin, setWheelSpin] = useState(false);
  const [wheelHi, setWheelHi] = useState(-1);
  const [wheelFocus, setWheelFocus] = useState(false);
  const [bigWin, setBigWin] = useState<{ label: string; amount: number } | null>(null);
  const [bigShown, setBigShown] = useState(0);
  const [autoLeft, setAutoLeft] = useState(0);
  const [autoOpen, setAutoOpen] = useState(false);
  const [betOpen, setBetOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState<null | "rules" | "history">(null);
  const [toast, setToast] = useState<string | null>(null);
  const [hist, setHist] = useState<HistRow[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(HIST_KEY) || "[]") as HistRow[];
    } catch {
      return [];
    }
  });

  const balRef = useRef(balance);
  balRef.current = balance;
  const cb = useRef({ onAdjustBalance, onRecordBet, onSettleBet, onToast });
  cb.current = { onAdjustBalance, onRecordBet, onSettleBet, onToast };
  const pending = useRef<{ spin: Spin; betId: string; bet: number } | null>(null);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(fn, ms);
    timers.current.push(t);
  };

  useEffect(() => {
    try {
      localStorage.setItem(SET_KEY, JSON.stringify({ betIdx, turbo, sound }));
    } catch {}
  }, [SET_KEY, betIdx, turbo, sound]);
  useEffect(() => {
    try {
      localStorage.setItem(HIST_KEY, JSON.stringify(hist.slice(0, 200)));
    } catch {}
  }, [HIST_KEY, hist]);

  const flash = useCallback((m: string) => {
    setToast(m);
    window.setTimeout(() => setToast((t) => (t === m ? null : t)), 1600);
  }, []);

  // pay out (also runs if the player leaves mid-spin)
  const settle = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    if (p.spin.win > 0) cb.current.onAdjustBalance(p.spin.win);
    cb.current.onSettleBet?.(p.betId, p.spin.win > 0, p.spin.win);
    setHist((h) => [{ id: p.spin.id, time: Date.now(), bet: p.bet, nums: p.spin.left.map((x) => x || "–").join(" | ") + (p.spin.respin ? `  ⟳ ${p.spin.respin.map((x) => x || "–").join(" | ")}` : ""), sp: p.spin.sp, win: p.spin.win }, ...h].slice(0, 200));
  }, []);
  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      settle();
    },
    [settle],
  );

  // spin a set of reels so they land on `target`
  const rollReels = (target: NumSym[], spTarget: SpSym | null, k: number) => {
    const base = turbo ? 0.9 : 1.6;
    const d = [base * k, (base + 0.35) * k, (base + 0.7) * k, (base + 1.05) * k];
    setMoving([false, false, false, false]);
    setStrips((old) =>
      old.map((s, r) => {
        const len = s.length;
        const keep = [s[len - 3]!, s[len - 2]!, s[len - 1]!];
        const filler = Array.from({ length: (turbo ? 10 : 16) + r * 4 }, (_, j) => (j % 2 ? "" : randN(r === 0) || (r === 0 ? "1" : "5"))) as NumSym[];
        const tgt = target[r]!;
        // neighbours of the result cell: number above/below a blank, blank around a number
        const above: NumSym = tgt === "" ? randN(r === 0) || "1" : "";
        const below: NumSym = tgt === "" ? randN(r === 0) || "5" : "";
        return [...keep, ...filler, above, tgt, below];
      }),
    );
    if (spTarget !== null) {
      setSpStrip((s) => {
        const len = s.length;
        const keep = [s[len - 3]!, s[len - 2]!, s[len - 1]!];
        const opts: SpSym[] = ["2x", "5x", "10x", "re", "sc"];
        const filler = Array.from({ length: turbo ? 14 : 22 }, (_, j) => (j % 2 ? "" : opts[Math.floor(Math.random() * opts.length)]!)) as SpSym[];
        const above: SpSym = spTarget === "" ? opts[Math.floor(Math.random() * 4)]! : "";
        const below: SpSym = spTarget === "" ? opts[Math.floor(Math.random() * 4)]! : "";
        return [...keep, ...filler, above, spTarget, below];
      });
    }
    setDurs(spTarget !== null ? d : [d[0]!, d[1]!, d[2]!, 0]);
    requestAnimationFrame(() => requestAnimationFrame(() => setMoving([true, true, true, spTarget !== null])));
    return (spTarget !== null ? d[3]! : d[2]!) * 1000;
  };

  const finish = (spin: Spin) => {
    setShowWin(true);
    if (spin.win > 0) {
      const steps = 24;
      for (let i = 1; i <= steps; i++) later(() => setWinShown(round2((spin.win * i) / steps)), i * 35);
      const x = spin.win / bet;
      if (x >= 10) {
        const label = x >= 100 ? "SUPER WIN" : x >= 40 ? "MEGA WIN" : "BIG WIN";
        later(() => {
          setBigWin({ label, amount: spin.win });
          for (let i = 1; i <= 40; i++) later(() => setBigShown(round2((spin.win * i) / 40)), i * 45);
        }, 500);
      }
    }
    settle();
    later(() => setBusy(false), 450);
  };

  const doSpin = useCallback(() => {
    if (busy || bigWin) return false;
    if (balRef.current < bet) {
      cb.current.onToast?.("Insufficient balance", "error");
      flash("Insufficient balance");
      setAutoLeft(0);
      return false;
    }
    const spin = makeSpin(bet);
    cb.current.onAdjustBalance(-bet);
    const betId = (cb.current.onRecordBet?.(bet, { round: spin.id, pick: `Money Coming · bet ${fmt(bet)}` }) as string) || spin.id;
    pending.current = { spin, betId, bet };

    setBusy(true);
    setResult(null);
    setShowWin(false);
    setWinShown(0);
    setBanner(null);
    setWheelHi(-1);
    setResult(spin);

    const k = 1;
    const t1 = rollReels(spin.left, spin.sp, k);
    later(() => {
      setMoving([false, false, false, false]);
      if (spin.sp === "re" && spin.respin) {
        // show the first win, then respin the three number reels
        setShowWin(true);
        setBanner("WHEEL ALL RESPIN");
        if (spin.value > 0) setWinShown(round2((spin.value * bet) / 100));
        later(() => {
          setBanner(null);
          setShowWin(false);
          const t2 = rollReels(spin.respin!, null, turbo ? 0.8 : 1);
          later(() => {
            setMoving([false, false, false, false]);
            setStrips((s) => s); // keep
            finish(spin);
          }, t2 + 120);
        }, turbo ? 900 : 1500);
      } else if (spin.sp === "sc") {
        setShowWin(true);
        if (spin.value > 0) setWinShown(round2((spin.value * bet) / 100));
        setBanner("LUCKY WHEEL");
        later(() => {
          setBanner(null);
          setWheelFocus(true);
          const n = (spin.wheelRed ? RED_WHEEL : GREEN_WHEEL).length;
          setWheelSpin(true);
          setWheelRot((r) => {
            const cur = ((r % 360) + 360) % 360;
            const want = (360 - (spin.wheelIdx / n) * 360) % 360;
            return r + (360 - cur) + want + 360 * 5;
          });
          later(() => {
            setWheelSpin(false);
            setWheelHi(spin.wheelIdx);
            later(() => {
              setWheelFocus(false);
              finish(spin);
            }, 1200);
          }, 5300);
        }, 1200);
      } else {
        finish(spin);
      }
    }, t1 + 120);
    return true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, bigWin, bet, turbo, flash]);

  // auto spin loop
  useEffect(() => {
    if (autoLeft <= 0 || busy || bigWin || !started) return;
    const t = window.setTimeout(() => {
      if (doSpin()) setAutoLeft((n) => n - 1);
    }, 600);
    return () => window.clearTimeout(t);
  }, [autoLeft, busy, bigWin, started, doSpin]);

  // close big win
  useEffect(() => {
    if (!bigWin) return;
    const t = window.setTimeout(() => setBigWin(null), 4200);
    return () => window.clearTimeout(t);
  }, [bigWin]);

  const winRow = result && showWin && !busy ? result : null;
  const shownLeft = result ? (result.respin && !moving[0] && showWin && !banner ? result.respin : result.left) : null;
  void shownLeft;

  const lineHit = !!winRow && winRow.win > 0;

  /* ------------------------------ render ------------------------------ */
  const btnRound = (sz: number): React.CSSProperties => ({
    width: sz,
    height: sz,
    borderRadius: "50%",
    background: "radial-gradient(circle at 40% 30%,#ffd98a,#d48a1a 55%,#7a4300)",
    boxShadow: "0 0 0 2px #5a2f00, 0 3px 6px rgba(0,0,0,.6), inset 0 2px 2px rgba(255,255,255,.5)",
  });

  return (
    <div className="fixed inset-0 z-[80] flex justify-center bg-black">
      <style>{`
        @keyframes mcBlink { 0%,100%{opacity:1} 50%{opacity:.25} }
        @keyframes mcPulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.06)} }
        @keyframes mcPop { 0%{transform:scale(.3);opacity:0} 60%{transform:scale(1.12);opacity:1} 100%{transform:scale(1)} }
        @keyframes mcCoin { 0%{transform:translateY(-20vh) rotate(0)} 100%{transform:translateY(110vh) rotate(720deg)} }
        @keyframes mcShine { 0%{transform:translateX(-150%) skewX(-20deg)} 100%{transform:translateX(250%) skewX(-20deg)} }
        @keyframes mcGlow { 0%,100%{box-shadow:0 0 6px 2px rgba(255,220,80,.6)} 50%{box-shadow:0 0 16px 6px rgba(255,230,120,.95)} }
      `}</style>
      <div
        className="relative h-full overflow-hidden select-none"
        style={{
          width: W,
          background:
            "radial-gradient(ellipse at 50% 35%, rgba(255,120,60,.25), transparent 60%), repeating-linear-gradient(0deg, rgba(0,0,0,.28) 0 2px, transparent 2px 9px), repeating-linear-gradient(90deg, rgba(0,0,0,.28) 0 2px, transparent 2px 9px), linear-gradient(180deg,#8a2a12,#6a1a0a 60%,#3a0a04)",
        }}
      >
        {/* side tab (settings) */}
        <button onClick={() => setMenu(true)} className="absolute left-0 z-20 flex items-center justify-center" style={{ top: "14%", width: 34, height: 60, borderRadius: "0 14px 14px 0", background: "linear-gradient(180deg,#5a3418,#2a1406)", boxShadow: "0 0 0 2px #c58a2a, 0 3px 6px rgba(0,0,0,.6)" }} aria-label="Menu">
          <Settings size={20} color="#f5d38a" />
        </button>

        {/* wheel cabinet */}
        <div className="absolute left-1/2 -translate-x-1/2" style={{ top: "8.5%", width: W * 0.86 }}>
          <div className="relative" style={{ height: W * 0.86 }}>
            {/* arch */}
            <div className="absolute inset-x-0 bottom-0" style={{ top: W * 0.02, borderRadius: `${W * 0.43}px ${W * 0.43}px 0 0`, background: "linear-gradient(180deg,#ffe28a,#c98a1c 40%,#7a4a00)", padding: 6 }}>
              <div className="w-full h-full" style={{ borderRadius: `${W * 0.41}px ${W * 0.41}px 0 0`, background: "radial-gradient(circle at 50% 100%, #3fbf4a, #15702a 55%, #0a3d14), repeating-linear-gradient(45deg, rgba(0,0,0,.15) 0 2px, transparent 2px 22px), repeating-linear-gradient(-45deg, rgba(0,0,0,.15) 0 2px, transparent 2px 22px)", backgroundBlendMode: "multiply", boxShadow: "inset 0 0 24px rgba(0,0,0,.7)" }} />
            </div>
            <div className="absolute left-1/2" style={{ top: W * 0.035, transform: `translateX(-50%) scale(${wheelFocus ? 1.04 : 1})`, transition: "transform .5s" }}>
              <Wheel size={W * 0.76} values={red ? RED_WHEEL : GREEN_WHEEL} red={red} rot={wheelRot} spinning={wheelSpin} bet={bet} hiIdx={wheelHi} />
            </div>
          </div>
        </div>

        {/* title + info bars */}
        <div className="absolute inset-x-0" style={{ top: `calc(8.5% + ${W * 0.8}px)` }}>
          <Title w={W} />
          <div className="mx-auto mt-1" style={{ width: W * 0.98, background: "linear-gradient(180deg,#7a2a0a,#4a1404)", border: "2px solid #c58a2a", borderRadius: 6, padding: "4px 6px", boxShadow: "inset 0 0 10px rgba(0,0,0,.6)" }}>
            {[
              { k: "red", on: red, need: UNLOCK_RED, el: (
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block" style={{ transform: "scale(.55)", margin: "-12px -8px" }}><Badge s="sc" h={W * 0.1} /></span>
                  <span style={{ color: "#ffd34a" }}>➜</span>
                  <span className="inline-block" style={{ transform: "scale(.55)", margin: "-12px -8px" }}><Badge s="sc" h={W * 0.1} red /></span>
                </span>
              ) },
              { k: "10x", on: bet >= UNLOCK_10X, need: UNLOCK_10X, el: (
                <span className="inline-flex items-center gap-1"><span style={{ color: "#fff1c0" }}>unlock</span><span className="inline-block" style={{ transform: "scale(.5)", margin: "-12px -12px" }}><Badge s="10x" h={W * 0.1} /></span></span>
              ) },
            ].map((r) => (
              <div key={r.k} className="flex items-center justify-center gap-2 my-[3px] rounded-full" style={{ height: W * 0.075, background: r.on ? "linear-gradient(180deg,#ffe9a8,#e8b04a 50%,#b07418)" : "linear-gradient(180deg,#8a5a2a,#5a3410)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.5), 0 1px 2px rgba(0,0,0,.6)", fontFamily: "Georgia, serif", fontWeight: 900, fontSize: W * 0.045 }}>
                <span style={{ color: r.on ? "#3a2000" : "#f0d8a8" }}>Bet</span>
                <span style={{ ...GOLD_TEXT, fontSize: W * 0.05 }}>{r.need}</span>
                {r.el}
                {r.on && <span className="text-[10px] font-sans font-bold text-green-900 bg-green-300/80 rounded px-1">ON</span>}
              </div>
            ))}
          </div>

          {/* reels */}
          <div className="relative mx-auto mt-1" style={{ width: W, height: WIN_H + 12, background: "linear-gradient(180deg,#ffe28a,#b07418 50%,#ffe28a)", padding: "6px 4px" }}>
            <div className="relative flex h-full gap-[3px]">
              {[0, 1, 2].map((r) => (
                <div key={r} className="relative overflow-hidden" style={{ flex: 1, height: WIN_H, borderRadius: 4, background: "linear-gradient(180deg,#0a4a14 0%,#2fb042 22%,#7de38a 48%,#2fb042 74%,#0a4a14 100%)", boxShadow: "inset 0 0 0 2px #0a3a10" }}>
                  <div style={{ transform: `translateY(${center(moving[r] ? strips[r]!.length - 2 : 1)}px)`, transition: moving[r] ? `transform ${durs[r]}s cubic-bezier(.3,.05,.25,1.04)` : "none", filter: moving[r] && busy ? "blur(.4px)" : undefined }}>
                    {(moving[r] ? strips[r]! : strips[r]!.slice(-3)).map((s, i) => (
                      <div key={i} className="flex items-center justify-center" style={{ height: CELL }}>
                        <NumGlyph s={s} h={CELL} dim={!!winRow && !lineHit && !moving[r]} />
                      </div>
                    ))}
                  </div>
                  {/* cylinder shading */}
                  <div className="absolute inset-0 pointer-events-none" style={{ background: "linear-gradient(180deg,rgba(0,0,0,.55),transparent 28%,transparent 72%,rgba(0,0,0,.55))" }} />
                </div>
              ))}
              {/* special reel */}
              <div className="relative overflow-hidden" style={{ flex: 1.15, height: WIN_H, borderRadius: 4, background: "linear-gradient(180deg,#8a6a20 0%,#e8cf7a 25%,#fff3c4 50%,#e8cf7a 75%,#8a6a20 100%)", boxShadow: "inset 0 0 0 2px #6a4a00, -3px 0 0 #ffd34a" }}>
                <div style={{ transform: `translateY(${center(moving[3] ? spStrip.length - 2 : 1)}px)`, transition: moving[3] ? `transform ${durs[3]}s cubic-bezier(.3,.05,.25,1.04)` : "none" }}>
                  {(moving[3] ? spStrip : spStrip.slice(-3)).map((s, i) => (
                    <div key={i} className="flex items-center justify-center" style={{ height: CELL }}>
                      <Badge s={s} h={CELL} red={red} locked={s === "10x" && bet < UNLOCK_10X} />
                    </div>
                  ))}
                </div>
                <div className="absolute inset-0 pointer-events-none" style={{ background: "linear-gradient(180deg,rgba(0,0,0,.45),transparent 28%,transparent 72%,rgba(0,0,0,.45))" }} />
              </div>
            </div>
            {/* pay line */}
            <div className="absolute left-0 right-0 pointer-events-none" style={{ top: 6 + WIN_H / 2 - CELL / 2, height: CELL, border: lineHit ? "3px solid #ffe36a" : "2px solid rgba(255,227,106,.35)", borderRadius: 6, animation: lineHit ? "mcGlow 1s infinite" : undefined }} />
            {banner && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="px-5 py-2 rounded-xl" style={{ background: "linear-gradient(180deg,#c4161c,#6a0005)", border: "3px solid #ffd34a", animation: "mcPop .5s ease-out both", boxShadow: "0 6px 18px rgba(0,0,0,.7)" }}>
                  <span style={{ ...GOLD_TEXT, fontSize: W * 0.065, fontFamily: "Impact, 'Arial Black', sans-serif" }}>{banner}</span>
                </div>
              </div>
            )}
          </div>

          {/* win display */}
          <div className="flex items-center justify-center gap-6" style={{ marginTop: W * 0.045 }}>
            <span style={{ fontFamily: "Georgia, serif", fontWeight: 900, fontSize: W * 0.045, color: "#ffcf4a", textShadow: "0 2px 2px #000" }}>WIN</span>
            <span style={{ fontWeight: 800, fontSize: W * 0.045, color: winShown > 0 ? "#fff36a" : "#fff", textShadow: "0 2px 2px #000", animation: winShown > 0 && !busy ? "mcPulse 1s infinite" : undefined, minWidth: W * 0.25 }}>{fmt(winShown)}</span>
          </div>
        </div>

        {/* bottom controls */}
        <div className="absolute inset-x-0 bottom-0" style={{ height: W * 0.36 }}>
          <div className="absolute flex items-end justify-around" style={{ left: 0, right: 0, top: 0 }}>
            <button disabled={busy || autoLeft > 0} onClick={() => setBetOpen(true)} className="flex flex-col items-center disabled:opacity-60" style={{ width: W * 0.2 }}>
              <span className="flex items-center justify-center" style={btnRound(W * 0.1)}>
                <span style={{ fontSize: W * 0.05 }}>🪙</span>
              </span>
              <span className="text-white mt-1" style={{ fontSize: W * 0.03, textShadow: "0 1px 1px #000" }}>Bet {bet}</span>
            </button>
            <button
              onClick={() => {
                if (autoLeft > 0) return setAutoLeft(0);
                doSpin();
              }}
              disabled={busy && autoLeft === 0}
              className="relative flex items-center justify-center"
              style={{ width: W * 0.21, height: W * 0.21, borderRadius: "50%", background: "radial-gradient(circle at 45% 35%,#b8ff8a,#38c22a 45%,#0f6a10 80%)", boxShadow: "0 0 0 4px #ffd34a, 0 0 0 7px #7a4300, 0 6px 12px rgba(0,0,0,.7), inset 0 4px 6px rgba(255,255,255,.55)", opacity: busy && autoLeft === 0 ? 0.75 : 1 }}
              aria-label="Spin"
            >
              {autoLeft > 0 ? (
                <span className="flex flex-col items-center leading-none">
                  <span style={{ ...GOLD_TEXT, fontSize: W * 0.06 }}>{autoLeft}</span>
                  <span className="text-white font-bold" style={{ fontSize: W * 0.025 }}>STOP</span>
                </span>
              ) : (
                <span style={{ ...GOLD_TEXT, fontSize: W * 0.07, fontFamily: "Impact, 'Arial Black', sans-serif", letterSpacing: ".02em" }}>{busy ? "···" : "SPIN"}</span>
              )}
            </button>
            <div className="flex items-end gap-2" style={{ width: W * 0.28 }}>
              <button disabled={busy && autoLeft === 0} onClick={() => (autoLeft > 0 ? setAutoLeft(0) : setAutoOpen(true))} className="flex flex-col items-center">
                <span className="flex items-center justify-center" style={btnRound(W * 0.1)}>
                  <RotateCw size={W * 0.05} color="#5a2f00" strokeWidth={3} />
                </span>
              </button>
              <button onClick={() => setTurbo((t) => !t)} className="flex flex-col items-center">
                <span className="flex items-center justify-center" style={{ ...btnRound(W * 0.1), background: turbo ? "radial-gradient(circle at 40% 30%,#fff3a8,#ffb81a 55%,#a85f00)" : "radial-gradient(circle at 40% 30%,#c9a26a,#7a5a2a 55%,#3a2410)" }}>
                  <Zap size={W * 0.05} color={turbo ? "#5a2f00" : "#e8d2a0"} fill={turbo ? "#5a2f00" : "none"} />
                </span>
              </button>
            </div>
          </div>
          <div className="absolute inset-x-0 text-center" style={{ bottom: W * 0.06, fontWeight: 800, fontSize: W * 0.04, textShadow: "0 2px 2px #000" }}>
            <span style={{ color: "#ffcf4a" }}>Balance </span>
            <span className="text-white">{fmt(balance)}</span>
          </div>
          <div className="absolute inset-x-0 bottom-0 flex justify-between px-2 text-[10px] text-white/60 bg-black/50 py-[2px]">
            <span>{turbo ? "Turbo on" : "Tap ⚡ for turbo spin"}</span>
            <span>{result ? `Round ${result.id}` : "Money Coming"}</span>
          </div>
        </div>

        {/* bet selector */}
        {betOpen && (
          <div className="absolute inset-0 z-40 flex items-end bg-black/60" onClick={() => setBetOpen(false)}>
            <div className="w-full rounded-t-2xl p-4 pb-6" style={{ background: "linear-gradient(180deg,#5a1a08,#2a0a02)", borderTop: "3px solid #ffd34a" }} onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-3">
                <span style={{ ...GOLD_TEXT, fontSize: 22 }}>Bet</span>
                <button onClick={() => setBetOpen(false)}><X color="#ffd34a" /></button>
              </div>
              <div className="flex items-center justify-center gap-4 mb-4">
                <button onClick={() => setBetIdx((i) => Math.max(0, i - 1))} className="rounded-full p-2 bg-black/40 border border-yellow-500"><Minus color="#ffd34a" /></button>
                <span className="text-3xl font-black text-yellow-300 w-24 text-center">{bet}</span>
                <button onClick={() => setBetIdx((i) => Math.min(BET_STEPS.length - 1, i + 1))} className="rounded-full p-2 bg-black/40 border border-yellow-500"><Plus color="#ffd34a" /></button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {BET_STEPS.map((b, i) => (
                  <button key={b} onClick={() => { setBetIdx(i); setBetOpen(false); }} className="py-2 rounded-lg font-black" style={{ background: i === betIdx ? "linear-gradient(180deg,#ffe9a8,#d49a2a)" : "rgba(0,0,0,.4)", color: i === betIdx ? "#3a2000" : "#ffd34a", border: "1.5px solid #c58a2a" }}>{b}</button>
                ))}
              </div>
              <p className="text-[11px] text-yellow-100/70 mt-3 text-center">Bet {UNLOCK_10X}+ unlocks 10x · Bet {UNLOCK_RED}+ upgrades the Lucky Wheel</p>
            </div>
          </div>
        )}

        {/* auto spin */}
        {autoOpen && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60" onClick={() => setAutoOpen(false)}>
            <div className="w-[80%] rounded-2xl p-4" style={{ background: "linear-gradient(180deg,#5a1a08,#2a0a02)", border: "3px solid #ffd34a" }} onClick={(e) => e.stopPropagation()}>
              <div className="text-center mb-3" style={{ ...GOLD_TEXT, fontSize: 22 }}>Auto Spin</div>
              <div className="grid grid-cols-3 gap-2">
                {[10, 20, 50, 100, 200, 500].map((n) => (
                  <button key={n} onClick={() => { setAutoOpen(false); setAutoLeft(n); }} className="py-3 rounded-lg font-black text-yellow-300 bg-black/40 border border-yellow-600">{n}</button>
                ))}
              </div>
              <button onClick={() => setAutoOpen(false)} className="w-full mt-3 py-2 rounded-lg text-white/80 bg-black/40">Cancel</button>
            </div>
          </div>
        )}

        {/* side menu */}
        {menu && (
          <div className="absolute inset-0 z-40 bg-black/50" onClick={() => setMenu(false)}>
            <div className="absolute left-0 top-0 bottom-0 flex flex-col items-center gap-4 pt-4" style={{ width: 64, background: "rgba(20,20,30,.92)" }} onClick={(e) => e.stopPropagation()}>
              <button onClick={() => { setMenu(false); onClose(); }} className="rounded-full p-2 bg-white/10" aria-label="Exit"><ChevronLeft color="#f5d38a" /></button>
              <button onClick={() => { setMenu(false); setPanel("rules"); }} className="rounded-full p-2 bg-white/10" aria-label="Rules"><Info color="#f5d38a" /></button>
              <button onClick={() => { setMenu(false); setPanel("history"); }} className="rounded-full p-2 bg-white/10" aria-label="History"><History color="#f5d38a" /></button>
              <button onClick={() => setSound((s) => !s)} className="rounded-full p-2 bg-white/10" aria-label="Sound">{sound ? <Volume2 color="#f5d38a" /> : <VolumeX color="#f5d38a" />}</button>
            </div>
          </div>
        )}

        {/* rules / history */}
        {panel && (
          <div className="absolute inset-0 z-50 flex flex-col bg-black text-white">
            <div className="flex items-center justify-between px-3 py-3" style={{ background: "#1c1f2e" }}>
              <button onClick={() => setPanel(null)}><ChevronLeft color="#ccc" /></button>
              <span className="font-bold text-[#f0c27a]">{panel === "rules" ? "Money Coming" : "Bet History"}</span>
              <span className="w-6" />
            </div>
            <div className="flex-1 overflow-y-auto p-4 text-sm leading-relaxed">
              {panel === "rules" ? (
                <div className="space-y-5">
                  <section>
                    <h3 className="text-center text-xl font-bold text-orange-400 mb-2">Special Wheel</h3>
                    <p><span className="text-yellow-300">The special reel does not need a line win.</span> The effect of the symbol it lands on is given for the round.</p>
                    <div className="border border-red-600 rounded-lg p-3 mt-3 flex flex-col items-center gap-2">
                      <div className="flex gap-2"><Badge s="10x" h={56} /><Badge s="5x" h={56} /><Badge s="2x" h={56} /></div>
                      <p className="text-center">The winnings on the left are multiplied by the symbol.</p>
                    </div>
                    <div className="border border-red-600 rounded-lg p-3 mt-3 flex flex-col items-center gap-2">
                      <Badge s="re" h={56} />
                      <p className="text-center">Free respin for all the reels on the left.</p>
                    </div>
                    <div className="border border-red-600 rounded-lg p-3 mt-3 flex flex-col items-center gap-2">
                      <div className="flex gap-3"><Badge s="sc" h={60} /><Badge s="sc" h={60} red /></div>
                      <p className="text-center">Win a spin of the Lucky Wheel. You always win a prize on the Lucky Wheel.</p>
                    </div>
                  </section>
                  <section>
                    <h3 className="text-center text-xl font-bold text-orange-400 mb-2">Wheel Symbols</h3>
                    <div className="space-y-1">
                      {(["10", "00", "5", "1", "0"] as NumSym[]).map((s) => (
                        <div key={s} className="border border-white/70 rounded flex justify-center py-1"><NumGlyph s={s} h={52} /></div>
                      ))}
                    </div>
                  </section>
                  <section>
                    <h3 className="text-center text-xl font-bold text-orange-400 mb-2">Game Rules</h3>
                    <ol className="list-decimal pl-5 space-y-1">
                      <li>The numbers on the centre line are read from left to right and make the winning points.</li>
                      <li>Blank spaces do not affect the number sequence.</li>
                      <li>Points × bet ÷ 100 = winnings. Example at bet 100: 5 | 00 | 1 = 5001 points = 5,001.00.</li>
                      <li>0 and 00 never appear on the left-most reel.</li>
                      <li>Bet {UNLOCK_10X} or more unlocks the 10x symbol. Bet {UNLOCK_RED} or more upgrades the green Scatter to the red Scatter with a bigger Lucky Wheel.</li>
                      <li>When a respin is triggered, the prize can be won again.</li>
                      <li>Maximum payout multiplier: {MAX_MULT.toLocaleString()}x. Bet range: {BET_STEPS[0]} – {BET_STEPS[BET_STEPS.length - 1]}.</li>
                    </ol>
                  </section>
                </div>
              ) : hist.length === 0 ? (
                <p className="text-center text-white/60 mt-10">No spins yet.</p>
              ) : (
                <div className="space-y-2">
                  {hist.map((h) => (
                    <div key={h.id + h.time} className="rounded-lg bg-white/5 border border-white/10 p-2">
                      <div className="flex justify-between text-[11px] text-white/50"><span>{h.id}</span><span>{new Date(h.time).toLocaleString()}</span></div>
                      <div className="flex justify-between mt-1">
                        <span>Bet {fmt(h.bet)}</span>
                        <span className="text-white/80">{h.nums}{h.sp ? ` · ${h.sp === "re" ? "Respin" : h.sp === "sc" ? "Scatter" : h.sp}` : ""}</span>
                        <span className={h.win > 0 ? "text-green-400 font-bold" : "text-white/50"}>{h.win > 0 ? `+${fmt(h.win)}` : "0.00"}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* big win */}
        {bigWin && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 overflow-hidden" onClick={() => setBigWin(null)}>
            {Array.from({ length: 18 }).map((_, i) => (
              <span key={i} className="absolute top-0" style={{ left: `${(i * 37) % 100}%`, fontSize: 26, animation: `mcCoin ${1.6 + (i % 5) * 0.3}s ${(i % 7) * 0.2}s linear infinite` }}>🪙</span>
            ))}
            <div className="relative flex flex-col items-center" style={{ animation: "mcPop .6s ease-out both" }}>
              <span style={{ ...GOLD_TEXT, fontSize: W * 0.14, fontFamily: "Impact, 'Arial Black', sans-serif", filter: "drop-shadow(0 0 14px rgba(255,200,40,.8))" }}>{bigWin.label}</span>
              <span className="mt-2 px-6 py-2 rounded-full" style={{ background: "linear-gradient(180deg,#c4161c,#6a0005)", border: "3px solid #ffd34a", ...{} }}>
                <span style={{ ...GOLD_TEXT, fontSize: W * 0.09 }}>{fmt(bigShown)}</span>
              </span>
            </div>
          </div>
        )}

        {toast && <div className="absolute left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-black/85 text-white text-sm" style={{ top: "45%" }}>{toast}</div>}

        {!started && <McLoader W={W} onContinue={() => setStarted(true)} lowBalance={balance < BET_STEPS[0]!} onDeposit={onDeposit} />}
      </div>
    </div>
  );
}

/* ---------------- JILI intro + JILI-style loading screen ---------------- */
function JiliWord({ size }: { size: number }) {
  return (
    <span style={{ fontFamily: "'Rockwell Extra Bold', 'Rockwell', 'Cooper Black', Georgia, 'Times New Roman', serif", fontWeight: 900, fontSize: size, lineHeight: 1, letterSpacing: ".02em", background: "linear-gradient(180deg,#fff6c0 0%,#ffd23a 30%,#f5b000 55%,#ffe27a 70%,#d98a00 100%)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", WebkitTextStroke: `${Math.max(1, size * 0.02)}px #7a2400`, filter: `drop-shadow(0 ${size * 0.03}px 0 #5a1600) drop-shadow(0 0 ${size * 0.12}px rgba(255,170,30,.35))` }}>JILI</span>
  );
}

function Chili({ on, s }: { on: boolean; s: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" style={{ transform: "rotate(-25deg)" }}>
      <path d="M15 4c1-1.5 3-2 4-1" stroke={on ? "#3fae2a" : "rgba(255,255,255,.25)"} strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M14 5c3 0 5 2 5 5 0 6-7 11-14 11-1.5 0-2-1 0-1.6C10 18 12 13 12 9c0-2 .8-4 2-4z" fill={on ? "#e8261a" : "none"} stroke={on ? "#8a0a00" : "rgba(255,255,255,.3)"} strokeWidth="1.2" />
      {on && <path d="M14 8c1.5 0 2.5 1 2.5 2.5" stroke="rgba(255,255,255,.6)" strokeWidth="1.2" fill="none" strokeLinecap="round" />}
    </svg>
  );
}

const MC_SLIDES = [
  { big: "10000x", text: "Win up to 10,000x your bet" },
  { big: "BET UP", text: "Bet 10+ to unlock the 10x symbol" },
  { big: "2x · 5x · 10x", text: "The special reel multiplies your win" },
  { big: "ALL RESPIN", text: "Respin all number reels for free" },
  { big: "SCATTER", text: "Land a scatter to spin the Lucky Wheel" },
  { big: "RED WHEEL", text: "Bet 50+ for the bigger red wheel" },
];

function McLoader({ W, onContinue, lowBalance, onDeposit }: { W: number; onContinue: () => void; lowBalance: boolean; onDeposit?: () => void }) {
  const [phase, setPhase] = useState<"jili" | "load" | "ready">("jili");
  const [pct, setPct] = useState(0);
  const [slide, setSlide] = useState(0);
  const [noShow, setNoShow] = useState(false);
  useEffect(() => {
    if (phase !== "jili") return;
    const t = setTimeout(() => setPhase("load"), 2800);
    return () => clearTimeout(t);
  }, [phase]);
  useEffect(() => {
    if (phase !== "load") return;
    const total = 5000 + Math.random() * 2000;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / total);
      const eased = t < 1 ? t - Math.sin(t * Math.PI * 6) * 0.018 : 1;
      setPct(Math.max(0, Math.min(100, Math.floor(eased * 100))));
      if (t < 1) raf = requestAnimationFrame(tick);
      else setTimeout(() => setPhase("ready"), 300);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);
  useEffect(() => {
    if (phase === "jili") return;
    const t = setInterval(() => setSlide((x) => (x + 1) % MC_SLIDES.length), 2500);
    return () => clearInterval(t);
  }, [phase]);
  const cur = MC_SLIDES[slide]!;

  return (
    <div className="absolute inset-0 z-[90] overflow-hidden select-none" style={{ background: "#000" }}>
      <style>{`
        @keyframes jiliIn { 0% { opacity:0; transform: scale(.85) } 100% { opacity:1; transform: scale(1) } }
        @keyframes jiliShine { 0% { transform: translateX(-180%) skewX(-20deg) } 100% { transform: translateX(320%) skewX(-20deg) } }
        @keyframes jiliLine { from { transform: scaleX(0) } to { transform: scaleX(1) } }
        @keyframes jiliOut { 0%,88% { opacity:1 } 100% { opacity:0 } }
        @keyframes mcLoadIn { from { opacity:0 } to { opacity:1 } }
        @keyframes mcSlideIn { from { opacity:0; transform: translateX(24px) } to { opacity:1; transform: translateX(0) } }
        @keyframes mcBarShine { 0% { background-position: -80px 0 } 100% { background-position: 260px 0 } }
        @keyframes mcGlow { 0%,100% { opacity:.55 } 50% { opacity:1 } }
      `}</style>
      {phase === "jili" ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ background: "#000", animation: "jiliOut 2.8s ease-in both" }}>
          <div className="relative overflow-hidden" style={{ animation: "jiliIn .9s ease-out both", padding: "4px 8px" }}>
            <JiliWord size={W * 0.2} />
            <div className="absolute inset-y-0 left-0 w-[28%] pointer-events-none" style={{ background: "linear-gradient(90deg,transparent,rgba(255,255,230,.75),transparent)", mixBlendMode: "screen", animation: "jiliShine 1.1s .9s ease-in-out both" }} />
          </div>
          <div style={{ width: W * 0.42, height: Math.max(3, W * 0.011), marginTop: W * 0.04, borderRadius: 99, background: "#e8b53a", transformOrigin: "center", animation: "jiliLine .9s .3s ease-out both" }} />
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center" style={{ animation: "mcLoadIn .5s ease-out both", background: "radial-gradient(ellipse at 50% 40%, rgba(255,140,60,.35), transparent 65%), repeating-linear-gradient(0deg, rgba(0,0,0,.22) 0 2px, transparent 2px 8px), repeating-linear-gradient(90deg, rgba(0,0,0,.22) 0 2px, transparent 2px 8px), linear-gradient(180deg,#a3260f,#8a1c0a 50%,#5a0e04)" }}>
          {/* volatility + title */}
          <div className="w-full flex flex-col items-center" style={{ paddingTop: W * 0.1 }}>
            <Title w={W * 1.45} />
            <div className="flex items-center mt-3" style={{ gap: W * 0.01 }}>
              <span className="font-black" style={{ color: "#e8e2d8", fontSize: W * 0.042, textShadow: "0 2px 2px rgba(0,0,0,.6)", marginRight: W * 0.015 }}>Volatility :</span>
              {[0, 1, 2, 3, 4].map((k) => <Chili key={k} on={k < 2} s={W * 0.06} />)}
            </div>
          </div>
          {/* feature carousel */}
          <div className="relative w-full flex-1 flex items-center justify-center">
            <button onClick={() => setSlide((x) => (x + MC_SLIDES.length - 1) % MC_SLIDES.length)} className="absolute left-[3%] font-black" style={{ color: "#f5c242", fontSize: W * 0.12, textShadow: "0 2px 3px rgba(0,0,0,.6)" }}>‹</button>
            <div key={slide} className="flex flex-col items-center text-center" style={{ animation: "mcSlideIn .45s ease-out both", width: "74%" }}>
              <div style={{ position: "relative" }}>
                <Wheel size={W * 0.5} values={GREEN_WHEEL} red={slide === 5} rot={slide * 45} spinning={false} bet={100} hiIdx={-1} />
              </div>
              <div className="font-black mt-3" style={{ fontSize: W * 0.085, lineHeight: 1, color: "#fff6c8", WebkitTextStroke: "1.5px #b0120a", textShadow: "0 3px 0 #2a1a8a, 0 6px 8px rgba(0,0,0,.6)" }}>{cur.big}</div>
              <div className="font-bold mt-2" style={{ fontSize: W * 0.036, color: "#ffe9b0", textShadow: "0 1px 2px #000" }}>{cur.text}</div>
            </div>
            <button onClick={() => setSlide((x) => (x + 1) % MC_SLIDES.length)} className="absolute right-[3%] font-black" style={{ color: "#f5c242", fontSize: W * 0.12, textShadow: "0 2px 3px rgba(0,0,0,.6)" }}>›</button>
          </div>
          <div className="flex items-center" style={{ gap: W * 0.022, marginBottom: W * 0.05 }}>
            {MC_SLIDES.map((_, k) => <span key={k} className="rounded-full" style={{ width: W * 0.022, height: W * 0.022, background: k === slide ? "#ffcf3a" : "rgba(255,190,60,.45)", boxShadow: k === slide ? "0 0 6px #ffcf3a" : undefined }} />)}
          </div>
          {/* progress bar / continue */}
          <div className="w-[76%] flex flex-col items-center justify-center" style={{ height: W * 0.2 }}>
            {phase === "load" ? (
              <>
                <div className="w-full rounded-full p-[3px]" style={{ height: W * 0.045, background: "linear-gradient(180deg,#2a0a04,#4a1206)", boxShadow: "inset 0 2px 4px rgba(0,0,0,.7), 0 0 0 1px rgba(255,255,255,.08)" }}>
                  <div className="h-full rounded-full" style={{ width: `${Math.max(4, pct)}%`, background: "linear-gradient(180deg,#9df2ff 0%,#2fb8ff 45%,#0a78d8 100%), linear-gradient(90deg,transparent,rgba(255,255,255,.8),transparent)", backgroundSize: "100% 100%, 80px 100%", backgroundRepeat: "no-repeat", backgroundBlendMode: "screen", animation: "mcBarShine 1.3s linear infinite", boxShadow: "0 0 8px rgba(80,200,255,.8)" }} />
                </div>
                <span className="mt-2" style={{ color: "#e9e4dc", fontSize: W * 0.045, textShadow: "0 2px 2px rgba(0,0,0,.6)" }}>Loading… {pct}%</span>
              </>
            ) : lowBalance ? (
              <button onClick={onDeposit} className="rounded-[10px] font-bold" style={{ padding: `${W * 0.026}px ${W * 0.1}px`, fontSize: W * 0.055, color: "#fff", background: "linear-gradient(180deg,#ffcf5a,#e08a10)", border: "2px solid #ffe7a0", boxShadow: "0 4px 0 #8a4a00, 0 6px 12px rgba(0,0,0,.5)", animation: "mcLoadIn .4s both" }}>Deposit to play</button>
            ) : (
              <button onClick={onContinue} className="rounded-[10px] font-bold" style={{ padding: `${W * 0.026}px ${W * 0.14}px`, fontSize: W * 0.06, color: "#fff", textShadow: "0 2px 2px rgba(0,0,0,.45)", background: "linear-gradient(180deg,#5fe05a 0%,#2fb52a 50%,#1a8a18 100%)", border: "2px solid #9af58a", boxShadow: "0 4px 0 #0d5a0c, 0 6px 14px rgba(0,0,0,.55)", animation: "mcLoadIn .4s both, mcPulse 1.2s .4s infinite" }}>Continue</button>
            )}
          </div>
          {/* footer */}
          <div className="w-full flex items-end justify-between" style={{ padding: `0 ${W * 0.04}px ${W * 0.04}px` }}>
            <div className="flex flex-col">
              <div className="flex items-center" style={{ gap: W * 0.025 }}>
                <JiliWord size={W * 0.06} />
                <span className="font-bold text-white flex items-center" style={{ fontSize: W * 0.036 }}><span style={{ fontSize: W * 0.04, marginRight: 2 }}>◣◢</span>MGA</span>
                <span className="font-bold italic text-white" style={{ fontSize: W * 0.04 }}>ga</span>
              </div>
              <span style={{ color: "rgba(255,255,255,.85)", fontSize: W * 0.024, marginTop: W * 0.015 }}>JILI.COM {new Date().getFullYear()} © JILI® ALL RIGHTS RESERVED</span>
            </div>
            <button onClick={() => setNoShow((v) => !v)} className="flex items-center font-bold text-white" style={{ fontSize: W * 0.03, gap: W * 0.015 }}>
              <span className="rounded-[4px] flex items-center justify-center" style={{ width: W * 0.045, height: W * 0.045, background: "rgba(0,0,0,.55)", border: "1px solid rgba(255,255,255,.25)", color: "#ffd23a" }}>{noShow ? "✓" : ""}</span>
              Don't show next time
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
