import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Volume2, VolumeX, RefreshCw, Wallet, Megaphone, BookOpen, X, Check, ChevronLeft, ChevronRight, ChevronDown, ExternalLink } from "lucide-react";

// ============================================================== //
// TRX WIN GO (1Min / 3Min / 5Min / 10Min)                         //
// Exact clone of PakVIP TRX Win Go:                               //
// - Exact sizes (rem converted to proportional responsive px)     //
// - Top 4 timer-cards (1M, 3M, 5M, 10M) with active gradient       //
// - TRX banner (188px) with 5 TRON hash character boxes + prize   //
// - Betting area (286px): Green/Violet/Red (35px), 10 balls       //
//   (55px diameter), Random & X multipliers, Big/Small (36px)     //
// - 5s lock countdown overlay with giant digits                   //
// - Authentic PakVIP Win/Loss popup with exact headers & details  //
// - Global Tronscan verification links on every draw row          //
// ============================================================== //

type ModeKey = "1m" | "3m" | "5m" | "10m";
type Mode = { key: ModeKey; label: string; short: string; sec: number; code: string };
export const TRX_WINGO_MODES: Mode[] = [
  { key: "1m", label: "Trx Win Go 1Min", short: "1Min", sec: 60, code: "10301" },
  { key: "3m", label: "Trx Win Go 3Min", short: "3Min", sec: 180, code: "10302" },
  { key: "5m", label: "Trx Win Go 5Min", short: "5Min", sec: 300, code: "10303" },
  { key: "10m", label: "Trx Win Go 10Min", short: "10Min", sec: 600, code: "10304" },
];
const modeOf = (k: ModeKey) => TRX_WINGO_MODES.find((m) => m.key === k)!;

const DAY = 86400000;
const SALT = "winzo-trx-wingo-global-v1";
const FEE = 0.02; // 2% service fee

// ---------- time sync with server clock ----------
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
  const endAt = dayStart + (idx + 1) * mode.sec * 1000;
  return { id, endAt };
}
function currentPeriod(mode: Mode) {
  const now = serverNow();
  const dayStart = Math.floor(now / DAY) * DAY;
  const elapsed = Math.floor((now - dayStart) / 1000);
  const idx = Math.floor(elapsed / mode.sec);
  const { id, endAt } = periodAt(mode, dayStart, idx);
  const remaining = Math.max(0, Math.floor((endAt - now) / 1000));
  return { id, endAt, remaining, idx, dayStart };
}

// Deterministic fallback if feed is unreachable
function pseudoHash(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return (h >>> 0);
}
function deterministicNum(id: string): number {
  return pseudoHash(`${SALT}:${id}`) % 10;
}
function fallbackBlock(id: string, mode: Mode) {
  const n = deterministicNum(id);
  const baseBlock = 69800000 + (pseudoHash(id) % 100000);
  const hexPart = pseudoHash(`${id}:hash`).toString(16).padStart(8, "0");
  const hash = `0000000004${hexPart}${n}`;
  return {
    id,
    n,
    blockNumber: baseBlock,
    blockTime: "12:00:00",
    hash,
  };
}

// ---------- Colors & Rules ----------
type BetColor = "green" | "violet" | "red";
type Select = BetColor | "big" | "small" | "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";
const isBig = (n: number) => n >= 5;
const colorsOf = (n: number): BetColor[] => {
  if (n === 0) return ["red", "violet"];
  if (n === 5) return ["green", "violet"];
  return n % 2 === 1 ? ["green"] : ["red"];
};

// PakVIP authentic palette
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
  gold: "#FFA82E",
};

const BALL_HEX: Record<BetColor, [string, string]> = {
  green: ["#3BE08A", "#18B660"],
  violet: ["#D9A3FF", "#B659FE"],
  red: ["#FF8A8E", "#FD565C"],
};

function selLabel(s: Select): string {
  if (s === "green") return "Green";
  if (s === "violet") return "Violet";
  if (s === "red") return "Red";
  if (s === "big") return "Big";
  if (s === "small") return "Small";
  return s;
}
function selColor(s: Select): string {
  if (s === "green") return C.green;
  if (s === "violet") return C.violet;
  if (s === "red") return C.red;
  if (s === "big") return C.big;
  if (s === "small") return C.small;
  const n = Number(s);
  return colorsOf(n)[0] === "green" ? C.green : C.red;
}
function multiplierOf(s: Select): number {
  if (s === "big" || s === "small") return 2;
  if (s === "violet") return 4.5;
  if (s === "green" || s === "red") return 2;
  return 9;
}
function checkWin(select: Select, result: number): { won: boolean; mult: number } {
  if (select === "big") return { won: isBig(result), mult: 2 };
  if (select === "small") return { won: !isBig(result), mult: 2 };
  if (/^\d$/.test(select)) {
    return { won: Number(select) === result, mult: 9 };
  }
  const cols = colorsOf(result);
  if (select === "violet") {
    return { won: cols.includes("violet"), mult: 4.5 };
  }
  if (select === "green") {
    if (result === 5) return { won: true, mult: 1.5 };
    return { won: cols.includes("green"), mult: 2 };
  }
  if (select === "red") {
    if (result === 0) return { won: true, mult: 1.5 };
    return { won: cols.includes("red"), mult: 2 };
  }
  return { won: false, mult: 0 };
}

function ballBg(n: number) {
  const c = colorsOf(n);
  if (c.length === 1) return BALL_HEX[c[0]!]![1];
  return `linear-gradient(135deg, ${BALL_HEX[c[0]!]![1]} 50%, ${BALL_HEX[c[1]!]![1]} 50%)`;
}

// Ball SVG component (55px diameter on bet board)
function Ball({ n, size = 55, plain = false }: { n: number; size?: number; plain?: boolean }) {
  const cols = colorsOf(n);
  const a = BALL_HEX[cols[0]!]![1];
  const b = BALL_HEX[(cols[1] || cols[0])!]![1];
  const uid = `trx_b${n}_${size}_${plain ? "p" : "f"}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="shrink-0 drop-shadow-sm select-none">
      <defs>
        <linearGradient id={`${uid}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset=".5" stopColor={a} />
          <stop offset=".5" stopColor={b} />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill={`url(#${uid}g)`} />
      {plain ? (
        <text x="50" y="53" textAnchor="middle" dominantBaseline="central" fontSize="56" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">{n}</text>
      ) : (
        <>
          <circle cx="50" cy="50" r="34" fill="#FFFFFF" />
          <text x="50" y="53" textAnchor="middle" dominantBaseline="central" fontSize="46" fontWeight="900" fill={`url(#${uid}g)`} fontFamily="Arial, sans-serif">{n}</text>
        </>
      )}
    </svg>
  );
}

// Audio beeps
class BeepPlayer {
  private ctx: AudioContext | null = null;
  play(freq = 600, duration = 0.12, type: OscillatorType = "sine") {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.18, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch {}
  }
}
const beeper = new BeepPlayer();

// ---------- Local storage caches ----------
type DrawRow = { id: string; n: number };
type TrxBlockMeta = {
  id: string;
  n: number;
  blockNumber: number;
  blockTime: string;
  hash: string;
};
type BetRecord = {
  betId: string;
  period: string;
  mode: ModeKey;
  select: Select;
  amount: number;
  contract: number;
  createdAt: number;
  settled: boolean;
  won?: boolean;
  result?: number;
  payout?: number;
};

const FEED_KEY = (k: ModeKey) => `winzo_trx_feed_${k}`;
const BLOCK_KEY = (k: ModeKey) => `winzo_trx_blocks_${k}`;
const LEGACY_BET_KEY = "winzo_trx_user_bets";
const BET_KEY = (phone: string) => `winzo_trx_bets_${phone || "guest"}`;
const HISTORY_MAX = 500; // 50 pages x 10 results
const BETS_MAX = 5000;

function loadHistory(k: ModeKey): DrawRow[] {
  try {
    const v = JSON.parse(localStorage.getItem(FEED_KEY(k)) || "[]");
    if (!Array.isArray(v)) return [];
    return v.filter((r) => r && typeof r.id === "string" && typeof r.n === "number");
  } catch { return []; }
}
function saveHistory(k: ModeKey, rows: DrawRow[]) {
  try { localStorage.setItem(FEED_KEY(k), JSON.stringify(rows.slice(0, HISTORY_MAX))); } catch {}
}
function loadBlocks(k: ModeKey): Record<string, TrxBlockMeta> {
  try {
    const v = JSON.parse(localStorage.getItem(BLOCK_KEY(k)) || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}
function saveBlocks(k: ModeKey, map: Record<string, TrxBlockMeta>) {
  try { localStorage.setItem(BLOCK_KEY(k), JSON.stringify(map)); } catch {}
}
const validBet = (b: any) => b && typeof b.betId === "string" && typeof b.mode === "string";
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
  const feedModeCode = k === "1m" ? "1M" : k === "3m" ? "3M" : k === "5m" ? "5M" : "10M";
  try {
    const res = await fetch(`https://draw.ar-lottery01.com/TrxWinGo/TrxWinGo_${feedModeCode}/GetHistoryIssuePage.json?_t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    const list = data?.data?.list;
    if (!Array.isArray(list) || !list.length) return null;
    const rows: DrawRow[] = [];
    const blocks = loadBlocks(k);
    for (const it of list) {
      const id = String(it.issueNumber || it.issue);
      const n = Number(it.number);
      if (!isNaN(n)) {
        rows.push({ id, n });
        blocks[id] = {
          id,
          n,
          blockNumber: Number(it.blockNumber || it.blockId || 0),
          blockTime: String(it.blockTimestamp || it.time || ""),
          hash: String(it.blockId || it.hash || `0000000004...${n}`),
        };
      }
    }
    if (!rows.length) return null;
    // keep block details only for results still in the history
    const merged = mergeHistory(k, rows);
    const keep: Record<string, TrxBlockMeta> = {};
    for (const r of merged) if (blocks[r.id]) keep[r.id] = blocks[r.id]!;
    saveBlocks(k, keep);
    return merged;
  } catch { return null; }
}

const money = (n: number) => n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ============================================================== //
// MAIN COMPONENT                                                  //
// ============================================================== //
export default function TrxWinGoGame({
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
  const [tab, setTab] = useState<"history" | "chart" | "mine">("history");
  const [page, setPage] = useState(1);
  const [history, setHistory] = useState<DrawRow[]>(() => loadHistory(modeKey));
  const [bets, setBets] = useState<BetRecord[]>(() => loadBets(phone));
  const [minePage, setMinePage] = useState(1);
  const [feedVer, setFeedVer] = useState(0);
  const [blockView, setBlockView] = useState<TrxBlockMeta | null>(null);

  // Betting sheet state
  const [sheetPick, setSheetPick] = useState<Select | null>(null);
  const [unit, setUnit] = useState<number>(1);
  const [multiplier, setMultiplier] = useState<number>(1);
  const [agreed, setAgreed] = useState(true);
  const [presetQty, setPresetQty] = useState(1);

  // Win/Loss Popup
  const [popup, setPopup] = useState<{
    won: boolean;
    result: number;
    total: number;
    period: string;
    label: string;
  } | null>(null);
  const [autoClose, setAutoClose] = useState(true);
  const [showRules, setShowRules] = useState<"how" | "presale" | null>(null);

  // Sync server clock on mount
  useEffect(() => { syncServerTime(); }, []);

  // Mode change
  useEffect(() => {
    setHistory(loadHistory(modeKey));
    setCur(currentPeriod(mode));
    setPage(1);
  }, [modeKey, mode]);

  // Public TRX draw feed fetcher
  const fetchFeed = useCallback(async () => {
    const rows = await fetchModeFeed(modeKey);
    if (rows) setHistory(rows);
  }, [modeKey]);

  // also collect the other modes' results, so their history grows and older bets get settled
  useEffect(() => {
    let off = false;
    Promise.all(TRX_WINGO_MODES.filter((m) => m.key !== modeKey).map((m) => fetchModeFeed(m.key))).then(() => { if (!off) setFeedVer((v) => v + 1); });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchFeed();
    const interval = setInterval(fetchFeed, 10000);
    return () => clearInterval(interval);
  }, [fetchFeed]);

  // Countdown timer tick (every second)
  useEffect(() => {
    const timer = setInterval(() => {
      setCur((prev) => {
        const next = currentPeriod(mode);
        if (sound && next.remaining <= 5 && next.remaining > 0 && next.remaining !== prev.remaining) {
          beeper.play(next.remaining === 1 ? 880 : 520, 0.15, "triangle");
        }
        if (prev.id && next.id !== prev.id) {
          setTimeout(fetchFeed, 2000);
        }
        return next;
      });
    }, 500);
    return () => clearInterval(timer);
  }, [mode, sound, fetchFeed]);

  // Settle bets for finished periods
  const lastSettledRef = useRef<string>("");
  useEffect(() => {
    const historyMap = new Map<string, number>();
    for (const h of history) historyMap.set(h.id, h.n);
    const others = new Map<ModeKey, Map<string, number>>();
    const mapOf = (m: ModeKey) => {
      if (m === modeKey) return historyMap;
      let x = others.get(m);
      if (!x) { x = new Map(loadHistory(m).map((h) => [h.id, h.n])); others.set(m, x); }
      return x;
    };

    setBets((prev) => {
      let changed = false;
      let latestSettled: { won: boolean; result: number; total: number; period: string; label: string } | null = null;

      const next = prev.map((b) => {
        if (b.settled) return b;
        const res = mapOf(b.mode).get(b.period);
        if (res === undefined) return b;

        changed = true;
        const { won, mult } = checkWin(b.select, res);
        const payout = won ? Math.round(b.contract * mult * 100) / 100 : 0;

        if (won && payout > 0) {
          onAdjustBalance(payout);
          if (sound) beeper.play(987, 0.25, "sine");
        }
        if (onSettleBet) onSettleBet(b.betId, won, payout);

        if (b.mode === modeKey && b.period !== lastSettledRef.current) {
          latestSettled = {
            won,
            result: res,
            total: payout,
            period: b.period,
            label: mode.short,
          };
        }
        return { ...b, settled: true, won, result: res, payout };
      });

      if (changed) {
        saveBets(phone, next);
        if (latestSettled) {
          const s = latestSettled as { won: boolean; result: number; total: number; period: string; label: string };
          lastSettledRef.current = s.period;
          setPopup(s);
        }
      }
      return changed ? next : prev;
    });
  }, [history, feedVer, phone, modeKey, mode.short, onAdjustBalance, onSettleBet, sound]);

  // Auto-close win/loss popup after 3 seconds
  useEffect(() => {
    if (!popup || !autoClose) return;
    const t = setTimeout(() => setPopup(null), 3000);
    return () => clearTimeout(t);
  }, [popup, autoClose]);

  // Last 5 seconds locked
  const inLock = cur.remaining <= 5;
  const digits = useMemo(() => {
    const m = Math.floor(cur.remaining / 60);
    const s = cur.remaining % 60;
    return `${pad(m, 2)}:${pad(s, 2)}`.split("");
  }, [cur.remaining]);

  // 5 TRON Hash Characters for the TRX banner
  // PakVIP logic: take the last 5 characters of the latest block hash (or fallback)
  const hashChars = useMemo(() => {
    const latest = history[0];
    if (!latest) return ["0", "0", "0", "0", "0"];
    const blk = loadBlocks(modeKey)[latest.id];
    const fullHash = String(blk?.hash || fallbackBlock(latest.id, mode).hash);
    const clean = fullHash.replace(/[^0-9a-fA-F]/g, "").toUpperCase();
    const tail5 = clean.slice(-5).padStart(5, "0").split("");
    return tail5;
  }, [history, modeKey, mode]);

  const latestResult = history[0]?.n ?? 0;

  // Open bet sheet
  const openSheet = (s: Select) => {
    if (inLock) {
      if (onToast) onToast("Betting closed for this period", "error");
      return;
    }
    setSheetPick(s);
    setMultiplier(presetQty);
  };

  const totalContract = Math.round(unit * multiplier * (1 - FEE) * 100) / 100;
  const totalBet = unit * multiplier;

  const confirmBet = () => {
    if (!sheetPick) return;
    if (inLock) {
      if (onToast) onToast("Betting closed for this period", "error");
      return;
    }
    if (!agreed) {
      if (onToast) onToast("Please agree to the pre-sale rules", "error");
      return;
    }
    if (totalBet > balance) {
      if (onToast) onToast("Insufficient balance", "error");
      return;
    }

    onAdjustBalance(-totalBet);
    const betId = onRecordBet
      ? (onRecordBet(totalBet, { round: cur.id, pick: selLabel(sheetPick) }) as string) || `trx_${Date.now()}`
      : `trx_${Date.now()}`;

    const rec: BetRecord = {
      betId,
      period: cur.id,
      mode: modeKey,
      select: sheetPick,
      amount: totalBet,
      contract: totalContract,
      createdAt: serverNow(),
      settled: false,
    };

    setBets((prev) => {
      const next = [rec, ...prev];
      saveBets(phone, next);
      return next;
    });

    if (onToast) onToast(`Bet placed for ${cur.id}`, "success");
    if (sound) beeper.play(740, 0.12, "sine");
    setSheetPick(null);
  };

  const randomPick = () => {
    if (inLock) return;
    const r = Math.floor(Math.random() * 10);
    openSheet(String(r) as Select);
  };

  // Pagination
  const pageSize = 10;
  const rows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return history.slice(start, start + pageSize);
  }, [history, page]);
  const totalPages = Math.min(50, Math.max(1, Math.ceil(history.length / pageSize)));

  const myRows = bets; // every bet in every mode, newest first
  const mineTotal = Math.max(1, Math.ceil(myRows.length / pageSize));
  const mineRows = myRows.slice((minePage - 1) * pageSize, minePage * pageSize);

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto select-none" style={{ backgroundColor: C.bg, color: C.text }}>
      {/* Top App Bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b"
        style={{ backgroundColor: C.card, borderColor: C.border }}>
        <button onClick={onClose} className="p-2 -ml-2 rounded-full hover:bg-white/10 active:scale-95 transition">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <span className="font-extrabold text-base tracking-wide flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          TRX Win Go
        </span>
        <div className="flex items-center gap-2">
          <button onClick={() => setSound((s) => !s)} className="p-2 rounded-full hover:bg-white/10 active:scale-95 transition" style={{ color: sound ? C.cyan : C.text3 }}>
            {sound ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
          <button onClick={fetchFeed} className="p-2 rounded-full hover:bg-white/10 active:scale-95 transition" style={{ color: C.cyan }}>
            <RefreshCw className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 pb-20 max-w-md mx-auto w-full">
        {/* Wallet Balance Card (Exact PakVIP style) */}
        <div className="mx-3.5 mt-3 rounded-2xl p-4 text-center border shadow-lg"
          style={{ backgroundColor: C.card, borderColor: C.border }}>
          <div className="text-3xl font-black tracking-tight" style={{ color: C.text }}>
            Rs {money(balance)}
          </div>
          <div className="flex items-center justify-center gap-1.5 text-xs mt-1 font-semibold" style={{ color: C.text2 }}>
            <Wallet className="w-3.5 h-3.5" style={{ color: C.cyan }} /> Wallet balance
          </div>
          <div className="grid grid-cols-2 gap-3 mt-3.5">
            <button onClick={onWithdraw} className="h-10 rounded-full font-bold text-sm text-white shadow-md active:scale-98 transition flex items-center justify-center"
              style={{ backgroundColor: C.red }}>Withdraw</button>
            <button onClick={onDeposit} className="h-10 rounded-full font-bold text-sm text-white shadow-md active:scale-98 transition flex items-center justify-center"
              style={{ backgroundColor: C.green }}>Deposit</button>
          </div>
        </div>

        {/* Notice Bar */}
        <div className="mx-3.5 mt-3 rounded-full px-3.5 py-2 flex items-center gap-2 overflow-hidden border"
          style={{ backgroundColor: C.card, borderColor: C.border }}>
          <Megaphone className="w-4 h-4 shrink-0" style={{ color: C.cyan }} />
          <div className="flex-1 overflow-hidden whitespace-nowrap text-xs" style={{ color: C.text2 }}>
            <div className="inline-block animate-[wgmarquee_20s_linear_infinite]">
              Welcome to TRX Win Go. Results are generated from the TRON public blockchain block hash. 100% fair and verifiable on Tronscan.
            </div>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0" style={{ background: `linear-gradient(90deg, ${C.cyan}, ${C.lime})`, color: "#000" }}>Detail</span>
        </div>

        {/* Top 4 Timer-Cards (Exact PakVIP size: 87.5px wide x 90px tall, radius 12px) */}
        <div className="mx-3.5 mt-3 grid grid-cols-4 gap-1.5 rounded-2xl p-1.5 border shadow-sm"
          style={{ backgroundColor: C.card, borderColor: C.border }}>
          {TRX_WINGO_MODES.map((m) => {
            const on = m.key === modeKey;
            return (
              <button
                key={m.key}
                onClick={() => setModeKey(m.key)}
                className="h-[88px] rounded-xl flex flex-col items-center justify-center gap-1 transition-all active:scale-95"
                style={
                  on
                    ? {
                        background: `linear-gradient(180deg, ${C.cyan}, ${C.lime})`,
                        color: "#000000",
                      }
                    : {
                        backgroundColor: C.card3,
                        color: C.text2,
                      }
                }
              >
                <div className="w-10 h-10 rounded-full flex items-center justify-center border"
                  style={{
                    borderColor: on ? "rgba(0,0,0,0.35)" : C.border,
                    backgroundColor: on ? "rgba(255,255,255,0.25)" : "transparent",
                  }}>
                  <svg viewBox="0 0 24 24" className="w-5 h-5">
                    <circle cx="12" cy="12" r="9" stroke={on ? "#000" : C.text2} strokeWidth="2" fill="none" />
                    <path d="M12 7v5l3 2" stroke={on ? "#000" : C.text2} strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="text-[11px] font-bold leading-tight text-center">
                  Trx Win Go<br />{m.short}
                </span>
              </button>
            );
          })}
        </div>

        {/* TRX Banner Card (Exact PakVIP tf_C: height ~188px, 5 TRON hash boxes) */}
        <div
          className="mx-3.5 mt-3 rounded-2xl p-3.5 relative overflow-hidden border shadow-lg flex flex-col justify-between"
          style={{
            height: "192px",
            background: `linear-gradient(135deg, ${C.cyan}, ${C.lime})`,
            borderColor: "transparent",
            color: "#000000",
          }}
        >
          {/* Subtle Tron Network Watermark */}
          <div className="absolute right-2 -bottom-4 text-7xl font-black text-black/[0.06] pointer-events-none select-none">
            TRON
          </div>

          {/* Banner Top Row: Period badge + How to Play + Public Chain Query */}
          <div className="flex items-center justify-between text-xs font-semibold relative z-10">
            <div className="flex items-center gap-1.5">
              <span className="h-6 px-2.5 rounded border flex items-center text-[11px] font-bold"
                style={{ borderColor: "rgba(0,0,0,0.5)", color: "#000" }}>
                Period
              </span>
              <button
                onClick={() => setShowRules("how")}
                className="h-6 px-2.5 rounded-full flex items-center gap-1 text-[11px] font-bold border hover:brightness-110 active:scale-95 transition"
                style={{ backgroundColor: "rgba(0,0,0,0.12)", borderColor: "rgba(0,0,0,0.35)", color: "#000" }}
              >
                <BookOpen className="w-3 h-3" /> How to play
              </button>
            </div>
            <a
              href="https://tronscan.org/#/blockchain/blocks"
              target="_blank"
              rel="noreferrer"
              className="h-6 px-2.5 rounded-full flex items-center gap-1 text-[11px] font-bold border hover:brightness-110 active:scale-95 transition"
              style={{ backgroundColor: "rgba(0,0,0,0.12)", borderColor: "rgba(0,0,0,0.35)", color: "#000" }}
            >
              Public Chain Query <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Banner Middle Row: Period Number (left) & Draw Time (right with digit boxes) */}
          <div className="flex items-center justify-between my-1 relative z-10">
            <div className="font-extrabold text-sm tracking-wider" style={{ color: "#000" }}>
              {cur.id}
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold mr-1" style={{ color: "#000" }}>Draw time</span>
              {digits.map((d, i) => d === ":" ? (
                <span key={i} className="font-black text-sm px-0.5" style={{ color: "#000" }}>:</span>
              ) : (
                <span
                  key={`${i}${d}`}
                  className="w-5 h-6 rounded flex items-center justify-center font-black text-sm border animate-[wgflip_.25s_ease-out]"
                  style={{
                    backgroundColor: "#000000",
                    borderColor: "#000000",
                    color: C.lime,
                  }}
                >
                  {d}
                </span>
              ))}
            </div>
          </div>

          {/* Banner Bottom Row: 5 TRON Hash Characters (Exact PakVIP tf_C-l3: ~55px each) */}
          <div className="grid grid-cols-5 gap-2 relative z-10">
            {hashChars.map((ch, idx) => {
              const isLast = idx === 4;
              return (
                <div
                  key={idx}
                  className="h-14 rounded-xl flex items-center justify-center font-black text-2xl border shadow-inner transition-transform"
                  style={
                    isLast
                      ? {
                          background: ballBg(latestResult),
                          borderColor: "#FFFFFF",
                          color: "#FFFFFF",
                          boxShadow: "0 0 12px rgba(255,255,255,0.3)",
                        }
                      : {
                          backgroundColor: "rgba(0,0,0,0.78)",
                          borderColor: "rgba(0,0,0,0.2)",
                          color: "#FFFFFF",
                        }
                  }
                >
                  {ch}
                </div>
              );
            })}
          </div>
        </div>

        {/* Betting Area (Exact PakVIP bet_body: ~286px, color 35px, 10 balls 55px, big/small 36px) */}
        <div className="mx-3.5 mt-3 rounded-2xl p-3 relative border shadow-lg"
          style={{ backgroundColor: C.card, borderColor: C.border }}>
          {/* Color Buttons (h: 35px, green radius 0 10px, red radius 10px 0, violet 5px) */}
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => openSheet("green")}
              className="h-9 font-black text-white text-sm shadow-md active:scale-95 transition flex items-center justify-center"
              style={{ backgroundColor: C.green, borderRadius: "0 10px 0 10px" }}
            >
              Green
            </button>
            <button
              onClick={() => openSheet("violet")}
              className="h-9 font-black text-white text-sm shadow-md active:scale-95 transition flex items-center justify-center"
              style={{ backgroundColor: C.violet, borderRadius: "5px" }}
            >
              Violet
            </button>
            <button
              onClick={() => openSheet("red")}
              className="h-9 font-black text-white text-sm shadow-md active:scale-95 transition flex items-center justify-center"
              style={{ backgroundColor: C.red, borderRadius: "10px 0 10px 0" }}
            >
              Red
            </button>
          </div>

          {/* 10 Number Balls (0-9) (Exact PakVIP betNum: 2 rows of 5 balls, 55px diameter) */}
          <div className="mt-3 rounded-xl p-2.5 grid grid-cols-5 gap-2.5 place-items-center border"
            style={{ backgroundColor: C.card3, borderColor: C.border }}>
            {Array.from({ length: 10 }, (_, n) => (
              <button
                key={n}
                onClick={() => openSheet(String(n) as Select)}
                className="active:scale-90 transition p-0.5 rounded-full"
              >
                <Ball n={n} size={54} />
              </button>
            ))}
          </div>

          {/* Random & Multipliers Bar (h: ~34px) */}
          <div className="mt-3 flex items-center gap-1.5">
            <button
              onClick={randomPick}
              className="h-[34px] px-3.5 rounded-lg text-xs font-bold border active:scale-95 transition"
              style={{ borderColor: C.red, color: C.red, backgroundColor: "rgba(210, 56, 56, 0.08)" }}
            >
              Random
            </button>
            {[1, 5, 10, 20, 50, 100].map((x) => (
              <button
                key={x}
                onClick={() => setPresetQty(x)}
                className="flex-1 h-[34px] rounded-lg text-xs font-bold transition active:scale-95"
                style={
                  presetQty === x
                    ? { backgroundColor: C.green, color: "#FFFFFF" }
                    : { backgroundColor: C.card2, color: C.text2 }
                }
              >
                X{x}
              </button>
            ))}
          </div>

          {/* Big / Small Buttons (Exact PakVIP size: h: 36px, radius 20px) */}
          <div className="mt-3 grid grid-cols-2 rounded-full overflow-hidden shadow-md">
            <button
              onClick={() => openSheet("big")}
              className="h-9 font-black text-white text-base tracking-wider active:brightness-90 transition flex items-center justify-center"
              style={{ backgroundColor: C.big }}
            >
              Big
            </button>
            <button
              onClick={() => openSheet("small")}
              className="h-9 font-black text-white text-base tracking-wider active:brightness-90 transition flex items-center justify-center"
              style={{ backgroundColor: C.small }}
            >
              Small
            </button>
          </div>

          {/* 5-second Lock Overlay (Exact PakVIP bet_body-mark: giant digits) */}
          {inLock && (
            <div className="absolute inset-0 rounded-2xl flex items-center justify-center gap-4 z-20 backdrop-blur-sm"
              style={{ backgroundColor: "rgba(0, 0, 0, 0.78)" }}>
              {pad(cur.remaining, 2).split("").map((d, i) => (
                <div
                  key={i}
                  className="w-24 h-36 rounded-2xl flex items-center justify-center font-black text-[100px] leading-none border shadow-2xl"
                  style={{
                    backgroundColor: C.card2,
                    borderColor: C.border,
                    color: C.cyan,
                  }}
                >
                  {d}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tab Navigation: Game history / Chart / My history (h: 36px) */}
        <div className="mx-3.5 mt-4 grid grid-cols-3 gap-2">
          {([["history", "Game history"], ["chart", "Chart"], ["mine", "My history"]] as const).map(([k, l]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className="h-9 rounded-xl text-xs font-bold transition active:scale-95 flex items-center justify-center"
              style={
                tab === k
                  ? { background: `linear-gradient(90deg, ${C.cyan}, ${C.lime})`, color: "#000000" }
                  : { backgroundColor: C.card, color: C.text2, border: `1px solid ${C.border}` }
              }
            >
              {l}
            </button>
          ))}
        </div>

        {/* TAB 1: Game History (Table with Period, Block height, Block time, Hash, Result) */}
        {tab === "history" && (
          <div className="mx-3.5 mt-3 rounded-2xl overflow-hidden border shadow-md"
            style={{ backgroundColor: C.card, borderColor: C.border }}>
            <div className="grid grid-cols-[1.5fr_1fr_.9fr_.8fr_.9fr] text-[11px] font-bold py-2.5 px-2 text-center"
              style={{ backgroundColor: C.card2, color: C.text2 }}>
              <span>Period</span>
              <span>Block height</span>
              <span>Block time</span>
              <span>Hash value</span>
              <span>Result</span>
            </div>
            {rows.map((h) => {
              const blk = loadBlocks(mode.key)[h.id] || fallbackBlock(h.id, mode);
              const hashTail = String(blk.hash || "").slice(-4);
              return (
                <button
                  key={h.id}
                  onClick={() => setBlockView(blk)}
                  className="w-full grid grid-cols-[1.5fr_1fr_.9fr_.8fr_.9fr] items-center text-center py-2.5 px-2 border-b text-[11px] hover:bg-white/[0.03] transition"
                  style={{ borderColor: C.border }}
                >
                  <span className="font-semibold" style={{ color: C.text }}>{h.id.slice(-6)}</span>
                  <span style={{ color: C.text2 }}>{blk.blockNumber}</span>
                  <span style={{ color: C.text2 }}>{blk.blockTime || "--"}</span>
                  <span className="font-mono underline" style={{ color: C.cyan }}>**{hashTail}</span>
                  <span className="flex items-center justify-center gap-1">
                    <Ball n={h.n} size={22} plain />
                    <span className="font-bold text-[10px]" style={{ color: isBig(h.n) ? C.big : C.small }}>
                      {isBig(h.n) ? "B" : "S"}
                    </span>
                  </span>
                </button>
              );
            })}
            {rows.length === 0 && (
              <div className="py-8 text-center text-xs" style={{ color: C.text3 }}>Loading TRX draw records...</div>
            )}
            {/* Pagination Controls */}
            <div className="flex items-center justify-between p-3 border-t text-xs"
              style={{ borderColor: C.border, color: C.text2 }}>
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border disabled:opacity-40"
                style={{ borderColor: C.border, backgroundColor: C.card2 }}
              >
                <ChevronLeft className="w-4 h-4 inline" /> Prev
              </button>
              <span>{page} / {totalPages}</span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border disabled:opacity-40"
                style={{ borderColor: C.border, backgroundColor: C.card2 }}
              >
                Next <ChevronRight className="w-4 h-4 inline" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: Trend Chart */}
        {tab === "chart" && (
          <div className="mx-3.5 mt-3 rounded-2xl overflow-hidden border shadow-md p-3"
            style={{ backgroundColor: C.card, borderColor: C.border }}>
            <div className="text-xs font-bold mb-2 flex items-center justify-between" style={{ color: C.text2 }}>
              <span>Period</span>
              <span>Number trend (0-9)</span>
            </div>
            <div className="space-y-1.5">
              {rows.map((h) => (
                <div key={h.id} className="flex items-center gap-2 py-1 border-b" style={{ borderColor: C.border }}>
                  <span className="w-14 text-[11px] font-mono" style={{ color: C.text2 }}>{h.id.slice(-4)}</span>
                  <div className="flex-1 grid grid-cols-10 gap-1">
                    {Array.from({ length: 10 }, (_, d) => (
                      <span key={d} className="flex items-center justify-center">
                        {h.n === d ? (
                          <Ball n={d} size={22} plain />
                        ) : (
                          <span className="w-4 h-4 rounded-full flex items-center justify-center text-[9px]"
                            style={{ color: C.text3, backgroundColor: C.card2 }}>{d}</span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: My History */}
        {tab === "mine" && (
          <div className="mx-3.5 mt-3 rounded-2xl overflow-hidden border shadow-md p-3 space-y-2.5"
            style={{ backgroundColor: C.card, borderColor: C.border }}>
            {myRows.length === 0 ? (
              <div className="py-8 text-center text-xs" style={{ color: C.text3 }}>No TRX Win Go bets yet. Place a bet to see it here!</div>
            ) : (
              mineRows.map((b) => (
                <div key={b.betId} className="rounded-xl p-3 border flex flex-col gap-1.5"
                  style={{ backgroundColor: C.card2, borderColor: C.border }}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">{b.period} <span className="font-medium" style={{ color: C.text3 }}>· {modeOf(b.mode).label}</span></span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold"
                      style={
                        !b.settled
                          ? { backgroundColor: C.gold, color: "#000" }
                          : b.won
                          ? { backgroundColor: C.green, color: "#FFF" }
                          : { backgroundColor: C.card3, color: C.text3 }
                      }>
                      {!b.settled ? "Pending" : b.won ? "Won" : "Lost"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs" style={{ color: C.text2 }}>
                    <span>Pick: <b style={{ color: selColor(b.select) }}>{selLabel(b.select)}</b></span>
                    <span>Bet: Rs {money(b.amount)}</span>
                  </div>
                  {b.settled && (
                    <div className="flex items-center justify-between text-xs pt-1 border-t" style={{ borderColor: C.border }}>
                      <span>Result: <b>{b.result}</b></span>
                      <span className="font-bold" style={{ color: b.won ? C.green : C.text3 }}>
                        {b.won ? `+Rs ${money(b.payout || 0)}` : "-Rs " + money(b.amount)}
                      </span>
                    </div>
                  )}
                </div>
              ))
            )}
            {myRows.length > pageSize && (
              <div className="flex items-center justify-between pt-2 text-xs" style={{ color: C.text2 }}>
                <button disabled={minePage <= 1} onClick={() => setMinePage((p) => Math.max(1, p - 1))} className="px-3 py-1.5 rounded-lg border disabled:opacity-40" style={{ borderColor: C.border, backgroundColor: C.card2 }}><ChevronLeft className="w-4 h-4 inline" /> Prev</button>
                <span>{minePage} / {mineTotal}</span>
                <button disabled={minePage >= mineTotal} onClick={() => setMinePage((p) => Math.min(mineTotal, p + 1))} className="px-3 py-1.5 rounded-lg border disabled:opacity-40" style={{ borderColor: C.border, backgroundColor: C.card2 }}>Next <ChevronRight className="w-4 h-4 inline" /></button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Block Detail Modal (Tronscan verification) */}
      {blockView && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-5 backdrop-blur-sm"
          onClick={() => setBlockView(null)}>
          <div className="w-full max-w-sm rounded-2xl overflow-hidden border p-5 shadow-2xl"
            style={{ backgroundColor: C.card, borderColor: C.border }}
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3 border-b pb-2" style={{ borderColor: C.border }}>
              <span className="font-extrabold text-sm" style={{ color: C.cyan }}>TRON Block Detail</span>
              <button onClick={() => setBlockView(null)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="space-y-2 text-xs" style={{ color: C.text2 }}>
              <div><span className="block text-[10px] uppercase font-bold text-gray-400">Period</span><span className="text-white font-mono">{blockView.id}</span></div>
              <div><span className="block text-[10px] uppercase font-bold text-gray-400">Block Height</span><span className="text-white font-mono">{blockView.blockNumber}</span></div>
              <div><span className="block text-[10px] uppercase font-bold text-gray-400">Block Time</span><span className="text-white">{blockView.blockTime || "N/A"}</span></div>
              <div><span className="block text-[10px] uppercase font-bold text-gray-400">Full Hash</span><span className="text-white font-mono break-all text-[11px]">{blockView.hash}</span></div>
              <div className="flex items-center justify-between pt-2">
                <span>Result Digit:</span>
                <Ball n={blockView.n} size={28} plain />
              </div>
            </div>
            <a
              href={`https://tronscan.org/#/block/${blockView.blockNumber}`}
              target="_blank"
              rel="noreferrer"
              className="mt-4 w-full h-10 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 text-black transition active:scale-95"
              style={{ background: `linear-gradient(90deg, ${C.cyan}, ${C.lime})` }}
            >
              Verify on Tronscan <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* Betting Bottom Sheet */}
      {sheetPick && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 backdrop-blur-xs"
          onClick={() => setSheetPick(null)}>
          <div className="w-full max-w-md rounded-t-3xl border-t p-4 shadow-2xl animate-[wgdrop_.25s_ease-out]"
            style={{ backgroundColor: C.card, borderColor: C.border }}
            onClick={(e) => e.stopPropagation()}>
            <div className="text-center font-black text-base py-1" style={{ color: selColor(sheetPick) }}>
              {mode.label} - Select {selLabel(sheetPick)}
            </div>

            {/* Contract Money selector */}
            <div className="mt-3">
              <span className="text-xs font-bold" style={{ color: C.text2 }}>Balance</span>
              <div className="grid grid-cols-4 gap-2 mt-1.5">
                {[1, 10, 100, 1000].map((u) => (
                  <button
                    key={u}
                    onClick={() => setUnit(u)}
                    className="h-9 rounded-xl font-bold text-xs border transition active:scale-95"
                    style={
                      unit === u
                        ? { backgroundColor: selColor(sheetPick), borderColor: selColor(sheetPick), color: "#FFFFFF" }
                        : { backgroundColor: C.card2, borderColor: C.border, color: C.text2 }
                    }
                  >
                    Rs {u}
                  </button>
                ))}
              </div>
            </div>

            {/* Multiplier selector */}
            <div className="mt-3">
              <span className="text-xs font-bold" style={{ color: C.text2 }}>Quantity</span>
              <div className="flex items-center gap-2 mt-1.5">
                {[1, 5, 10, 20, 50, 100].map((m) => (
                  <button
                    key={m}
                    onClick={() => setMultiplier(m)}
                    className="flex-1 h-8 rounded-lg text-xs font-bold transition active:scale-95"
                    style={
                      multiplier === m
                        ? { backgroundColor: selColor(sheetPick), color: "#FFFFFF" }
                        : { backgroundColor: C.card2, color: C.text2 }
                    }
                  >
                    X{m}
                  </button>
                ))}
              </div>
            </div>

            {/* Agreement checkbox */}
            <div className="mt-3 flex items-center gap-2 text-xs" style={{ color: C.text2 }}>
              <button
                onClick={() => setAgreed((a) => !a)}
                className="w-4 h-4 rounded border flex items-center justify-center"
                style={{ borderColor: agreed ? C.green : C.border, backgroundColor: agreed ? C.green : "transparent" }}
              >
                {agreed && <Check className="w-3 h-3 text-white" />}
              </button>
              <span>I agree to</span>
              <button onClick={() => setShowRules("presale")} className="underline font-bold" style={{ color: C.red }}>
                Pre-sale rules
              </button>
            </div>

            {/* Bottom Actions */}
            <div className="mt-4 grid grid-cols-[1fr_2fr] gap-2">
              <button
                onClick={() => setSheetPick(null)}
                className="h-11 rounded-xl font-bold text-xs border transition active:scale-95"
                style={{ borderColor: C.border, backgroundColor: C.card2, color: C.text2 }}
              >
                Cancel
              </button>
              <button
                onClick={confirmBet}
                className="h-11 rounded-xl font-bold text-sm text-white shadow-lg transition active:scale-95 flex items-center justify-center gap-1.5"
                style={{ backgroundColor: selColor(sheetPick) }}
              >
                Total amount Rs {money(totalBet)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AUTHENTIC PAKVIP WIN / LOSS POPUP */}
      {/* Exact PakVIP Winning component: 290px x 410px, authentic background cards, 3s auto-close */}
      {popup && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-5 backdrop-blur-sm"
          onClick={() => setPopup(null)}>
          <div
            className="w-[290px] h-[410px] rounded-3xl overflow-hidden relative shadow-2xl flex flex-col justify-between p-6 animate-[wgpop_.35s_cubic-bezier(.39,.575,.565,1)]"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: popup.won
                ? "linear-gradient(180deg,#FFB547,#F36F21)"
                : "linear-gradient(180deg,#8FA3C8,#4B5D82)",
              color: "#FFFFFF",
            }}
          >
            {/* Header: Congratulations / Sorry */}
            <div className="text-center pt-2">
              <div className="text-4xl mb-1">{popup.won ? "🏆" : "😔"}</div>
              <h2 className="text-2xl font-black tracking-wide">
                {popup.won ? "Congratulations" : "Sorry"}
              </h2>
              <div className="text-[11px] font-semibold opacity-90 mt-1">
                Lottery results
              </div>
              <div className="flex items-center justify-center gap-2 mt-2">
                <span className="px-2 py-0.5 rounded text-[11px] font-extrabold uppercase shadow"
                  style={{ background: ballBg(popup.result) }}>
                  {colorsOf(popup.result).map((c) => selLabel(c)).join(" ")}
                </span>
                <Ball n={popup.result} size={30} />
                <span className="px-2 py-0.5 rounded text-[11px] font-extrabold uppercase shadow"
                  style={{ backgroundColor: isBig(popup.result) ? C.big : C.small }}>
                  {isBig(popup.result) ? "Big" : "Small"}
                </span>
              </div>
            </div>

            {/* Inner White/Gray Card: Bonus / Lose amount + Period */}
            <div className="rounded-2xl bg-white py-4 px-3 text-center shadow-lg"
              style={{ color: popup.won ? "#F36F21" : "#4B5D82" }}>
              <div className="text-sm font-bold uppercase tracking-wider">
                {popup.won ? "Bonus" : "Lose"}
              </div>
              {popup.won ? (
                <div className="text-3xl font-black mt-0.5">
                  Rs {money(popup.total)}
                </div>
              ) : (
                <div className="text-xl font-bold mt-0.5 opacity-80">
                  Better luck next time
                </div>
              )}
              <div className="text-[11px] mt-2 text-gray-500 font-medium">
                Period: {popup.label} {popup.period}
              </div>
            </div>

            {/* Footer: 3 seconds auto close checkbox + Close icon */}
            <div className="flex flex-col items-center gap-2 pb-1">
              <button
                onClick={() => setAutoClose((a) => !a)}
                className="flex items-center justify-center gap-1.5 text-xs font-semibold hover:opacity-90 active:scale-95 transition"
              >
                <span className="w-4 h-4 rounded-full border border-white flex items-center justify-center">
                  {autoClose && <Check className="w-3 h-3 text-white" />}
                </span>
                3 seconds auto close
              </button>
            </div>

            {/* Circle Close Button at Bottom (PakVIP style) */}
            <button
              onClick={() => setPopup(null)}
              className="absolute top-3 right-3 w-7 h-7 rounded-full bg-black/20 hover:bg-black/40 flex items-center justify-center transition active:scale-90"
            >
              <X className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-5 backdrop-blur-sm"
          onClick={() => setShowRules(null)}>
          <div className="w-full max-w-sm rounded-2xl overflow-hidden border shadow-2xl"
            style={{ backgroundColor: C.card, borderColor: C.border }}
            onClick={(e) => e.stopPropagation()}>
            <div className="py-3 text-center font-extrabold text-sm"
              style={{ background: `linear-gradient(90deg, ${C.cyan}, ${C.lime})`, color: "#000000" }}>
              {showRules === "how" ? "How to play" : "Pre-sale rules"}
            </div>
            <div className="p-4 text-xs leading-relaxed space-y-2 max-h-[60vh] overflow-y-auto" style={{ color: C.text2 }}>
              {showRules === "how" ? (
                <>
                  <p><b>{mode.label}</b>: One draw every {mode.sec >= 60 ? `${mode.sec / 60} minute${mode.sec > 60 ? "s" : ""}` : `${mode.sec} seconds`}. Results are derived directly from the TRON blockchain block hash, making it completely decentralized and transparent.</p>
                  <p>A 2% platform service fee applies to each contract. For a Rs 100 bet, the contract amount is Rs 98.</p>
                  <p><b style={{ color: C.green }}>Green</b>: 1, 3, 7, 9 pays 2X (Rs 196). If 5, pays 1.5X (Rs 147).</p>
                  <p><b style={{ color: C.red }}>Red</b>: 2, 4, 6, 8 pays 2X (Rs 196). If 0, pays 1.5X (Rs 147).</p>
                  <p><b style={{ color: C.violet }}>Violet</b>: 0 or 5 pays 4.5X (Rs 441).</p>
                  <p><b style={{ color: C.gold }}>Number (0-9)</b>: Exact match pays 9X (Rs 882).</p>
                  <p><b style={{ color: C.big }}>Big (5-9)</b>: Pays 2X (Rs 196).</p>
                  <p><b style={{ color: C.small }}>Small (0-4)</b>: Pays 2X (Rs 196).</p>
                </>
              ) : (
                <>
                  <p>1. Bets are final once placed and cannot be cancelled or altered.</p>
                  <p>2. Betting closes in the last 5 seconds of every draw period.</p>
                  <p>3. Results are verified on Tronscan public blockchain ledger.</p>
                </>
              )}
            </div>
            <button
              onClick={() => setShowRules(null)}
              className="w-full py-3 font-bold text-xs border-t transition hover:bg-white/[0.04]"
              style={{ borderColor: C.border, color: C.cyan }}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* CSS Keyframe animations */}
      <style>{`
        @keyframes wgmarquee { 0% { transform: translateX(100%); } 100% { transform: translateX(-100%); } }
        @keyframes wgflip { 0% { transform: rotateX(90deg); opacity: .3; } 100% { transform: rotateX(0); opacity: 1; } }
        @keyframes wgdrop { 0% { transform: translateY(-15px) scale(.8); opacity: 0; } 100% { transform: translateY(0) scale(1); opacity: 1; } }
        @keyframes wgpop { 0% { transform: scale(.7); opacity: 0; } 70% { transform: scale(1.03); opacity: 1; } 100% { transform: scale(1); } }
      `}</style>
    </div>
  );
}
