import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Volume2, VolumeX, RefreshCw, Wallet, Megaphone, BookOpen, X, Check, ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";

// ============================================================== //
// TRX WIN GO (1Min / 3Min / 5Min / 10Min)                         //
// Results are GLOBAL: every period's result is the last digit of a  //
// TRON (TRX) block hash, read from the public TrxWinGo draw feed    //
// (same feed other TRX WinGo sites use). Periods reset at 00:00 UTC //
// (05:00 Pakistan). If the feed can't be reached, a period falls    //
// back to a locally computed result after 90 seconds.               //
// ============================================================== //

type ModeKey = "1m" | "3m" | "5m" | "10m";
type Mode = { key: ModeKey; label: string; short: string; sec: number; code: string };
export const TRX_WINGO_MODES: Mode[] = [
  { key: "1m", label: "Trx Win Go 1Min", short: "Trx Win Go 1Min", sec: 60, code: "10301" },
  { key: "3m", label: "Trx Win Go 3Min", short: "Trx Win Go 3Min", sec: 180, code: "10302" },
  { key: "5m", label: "Trx Win Go 5Min", short: "Trx Win Go 5Min", sec: 300, code: "10303" },
  { key: "10m", label: "Trx Win Go 10Min", short: "Trx Win Go 10Min", sec: 600, code: "10304" },
];
const modeOf = (k: ModeKey) => TRX_WINGO_MODES.find((m) => m.key === k)!;

const PK_OFFSET = 0; // global TRX WinGo periods count from 00:00 UTC
const DAY = 86400000;
const SALT = "winzo-trx-wingo-global-v1";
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
export const trxResult = (periodId: string) => cyrb53(`${SALT}:${periodId}`) % 10;

// ---------- global draw feed ----------
const FEED_BASE = "https://draw.ar-lottery01.com/TrxWinGo/";
const FEED_PATH: Record<ModeKey, string> = { "1m": "TrxWinGo_1M", "3m": "TrxWinGo_3M", "5m": "TrxWinGo_5M", "10m": "TrxWinGo_10M" };
const FALLBACK_AFTER = 90_000; // use the local result only if the feed still hasn't got this period after 90s
const feedKey = (m: ModeKey) => `winzo_trx_feed_${m}`;
const feedCache: Partial<Record<ModeKey, Record<string, number>>> = {};
function loadFeed(m: ModeKey): Record<string, number> {
  if (!feedCache[m]) {
    try { feedCache[m] = typeof window === "undefined" ? {} : JSON.parse(localStorage.getItem(feedKey(m)) || "{}"); } catch { feedCache[m] = {}; }
  }
  return feedCache[m]!;
}
// TRON block behind each period (block height, hash, block time)
type BlockInfo = { b: number; h: string; t: number };
const blockKey = (m: ModeKey) => `winzo_trx_blocks_${m}`;
const blockCache: Partial<Record<ModeKey, Record<string, BlockInfo>>> = {};
function loadBlocks(m: ModeKey): Record<string, BlockInfo> {
  if (!blockCache[m]) {
    try { blockCache[m] = typeof window === "undefined" ? {} : JSON.parse(localStorage.getItem(blockKey(m)) || "{}"); } catch { blockCache[m] = {}; }
  }
  return blockCache[m]!;
}
function saveBlocks(m: ModeKey) {
  const c = loadBlocks(m);
  const out: Record<string, BlockInfo> = {};
  Object.keys(c).sort().reverse().slice(0, 600).forEach((k) => { out[k] = c[k]!; });
  blockCache[m] = out;
  try { localStorage.setItem(blockKey(m), JSON.stringify(out)); } catch {}
}
const shortHash = (h: string) => (h ? `**${h.slice(-4)}` : "-");
const clock = (ms: number) => { const d = new Date(ms); return `${pad(d.getHours(), 2)}:${pad(d.getMinutes(), 2)}:${pad(d.getSeconds(), 2)}`; };

function saveFeed(m: ModeKey) {
  const c = loadFeed(m);
  const out: Record<string, number> = {};
  Object.keys(c).sort().reverse().slice(0, 600).forEach((k) => { out[k] = c[k]!; });
  feedCache[m] = out;
  try { localStorage.setItem(feedKey(m), JSON.stringify(out)); } catch {}
}
async function fetchFeed(m: ModeKey): Promise<boolean> {
  try {
    const res = await fetch(`${FEED_BASE}${FEED_PATH[m]}/GetHistoryIssuePage.json?ts=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return false;
    const json = await res.json();
    const list = json?.data?.list;
    if (!Array.isArray(list)) return false;
    const c = loadFeed(m);
    const bc = loadBlocks(m);
    let added = false;
    let addedBlock = false;
    for (const it of list) {
      const id = String(it?.issueNumber ?? "");
      const n = Number(it?.number);
      if (/^\d{15,}$/.test(id) && Number.isInteger(n) && n >= 0 && n <= 9 && c[id] !== n) { c[id] = n; added = true; }
      const h = String(it?.blockId ?? "");
      const b = Number(it?.blockNumber);
      const t = Number(it?.blockTimestamp);
      if (/^\d{15,}$/.test(id) && /^[0-9a-f]{20,}$/i.test(h) && !bc[id]) { bc[id] = { b: Number.isFinite(b) ? b : 0, h, t: Number.isFinite(t) ? t : 0 }; addedBlock = true; }
    }
    if (added) saveFeed(m);
    if (addedBlock) saveBlocks(m);
    return true;
  } catch { return false; }
}
function resultFor(m: ModeKey, periodId: string, endAt: number, now: number): number | undefined {
  const c = loadFeed(m);
  if (periodId in c) return c[periodId];
  if (now - endAt > FALLBACK_AFTER) return trxResult(periodId);
  return undefined;
}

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
const betsKey = (phone: string) => `winzo_trx_bets_${phone}`;
const readBets = (phone: string): MyBet[] => { if (typeof window === "undefined") return []; try { return JSON.parse(localStorage.getItem(betsKey(phone)) || "[]"); } catch { return []; } };
const writeBets = (phone: string, list: MyBet[]) => { try { localStorage.setItem(betsKey(phone), JSON.stringify(list.slice(0, 500))); } catch {} };
const stamp = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)} ${pad(d.getHours(), 2)}:${pad(d.getMinutes(), 2)}:${pad(d.getSeconds(), 2)}`; };
const money = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ============================================================== //
export type TrxWinGoProps = {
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
  const a = BALL_HEX[cols[0]!]![1];
  const b = BALL_HEX[(cols[1] || cols[0])!]![1];
  const uid = `b${n}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="shrink-0">
      <defs>
        <linearGradient id={`${uid}h`} x1="0" y1="0" x2="1" y2="1">
          <stop offset=".5" stopColor={a} /><stop offset=".5" stopColor={b} />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill={`url(#${uid}h)`} />
      {plain ? (
        <text x="50" y="52" textAnchor="middle" dominantBaseline="central" fontSize="54" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">{n}</text>
      ) : (
        <>
          <circle cx="50" cy="50" r="35" fill="#fff" />
          <text x="50" y="53" textAnchor="middle" dominantBaseline="central" fontSize="44" fontWeight="800" fill={`url(#${uid}h)`} fontFamily="Arial, sans-serif">{n}</text>
        </>
      )}
    </svg>
  );
}

function HistNum({ n }: { n: number }) {
  const cols = colorsOf(n);
  const a = BALL_HEX[cols[0]!]![1];
  const b = BALL_HEX[(cols[1] || cols[0])!]![1];
  return (
    <svg width="26" height="30" viewBox="0 0 26 30">
      <defs><linearGradient id={`hn${n}`} x1="0" y1="0" x2="1" y2="1"><stop offset=".5" stopColor={a} /><stop offset=".5" stopColor={b} /></linearGradient></defs>
      <text x="13" y="16" textAnchor="middle" dominantBaseline="central" fontSize="26" fontWeight="900" fill={`url(#hn${n})`} fontFamily="Arial, sans-serif">{n}</text>
    </svg>
  );
}

export default function TrxWinGoGame({ phone, balance, onClose, onAdjustBalance, onRecordBet, onSettleBet, onDeposit, onWithdraw, onToast }: TrxWinGoProps) {
  const [modeKey, setModeKey] = useState<ModeKey>("1m");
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
  const [blockView, setBlockView] = useState<{ id: string; n: number } | null>(null);
  const [feedVer, setFeedVer] = useState(0);
  const lastFetch = useRef(0);
  const fetching = useRef(false);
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
      const r = resultFor(b.mode, b.period, b.endAt, t);
      if (r === undefined) continue; // waiting for the global result
      const mult = payoutMultiple(b.select, r);
      const win = Math.round(b.contract * mult * 100) / 100;
      b.result = r;
      b.status = mult > 0 ? "won" : "lost";
      b.win = mult > 0 ? win : 0;
      changed = true;
      if (b.win > 0) cb.current.onAdjustBalance(b.win);
      if (b.hostId) cb.current.onSettleBet?.(b.hostId, b.win > 0, b.win);
      if (live && t - b.endAt < 60000) {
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

  // ---- poll the global draw feed (faster right after a draw) ----
  const pullFeed = useCallback(async (modes: ModeKey[]) => {
    if (fetching.current) return;
    fetching.current = true;
    lastFetch.current = Date.now();
    await Promise.all(modes.map((m) => fetchFeed(m)));
    fetching.current = false;
    setFeedVer((v) => v + 1);
    settle(true);
  }, [settle]);
  useEffect(() => {
    const pendingModes = Array.from(new Set(readBets(phone).filter((b) => b.status === "pending").map((b) => b.mode)));
    pullFeed(Array.from(new Set<ModeKey>([mode.key, ...pendingModes])));
  }, [mode.key, phone, pullFeed]);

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
      const sinceDraw = mode.sec - p.remaining;
      const gap = sinceDraw <= 6 ? 1000 : 4000;
      if (Date.now() - lastFetch.current >= gap) {
        const pendingModes = readBets(phone).filter((b) => b.status === "pending" && b.endAt <= t).map((b) => b.mode);
        pullFeed(Array.from(new Set<ModeKey>([mode.key, ...pendingModes])));
      }
      settle(true);
    }, 250);
    return () => clearInterval(iv);
  }, [mode, settle, pullFeed, phone]);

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
    const c = loadFeed(mode.key);
    const fromFeed = Object.keys(c).filter((id) => id < cur.id).sort().reverse().slice(0, 500).map((id) => ({ id, n: c[id]! }));
    if (fromFeed.length) return fromFeed;
    // feed not reachable yet: show locally computed results
    const out: { id: string; n: number }[] = [];
    for (let i = 1; i <= 100; i++) {
      const { id } = periodAt(mode, cur.dayStart, cur.idx - i);
      out.push({ id, n: trxResult(id) });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode.key, cur.id, feedVer]);

  const stats = useMemo(() => {
    const last100 = history.slice(0, 100).map((h) => h.n);
    const total = last100.length;
    return Array.from({ length: 10 }, (_, d) => {
      const freq = last100.filter((x) => x === d).length;
      const missing = last100.indexOf(d) === -1 ? total : last100.indexOf(d);
      let maxC = 0, c = 0;
      for (const x of last100) { if (x === d) { c++; maxC = Math.max(maxC, c); } else c = 0; }
      const avg = Math.floor((total - freq) / (freq + 1));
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
      id: `TRX${Date.now()}${Math.floor(Math.random() * 1000)}`, hostId: hostId || undefined, mode: mode.key, period: p.id, endAt: p.endAt,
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
  const totalPages = tab === "mine" ? Math.max(1, Math.ceil(modeBets.length / pageSize)) : Math.max(1, Math.ceil(history.length / pageSize));
  const rows = history.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto" style={{ backgroundColor: C.bg }}>
      <div className="max-w-md mx-auto min-h-full pb-10" style={{ color: C.text }}>
        {/* Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between px-3 h-12" style={{ backgroundColor: C.card }}>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center"><ArrowLeft className="w-5 h-5" /></button>
          <span className="font-black tracking-wide">TRX WIN GO</span>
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
              Welcome to Trx Win Go. Every result is the last digit of a public TRON block hash, the same for every player. Betting closes in the last 5 seconds of every period. Please play responsibly.
            </div>
          </div>
          <span className="text-[10px] font-bold px-2 py-1 rounded-full shrink-0" style={{ background: `linear-gradient(90deg, ${C.cyan}, ${C.lime})`, color: "#000" }}>Detail</span>
        </div>

        {/* Mode tabs */}
        <div className="mx-3 mt-3 grid grid-cols-4 gap-1 rounded-2xl p-1" style={{ backgroundColor: C.card }}>
          {TRX_WINGO_MODES.map((m) => {
            const on = m.key === modeKey;
            return (
              <button key={m.key} onClick={() => setModeKey(m.key)} className="rounded-xl py-2.5 flex flex-col items-center gap-1"
                style={on ? { background: `linear-gradient(180deg, ${C.cyan}, ${C.lime})`, color: "#000" } : { color: C.text2 }}>
                <svg viewBox="0 0 24 24" className="w-8 h-8"><circle cx="12" cy="12" r="10" fill={on ? "#fff" : C.pill} /><path d="M12 6v6l4 2" stroke={on ? "#000" : C.text2} strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
                <span className="text-[10px] font-bold leading-tight text-center">Trx Win Go<br />{m.short.replace("Trx Win Go ", "")}</span>
              </button>
            );
          })}
        </div>

        {/* Timer card */}
        <div className="mx-3 mt-3 rounded-2xl p-3 flex justify-between relative overflow-hidden" style={{ background: `linear-gradient(135deg, ${C.cyan}, ${C.lime})`, color: "#000", }}>
          <span className="absolute left-1/2 -top-3 w-6 h-6 rounded-full -translate-x-1/2" style={{ backgroundColor: C.bg }} />
          <span className="absolute left-1/2 -bottom-3 w-6 h-6 rounded-full -translate-x-1/2" style={{ backgroundColor: C.bg }} />
          <span className="absolute left-1/2 top-4 bottom-4 border-l-2 border-dashed border-black/25" />
          <div className="flex flex-col justify-between">
            <button onClick={() => setShowRules("how")} className="flex items-center gap-1 text-[11px] font-bold border border-black/40 rounded-full px-2.5 py-1 w-fit">
              <BookOpen className="w-3.5 h-3.5" /> How to play
            </button>
            <a href="https://tronscan.org/#/blockchain/blocks" target="_blank" rel="noreferrer" className="mt-1.5 flex items-center gap-1 text-[11px] font-bold border border-black/40 rounded-full px-2.5 py-1 w-fit">
              Public chain query
            </a>
            <div className="text-xs font-bold mt-2">{mode.label}</div>
            <div className="flex gap-1 mt-1.5">{history.slice(0, 5).map((h, i) => <span key={h.id} className={i === 0 ? "animate-[wgdrop_.6s_ease-out]" : ""}><Ball n={h.n} size={28} plain /></span>)}</div>
          </div>
          <div className="flex flex-col items-end justify-between">
            <span className="text-xs font-bold">Time remaining</span>
            <div className="flex gap-1 my-1.5">
              {digits.map((d, i) => d === ":" ? (
                <span key={i} className="font-black text-xl">:</span>
              ) : (
                <span key={`${i}${d}`} className="w-6 h-8 rounded-md flex items-center justify-center font-black text-lg animate-[wgflip_.25s_ease-out]" style={{ backgroundColor: "#fff" }}>{d}</span>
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
                style={{ backgroundColor: BALL_HEX[s]![1], borderRadius: s === "green" ? "0 12px 0 12px" : s === "red" ? "12px 0 12px 0" : 12 }}>
                {selLabel(s)}
              </button>
            ))}
          </div>
          <div className="mt-3 rounded-2xl p-3 grid grid-cols-5 gap-2.5 place-items-center" style={{ backgroundColor: C.card2 }}>
            {Array.from({ length: 10 }, (_, n) => (
              <button key={n} onClick={() => openSheet(String(n) as Select)} className="active:scale-90 transition"><Ball n={n} size={54} /></button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-1.5">
            <button onClick={randomPick} className="px-3 py-1.5 rounded-lg text-xs font-bold border" style={{ borderColor: C.red, color: C.red }}>Random</button>
            {[1, 5, 10, 20, 50, 100].map((x) => (
              <button key={x} onClick={() => setPresetQty(x)} className="flex-1 py-1.5 rounded-lg text-xs font-bold"
                style={presetQty === x ? { backgroundColor: C.green, color: "#fff" } : { backgroundColor: C.pill, color: C.text2 }}>X{x}</button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 rounded-full overflow-hidden">
            <button onClick={() => openSheet("big")} className="py-3 font-black text-white text-base tracking-wide active:brightness-90 relative"
              style={{ backgroundColor: C.big }}>Big</button>
            <button onClick={() => openSheet("small")} className="py-3 font-black text-white text-base tracking-wide active:brightness-90 relative"
              style={{ backgroundColor: C.small }}>Small</button>
          </div>

          {/* Last 5 seconds lock */}
          {inLock && (
            <div className="absolute inset-0 rounded-2xl flex items-center justify-center gap-3 z-10" style={{ backgroundColor: "rgba(0,0,0,0.72)" }}>
              {pad(cur.remaining, 2).split("").map((d, i) => (
                <span key={i} className="w-24 h-32 rounded-2xl flex items-center justify-center font-black text-[90px] leading-none"
                  style={{ backgroundColor: C.card2, color: C.lime }}>{d}</span>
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
            <div className="grid grid-cols-[1.5fr_1fr_.9fr_.8fr_.9fr] text-[11px] font-bold py-2.5 px-2 text-center" style={{ backgroundColor: C.card2 }}>
              <span>Period</span><span>Block height</span><span>Block time</span><span>Hash value</span><span>Result</span>
            </div>
            {rows.map((h) => {
              const blk = loadBlocks(mode.key)[h.id];
              return (
                <button key={h.id} onClick={() => setBlockView(h)} className="w-full grid grid-cols-[1.5fr_1fr_.9fr_.8fr_.9fr] items-center text-center py-2.5 px-2 border-b" style={{ borderColor: C.border }}>
                  <span className="text-[10px] break-all" style={{ color: C.text2 }}>{h.id}</span>
                  <span className="text-[10px]" style={{ color: C.text2 }}>{blk?.b || "-"}</span>
                  <span className="text-[10px]" style={{ color: C.text2 }}>{blk?.t ? clock(blk.t) : "-"}</span>
                  <span className="text-[10px] font-semibold" style={{ color: C.text }}>{shortHash(blk?.h || "")}</span>
                  <span className="flex items-center justify-center gap-1">
                    <Ball n={h.n} size={20} plain />
                    <span className="w-5 h-5 rounded-md text-[10px] font-black flex items-center justify-center text-white" style={{ backgroundColor: isBig(h.n) ? C.big : C.small }}>{isBig(h.n) ? "B" : "S"}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {tab === "chart" && (
          <div className="mx-3 mt-3 rounded-2xl overflow-hidden" style={{ backgroundColor: C.card }}>
            <div className="grid grid-cols-[1.3fr_2.7fr] text-xs font-bold py-2.5 px-3" style={{ backgroundColor: C.card2 }}>
              <span>Period</span><span className="text-center">Number</span>
            </div>
            {page === 1 && (
              <div className="px-3 py-2.5 border-b text-[10px]" style={{ borderColor: C.border, color: C.text2 }}>
                <div className="font-bold mb-1.5" style={{ color: C.text }}>Statistic (last {Math.min(100, history.length)} Periods)</div>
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
                  {/^\d$/.test(b.select) ? <Ball n={Number(b.select)} size={44} /> : <span className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-white text-sm" style={{ background: b.select === "big" || b.select === "small" ? selColor(b.select) : BALL_HEX[b.select]![1] }}>{selLabel(b.select)}</span>}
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

      {/* Block detail (tap a game history row) */}
      {blockView && (() => {
        const blk = loadBlocks(mode.key)[blockView.id];
        return (
          <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 p-5" onClick={() => setBlockView(null)}>
            <div className="w-full max-w-sm rounded-2xl overflow-hidden" style={{ backgroundColor: C.card }} onClick={(e) => e.stopPropagation()}>
              <div className="py-3 text-center font-black" style={{ background: `linear-gradient(90deg, ${C.cyan}, ${C.lime})`, color: "#000" }}>Details</div>
              <div className="p-4 space-y-2 text-xs">
                {[
                  ["Period", blockView.id],
                  ["Block height", blk?.b ? String(blk.b) : "-"],
                  ["Block time", blk?.t ? stamp(blk.t) : "-"],
                  ["Result", `${blockView.n} ${colorsOf(blockView.n).map((c) => selLabel(c)).join(" ")} ${isBig(blockView.n) ? "Big" : "Small"}`],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between rounded-lg px-2.5 py-1.5" style={{ backgroundColor: C.card2 }}>
                    <span style={{ color: C.text2 }}>{k}</span><span className="font-semibold">{v}</span>
                  </div>
                ))}
                <div className="rounded-lg px-2.5 py-1.5" style={{ backgroundColor: C.card2 }}>
                  <div style={{ color: C.text2 }}>Hash value</div>
                  <div className="font-mono text-[10px] break-all mt-1">
                    {blk?.h ? <>{blk.h.slice(0, -1)}<b style={{ color: C.red }}>{blk.h.slice(-1)}</b></> : "-"}
                  </div>
                </div>
                <p className="text-[10px] leading-relaxed" style={{ color: C.text2 }}>The result is the last number (0-9) in the block hash. You can check this block yourself on the public TRON blockchain.</p>
              </div>
              <div className="grid grid-cols-2 border-t" style={{ borderColor: C.border }}>
                <button onClick={() => setBlockView(null)} className="py-3 font-bold" style={{ color: C.text2 }}>Close</button>
                {blk?.b ? (
                  <a href={`https://tronscan.org/#/block/${blk.b}`} target="_blank" rel="noreferrer" className="py-3 font-bold text-center" style={{ color: C.cyan }}>Check on Tronscan</a>
                ) : <span />}
              </div>
            </div>
          </div>
        );
      })()}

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
                  <p>{mode.label}: one period every {mode.sec >= 60 ? `${mode.sec / 60} minute${mode.sec > 60 ? "s" : ""}` : `${mode.sec} seconds`}. The last 5 seconds of each period are closed for betting. Periods restart every day at 00:00 UTC (05:00 Pakistan time).</p>
                  <p>Every result is the last number (0-9) in the hash of a public TRON (TRX) block. Anyone can check it on Tronscan, so nobody can change the result.</p>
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
                  <p>3. Results come from public TRON block hashes and are the same for every player.</p>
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
