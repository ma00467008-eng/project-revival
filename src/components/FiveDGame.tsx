import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Volume2, VolumeX, RefreshCw, Wallet, Megaphone, BookOpen, X, Check, ChevronLeft, ChevronRight } from "lucide-react";

// ============================================================== //
// 5D LOTRE (1Min / 3Min / 5Min / 10Min)                           //
// Same layout system as K3Game (PakVIP sizes, same colors).       //
// - 5 digits A B C D E (0-9) + SUM (0-45)                          //
// - Bets: a digit 0-9 on a position (9X), Big/Small/Odd/Even      //
//   on a position or on the SUM (2X). 2% service fee per bet.     //
// - Global results from the same 5D draw feed PakVIP uses:        //
//   https://draw.ar-lottery01.com/D5/D5_1M/GetHistoryIssuePage.json //
// ============================================================== //

type ModeKey = "1m" | "3m" | "5m" | "10m";
type Mode = { key: ModeKey; label: string; short: string; sec: number; code: string; feed: string };
export const D5_MODES: Mode[] = [
  { key: "1m", label: "5D 1Min", short: "1Min", sec: 60, code: "10201", feed: "1M" },
  { key: "3m", label: "5D 3Min", short: "3Min", sec: 180, code: "10202", feed: "3M" },
  { key: "5m", label: "5D 5Min", short: "5Min", sec: 300, code: "10203", feed: "5M" },
  { key: "10m", label: "5D 10Min", short: "10Min", sec: 600, code: "10204", feed: "10M" },
];
const modeOf = (k: ModeKey) => D5_MODES.find((m) => m.key === k)!;

const DAY = 86400000;
const FEE = 0.02;
const POS = ["A", "B", "C", "D", "E"] as const;
type PosKey = (typeof POS)[number] | "SUM";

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

// ---------- colors (same palette as K3 / Win Go) ----------
const C = {
  bg: "#15131E", card: "#201D2B", card2: "#282537", card3: "#1A1824",
  border: "rgba(255,255,255,0.08)", text: "#E6EBF0", text2: "#9EA2A8", text3: "#6B6F78",
  green: "#18B660", red: "#FD565C", violet: "#B659FE", big: "#FFA82E", small: "#5088D3",
  cyan: "#21D9CC", lime: "#BED921",
};
const GRAD = `linear-gradient(90deg, ${C.cyan}, ${C.lime})`;

// ---------- odds (PakVIP 5D standard) ----------
const ODDS = { num: 9, bsoe: 2 };

// ---------- picks ----------
type Side = "big" | "small" | "odd" | "even";
type Pick = { pos: PosKey; kind: "num"; n: number } | { pos: PosKey; kind: Side };

const SIDE_LABEL: Record<Side, string> = { big: "Big", small: "Small", odd: "Odd", even: "Even" };
const posName = (k: PosKey) => (k === "SUM" ? "Total" : k);
const pickLabel = (p: Pick) => `${posName(p.pos)} ${p.kind === "num" ? p.n : SIDE_LABEL[p.kind]}`;
const oddsOf = (p: Pick) => (p.kind === "num" ? ODDS.num : ODDS.bsoe);
const sumOf = (d: number[]) => d.reduce((a, b) => a + b, 0);
const isBig = (pos: PosKey, v: number) => (pos === "SUM" ? v >= 23 : v >= 5);
function valueAt(pos: PosKey, digits: number[]) {
  return pos === "SUM" ? sumOf(digits) : digits[POS.indexOf(pos as (typeof POS)[number])]!;
}
function checkWin(p: Pick, digits: number[]): boolean {
  const v = valueAt(p.pos, digits);
  switch (p.kind) {
    case "num": return v === p.n;
    case "big": return isBig(p.pos, v);
    case "small": return !isBig(p.pos, v);
    case "odd": return v % 2 === 1;
    case "even": return v % 2 === 0;
  }
}

// ---------- ball ----------
function Ball({ n, size = 28, on = true }: { n: number; size?: number; on?: boolean }) {
  return (
    <span className="inline-flex items-center justify-center rounded-full font-black shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.5, background: on ? "#fff" : C.card3, color: on ? "#222" : C.text3, border: `2px solid ${on ? C.cyan : C.border}` }}>
      {n}
    </span>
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
type DrawRow = { id: string; digits: number[]; sum: number };
type BetRecord = {
  betId: string; period: string; mode: ModeKey; pick: Pick; amount: number; contract: number;
  createdAt: number; settled: boolean; won?: boolean; digits?: number[]; payout?: number;
};
const FEED_KEY = (k: ModeKey) => `winzo_5d_feed_${k}`;
const LEGACY_BET_KEY = "winzo_5d_user_bets";
const BET_KEY = (phone: string) => `winzo_5d_bets_${phone || "guest"}`;
const HISTORY_MAX = 500; // 50 pages x 10 results
const BETS_MAX = 5000;
function loadHistory(k: ModeKey): DrawRow[] {
  try {
    const v = JSON.parse(localStorage.getItem(FEED_KEY(k)) || "[]");
    return Array.isArray(v) ? v.filter((r) => r && typeof r.id === "string" && Array.isArray(r.digits) && r.digits.length === 5) : [];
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
    const res = await fetch(`https://draw.ar-lottery01.com/D5/D5_${modeOf(k).feed}/GetHistoryIssuePage.json?_t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    const list = data?.data?.list;
    if (!Array.isArray(list)) return null;
    const rows: DrawRow[] = [];
    for (const it of list) {
      const prem = String(it?.premium ?? "");
      if (!/^\d{5}$/.test(prem)) continue;
      const digits = prem.split("").map(Number);
      rows.push({ id: String(it.issueNumber), digits, sum: sumOf(digits) });
    }
    return rows.length ? mergeHistory(k, rows) : null;
  } catch { return null; }
}

const money = (n: number) => n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ============================================================== //
export default function FiveDGame({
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
  const [modeKey, setModeKey] = useState<ModeKey>("1m");
  const mode = useMemo(() => modeOf(modeKey), [modeKey]);
  const [cur, setCur] = useState(() => currentPeriod(mode));
  const [sound, setSound] = useState(true);
  const [history, setHistory] = useState<DrawRow[]>(() => loadHistory(modeKey));
  const [bets, setBets] = useState<BetRecord[]>(() => loadBets(phone));
  const [minePage, setMinePage] = useState(1);
  const [feedVer, setFeedVer] = useState(0);
  const [tab, setTab] = useState<"history" | "chart" | "mine">("history");
  const [chartPos, setChartPos] = useState<(typeof POS)[number]>("A");
  const [page, setPage] = useState(1);
  const [pos, setPos] = useState<PosKey>("A");
  const [sel, setSel] = useState<Pick[]>([]);
  const [unit, setUnit] = useState(1);
  const [qty, setQty] = useState(1);
  const [agreed, setAgreed] = useState(true);
  const [popup, setPopup] = useState<{ won: boolean; digits: number[]; total: number; period: string; label: string } | null>(null);
  const [autoClose, setAutoClose] = useState(true);
  const [showRules, setShowRules] = useState<"how" | "presale" | null>(null);
  const [rolling, setRolling] = useState(false);

  useEffect(() => { syncServerTime(); }, []);
  useEffect(() => {
    setHistory(loadHistory(modeKey));
    setCur(currentPeriod(mode));
    setPage(1);
  }, [modeKey, mode]);

  const clearSel = useCallback(() => setSel([]), []);
  useEffect(() => { clearSel(); }, [modeKey, clearSel]);

  // ---------- global feed ----------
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
    Promise.all(D5_MODES.filter((m) => m.key !== modeKey).map((m) => fetchModeFeed(m.key))).then(() => { if (!off) setFeedVer((v) => v + 1); });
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

  // ---------- settle ----------
  const lastPopupRef = useRef("");
  useEffect(() => {
    const map = new Map(history.map((h) => [h.id, h.digits]));
    const others = new Map<ModeKey, Map<string, number[]>>();
    const mapOf = (m: ModeKey) => {
      if (m === modeKey) return map;
      let x = others.get(m);
      if (!x) { x = new Map(loadHistory(m).map((h) => [h.id, h.digits])); others.set(m, x); }
      return x;
    };
    setBets((prev) => {
      let changed = false;
      const won: Record<string, number> = {};
      const done: Record<string, boolean> = {};
      const next = prev.map((b) => {
        if (b.settled) return b;
        const digits = mapOf(b.mode).get(b.period);
        if (!digits) return b;
        changed = true;
        const w = checkWin(b.pick, digits);
        const payout = w ? Math.round(b.contract * oddsOf(b.pick) * 100) / 100 : 0;
        if (w) onAdjustBalance(payout);
        onSettleBet?.(b.betId, w, payout);
        if (b.mode === modeKey) {
          won[b.period] = (won[b.period] || 0) + payout;
          done[b.period] = true;
        }
        return { ...b, settled: true, won: w, digits, payout };
      });
      if (changed) {
        saveBets(phone, next);
        const period = Object.keys(done).sort().pop();
        if (period && period !== lastPopupRef.current) {
          lastPopupRef.current = period;
          const total = won[period] || 0;
          if (sound) beep(total > 0 ? 987 : 300, 0.3);
          setPopup({ won: total > 0, digits: map.get(period)!, total, period, label: mode.short });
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
  const clock = useMemo(() => `${pad(Math.floor(cur.remaining / 60), 2)}:${pad(cur.remaining % 60, 2)}`.split(""), [cur.remaining]);
  const latest = history[0];

  const perBet = unit * qty;
  const totalBet = perBet * sel.length;

  const guard = () => {
    if (inLock) { onToast?.("Betting closed for this period", "error"); return false; }
    return true;
  };
  const isOn = (p: Pick) => sel.some((x) => pickLabel(x) === pickLabel(p));
  const toggle = (p: Pick) => {
    if (!guard()) return;
    setSel((s) => (isOn(p) ? s.filter((x) => pickLabel(x) !== pickLabel(p)) : [...s, p]));
  };

  const confirmBet = () => {
    if (!sel.length || !guard()) return;
    if (!agreed) { onToast?.("Please agree to the pre-sale rules", "error"); return; }
    if (totalBet > balance) { onToast?.("Insufficient balance", "error"); return; }
    onAdjustBalance(-totalBet);
    const recs: BetRecord[] = sel.map((p, i) => {
      const id = (onRecordBet?.(perBet, { round: cur.id, pick: pickLabel(p) }) as string) || `5d_${Date.now()}_${i}`;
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

  // ---------- global trend (chart) ----------
  const trend = useMemo(() => {
    const idx = POS.indexOf(chartPos);
    const rows = history.slice(0, 50);
    const freq = Array(10).fill(0) as number[];
    const missing = Array(10).fill(rows.length) as number[];
    const maxRun = Array(10).fill(0) as number[];
    const run = Array(10).fill(0) as number[];
    rows.forEach((r, i) => {
      const d = r.digits[idx]!;
      freq[d] = (freq[d] ?? 0) + 1;
      if (missing[d] === rows.length) missing[d] = i;
    });
    // longest consecutive appearance, oldest -> newest
    [...rows].reverse().forEach((r) => {
      const d = r.digits[idx]!;
      for (let n = 0; n < 10; n++) {
        run[n] = n === d ? run[n]! + 1 : 0;
        if (run[n]! > maxRun[n]!) maxRun[n] = run[n]!;
      }
    });
    const avgMiss = freq.map((f) => (f ? Math.round(rows.length / f) : rows.length));
    return { idx, rows: rows.slice(0, 20), freq, missing, maxRun, avgMiss };
  }, [history, chartPos]);

  const pageSize = 10;
  const totalPages = Math.min(50, Math.max(1, Math.ceil(history.length / pageSize)));
  const rows = history.slice((page - 1) * pageSize, page * pageSize);
  const myRows = bets; // every bet in every mode, newest first
  const mineTotal = Math.max(1, Math.ceil(myRows.length / pageSize));
  const mineRows = myRows.slice((minePage - 1) * pageSize, minePage * pageSize);

  const pickBtn = (on: boolean, bg: string) => ({ background: bg, opacity: on ? 1 : 0.5, boxShadow: on ? "0 0 0 2px #fff inset" : "none" });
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
        <span className="font-extrabold text-base tracking-wide">5D Lotre</span>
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
            <div className="inline-block animate-[d5marquee_20s_linear_infinite]">Guess the 5 lottery digits A B C D E or the Total. Results are the same global draw for every player.</div>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0" style={{ background: GRAD, color: "#000" }}>Detail</span>
        </div>

        {/* Mode cards */}
        <div className="mx-3.5 mt-3 grid grid-cols-4 gap-1.5 rounded-2xl p-1.5 border" style={{ backgroundColor: C.card, borderColor: C.border }}>
          {D5_MODES.map((m) => {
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
                <span className="text-[11px] font-bold leading-tight text-center">5D Lotre<br />{m.short}</span>
              </button>
            );
          })}
        </div>

        {/* Period + timer + result board */}
        <div className="mx-3.5 mt-3 rounded-2xl p-3.5 border shadow-lg" style={{ backgroundColor: C.card, borderColor: C.border }}>
          <div className="flex items-center justify-between h-6 text-xs font-semibold" style={{ color: C.text2 }}>
            <div className="flex items-center gap-2">
              <span>Period</span>
              <button onClick={() => setShowRules("how")} className="h-[23px] px-2.5 rounded-full flex items-center gap-1 text-[11px] font-bold border" style={{ borderColor: C.cyan, color: C.cyan }}>
                <BookOpen className="w-3.5 h-3.5" /> How to play
              </button>
            </div>
            <span>Time remaining</span>
          </div>
          <div className="flex items-center justify-between h-[30px] mt-1">
            <span className="font-bold text-lg tracking-wide">{cur.id}</span>
            <div className="flex items-center gap-0.5">
              {clock.map((d, i) => d === ":" ? (
                <span key={i} className="w-3 text-center font-bold text-lg" style={{ color: C.cyan }}>:</span>
              ) : (
                <span key={`${i}${d}`} className="w-5 h-[30px] rounded flex items-center justify-center font-bold text-lg animate-[d5flip_.25s_ease-out]" style={{ backgroundColor: C.card2, color: C.cyan }}>{d}</span>
              ))}
            </div>
          </div>

          {/* Result board: A B C D E = SUM */}
          <div className="relative mt-[18px] rounded-[7px] p-2.5" style={{ background: "#00B977" }}>
            <span className="absolute -left-[5px] top-1/2 -translate-y-1/2 w-[5px] h-[26px] rounded-l-[5px]" style={{ background: "#008B59" }} />
            <span className="absolute -right-[5px] top-1/2 -translate-y-1/2 w-[5px] h-[26px] rounded-r-[5px]" style={{ background: "#008B59" }} />
            <div className="rounded-[5px] px-2 py-2.5 flex items-center justify-between gap-1.5" style={{ background: "#003C26" }}>
              {(latest?.digits || [0, 0, 0, 0, 0]).map((d, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-[11px] font-bold" style={{ color: "#9FE5C6" }}>{POS[i]}</span>
                  <div className="w-full h-[54px] rounded-[5px] flex items-center justify-center" style={{ background: "#727272", boxShadow: "inset 0 -5px 5px rgba(0,0,0,.3), inset 0 5px 5px rgba(0,0,0,.3)" }}>
                    <span className={`font-black text-3xl text-white ${rolling ? "animate-[d5spin_.15s_linear_infinite]" : ""}`}>
                      {rolling ? (d + i + Math.floor(Date.now() / 120)) % 10 : d}
                    </span>
                  </div>
                </div>
              ))}
              <span className="font-black text-xl text-white self-end pb-3">=</span>
              <div className="flex flex-col items-center gap-1">
                <span className="text-[11px] font-bold" style={{ color: "#9FE5C6" }}>Total</span>
                <div className="w-[46px] h-[54px] rounded-[5px] flex items-center justify-center font-black text-2xl" style={{ background: C.big, color: "#000" }}>
                  {latest ? latest.sum : 0}
                </div>
              </div>
            </div>
          </div>
          {latest && (
            <div className="mt-2 text-center text-xs" style={{ color: C.text2 }}>
              Last result {latest.id}: <b style={{ color: C.text }}>{latest.digits.join(" ")}</b> · Total {latest.sum} · {latest.sum >= 23 ? "Big" : "Small"} · {latest.sum % 2 ? "Odd" : "Even"}
            </div>
          )}
        </div>

        {/* Betting area */}
        <div className="mx-3.5 mt-3 rounded-2xl relative border shadow-lg overflow-hidden" style={{ backgroundColor: C.card, borderColor: C.border }}>
          <div className="h-10 flex justify-between gap-[3px]">
            {([...POS, "SUM"] as PosKey[]).map((k) => (
              <button key={k} onClick={() => setPos(k)} className="flex-1 rounded-t-[5px] text-xs font-black"
                style={pos === k ? { background: GRAD, color: "#000" } : { backgroundColor: C.card2, color: C.text2 }}>{posName(k)}</button>
            ))}
          </div>

          <div className="p-3">
            <div className="grid grid-cols-4 gap-[7px]">
              {([["big", C.big], ["small", C.small], ["odd", C.red], ["even", C.green]] as const).map(([k, bg]) => {
                const p: Pick = { pos, kind: k };
                const on = isOn(p);
                return (
                  <button key={k} onClick={() => toggle(p)} className="relative h-11 rounded-[5px] flex flex-col items-center justify-center text-white transition active:scale-95" style={pickBtn(on, bg)}>
                    <span className="text-sm font-bold leading-tight">{SIDE_LABEL[k]}</span>
                    <span className="text-[11px] leading-tight">{ODDS.bsoe}X</span>
                    {on && <Tick />}
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 text-[11px] text-center" style={{ color: C.text3 }}>
              {pos === "SUM" ? "Total: Big 23–45 · Small 0–22" : `Position ${pos}: Big 5–9 · Small 0–4`}
            </div>

            {pos !== "SUM" && (
              <div className="grid grid-cols-5 mt-1">
                {Array.from({ length: 10 }, (_, n) => {
                  const p: Pick = { pos, kind: "num", n };
                  const on = isOn(p);
                  const red = n % 2 === 1;
                  return (
                    <button key={n} onClick={() => toggle(p)} className="h-[60px] mt-2 flex flex-col items-center justify-center active:scale-95 transition">
                      <span className="w-11 h-11 rounded-full flex items-center justify-center font-black text-2xl"
                        style={{ background: on ? (red ? C.red : C.green) : "#fff", color: on ? "#fff" : red ? C.red : C.green, border: `3px solid ${red ? C.red : C.green}` }}>{n}</span>
                      <span className="text-[11px] mt-0.5" style={{ color: C.text2 }}>{ODDS.num}X</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {inLock && (
            <div className="absolute inset-0 rounded-2xl flex items-center justify-center gap-4 z-20" style={{ backgroundColor: "rgba(0,0,0,0.6)" }}>
              {pad(cur.remaining, 2).split("").map((d, i) => (
                <div key={i} className="w-[90px] h-[140px] rounded-[15px] flex items-center justify-center font-black text-[110px] leading-none" style={{ backgroundColor: C.card2, color: C.cyan }}>{d}</div>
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
            <div className="grid grid-cols-[1.6fr_2.1fr_1.3fr] text-[11px] font-bold py-2.5 px-2 text-center" style={{ background: GRAD, color: "#000" }}>
              <span>Period</span><span>Result</span><span>Total</span>
            </div>
            {rows.map((h) => (
              <div key={h.id} className="grid grid-cols-[1.6fr_2.1fr_1.3fr] items-center text-center py-2.5 px-2 border-b text-xs" style={{ borderColor: C.border }}>
                <span className="font-semibold text-[10px] break-all">{h.id}</span>
                <span className="flex items-center justify-center gap-1">{h.digits.map((d, i) => <Ball key={i} n={d} size={22} />)}</span>
                <span className="flex items-center justify-center gap-1">
                  <span className="font-black text-sm w-5 text-center" style={{ color: C.text }}>{h.sum}</span>
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black text-white" style={{ background: h.sum >= 23 ? C.big : C.small }}>{h.sum >= 23 ? "B" : "S"}</span>
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black text-white" style={{ background: h.sum % 2 ? C.red : C.green }}>{h.sum % 2 ? "O" : "E"}</span>
                </span>
              </div>
            ))}
            {!rows.length && <div className="py-8 text-center text-xs" style={{ color: C.text3 }}>Loading 5D results...</div>}
            <div className="flex items-center justify-between p-3 text-xs" style={{ color: C.text2 }}>
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="w-9 h-9 rounded-lg flex items-center justify-center disabled:opacity-40" style={{ backgroundColor: C.card2 }}><ChevronLeft className="w-4 h-4" /></button>
              <span>{page}/{totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="w-9 h-9 rounded-lg flex items-center justify-center disabled:opacity-40" style={{ background: GRAD, color: "#000" }}><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        )}

        {tab === "chart" && (
          <div className="mx-3.5 mt-3 rounded-2xl overflow-hidden border" style={{ backgroundColor: C.card, borderColor: C.border }}>
            <div className="flex gap-1 p-2">
              {POS.map((k) => (
                <button key={k} onClick={() => setChartPos(k)} className="flex-1 h-8 rounded-lg text-xs font-black"
                  style={chartPos === k ? { background: GRAD, color: "#000" } : { backgroundColor: C.card2, color: C.text2 }}>{k}</button>
              ))}
            </div>
            <div className="px-2 pb-1 text-[11px]" style={{ color: C.text3 }}>Statistic (last {Math.min(50, history.length)} periods)</div>
            <div className="text-[10px] px-2">
              {([["Missing", trend.missing], ["Avg missing", trend.avgMiss], ["Frequency", trend.freq], ["Max consecutive", trend.maxRun]] as const).map(([l, arr]) => (
                <div key={l} className="grid grid-cols-[104px_repeat(10,1fr)] items-center py-1 border-b" style={{ borderColor: C.border }}>
                  <span style={{ color: C.text2 }}>{l}</span>
                  {arr.map((v, i) => <span key={i} className="text-center" style={{ color: C.text }}>{v}</span>)}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-[104px_repeat(10,1fr)] text-[11px] font-bold py-2 px-2 mt-2 text-center" style={{ background: GRAD, color: "#000" }}>
              <span className="text-left">Period</span>
              {Array.from({ length: 10 }, (_, n) => <span key={n}>{n}</span>)}
            </div>
            {trend.rows.map((h) => {
              const d = h.digits[trend.idx]!;
              return (
                <div key={h.id} className="grid grid-cols-[104px_repeat(10,1fr)] items-center py-1.5 px-2 border-b text-[11px]" style={{ borderColor: C.border }}>
                  <span className="text-[9px]" style={{ color: C.text2 }}>{h.id}</span>
                  {Array.from({ length: 10 }, (_, n) => (
                    <span key={n} className="flex justify-center">
                      {n === d
                        ? <span className="w-5 h-5 rounded-full flex items-center justify-center font-bold text-white" style={{ background: d >= 5 ? C.big : C.small }}>{n}</span>
                        : <span style={{ color: C.text3 }}>{n}</span>}
                    </span>
                  ))}
                </div>
              );
            })}
            {!trend.rows.length && <div className="py-8 text-center text-xs" style={{ color: C.text3 }}>Loading trend...</div>}
          </div>
        )}

        {tab === "mine" && (
          <div className="mx-3.5 mt-3 rounded-2xl border p-3 space-y-2.5" style={{ backgroundColor: C.card, borderColor: C.border }}>
            {!myRows.length ? (
              <div className="py-8 text-center text-xs" style={{ color: C.text3 }}>No 5D bets yet.</div>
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
                {b.settled && b.digits && (
                  <div className="flex items-center justify-between text-xs pt-1 border-t" style={{ borderColor: C.border }}>
                    <span className="flex items-center gap-1">{b.digits.map((d, i) => <Ball key={i} n={d} size={18} />)}</span>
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

      {/* Bet sheet */}
      {sel.length > 0 && !inLock && (
        <div className="fixed inset-x-0 bottom-0 z-[60] flex justify-center">
          <div className="w-full max-w-md rounded-t-3xl border-t p-4 shadow-2xl animate-[d5up_.2s_ease-out]" style={{ backgroundColor: C.card, borderColor: C.border }}>
            <div className="flex items-center justify-between">
              <span className="font-black text-sm">{mode.label}</span>
              <button onClick={clearSel}><X className="w-5 h-5" style={{ color: C.text2 }} /></button>
            </div>
            <div className="mt-1 text-xs max-h-12 overflow-y-auto" style={{ color: C.text2 }}>
              {sel.length} bet{sel.length > 1 ? "s" : ""}: {sel.map(pickLabel).join(", ")}
            </div>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span style={{ color: C.text2 }}>Balance</span>
              <div className="flex gap-1.5">
                {[1, 10, 100, 1000].map((u) => (
                  <button key={u} onClick={() => setUnit(u)} className="h-8 px-3 rounded-lg font-bold" style={unit === u ? { background: GRAD, color: "#000" } : { backgroundColor: C.card2, color: C.text2 }}>{u}</button>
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
                <button key={m} onClick={() => setQty(m)} className="flex-1 h-7 rounded-md text-[11px] font-bold" style={qty === m ? { background: GRAD, color: "#000" } : { backgroundColor: C.card2, color: C.text2 }}>X{m}</button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs" style={{ color: C.text2 }}>
              <button onClick={() => setAgreed((a) => !a)} className="w-4 h-4 rounded-full border flex items-center justify-center" style={{ borderColor: agreed ? C.cyan : C.text3, background: agreed ? C.cyan : "transparent" }}>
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

      {/* Win / loss popup */}
      {popup && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-5" onClick={() => setPopup(null)}>
          <div className="w-[290px] h-[410px] rounded-3xl relative shadow-2xl flex flex-col justify-between p-6 animate-[d5pop_.35s_ease-out]" onClick={(e) => e.stopPropagation()}
            style={{ background: popup.won ? "linear-gradient(180deg,#FFB547,#F36F21)" : "linear-gradient(180deg,#8FA3C8,#4B5D82)", color: "#fff" }}>
            <div className="text-center pt-2">
              <div className="text-4xl mb-1">{popup.won ? "🏆" : "😔"}</div>
              <h2 className="text-2xl font-black">{popup.won ? "Congratulations" : "Sorry"}</h2>
              <div className="text-[11px] opacity-90 mt-1">Lottery results</div>
              <div className="flex items-center justify-center gap-1 mt-2">
                {popup.digits.map((d, i) => <Ball key={i} n={d} size={26} />)}
                <span className="ml-1 px-2 py-0.5 rounded bg-black/20 text-xs font-bold">{sumOf(popup.digits)}</span>
              </div>
            </div>
            <div className="rounded-2xl bg-white py-4 px-3 text-center" style={{ color: popup.won ? "#F36F21" : "#4B5D82" }}>
              <div className="text-sm font-bold">{popup.won ? "Bonus" : "Lose"}</div>
              {popup.won ? <div className="text-3xl font-black mt-0.5">Rs {money(popup.total)}</div> : <div className="text-xl font-bold mt-0.5 opacity-80">Better luck next time</div>}
              <div className="text-[11px] mt-2 text-gray-500">Period: 5D {popup.label} {popup.period}</div>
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
                  <p>{mode.label}: one draw every {mode.sec / 60} minute{mode.sec > 60 ? "s" : ""}. The draw is a 5-digit number; digits are positions A B C D E. A 2% service fee applies to each bet.</p>
                  <p><b>Position A–E</b>: pick a digit 0–9 ({ODDS.num}X). Big 5–9, Small 0–4, Odd, Even pay {ODDS.bsoe}X.</p>
                  <p><b>Total</b>: sum of all 5 digits (0–45). Big 23–45, Small 0–22, Odd, Even pay {ODDS.bsoe}X.</p>
                  <p>Example: bet Rs 100 → contract Rs 98. Win on a digit pays Rs 98 × 9 = Rs 882.</p>
                </>
              ) : (
                <>
                  <p>1. Bets are final once placed and cannot be cancelled.</p>
                  <p>2. Betting closes in the last 5 seconds of every period.</p>
                  <p>3. Results come from the global 5D draw and are the same for every player.</p>
                </>
              )}
            </div>
            <button onClick={() => setShowRules(null)} className="w-full py-3 font-bold text-xs border-t" style={{ borderColor: C.border, color: C.cyan }}>Close</button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes d5marquee { 0% { transform: translateX(100%); } 100% { transform: translateX(-100%); } }
        @keyframes d5flip { 0% { transform: rotateX(90deg); opacity: .3; } 100% { transform: rotateX(0); opacity: 1; } }
        @keyframes d5up { 0% { transform: translateY(100%); } 100% { transform: translateY(0); } }
        @keyframes d5pop { 0% { transform: scale(.7); opacity: 0; } 70% { transform: scale(1.03); opacity: 1; } 100% { transform: scale(1); } }
        @keyframes d5spin { 0% { transform: translateY(-4px); opacity: .6; } 100% { transform: translateY(4px); opacity: 1; } }
      `}</style>
    </div>
  );
}
