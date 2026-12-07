import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Volume2, VolumeX, RefreshCw, Wallet, Megaphone, BookOpen, X, Check, ChevronLeft, ChevronRight, Flag } from "lucide-react";

// ============================================================== //
// MOTO RACE (1Min)                                                //
// Same layout system as K3Game / FiveDGame (same colors).         //
// - 10 bikes numbered 1-10, result = finishing order              //
// - Bets on 1st / 2nd / 3rd place: exact bike 1-10 (9.8X),        //
//   Big 6-10 / Small 1-5 / Odd / Even (2X). 2% service fee.       //
// - Global results from the same draw feed PakVIP uses:           //
//   https://draw.ar-lottery01.com/MotoRace/MotoRace_1M/GetHistoryIssuePage.json //
// ============================================================== //

type Mode = { key: "1m"; label: string; short: string; sec: number; code: string; feed: string };
const MODE: Mode = { key: "1m", label: "Moto Race 1Min", short: "1Min", sec: 60, code: "10501", feed: "MotoRace_1M" };

const DAY = 86400000;
const FEE = 0.02;
const PLACES = [0, 1, 2] as const; // 1st, 2nd, 3rd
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
function currentPeriod() {
  const now = serverNow();
  const dayStart = Math.floor(now / DAY) * DAY;
  const elapsed = Math.floor((now - dayStart) / 1000);
  const idx = Math.floor(elapsed / MODE.sec);
  const id = `${ymd(dayStart)}${MODE.code}${pad(idx + 1, 4)}`;
  const endAt = dayStart + (idx + 1) * MODE.sec * 1000;
  const remaining = Math.max(0, Math.floor((endAt - now) / 1000));
  return { id, remaining };
}

// ---------- colors ----------
const C = {
  bg: "#15131E", card: "#201D2B", card2: "#282537", card3: "#1A1824",
  border: "rgba(255,255,255,0.08)", text: "#E6EBF0", text2: "#9EA2A8", text3: "#6B6F78",
  green: "#18B660", red: "#FD565C", violet: "#B659FE", big: "#FFA82E", small: "#5088D3",
  cyan: "#21D9CC", lime: "#BED921",
};
const GRAD = `linear-gradient(90deg, ${C.cyan}, ${C.lime})`;
// Classic racing colors for bikes 1-10
const BIKE: Record<number, string> = {
  1: "#E6DE00", 2: "#0092DD", 3: "#4B4B4B", 4: "#FF7600", 5: "#17C9CC",
  6: "#5234FF", 7: "#9E9E9E", 8: "#FF2600", 9: "#8B1A10", 10: "#07BF00",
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

function Bike({ n, size = 22 }: { n: number; size?: number }) {
  return (
    <span className="inline-flex items-center justify-center rounded-[4px] font-black shrink-0 text-white"
      style={{ width: size, height: size, fontSize: size * 0.52, background: BIKE[n], textShadow: "0 1px 1px rgba(0,0,0,.5)" }}>
      {n}
    </span>
  );
}
// Side-view motorbike facing right (towards the finish line)
function MotoIcon({ color, n }: { color: string; n: number }) {
  return (
    <svg width="34" height="20" viewBox="0 0 34 20" className="block">
      <circle cx="7" cy="15" r="4.2" fill="#111" stroke="#bbb" strokeWidth="1.2" />
      <circle cx="27" cy="15" r="4.2" fill="#111" stroke="#bbb" strokeWidth="1.2" />
      <path d="M7 15 L13 9 L22 9 L27 15" stroke="#ccc" strokeWidth="1.6" fill="none" />
      <path d="M10 10 Q14 5 21 6 L26 9 L22 11 L12 11 Z" fill={color} stroke="rgba(0,0,0,.4)" strokeWidth=".6" />
      <circle cx="17" cy="3.6" r="3.2" fill={color} stroke="#fff" strokeWidth=".8" />
      <text x="15" y="10.4" fontSize="5.5" fontWeight="900" fill="#fff" textAnchor="middle" style={{ paintOrder: "stroke" }} stroke="rgba(0,0,0,.6)" strokeWidth=".8">{n}</text>
    </svg>
  );
}
function Dot({ letter, bg, size = 20 }: { letter: string; bg: string; size?: number }) {
  return (
    <span className="rounded-full flex items-center justify-center font-black text-white shrink-0" style={{ width: size, height: size, fontSize: size * 0.5, background: bg }}>{letter}</span>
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
type DrawRow = { id: string; order: number[] };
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
  void phone;
  const [cur, setCur] = useState(currentPeriod);
  const [sound, setSound] = useState(true);
  const [history, setHistory] = useState<DrawRow[]>(loadHistory);
  const [bets, setBets] = useState<BetRecord[]>(loadBets);
  const [tab, setTab] = useState<"history" | "chart" | "mine">("history");
  const [chartPlace, setChartPlace] = useState<Place>(0);
  const [page, setPage] = useState(1);
  const [place, setPlace] = useState<Place>(0);
  const [sel, setSel] = useState<Pick[]>([]);
  const [unit, setUnit] = useState(1);
  const [qty, setQty] = useState(1);
  const [agreed, setAgreed] = useState(true);
  const [popup, setPopup] = useState<{ won: boolean; order: number[]; total: number; period: string } | null>(null);
  const [autoClose, setAutoClose] = useState(true);
  const [showRules, setShowRules] = useState<"how" | "presale" | null>(null);
  const [race, setRace] = useState(1); // 0..1 race progress, 1 = finished
  const raceRef = useRef<number | null>(null);

  useEffect(() => { syncServerTime(); }, []);
  const clearSel = useCallback(() => setSel([]), []);

  const runRace = useCallback(() => {
    if (raceRef.current) cancelAnimationFrame(raceRef.current);
    const start = performance.now();
    const DUR = 4500;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / DUR);
      setRace(p);
      if (p < 1) raceRef.current = requestAnimationFrame(step);
    };
    raceRef.current = requestAnimationFrame(step);
  }, []);
  useEffect(() => () => { if (raceRef.current) cancelAnimationFrame(raceRef.current); }, []);

  // ---------- global feed ----------
  const fetchFeed = useCallback(async () => {
    try {
      const res = await fetch(`https://draw.ar-lottery01.com/MotoRace/${MODE.feed}/GetHistoryIssuePage.json?_t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const list = data?.data?.list;
      if (!Array.isArray(list)) return;
      const fresh: DrawRow[] = [];
      for (const it of list) {
        const order = String(it?.premium ?? "").split(",").map((s) => Number(s.trim()));
        if (!validOrder(order)) continue;
        fresh.push({ id: String(it.issueNumber), order });
      }
      if (!fresh.length) return;
      setHistory((prev) => {
        const map = new Map<string, DrawRow>();
        [...fresh, ...prev].forEach((r) => { if (!map.has(r.id)) map.set(r.id, r); });
        const merged = [...map.values()].sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, 200);
        saveHistory(merged);
        if (prev.length && prev[0]?.id !== merged[0]?.id) runRace();
        return merged;
      });
    } catch {}
  }, [runRace]);

  useEffect(() => {
    fetchFeed();
    const t = setInterval(fetchFeed, 10000);
    return () => clearInterval(t);
  }, [fetchFeed]);

  useEffect(() => {
    const t = setInterval(() => {
      setCur((prev) => {
        const next = currentPeriod();
        if (sound && next.remaining <= 5 && next.remaining > 0 && next.remaining !== prev.remaining) beep(next.remaining === 1 ? 880 : 520, 0.15);
        if (next.id !== prev.id) { setTimeout(fetchFeed, 2000); setTimeout(fetchFeed, 5000); }
        return next;
      });
    }, 500);
    return () => clearInterval(t);
  }, [sound, fetchFeed]);

  // ---------- settle ----------
  const lastPopupRef = useRef("");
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
        const period = Object.keys(done).sort().pop()!;
        if (period && period !== lastPopupRef.current) {
          lastPopupRef.current = period;
          const total = won[period] || 0;
          // show popup after the race animation
          setTimeout(() => {
            if (sound) beep(total > 0 ? 987 : 300, 0.3);
            setPopup({ won: total > 0, order: map.get(period)!, total, period });
          }, 4700);
        }
      }
      return changed ? next : prev;
    });
  }, [history, onAdjustBalance, onSettleBet, sound]);

  useEffect(() => {
    if (!popup || !autoClose) return;
    const t = setTimeout(() => setPopup(null), 3000);
    return () => clearTimeout(t);
  }, [popup, autoClose]);

  const inLock = cur.remaining <= 5;
  useEffect(() => { if (inLock) clearSel(); }, [inLock, clearSel]);
  const clock = useMemo(() => `${pad(Math.floor(cur.remaining / 60), 2)}:${pad(cur.remaining % 60, 2)}`.split(""), [cur.remaining]);
  const latest = history[0];
  const racing = race < 1;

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
      const id = (onRecordBet?.(perBet, { round: cur.id, pick: pickLabel(p) }) as string) || `moto_${Date.now()}_${i}`;
      return {
        betId: id, period: cur.id, pick: p, amount: perBet,
        contract: Math.round(perBet * (1 - FEE) * 100) / 100, createdAt: serverNow(), settled: false,
      };
    });
    setBets((prev) => { const n = [...recs, ...prev]; saveBets(n); return n; });
    onToast?.(`Bet placed for ${cur.id}`, "success");
    if (sound) beep(740, 0.12);
    clearSel();
  };

  // ---------- race track positions ----------
  // x in % of track width for each bike (1-10)
  const bikeX = useMemo(() => {
    const order = latest?.order || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const rank = new Map(order.map((n, i) => [n, i]));
    const out: Record<number, number> = {};
    for (let n = 1; n <= 10; n++) {
      const r = rank.get(n) ?? 9;
      const finalX = 84 - r * 7.5;
      if (!racing) { out[n] = finalX; continue; }
      const e = race < 0.5 ? 2 * race * race : 1 - Math.pow(-2 * race + 2, 2) / 2;
      const wobble = Math.sin(race * 18 + n * 1.7) * 6 * (1 - race) * Math.min(1, race * 4);
      out[n] = Math.max(0, e * finalX + wobble);
    }
    return out;
  }, [latest, race, racing]);

  // ---------- global trend (chart) ----------
  const trend = useMemo(() => {
    const rows = history.slice(0, 50);
    const freq = Array(11).fill(0) as number[];
    const missing = Array(11).fill(rows.length) as number[];
    const maxRun = Array(11).fill(0) as number[];
    const run = Array(11).fill(0) as number[];
    rows.forEach((r, i) => {
      const d = r.order[chartPlace]!;
      freq[d] = (freq[d] ?? 0) + 1;
      if (missing[d] === rows.length) missing[d] = i;
    });
    [...rows].reverse().forEach((r) => {
      const d = r.order[chartPlace]!;
      for (let n = 1; n <= 10; n++) {
        run[n] = n === d ? run[n]! + 1 : 0;
        if (run[n]! > maxRun[n]!) maxRun[n] = run[n]!;
      }
    });
    const avgMiss = freq.map((f) => (f ? Math.round(rows.length / f) : rows.length));
    const cut = (a: number[]) => a.slice(1);
    return { rows: rows.slice(0, 20), freq: cut(freq), missing: cut(missing), maxRun: cut(maxRun), avgMiss: cut(avgMiss), count: rows.length };
  }, [history, chartPlace]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(history.length / pageSize));
  const rows = history.slice((page - 1) * pageSize, page * pageSize);

  const pickBtn = (on: boolean, bg: string) => ({ background: bg, opacity: on ? 1 : 0.5, boxShadow: on ? "0 0 0 2px #fff inset" : "none" });
  const Tick = () => (
    <span className="absolute bottom-0 right-0 w-4 h-4 rounded-tl-md flex items-center justify-center" style={{ background: "#fff" }}>
      <Check className="w-3 h-3" style={{ color: "#000" }} />
    </span>
  );
  const BS = (v: number, s = 20) => <Dot letter={isBig(v) ? "B" : "S"} bg={isBig(v) ? C.big : C.small} size={s} />;
  const OE = (v: number, s = 20) => <Dot letter={v % 2 ? "O" : "E"} bg={v % 2 ? C.red : C.green} size={s} />;

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto select-none" style={{ backgroundColor: C.bg, color: C.text }}>
      {/* Top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b" style={{ backgroundColor: C.card, borderColor: C.border }}>
        <button onClick={onClose} className="p-2 -ml-2 rounded-full hover:bg-white/10 active:scale-95 transition"><ArrowLeft className="w-5 h-5" /></button>
        <span className="font-extrabold text-base tracking-wide">Moto Race</span>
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
            <div className="inline-block animate-[mrmarquee_20s_linear_infinite]">Pick the bike that finishes 1st, 2nd or 3rd. Results are the same global race for every player.</div>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0" style={{ background: GRAD, color: "#000" }}>Detail</span>
        </div>

        {/* Mode card */}
        <div className="mx-3.5 mt-3 rounded-2xl p-1.5 border" style={{ backgroundColor: C.card, borderColor: C.border }}>
          <div className="h-[72px] rounded-xl flex items-center justify-center gap-3" style={{ background: `linear-gradient(180deg, ${C.cyan}, ${C.lime})`, color: "#000" }}>
            <span className="text-3xl">🏍️</span>
            <span className="text-sm font-black leading-tight">Moto Race<br />1Min</span>
          </div>
        </div>

        {/* Period + timer + race board */}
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
            <span className="font-bold text-base tracking-wide">{cur.id}</span>
            <div className="flex items-center gap-0.5">
              {clock.map((d, i) => d === ":" ? (
                <span key={i} className="w-3 text-center font-bold text-lg" style={{ color: C.cyan }}>:</span>
              ) : (
                <span key={`${i}${d}`} className="w-5 h-[30px] rounded flex items-center justify-center font-bold text-lg animate-[mrflip_.25s_ease-out]" style={{ backgroundColor: C.card2, color: C.cyan }}>{d}</span>
              ))}
            </div>
          </div>

          {/* Race track */}
          <div className="relative mt-3 rounded-[8px] overflow-hidden" style={{ background: "linear-gradient(180deg,#2E7D32,#1B5E20)" }}>
            <div className="relative mx-2 my-2 rounded-[6px] overflow-hidden" style={{ background: "#3B3B46" }}>
              {/* finish line */}
              <div className="absolute top-0 bottom-0 right-[3%] w-[8px] z-10"
                style={{ backgroundImage: "repeating-linear-gradient(0deg,#fff 0 6px,#111 6px 12px)" }} />
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <div key={n} className="relative h-[22px] border-b border-dashed" style={{ borderColor: "rgba(255,255,255,0.15)" }}>
                  <div className="absolute top-1/2 -translate-y-1/2 flex items-center gap-0.5" style={{ left: `${bikeX[n]}%`, transition: racing ? "none" : "left .4s ease-out" }}>
                    <span className={racing ? "animate-[mrshake_.18s_linear_infinite]" : ""}><MotoIcon color={BIKE[n]!} n={n} /></span>
                  </div>
                </div>
              ))}
              {inLock && !racing && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40 text-white font-black text-lg tracking-wide">
                  <Flag className="w-5 h-5 mr-2" /> Race starts soon
                </div>
              )}
            </div>
          </div>

          {/* Podium */}
          <div className="mt-3 grid grid-cols-3 gap-2">
            {PLACES.map((p) => {
              const v = latest?.order[p];
              return (
                <div key={p} className="rounded-xl py-2 flex flex-col items-center gap-1" style={{ backgroundColor: C.card2 }}>
                  <span className="text-[11px] font-bold" style={{ color: [C.big, "#C0C6D0", "#CD7F32"][p] }}>{PLACE_NAME[p]}</span>
                  {v && !racing ? <Bike n={v} size={30} /> : <span className="w-[30px] h-[30px] rounded-[4px] flex items-center justify-center font-black" style={{ backgroundColor: C.card3, color: C.text3 }}>?</span>}
                </div>
              );
            })}
          </div>
          {latest && !racing && (
            <div className="mt-2 flex items-center justify-center gap-[3px] flex-wrap">
              <span className="text-[11px] mr-1" style={{ color: C.text2 }}>{latest.id}:</span>
              {latest.order.map((n, i) => <Bike key={i} n={n} size={18} />)}
            </div>
          )}
        </div>

        {/* Betting area */}
        <div className="mx-3.5 mt-3 rounded-2xl relative border shadow-lg overflow-hidden" style={{ backgroundColor: C.card, borderColor: C.border }}>
          <div className="h-10 flex justify-between gap-[3px]">
            {PLACES.map((k) => (
              <button key={k} onClick={() => setPlace(k)} className="flex-1 rounded-t-[5px] text-xs font-black"
                style={place === k ? { background: GRAD, color: "#000" } : { backgroundColor: C.card2, color: C.text2 }}>{PLACE_NAME[k]} place</button>
            ))}
          </div>

          <div className="p-3">
            <div className="grid grid-cols-4 gap-[7px]">
              {([["big", C.big], ["small", C.small], ["odd", C.red], ["even", C.green]] as const).map(([k, bg]) => {
                const p: Pick = { place, kind: k };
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
              {PLACE_NAME[place]} place: Big 6–10 · Small 1–5
            </div>

            <div className="grid grid-cols-5 mt-1">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
                const p: Pick = { place, kind: "num", n };
                const on = isOn(p);
                return (
                  <button key={n} onClick={() => toggle(p)} className="h-[64px] mt-2 flex flex-col items-center justify-center active:scale-95 transition">
                    <span className="w-11 h-11 rounded-lg flex items-center justify-center font-black text-xl text-white"
                      style={{ background: BIKE[n], opacity: on ? 1 : 0.75, boxShadow: on ? "0 0 0 3px #fff" : "none", textShadow: "0 1px 2px rgba(0,0,0,.5)" }}>{n}</span>
                    <span className="text-[11px] mt-0.5" style={{ color: C.text2 }}>{ODDS.num}X</span>
                  </button>
                );
              })}
            </div>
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
            <div className="grid grid-cols-[1fr_2.2fr_1fr] text-[11px] font-bold py-2.5 px-2 text-center" style={{ background: GRAD, color: "#000" }}>
              <span>Period</span><span>Result</span><span>1st place</span>
            </div>
            {rows.map((h) => {
              const w = h.order[0]!;
              return (
                <div key={h.id} className="grid grid-cols-[1fr_2.2fr_1fr] items-center text-center py-2.5 px-2 border-b text-xs" style={{ borderColor: C.border }}>
                  <span className="font-semibold text-[10px] break-all">{h.id}</span>
                  <span className="flex items-center justify-center gap-[2px] flex-wrap">{h.order.map((n, i) => <Bike key={i} n={n} size={16} />)}</span>
                  <span className="flex items-center justify-center gap-1">
                    <Bike n={w} size={20} />
                    {BS(w)}
                    {OE(w)}
                  </span>
                </div>
              );
            })}
            {!rows.length && <div className="py-8 text-center text-xs" style={{ color: C.text3 }}>Loading Moto Race results...</div>}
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
              {PLACES.map((k) => (
                <button key={k} onClick={() => setChartPlace(k)} className="flex-1 h-8 rounded-lg text-xs font-black"
                  style={chartPlace === k ? { background: GRAD, color: "#000" } : { backgroundColor: C.card2, color: C.text2 }}>{PLACE_NAME[k]} place</button>
              ))}
            </div>
            <div className="px-2 pb-1 text-[11px]" style={{ color: C.text3 }}>Statistic (last {trend.count} periods)</div>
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
              {Array.from({ length: 10 }, (_, i) => <span key={i}>{i + 1}</span>)}
            </div>
            {trend.rows.map((h) => {
              const d = h.order[chartPlace]!;
              return (
                <div key={h.id} className="grid grid-cols-[104px_repeat(10,1fr)] items-center py-1.5 px-2 border-b text-[11px]" style={{ borderColor: C.border }}>
                  <span className="text-[9px]" style={{ color: C.text2 }}>{h.id}</span>
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <span key={n} className="flex justify-center">
                      {n === d ? <Bike n={n} size={18} /> : <span style={{ color: C.text3 }}>{n}</span>}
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
            {!bets.length ? (
              <div className="py-8 text-center text-xs" style={{ color: C.text3 }}>No Moto Race bets yet.</div>
            ) : bets.map((b) => (
              <div key={b.betId} className="rounded-xl p-3 border flex flex-col gap-1.5" style={{ backgroundColor: C.card2, borderColor: C.border }}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold">{b.period}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold"
                    style={!b.settled ? { backgroundColor: C.big, color: "#000" } : b.won ? { backgroundColor: C.green, color: "#fff" } : { backgroundColor: C.card3, color: C.text3 }}>
                    {!b.settled ? "Pending" : b.won ? "Won" : "Lost"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs" style={{ color: C.text2 }}>
                  <span>Pick: <b style={{ color: C.text }}>{pickLabel(b.pick)}</b></span>
                  <span>Bet: Rs {money(b.amount)}</span>
                </div>
                {b.settled && b.order && (
                  <div className="flex items-center justify-between text-xs pt-1 border-t" style={{ borderColor: C.border }}>
                    <span className="flex items-center gap-[2px]">{b.order.slice(0, 3).map((n, i) => <Bike key={i} n={n} size={18} />)}</span>
                    <span className="font-bold" style={{ color: b.won ? C.green : C.text3 }}>{b.won ? `+Rs ${money(b.payout || 0)}` : `-Rs ${money(b.amount)}`}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bet sheet */}
      {sel.length > 0 && !inLock && (
        <div className="fixed inset-x-0 bottom-0 z-[60] flex justify-center">
          <div className="w-full max-w-md rounded-t-3xl border-t p-4 shadow-2xl animate-[mrup_.2s_ease-out]" style={{ backgroundColor: C.card, borderColor: C.border }}>
            <div className="flex items-center justify-between">
              <span className="font-black text-sm">{MODE.label}</span>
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
          <div className="w-[290px] h-[410px] rounded-3xl relative shadow-2xl flex flex-col justify-between p-6 animate-[mrpop_.35s_ease-out]" onClick={(e) => e.stopPropagation()}
            style={{ background: popup.won ? "linear-gradient(180deg,#FFB547,#F36F21)" : "linear-gradient(180deg,#8FA3C8,#4B5D82)", color: "#fff" }}>
            <div className="text-center pt-2">
              <div className="text-4xl mb-1">{popup.won ? "🏆" : "😔"}</div>
              <h2 className="text-2xl font-black">{popup.won ? "Congratulations" : "Sorry"}</h2>
              <div className="text-[11px] opacity-90 mt-1">Race results (1st · 2nd · 3rd)</div>
              <div className="flex items-center justify-center gap-1.5 mt-2">
                {popup.order.slice(0, 3).map((n, i) => <Bike key={i} n={n} size={30} />)}
              </div>
            </div>
            <div className="rounded-2xl bg-white py-4 px-3 text-center" style={{ color: popup.won ? "#F36F21" : "#4B5D82" }}>
              <div className="text-sm font-bold">{popup.won ? "Bonus" : "Lose"}</div>
              {popup.won ? <div className="text-3xl font-black mt-0.5">Rs {money(popup.total)}</div> : <div className="text-xl font-bold mt-0.5 opacity-80">Better luck next time</div>}
              <div className="text-[11px] mt-2 text-gray-500">Period: Moto Race 1Min {popup.period}</div>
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
                  <p>Moto Race 1Min: one race every minute with 10 bikes numbered 1–10. The result is the finishing order. A 2% service fee applies to each bet.</p>
                  <p><b>1st / 2nd / 3rd place</b>: pick the bike number 1–10 that finishes in that place ({ODDS.num}X).</p>
                  <p><b>Big</b> 6–10, <b>Small</b> 1–5, <b>Odd</b>, <b>Even</b> on the bike in that place pay {ODDS.bsoe}X.</p>
                  <p>Example: bet Rs 100 → contract Rs 98. Win on a bike number pays Rs 98 × {ODDS.num} = Rs {money(98 * ODDS.num)}.</p>
                </>
              ) : (
                <>
                  <p>1. Bets are final once placed and cannot be cancelled.</p>
                  <p>2. Betting closes in the last 5 seconds of every period.</p>
                  <p>3. Results come from the global Moto Race draw and are the same for every player.</p>
                </>
              )}
            </div>
            <button onClick={() => setShowRules(null)} className="w-full py-3 font-bold text-xs border-t" style={{ borderColor: C.border, color: C.cyan }}>Close</button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes mrmarquee { 0% { transform: translateX(100%); } 100% { transform: translateX(-100%); } }
        @keyframes mrflip { 0% { transform: rotateX(90deg); opacity: .3; } 100% { transform: rotateX(0); opacity: 1; } }
        @keyframes mrup { 0% { transform: translateY(100%); } 100% { transform: translateY(0); } }
        @keyframes mrpop { 0% { transform: scale(.7); opacity: 0; } 70% { transform: scale(1.03); opacity: 1; } 100% { transform: scale(1); } }
        @keyframes mrshake { 0% { margin-top: -1px; } 50% { margin-top: 1px; } 100% { margin-top: -1px; } }
      `}</style>
    </div>
  );
}
