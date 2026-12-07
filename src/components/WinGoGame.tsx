import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Volume2, VolumeX, RefreshCw, Wallet, Megaphone, BookOpen, X, Check, ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";

// ============================================================== //
// WIN GO (30s / 1Min / 3Min / 5Min)                               //
// Results are GLOBAL: every device computes the same period number //
// and the same result from the period id, so all players see the  //
// same draw, history and trend. Periods reset at 00:00 Pakistan.   //
// ============================================================== //

type ModeKey = "30s" | "1m" | "3m" | "5m";
type Mode = { key: ModeKey; label: string; short: string; sec: number; code: string };
export const WINGO_MODES: Mode[] = [
  { key: "30s", label: "Win Go 30s", short: "WinGo 30s", sec: 30, code: "10005" },
  { key: "1m", label: "Win Go 1Min", short: "WinGo 1 Min", sec: 60, code: "10001" },
  { key: "3m", label: "Win Go 3Min", short: "WinGo 3 Min", sec: 180, code: "10002" },
  { key: "5m", label: "Win Go 5Min", short: "WinGo 5 Min", sec: 300, code: "10003" },
];
const modeOf = (k: ModeKey) => WINGO_MODES.find((m) => m.key === k)!;

const PK_OFFSET = 5 * 3600 * 1000;
const DAY = 86400000;
const SALT = "winzo-wingo-global-v1";
const FEE = 0.02; // 2% service fee, same as WinGo: Rs 100 bet -> Rs 98 contract

// ---------- time (corrected to the server clock so all devices agree) ----------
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
      if (Math.abs(serverOffset) < 1500) serverOffset = 0; // header has 1s precision; ignore tiny drift
    }
  } catch {}
}
const serverNow = () => Date.now() + serverOffset;

// ---------- periods ----------
const pad = (n: number, l: number) => String(n).padStart(l, "0");
function ymd(dayStart: number) {
  const d = new Date(dayStart);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1, 2)}${pad(d.getUTCDate(), 2)}`;
}
function periodAt(mode: Mode, dayStart: number, idx: number) {
  const perDay = DAY / 1000 / mode.sec;
  while (idx < 0) { dayStart -= DAY; idx += perDay; }
  while (idx >= perDay) { dayStart += DAY; idx -= perDay; }
  const id = `${ymd(dayStart)}${mode.code}${pad(idx + 1, 4)}`;
  const endAt = dayStart - PK_OFFSET + (idx + 1) * mode.sec * 1000;
  return { id, endAt };
}
function currentPeriod(mode: Mode, now: number) {
  const pk = now + PK_OFFSET;
  const dayStart = Math.floor(pk / DAY) * DAY;
  const secInto = (pk - dayStart) / 1000;
  const idx = Math.floor(secInto / mode.sec);
  const remaining = Math.max(0, Math.ceil(mode.sec - (secInto - idx * mode.sec)));
  const { id, endAt } = periodAt(mode, dayStart, idx);
  return { id, idx, dayStart, remaining, endAt };
}

// ---------- results ----------
function cyrb53(str: string) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}
export const wingoResult = (periodId: string) => cyrb53(`${SALT}:${periodId}`) % 10;
const isBig = (n: number) => n >= 5;
const colorsOf = (n: number): ("green" | "red" | "violet")[] =>
  n === 0 ? ["red", "violet"] : n === 5 ? ["green", "violet"] : n % 2 === 1 ? ["green"] : ["red"];

type Select = "green" | "violet" | "red" | "big" | "small" | "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";
function payoutMultiple(sel: Select, n: number) {
  switch (sel) {
    case "green": return [1, 3, 7, 9].includes(n) ? 2 : n === 5 ? 1.5 : 0;
    case "red": return [2, 4, 6, 8].includes(n) ? 2 : n === 0 ? 1.5 : 0;
    case "violet": return n === 0 || n === 5 ? 4.5 : 0;
    case "big": return isBig(n) ? 2 : 0;
    case "small": return !isBig(n) ? 2 : 0;
    default: return Number(sel) === n ? 9 : 0;
  }
}

// ---------- colors ----------
const C = {
  bg: "#15131E", card: "#201D2B", card2: "#282537", pill: "#38374B", border: "rgba(255,255,255,0.08)",
  text: "#E6EBF0", text2: "#9EA2A8", cyan: "#21D9CC", lime: "#BED921",
  green: "#18B660", red: "#FD565C", violet: "#B659FE", big: "#FFA82E", small: "#5088D3",
};
const selColor = (s: Select) =>
  s === "green" ? C.green : s === "red" ? C.red : s === "violet" ? C.violet : s === "big" ? C.big : s === "small" ? C.small : ballBg(Number(s));
function ballBg(n: number) {
  if (n === 0) return `linear-gradient(135deg, ${C.red} 50%, ${C.violet} 50%)`;
  if (n === 5) return `linear-gradient(135deg, ${C.green} 50%, ${C.violet} 50%)`;
  return n % 2 === 1 ? C.green : C.red;
}
const selLabel = (s: Select) => (/^\d$/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1));

// ---------- sound (generated, no files needed) ----------
let audioCtx: AudioContext | null = null;
function beep(freq: number, dur: number, vol = 0.25) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "sine";
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch {}
}
const tick5 = () => beep(880, 0.14);
const tickEnd = () => { beep(1320, 0.4, 0.3); setTimeout(() => beep(1760, 0.3, 0.2), 120); };

// ---------- my bets (per account) ----------
type MyBet = {
  id: string; hostId?: string | undefined; mode: ModeKey; period: string; endAt: number; select: Select;
  base: number; qty: number; amount: number; fee: number; contract: number;
  status: "pending" | "won" | "lost"; result?: number | undefined; win: number; time: string;
};
const betsKey = (phone: string) => `winzo_wingo_bets_${phone}`;
const readBets = (phone: string): MyBet[] => { if (typeof window === "undefined") return []; try { return JSON.parse(localStorage.getItem(betsKey(phone)) || "[]"); } catch { return []; } };
const writeBets = (phone: string, list: MyBet[]) => { try { localStorage.setItem(betsKey(phone), JSON.stringify(list.slice(0, 500))); } catch {} };
const stamp = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)} ${pad(d.getHours(), 2)}:${pad(d.getMinutes(), 2)}:${pad(d.getSeconds(), 2)}`; };
const money = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ============================================================== //
export type WinGoProps = {
  phone: string;
  balance: number;
  onClose: () => void;
  onAdjustBalance: (delta: number) => void;
  onRecordBet?: (amount: number, meta: { round: string; pick: string; mode: string }) => string | undefined;
  onSettleBet?: (hostId: string, won: boolean, win: number) => void;
  onDeposit?: () => void;
  onWithdraw?: () => void;
  onToast?: (msg: string) => void;
};

const BALL_HEX: Record<string, [string, string, string]> = {
  green: ["#3BE08A", "#18B660", "#0B7A3F"],
  red: ["#FF8A8E", "#FD565C", "#B8242A"],
  violet: ["#D9A3FF", "#B659FE", "#7A22C4"],
};
function Ball({ n, size = 28, plain = false }: { n: number; size?: number; plain?: boolean }) {
  const cols = colorsOf(n);
  const a = BALL_HEX[cols[0]!]!;
  const b = BALL_HEX[(cols[1] || cols[0])!]!;
  const uid = `b${n}${plain ? "p" : ""}`;
  const numFill = cols.length > 1 ? `url(#${uid}t)` : a[1];
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="shrink-0 drop-shadow-[0_3px_3px_rgba(0,0,0,.35)]">
      <defs>
        <linearGradient id={`${uid}r`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a[0]} /><stop offset=".5" stopColor={a[2]} />
          <stop offset=".5" stopColor={b[0]} /><stop offset="1" stopColor={b[2]} />
        </linearGradient>
        <linearGradient id={`${uid}t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset=".5" stopColor={a[1]} /><stop offset=".5" stopColor={b[1]} />
        </linearGradient>
        <radialGradient id={`${uid}f`} cx=".38" cy=".32" r=".75">
          <stop offset="0" stopColor="#FFFFFF" /><stop offset=".7" stopColor="#F1F1F4" /><stop offset="1" stopColor="#CFCFD8" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill={`url(#${uid}r)`} />
      <circle cx="50" cy="50" r="48" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="2" />
      {plain ? (
        <text x="50" y="52" textAnchor="middle" dominantBaseline="central" fontSize="52" fontWeight="900" fill="#fff" fontFamily="Arial Black, Arial, sans-serif">{n}</text>
      ) : (
        <>
          <circle cx="50" cy="50" r="33" fill={`url(#${uid}f)`} />
          <text x="50" y="53" textAnchor="middle" dominantBaseline="central" fontSize="42" fontWeight="900" fill={numFill} fontFamily="Arial Black, Arial, sans-serif">{n}</text>
        </>
      )}
      <ellipse cx="36" cy="22" rx="18" ry="8" fill="rgba(255,255,255,.45)" transform="rotate(-25 36 22)" />
    </svg>
  );
}

function BigSmallChip({ big, size = 22 }: { big: boolean; size?: number }) {
  return (
    <span className="inline-flex items-center justify-center rounded-full font-black text-white"
      style={{ width: size, height: size, fontSize: size * 0.5, background: big ? "linear-gradient(180deg,#FFC25C,#F08A00)" : "linear-gradient(180deg,#7DB0F5,#3A6FC0)", boxShadow: "inset 0 -2px 0 rgba(0,0,0,.2)" }}>
      {big ? "B" : "S"}
    </span>
  );
}

export default function WinGoGame({ phone, balance, onClose, onAdjustBalance, onRecordBet, onSettleBet, onDeposit, onWithdraw, onToast }: WinGoProps) {
  const [modeKey, setModeKey] = useState<ModeKey>("30s");
  const mode = modeOf(modeKey);
  const [now, setNow] = useState(serverNow());
  const [soundOn, setSoundOn] = useState(() => typeof window === "undefined" || localStorage.getItem("winzo_wingo_sound") !== "off");
  const [myBets, setMyBets] = useState<MyBet[]>(() => readBets(phone));
  const [tab, setTab] = useState<"history" | "chart" | "mine">("history");
  const [page, setPage] = useState(1);
  const [presetQty, setPresetQty] = useState(1);
  const [sheet, setSheet] = useState<Select | null>(null);
  const [base, setBase] = useState(1);
  const [qty, setQty] = useState(1);
  const [agree, setAgree] = useState(true);
  const [showRules, setShowRules] = useState<"how" | "presale" | null>(null);
  const [popup, setPopup] = useState<{ won: boolean; total: number; period: string; result: number; label: string } | null>(null);
  const [autoClose, setAutoClose] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const lastBeep = useRef<number>(-1);
  const lastPeriod = useRef<string>("");
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;
  const toast = (m: string) => (onToast ? onToast(m) : alert(m));
  const cb = useRef({ onAdjustBalance, onSettleBet });
  cb.current = { onAdjustBalance, onSettleBet };

  useEffect(() => { syncServerTime(); }, []);
  useEffect(() => { localStorage.setItem("winzo_wingo_sound", soundOn ? "on" : "off"); }, [soundOn]);
  useEffect(() => { setPage(1); }, [modeKey, tab]);

  const cur = currentPeriod(mode, now);
  const inLock = cur.remaining <= 5;

  // ---- settle finished bets (also bets from earlier visits) ----
  const settle = useCallback((live: boolean) => {
    const t = serverNow();
    const list = readBets(phone);
    let changed = false;
    const byPeriod = new Map<string, { win: number; anyWon: boolean; mode: ModeKey; result: number }>();
    for (const b of list) {
      if (b.status !== "pending" || b.endAt > t) continue;
      const r = wingoResult(b.period);
      const mult = payoutMultiple(b.select, r);
      const win = Math.round(b.contract * mult * 100) / 100;
      b.result = r;
      b.status = mult > 0 ? "won" : "lost";
      b.win = mult > 0 ? win : 0;
      changed = true;
      if (b.win > 0) cb.current.onAdjustBalance(b.win);
      if (b.hostId) cb.current.onSettleBet?.(b.hostId, b.win > 0, b.win);
      if (live && t - b.endAt < 10000) {
        const agg = byPeriod.get(b.period) || { win: 0, anyWon: false, mode: b.mode, result: r };
        agg.win += b.win; agg.anyWon = agg.anyWon || b.win > 0;
        byPeriod.set(b.period, agg);
      }
    }
    if (changed) { writeBets(phone, list); setMyBets(list); }
    const last = [...byPeriod.entries()].pop();
    if (last) {
      const [period, a] = last;
      setPopup({ won: a.anyWon, total: Math.round(a.win * 100) / 100, period, result: a.result, label: modeOf(a.mode).label });
    }
  }, [phone]);

  useEffect(() => { settle(false); }, [settle]);

  // ---- clock: countdown, last-5s beeps, settle on period change ----
  useEffect(() => {
    const iv = setInterval(() => {
      const t = serverNow();
      setNow(t);
      const p = currentPeriod(mode, t);
      if (p.remaining <= 5 && p.remaining >= 1 && lastBeep.current !== p.remaining) {
        lastBeep.current = p.remaining;
        if (soundRef.current) tick5();
      }
      if (lastPeriod.current && lastPeriod.current !== p.id) {
        if (soundRef.current) tickEnd();
        lastBeep.current = -1;
      }
      lastPeriod.current = p.id;
      settle(true);
    }, 250);
    return () => clearInterval(iv);
  }, [mode, settle]);

  // close the bet sheet when the last 5 seconds start
  useEffect(() => { if (inLock && sheet) setSheet(null); }, [inLock, sheet]);

  // auto close popup after 3s
  useEffect(() => {
    if (!popup || !autoClose) return;
    const t = setTimeout(() => setPopup(null), 3000);
    return () => clearTimeout(t);
  }, [popup, autoClose]);

  // ---- global history for this mode ----
  const history = useMemo(() => {
    const out: { id: string; n: number }[] = [];
    for (let i = 1; i <= 500; i++) {
      const { id } = periodAt(mode, cur.dayStart, cur.idx - i);
      out.push({ id, n: wingoResult(id) });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode.key, cur.id]);

  const stats = useMemo(() => {
    const last100 = history.slice(0, 100).map((h) => h.n);
    return Array.from({ length: 10 }, (_, d) => {
      const freq = last100.filter((x) => x === d).length;
      const missing = last100.indexOf(d) === -1 ? 100 : last100.indexOf(d);
      let maxC = 0, c = 0;
      for (const x of last100) { if (x === d) { c++; maxC = Math.max(maxC, c); } else c = 0; }
      const avg = Math.floor((100 - freq) / (freq + 1));
      return { d, freq, missing, maxC, avg };
    });
  }, [history]);

  // ---- betting ----
  const openSheet = (s: Select) => {
    if (inLock) return;
    if (audioCtx === null && soundOn) beep(1, 0.01, 0.0001); // unlock audio on first tap
    setBase(1); setQty(presetQty); setSheet(s);
  };
  const total = base * qty;
  const confirmBet = () => {
    if (!sheet) return;
    if (!agree) { toast("Please agree to the pre-sale rules"); return; }
    if (inLock) { toast("Betting is closed for this period"); setSheet(null); return; }
    if (total <= 0) return;
    if (total > balance) { toast("Insufficient balance. Please recharge."); return; }
    const p = currentPeriod(mode, serverNow());
    const fee = Math.round(total * FEE * 100) / 100;
    onAdjustBalance(-total);
    const hostId = onRecordBet?.(total, { round: p.id, pick: sheet, mode: mode.label });
    const bet: MyBet = {
      id: `WG${Date.now()}${Math.floor(Math.random() * 1000)}`, hostId: hostId || undefined, mode: mode.key, period: p.id, endAt: p.endAt,
      select: sheet, base, qty, amount: total, fee, contract: Math.round((total - fee) * 100) / 100,
      status: "pending", win: 0, time: stamp(Date.now()),
    };
    const list = [bet, ...readBets(phone)];
    writeBets(phone, list);
    setMyBets(list);
    setSheet(null);
    toast("Bet succeed");
  };
  const randomPick = () => { if (!inLock) openSheet(String(Math.floor(Math.random() * 10)) as Select); };

  const refresh = () => { setRefreshing(true); setTimeout(() => setRefreshing(false), 700); };

  const mm = pad(Math.floor(cur.remaining / 60), 2);
  const ss = pad(cur.remaining % 60, 2);
  const digits = [mm[0], mm[1], ":", ss[0], ss[1]];
  const pageSize = 10;
  const modeBets = myBets.filter((b) => b.mode === mode.key);
  const totalPages = tab === "mine" ? Math.max(1, Math.ceil(modeBets.length / pageSize)) : Math.ceil(history.length / pageSize);
  const rows = history.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto" style={{ backgroundColor: C.bg }}>
      <div className="max-w-md mx-auto min-h-full pb-10" style={{ color: C.text }}>
        {/* Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between px-3 h-12" style={{ backgroundColor: C.card }}>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center"><ArrowLeft className="w-5 h-5" /></button>
          <span className="font-black tracking-wide">WIN GO</span>
          <button onClick={() => setSoundOn((s) => !s)} className="w-8 h-8 flex items-center justify-center">
            {soundOn ? <Volume2 className="w-5 h-5" style={{ color: C.cyan }} /> : <VolumeX className="w-5 h-5" style={{ color: C.text2 }} />}
          </button>
        </div>

        {/* Wallet */}
        <div className="mx-3 mt-3 rounded-2xl p-4 text-center relative overflow-hidden" style={{ backgroundColor: C.card, border: `1px solid ${C.border}` }}>
          <div className="flex items-center justify-center gap-2">
            <span className="text-2xl font-black">Rs {money(balance)}</span>
            <button onClick={refresh}><RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} style={{ color: C.text2 }} /></button>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-xs mt-1" style={{ color: C.text2 }}>
            <Wallet className="w-3.5 h-3.5" style={{ color: C.cyan }} /> Wallet balance
          </div>
          <div className="grid grid-cols-2 gap-3 mt-4">
            <button onClick={onWithdraw} className="py-2.5 rounded-full font-bold text-sm text-white" style={{ backgroundColor: C.red }}>Withdraw</button>
            <button onClick={onDeposit} className="py-2.5 rounded-full font-bold text-sm text-white" style={{ backgroundColor: C.green }}>Deposit</button>
          </div>
        </div>

        {/* Notice */}
        <div className="mx-3 mt-3 rounded-full px-3 py-2 flex items-center gap-2 overflow-hidden" style={{ backgroundColor: C.card }}>
          <Megaphone className="w-4 h-4 shrink-0" style={{ color: C.cyan }} />
          <div className="flex-1 overflow-hidden whitespace-nowrap text-xs" style={{ color: C.text2 }}>
            <div className="inline-block animate-[wgmarquee_18s_linear_infinite]">
              Welcome to Win Go. Results are the same for every player. Betting closes in the last 5 seconds of every period. Please play responsibly.
            </div>
          </div>
          <span className="text-[10px] font-bold px-2 py-1 rounded-full shrink-0" style={{ background: `linear-gradient(90deg, ${C.cyan}, ${C.lime})`, color: "#000" }}>Detail</span>
        </div>

        {/* Mode tabs */}
        <div className="mx-3 mt-3 grid grid-cols-4 gap-1 rounded-2xl p-1" style={{ backgroundColor: C.card }}>
          {WINGO_MODES.map((m) => {
            const on = m.key === modeKey;
            return (
              <button key={m.key} onClick={() => setModeKey(m.key)} className="rounded-xl py-2.5 flex flex-col items-center gap-1"
                style={on ? { background: `linear-gradient(180deg, ${C.cyan}, ${C.lime})`, color: "#000" } : { color: C.text2 }}>
                <svg viewBox="0 0 24 24" className="w-8 h-8"><circle cx="12" cy="12" r="10" fill={on ? "#fff" : C.pill} /><path d="M12 6v6l4 2" stroke={on ? "#000" : C.text2} strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
                <span className="text-[11px] font-bold leading-tight text-center">{m.short.replace("WinGo ", "Win Go ")}</span>
              </button>
            );
          })}
        </div>

        {/* Timer card */}
        <div className="mx-3 mt-3 rounded-2xl p-3 flex justify-between relative overflow-hidden" style={{ background: `linear-gradient(135deg, ${C.cyan}, ${C.lime})`, color: "#000", boxShadow: `0 6px 18px ${C.cyan}33` }}>
          <span className="absolute left-1/2 -top-3 w-6 h-6 rounded-full -translate-x-1/2" style={{ backgroundColor: C.bg }} />
          <span className="absolute left-1/2 -bottom-3 w-6 h-6 rounded-full -translate-x-1/2" style={{ backgroundColor: C.bg }} />
          <span className="absolute left-1/2 top-4 bottom-4 border-l-2 border-dashed border-black/25" />
          <div className="flex flex-col justify-between">
            <button onClick={() => setShowRules("how")} className="flex items-center gap-1 text-[11px] font-bold border border-black/40 rounded-full px-2.5 py-1 w-fit">
              <BookOpen className="w-3.5 h-3.5" /> How to play
            </button>
            <div className="text-xs font-bold mt-2">{mode.label}</div>
            <div className="flex gap-1 mt-1.5">{history.slice(0, 5).map((h, i) => <span key={h.id} className={i === 0 ? "animate-[wgdrop_.6s_ease-out]" : ""}><Ball n={h.n} size={28} plain /></span>)}</div>
          </div>
          <div className="flex flex-col items-end justify-between">
            <span className="text-xs font-bold">Time remaining</span>
            <div className="flex gap-1 my-1.5">
              {digits.map((d, i) => d === ":" ? (
                <span key={i} className="font-black text-xl">:</span>
              ) : (
                <span key={`${i}${d}`} className="w-6 h-8 rounded-md flex items-center justify-center font-black text-lg animate-[wgflip_.25s_ease-out]" style={{ background: "linear-gradient(180deg,#fff 50%,#EDEDED 50%)", boxShadow: "0 2px 0 rgba(0,0,0,.2)" }}>{d}</span>
              ))}
            </div>
            <span className="text-[13px] font-black tracking-wide">{cur.id}</span>
          </div>
        </div>

        {/* Betting area */}
        <div className="mx-3 mt-3 rounded-2xl p-3 relative" style={{ backgroundColor: C.card }}>
          <div className="grid grid-cols-3 gap-2.5">
            {(["green", "violet", "red"] as Select[]).map((s) => (
              <button key={s} onClick={() => openSheet(s)} className="py-3 font-black text-white text-sm active:scale-95 transition"
                style={{ background: `linear-gradient(180deg, ${BALL_HEX[s]![0]}, ${BALL_HEX[s]![1]} 55%, ${BALL_HEX[s]![2]})`, borderRadius: s === "green" ? "0 12px 0 12px" : s === "red" ? "12px 0 12px 0" : 12, boxShadow: `0 4px 10px ${BALL_HEX[s]![1]}55, inset 0 1px 0 rgba(255,255,255,.35)` }}>
                {selLabel(s)}
              </button>
            ))}
          </div>
          <div className="mt-3 rounded-2xl p-3 grid grid-cols-5 gap-2.5 place-items-center" style={{ background: `linear-gradient(180deg, ${C.card2}, #1B1926)`, boxShadow: "inset 0 2px 6px rgba(0,0,0,.35)" }}>
            {Array.from({ length: 10 }, (_, n) => (
              <button key={n} onClick={() => openSheet(String(n) as Select)} className="active:scale-90 hover:-translate-y-0.5 transition"><Ball n={n} size={54} /></button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-1.5">
            <button onClick={randomPick} className="px-3 py-1.5 rounded-lg text-xs font-bold border" style={{ borderColor: C.red, color: C.red }}>Random</button>
            {[1, 5, 10, 20, 50, 100].map((x) => (
              <button key={x} onClick={() => setPresetQty(x)} className="flex-1 py-1.5 rounded-lg text-xs font-bold"
                style={presetQty === x ? { backgroundColor: C.green, color: "#fff" } : { backgroundColor: C.pill, color: C.text2 }}>X{x}</button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 rounded-full overflow-hidden" style={{ boxShadow: "0 4px 12px rgba(0,0,0,.35)" }}>
            <button onClick={() => openSheet("big")} className="py-3 font-black text-white text-base tracking-wide active:brightness-90 relative"
              style={{ background: "linear-gradient(180deg,#FFC25C,#FFA82E 50%,#E88600)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.4)" }}>Big</button>
            <button onClick={() => openSheet("small")} className="py-3 font-black text-white text-base tracking-wide active:brightness-90 relative"
              style={{ background: "linear-gradient(180deg,#7DB0F5,#5088D3 50%,#3666B0)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.4)" }}>Small</button>
          </div>

          {/* Last 5 seconds lock */}
          {inLock && (
            <div className="absolute inset-0 rounded-2xl flex items-center justify-center gap-3 z-10" style={{ backgroundColor: "rgba(0,0,0,0.72)" }}>
              {pad(cur.remaining, 2).split("").map((d, i) => (
                <span key={i} className="w-24 h-32 rounded-2xl flex items-center justify-center font-black text-[90px] leading-none"
                  style={{ background: `linear-gradient(180deg, ${C.card2} 50%, #22202F 50%)`, color: C.lime, boxShadow: `0 0 30px ${C.cyan}55, inset 0 0 0 2px ${C.cyan}44`, textShadow: `0 0 18px ${C.lime}AA` }}>{d}</span>
              ))}
            </div>
          )}
        </div>

        {/* Records tabs */}
        <div className="mx-3 mt-4 grid grid-cols-3 gap-2">
          {([["history", "Game history"], ["chart", "Chart"], ["mine", "My history"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className="py-2.5 rounded-xl text-sm font-bold"
              style={tab === k ? { background: `linear-gradient(90deg, ${C.cyan}, ${C.lime})`, color: "#000" } : { backgroundColor: C.card, color: C.text2 }}>{l}</button>
          ))}
        </div>

        {tab === "history" && (
          <div className="mx-3 mt-3 rounded-2xl overflow-hidden" style={{ backgroundColor: C.card }}>
            <div className="grid grid-cols-[1.6fr_.8fr_.9fr_.8fr] text-xs font-bold py-2.5 px-3 text-center" style={{ backgroundColor: C.card2 }}>
              <span>Period</span><span>Number</span><span>Big Small</span><span>Color</span>
            </div>
            {rows.map((h) => (
              <div key={h.id} className="grid grid-cols-[1.6fr_.8fr_.9fr_.8fr] items-center text-center py-2.5 px-3 border-b" style={{ borderColor: C.border }}>
                <span className="text-xs" style={{ color: C.text2 }}>{h.id}</span>
                <span className="text-2xl font-black" style={h.n === 0 || h.n === 5 ? { background: ballBg(h.n), WebkitBackgroundClip: "text", color: "transparent" } : { color: ballBg(h.n) }}>{h.n}</span>
                <span className="text-sm flex items-center justify-center gap-1"><BigSmallChip big={isBig(h.n)} />{isBig(h.n) ? "Big" : "Small"}</span>
                <span className="flex justify-center gap-1">{colorsOf(h.n).map((c) => <span key={c} className="w-3 h-3 rounded-full" style={{ background: `radial-gradient(circle at 35% 30%, ${BALL_HEX[c]![0]}, ${BALL_HEX[c]![2]})` }} />)}</span>
              </div>
            ))}
          </div>
        )}

        {tab === "chart" && (
          <div className="mx-3 mt-3 rounded-2xl overflow-hidden" style={{ backgroundColor: C.card }}>
            <div className="grid grid-cols-[1.3fr_2.7fr] text-xs font-bold py-2.5 px-3" style={{ backgroundColor: C.card2 }}>
              <span>Period</span><span className="text-center">Number</span>
            </div>
            {page === 1 && (
              <div className="px-3 py-2.5 border-b text-[10px]" style={{ borderColor: C.border, color: C.text2 }}>
                <div className="font-bold mb-1.5" style={{ color: C.text }}>Statistic (last 100 Periods)</div>
                {([["Winning number", (s: any) => s.d], ["Missing", (s: any) => s.missing], ["Avg missing", (s: any) => s.avg], ["Frequency", (s: any) => s.freq], ["Max consecutive", (s: any) => s.maxC]] as const).map(([label, f]) => (
                  <div key={label} className="grid grid-cols-[1.3fr_2.7fr] items-center py-0.5">
                    <span>{label}</span>
                    <div className="grid grid-cols-10 text-center">{stats.map((s) => <span key={s.d} className={label === "Winning number" ? "mx-auto w-4 h-4 rounded-full border flex items-center justify-center" : ""} style={label === "Winning number" ? { borderColor: C.red, color: C.red } : {}}>{f(s)}</span>)}</div>
                  </div>
                ))}
              </div>
            )}
            <div className="relative">
              <div className="absolute top-0 bottom-0 pointer-events-none" style={{ left: "calc(12px + (100% - 24px) * 0.325)", right: 12 }}>
                <svg className="w-full h-full" viewBox={`0 0 100 ${rows.length * 40}`} preserveAspectRatio="none">
                  <polyline fill="none" stroke={C.red} strokeWidth="1.5" vectorEffect="non-scaling-stroke"
                    points={rows.map((h, i) => `${(h.n + 0.5) * 10},${i * 40 + 20}`).join(" ")} />
                </svg>
              </div>
              {rows.map((h) => (
                <div key={h.id} className="grid grid-cols-[1.3fr_2.7fr] items-center px-3 h-10 border-b" style={{ borderColor: C.border }}>
                  <span className="text-[10px]" style={{ color: C.text2 }}>{h.id}</span>
                  <div className="grid grid-cols-10 items-center relative">
                    {Array.from({ length: 10 }, (_, d) => d === h.n ? (
                      <span key={d} className="mx-auto relative z-10"><Ball n={d} size={20} plain /></span>
                    ) : (
                      <span key={d} className="mx-auto w-5 h-5 rounded-full flex items-center justify-center text-[10px] border" style={{ borderColor: C.pill, color: C.text2 }}>{d}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "mine" && (
          <div className="mx-3 mt-3 space-y-2">
            {modeBets.length === 0 && <div className="rounded-2xl py-10 text-center text-sm" style={{ backgroundColor: C.card, color: C.text2 }}>No data</div>}
            {modeBets.slice((page - 1) * pageSize, page * pageSize).map((b) => (
              <div key={b.id} className="rounded-2xl p-3" style={{ backgroundColor: C.card }}>
                <button className="w-full flex items-center gap-3" onClick={() => setExpanded(expanded === b.id ? null : b.id)}>
                  {/^\d$/.test(b.select) ? <Ball n={Number(b.select)} size={44} /> : <span className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-white text-sm" style={{ background: b.select === "big" || b.select === "small" ? selColor(b.select) : `linear-gradient(180deg, ${BALL_HEX[b.select]![0]}, ${BALL_HEX[b.select]![2]})` }}>{selLabel(b.select)}</span>}
                  <div className="flex-1 text-left">
                    <div className="text-xs font-bold">{b.period}</div>
                    <div className="text-[10px]" style={{ color: C.text2 }}>{b.time}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-bold px-2 py-0.5 rounded border inline-block"
                      style={b.status === "won" ? { borderColor: C.green, color: C.green } : b.status === "lost" ? { borderColor: C.red, color: C.red } : { borderColor: C.text2, color: C.text2 }}>
                      {b.status === "won" ? "Succeed" : b.status === "lost" ? "Failed" : "Pending"}
                    </div>
                    <div className="text-xs font-bold mt-0.5" style={{ color: b.status === "won" ? C.green : b.status === "lost" ? C.red : C.text2 }}>
                      {b.status === "won" ? `+Rs ${money(b.win)}` : b.status === "lost" ? `-Rs ${money(b.amount)}` : `Rs ${money(b.amount)}`}
                    </div>
                  </div>
                  <ChevronDown className={`w-4 h-4 transition ${expanded === b.id ? "rotate-180" : ""}`} style={{ color: C.text2 }} />
                </button>
                {expanded === b.id && (
                  <div className="mt-3 pt-3 border-t space-y-1.5 text-xs" style={{ borderColor: C.border }}>
                    {[
                      ["Order number", b.id], ["Period", b.period], ["Purchase amount", `Rs ${money(b.amount)}`], ["Quantity", String(b.qty)],
                      ["Amount after tax", `Rs ${money(b.contract)}`], ["Tax", `Rs ${money(b.fee)}`],
                      ["Result", b.result === undefined ? "-" : `${b.result} ${colorsOf(b.result).map(selLabel as any).join(" ")} ${isBig(b.result) ? "Big" : "Small"}`],
                      ["Select", selLabel(b.select)], ["Status", b.status === "won" ? "Succeed" : b.status === "lost" ? "Failed" : "Pending"],
                      ["Win/lose", b.status === "won" ? `+Rs ${money(b.win)}` : b.status === "lost" ? `-Rs ${money(b.amount)}` : "-"], ["Order time", b.time],
                    ].map(([k, v]) => (
                      <div key={k} className="flex justify-between rounded-lg px-2.5 py-1.5" style={{ backgroundColor: C.card2 }}>
                        <span style={{ color: C.text2 }}>{k}</span><span className="font-semibold">{v}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        <div className="mt-4 flex items-center justify-center gap-5">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="w-9 h-9 rounded-lg flex items-center justify-center disabled:opacity-40" style={{ backgroundColor: C.card }}><ChevronLeft className="w-4 h-4" /></button>
          <span className="text-sm" style={{ color: C.text2 }}>{page}/{totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="w-9 h-9 rounded-lg flex items-center justify-center disabled:opacity-40" style={{ background: `linear-gradient(90deg, ${C.cyan}, ${C.lime})`, color: "#000" }}><ChevronRight className="w-4 h-4" /></button>
        </div>
      </div>

      {/* Bet sheet */}
      {sheet && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60" onClick={() => setSheet(null)}>
          <div className="w-full max-w-md rounded-t-3xl overflow-hidden" style={{ backgroundColor: C.card }} onClick={(e) => e.stopPropagation()}>
            <div className="pt-4 pb-5 text-center text-white" style={{ background: selColor(sheet), clipPath: "polygon(0 0,100% 0,100% 80%,50% 100%,0 80%)" }}>
              <div className="font-black text-lg">{mode.label}</div>
              <div className="mt-1.5 inline-block bg-white text-black text-sm font-bold rounded-lg px-6 py-1">Select {selLabel(sheet)}</div>
            </div>
            <div className="p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">Balance</span>
                <div className="flex gap-1.5">
                  {[1, 10, 100, 1000].map((v) => (
                    <button key={v} onClick={() => setBase(v)} className="w-12 py-1.5 rounded-md text-sm font-bold"
                      style={base === v ? { background: selColor(sheet), color: "#fff" } : { backgroundColor: C.pill, color: C.text2 }}>{v}</button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">Quantity</span>
                <div className="flex items-center gap-1.5">
                  <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="w-8 h-8 rounded-md font-black text-white" style={{ background: selColor(sheet) }}>-</button>
                  <input value={qty} onChange={(e) => setQty(Math.max(1, Math.min(10000, Number(e.target.value.replace(/\D/g, "")) || 1)))}
                    className="w-16 h-8 rounded-md text-center font-bold outline-none" style={{ backgroundColor: C.pill, color: C.text }} />
                  <button onClick={() => setQty((q) => Math.min(10000, q + 1))} className="w-8 h-8 rounded-md font-black text-white" style={{ background: selColor(sheet) }}>+</button>
                </div>
              </div>
              <div className="flex justify-end gap-1.5">
                {[1, 5, 10, 20, 50, 100].map((x) => (
                  <button key={x} onClick={() => setQty(x)} className="px-2.5 py-1.5 rounded-md text-xs font-bold"
                    style={qty === x ? { background: selColor(sheet), color: "#fff" } : { backgroundColor: C.pill, color: C.text2 }}>X{x}</button>
                ))}
              </div>
              <button onClick={() => setAgree((a) => !a)} className="flex items-center gap-2 text-sm">
                <span className="w-5 h-5 rounded-full flex items-center justify-center" style={{ backgroundColor: agree ? C.green : C.pill }}>{agree && <Check className="w-3.5 h-3.5 text-white" />}</span>
                I agree <span className="font-bold" style={{ color: C.red }} onClick={(e) => { e.stopPropagation(); setShowRules("presale"); }}>《Pre-sale rules》</span>
              </button>
            </div>
            <div className="grid grid-cols-[1fr_2fr]">
              <button onClick={() => setSheet(null)} className="py-4 font-bold" style={{ backgroundColor: C.pill, color: C.text2 }}>Cancel</button>
              <button onClick={confirmBet} className="py-4 font-bold text-white" style={{ background: selColor(sheet) }}>Total amount Rs {money(total)}</button>
            </div>
          </div>
        </div>
      )}

      {/* Win / loss popup */}
      {popup && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-6" onClick={() => setPopup(null)}>
          <div className="w-full max-w-xs rounded-3xl overflow-hidden text-center relative animate-[wgpop_.35s_ease-out]" onClick={(e) => e.stopPropagation()}
            style={{ background: popup.won ? "linear-gradient(180deg,#FFB547,#F36F21)" : "linear-gradient(180deg,#8FA3C8,#4B5D82)" }}>
            <div className="pt-8 px-5 pb-5 text-white">
              <div className="text-5xl mb-1">{popup.won ? "🏆" : "😔"}</div>
              <div className="text-2xl font-black">{popup.won ? "Congratulations" : "Sorry"}</div>
              <div className="mt-3 flex items-center justify-center gap-2 text-xs">
                <span>Lottery results</span>
                <span className="px-2 py-0.5 rounded-md font-bold" style={{ background: ballBg(popup.result) }}>{colorsOf(popup.result).map((c) => selLabel(c)).join(" ")}</span>
                <Ball n={popup.result} size={30} />
                <span className="px-2 py-0.5 rounded-md font-bold" style={{ backgroundColor: isBig(popup.result) ? C.big : C.small }}>{isBig(popup.result) ? "Big" : "Small"}</span>
              </div>
              <div className="mt-4 rounded-2xl bg-white py-4" style={{ color: popup.won ? "#F36F21" : "#4B5D82" }}>
                <div className="text-sm font-bold">{popup.won ? "Bonus" : "Lose"}</div>
                {popup.won && <div className="text-2xl font-black">Rs {money(popup.total)}</div>}
                <div className="text-[11px] mt-1 text-gray-500">Period: {popup.label} {popup.period}</div>
              </div>
              <button onClick={() => setAutoClose((a) => !a)} className="mt-3 flex items-center justify-center gap-1.5 text-xs w-full">
                <span className="w-4 h-4 rounded-full border border-white flex items-center justify-center">{autoClose && <Check className="w-3 h-3" />}</span>
                3 seconds auto close
              </button>
            </div>
            <button onClick={() => setPopup(null)} className="absolute top-3 right-3 w-7 h-7 rounded-full bg-black/20 flex items-center justify-center"><X className="w-4 h-4 text-white" /></button>
          </div>
        </div>
      )}

      {/* Rules */}
      {showRules && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-5" onClick={() => setShowRules(null)}>
          <div className="w-full max-w-sm rounded-2xl overflow-hidden" style={{ backgroundColor: C.card }} onClick={(e) => e.stopPropagation()}>
            <div className="py-3 text-center font-black" style={{ background: `linear-gradient(90deg, ${C.cyan}, ${C.lime})`, color: "#000" }}>
              {showRules === "how" ? "How to play" : "Pre-sale rules"}
            </div>
            <div className="p-4 text-xs leading-relaxed space-y-2 max-h-[60vh] overflow-y-auto" style={{ color: C.text2 }}>
              {showRules === "how" ? (
                <>
                  <p>{mode.label}: one period every {mode.sec >= 60 ? `${mode.sec / 60} minute${mode.sec > 60 ? "s" : ""}` : `${mode.sec} seconds`}. The last 5 seconds of each period are closed for betting. Periods restart every day at 00:00.</p>
                  <p>A 2% service fee is taken from each bet. For a Rs 100 bet, the contract amount is Rs 98.</p>
                  <p><b style={{ color: C.green }}>Select green:</b> if the result is 1, 3, 7 or 9 you get (98×2) Rs 196. If the result is 5 you get (98×1.5) Rs 147.</p>
                  <p><b style={{ color: C.red }}>Select red:</b> if the result is 2, 4, 6 or 8 you get (98×2) Rs 196. If the result is 0 you get (98×1.5) Rs 147.</p>
                  <p><b style={{ color: C.violet }}>Select violet:</b> if the result is 0 or 5 you get (98×4.5) Rs 441.</p>
                  <p><b style={{ color: C.text }}>Select a number:</b> if the result matches your number you get (98×9) Rs 882.</p>
                  <p><b style={{ color: C.big }}>Select big:</b> if the result is 5, 6, 7, 8 or 9 you get (98×2) Rs 196.</p>
                  <p><b style={{ color: C.small }}>Select small:</b> if the result is 0, 1, 2, 3 or 4 you get (98×2) Rs 196.</p>
                </>
              ) : (
                <>
                  <p>To keep the platform fair, every player agrees to these rules before placing a bet.</p>
                  <p>1. A bet is final once it is placed and can't be cancelled.</p>
                  <p>2. Betting closes in the last 5 seconds of every period.</p>
                  <p>3. Results are produced by the system and are the same for every player.</p>
                  <p>4. Using bugs, multiple accounts or other unfair methods leads to account suspension and loss of winnings.</p>
                </>
              )}
            </div>
            <button onClick={() => setShowRules(null)} className="w-full py-3 font-bold border-t" style={{ borderColor: C.border, color: C.cyan }}>Close</button>
          </div>
        </div>
      )}

      <style>{`@keyframes wgmarquee { 0% { transform: translateX(100%); } 100% { transform: translateX(-100%); } }
@keyframes wgflip { 0% { transform: rotateX(90deg); opacity: .3; } 100% { transform: rotateX(0); opacity: 1; } }
@keyframes wgdrop { 0% { transform: translateY(-18px) scale(.6); opacity: 0; } 60% { transform: translateY(3px) scale(1.1); opacity: 1; } 100% { transform: translateY(0) scale(1); } }
@keyframes wgpop { 0% { transform: scale(.6); opacity: 0; } 70% { transform: scale(1.05); opacity: 1; } 100% { transform: scale(1); } }`}</style>
    </div>
  );
}
