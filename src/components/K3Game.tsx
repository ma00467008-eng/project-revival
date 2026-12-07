import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Volume2, VolumeX, RefreshCw, Wallet, Megaphone, BookOpen, X, Check, ChevronLeft, ChevronRight } from "lucide-react";

// ============================================================== //
// K3 LOTRE (1Min / 3Min / 5Min / 10Min)                           //
// Layout and sizes follow PakVIP K3 (1rem = 37.5px at 375px):    //
// - Mode cards 88px, dice cage 116px with three 86px dice        //
// - Bet tabs 40px: Total / 2 same / 3 same / Different           //
// - Total balls 44px, Big/Small/Odd/Even 44px, pick buttons 35px //
// - Global results from the same K3 draw feed PakVIP uses        //
// ============================================================== //

type ModeKey = "1m" | "3m" | "5m" | "10m";
type Mode = { key: ModeKey; label: string; short: string; sec: number; code: string; feed: string };
export const K3_MODES: Mode[] = [
  { key: "1m", label: "K3 1Min", short: "1Min", sec: 60, code: "10101", feed: "1M" },
  { key: "3m", label: "K3 3Min", short: "3Min", sec: 180, code: "10102", feed: "3M" },
  { key: "5m", label: "K3 5Min", short: "5Min", sec: 300, code: "10103", feed: "5M" },
  { key: "10m", label: "K3 10Min", short: "10Min", sec: 600, code: "10104", feed: "10M" },
];
const modeOf = (k: ModeKey) => K3_MODES.find((m) => m.key === k)!;

const DAY = 86400000;
const FEE = 0.02;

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
function currentPeriod(mode: Mode) {
  const now = serverNow();
  const dayStart = Math.floor(now / DAY) * DAY;
  const elapsed = Math.floor((now - dayStart) / 1000);
  const idx = Math.floor(elapsed / mode.sec);
  const id = `${ymd(dayStart)}${mode.code}${pad(idx + 1, 4)}`;
  const endAt = dayStart + (idx + 1) * mode.sec * 1000;
  const remaining = Math.max(0, Math.floor((endAt - now) / 1000));
  return { id, remaining };
}

// ---------- colors (same palette as your Win Go games) ----------
const C = {
  bg: "#15131E",
  card: "#201D2B",
  card2: "#282537",
  card3: "#1A1824",
  border: "rgba(255,255,255,0.08)",
  text: "#E6EBF0",
  text2: "#9EA2A8",
  text3: "#6B6F78",
  green: "#18B660",
  red: "#FD565C",
  violet: "#B659FE",
  big: "#FFA82E",
  small: "#5088D3",
  cyan: "#21D9CC",
  lime: "#BED921",
};
const GRAD = `linear-gradient(90deg, ${C.cyan}, ${C.lime})`;

// ---------- odds (PakVIP K3 standard) ----------
const SUM_ODDS: Record<number, number> = {
  3: 207.36, 4: 69.12, 5: 34.56, 6: 20.74, 7: 13.83, 8: 9.88, 9: 8.3, 10: 7.68,
  11: 7.68, 12: 8.3, 13: 9.88, 14: 13.83, 15: 20.74, 16: 34.56, 17: 69.12, 18: 207.36,
};
const ODDS = {
  bsoe: 1.92,
  pair: 13.83,
  pairSingle: 69.12,
  triple: 207.36,
  anyTriple: 34.56,
  diff3: 34.56,
  consec: 8.64,
  diff2: 6.91,
};

// ---------- picks ----------
type Pick =
  | { kind: "sum"; n: number }
  | { kind: "big" | "small" | "odd" | "even" }
  | { kind: "pair"; d: number }
  | { kind: "pairSingle"; d: number; e: number }
  | { kind: "triple"; d: number }
  | { kind: "anyTriple" }
  | { kind: "diff3"; ds: number[] }
  | { kind: "consec" }
  | { kind: "diff2"; ds: number[] };

function pickLabel(p: Pick): string {
  switch (p.kind) {
    case "sum": return `Total ${p.n}`;
    case "big": return "Big";
    case "small": return "Small";
    case "odd": return "Odd";
    case "even": return "Even";
    case "pair": return `${p.d}${p.d}`;
    case "pairSingle": return `${p.d}${p.d}+${p.e}`;
    case "triple": return `${p.d}${p.d}${p.d}`;
    case "anyTriple": return "Any 3 same";
    case "diff3": return `3 different ${p.ds.join("")}`;
    case "consec": return "3 continuous";
    case "diff2": return `2 different ${p.ds.join("")}`;
  }
}
function oddsOf(p: Pick): number {
  if (p.kind === "sum") return SUM_ODDS[p.n]!;
  if (p.kind === "big" || p.kind === "small" || p.kind === "odd" || p.kind === "even") return ODDS.bsoe;
  return ODDS[p.kind];
}
function checkWin(p: Pick, dice: number[]): boolean {
  const sum = dice[0]! + dice[1]! + dice[2]!;
  const cnt = (d: number) => dice.filter((x) => x === d).length;
  const allSame = dice[0] === dice[1] && dice[1] === dice[2];
  const distinct = new Set(dice).size === 3;
  switch (p.kind) {
    case "sum": return sum === p.n;
    case "big": return sum >= 11;
    case "small": return sum <= 10;
    case "odd": return sum % 2 === 1;
    case "even": return sum % 2 === 0;
    case "pair": return cnt(p.d) === 2;
    case "pairSingle": return cnt(p.d) === 2 && cnt(p.e) === 1;
    case "triple": return cnt(p.d) === 3;
    case "anyTriple": return allSame;
    case "diff3": return distinct && p.ds.every((d) => dice.includes(d));
    case "consec": {
      if (!distinct) return false;
      const s = [...dice].sort((a, b) => a - b);
      return s[1] === s[0]! + 1 && s[2] === s[1]! + 1;
    }
    case "diff2": return p.ds[0] !== p.ds[1] && p.ds.every((d) => dice.includes(d));
  }
}
function combos(arr: number[], k: number): number[][] {
  if (k === 0) return [[]];
  const out: number[][] = [];
  arr.forEach((v, i) => combos(arr.slice(i + 1), k - 1).forEach((c) => out.push([v, ...c])));
  return out;
}

// ---------- dice ----------
const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};
function Die({ n, size = 40 }: { n: number; size?: number }) {
  const red = n === 1 || n === 4;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="shrink-0">
      <rect x="3" y="3" width="94" height="94" rx="20" fill="#FFFFFF" stroke="#D9D9D9" strokeWidth="3" />
      {(PIPS[n] || []).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={n === 1 ? 14 : 9.5} fill={red ? "#E93333" : "#222222"} />
      ))}
    </svg>
  );
}

// ---------- sound ----------
let audioCtx: AudioContext | null = null;
function beep(freq: number, dur: number) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.2, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch {}
}

// ---------- storage ----------
type DrawRow = { id: string; dice: number[]; sum: number };
type BetRecord = {
  betId: string;
  period: string;
  mode: ModeKey;
  pick: Pick;
  amount: number;
  contract: number;
  createdAt: number;
  settled: boolean;
  won?: boolean;
  dice?: number[];
  payout?: number;
};
const FEED_KEY = (k: ModeKey) => `winzo_k3_feed_${k}`;
const LEGACY_BET_KEY = "winzo_k3_user_bets";
const BET_KEY = (phone: string) => `winzo_k3_bets_${phone || "guest"}`;
const HISTORY_MAX = 500; // 50 pages x 10 results
const BETS_MAX = 5000;
function loadHistory(k: ModeKey): DrawRow[] {
  try {
    const v = JSON.parse(localStorage.getItem(FEED_KEY(k)) || "[]");
    return Array.isArray(v) ? v.filter((r) => r && typeof r.id === "string" && Array.isArray(r.dice) && r.dice.length === 3) : [];
  } catch { return []; }
}
function saveHistory(k: ModeKey, rows: DrawRow[]) {
  try { localStorage.setItem(FEED_KEY(k), JSON.stringify(rows.slice(0, HISTORY_MAX))); } catch {}
}
const validBet = (b: any) => b && typeof b.betId === "string" && b.pick && typeof b.mode === "string";
function loadBets(phone: string): BetRecord[] {
  try {
    let raw = localStorage.getItem(BET_KEY(phone));
    if (raw === null) {
      // one-time move of bets saved before history was kept per player
      raw = localStorage.getItem(LEGACY_BET_KEY) || "[]";
      localStorage.setItem(BET_KEY(phone), raw);
      localStorage.removeItem(LEGACY_BET_KEY);
    }
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter(validBet) : [];
  } catch { return []; }
}
function saveBets(phone: string, list: BetRecord[]) {
  try { localStorage.setItem(BET_KEY(phone), JSON.stringify(list.slice(0, BETS_MAX))); }
  catch { try { localStorage.setItem(BET_KEY(phone), JSON.stringify(list.slice(0, 1000))); } catch {} }
}
// keep every result we have seen (newest first), not just the latest 10 from the feed
function mergeHistory(k: ModeKey, fresh: DrawRow[]): DrawRow[] {
  const map = new Map(loadHistory(k).map((r) => [r.id, r]));
  for (const r of fresh) map.set(r.id, r);
  const rows = [...map.values()].sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0)).slice(0, HISTORY_MAX);
  saveHistory(k, rows);
  return rows;
}
async function fetchModeFeed(k: ModeKey): Promise<DrawRow[] | null> {
  try {
    const res = await fetch(`https://draw.ar-lottery01.com/K3/K3_${modeOf(k).feed}/GetHistoryIssuePage.json?_t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    const list = data?.data?.list;
    if (!Array.isArray(list)) return null;
    const rows: DrawRow[] = [];
    for (const it of list) {
      const prem = String(it?.premium ?? "");
      if (!/^[1-6]{3}$/.test(prem)) continue;
      const dice = prem.split("").map(Number);
      rows.push({ id: String(it.issueNumber), dice, sum: dice[0]! + dice[1]! + dice[2]! });
    }
    return rows.length ? mergeHistory(k, rows) : null;
  } catch { return null; }
}

const money = (n: number) => n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const drawType = (dice: number[]) => {
  const s = new Set(dice).size;
  if (s === 1) return "3 same numbers";
  if (s === 2) return "2 same numbers";
  const t = [...dice].sort((a, b) => a - b);
  if (t[1] === t[0]! + 1 && t[2] === t[1]! + 1) return "3 continuous";
  return "3 different numbers";
};

type BetTab = "total" | "two" | "three" | "diff";

// ============================================================== //
export default function K3Game({
  phone,
  balance,
  onClose,
  onAdjustBalance,
  onRecordBet,
  onSettleBet,
  onDeposit,
  onWithdraw,
  onToast,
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
  const [modeKey, setModeKey] = useState<ModeKey>("1m");
  const mode = useMemo(() => modeOf(modeKey), [modeKey]);
  const [cur, setCur] = useState(() => currentPeriod(mode));
  const [sound, setSound] = useState(true);
  const [history, setHistory] = useState<DrawRow[]>(() => loadHistory(modeKey));
  const [bets, setBets] = useState<BetRecord[]>(() => loadBets(phone));
  const [minePage, setMinePage] = useState(1);
  const [feedVer, setFeedVer] = useState(0);
  const [tab, setTab] = useState<"history" | "chart" | "mine">("history");
  const [page, setPage] = useState(1);
  const [betTab, setBetTab] = useState<BetTab>("total");

  // selections
  const [selSums, setSelSums] = useState<Pick[]>([]);
  const [selPairs, setSelPairs] = useState<number[]>([]);
  const [selPS, setSelPS] = useState<number[]>([]);
  const [selSingles, setSelSingles] = useState<number[]>([]);
  const [selTriples, setSelTriples] = useState<number[]>([]);
  const [selAnyTriple, setSelAnyTriple] = useState(false);
  const [selD3, setSelD3] = useState<number[]>([]);
  const [selConsec, setSelConsec] = useState(false);
  const [selD2, setSelD2] = useState<number[]>([]);

  const [unit, setUnit] = useState(1);
  const [qty, setQty] = useState(1);
  const [agreed, setAgreed] = useState(true);
  const [popup, setPopup] = useState<{ won: boolean; dice: number[]; total: number; period: string; label: string } | null>(null);
  const [autoClose, setAutoClose] = useState(true);
  const [showRules, setShowRules] = useState<"how" | "presale" | null>(null);
  const [rolling, setRolling] = useState(false);

  useEffect(() => { syncServerTime(); }, []);
  useEffect(() => {
    setHistory(loadHistory(modeKey));
    setCur(currentPeriod(mode));
    setPage(1);
  }, [modeKey, mode]);

  const clearSel = useCallback(() => {
    setSelSums([]); setSelPairs([]); setSelPS([]); setSelSingles([]); setSelTriples([]);
    setSelAnyTriple(false); setSelD3([]); setSelConsec(false); setSelD2([]);
  }, []);
  useEffect(() => { clearSel(); }, [betTab, modeKey, clearSel]);

  // global feed
  const fetchFeed = useCallback(async () => {
    const rows = await fetchModeFeed(mode.key);
    if (!rows) return;
    setHistory((prev) => {
      if (prev[0]?.id !== rows[0]?.id) { setRolling(true); setTimeout(() => setRolling(false), 1200); }
      return rows;
    });
  }, [mode]);

  // also collect the other modes' results, so their history grows and older bets get settled
  useEffect(() => {
    let off = false;
    Promise.all(K3_MODES.filter((m) => m.key !== modeKey).map((m) => fetchModeFeed(m.key))).then(() => { if (!off) setFeedVer((v) => v + 1); });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchFeed();
    const t = setInterval(fetchFeed, 10000);
    return () => clearInterval(t);
  }, [fetchFeed]);

  useEffect(() => {
    const t = setInterval(() => {
      setCur((prev) => {
        const next = currentPeriod(mode);
        if (sound && next.remaining <= 5 && next.remaining > 0 && next.remaining !== prev.remaining) beep(next.remaining === 1 ? 880 : 520, 0.15);
        if (next.id !== prev.id) setTimeout(fetchFeed, 2000);
        return next;
      });
    }, 500);
    return () => clearInterval(t);
  }, [mode, sound, fetchFeed]);

  // settle
  const lastPopupRef = useRef("");
  useEffect(() => {
    const map = new Map(history.map((h) => [h.id, h.dice]));
    const others = new Map<ModeKey, Map<string, number[]>>();
    const mapOf = (m: ModeKey) => {
      if (m === modeKey) return map;
      let x = others.get(m);
      if (!x) { x = new Map(loadHistory(m).map((h) => [h.id, h.dice])); others.set(m, x); }
      return x;
    };
    setBets((prev) => {
      let changed = false;
      const won: Record<string, number> = {};
      const done: Record<string, boolean> = {};
      const next = prev.map((b) => {
        if (b.settled) return b;
        const dice = mapOf(b.mode).get(b.period);
        if (!dice) return b;
        changed = true;
        const w = checkWin(b.pick, dice);
        const payout = w ? Math.round(b.contract * oddsOf(b.pick) * 100) / 100 : 0;
        if (w) onAdjustBalance(payout);
        onSettleBet?.(b.betId, w, payout);
        if (b.mode === modeKey) {
          won[b.period] = (won[b.period] || 0) + payout;
          done[b.period] = true;
        }
        return { ...b, settled: true, won: w, dice, payout };
      });
      if (changed) {
        saveBets(phone, next);
        const period = Object.keys(done).sort().pop();
        if (period && period !== lastPopupRef.current) {
          lastPopupRef.current = period;
          const total = won[period] || 0;
          if (sound) beep(total > 0 ? 987 : 300, 0.3);
          setPopup({ won: total > 0, dice: map.get(period)!, total, period, label: mode.short });
        }
      }
      return changed ? next : prev;
    });
  }, [history, feedVer, phone, modeKey, mode.short, onAdjustBalance, onSettleBet, sound]);

  useEffect(() => {
    if (!popup || !autoClose) return;
    const t = setTimeout(() => setPopup(null), 3000);
    return () => clearTimeout(t);
  }, [popup, autoClose]);

  const inLock = cur.remaining <= 5;
  useEffect(() => { if (inLock) clearSel(); }, [inLock, clearSel]);
  const digits = useMemo(() => `${pad(Math.floor(cur.remaining / 60), 2)}:${pad(cur.remaining % 60, 2)}`.split(""), [cur.remaining]);
  const latest = history[0];

  // build bet list from selections
  const picks: Pick[] = useMemo(() => {
    const out: Pick[] = [];
    if (betTab === "total") out.push(...selSums);
    if (betTab === "two") {
      selPairs.forEach((d) => out.push({ kind: "pair", d }));
      selPS.forEach((d) => selSingles.forEach((e) => { if (e !== d) out.push({ kind: "pairSingle", d, e }); }));
    }
    if (betTab === "three") {
      selTriples.forEach((d) => out.push({ kind: "triple", d }));
      if (selAnyTriple) out.push({ kind: "anyTriple" });
    }
    if (betTab === "diff") {
      if (selD3.length >= 3) combos([...selD3].sort(), 3).forEach((ds) => out.push({ kind: "diff3", ds }));
      if (selConsec) out.push({ kind: "consec" });
      if (selD2.length >= 2) combos([...selD2].sort(), 2).forEach((ds) => out.push({ kind: "diff2", ds }));
    }
    return out;
  }, [betTab, selSums, selPairs, selPS, selSingles, selTriples, selAnyTriple, selD3, selConsec, selD2]);

  const perBet = unit * qty;
  const totalBet = perBet * picks.length;

  const guard = () => {
    if (inLock) { onToast?.("Betting closed for this period", "error"); return false; }
    return true;
  };
  const toggle = (arr: number[], set: (v: number[]) => void, v: number) => {
    if (!guard()) return;
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  };
  const toggleSum = (p: Pick) => {
    if (!guard()) return;
    const key = pickLabel(p);
    setSelSums((s) => (s.some((x) => pickLabel(x) === key) ? s.filter((x) => pickLabel(x) !== key) : [...s, p]));
  };
  const sumOn = (p: Pick) => selSums.some((x) => pickLabel(x) === pickLabel(p));

  const confirmBet = () => {
    if (!picks.length || !guard()) return;
    if (!agreed) { onToast?.("Please agree to the pre-sale rules", "error"); return; }
    if (totalBet > balance) { onToast?.("Insufficient balance", "error"); return; }
    onAdjustBalance(-totalBet);
    const recs: BetRecord[] = picks.map((p, i) => {
      const id = (onRecordBet?.(perBet, { round: cur.id, pick: pickLabel(p) }) as string) || `k3_${Date.now()}_${i}`;
      return {
        betId: id, period: cur.id, mode: modeKey, pick: p, amount: perBet,
        contract: Math.round(perBet * (1 - FEE) * 100) / 100, createdAt: serverNow(), settled: false,
      };
    });
    setBets((prev) => { const n = [...recs, ...prev]; saveBets(phone, n); return n; });
    onToast?.(`Bet placed for ${cur.id}`, "success");
    if (sound) beep(740, 0.12);
    clearSel();
  };

  const pageSize = 10;
  const totalPages = Math.min(50, Math.max(1, Math.ceil(history.length / pageSize)));
  const rows = history.slice((page - 1) * pageSize, page * pageSize);
  const myRows = bets; // every bet in every mode, newest first
  const mineTotal = Math.max(1, Math.ceil(myRows.length / pageSize));
  const mineRows = myRows.slice((minePage - 1) * pageSize, minePage * pageSize);

  const pickBtn = (on: boolean, bg: string) => ({
    background: bg,
    opacity: on ? 1 : 0.5,
    boxShadow: on ? "0 0 0 2px #fff inset" : "none",
  });
  const Tick = () => (
    <span className="absolute bottom-0 right-0 w-4 h-4 rounded-tl-md flex items-center justify-center" style={{ background: "#fff" }}>
      <Check className="w-3 h-3" style={{ color: "#000" }} />
    </span>
  );

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto select-none" style={{ backgroundColor: C.bg, color: C.text }}>
      {/* Top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b" style={{ backgroundColor: C.card, borderColor: C.border }}>
        <button onClick={onClose} className="p-2 -ml-2 rounded-full hover:bg-white/10 active:scale-95 transition"><ArrowLeft className="w-5 h-5" /></button>
        <span className="font-extrabold text-base tracking-wide">K3 Lotre</span>
        <div className="flex items-center gap-2">
          <button onClick={() => setSound((s) => !s)} className="p-2 rounded-full hover:bg-white/10" style={{ color: sound ? C.cyan : C.text3 }}>
            {sound ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
          <button onClick={fetchFeed} className="p-2 rounded-full hover:bg-white/10" style={{ color: C.cyan }}><RefreshCw className="w-5 h-5" /></button>
        </div>
      </div>

      <div className="flex-1 pb-20 max-w-md mx-auto w-full">
        {/* Wallet */}
        <div className="mx-3.5 mt-3 rounded-2xl p-4 text-center border shadow-lg" style={{ backgroundColor: C.card, borderColor: C.border }}>
          <div className="text-3xl font-black tracking-tight">Rs {money(balance)}</div>
          <div className="flex items-center justify-center gap-1.5 text-xs mt-1 font-semibold" style={{ color: C.text2 }}>
            <Wallet className="w-3.5 h-3.5" style={{ color: C.cyan }} /> Wallet balance
          </div>
          <div className="grid grid-cols-2 gap-3 mt-3.5">
            <button onClick={onWithdraw} className="h-10 rounded-full font-bold text-sm text-white" style={{ backgroundColor: C.red }}>Withdraw</button>
            <button onClick={onDeposit} className="h-10 rounded-full font-bold text-sm text-white" style={{ backgroundColor: C.green }}>Deposit</button>
          </div>
        </div>

        {/* Notice */}
        <div className="mx-3.5 mt-3 rounded-full px-3.5 py-2 flex items-center gap-2 overflow-hidden border" style={{ backgroundColor: C.card, borderColor: C.border }}>
          <Megaphone className="w-4 h-4 shrink-0" style={{ color: C.cyan }} />
          <div className="flex-1 overflow-hidden whitespace-nowrap text-xs" style={{ color: C.text2 }}>
            <div className="inline-block animate-[k3marquee_20s_linear_infinite]">The player predicts 3 DICE numbers, the winning rate is high, the gameplay is simple, and it is easy to win.</div>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0" style={{ background: GRAD, color: "#000" }}>Detail</span>
        </div>

        {/* Mode cards (88px) */}
        <div className="mx-3.5 mt-3 grid grid-cols-4 gap-1.5 rounded-2xl p-1.5 border" style={{ backgroundColor: C.card, borderColor: C.border }}>
          {K3_MODES.map((m) => {
            const on = m.key === modeKey;
            return (
              <button key={m.key} onClick={() => setModeKey(m.key)}
                className="h-[88px] rounded-xl flex flex-col items-center justify-center gap-1 transition-all active:scale-95"
                style={on ? { background: `linear-gradient(180deg, ${C.cyan}, ${C.lime})`, color: "#000" } : { backgroundColor: C.card3, color: C.text2 }}>
                <div className="w-10 h-10 rounded-full flex items-center justify-center border"
                  style={{ borderColor: on ? "rgba(0,0,0,0.35)" : C.border, backgroundColor: on ? "rgba(255,255,255,0.25)" : "transparent" }}>
                  <svg viewBox="0 0 24 24" className="w-5 h-5">
                    <circle cx="12" cy="12" r="9" stroke={on ? "#000" : C.text2} strokeWidth="2" fill="none" />
                    <path d="M12 7v5l3 2" stroke={on ? "#000" : C.text2} strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="text-[11px] font-bold leading-tight text-center">K3 Lotre<br />{m.short}</span>
              </button>
            );
          })}
        </div>

        {/* Period + timer + dice cage */}
        <div className="mx-3.5 mt-3 rounded-2xl p-3.5 border shadow-lg" style={{ backgroundColor: C.card, borderColor: C.border }}>
          <div className="flex items-center justify-between h-6 text-xs font-semibold" style={{ color: C.text2 }}>
            <div className="flex items-center gap-2">
              <span>Period</span>
              <button onClick={() => setShowRules("how")} className="h-[23px] px-2.5 rounded-full flex items-center gap-1 text-[11px] font-bold border"
                style={{ borderColor: C.cyan, color: C.cyan }}>
                <BookOpen className="w-3.5 h-3.5" /> How to play
              </button>
            </div>
            <span>Time remaining</span>
          </div>
          <div className="flex items-center justify-between h-[30px] mt-1">
            <span className="font-bold text-lg tracking-wide">{cur.id}</span>
            <div className="flex items-center gap-0.5">
              {digits.map((d, i) => d === ":" ? (
                <span key={i} className="w-3 text-center font-bold text-lg" style={{ color: C.cyan }}>:</span>
              ) : (
                <span key={`${i}${d}`} className="w-5 h-[30px] rounded flex items-center justify-center font-bold text-lg animate-[k3flip_.25s_ease-out]"
                  style={{ backgroundColor: C.card2, color: C.cyan }}>{d}</span>
              ))}
            </div>
          </div>

          {/* Dice cage: 116px, green frame, dark inner box, three ~86px dice */}
          <div className="relative mt-[18px] h-[116px] rounded-[7px] p-2.5" style={{ background: "#00B977" }}>
            <span className="absolute -left-[5px] top-1/2 -translate-y-1/2 w-[5px] h-[26px] rounded-l-[5px]" style={{ background: "#008B59" }} />
            <span className="absolute -right-[5px] top-1/2 -translate-y-1/2 w-[5px] h-[26px] rounded-r-[5px]" style={{ background: "#008B59" }} />
            <div className="h-full w-full rounded-[5px] flex items-center justify-between px-[5px] gap-[7px]" style={{ background: "#003C26" }}>
              {(latest?.dice || [1, 2, 3]).map((d, i) => (
                <div key={i} className="flex-1 h-[86px] rounded-[5px] flex items-center justify-center"
                  style={{ background: "#727272", boxShadow: "inset 0 -5px 5px rgba(0,0,0,.3), inset 0 5px 5px rgba(0,0,0,.3)" }}>
                  <div className={rolling ? "animate-[k3roll_.3s_linear_infinite]" : ""}>
                    <Die n={rolling ? ((d + i + Math.floor(Date.now() / 150)) % 6) + 1 : d} size={60} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          {latest && (
            <div className="mt-2 text-center text-xs" style={{ color: C.text2 }}>
              Last result {latest.id.slice(-4)}: <b style={{ color: C.text }}>{latest.sum}</b> · {latest.sum >= 11 ? "Big" : "Small"} · {latest.sum % 2 ? "Odd" : "Even"}
            </div>
          )}
        </div>

        {/* Betting area */}
        <div className="mx-3.5 mt-3 rounded-2xl relative border shadow-lg overflow-hidden" style={{ backgroundColor: C.card, borderColor: C.border }}>
          {/* Bet tabs 40px */}
          <div className="h-10 flex justify-between gap-[3px]">
            {([["total", "Total"], ["two", "2 same"], ["three", "3 same"], ["diff", "Different"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setBetTab(k)} className="flex-1 rounded-t-[5px] text-[11px] font-bold"
                style={betTab === k ? { background: GRAD, color: "#000" } : { backgroundColor: C.card2, color: C.text2 }}>{l}</button>
            ))}
          </div>

          <div className="p-3">
            {/* TOTAL */}
            {betTab === "total" && (
              <>
                <div className="grid grid-cols-4">
                  {Array.from({ length: 16 }, (_, i) => i + 3).map((n) => {
                    const p: Pick = { kind: "sum", n };
                    const on = sumOn(p);
                    const red = n % 2 === 1;
                    return (
                      <button key={n} onClick={() => toggleSum(p)} className="h-[60px] mt-2 flex flex-col items-center justify-center active:scale-95 transition">
                        <span className="w-11 h-11 rounded-full flex items-center justify-center font-black text-2xl"
                          style={{
                            background: on ? (red ? C.red : C.green) : "#fff",
                            color: on ? "#fff" : red ? C.red : C.green,
                            border: `3px solid ${red ? C.red : C.green}`,
                          }}>{n}</span>
                        <span className="text-[11px] mt-0.5" style={{ color: C.text2 }}>{SUM_ODDS[n]}X</span>
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-4 gap-[7px] mt-3">
                  {([["big", "Big", C.big], ["small", "Small", C.small], ["odd", "Odd", C.red], ["even", "Even", C.green]] as const).map(([k, l, bg]) => {
                    const p = { kind: k } as Pick;
                    const on = sumOn(p);
                    return (
                      <button key={k} onClick={() => toggleSum(p)} className="relative h-11 rounded-[5px] flex flex-col items-center justify-center text-white transition active:scale-95"
                        style={pickBtn(on, bg)}>
                        <span className="text-sm font-bold leading-tight">{l}</span>
                        <span className="text-[11px] leading-tight">{ODDS.bsoe}X</span>
                        {on && <Tick />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* 2 SAME */}
            {betTab === "two" && (
              <>
                <div className="flex items-center h-4 text-[13px]">2 matching numbers: odds ({ODDS.pair})</div>
                <div className="grid grid-cols-6 gap-2 my-2">
                  {[1, 2, 3, 4, 5, 6].map((d) => (
                    <button key={d} onClick={() => toggle(selPairs, setSelPairs, d)} className="relative h-[35px] rounded-[5px] text-sm font-bold text-white"
                      style={pickBtn(selPairs.includes(d), C.violet)}>{d}{d}{selPairs.includes(d) && <Tick />}</button>
                  ))}
                </div>
                <div className="flex items-center h-4 text-[13px] mt-3">A pair of unique numbers: odds ({ODDS.pairSingle})</div>
                <div className="grid grid-cols-6 gap-2 my-2">
                  {[1, 2, 3, 4, 5, 6].map((d) => (
                    <button key={d} onClick={() => toggle(selPS, setSelPS, d)} className="relative h-[35px] rounded-[5px] text-sm font-bold text-white"
                      style={pickBtn(selPS.includes(d), C.red)}>{d}{d}{selPS.includes(d) && <Tick />}</button>
                  ))}
                </div>
                <div className="grid grid-cols-6 gap-2 my-2">
                  {[1, 2, 3, 4, 5, 6].map((d) => (
                    <button key={d} onClick={() => toggle(selSingles, setSelSingles, d)} className="relative h-[35px] rounded-[5px] text-sm font-bold text-white"
                      style={pickBtn(selSingles.includes(d), C.green)}>{d}{selSingles.includes(d) && <Tick />}</button>
                  ))}
                </div>
              </>
            )}

            {/* 3 SAME */}
            {betTab === "three" && (
              <>
                <div className="flex items-center h-4 text-[13px] mb-2">3 of the same number: odds ({ODDS.triple})</div>
                <div className="grid grid-cols-6 gap-2 my-2">
                  {[1, 2, 3, 4, 5, 6].map((d) => (
                    <button key={d} onClick={() => toggle(selTriples, setSelTriples, d)} className="relative h-[35px] rounded-[5px] text-sm font-bold text-white"
                      style={pickBtn(selTriples.includes(d), C.violet)}>{d}{d}{d}{selTriples.includes(d) && <Tick />}</button>
                  ))}
                </div>
                <div className="flex items-center h-4 text-[13px] mt-3 mb-2">Any 3 of the same number: odds ({ODDS.anyTriple})</div>
                <button onClick={() => guard() && setSelAnyTriple((v) => !v)} className="relative w-full h-[35px] rounded-[5px] text-sm font-bold text-white"
                  style={pickBtn(selAnyTriple, C.red)}>Any 3 of the same number: odds{selAnyTriple && <Tick />}</button>
              </>
            )}

            {/* DIFFERENT */}
            {betTab === "diff" && (
              <>
                <div className="flex items-center h-4 text-[13px] mb-2">3 different numbers: odds ({ODDS.diff3})</div>
                <div className="grid grid-cols-6 gap-2 my-2">
                  {[1, 2, 3, 4, 5, 6].map((d) => (
                    <button key={d} onClick={() => toggle(selD3, setSelD3, d)} className="relative h-[35px] rounded-[5px] text-sm font-bold text-white"
                      style={pickBtn(selD3.includes(d), C.violet)}>{d}{selD3.includes(d) && <Tick />}</button>
                  ))}
                </div>
                <div className="flex items-center h-4 text-[13px] mt-3 mb-2">3 continuous numbers: odds ({ODDS.consec})</div>
                <button onClick={() => guard() && setSelConsec((v) => !v)} className="relative w-full h-[35px] rounded-[5px] text-sm font-bold text-white mb-[15px]"
                  style={pickBtn(selConsec, C.red)}>3 continuous numbers{selConsec && <Tick />}</button>
                <div className="flex items-center h-4 text-[13px] mb-2">2 different numbers: odds ({ODDS.diff2})</div>
                <div className="grid grid-cols-6 gap-2 my-2">
                  {[1, 2, 3, 4, 5, 6].map((d) => (
                    <button key={d} onClick={() => toggle(selD2, setSelD2, d)} className="relative h-[35px] rounded-[5px] text-sm font-bold text-white"
                      style={pickBtn(selD2.includes(d), C.violet)}>{d}{selD2.includes(d) && <Tick />}</button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* 5-second lock (115×180px digits) */}
          {inLock && (
            <div className="absolute inset-0 rounded-2xl flex items-center justify-center gap-4 z-20" style={{ backgroundColor: "rgba(0,0,0,0.6)" }}>
              {pad(cur.remaining, 2).split("").map((d, i) => (
                <div key={i} className="w-[115px] h-[180px] rounded-[15px] flex items-center justify-center font-black text-[140px] leading-none"
                  style={{ backgroundColor: C.card2, color: C.cyan }}>{d}</div>
              ))}
            </div>
          )}
        </div>

        {/* History tabs */}
        <div className="mx-3.5 mt-4 grid grid-cols-3 gap-2">
          {([["history", "Game history"], ["chart", "Chart"], ["mine", "My history"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className="h-9 rounded-xl text-xs font-bold"
              style={tab === k ? { background: GRAD, color: "#000" } : { backgroundColor: C.card, color: C.text2, border: `1px solid ${C.border}` }}>{l}</button>
          ))}
        </div>

        {tab === "history" && (
          <div className="mx-3.5 mt-3 rounded-2xl overflow-hidden border" style={{ backgroundColor: C.card, borderColor: C.border }}>
            <div className="grid grid-cols-[1.6fr_.7fr_.8fr_.8fr_1.4fr] text-[11px] font-bold py-2.5 px-2 text-center" style={{ background: GRAD, color: "#000" }}>
              <span>Period</span><span>Sum</span><span>Size</span><span>Parity</span><span>Result</span>
            </div>
            {rows.map((h) => (
              <div key={h.id} className="grid grid-cols-[1.6fr_.7fr_.8fr_.8fr_1.4fr] items-center text-center py-2.5 px-2 border-b text-xs" style={{ borderColor: C.border }}>
                <span className="font-semibold">{h.id.slice(-8)}</span>
                <span className="font-bold">{h.sum}</span>
                <span style={{ color: h.sum >= 11 ? C.big : C.small }}>{h.sum >= 11 ? "Big" : "Small"}</span>
                <span style={{ color: h.sum % 2 ? C.red : C.green }}>{h.sum % 2 ? "Odd" : "Even"}</span>
                <span className="flex items-center justify-center gap-1">{h.dice.map((d, i) => <Die key={i} n={d} size={20} />)}</span>
              </div>
            ))}
            {!rows.length && <div className="py-8 text-center text-xs" style={{ color: C.text3 }}>Loading K3 results...</div>}
            <div className="flex items-center justify-between p-3 text-xs" style={{ color: C.text2 }}>
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="w-9 h-9 rounded-lg flex items-center justify-center disabled:opacity-40" style={{ backgroundColor: C.card2 }}><ChevronLeft className="w-4 h-4" /></button>
              <span>{page}/{totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="w-9 h-9 rounded-lg flex items-center justify-center disabled:opacity-40" style={{ background: GRAD, color: "#000" }}><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        )}

        {tab === "chart" && (
          <div className="mx-3.5 mt-3 rounded-2xl overflow-hidden border" style={{ backgroundColor: C.card, borderColor: C.border }}>
            <div className="grid grid-cols-[1.2fr_1.2fr_.6fr_1.6fr] text-[11px] font-bold py-2.5 px-2 text-center" style={{ background: GRAD, color: "#000" }}>
              <span>Period</span><span>Results</span><span>Sum</span><span>Type</span>
            </div>
            {rows.map((h) => (
              <div key={h.id} className="grid grid-cols-[1.2fr_1.2fr_.6fr_1.6fr] items-center text-center py-2 px-2 border-b text-xs" style={{ borderColor: C.border }}>
                <span>{h.id.slice(-5)}</span>
                <span className="flex items-center justify-center gap-1">{h.dice.map((d, i) => <Die key={i} n={d} size={18} />)}</span>
                <span className="font-bold">{h.sum}</span>
                <span style={{ color: C.text2 }}>{drawType(h.dice)}</span>
              </div>
            ))}
          </div>
        )}

        {tab === "mine" && (
          <div className="mx-3.5 mt-3 rounded-2xl border p-3 space-y-2.5" style={{ backgroundColor: C.card, borderColor: C.border }}>
            {!myRows.length ? (
              <div className="py-8 text-center text-xs" style={{ color: C.text3 }}>No K3 bets yet.</div>
            ) : mineRows.map((b) => (
              <div key={b.betId} className="rounded-xl p-3 border flex flex-col gap-1.5" style={{ backgroundColor: C.card2, borderColor: C.border }}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold">{b.period} <span className="font-medium" style={{ color: C.text3 }}>· {modeOf(b.mode).label}</span></span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold"
                    style={!b.settled ? { backgroundColor: C.big, color: "#000" } : b.won ? { backgroundColor: C.green, color: "#fff" } : { backgroundColor: C.card3, color: C.text3 }}>
                    {!b.settled ? "Pending" : b.won ? "Won" : "Lost"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs" style={{ color: C.text2 }}>
                  <span>Pick: <b style={{ color: C.text }}>{pickLabel(b.pick)}</b></span>
                  <span>Bet: Rs {money(b.amount)}</span>
                </div>
                {b.settled && b.dice && (
                  <div className="flex items-center justify-between text-xs pt-1 border-t" style={{ borderColor: C.border }}>
                    <span className="flex items-center gap-1">{b.dice.map((d, i) => <Die key={i} n={d} size={16} />)}</span>
                    <span className="font-bold" style={{ color: b.won ? C.green : C.text3 }}>{b.won ? `+Rs ${money(b.payout || 0)}` : `-Rs ${money(b.amount)}`}</span>
                  </div>
                )}
              </div>
            ))}
            {myRows.length > pageSize && (
              <div className="flex items-center justify-center gap-5 pt-2 text-xs" style={{ color: C.text2 }}>
                <button disabled={minePage <= 1} onClick={() => setMinePage((p) => p - 1)} className="w-9 h-9 rounded-lg flex items-center justify-center disabled:opacity-40" style={{ backgroundColor: C.card2 }}><ChevronLeft className="w-4 h-4" /></button>
                <span>{minePage}/{mineTotal}</span>
                <button disabled={minePage >= mineTotal} onClick={() => setMinePage((p) => p + 1)} className="w-9 h-9 rounded-lg flex items-center justify-center disabled:opacity-40" style={{ background: GRAD, color: "#000" }}><ChevronRight className="w-4 h-4" /></button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bet sheet: shows while something is selected */}
      {picks.length > 0 && !inLock && (
        <div className="fixed inset-x-0 bottom-0 z-[60] flex justify-center">
          <div className="w-full max-w-md rounded-t-3xl border-t p-4 shadow-2xl animate-[k3up_.2s_ease-out]" style={{ backgroundColor: C.card, borderColor: C.border }}>
            <div className="flex items-center justify-between">
              <span className="font-black text-sm">{mode.label}</span>
              <button onClick={clearSel}><X className="w-5 h-5" style={{ color: C.text2 }} /></button>
            </div>
            <div className="mt-1 text-xs max-h-12 overflow-y-auto" style={{ color: C.text2 }}>
              {picks.length} bet{picks.length > 1 ? "s" : ""}: {picks.map(pickLabel).join(", ")}
            </div>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span style={{ color: C.text2 }}>Balance</span>
              <div className="flex gap-1.5">
                {[1, 10, 100, 1000].map((u) => (
                  <button key={u} onClick={() => setUnit(u)} className="h-8 px-3 rounded-lg font-bold"
                    style={unit === u ? { background: GRAD, color: "#000" } : { backgroundColor: C.card2, color: C.text2 }}>{u}</button>
                ))}
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs">
              <span style={{ color: C.text2 }}>Quantity</span>
              <div className="flex items-center gap-2">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="w-8 h-8 rounded-lg font-black" style={{ background: GRAD, color: "#000" }}>-</button>
                <input value={qty} onChange={(e) => setQty(Math.max(1, Math.min(9999, Number(e.target.value.replace(/\D/g, "")) || 1)))}
                  className="w-14 h-8 rounded-lg text-center font-bold outline-none" style={{ backgroundColor: C.card2, color: C.text }} />
                <button onClick={() => setQty((q) => q + 1)} className="w-8 h-8 rounded-lg font-black" style={{ background: GRAD, color: "#000" }}>+</button>
              </div>
            </div>
            <div className="mt-2 flex gap-1.5">
              {[1, 5, 10, 20, 50, 100].map((m) => (
                <button key={m} onClick={() => setQty(m)} className="flex-1 h-7 rounded-md text-[11px] font-bold"
                  style={qty === m ? { background: GRAD, color: "#000" } : { backgroundColor: C.card2, color: C.text2 }}>X{m}</button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs" style={{ color: C.text2 }}>
              <button onClick={() => setAgreed((a) => !a)} className="w-4 h-4 rounded-full border flex items-center justify-center"
                style={{ borderColor: agreed ? C.cyan : C.text3, background: agreed ? C.cyan : "transparent" }}>
                {agreed && <Check className="w-3 h-3" style={{ color: "#000" }} />}
              </button>
              I agree <button onClick={() => setShowRules("presale")} className="underline" style={{ color: C.red }}>《Pre-sale rules》</button>
            </div>
            <div className="mt-3 grid grid-cols-[1fr_2fr] gap-2">
              <button onClick={clearSel} className="h-11 rounded-xl font-bold text-xs" style={{ backgroundColor: C.card2, color: C.text2 }}>Cancel</button>
              <button onClick={confirmBet} className="h-11 rounded-xl font-black text-sm" style={{ background: GRAD, color: "#000" }}>Total amount Rs {money(totalBet)}</button>
            </div>
          </div>
        </div>
      )}

      {/* Win / loss popup (290×410) */}
      {popup && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-5" onClick={() => setPopup(null)}>
          <div className="w-[290px] h-[410px] rounded-3xl relative shadow-2xl flex flex-col justify-between p-6 animate-[k3pop_.35s_ease-out]"
            onClick={(e) => e.stopPropagation()}
            style={{ background: popup.won ? "linear-gradient(180deg,#FFB547,#F36F21)" : "linear-gradient(180deg,#8FA3C8,#4B5D82)", color: "#fff" }}>
            <div className="text-center pt-2">
              <div className="text-4xl mb-1">{popup.won ? "🏆" : "😔"}</div>
              <h2 className="text-2xl font-black">{popup.won ? "Congratulations" : "Sorry"}</h2>
              <div className="text-[11px] opacity-90 mt-1">Lottery results</div>
              <div className="flex items-center justify-center gap-1.5 mt-2">
                {popup.dice.map((d, i) => <Die key={i} n={d} size={28} />)}
                <span className="ml-1 px-2 py-0.5 rounded bg-black/20 text-xs font-bold">{popup.dice.reduce((a, b) => a + b, 0)}</span>
                <span className="px-2 py-0.5 rounded bg-black/20 text-xs font-bold">{popup.dice.reduce((a, b) => a + b, 0) >= 11 ? "Big" : "Small"}</span>
              </div>
            </div>
            <div className="rounded-2xl bg-white py-4 px-3 text-center" style={{ color: popup.won ? "#F36F21" : "#4B5D82" }}>
              <div className="text-sm font-bold">{popup.won ? "Bonus" : "Lose"}</div>
              {popup.won ? <div className="text-3xl font-black mt-0.5">Rs {money(popup.total)}</div> : <div className="text-xl font-bold mt-0.5 opacity-80">Better luck next time</div>}
              <div className="text-[11px] mt-2 text-gray-500">Period: K3 {popup.label} {popup.period}</div>
            </div>
            <button onClick={() => setAutoClose((a) => !a)} className="flex items-center justify-center gap-1.5 text-xs font-semibold">
              <span className="w-4 h-4 rounded-full border border-white flex items-center justify-center">{autoClose && <Check className="w-3 h-3" />}</span>
              3 seconds auto close
            </button>
            <button onClick={() => setPopup(null)} className="absolute top-3 right-3 w-7 h-7 rounded-full bg-black/20 flex items-center justify-center"><X className="w-4 h-4" /></button>
          </div>
        </div>
      )}

      {/* Rules */}
      {showRules && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-5" onClick={() => setShowRules(null)}>
          <div className="w-full max-w-sm rounded-2xl overflow-hidden border" style={{ backgroundColor: C.card, borderColor: C.border }} onClick={(e) => e.stopPropagation()}>
            <div className="py-3 text-center font-extrabold text-sm" style={{ background: GRAD, color: "#000" }}>{showRules === "how" ? "How to play" : "Pre-sale rules"}</div>
            <div className="p-4 text-xs leading-relaxed space-y-2 max-h-[60vh] overflow-y-auto" style={{ color: C.text2 }}>
              {showRules === "how" ? (
                <>
                  <p>{mode.label}: one draw every {mode.sec / 60} minute{mode.sec > 60 ? "s" : ""}. Three dice are rolled; a 2% service fee applies to each bet.</p>
                  <p><b>Total</b>: guess the sum (3–18). Big 11–18, Small 3–10, Odd, Even pay {ODDS.bsoe}X.</p>
                  <p><b>2 same</b>: pick a pair ({ODDS.pair}X, loses if all three match) or a pair plus one different number ({ODDS.pairSingle}X).</p>
                  <p><b>3 same</b>: a specific triple ({ODDS.triple}X) or any triple ({ODDS.anyTriple}X).</p>
                  <p><b>Different</b>: 3 different numbers ({ODDS.diff3}X), 3 continuous numbers ({ODDS.consec}X), 2 different numbers ({ODDS.diff2}X). Picking more numbers places one bet per combination.</p>
                </>
              ) : (
                <>
                  <p>1. Bets are final once placed and cannot be cancelled.</p>
                  <p>2. Betting closes in the last 5 seconds of every period.</p>
                  <p>3. Results come from the global K3 draw and are the same for every player.</p>
                </>
              )}
            </div>
            <button onClick={() => setShowRules(null)} className="w-full py-3 font-bold text-xs border-t" style={{ borderColor: C.border, color: C.cyan }}>Close</button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes k3marquee { 0% { transform: translateX(100%); } 100% { transform: translateX(-100%); } }
        @keyframes k3flip { 0% { transform: rotateX(90deg); opacity: .3; } 100% { transform: rotateX(0); opacity: 1; } }
        @keyframes k3up { 0% { transform: translateY(100%); } 100% { transform: translateY(0); } }
        @keyframes k3pop { 0% { transform: scale(.7); opacity: 0; } 70% { transform: scale(1.03); opacity: 1; } 100% { transform: scale(1); } }
        @keyframes k3roll { 0% { transform: rotate(0); } 100% { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
