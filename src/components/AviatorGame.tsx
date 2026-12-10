import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, Menu, MoreHorizontal, X, Minus, Plus, History, Volume2, Wind, Banknote, HelpCircle, ScrollText, PlusCircle, MinusSquare } from "lucide-react";

/* =====================================================================
   Aviator – crash game (Spribe-style layout, original artwork)
   One GLOBAL round schedule: every player sees the same rounds and the
   same results at the same time (computed from the clock + a seed).
   Bet before take-off, cash out before the plane flies away.
   ===================================================================== */

// ---- game settings (edit here) ----
const MIN_BET = 50;
const MAX_BET = 20000;
const MAX_WIN = 2000000;
const DEFAULT_BET = 50;
const PRESETS = [100, 500, 1000, 5000];
const RTP = 0.97; // 97% return to player
const MAX_MULT = 1000; // highest possible round multiplier
const BET_MS = 5000; // betting time before take-off
const END_MS = 3000; // "FLEW AWAY" screen time
const SPEED = 0.000083; // multiplier = floor(100 * e^(SPEED * ms)) / 100  (same formula as the original)
const SEED = 0x5a17a7; // change to get a different global result sequence
const AUTO_MIN = 1.01;
const AUTO_MAX = 100;
const AUTO_DEFAULT = 1.1;
const CUR = "PKR";
const DAY_MS = 86400000;

const C = {
  page: "#0e0e0e",
  bar: "#1b1c1d",
  panel: "#1b1c1d",
  dark: "#141516",
  tab: "#2c2d30",
  text: "#ffffff",
  muted: "#9ea0a3",
  red: "#e50539",
  green: "#28a909",
  greenB: "#b2f2a3",
  orange: "#d07206",
  orangeB: "#ffbd71",
  cancel: "#cb011a",
  cancelB: "#ff7171",
  blue: "#34b4ff",
  purple: "#913ef8",
  pink: "#c017b4",
};

// ---------------- global round schedule ----------------
type Round = { key: number; day: number; i: number; start: number; crash: number; fly: number; len: number };

function rnd(day: number, i: number) {
  let h = Math.imul(day ^ SEED ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function crashFor(day: number, i: number) {
  const u = rnd(day, i);
  const m = Math.floor((100 * RTP) / (1 - u)) / 100;
  return Math.min(MAX_MULT, Math.max(1, m));
}
const flyMsFor = (crash: number) => (crash <= 1 ? 0 : Math.ceil(Math.log(crash) / SPEED));
const multAt = (ms: number) => Math.max(1, Math.floor(100 * Math.exp(SPEED * Math.max(0, ms))) / 100);

const scheduleCache = new Map<number, Round[]>();
function scheduleFor(day: number): Round[] {
  const hit = scheduleCache.get(day);
  if (hit) return hit;
  const list: Round[] = [];
  const end = (day + 1) * DAY_MS;
  let t = day * DAY_MS;
  for (let i = 0; ; i++) {
    const crash = crashFor(day, i);
    const fly = flyMsFor(crash);
    const len = BET_MS + fly + END_MS;
    if (t + len > end) break;
    list.push({ key: day * 100000 + i, day, i, start: t, crash, fly, len });
    t += len;
  }
  scheduleCache.set(day, list);
  if (scheduleCache.size > 8) {
    const first = scheduleCache.keys().next().value;
    if (first !== undefined && first !== day) scheduleCache.delete(first);
  }
  return list;
}
function roundByKey(key: number): Round {
  return scheduleFor(Math.floor(key / 100000))[key % 100000]!;
}
// the round that is betting / flying / showing its result at `now`
function roundAt(now: number): Round {
  const day = Math.floor(now / DAY_MS);
  const list = scheduleFor(day);
  let lo = 0, hi = list.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (list[mid]!.start <= now) lo = mid; else hi = mid - 1;
  }
  const r = list[lo]!;
  if (now < r.start + r.len) return r;
  // gap at the end of the day: betting is open for the first round of the next day
  return scheduleFor(day + 1)[0]!;
}
function phaseOf(r: Round, now: number): "bet" | "fly" | "end" {
  if (now < r.start + BET_MS) return "bet";
  if (now < r.start + BET_MS + r.fly) return "fly";
  return "end";
}
function nextBettingRound(now: number): Round {
  const r = roundAt(now);
  if (phaseOf(r, now) === "bet") return r;
  return roundAt(r.start + r.len);
}
function finishedRounds(now: number, count: number): Round[] {
  const out: Round[] = [];
  let day = Math.floor(now / DAY_MS);
  let list = scheduleFor(day);
  let idx = list.length - 1;
  while (idx >= 0 && list[idx]!.start + BET_MS + list[idx]!.fly > now) idx--;
  while (out.length < count) {
    if (idx < 0) { day -= 1; list = scheduleFor(day); idx = list.length - 1; if (day < Math.floor(now / DAY_MS) - 2) break; continue; }
    out.push(list[idx]!); idx--;
  }
  return out;
}
function topRoundsSince(fromDay: number, toDay: number, now: number, n = 10): Round[] {
  const best: Round[] = [];
  for (let d = fromDay; d <= toDay; d++) {
    const list = d === toDay ? scheduleFor(d) : buildLight(d);
    for (const r of list) {
      if (r.start + BET_MS + r.fly > now) break;
      if (best.length < n || r.crash > best[best.length - 1]!.crash) {
        best.push(r); best.sort((a, b) => b.crash - a.crash); if (best.length > n) best.pop();
      }
    }
  }
  return best;
}
// same as scheduleFor but without caching (for month/year statistics)
function buildLight(day: number): Round[] {
  if (scheduleCache.has(day)) return scheduleCache.get(day)!;
  const list: Round[] = [];
  const end = (day + 1) * DAY_MS;
  let t = day * DAY_MS;
  for (let i = 0; ; i++) {
    const crash = crashFor(day, i);
    const fly = flyMsFor(crash);
    const len = BET_MS + fly + END_MS;
    if (t + len > end) break;
    if (crash >= 10) list.push({ key: day * 100000 + i, day, i, start: t, crash, fly, len });
    t += len;
  }
  return list;
}

// ---------------- helpers ----------------
const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = (n: number) => Math.round(n * 100) / 100;
const multColor = (m: number) => (m >= 10 ? C.pink : m >= 2 ? C.purple : C.blue);
const roundLabel = (key: number) => `${Math.floor(key / 100000)}${String(key % 100000).padStart(5, "0")}`;
const maskPhone = (p: string) => (p && p.length > 4 ? `${p.slice(0, 1)}***${p.slice(-1)}` : p || "Player");

// ---------------- other players (simulated, same for everyone) ----------------
// Every round gets the same list of other players for all users, built from the round key.
type Bot = { id: string; name: string; seed: string; amount: number; target: number; join: number };
const BOT_AMOUNTS = [50, 50, 100, 100, 100, 150, 200, 200, 250, 300, 500, 500, 1000, 1000, 1500, 2000, 2500, 5000, 10000, 20000];
const botCache = new Map<number, Bot[]>();
function botsFor(r: Round): Bot[] {
  const hit = botCache.get(r.key);
  if (hit) return hit;
  const R = (n: number) => rnd(r.key, 7000 + n);
  const count = 45 + Math.floor(R(0) * 110); // 45 – 154 players per round
  const list: Bot[] = [];
  for (let i = 0; i < count; i++) {
    const a = R(i * 5 + 1), b = R(i * 5 + 2), c = R(i * 5 + 3), d = R(i * 5 + 4), e = R(i * 5 + 5);
    const first = Math.floor(a * 10);
    const last = Math.floor(b * 10);
    let amount = BOT_AMOUNTS[Math.floor(c * BOT_AMOUNTS.length)]!;
    if (d > 0.7) amount = Math.round(amount * (1 + d) / 10) * 10;
    // cash-out target: most players go out early, a few chase big multipliers
    const target = e < 0.08 ? 99999 : r2(Math.max(1.01, Math.min(200, 1 / (1 - Math.min(0.995, e * 0.97)) * (0.9 + a * 0.3))));
    list.push({ id: `${r.key}-${i}`, name: `${first}***${last}`, seed: `${first}${i}${last}`, amount, target, join: R(i * 5 + 6) * (BET_MS - 400) });
  }
  list.sort((x, y) => y.amount - x.amount);
  botCache.set(r.key, list);
  if (botCache.size > 6) { const k = botCache.keys().next().value; if (k !== undefined && k !== r.key) botCache.delete(k); }
  return list;
}
type LiveBot = Bot & { cashed: number | null; lost: boolean };
// state of each other player at `now` for round r
function liveBots(r: Round, now: number): LiveBot[] {
  const ph = phaseOf(r, now);
  const mult = ph === "fly" ? Math.min(multAt(now - r.start - BET_MS), r.crash) : ph === "end" ? r.crash : 1;
  const sinceOpen = now - r.start;
  const out: LiveBot[] = [];
  for (const b of botsFor(r)) {
    if (ph === "bet" && b.join > sinceOpen) continue; // players keep joining during betting time
    const won = b.target < r.crash && ph !== "bet" && mult >= b.target;
    out.push({ ...b, cashed: won ? b.target : null, lost: ph === "end" && !won });
  }
  return out;
}

type BetStatus = "idle" | "placed" | "flying";
type Panel = {
  status: BetStatus;
  amount: number; // amount typed in the panel
  stake: number; // amount of the active bet
  key: number; // round key of the active bet
  betId?: string | undefined;
  tab: "bet" | "auto";
  autoBet: boolean;
  autoCash: boolean;
  autoAt: number;
  autoAtText: string;
};
type Row = { id: string; key: number; panel: number; amount: number; mult?: number | undefined; win?: number | undefined; crash?: number | undefined; time: number };

const newPanel = (): Panel => ({ status: "idle", amount: DEFAULT_BET, stake: 0, key: 0, tab: "bet", autoBet: false, autoCash: false, autoAt: AUTO_DEFAULT, autoAtText: AUTO_DEFAULT.toFixed(2) });

function stepAmount(v: number, dir: 1 | -1) {
  const step = v >= 10000 ? 1000 : v >= 1000 ? 100 : v >= 100 ? 50 : 10;
  return Math.min(MAX_BET, Math.max(MIN_BET, Math.round((v + dir * step) / step) * step || MIN_BET));
}

// ---------------- plane drawing (original artwork) ----------------
function drawPlane(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, prop: number) {
  // (x, y) = tail-bottom anchor, plane faces right; unit box 100 x 50
  const s = w / 100;
  ctx.save();
  ctx.translate(x, y - 40 * s);
  ctx.scale(s, s);
  // landing gear
  ctx.strokeStyle = "#8a0220"; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(52, 33); ctx.lineTo(50, 43); ctx.stroke();
  ctx.fillStyle = "#5a0115"; ctx.beginPath(); ctx.arc(50, 44, 3.4, 0, Math.PI * 2); ctx.fill();
  // tail fin
  ctx.fillStyle = "#c4032f";
  ctx.beginPath(); ctx.moveTo(4, 24); ctx.lineTo(1, 5); ctx.lineTo(9, 5); ctx.lineTo(21, 19); ctx.closePath(); ctx.fill();
  // fuselage
  const g = ctx.createLinearGradient(0, 12, 0, 36);
  g.addColorStop(0, "#ff2a5b"); g.addColorStop(1, "#b80230");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(3, 22);
  ctx.quadraticCurveTo(30, 17, 55, 16);
  ctx.quadraticCurveTo(62, 8, 72, 11);
  ctx.quadraticCurveTo(82, 13, 88, 19);
  ctx.quadraticCurveTo(93, 24, 89, 30);
  ctx.quadraticCurveTo(70, 36, 30, 31);
  ctx.quadraticCurveTo(10, 29, 3, 27);
  ctx.closePath(); ctx.fill();
  // cockpit window
  ctx.fillStyle = "#3b0010";
  ctx.beginPath(); ctx.moveTo(60, 16); ctx.quadraticCurveTo(65, 11, 71, 12.5); ctx.lineTo(70, 17); ctx.closePath(); ctx.fill();
  // stripe
  ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.beginPath(); ctx.moveTo(14, 23); ctx.lineTo(56, 21); ctx.lineTo(56, 23.4); ctx.lineTo(14, 25.4); ctx.closePath(); ctx.fill();
  // tail plane
  ctx.fillStyle = "#9c0227";
  ctx.beginPath(); ctx.moveTo(4, 25); ctx.lineTo(20, 25); ctx.lineTo(12, 31); ctx.lineTo(3, 30); ctx.closePath(); ctx.fill();
  // main wing
  ctx.fillStyle = "#a10228";
  ctx.beginPath(); ctx.moveTo(40, 27); ctx.lineTo(64, 26); ctx.lineTo(55, 38); ctx.lineTo(42, 38); ctx.closePath(); ctx.fill();
  // propeller
  const ph = Math.abs(Math.sin(prop));
  ctx.fillStyle = "#ff4d74";
  ctx.beginPath(); ctx.ellipse(94, 24.5, 2.4, 3 + 17 * ph, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7a0019"; ctx.beginPath(); ctx.arc(92, 24.5, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------------- sounds ----------------
let audioCtx: AudioContext | null = null;
function beep(freqs: number[], dur = 0.12, type: OscillatorType = "sine", vol = 0.08) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const ctx = audioCtx;
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = type; o.frequency.value = f; g.gain.value = vol;
      o.connect(g); g.connect(ctx.destination);
      const t = ctx.currentTime + i * dur;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur);
    });
  } catch { /* ignore */ }
}

// =====================================================================
export default function AviatorGame({
  phone, balance, onClose, onAdjustBalance, onRecordBet, onSettleBet, onDeposit, onToast,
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
  const cb = useRef({ onAdjustBalance, onRecordBet, onSettleBet, onToast });
  cb.current = { onAdjustBalance, onRecordBet, onSettleBet, onToast };
  const histKey = `aviator_hist_${phone}`;
  const prefKey = `aviator_prefs_${phone}`;

  const [now, setNow] = useState(() => Date.now());
  const [panels, setPanels] = useState<Panel[]>([newPanel(), newPanel()]);
  const [showSecond, setShowSecond] = useState(true);
  const [rows, setRows] = useState<Row[]>(() => {
    try { return JSON.parse(localStorage.getItem(histKey) || "[]"); } catch { return []; }
  });
  const [prefs, setPrefs] = useState<{ sound: boolean; anim: boolean }>(() => {
    try { return { sound: false, anim: true, ...JSON.parse(localStorage.getItem(prefKey) || "{}") }; } catch { return { sound: false, anim: true }; }
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState<null | "history" | "limits" | "how" | "rules">(null);
  const [histOpen, setHistOpen] = useState(false);
  const [betsTab, setBetsTab] = useState<"all" | "prev" | "top">("all");
  const [topBy, setTopBy] = useState<"x" | "win" | "rounds">("x");
  const [topPeriod, setTopPeriod] = useState<"day" | "month" | "year">("day");
  const [winPops, setWinPops] = useState<{ id: number; mult: number; win: number }[]>([]);

  const panelsRef = useRef(panels); panelsRef.current = panels;
  const balanceRef = useRef(balance); balanceRef.current = balance;
  const prefsRef = useRef(prefs); prefsRef.current = prefs;
  const lastPhase = useRef<string>("");

  useEffect(() => { try { localStorage.setItem(histKey, JSON.stringify(rows.slice(0, 300))); } catch { /* ignore */ } }, [rows, histKey]);
  useEffect(() => { try { localStorage.setItem(prefKey, JSON.stringify(prefs)); } catch { /* ignore */ } }, [prefs, prefKey]);

  const round = roundAt(now);
  const phase = phaseOf(round, now);
  const elapsed = now - round.start - BET_MS;
  const curMult = phase === "fly" ? Math.min(multAt(elapsed), round.crash) : phase === "end" ? round.crash : 1;
  const history = useMemo(() => finishedRounds(now, 40), [round.key, phase === "bet"]); // eslint-disable-line react-hooks/exhaustive-deps

  const toast = useCallback((m: string, t: "success" | "error" | "info" = "info") => cb.current.onToast?.(m, t), []);

  const addRow = (row: Row) => setRows((rs) => [row, ...rs.filter((r) => r.id !== row.id)].slice(0, 300));
  const patchRow = (id: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const showWin = (mult: number, win: number) => {
    const id = Date.now() + Math.random();
    setWinPops((p) => [...p.slice(-1), { id, mult, win }]);
    setTimeout(() => setWinPops((p) => p.filter((x) => x.id !== id)), 3200);
    if (prefsRef.current.sound) beep([880, 1320], 0.1, "triangle");
  };

  // place / queue a bet for the next betting round
  const placeBet = useCallback((idx: number, amountOverride?: number): boolean => {
    const p = panelsRef.current[idx]!;
    const amount = r2(amountOverride ?? p.amount);
    if (amount < MIN_BET || amount > MAX_BET) { toast(`Bet must be between ${MIN_BET} and ${fmt(MAX_BET)} ${CUR}`, "error"); return false; }
    if (amount > balanceRef.current + 0.0001) { toast("Insufficient balance", "error"); return false; }
    const r = nextBettingRound(Date.now());
    cb.current.onAdjustBalance(-amount);
    balanceRef.current -= amount;
    const next: Panel[] = panelsRef.current.map((q, i) => (i === idx ? { ...q, status: "placed" as BetStatus, stake: amount, key: r.key, betId: undefined } : q));
    panelsRef.current = next;
    setPanels(next);
    return true;
  }, [toast]);

  const cancelBet = (idx: number) => {
    const p = panelsRef.current[idx]!;
    if (p.status !== "placed") return;
    const r = roundByKey(p.key);
    if (Date.now() >= r.start + BET_MS) return; // already took off
    cb.current.onAdjustBalance(p.stake);
    balanceRef.current += p.stake;
    const next = panelsRef.current.map((q, i) => (i === idx ? { ...q, status: "idle" as BetStatus, stake: 0, autoBet: false } : q));
    panelsRef.current = next;
    setPanels(next);
  };

  const settleWin = (idx: number, p: Panel, mult: number, rowCrash?: number) => {
    const win = Math.min(MAX_WIN, r2(p.stake * mult));
    cb.current.onAdjustBalance(win);
    balanceRef.current += win;
    if (p.betId) cb.current.onSettleBet?.(p.betId, true, win);
    patchRow(`${p.key}-${idx}`, { mult, win, crash: rowCrash });
    showWin(mult, win);
  };

  const cashOut = (idx: number) => {
    const p = panelsRef.current[idx]!;
    if (p.status !== "flying") return;
    const t = Date.now();
    const r = roundByKey(p.key);
    if (phaseOf(r, t) !== "fly") return;
    const m = Math.min(multAt(t - r.start - BET_MS), r.crash);
    if (m >= r.crash) return;
    const next = panelsRef.current.map((q, i) => (i === idx ? { ...q, status: "idle" as BetStatus } : q));
    panelsRef.current = next;
    setPanels(next);
    settleWin(idx, p, m);
    if (p.autoBet) setTimeout(() => placeBet(idx, p.stake), 0);
  };

  // ---------- main loop: drives the clock and settles bets ----------
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const t = Date.now();
      setNow(t);
      let changed = false;
      const requeue: { idx: number; amount: number }[] = [];
      const next = panelsRef.current.map((p, idx) => {
        if (p.status === "idle") return p;
        const r = roundByKey(p.key);
        const ph = t < r.start + BET_MS ? "bet" : t < r.start + BET_MS + r.fly ? "fly" : "end";
        if (ph === "bet") return p;
        let q = p;
        if (q.status === "placed") {
          // round took off: record the bet
          const id = cb.current.onRecordBet?.(q.stake, { round: roundLabel(r.key), pick: `Bet ${idx + 1}${q.autoCash ? ` · auto ${q.autoAt.toFixed(2)}x` : ""}` }) || undefined;
          addRow({ id: `${r.key}-${idx}`, key: r.key, panel: idx, amount: q.stake, time: t });
          q = { ...q, status: "flying", betId: id || undefined };
          changed = true;
        }
        if (ph === "fly") {
          if (q.autoCash && q.autoAt < r.crash && multAt(t - r.start - BET_MS) >= q.autoAt) {
            settleWin(idx, q, q.autoAt, undefined);
            if (q.autoBet) requeue.push({ idx, amount: q.stake });
            changed = true;
            return { ...q, status: "idle" as BetStatus };
          }
          return q;
        }
        // round ended
        changed = true;
        if (q.autoCash && q.autoAt < r.crash) settleWin(idx, q, q.autoAt, r.crash);
        else {
          if (q.betId) cb.current.onSettleBet?.(q.betId, false, 0);
          patchRow(`${r.key}-${idx}`, { win: 0, crash: r.crash });
        }
        if (q.autoBet) requeue.push({ idx, amount: q.stake });
        return { ...q, status: "idle" as BetStatus };
      });
      if (changed) { panelsRef.current = next; setPanels(next); }
      requeue.forEach(({ idx, amount }) => {
        if (!placeBet(idx, amount)) {
          const n2 = panelsRef.current.map((q, i) => (i === idx ? { ...q, autoBet: false } : q));
          panelsRef.current = n2; setPanels(n2);
          toast("Auto bet stopped", "info");
        }
      });
      // crash sound
      const cr = roundAt(t); const cp = phaseOf(cr, t);
      const tag = `${cr.key}-${cp}`;
      if (tag !== lastPhase.current) {
        if (cp === "end" && lastPhase.current === `${cr.key}-fly` && prefsRef.current.sound) beep([220, 140], 0.18, "sawtooth", 0.05);
        if (cp === "fly" && prefsRef.current.sound) beep([520], 0.08);
        lastPhase.current = tag;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- canvas board ----------
  const boardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sizeRef = useRef({ w: 400, h: 380 });
  useEffect(() => {
    const el = boardRef.current; if (!el) return;
    const ro = new ResizeObserver(() => { sizeRef.current = { w: el.clientWidth, h: el.clientHeight }; });
    ro.observe(el); sizeRef.current = { w: el.clientWidth, h: el.clientHeight };
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const { w, h } = sizeRef.current;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const anim = prefs.anim;
    // background + rays from bottom-left corner
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
    const rot = anim && phase === "fly" ? (now / 9000) % (Math.PI / 12) : 0;
    const R = Math.hypot(w, h) * 1.2;
    ctx.save(); ctx.translate(0, h);
    for (let k = 0; k < 26; k++) {
      const a0 = -Math.PI / 2 + k * (Math.PI / 24) + rot - Math.PI / 12;
      if (k % 2) continue;
      ctx.fillStyle = "rgba(255,255,255,.035)";
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a0, a0 + Math.PI / 48); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // glow
    if (phase === "fly") {
      const col = curMult >= 10 ? "192,23,180" : curMult >= 2 ? "145,62,248" : "52,140,220";
      const gr = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, w * 0.55);
      gr.addColorStop(0, `rgba(${col},.55)`); gr.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    }
    const planeW = w * 0.24;
    const prop = now / 22;
    if (phase === "fly") {
      const k = Math.min(1, elapsed / 7000);
      const ease = 1 - Math.pow(1 - k, 2);
      const x0 = 0, y0 = h - 2;
      let px = x0 + ease * (w - planeW - 18);
      let py = y0 - ease * ease * (h * 0.62);
      if (k >= 1) {
        const o = (elapsed - 7000) / 1000;
        py += Math.sin(o * 1.6) * h * 0.07 - h * 0.02 * Math.min(1, o);
        px += Math.sin(o * 0.8) * w * 0.015;
      }
      // area
      const cx = px * 0.6;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, y0, px, py); ctx.lineTo(px, h); ctx.lineTo(x0, h); ctx.closePath();
      ctx.fillStyle = "rgba(229,5,57,.45)"; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, y0, px, py);
      ctx.strokeStyle = C.red; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.stroke();
      drawPlane(ctx, px - planeW * 0.04, py + planeW * 0.06, planeW, prop);
    } else if (phase === "end") {
      const t = now - (round.start + BET_MS + round.fly);
      if (t < 700) {
        const k = t / 700;
        const sx = w - planeW - 18 + k * w * 0.9, sy = h * 0.36 - k * h * 0.6;
        drawPlane(ctx, sx, sy, planeW, prop);
      }
    } else {
      // waiting: plane parked bottom-left
      drawPlane(ctx, 6, h - 4, planeW, prop);
    }
  }, [now, phase, curMult, elapsed, round, prefs.anim]);

  // ---------- derived lists ----------
  const roundRows = rows.filter((r) => r.key === round.key);
  const prevRound = history[0];
  const prevRows = prevRound ? rows.filter((r) => r.key === prevRound.key) : [];
  const bots = liveBots(round, now);
  const prevBots = useMemo(() => (prevRound ? liveBots(prevRound, prevRound.start + prevRound.len) : []), [prevRound?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const totalBetsRound = bots.length + roundRows.length;
  const cashedRound = bots.filter((b) => b.cashed).length + roundRows.filter((r) => (r.win || 0) > 0).length;
  const topRows = useMemo(() => {
    if (betsTab !== "top") return { bets: [] as Row[], rounds: [] as Round[] };
    const span = topPeriod === "day" ? DAY_MS : topPeriod === "month" ? 30 * DAY_MS : 365 * DAY_MS;
    const since = Date.now() - span;
    if (topBy === "rounds") {
      const today = Math.floor(Date.now() / DAY_MS);
      const from = topPeriod === "day" ? today : topPeriod === "month" ? today - 29 : today - 364;
      return { bets: [], rounds: topRoundsSince(from, today, Date.now()) };
    }
    const won = rows.filter((r) => (r.win || 0) > 0 && r.time >= since);
    won.sort((a, b) => (topBy === "x" ? (b.mult || 0) - (a.mult || 0) : (b.win || 0) - (a.win || 0)));
    return { bets: won.slice(0, 20), rounds: [] };
  }, [betsTab, topBy, topPeriod, rows, prevRound?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const waitPct = phase === "bet" ? Math.max(0, Math.min(1, (round.start + BET_MS - now) / BET_MS)) : 0;

  // ---------- UI pieces ----------
  const BetPanel = (idx: number) => {
    const p = panels[idx]!;
    const set = (patch: Partial<Panel>) => setPanels((ps) => { const n = ps.map((q, i) => (i === idx ? { ...q, ...patch } : q)); panelsRef.current = n; return n; });
    const r = p.status !== "idle" ? roundByKey(p.key) : null;
    const waitingNext = p.status === "placed" && r !== null && r.key !== round.key;
    const flyingMine = p.status === "flying" && r !== null && r.key === round.key && phase === "fly";
    const locked = p.status !== "idle";
    const border = p.status === "placed" ? C.cancel : flyingMine ? C.orange : "transparent";
    return (
      <div className="rounded-[18px] mx-1.5 mt-1.5 pb-2.5 relative" style={{ background: C.panel, border: `1px solid ${border}` }}>
        <div className="flex justify-center pt-2.5 relative">
          <div className="flex rounded-full p-[3px]" style={{ background: C.dark, width: 200 }}>
            {(["bet", "auto"] as const).map((t) => (
              <button key={t} disabled={locked} onClick={() => set({ tab: t })} className="flex-1 py-[5px] rounded-full text-[13px] capitalize"
                style={{ background: p.tab === t ? C.tab : "transparent", color: p.tab === t ? "#fff" : C.muted }}>{t === "bet" ? "Bet" : "Auto"}</button>
            ))}
          </div>
          {idx === 0 && !showSecond && (
            <button onClick={() => setShowSecond(true)} className="absolute right-3 top-2.5 w-[30px] h-[30px] rounded-full flex items-center justify-center" style={{ background: C.dark }} aria-label="Add bet panel"><PlusCircle size={17} color={C.muted} /></button>
          )}
          {idx === 1 && (
            <button disabled={locked} onClick={() => setShowSecond(false)} className="absolute right-3 top-2.5 w-[30px] h-[30px] rounded-full flex items-center justify-center disabled:opacity-40" style={{ background: C.dark }} aria-label="Remove bet panel"><MinusSquare size={16} color={C.muted} /></button>
          )}
        </div>
        <div className="flex gap-2 px-3 mt-2.5">
          <div className="w-[46%] flex flex-col gap-1.5" style={{ opacity: locked ? 0.5 : 1 }}>
            <div className="flex items-center rounded-full px-1 h-[38px]" style={{ background: C.dark }}>
              <button disabled={locked} onClick={() => set({ amount: stepAmount(p.amount, -1) })} className="w-[26px] h-[26px] rounded-full flex items-center justify-center" style={{ background: "#2a2b2e" }} aria-label="Decrease"><Minus size={14} color="#aaa" /></button>
              <input disabled={locked} value={p.amount} inputMode="decimal"
                onChange={(e) => { const v = Number(e.target.value.replace(/[^0-9.]/g, "")); set({ amount: Number.isFinite(v) ? Math.min(MAX_BET, v) : MIN_BET }); }}
                onBlur={() => set({ amount: Math.min(MAX_BET, Math.max(MIN_BET, r2(p.amount || MIN_BET))) })}
                className="flex-1 min-w-0 bg-transparent text-center text-[17px] font-bold outline-none text-white" />
              <button disabled={locked} onClick={() => set({ amount: stepAmount(p.amount, 1) })} className="w-[26px] h-[26px] rounded-full flex items-center justify-center" style={{ background: "#2a2b2e" }} aria-label="Increase"><Plus size={14} color="#aaa" /></button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {PRESETS.map((v) => (
                <button key={v} disabled={locked} onClick={() => set({ amount: Math.min(MAX_BET, v) })} className="h-[24px] rounded-full text-[13.5px]" style={{ background: C.dark, color: "#9a9c9f" }}>{v.toLocaleString("en-US")}</button>
              ))}
            </div>
          </div>
          <div className="flex-1 flex flex-col">
            {waitingNext && <div className="text-center text-[11px] text-[#9ea0a3] -mt-1 mb-0.5">Waiting for next round</div>}
            {p.status === "placed" ? (
              <button onClick={() => cancelBet(idx)} disabled={!waitingNext && phase !== "bet"} className="flex-1 rounded-[18px] text-white flex flex-col items-center justify-center"
                style={{ background: C.cancel, border: `1px solid ${C.cancelB}`, boxShadow: "inset 0 1px 1px rgba(255,255,255,.3)" }}>
                <span className="text-[22px] leading-none">Cancel</span>
              </button>
            ) : flyingMine ? (
              <button onClick={() => cashOut(idx)} className="flex-1 rounded-[18px] text-white flex flex-col items-center justify-center"
                style={{ background: C.orange, border: `1px solid ${C.orangeB}`, boxShadow: "inset 0 1px 1px rgba(255,255,255,.3)" }}>
                <span className="text-[19px] leading-tight">Cash Out</span>
                <span className="text-[22px] leading-tight font-medium">{fmt(Math.min(MAX_WIN, p.stake * curMult))}<span className="text-[15px] ml-1">{CUR}</span></span>
              </button>
            ) : (
              <button onClick={() => placeBet(idx)} className="flex-1 rounded-[18px] text-white flex flex-col items-center justify-center"
                style={{ background: C.green, border: `1px solid ${C.greenB}`, boxShadow: "inset 0 1px 1px rgba(255,255,255,.3)" }}>
                <span className="text-[20px] leading-tight">Bet</span>
                <span className="text-[21px] leading-tight">{fmt(p.amount || 0)}<span className="text-[15px] ml-1">{CUR}</span></span>
              </button>
            )}
          </div>
        </div>
        {p.tab === "auto" && (
          <div className="flex items-center justify-between px-4 mt-2.5 pt-2.5 border-t" style={{ borderColor: "#262729" }}>
            <label className="flex items-center gap-2 text-[13px] text-[#c9cbcd]">
              Auto bet
              <Switch on={p.autoBet} onChange={(v) => { set({ autoBet: v }); if (v && panelsRef.current[idx]!.status === "idle") setTimeout(() => { if (!placeBet(idx)) set({ autoBet: false }); }, 0); }} />
            </label>
            <div className="flex items-center gap-2 text-[13px] text-[#c9cbcd]">
              Auto Cash Out
              <Switch on={p.autoCash} disabled={p.status === "flying"} onChange={(v) => set({ autoCash: v })} />
              <div className="flex items-center rounded-full h-[28px] px-2.5 w-[74px]" style={{ background: C.dark, opacity: p.autoCash ? 1 : 0.5 }}>
                <input disabled={!p.autoCash || p.status === "flying"} value={p.autoAtText} inputMode="decimal"
                  onChange={(e) => set({ autoAtText: e.target.value.replace(/[^0-9.]/g, "") })}
                  onBlur={() => { const v = Math.min(AUTO_MAX, Math.max(AUTO_MIN, r2(Number(p.autoAtText) || AUTO_DEFAULT))); set({ autoAt: v, autoAtText: v.toFixed(2) }); }}
                  className="w-full bg-transparent text-[13px] font-bold text-white outline-none text-center" />
                <button onClick={() => set({ autoAt: AUTO_DEFAULT, autoAtText: AUTO_DEFAULT.toFixed(2) })} disabled={!p.autoCash} aria-label="Reset"><X size={12} color="#777" /></button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const BetRow = ({ r }: { r: Row }) => {
    const won = (r.win || 0) > 0;
    return (
      <div className="grid grid-cols-[1.3fr_1fr_.7fr_1fr] items-center h-[38px] px-2.5 mb-[3px] rounded-full text-[13px]"
        style={{ background: won ? "#123405" : "#101112", border: `1px solid ${won ? "#427f00" : "transparent"}` }}>
        <div className="flex items-center gap-1.5 min-w-0"><Avatar seed={phone} size={24} /><span className="text-[#c9cbcd] truncate">{maskPhone(phone)}</span></div>
        <div className="text-white">{fmt(r.amount)}</div>
        <div>{r.mult ? <span className="px-2 py-[2px] rounded-full text-[11.5px] font-bold" style={{ background: "rgba(0,0,0,.4)", color: multColor(r.mult) }}>{r.mult.toFixed(2)}x</span> : null}</div>
        <div className="text-right text-white">{won ? fmt(r.win!) : ""}</div>
      </div>
    );
  };

  const BotRow = ({ b }: { b: LiveBot }) => {
    const won = !!b.cashed;
    return (
      <div className="grid grid-cols-[1.3fr_1fr_.7fr_1fr] items-center h-[38px] px-2.5 mb-[3px] rounded-full text-[13px]"
        style={{ background: won ? "#123405" : "#101112", border: `1px solid ${won ? "#427f00" : "transparent"}`, opacity: b.lost ? 0.55 : 1 }}>
        <div className="flex items-center gap-1.5 min-w-0"><Avatar seed={b.seed} size={24} /><span className="text-[#c9cbcd] truncate">{b.name}</span></div>
        <div className="text-white">{fmt(b.amount)}</div>
        <div>{won ? <span className="px-2 py-[2px] rounded-full text-[11.5px] font-bold" style={{ background: "rgba(0,0,0,.4)", color: multColor(b.cashed!) }}>{b.cashed!.toFixed(2)}x</span> : null}</div>
        <div className="text-right text-white">{won ? fmt(r2(b.amount * b.cashed!)) : ""}</div>
      </div>
    );
  };

  const totalWinRound = roundRows.reduce((s, r) => s + (r.win || 0), 0) + bots.reduce((s, b) => s + (b.cashed ? r2(b.amount * b.cashed) : 0), 0);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto select-none" style={{ background: C.page, color: C.text, fontFamily: "Roboto, Inter, Arial, sans-serif" }}>
      <div className="max-w-[480px] mx-auto pb-6">
        {/* header */}
        <div className="flex items-center justify-between h-[44px] px-2 sticky top-0 z-30" style={{ background: C.bar }}>
          <div className="flex items-center gap-1">
            <button onClick={onClose} aria-label="Back" className="w-8 h-8 flex items-center justify-center"><ChevronLeft size={22} color="#cfd1d3" /></button>
            <span style={{ color: C.red, fontFamily: "'Brush Script MT','Segoe Script','Lucida Handwriting',cursive", fontStyle: "italic", fontWeight: 800, fontSize: 30, lineHeight: 1, letterSpacing: -0.5 }}>Aviator</span>
          </div>
          <div className="flex items-center gap-2.5">
            <button onClick={onDeposit} className="text-[17px] font-bold" style={{ color: C.green }}>{fmt(balance)}<span className="ml-1 text-[15px] font-normal text-[#9ea0a3]">{CUR}</span></button>
            <button onClick={() => setMenuOpen((v) => !v)} aria-label="Menu" className="w-8 h-8 flex items-center justify-center"><Menu size={20} color="#9ea0a3" /></button>
          </div>
        </div>

        {/* menu */}
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
            <div className="absolute z-50 right-2 top-[44px] w-[290px] rounded-b-lg overflow-hidden shadow-2xl" style={{ background: C.tab }}>
              <div className="flex items-center gap-2.5 px-3 py-3" style={{ background: "#202124" }}>
                <Avatar seed={phone} size={38} />
                <div className="text-[15px] font-bold flex-1 truncate">{maskPhone(phone)}</div>
              </div>
              <MenuSwitch icon={<Volume2 size={17} />} label="Sound" on={prefs.sound} onChange={(v) => setPrefs((p) => ({ ...p, sound: v }))} />
              <MenuSwitch icon={<Wind size={17} />} label="Animation" on={prefs.anim} onChange={(v) => setPrefs((p) => ({ ...p, anim: v }))} />
              <div className="h-3" style={{ background: "#202124" }} />
              {([
                ["history", <History size={17} key="h" />, "My Bet History"],
                ["limits", <Banknote size={17} key="l" />, "Game Limits"],
                ["how", <HelpCircle size={17} key="w" />, "How To Play"],
                ["rules", <ScrollText size={17} key="r" />, "Game Rules"],
              ] as const).map(([k, icon, label]) => (
                <button key={k} onClick={() => { setModal(k); setMenuOpen(false); }} className="w-full flex items-center gap-3 px-3.5 h-[44px] border-t text-[14px] text-[#d6d8da]" style={{ borderColor: "#363739" }}>
                  <span className="text-[#9ea0a3]">{icon}</span>{label}
                </button>
              ))}
            </div>
          </>
        )}

        {/* history strip */}
        <div className="flex items-center gap-2 px-3 h-[40px] relative">
          <div className="flex-1 flex gap-3.5 overflow-hidden whitespace-nowrap" style={{ maskImage: "linear-gradient(90deg,#000 88%,transparent)" }}>
            {history.slice(0, 16).map((r) => (
              <span key={r.key} className="text-[13.5px]" style={{ color: multColor(r.crash) }}>{r.crash.toFixed(2)}x</span>
            ))}
          </div>
          <button onClick={() => setHistOpen((v) => !v)} className="w-[38px] h-[22px] rounded-full flex items-center justify-center" style={{ background: histOpen ? "#3a3b3e" : C.tab }} aria-label="Round history">
            <MoreHorizontal size={16} color="#ddd" />
          </button>
        </div>

        {/* board */}
        <div ref={boardRef} className="relative mx-1.5 rounded-[18px] overflow-hidden" style={{ aspectRatio: "1 / 0.95", maxHeight: 440, border: "1px solid #2a2b2e", background: "#000" }}>
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
          {histOpen && (
            <div className="absolute top-0 inset-x-0 z-20 p-2.5" style={{ background: "rgba(27,28,29,.97)" }}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[13px] text-[#c9cbcd]">Round History</span>
                <button onClick={() => setHistOpen(false)} className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: C.tab }} aria-label="Close"><X size={13} color="#ccc" /></button>
              </div>
              <div className="grid grid-cols-6 gap-y-2 gap-x-1.5">
                {history.slice(0, 36).map((r) => (
                  <span key={r.key} className="text-[12.5px] text-center" style={{ color: multColor(r.crash) }}>{r.crash.toFixed(2)}x</span>
                ))}
              </div>
            </div>
          )}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            {phase === "fly" && (
              <div className="font-extrabold tabular-nums" style={{ fontSize: "clamp(56px,19vw,92px)", lineHeight: 1, letterSpacing: -1, textShadow: "0 2px 12px rgba(0,0,0,.35)" }}>{curMult.toFixed(2)}x</div>
            )}
            {phase === "end" && (
              <>
                <div className="text-[20px] tracking-wide text-white mb-1">FLEW AWAY!</div>
                <div className="font-extrabold tabular-nums" style={{ color: C.red, fontSize: "clamp(56px,19vw,92px)", lineHeight: 1, letterSpacing: -1 }}>{round.crash.toFixed(2)}x</div>
              </>
            )}
            {phase === "bet" && (
              <div className="flex flex-col items-center -mt-6">
                <div className="text-[13px] tracking-[0.18em] text-[#d8d9db] font-semibold">WAITING FOR NEXT ROUND</div>
                <div className="mt-3 h-[6px] w-[150px] rounded-full overflow-hidden" style={{ background: "#2a2b2e" }}>
                  <div className="h-full rounded-full" style={{ width: `${waitPct * 100}%`, background: C.red }} />
                </div>
              </div>
            )}
          </div>
          {/* win popups */}
          <div className="absolute top-3 inset-x-0 flex flex-col items-center gap-1.5 z-10 pointer-events-none">
            {winPops.map((w) => (
              <div key={w.id} className="flex items-center rounded-full h-[46px] pl-4 pr-1.5 gap-3 shadow-lg" style={{ background: "#123405", border: "1px solid #427f00", animation: "avPop .25s ease-out" }}>
                <div className="leading-tight">
                  <div className="text-[11px] text-[#9ea0a3]">You have cashed out!</div>
                  <div className="text-[18px] font-bold text-white">{w.mult.toFixed(2)}x</div>
                </div>
                <div className="rounded-full h-[36px] px-4 flex flex-col items-center justify-center" style={{ background: C.green }}>
                  <div className="text-[10px] leading-none text-white/90">Win {CUR}</div>
                  <div className="text-[15px] font-bold leading-tight">{fmt(w.win)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* bet panels */}
        {BetPanel(0)}
        {showSecond && BetPanel(1)}

        {/* bets widget */}
        <div className="rounded-[18px] mx-1.5 mt-1.5 p-2" style={{ background: C.panel }}>
          <div className="flex rounded-full p-[3px]" style={{ background: C.dark }}>
            {([["all", "All Bets"], ["prev", "Previous"], ["top", "Top"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setBetsTab(k)} className="flex-1 py-[6px] rounded-full text-[13px]" style={{ background: betsTab === k ? C.tab : "transparent", color: betsTab === k ? "#fff" : C.muted }}>{l}</button>
            ))}
          </div>

          {betsTab === "all" && (
            <>
              <div className="mt-2 rounded-xl px-2.5 py-2 flex items-center justify-between" style={{ background: C.dark }}>
                <div>
                  <div className="flex">
                    {[phone, ...bots.slice(0, 2).map((b) => b.seed)].map((sd, i) => (
                      <span key={sd + i} style={{ marginLeft: i ? -8 : 0 }}><Avatar seed={sd} size={26} /></span>
                    ))}
                  </div>
                  <div className="text-[12.5px] text-[#c9cbcd] mt-1">{cashedRound}/{totalBetsRound} <span className="text-[#7c7e81]">Bets</span></div>
                </div>
                <div className="text-right">
                  <div className="text-[19px] font-bold">{fmt(totalWinRound)}</div>
                  <div className="text-[12px] text-[#7c7e81]">Total win {CUR}</div>
                </div>
              </div>
              <div className="h-[3px] rounded-full mt-1.5 overflow-hidden" style={{ background: C.dark }}>
                <div className="h-full" style={{ width: `${totalBetsRound ? (cashedRound / totalBetsRound) * 100 : 0}%`, background: C.green, transition: "width .2s" }} />
              </div>
              <ListHead />
              {roundRows.map((r) => <BetRow key={r.id} r={r} />)}
              {bots.slice(0, 60).map((b) => <BotRow key={b.id} b={b} />)}
              {!roundRows.length && !bots.length && <Empty text="Waiting for bets…" />}
            </>
          )}

          {betsTab === "prev" && (
            <>
              <div className="mt-2 rounded-xl py-2.5 text-center" style={{ background: C.dark }}>
                <div className="text-[12.5px] text-[#c9cbcd]">Round Result</div>
                <div className="text-[24px] font-bold" style={{ color: prevRound ? multColor(prevRound.crash) : "#fff" }}>{prevRound ? `${prevRound.crash.toFixed(2)}x` : "-"}</div>
              </div>
              <ListHead />
              {prevRows.map((r) => <BetRow key={r.id} r={r} />)}
              {prevBots.slice(0, 60).map((b) => <BotRow key={b.id} b={b} />)}
              {!prevRows.length && !prevBots.length && <Empty text="No bets in the previous round" />}
            </>
          )}

          {betsTab === "top" && (
            <>
              <div className="grid grid-cols-3 gap-1 mt-2">
                {([["x", "X"], ["win", "Win"], ["rounds", "Rounds"]] as const).map(([k, l]) => (
                  <button key={k} onClick={() => setTopBy(k)} className="py-[6px] rounded-lg text-[13px]" style={{ background: topBy === k ? C.tab : "transparent", color: topBy === k ? "#fff" : C.muted }}>{l}</button>
                ))}
                {([["day", "Day"], ["month", "Month"], ["year", "Year"]] as const).map(([k, l]) => (
                  <button key={k} onClick={() => setTopPeriod(k)} className="py-[6px] rounded-lg text-[13px]" style={{ background: topPeriod === k ? C.tab : "transparent", color: topPeriod === k ? "#fff" : C.muted }}>{l}</button>
                ))}
              </div>
              <div className="mt-2 flex flex-col gap-1.5">
                {topBy === "rounds"
                  ? topRows.rounds.length ? topRows.rounds.map((r) => (
                    <div key={r.key} className="flex items-center justify-between rounded-xl px-3 h-[44px]" style={{ background: C.dark }}>
                      <div className="text-[12px] text-[#9ea0a3]">{new Date(r.start).toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" })}</div>
                      <div className="text-[12px] text-[#7c7e81]">Round {roundLabel(r.key)}</div>
                      <div className="text-[15px] font-bold" style={{ color: multColor(r.crash) }}>{r.crash.toFixed(2)}x</div>
                    </div>
                  )) : <Empty text="No rounds yet" />
                  : topRows.bets.length ? topRows.bets.map((r) => (
                    <div key={r.id} className="flex items-center justify-between rounded-xl px-3 h-[50px]" style={{ background: C.dark }}>
                      <div className="flex items-center gap-2"><Avatar seed={phone} size={28} /><div className="leading-tight"><div className="text-[12.5px]">{maskPhone(phone)}</div><div className="text-[11px] text-[#7c7e81]">{new Date(r.time).toLocaleDateString("en-GB")}</div></div></div>
                      <div className="text-[12px] text-[#9ea0a3] leading-tight text-right">Bet {fmt(r.amount)}<br /><span style={{ color: multColor(r.mult || 1) }}>{(r.mult || 0).toFixed(2)}x</span></div>
                      <div className="text-[14px] font-bold text-right">{fmt(r.win || 0)}<div className="text-[10.5px] font-normal text-[#7c7e81]">Win {CUR}</div></div>
                    </div>
                  )) : <Empty text="Your biggest wins will appear here" />}
              </div>
            </>
          )}
        </div>
      </div>

      {/* modals */}
      {modal && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center pt-10 px-3" style={{ background: "rgba(0,0,0,.7)" }} onClick={() => setModal(null)}>
          <div className="w-full max-w-[460px] rounded-lg overflow-hidden max-h-[85vh] flex flex-col" style={{ background: "#202124" }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 h-[48px]" style={{ background: C.panel }}>
              <span className="text-[15px] font-bold tracking-wide">{modal === "history" ? "MY BET HISTORY" : modal === "limits" ? "GAME LIMITS" : modal === "how" ? "HOW TO PLAY?" : "GAME RULES"}</span>
              <button onClick={() => setModal(null)} aria-label="Close"><X size={20} color="#9ea0a3" /></button>
            </div>
            <div className="overflow-y-auto p-3 text-[13.5px] text-[#c9cbcd]">
              {modal === "limits" && (
                <div className="flex flex-col gap-1.5">
                  {[["Minimum bet " + CUR + ":", fmt(MIN_BET)], ["Maximum bet " + CUR + ":", fmt(MAX_BET)], ["Maximum win for one bet " + CUR + ":", fmt(MAX_WIN)]].map(([a, b]) => (
                    <div key={a} className="flex justify-between items-center rounded-full px-4 h-[40px]" style={{ background: C.dark }}>
                      <span>{a}</span><span className="px-3 py-1 rounded-full text-[#3bc117] font-bold" style={{ background: "#123405", border: "1px solid #427f00" }}>{b}</span>
                    </div>
                  ))}
                </div>
              )}
              {modal === "history" && (
                rows.length ? (
                  <div>
                    <div className="grid grid-cols-[1.2fr_1fr_.8fr_1fr] px-2 pb-1 text-[11.5px] text-[#7c7e81]"><span>Date</span><span>Bet {CUR}</span><span>X</span><span className="text-right">Cash out {CUR}</span></div>
                    {rows.slice(0, 100).map((r) => (
                      <div key={r.id} className="grid grid-cols-[1.2fr_1fr_.8fr_1fr] items-center px-2 h-[40px] mb-[3px] rounded-lg text-[12.5px]" style={{ background: (r.win || 0) > 0 ? "#123405" : C.dark }}>
                        <span className="text-[11.5px] leading-tight">{new Date(r.time).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}<br /><span className="text-[#7c7e81]">{new Date(r.time).toLocaleDateString("en-GB")}</span></span>
                        <span className="text-white">{fmt(r.amount)}</span>
                        <span style={{ color: r.mult ? multColor(r.mult) : "#7c7e81" }}>{r.mult ? `${r.mult.toFixed(2)}x` : r.win === 0 ? `✕ ${r.crash?.toFixed(2) ?? ""}x` : "…"}</span>
                        <span className="text-right text-white">{(r.win || 0) > 0 ? fmt(r.win!) : ""}</span>
                      </div>
                    ))}
                  </div>
                ) : <Empty text="No bets yet" />
              )}
              {modal === "how" && (
                <div className="flex flex-col gap-3">
                  {[["01", "Make a bet", "or even two at the same time and wait for the round to start."], ["02", "Look after the lucky plane.", "Your win is bet multiplied by the multiplier of the lucky plane."], ["03", "Cash Out", "before the plane flies away and the money is yours!"]].map(([n, t, d]) => (
                    <div key={n} className="rounded-xl p-3 flex gap-3" style={{ background: C.dark }}>
                      <span className="text-[24px] font-extrabold" style={{ color: C.red }}>{n}</span>
                      <div><div className="text-white font-bold">{t}</div><div>{d}</div></div>
                    </div>
                  ))}
                </div>
              )}
              {modal === "rules" && (
                <div className="flex flex-col gap-2 leading-relaxed">
                  <p>Make a bet before take-off, watch the multiplier grow as the plane flies, and cash out before it flies away. If you don’t cash out in time, the bet is lost.</p>
                  <p className="text-white font-bold mt-1">More details</p>
                  <ul className="list-disc pl-5 flex flex-col gap-1">
                    <li>The multiplier starts at 1x and grows as the plane takes off: multiplier = ⌊100 · e<sup>0.000083 · ms</sup>⌋ / 100.</li>
                    <li>Your win = bet × multiplier at the moment you cash out (max {fmt(MAX_WIN)} {CUR} per bet).</li>
                    <li>Every player sees the same rounds and the same results at the same time.</li>
                    <li>If the plane flies away at 1.25x, the multiplier reached 1.24x and then crashed: an Auto Cash Out at 1.25x loses.</li>
                    <li>You can play two bets at the same time. Add the second panel with the + button.</li>
                    <li>Cancel a bet any time before the round starts.</li>
                    <li>Auto bet places the same bet every round. Auto Cash Out cashes out automatically at your multiplier ({AUTO_MIN.toFixed(2)}x – {AUTO_MAX}x).</li>
                    <li>Bet limits: {fmt(MIN_BET)} – {fmt(MAX_BET)} {CUR}. Theoretical return to player: {(RTP * 100).toFixed(0)}%.</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <style>{`@keyframes avPop{from{transform:translateY(-12px);opacity:0}to{transform:none;opacity:1}}`}</style>
    </div>
  );
}

// ---------------- small components ----------------
function Switch({ on, onChange, disabled }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={() => onChange(!on)} className="relative w-[36px] h-[20px] rounded-full transition-colors disabled:opacity-50"
      style={{ background: on ? "#28a909" : "#141516", border: `1px solid ${on ? "#b2f2a3" : "#2c2d30"}` }} aria-pressed={on}>
      <span className="absolute top-[2px] w-[14px] h-[14px] rounded-full transition-all" style={{ left: on ? 18 : 3, background: on ? "#fff" : "#5d5f62" }} />
    </button>
  );
}
function MenuSwitch({ icon, label, on, onChange }: { icon: React.ReactNode; label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between px-3.5 h-[44px] border-t text-[14px] text-[#d6d8da]" style={{ borderColor: "#363739" }}>
      <span className="flex items-center gap-3"><span className="text-[#9ea0a3]">{icon}</span>{label}</span>
      <Switch on={on} onChange={onChange} />
    </div>
  );
}
function Avatar({ seed, size }: { seed: string; size: number }) {
  let h = 0; for (const ch of seed || "x") h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  return (
    <span className="inline-flex items-center justify-center rounded-full shrink-0 font-bold text-white" style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg,hsl(${hue},70%,45%),hsl(${(hue + 60) % 360},70%,30%))`, border: "1.5px solid #3bc117" }}>
      {(seed || "P").slice(-1)}
    </span>
  );
}
function ListHead() {
  return (
    <div className="grid grid-cols-[1.3fr_1fr_.7fr_1fr] px-2.5 pt-2.5 pb-1 text-[11.5px] text-[#7c7e81]">
      <span>Player</span><span>Bet {CUR}</span><span>X</span><span className="text-right">Win {CUR}</span>
    </div>
  );
}
function Empty({ text }: { text: string }) {
  return <div className="text-center text-[12.5px] text-[#6c6e71] py-6">{text}</div>;
}
