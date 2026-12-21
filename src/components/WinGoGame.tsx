import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { X, Check, ChevronDown, ScrollText } from "lucide-react";
import { LotteryFrame, LotteryHeader, LotteryTop, ModeTabs, RecordTabs, Pager } from "./lottery/LotteryKit";

// ============================================================== //
// WIN GO (30s / 1Min / 3Min / 5Min)                               //
// Results are GLOBAL: periods and results come from the public     //
// WinGo draw feed (same feed other WinGo sites use). Periods reset  //
// at 00:00 UTC (05:00 Pakistan). If the feed can't be reached, a    //
// period falls back to a locally computed result after 90 seconds.  //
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

const PK_OFFSET = 0; // global WinGo periods count from 00:00 UTC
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

// ---------- global draw feed ----------
const FEED_BASE = "https://draw.ar-lottery01.com/WinGo/";
const FEED_PATH: Record<ModeKey, string> = { "30s": "WinGo_30S", "1m": "WinGo_1M", "3m": "WinGo_3M", "5m": "WinGo_5M" };
const FALLBACK_AFTER = 90_000; // use the local result only if the feed still hasn't got this period after 90s
const feedKey = (m: ModeKey) => `winzo_wingo_feed_${m}`;
const feedCache: Partial<Record<ModeKey, Record<string, number>>> = {};
function loadFeed(m: ModeKey): Record<string, number> {
  if (!feedCache[m]) {
    try { feedCache[m] = typeof window === "undefined" ? {} : JSON.parse(localStorage.getItem(feedKey(m)) || "{}"); } catch { feedCache[m] = {}; }
  }
  return feedCache[m]!;
}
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
    let added = false;
    for (const it of list) {
      const id = String(it?.issueNumber ?? "");
      const n = Number(it?.number);
      if (/^\d{15,}$/.test(id) && Number.isInteger(n) && n >= 0 && n <= 9 && c[id] !== n) { c[id] = n; added = true; }
    }
    if (added) saveFeed(m);
    return true;
  } catch { return false; }
}
function resultFor(m: ModeKey, periodId: string, endAt: number, now: number): number | undefined {
  const c = loadFeed(m);
  if (periodId in c) return c[periodId];
  if (now - endAt > FALLBACK_AFTER) return wingoResult(periodId);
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

// ---------- colors (92coco light gold look) ----------
const C = {
  bg: "#F7F8FF", card: "#FFFFFF", card2: "#F7F8FF", pill: "#F6F6F6", border: "#EFEFF3",
  text: "#1E2637", text2: "#8C8C9A", gold1: "#D9AD82", gold2: "#B1835A",
  green: "#18B660", red: "#FB5B5B", violet: "#C86EFF", big: "#FEAA57", small: "#6EA8F4",
};
const GOLD = `linear-gradient(180deg, ${C.gold1}, ${C.gold2})`;
const GOLD_H = `linear-gradient(90deg, ${C.gold1}, ${C.gold2})`;
const GOLD_D = `linear-gradient(135deg, ${C.gold1}, ${C.gold2})`;
const selColor = (s: Select) =>
  s === "green" ? C.green : s === "red" ? C.red : s === "violet" ? C.violet : s === "big" ? C.big : s === "small" ? C.small : ballBg(Number(s));
function ballBg(n: number) {
  if (n === 0) return `linear-gradient(135deg, ${C.red} 50%, ${C.violet} 50%)`;
  if (n === 5) return `linear-gradient(135deg, ${C.green} 50%, ${C.violet} 50%)`;
  return n % 2 === 1 ? C.green : C.red;
}
const selLabel = (s: Select) => (/^\d$/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1));
const MODE_TAG: Record<ModeKey, string> = { "30s": "30sec", "1m": "1Min", "3m": "3Min", "5m": "5Min" };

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
const writeBets = (phone: string, list: MyBet[]) => { try { localStorage.setItem(betsKey(phone), JSON.stringify(list.slice(0, 5000))); } catch {} };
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
  green: ["#5FE09A", C.green, "#0E8A45"],
  red: ["#FF9A9A", C.red, "#C3262B"],
  violet: ["#E3B4FF", C.violet, "#8A2FD0"],
};
const BALL_TONE: Record<string, { r1: string; r2: string; r3: string; tint: string; num: string }> = {
  green: { r1: "#7BE8AE", r2: "#22BE69", r3: "#0C8A44", tint: "#C4F1D7", num: "#1AA85A" },
  red: { r1: "#FFA5A5", r2: "#F44E52", r3: "#C9262C", tint: "#FBD3D4", num: "#EC3F46" },
  violet: { r1: "#E6BBFF", r2: "#B861F7", r3: "#8B2FD3", tint: "#EEDAFF", num: "#A646F2" },
};
// 3D lottery ball: coloured rim with light notches, white centre, coloured number (0 and 5 split with violet)
function Ball({ n, size = 28 }: { n: number; size?: number }) {
  const id = "wb" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const cols = colorsOf(n);
  const A = BALL_TONE[cols[0]!]!;
  const B = BALL_TONE[(cols[1] || cols[0])!]!;
  const half = `url(#${id}c)`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="shrink-0" style={{ filter: "drop-shadow(0 2px 2px rgba(0,0,0,.14))" }}>
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={A.r1} /><stop offset=".5" stopColor={A.r2} /><stop offset="1" stopColor={A.r3} /></linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={B.r1} /><stop offset=".5" stopColor={B.r2} /><stop offset="1" stopColor={B.r3} /></linearGradient>
        <linearGradient id={`${id}x`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".45" stopColor="#fff" /><stop offset="1" stopColor={A.tint} /></linearGradient>
        <linearGradient id={`${id}y`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".45" stopColor="#fff" /><stop offset="1" stopColor={B.tint} /></linearGradient>
        <linearGradient id={`${id}n`} x1="0" y1="0" x2="1" y2="1"><stop offset=".5" stopColor={A.num} /><stop offset=".5" stopColor={B.num} /></linearGradient>
        <clipPath id={`${id}c`}><polygon points="0,0 100,0 0,100" /></clipPath>
      </defs>
      <circle cx="50" cy="50" r="48" fill={`url(#${id}b)`} />
      <circle cx="50" cy="50" r="48" fill={`url(#${id}a)`} clipPath={half} />
      {[[50, 5, 12, 5], [50, 95, 12, 5], [5, 50, 5, 12], [95, 50, 5, 12]].map(([x, y, rx, ry], i) => (
        <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill="#fff" opacity=".6" />
      ))}
      <circle cx="50" cy="50" r="37" fill={`url(#${id}y)`} />
      <circle cx="50" cy="50" r="37" fill={`url(#${id}x)`} clipPath={half} />
      <circle cx="50" cy="50" r="37" fill="none" stroke="rgba(0,0,0,.10)" strokeWidth="2" />
      <ellipse cx="34" cy="20" rx="14" ry="5" fill="#fff" opacity=".55" transform="rotate(-30 34 20)" />
      <text x="50" y="54" textAnchor="middle" dominantBaseline="central" fontSize="46" fontWeight="800" fill={`url(#${id}n)`} fontFamily="Arial, sans-serif">{n}</text>
    </svg>
  );
}

// big coloured digit used in the Game history table
function HistNum({ n }: { n: number }) {
  const id = "hn" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const cols = colorsOf(n);
  const a = C[cols[0]!];
  const b = C[(cols[1] || cols[0])!];
  return (
    <svg width="30" height="30" viewBox="0 0 30 30">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset=".5" stopColor={a} /><stop offset=".5" stopColor={b} /></linearGradient></defs>
      <text x="15" y="16" textAnchor="middle" dominantBaseline="central" fontSize="25" fontWeight="700" fill={`url(#${id})`} fontFamily="Arial, sans-serif">{n}</text>
    </svg>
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
      setPopup({ won: a.anyWon, total: Math.round(a.win * 100) / 100, period, result: a.result, label: modeOf(a.mode).short });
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
    // collect results of every mode, so all histories keep growing and older bets settle
    pullFeed(Array.from(new Set<ModeKey>([mode.key, ...WINGO_MODES.map((m) => m.key)])));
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

  // auto close popup after 3s (only while "3 seconds auto close" is ticked;
  // if the player unticks it, the popup stays until they tap the X)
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
      out.push({ id, n: wingoResult(id) });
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


  const mm = pad(Math.floor(cur.remaining / 60), 2);
  const ss = pad(cur.remaining % 60, 2);
  const digits = [mm[0], mm[1], ":", ss[0], ss[1]];
  const pageSize = 10;
  const modeBets = myBets; // every bet in every mode, newest first
  const totalPages = tab === "mine" ? Math.max(1, Math.ceil(modeBets.length / pageSize)) : Math.min(50, Math.max(1, Math.ceil(history.length / pageSize)));
  const rows = history.slice((page - 1) * pageSize, page * pageSize);

  const modeTabs = WINGO_MODES.map((m) => ({ key: m.key, top: "WinGo", bottom: MODE_TAG[m.key] }));
  const BS_W = 120; // period column in the chart
  return (
    <LotteryFrame>
      <LotteryHeader onBack={onClose} soundOn={soundOn} onSound={() => setSoundOn((s) => !s)} onSupport={() => toast("Customer service: open Account > Customer Service")} />
      <LotteryTop balance={balance} onDeposit={onDeposit} onWithdraw={onWithdraw} onDetail={() => setShowRules("how")}
        notices={["All players registered on this platform must bind their bank details before withdrawing.", "Results are the same for every player. Betting closes in the last 5 seconds of every period."]} />
      <ModeTabs modes={modeTabs} value={modeKey} onChange={setModeKey} />

      {/* Timer ticket (100px) */}
      <div className="relative mx-[13px] mt-[18px] h-[100px] rounded-[10px] text-white" style={{ background: GOLD_D }}>
        <span className="absolute w-[16px] h-[16px] rounded-full -translate-x-1/2" style={{ left: "50%", top: -8, backgroundColor: C.bg }} />
        <span className="absolute w-[16px] h-[16px] rounded-full -translate-x-1/2" style={{ left: "50%", bottom: -8, backgroundColor: C.bg }} />
        <span className="absolute border-l border-dashed border-white/80" style={{ left: "50%", top: 14, bottom: 14 }} />
        <button onClick={() => setShowRules("how")} className="absolute flex items-center justify-center gap-[2.5px] rounded-[30px]"
          style={{ top: 11, left: 11, height: 23, width: 150, fontSize: 11, border: "0.5px solid #fff" }}>
          <ScrollText style={{ width: 16, height: 16 }} /> How to play
        </button>
        <div className="absolute" style={{ top: 36, left: 11, height: 25, lineHeight: "25px", fontSize: 11, padding: "0 6px" }}>WinGo {MODE_TAG[mode.key]}</div>
        <div className="absolute flex gap-[6px]" style={{ left: 11, bottom: 11.5, height: 25 }}>
          {history.slice(0, 5).map((h, i) => <span key={h.id} className={i === 0 ? "animate-[wgdrop_.6s_ease-out]" : ""}><Ball n={h.n} size={25} /></span>)}
        </div>
        <div className="absolute font-bold" style={{ top: 13, right: 12, height: 15, lineHeight: "15px", fontSize: 12 }}>Time remaining</div>
        <div className="absolute flex gap-[4.5px]" style={{ bottom: 38, right: 13, height: 30 }}>
          {digits.map((d, i) => (
            <span key={`${i}${d}`} className={`flex items-center justify-center font-bold ${d === ":" ? "" : "animate-[wgflip_.25s_ease-out]"}`}
              style={{ width: d === ":" ? 15 : 20, height: 30, fontSize: 18, backgroundColor: "#fff", color: C.text, clipPath: i === 0 ? "polygon(0 30%,30% 0,100% 0,100% 100%,0 100%)" : i === 4 ? "polygon(0 0,100% 0,100% 70%,70% 100%,0 100%)" : undefined }}>{d}</span>
          ))}
        </div>
        <div className="absolute font-bold" style={{ bottom: 8.5, right: 11, height: 19.5, lineHeight: "19.5px", fontSize: 14 }}>{cur.id}</div>
      </div>

      {/* Betting area (285.5px) */}
      <div className="relative mx-[13px] mt-[11px] mb-[12px] rounded-[10px] bg-white" style={{ padding: "7px 10px 9.5px 7px", boxShadow: "0 2px 8px rgba(0,0,0,.04)" }}>
        <div className="flex justify-between h-[35px]">
          {(["green", "violet", "red"] as Select[]).map((s) => (
            <button key={s} onClick={() => openSheet(s)} className="h-[35px] text-white active:scale-95 transition"
              style={{ width: "calc((100% - 30px) / 3)", fontSize: 14, fontWeight: 500, backgroundColor: C[s as "green"], borderRadius: s === "green" ? "0 10px" : s === "red" ? "10px 0" : 5 }}>
              {selLabel(s)}
            </button>
          ))}
        </div>
        <div className="my-[13px] h-[130px] rounded-[10px] flex flex-wrap justify-between" style={{ backgroundColor: C.card2, padding: "6.5px 10px" }}>
          {Array.from({ length: 10 }, (_, n) => (
            <button key={n} onClick={() => openSheet(String(n) as Select)} className="w-[55px] h-1/2 flex items-center justify-center active:scale-90 transition"><Ball n={n} size={55} /></button>
          ))}
        </div>
        <div className="mt-[11px] h-[34px] flex items-center justify-between">
          <button onClick={randomPick} className="w-[80px] h-[34px] rounded-[8px] bg-white" style={{ border: `1px solid ${C.red}`, color: C.red, fontSize: 14 }}>Random</button>
          {[1, 5, 10, 20, 50, 100].map((x) => (
            <button key={x} onClick={() => setPresetQty(x)} className="w-[37px] h-[30px] rounded-[8px]"
              style={presetQty === x ? { backgroundColor: C.green, color: "#fff", fontSize: 12 } : { backgroundColor: C.card2, color: C.text2, fontSize: 12 }}>X{x}</button>
          ))}
        </div>
        <div className="mt-[10px] h-[36px] flex justify-center">
          <button onClick={() => openSheet("big")} className="w-[155px] h-[36px] text-white active:brightness-95" style={{ fontSize: 16, backgroundColor: C.big, borderRadius: "20px 0 0 20px" }}>Big</button>
          <button onClick={() => openSheet("small")} className="w-[155px] h-[36px] text-white active:brightness-95" style={{ fontSize: 16, backgroundColor: C.small, borderRadius: "0 20px 20px 0" }}>Small</button>
        </div>

        {/* Last 5 seconds lock */}
        {inLock && (
          <div className="absolute inset-0 rounded-[10px] flex items-center justify-center gap-[39px] z-10" style={{ backgroundColor: "rgba(0,0,0,0.6)" }}>
            {pad(cur.remaining, 2).split("").map((d, i) => (
              <span key={i} className="rounded-[15px] flex items-center justify-center font-bold leading-none"
                style={{ padding: "0 15px", height: 170, fontSize: 140, backgroundColor: "#F6F6F6", color: C.gold2 }}>{d}</span>
            ))}
          </div>
        )}
      </div>

      {/* Records tabs */}
      <RecordTabs tabs={[["history", "Game history"], ["chart", "Chart"], ["mine", "My history"]] as const} value={tab} onChange={setTab} />

      <div className="mx-[13px] mt-[15px] mb-[30px]">
        {tab === "history" && (
          <div className="rounded-[5px_5px_10px_10px] overflow-hidden bg-white text-center" style={{ fontSize: 12 }}>
            <div className="grid grid-cols-[10fr_5fr_5fr_4fr] items-center h-[40px] text-white" style={{ background: GOLD_H, fontWeight: 500 }}>
              <span>Period</span><span>Number</span><span>Big Small</span><span>Color</span>
            </div>
            {rows.map((h) => (
              <div key={h.id} className="grid grid-cols-[10fr_5fr_5fr_4fr] items-center h-[40px]" style={{ borderBottom: `0.5px solid ${C.border}`, color: C.text }}>
                <span>{h.id}</span>
                <span className="flex justify-center"><HistNum n={h.n} /></span>
                <span>{isBig(h.n) ? "Big" : "Small"}</span>
                <span className="flex justify-center gap-[10px]">{colorsOf(h.n).map((c) => <span key={c} className="w-[10px] h-[10px] rounded-full" style={{ backgroundColor: C[c] }} />)}</span>
              </div>
            ))}
            <Pager page={page} total={totalPages} onPage={setPage} />
          </div>
        )}

        {tab === "chart" && (
          <div className="rounded-[5px_5px_10px_10px] overflow-hidden bg-white" style={{ fontSize: 12 }}>
            <div className="flex h-[40px] items-center text-white font-bold" style={{ background: GOLD_H, fontSize: 13 }}>
              <span className="text-center" style={{ width: "30%" }}>Period</span><span className="text-center" style={{ width: "70%" }}>Number</span>
            </div>
            {page === 1 && (
              <div className="pb-[14px]" style={{ borderBottom: `0.5px solid ${C.border}` }}>
                {([["Statistic (last 100 Periods)", null], ["Winning number", (s: any) => s.d], ["Missing", (s: any) => s.missing], ["Avg missing", (s: any) => s.avg], ["Frequency", (s: any) => s.freq], ["Max consecutive", (s: any) => s.maxC]] as const).map(([label, f], li) => (
                  <div key={label} className="flex items-center" style={{ fontSize: 13, color: C.text, height: li === 0 ? 28.5 : 18, paddingTop: li === 0 ? 13 : 0, marginTop: li > 0 ? 10 : 0 }}>
                    <div className={li === 0 ? "font-medium" : ""} style={{ width: li === 0 ? "100%" : 139, paddingLeft: 10, fontSize: li === 0 ? 14 : 13 }}>{label}</div>
                    {f && (
                      <div className="flex-1 flex justify-between pr-[7.5px]">
                        {stats.map((s) => (
                          <span key={s.d} className="w-[18px] h-[18px] flex items-center justify-center" style={li === 1 ? { borderRadius: "50%", border: `0.5px solid #FD565C`, color: "#FD565C", fontSize: 13 } : { color: "#9DA7B3", fontSize: 13 }}>{f(s)}</span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="relative">
              <svg className="absolute inset-0 pointer-events-none" width="100%" height={rows.length * 50} style={{ zIndex: 1 }}>
                <polyline fill="none" stroke="#FD565C" strokeWidth="1"
                  points={rows.map((h, i) => `${10 + BS_W + h.n * 19 + 7.5},${i * 50 + 25}`).join(" ")} />
              </svg>
              {rows.map((h) => (
                <div key={h.id} className="flex items-center h-[50px] px-[10px]" style={{ borderBottom: `0.5px solid #E1E3F2` }}>
                  <span style={{ width: BS_W, color: C.text }}>{h.id}</span>
                  <div className="flex items-center">
                    {Array.from({ length: 10 }, (_, d) => (
                      <span key={d} className="relative w-[15px] h-[15px] rounded-full flex items-center justify-center mr-[4px]"
                        style={d === h.n ? { background: ballBg(d), color: "#fff", zIndex: 2, fontSize: 12 } : { border: "0.5px solid #E1E3F2", color: "#BBB", backgroundColor: "#fff", fontSize: 12 }}>{d}</span>
                    ))}
                    <span className="ml-[3px] w-[15px] h-[15px] rounded-full flex items-center justify-center text-white" style={{ fontSize: 11, backgroundColor: isBig(h.n) ? "#F3BD14" : "#609DEC" }}>{isBig(h.n) ? "B" : "S"}</span>
                  </div>
                </div>
              ))}
            </div>
            <Pager page={page} total={totalPages} onPage={setPage} />
          </div>
        )}

        {tab === "mine" && (
          <div>
            <div className="space-y-[8px]">
              {modeBets.length === 0 && <div className="rounded-[10px] py-[40px] text-center bg-white" style={{ fontSize: 13, color: C.text2 }}>No data</div>}
              {modeBets.slice((page - 1) * pageSize, page * pageSize).map((b) => (
                <div key={b.id} className="rounded-[10px] bg-white p-[10px]">
                  <button className="w-full flex items-center gap-[10px]" onClick={() => setExpanded(expanded === b.id ? null : b.id)}>
                    {/^\d$/.test(b.select) ? <Ball n={Number(b.select)} size={40} /> : <span className="w-[40px] h-[40px] rounded-[8px] flex items-center justify-center text-white" style={{ fontSize: 12, fontWeight: 500, background: selColor(b.select) }}>{selLabel(b.select)}</span>}
                    <div className="flex-1 text-left min-w-0">
                      <div className="font-medium truncate" style={{ fontSize: 13, color: C.text }}>{b.period}</div>
                      <div style={{ fontSize: 11, color: C.text2 }}>{b.time} · {modeOf(b.mode).short}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="inline-block rounded-[4px] px-[6px]" style={{ fontSize: 11, lineHeight: "18px", ...(b.status === "won" ? { border: `0.5px solid ${C.green}`, color: C.green } : b.status === "lost" ? { border: `0.5px solid ${C.red}`, color: C.red } : { border: `0.5px solid ${C.text2}`, color: C.text2 }) }}>
                        {b.status === "won" ? "Succeed" : b.status === "lost" ? "Failed" : "Pending"}
                      </div>
                      <div className="mt-[2px]" style={{ fontSize: 12, color: b.status === "won" ? C.green : b.status === "lost" ? C.red : C.text2 }}>
                        {b.status === "won" ? `+Rs${money(b.win)}` : b.status === "lost" ? `-Rs${money(b.amount)}` : `Rs${money(b.amount)}`}
                      </div>
                    </div>
                    <ChevronDown className={`transition ${expanded === b.id ? "rotate-180" : ""}`} style={{ width: 14, height: 14, color: C.text2 }} />
                  </button>
                  {expanded === b.id && (
                    <div className="mt-[10px] pt-[10px] space-y-[5px]" style={{ borderTop: `0.5px solid ${C.border}`, fontSize: 12 }}>
                      {[
                        ["Order number", b.id], ["Period", b.period], ["Purchase amount", `Rs${money(b.amount)}`], ["Quantity", String(b.qty)],
                        ["Amount after tax", `Rs${money(b.contract)}`], ["Tax", `Rs${money(b.fee)}`],
                        ["Result", b.result === undefined ? "-" : `${b.result} ${colorsOf(b.result).map(selLabel as any).join(" ")} ${isBig(b.result) ? "Big" : "Small"}`],
                        ["Select", selLabel(b.select)], ["Status", b.status === "won" ? "Succeed" : b.status === "lost" ? "Failed" : "Pending"],
                        ["Win/lose", b.status === "won" ? `+Rs${money(b.win)}` : b.status === "lost" ? `-Rs${money(b.amount)}` : "-"], ["Order time", b.time],
                      ].map(([k, v]) => (
                        <div key={k} className="flex justify-between rounded-[5px] px-[8px] h-[28px] items-center" style={{ backgroundColor: C.card2 }}>
                          <span style={{ color: C.text2 }}>{k}</span><span style={{ color: C.text }}>{v}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-[8px] rounded-[10px] overflow-hidden"><Pager page={page} total={totalPages} onPage={setPage} /></div>
          </div>
        )}
      </div>

      {/* Bet sheet */}
      {sheet && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60" onClick={() => setSheet(null)}>
          <div className="w-full rounded-t-[16px] overflow-hidden bg-white" style={{ color: C.text }} onClick={(e) => e.stopPropagation()}>
            <div className="relative h-[95px] pt-[15px] text-center text-white" style={{ background: selColor(sheet) }}>
              <div className="font-bold h-[22px]" style={{ fontSize: 18 }}>{mode.label}</div>
              <div className="mx-auto mt-[8px] w-[280px] h-[25px] rounded-[5px] bg-white flex items-center justify-center font-medium" style={{ fontSize: 13, color: C.text }}>Select&nbsp;&nbsp;{selLabel(sheet)}</div>
              <div className="absolute inset-x-0 bottom-0 h-[30px] bg-white" style={{ clipPath: "polygon(0 100%,0 40%,50% 100%,100% 40%,100% 100%)" }} />
            </div>
            <div style={{ padding: "18px 13px 20px", fontSize: 16 }} className="space-y-[15px]">
              <div className="flex items-center justify-between h-[28px]">
                <span>Balance</span>
                <div className="flex gap-[6px]">
                  {[1, 10, 100, 1000].map((v) => (
                    <button key={v} onClick={() => setBase(v)} className="px-[8px] h-[28px] min-w-[36px]"
                      style={base === v ? { background: selColor(sheet), color: "#fff" } : { backgroundColor: C.pill, color: C.text2 }}>{v}</button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between h-[28px]">
                <span>Quantity</span>
                <div className="flex items-center gap-[6px]">
                  <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="w-[28px] h-[28px] text-white leading-none" style={{ fontSize: 22, background: selColor(sheet) }}>-</button>
                  <input value={qty} inputMode="numeric" onChange={(e) => setQty(Math.max(1, Math.min(10000, Number(e.target.value.replace(/\D/g, "")) || 1)))}
                    className="w-[79px] h-[28px] text-center outline-none" style={{ fontSize: 14, border: `0.5px solid ${C.border}`, backgroundColor: C.card2, color: C.text }} />
                  <button onClick={() => setQty((q) => Math.min(10000, q + 1))} className="w-[28px] h-[28px] text-white leading-none" style={{ fontSize: 22, background: selColor(sheet) }}>+</button>
                </div>
              </div>
              <div className="flex justify-end gap-[6px] h-[28px]">
                {[1, 5, 10, 20, 50, 100].map((x) => (
                  <button key={x} onClick={() => setQty(x)} className="px-[8px] h-[28px]" style={{ fontSize: 14, ...(qty === x ? { background: selColor(sheet), color: "#fff" } : { backgroundColor: C.pill, color: C.text2 }) }}>X{x}</button>
                ))}
              </div>
              <button onClick={() => setAgree((a) => !a)} className="flex items-center gap-[8px]" style={{ fontSize: 14 }}>
                <span className="w-[20px] h-[20px] rounded-full flex items-center justify-center" style={{ backgroundColor: agree ? C.green : C.pill, border: agree ? "none" : `0.5px solid ${C.border}` }}>{agree && <Check className="text-white" style={{ width: 13, height: 13 }} />}</span>
                I agree <span style={{ color: C.red, fontSize: 12 }} onClick={(e) => { e.stopPropagation(); setShowRules("presale"); }}>《Pre-sale rules》</span>
              </button>
            </div>
            <div className="flex h-[50px]" style={{ fontSize: 14 }}>
              <button onClick={() => setSheet(null)} className="flex-1" style={{ backgroundColor: C.pill, color: C.text2 }}>Cancel</button>
              <button onClick={confirmBet} className="flex-[2] text-white" style={{ background: selColor(sheet) }}>Total amount Rs{money(total)}</button>
            </div>
          </div>
        </div>
      )}

      {/* Win / loss popup */}
      {popup && (() => {
        const w = popup.won;
        const t = w
          ? {
              card: "linear-gradient(180deg,#FF9A5A 0%,#FF6A3D 45%,#EE3B2B 100%)", rim: "#FFC08A", slot: "linear-gradient(180deg,#9E2416,#D2452D)", title: "#FFFFFF", sub: "#FFF4EC",
              m1: "#FFE27A", m2: "#FFB12E", m3: "#E57A10", in1: "#FFC94D", in2: "#F08C1A",
              wg1: "#FFFFFF", wg2: "#F6C7A6", wg3: "#E89A6E", r1: "#FFB774", r2: "#F28A3E", r3: "#C9581F", ticketTxt: "#EE3B2B",
            }
          : {
              card: "linear-gradient(180deg,#E9F0FB 0%,#C3D3EC 50%,#9CB2D6 100%)", rim: "#FFFFFF", slot: "linear-gradient(180deg,#5D7299,#8A9FC4)", title: "#61759E", sub: "#5E6F93",
              m1: "#F2F6FD", m2: "#B9C9E4", m3: "#7C91B8", in1: "#C9D7EE", in2: "#8DA2C7",
              wg1: "#FFFFFF", wg2: "#D3DEF0", wg3: "#9FB2D3", r1: "#DCE6F6", r2: "#A9BCDD", r3: "#7487AE", ticketTxt: "#8590A6",
            };
        const g = w ? "wgW" : "wgL";
        const wing = (
          <>
            <path d="M120 58 C96 18 66 8 44 22 C60 26 70 34 74 44 C56 40 42 48 38 60 C58 56 70 60 78 70 C62 70 52 80 52 92 C72 82 92 86 108 98 Z" fill={`url(#${g}wg)`} stroke={t.wg3} strokeWidth="1.2" />
            <path d="M118 62 C100 40 84 34 70 38 C84 44 92 52 96 62 C84 62 76 68 74 76 C88 74 100 78 108 88 Z" fill={t.wg1} opacity=".75" />
          </>
        );
        return (
          <div className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-black/65 px-5">
            <div className="relative flex flex-col w-[290px] animate-[wgpop_.35s_ease-out]" onClick={(e) => e.stopPropagation()}>
              {/* medal + wings + ribbon */}
              <svg viewBox="0 0 300 150" className="relative block w-[118%] -mx-[9%] max-w-none pointer-events-none z-10" style={{ filter: "drop-shadow(0 6px 8px rgba(0,0,0,.25))" }}>
                <defs>
                  <linearGradient id={`${g}wg`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t.wg1} /><stop offset=".6" stopColor={t.wg2} /><stop offset="1" stopColor={t.wg3} /></linearGradient>
                  <linearGradient id={`${g}rb`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t.r1} /><stop offset="1" stopColor={t.r2} /></linearGradient>
                  <linearGradient id={`${g}rt`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t.r2} /><stop offset="1" stopColor={t.r3} /></linearGradient>
                  <radialGradient id={`${g}m`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor={t.m1} /><stop offset=".55" stopColor={t.m2} /><stop offset="1" stopColor={t.m3} /></radialGradient>
                  <linearGradient id={`${g}mr`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t.m3} /><stop offset="1" stopColor={t.m1} /></linearGradient>
                  <radialGradient id={`${g}in`} cx=".5" cy=".35" r=".7"><stop offset="0" stopColor={t.in1} /><stop offset="1" stopColor={t.in2} /></radialGradient>
                  <linearGradient id={`${g}gl`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".7" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
                </defs>
                {/* wings */}
                {wing}
                <g transform="translate(300 0) scale(-1 1)">{wing}</g>
                {/* ribbon tails */}
                <path d="M6 110 C34 92 66 98 98 106 L98 138 C68 130 40 126 18 142 C26 128 18 118 6 110 Z" fill={`url(#${g}rt)`} />
                <path d="M294 110 C266 92 234 98 202 106 L202 138 C232 130 260 126 282 142 C274 128 282 118 294 110 Z" fill={`url(#${g}rt)`} />
                {/* ribbon front */}
                <path d="M34 100 C88 80 118 110 150 110 C182 110 212 80 266 100 L268 124 C214 104 184 134 150 134 C116 134 86 104 32 124 Z" fill={`url(#${g}rb)`} />
                <path d="M34 100 C88 80 118 110 150 110 C182 110 212 80 266 100 L266 104 C212 86 182 115 150 115 C118 115 88 86 34 104 Z" fill="#fff" opacity=".35" />
                {/* medal */}
                <circle cx="150" cy="70" r="55" fill={`url(#${g}mr)`} />
                <circle cx="150" cy="70" r="50" fill={`url(#${g}m)`} />
                <circle cx="150" cy="70" r="39" fill={t.m3} opacity=".55" />
                <circle cx="150" cy="71" r="37" fill={`url(#${g}in)`} />
                <circle cx="150" cy="70" r="37" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.5" />
                {/* rocket */}
                <g filter="drop-shadow(0 2px 2px rgba(0,0,0,.2))">
                  <path d="M150 38 C164 50 168 66 165 84 L135 84 C132 66 136 50 150 38 Z" fill="#fff" />
                  <path d="M135 74 L124 90 L137 87 Z M165 74 L176 90 L163 87 Z" fill="#fff" />
                  <path d="M142 88 L158 88 L150 102 Z" fill="#fff" opacity=".9" />
                  <circle cx="150" cy="62" r="8" fill={t.in2} />
                  <path d="M151.5 56 L145.5 63.5 L150 63.5 L148 69 L155 61 L150.5 61 Z" fill="#fff" />
                </g>
                {/* gloss */}
                <ellipse cx="140" cy="38" rx="30" ry="12" fill={`url(#${g}gl)`} />
              </svg>

              {/* card */}
              <div className="relative rounded-[26px] pb-5 px-5 text-center flex flex-col gap-3.5 overflow-hidden"
                style={{ marginTop: "-26%", paddingTop: "22%", background: t.card, border: `3px solid ${t.rim}`, boxShadow: `0 20px 40px rgba(0,0,0,.45), inset 0 2px 0 rgba(255,255,255,.6), inset 0 -10px 30px rgba(0,0,0,${w ? ".15" : ".08"})` }}>
                {/* soft shine */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3" style={{ background: "radial-gradient(ellipse at 50% 0%,rgba(255,255,255,.45),transparent 70%)" }} />
                <div className="relative text-[26px] font-black tracking-tight" style={{ color: t.title, textShadow: w ? "0 2px 0 rgba(160,40,10,.45), 0 4px 10px rgba(0,0,0,.2)" : "0 1px 0 #fff, 0 3px 8px rgba(70,90,130,.25)" }}>{w ? "Congratulations" : "Sorry"}</div>

                <div className="relative flex items-center justify-center gap-2">
                  <span className="text-[12px] leading-tight text-left font-medium" style={{ color: t.sub }}>Lottery<br />results</span>
                  {colorsOf(popup.result).map((c) => (
                    <span key={c} className="px-3 py-1 rounded-md text-[13px] font-bold text-white shadow"
                      style={{ background: c === "green" ? "linear-gradient(180deg,#4FD486,#2AA65C)" : c === "red" ? "linear-gradient(180deg,#FF6A5E,#DE3226)" : "linear-gradient(180deg,#B07CFF,#7C3AED)" }}>{selLabel(c)}</span>
                  ))}
                  <span className="w-7 h-7 rounded-full flex items-center justify-center text-[13px] font-bold text-white shadow ring-2 ring-white/60" style={{ background: ballBg(popup.result) }}>{popup.result}</span>
                  <span className="px-3 py-1 rounded-md text-[13px] font-bold text-white shadow"
                    style={{ background: isBig(popup.result) ? "linear-gradient(180deg,#FFC04D,#E8901A)" : "linear-gradient(180deg,#4FD486,#2AA65C)" }}>{isBig(popup.result) ? "Big" : "Small"}</span>
                </div>

                {/* ticket coming out of the slot */}
                <div className="relative">
                  <div className="h-5 rounded-full" style={{ background: t.slot, boxShadow: `0 0 0 4px ${t.rim}, inset 0 4px 6px rgba(0,0,0,.45)` }} />
                  <div className="relative -mt-3.5 mx-4" style={{ filter: "drop-shadow(0 6px 6px rgba(0,0,0,.25))" }}>
                    <div className="pt-4 pb-4 px-3"
                      style={{ background: "linear-gradient(180deg,#E4E5EB 0%,#FFFFFF 22%,#FFFFFF 78%,#ECEDF2 92%,#D9DBE3 100%)", clipPath: "polygon(0 0,100% 0,100% 100%,97% 97%,50% 94%,3% 97%,0 100%)", borderRadius: "0 0 6px 6px" }}>
                      {w ? (
                        <>
                          <div className="text-[14px] font-bold leading-none" style={{ color: t.ticketTxt }}>Bonus</div>
                          <div className="text-[24px] font-black leading-tight my-0.5" style={{ color: t.ticketTxt }}>Rs{money(popup.total)}</div>
                          <div className="text-[12px] text-gray-400 leading-tight">Period: {popup.label}</div>
                          <div className="text-[12px] text-gray-400 leading-tight">{popup.period}</div>
                        </>
                      ) : (
                        <>
                          <div className="text-[26px] font-black leading-tight" style={{ color: t.ticketTxt }}>Lose</div>
                          <div className="text-[12px] leading-tight" style={{ color: t.sub }}>Period {popup.label}</div>
                          <div className="text-[12px] leading-tight" style={{ color: t.sub }}>{popup.period}</div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <button onClick={() => setAutoClose((a) => !a)} className="relative flex items-center gap-2 text-[13px] font-medium" style={{ color: w ? "#fff" : t.sub }}>
                  <span className="w-5 h-5 rounded-full border-2 flex items-center justify-center" style={{ borderColor: w ? "#fff" : t.sub, background: autoClose ? (w ? "rgba(255,255,255,.2)" : "rgba(255,255,255,.5)") : "transparent" }}>{autoClose && <Check className="w-3.5 h-3.5" strokeWidth={3} />}</span>
                  3 seconds auto close
                </button>
              </div>
            </div>

            {/* close button under the card */}
            <button onClick={() => setPopup(null)} className="mt-5 w-10 h-10 rounded-full border-2 border-white flex items-center justify-center" aria-label="Close">
              <X className="w-5 h-5 text-white" />
            </button>
          </div>
        );
      })()}

      {/* Rules */}
      {showRules && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-5" onClick={() => setShowRules(null)}>
          <div className="w-[330px] rounded-2xl overflow-hidden" style={{ backgroundColor: C.card }} onClick={(e) => e.stopPropagation()}>
            <div className="py-3 text-center font-black" style={{ background: GOLD, color: "#fff" }}>
              {showRules === "how" ? "How to play" : "Pre-sale rules"}
            </div>
            <div className="p-4 text-xs leading-relaxed space-y-2 max-h-[420px] overflow-y-auto" style={{ color: C.text2 }}>
              {showRules === "how" ? (
                <>
                  <p>{mode.label}: one period every {mode.sec >= 60 ? `${mode.sec / 60} minute${mode.sec > 60 ? "s" : ""}` : `${mode.sec} seconds`}. The last 5 seconds of each period are closed for betting. Periods restart every day at 00:00 UTC (05:00 Pakistan time).</p>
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
                  <p>3. Results come from the global WinGo draw and are the same for every player.</p>
                  <p>4. Using bugs, multiple accounts or other unfair methods leads to account suspension and loss of winnings.</p>
                </>
              )}
            </div>
            <button onClick={() => setShowRules(null)} className="w-full py-3 font-bold border-t" style={{ borderColor: C.border, color: C.gold2 }}>Close</button>
          </div>
        </div>
      )}

      <style>{`@keyframes wgnotice { 0%, 40% { transform: translateY(0); } 50%, 90% { transform: translateY(-32px); } 100% { transform: translateY(-64px); } }
@keyframes wgflip { 0% { transform: rotateX(90deg); opacity: .3; } 100% { transform: rotateX(0); opacity: 1; } }
@keyframes wgdrop { 0% { transform: translateY(-18px) scale(.6); opacity: 0; } 60% { transform: translateY(3px) scale(1.1); opacity: 1; } 100% { transform: translateY(0) scale(1); } }
@keyframes wgpop { 0% { transform: scale(.6); opacity: 0; } 70% { transform: scale(1.05); opacity: 1; } 100% { transform: scale(1); } }`}</style>
    </LotteryFrame>
  );
}
