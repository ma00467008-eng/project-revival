import { supabase } from "@/integrations/supabase/client";
import * as SW from "@/lib/server-wallet";
import { useMemo, useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  BadgePercent,
  BarChart3,
  Bell,
  Check,
  ChevronRight,
  CircleCheck,
  CircleX,
  Clock3,
  Copy,
  CreditCard,
  DollarSign,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  Gift,
  Headphones,
  HelpCircle,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  Layers,
  Lock,
  LogOut,
  Maximize2,
  Menu,
  MinusCircle,
  Percent,
  Plus,
  PlusCircle,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Ticket,
  TrendingDown,
  TrendingUp,
  Trash2,
  Upload,
  UserCheck,
  UserMinus,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import "./admin.css";
import LiveSupportView, { useLiveSupportBadge } from "./LiveSupportView";
import GamesManager from "./GamesManager";
import AgencySettings, { AGENCY_KEYS } from "@/components/AgencySettings";
import VipSettings from "@/admin/VipSettings";
import { PaymentMaintenanceSettings } from "@/components/PaymentMaintenance";
import { VIP_CONFIG_KEY } from "@/lib/server-wallet";
import {
  type BonusConfig,
  getBonusConfig,
  saveBonusConfig,
  DEFAULT_BONUS_CONFIG,
  completedDepositCount,
  computeDepositReward,
  applyDepositReward,
  addWager,
  clearWager,
  getWager,
  getRiskIncidents,
  clearRisk,
  isRiskFlagged,
  notifyPlayer,
} from "@/lib/bonus-engine";
import { parseWagerTag, shownFor, shownRequired, wagerView, type WagerTag } from "@/lib/wager-display";
import { stableJSON } from "@/lib/game-catalog";

const ADMIN_PHONE = "03457795157";

const ACCOUNTS_KEY = "winzo_accounts";
const DEPOSITS_KEY = "winzo_admin_deposits";
const WITHDRAWALS_KEY = "winzo_admin_withdrawals";
const PAYMENT_METHODS_KEY = "winzo_admin_payment_methods";
const PROMOS_KEY = "winzo_admin_promos";
const POPUPS_KEY = "winzo_admin_popups";
const GIFT_CODES_KEY = "winzo_admin_gift_codes";
const GAMES_CONFIG_KEY = "winzo_admin_games_config";

// QR pictures: at most 420px, and whichever of PNG / JPEG comes out smaller (photos of a QR are huge as PNG)
async function qrFileToDataUrl(file: File): Promise<string> {
  const png = await imageFileToDataUrl(file, 420, "image/png");
  const jpg = await imageFileToDataUrl(file, 420, "image/jpeg");
  return jpg.length < png.length ? jpg : png;
}

// Reads a picture from the gallery and shrinks it so it fits in browser storage
function imageFileToDataUrl(file: File, maxW: number, type: "image/jpeg" | "image/png" = "image/jpeg"): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        const ctx = c.getContext("2d");
        if (!ctx) return reject(new Error("no canvas"));
        if (type === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); }
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL(type, 0.85));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

// IDs of the old demo records, removed automatically so only real data shows
const DEMO_IDS = new Set(["DEP-9081", "DEP-9080", "DEP-9079", "DEP-9078", "WTH-4412", "WTH-4411", "WTH-4410", "WTH-4409", "gc1", "gc2", "gc3", "pop1", "pop2", "pop3"]);
const DEMO_PHONES = new Set(["03001234567", "03129876543", "03334567890", "03215554321"]);
const stripDemo = <T extends { id: string }>(list: T[]) => list.filter((x) => !DEMO_IDS.has(x.id));

type AdminSection =
  | "Dashboard"
  | "Users"
  | "Agents"
  | "Games"
  | "Deposits"
  | "Withdrawals"
  | "Payment Methods"
  | "Promotions"
  | "Gift Codes"
  | "Bonuses & Wager"
  | "Live Support"
  | "Settings";

interface UserAccount {
  phone: string;
  uid: string;
  password?: string;
  balance: number;
  totalDeposit: number;
  totalWithdraw: number;
  vipLevel: number;
  registeredAt: string;
  isSuspended?: boolean;
  depositRestricted?: boolean;
  withdrawRestricted?: boolean;
  notes?: string;
  isStaff?: boolean; // admin-panel accounts: hidden from stats and completed/rejected lists
  depositCount?: number;
  wagerRequired?: number;
  wagerDone?: number;
  wagerTag?: WagerTag | undefined;
  riskCount?: number;
  risks?: { type: string; game: string; round: string; detail: string; time: string }[];
  wagerLog?: { source: string; amount: number; reason: string; time: string }[];
}

interface GameItem {
  id: string;
  name: string;
  category: "Slots" | "Live Casino" | "Lottery" | "Fishing" | "Sports" | "PVC";
  provider: string;
  icon: string;
  winRate: number;
  isMaintenance: boolean;
  isHidden: boolean;
}

interface DepositOrder {
  id: string;
  userId: string;
  userPhone: string;
  method: "JazzCash" | "EasyPaisa" | "Bank Transfer";
  senderAccountTitle: string;
  senderAccountNumber: string;
  trxId: string;
  amount: number;
  screenshotUrl: string;
  status: "Pending" | "Completed" | "Rejected";
  createdAt: string;
  rejectionReason?: string;
}

interface WithdrawalOrder {
  id: string;
  userId: string;
  userPhone: string;
  method: "EasyPaisa" | "JazzCash" | "Bank Transfer";
  accountTitle: string;
  accountNumber: string;
  amount: number;
  status: "Pending" | "Approved" | "Rejected";
  createdAt: string;
  rejectionReason?: string;
  crossBetWarning?: boolean;
  riskIncidents?: { type: string; game: string; round: string; detail: string; time: string }[];
  wagerAdded?: number;
  wagerReason?: string;
}

interface PaymentMethodConfig {
  id: string;
  name: string;
  accountTitle: string;
  accountNumber: string;
  qrCodeUrl: string;
  minDeposit: number;
  maxDeposit: number;
  instructions: string;
  isActive: boolean;
}

interface RectangularBanner {
  id: string;
  title: string;
  imageUrl: string;
  targetLink: string;
  isActive: boolean;
}

interface PortraitPopup {
  id: string;
  title: string;
  imageUrl: string;
  sequenceOrder: number;
  isActive: boolean;
}

interface GiftCode {
  id: string;
  code: string;
  amount: number;
  minDepositCondition: number;
  depositDaysCondition: number;
  minDepositCountCondition: number;
  totalLimit: number;
  usedCount: number;
  expiresAt: string;
  isVisibleToUsers: boolean;
  isActive: boolean;
}

const DEFAULT_GAMES: GameItem[] = [
  { id: "g1", name: "Aviator Crash", category: "Lottery", provider: "Spribe", icon: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=300&auto=format&fit=crop&q=80", winRate: 97.0, isMaintenance: false, isHidden: false },
  { id: "g2", name: "Win Go 1Min", category: "Lottery", provider: "NOVAPLAY Original", icon: "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=300&auto=format&fit=crop&q=80", winRate: 98.2, isMaintenance: false, isHidden: false },
  { id: "g3", name: "Super Ace", category: "Slots", provider: "JILI", icon: "https://images.unsplash.com/photo-1596838132731-3301c3fd4317?w=300&auto=format&fit=crop&q=80", winRate: 96.5, isMaintenance: false, isHidden: false },
  { id: "g4", name: "Fortune Gems", category: "Slots", provider: "JILI", icon: "https://images.unsplash.com/photo-1606167668584-78701c57f13d?w=300&auto=format&fit=crop&q=80", winRate: 95.8, isMaintenance: false, isHidden: false },
  { id: "g5", name: "Mega Ace", category: "Slots", provider: "JILI", icon: "https://images.unsplash.com/photo-1511512578047-dfb367046420?w=300&auto=format&fit=crop&q=80", winRate: 96.2, isMaintenance: false, isHidden: false },
  { id: "g6", name: "Lightning Roulette", category: "Live Casino", provider: "Evolution", icon: "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=300&auto=format&fit=crop&q=80", winRate: 97.3, isMaintenance: false, isHidden: false },
  { id: "g7", name: "Dragon Tiger", category: "Live Casino", provider: "Sexy Baccarat", icon: "https://images.unsplash.com/photo-1541278107931-e006523892df?w=300&auto=format&fit=crop&q=80", winRate: 96.0, isMaintenance: false, isHidden: false },
  { id: "g8", name: "Fishing War", category: "Fishing", provider: "SpadeGaming", icon: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=300&auto=format&fit=crop&q=80", winRate: 95.5, isMaintenance: false, isHidden: false },
  { id: "g9", name: "Cricket Live 2026", category: "Sports", provider: "SABA Sports", icon: "https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?w=300&auto=format&fit=crop&q=80", winRate: 94.8, isMaintenance: false, isHidden: false },
  { id: "g10", name: "Teen Patti Pro", category: "PVC", provider: "Kingmaker", icon: "https://images.unsplash.com/photo-1511193311914-0346f16efe90?w=300&auto=format&fit=crop&q=80", winRate: 96.8, isMaintenance: false, isHidden: false },
];




const DEFAULT_PAYMENTS: PaymentMethodConfig[] = [
  { id: "pm_easypaisa", name: "EasyPaisa", accountTitle: "", accountNumber: "", qrCodeUrl: "", minDeposit: 300, maxDeposit: 50000, instructions: "", isActive: true },
  { id: "pm_jazzcash", name: "JazzCash", accountTitle: "", accountNumber: "", qrCodeUrl: "", minDeposit: 300, maxDeposit: 50000, instructions: "", isActive: true },
];

// These match what the player website shows until you change them here
const DEFAULT_HOME_BANNERS: RectangularBanner[] = [
  { id: "b1", title: "Featured Promotions", imageUrl: "https://ossimg.pakvipacting.com/Pakvip/banner/Banner_20260823173234k1c5.png", targetLink: "", isActive: true },
  { id: "b2", title: "First Recharge Bonus", imageUrl: "https://ossimg.pakvipacting.com/Pakvip/banner/Banner_20260823172133g2ho.png", targetLink: "", isActive: true },
];

const DEFAULT_PROMO_BANNERS: RectangularBanner[] = [
  { id: "pb1", title: "First Deposit Bonus", imageUrl: "https://ossimg.pakvipacting.com/Pakvip/banner/Banner_20260823172133g2ho.png", targetLink: "deposit", isActive: true },
  { id: "pb2", title: "Aviator", imageUrl: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/SPRIBE/aviator_20260812174827906.png", targetLink: "", isActive: true },
  { id: "pb3", title: "Win Go", imageUrl: "https://ossimg.pakvipacting.com/Pakvip/banner/Banner_20260823173234k1c5.png", targetLink: "", isActive: true },
];

const DEFAULT_PORTRAIT_POPUPS: PortraitPopup[] = [];

const DEFAULT_GIFT_CODES: GiftCode[] = [];

type NavItem = { name: AdminSection; icon: LucideIcon; badge?: number };

const navigation: { label: string; items: NavItem[] }[] = [
  {
    label: "Workspace",
    items: [
      { name: "Dashboard", icon: LayoutDashboard },
      { name: "Users", icon: Users },
      { name: "Agents", icon: UserCheck },
      { name: "Games", icon: Gamepad2 },
    ],
  },
  {
    label: "Cashier",
    items: [
      { name: "Deposits", icon: ArrowDownToLine, badge: 2 },
      { name: "Withdrawals", icon: ArrowUpFromLine, badge: 2 },
      { name: "Payment Methods", icon: CreditCard },
    ],
  },
  {
    label: "Growth & Engagement",
    items: [
      { name: "Promotions", icon: BadgePercent },
      { name: "Gift Codes", icon: Gift },
      { name: "Bonuses & Wager", icon: Percent },
    ],
  },
  {
    label: "Support",
    items: [{ name: "Live Support", icon: Headphones }],
  },
  {
    label: "System",
    items: [{ name: "Settings", icon: Settings }],
  },
];

// Edits are saved on this device first and marked as "unpublished".
// Pressing Publish pushes every setting to the shared cloud database so all
// players (existing and new accounts) and every admin login get the same data.
// Publish is only needed for website content (banners, popups, gift codes,
// bonuses & wager, games, payment methods, agency, VIP). User, deposit and
// withdrawal actions go to the server instantly and never need Publish.
// We keep a copy of what was last published and compare it with the current
// settings, so Publish stays locked until something really changed.
const DIRTY_EVENT = "winzo-admin-dirty";
const PUBLISHED_SNAPSHOT_KEY = "winzo_admin_published_snapshot";
const PUBLISH_KEYS = [
  PAYMENT_METHODS_KEY,
  `${PROMOS_KEY}_home`,
  `${PROMOS_KEY}_promo`,
  POPUPS_KEY,
  GIFT_CODES_KEY,
  "winzo_admin_bonus_config",
  GAMES_CONFIG_KEY,
  ...AGENCY_KEYS,
  VIP_CONFIG_KEY,
];
// Compare with sorted keys: the database returns keys in its own order, which used to
// make Publish think a setting was still changed right after publishing it.
// In the games setting, "__" system entries (maintenance copy) are saved live, so skip them.
const canonValue = (key: string, value: unknown): string => stableJSON(value, key === GAMES_CONFIG_KEY);
const normJSON = (raw: string | null, key = ""): string | null => {
  if (raw == null) return null;
  try { return canonValue(key, JSON.parse(raw)); } catch { return raw; }
};
// The snapshot keeps a short fingerprint of each published setting, not a full copy.
// Full copies doubled every banner / popup / QR picture in browser storage and filled it up.
const FP = "#fp1:";
function fingerprint(text: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${FP}${text.length}:${(h2 >>> 0).toString(36)}${(h1 >>> 0).toString(36)}`;
}
/** Fingerprint of a snapshot entry (older snapshots still hold full copies). */
const snapFp = (entry: string | null | undefined, key: string): string | null => {
  if (entry == null) return null;
  if (entry.startsWith(FP)) return entry;
  return fingerprint(normJSON(entry, key) ?? entry);
};
function readSnapshot(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(PUBLISHED_SNAPSHOT_KEY) || "{}") || {}; } catch { return {}; }
}
function writeSnapshot(next: Record<string, string>) {
  const small: Record<string, string> = {};
  Object.keys(next).forEach((k) => { const f = snapFp(next[k], k); if (f) small[k] = f; });
  try { localStorage.setItem(PUBLISHED_SNAPSHOT_KEY, JSON.stringify(small)); } catch {}
}
/** Saves to browser storage; when it is full, first shrinks the old publish snapshot and tries again. */
function saveLocal(key: string, value: unknown) {
  const text = JSON.stringify(value);
  try { localStorage.setItem(key, text); return; } catch {}
  writeSnapshot(readSnapshot());
  try { localStorage.setItem(key, text); return; } catch {}
  // Still full: drop game result feeds cached on this device (they reload on their own).
  // Player bets, logins and settings are never removed.
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i) || "";
    if (/^winzo_(wingo|k3|5d|trx|moto)_(feed|blocks)_/.test(k)) localStorage.removeItem(k);
  }
  localStorage.setItem(key, text); // still full: throws, and the screen shows "Storage is full"
}
// Shrink any old full-copy snapshot as soon as the admin panel loads.
if (typeof window !== "undefined") { try { writeSnapshot(readSnapshot()); } catch {} }
/** True when this setting has edits that are not published yet. */
function isKeyChanged(key: string, snap = readSnapshot()): boolean {
  const local = normJSON(localStorage.getItem(key), key);
  if (local == null) return false;
  return fingerprint(local) !== snapFp(snap[key], key);
}
// Settings the admin really edited on this device (pressed Save in Banners, Popups,
// Gift codes, Payment, Bonus, Agency or VIP). Only these can turn the Publish button on,
// so background refreshes from the server or other tabs can never make it ask again.
const DIRTY_KEYS_KEY = "winzo_admin_dirty_keys";
function readDirty(): string[] {
  try { const v = JSON.parse(localStorage.getItem(DIRTY_KEYS_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
function writeDirty(keys: string[]) {
  try { localStorage.setItem(DIRTY_KEYS_KEY, JSON.stringify(Array.from(new Set(keys)))); } catch {}
}
/** Edited settings that still differ from what players currently see. */
function changedPublishKeys(): string[] {
  const snap = readSnapshot();
  const dirty = readDirty();
  const still = dirty.filter((k) => PUBLISH_KEYS.includes(k) && isKeyChanged(k, snap));
  if (still.length !== dirty.length) writeDirty(still); // edited back to the published value: nothing to publish
  return still;
}
const syncToCloud = (key: string, _value: any) => {
  writeDirty([...readDirty(), key]);
  window.dispatchEvent(new Event(DIRTY_EVENT));
};

async function publishAllSettings(keys: string[]): Promise<{ ok: number; failed: string[] }> {
  let ok = 0;
  const failed: string[] = [];
  if (!(await SW.ensureAdminPin("Publish changes"))) return { ok: 0, failed: ["Not published: PIN not entered"] };
  for (const key of keys) {
    const raw = localStorage.getItem(key);
    if (raw == null) continue;
    let value: any;
    try { value = JSON.parse(raw); } catch { failed.push(`${key}: saved value is damaged, edit it again`); continue; }
    if (key === GAMES_CONFIG_KEY && value && typeof value === "object" && !Array.isArray(value)) {
      // keep the live system entries (deposit / withdraw maintenance copy) instead of overwriting them
      try {
        const { data } = await (supabase as any).from("site_settings").select("value").eq("key", key).maybeSingle();
        const live = data?.value && typeof data.value === "object" && !Array.isArray(data.value) ? data.value : {};
        const merged: Record<string, any> = {};
        Object.keys(value).forEach((k) => { if (!k.startsWith("__")) merged[k] = value[k]; });
        Object.keys(live).forEach((k) => { if (k.startsWith("__")) merged[k] = live[k]; });
        value = merged;
      } catch { /* keep local value */ }
    }
    const r = await SW.adminSaveSetting(key, value);
    if (!r.ok) failed.push(`${key}: ${r.message || r.error}`);
    else ok++;
  }
  return { ok, failed };
}


// ================================================================== //
// ACTION PIN – required for manual balance changes only.               //
// Deposit and withdrawal decisions use the verified admin session.    //
// ================================================================== //
// The PIN is checked by the server. The last correct PIN is kept in memory only
// (never saved, never shown) so the server can re-check it on each money action.
let lastPin = "";
type PinRequest = { label: string; level: SW.PinLevel; resolve: (ok: boolean) => void };
let openPinDialog: ((req: PinRequest) => void) | null = null;
/** Ask the admin for the action PIN. Resolves true only when the PIN is correct. */
function requireActionPin(label: string, level: SW.PinLevel = "main"): Promise<boolean> {
  return new Promise((resolve) => {
    if (!openPinDialog) return resolve(false);
    openPinDialog({ label, level, resolve });
  });
}
/** Runs `fn` only after the correct PIN is entered. */
async function withPin(label: string, fn: (pin: string) => void) {
  if (await requireActionPin(label)) fn(lastPin);
}

// ================================================================== //
// PERMANENT ACCOUNT DELETE – removes the player and all their records //
// from the database. Staff/admin accounts can never be deleted here.  //
// ================================================================== //
const DELETE_ERRORS: Record<string, string> = {
  NOTHING_TO_DELETE: "None of these accounts can be deleted (staff accounts are protected).",
  PIN_REQUIRED: "Enter the PIN.",
  WRONG_PIN: "Wrong PIN.",
  PIN_LOCKED: "Too many wrong PINs. Try again in 10 minutes.",
  PIN_NOT_SET: "Security PIN is not set up on the server yet.",
  SERVER_NOT_READY: "Run the delete-accounts SQL in your database first.",
};
/** Asks for confirmation + PIN, then deletes the accounts forever. Resolves to the deleted phones. */
async function deleteAccountsForever(phones: string[]): Promise<string[]> {
  if (!phones.length) return [];
  const what = phones.length === 1 ? `account ${phones[0]}` : `${phones.length} accounts`;
  if (!window.confirm(`Permanently delete ${what}?\n\nBalance, bets, deposits, withdrawals and all statistics will be erased from the database. This cannot be undone.`)) return [];
  if (!(await requireActionPin(`Delete ${what} permanently`, "section"))) return [];
  const r = await SW.rpc("admin_delete_players", { p_token: SW.getAdminToken(), p_pin: lastPin, p_phones: phones });
  if (!r.ok) {
    alert(DELETE_ERRORS[r.error as string] || r.message || "Could not delete");
    return [];
  }
  const gone: string[] = ((r as any).phones as string[]) || phones;
  try {
    const stored = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}");
    gone.forEach((ph) => delete stored[ph]);
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(stored));
  } catch { /* ignore */ }
  alert(`${gone.length} account${gone.length === 1 ? "" : "s"} deleted permanently.`);
  SW.adminRefreshNow();
  return gone;
}

function ActionPinHost() {
  const [req, setReq] = useState<PinRequest | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tries, setTries] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);

  useEffect(() => {
    openPinDialog = (r) => { setReq(r); setPin(""); setError(""); };
    SW.setAdminPinPrompt(requireActionPin);
    return () => { openPinDialog = null; SW.setAdminPinPrompt(null); };
  }, []);

  if (!req) return null;

  const close = (ok: boolean) => { req.resolve(ok); setReq(null); setPin(""); setError(""); };
  const submit = async () => {
    if (Date.now() < lockedUntil) {
      setError(`Too many wrong attempts. Try again in ${Math.ceil((lockedUntil - Date.now()) / 1000)}s.`);
      return;
    }
    if (!pin) return setError("Enter the PIN.");
    setBusy(true);
    const r = req.level === "section" ? await SW.adminCheckSectionPin(pin) : await SW.adminCheckPin(pin);
    setBusy(false);
    if (r.ok) { lastPin = pin; setTries(0); close(true); return; }
    if (r.error === "PIN_LOCKED" || r.error === "PIN_NOT_SET" || r.error === "NOT_ADMIN" || r.error === "SESSION_EXPIRED" || r.error === "NETWORK" || r.error === "SERVER_NOT_READY") {
      setPin("");
      setError(r.message || "Could not check the PIN");
      return;
    }
    const n = tries + 1;
    setTries(n);
    setPin("");
    if (n >= 5) { setLockedUntil(Date.now() + 60_000); setTries(0); setError("Too many wrong attempts. Locked for 60 seconds."); }
    else setError(`Wrong PIN. ${5 - n} attempt${5 - n === 1 ? "" : "s"} left.`);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#11182a] border border-[#263047] rounded-2xl max-w-sm w-full p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-white text-base flex items-center gap-2"><Lock className="w-5 h-5 text-[#21d9cc]" /> {req.level === "section" ? "Section PIN required" : "Security PIN required"}</h3>
          <button onClick={() => close(false)} className="text-[#8290aa] hover:text-white"><X className="w-5 h-5" /></button>
        </div>
        <p className="mt-1.5 text-xs text-[#8290aa]">{req.level === "section" ? "Enter the Users / Agents / Deposits PIN to confirm" : "Enter your admin PIN to confirm"}: <span className="text-white font-semibold">{req.label}</span></p>
        <input
          autoFocus
          type="password"
          inputMode="numeric"
          autoComplete="off"
          value={pin}
          onChange={(e) => { setPin(e.target.value.replace(/\D/g, "").slice(0, 12)); setError(""); }}
          onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
          placeholder="••••••••"
          className="mt-4 w-full bg-[#17223b] border border-[#263047] rounded-xl px-3 py-2.5 text-center tracking-[0.4em] text-lg text-white focus:outline-none focus:border-[#21d9cc]"
        />
        {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}
        <div className="mt-4 flex gap-2">
          <button onClick={() => close(false)} className="flex-1 py-2.5 rounded-xl border border-[#263047] text-sm text-[#8290aa] hover:text-white">Cancel</button>
          <button onClick={submit} disabled={busy} className="flex-1 py-2.5 rounded-xl bg-[#21d9cc] text-[#0b1020] text-sm font-bold disabled:opacity-60">{busy ? "Checking…" : "Confirm"}</button>
        </div>
      </div>
    </div>
  );
}

export default function AdminApp() {
  // "checking" until the server confirms the signed-in account is an admin
  const [authState, setAuthState] = useState<"checking" | "admin" | "denied">("checking");
  const isAdminAuth = authState === "admin";
  const [activeSection, setActiveSectionRaw] = useState<AdminSection>("Dashboard");
  // Deposits & Withdrawals pages open directly (no PIN needed to view them)
  const setActiveSection = (s: AdminSection) => {
    setActiveSectionRaw(s);
  };
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const supportBadge = useLiveSupportBadge();
  const [changedCount, setChangedCount] = useState(0);
  const hasUnpublished = changedCount > 0;
  const [publishState, setPublishState] = useState<"idle" | "publishing" | "done" | "error">("idle");
  const [publishMsg, setPublishMsg] = useState("");

  useEffect(() => {
    try { localStorage.removeItem("winzo_admin_unpublished"); } catch {}
    const mark = () => {
      const n = changedPublishKeys().length;
      setChangedCount(n);
      if (n > 0) { setPublishState("idle"); setPublishMsg(""); }
    };
    mark();
    window.addEventListener(DIRTY_EVENT, mark);
    window.addEventListener("winzo-games-config", mark);
    const warn = (e: BeforeUnloadEvent) => {
      if (changedPublishKeys().length > 0) { e.preventDefault(); e.returnValue = ""; }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener(DIRTY_EVENT, mark);
      window.removeEventListener("winzo-games-config", mark);
      window.removeEventListener("beforeunload", warn);
    };
  }, []);

  const handlePublish = async () => {
    if (publishState === "publishing") return;
    const keys = changedPublishKeys();
    if (!keys.length) { setChangedCount(0); return; }
    setPublishState("publishing");
    setPublishMsg("");
    try {
      const { ok, failed } = await publishAllSettings(keys);
      // remember what is now live, so unchanged settings stay locked
      const snap = readSnapshot();
      const failedKeys = failed.map((f) => f.split(":")[0]);
      keys.forEach((k) => {
        if (failedKeys.includes(k)) return;
        const v = normJSON(localStorage.getItem(k), k);
        if (v != null) snap[k] = v;
      });
      writeSnapshot(snap);
      // published settings are no longer waiting
      writeDirty(readDirty().filter((k) => failedKeys.includes(k) || !keys.includes(k)));
      setChangedCount(changedPublishKeys().length);
      if (failed.length) {
        setPublishState("error");
        setPublishMsg(`Publish failed for ${failed.length} setting(s): ${failed.join(" | ")}`);
      } else {
        setPublishState("done");
        setPublishMsg(`Published ${ok} changed setting${ok === 1 ? "" : "s"} to all users at ${new Date().toLocaleTimeString()}`);
        setTimeout(() => setPublishState((s) => (s === "done" ? "idle" : s)), 4000);
      }
    } catch (err: any) {
      setPublishState("error");
      setPublishMsg("Publish failed: " + (err?.message || "network error"));
    }
  };

  // Core Persistent State
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [deposits, setDeposits] = useState<DepositOrder[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalOrder[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodConfig[]>([]);
  const [games, setGames] = useState<GameItem[]>([]);
  const [homeBanners, setHomeBanners] = useState<RectangularBanner[]>(DEFAULT_HOME_BANNERS);
  const [promoBanners, setPromoBanners] = useState<RectangularBanner[]>(DEFAULT_PROMO_BANNERS);
  const [portraitPopups, setPortraitPopups] = useState<PortraitPopup[]>(DEFAULT_PORTRAIT_POPUPS);
  const [giftCodes, setGiftCodes] = useState<GiftCode[]>([]);

  // Modals & Controls State
  const [selectedUser, setSelectedUser] = useState<UserAccount | null>(null);
  const [balanceModal, setBalanceModal] = useState<{ user: UserAccount; type: "add" | "deduct" } | null>(null);
  const [balanceAmount, setBalanceAmount] = useState("");
  const [balanceReason, setBalanceReason] = useState("");
  const [proofModalUrl, setProofModalUrl] = useState<string | null>(null);
  const [qrModalMethod, setQrModalMethod] = useState<PaymentMethodConfig | null>(null);
  const [qrInputUrl, setQrInputUrl] = useState("");
  const [qrSecurityPin, setQrSecurityPin] = useState("");
  const [qrPinError, setQrPinError] = useState("");
  const [editingGame, setEditingGame] = useState<GameItem | null>(null);
  const [gameModalName, setGameModalName] = useState("");
  const [gameModalIcon, setGameModalIcon] = useState("");
  const [createGiftModal, setCreateGiftModal] = useState(false);
  const [testPopupIndex, setTestPopupIndex] = useState<number | null>(null);
  const [previewScreenshot, setPreviewScreenshot] = useState<string | null>(null);

  // Initialize from LocalStorage or Defaults
  // Admin access is checked by the server (the account must be marked admin there)
  // No login form: the panel opens only for a player account that is signed in and marked admin.
  useEffect(() => {
    (async () => {
      try {
        const playerToken = SW.getToken();
        if (!playerToken) { SW.adminLogout(); setAuthState("denied"); return; }
        // 1) the signed-in account itself must be marked admin on the server
        const me = await SW.rpc("player_me", { p_token: playerToken }, true);
        if (!me.ok || !(me as any).player?.is_admin) { SW.adminLogout(); setAuthState("denied"); return; }
        // 2) and the server must accept it as a live admin session
        SW.setAdminToken(playerToken);
        if (await SW.adminSession()) { setAuthState("admin"); return; }
        SW.adminLogout();
        setAuthState("denied");
      } catch {
        SW.adminLogout();
        setAuthState("denied");
      }
    })();
  }, []);

  // Live data from the server: users, deposits and withdrawals refresh every 4 seconds
  const loadLive = async () => {
    const [pl, deps, wds] = await Promise.all([SW.adminPlayers(), SW.adminDeposits(), SW.adminWithdrawals()]);
    // Staff = accounts that can open this admin panel (the current admin account included)
    const staff = new Set((pl || []).filter((p) => p.is_admin).map((p) => p.phone));
    if (pl) publishNotes(notesFromPlayers(pl));
    if (pl) setUsers(pl.map((p) => ({
      phone: p.phone, uid: p.uid, balance: p.balance, totalDeposit: p.total_deposit, totalWithdraw: p.total_withdraw,
      vipLevel: p.vip, registeredAt: p.created_at ? new Date(p.created_at).toISOString().slice(0, 16).replace("T", " ") : "-",
      isSuspended: p.suspended, depositRestricted: p.deposit_restricted, withdrawRestricted: p.withdraw_restricted,
      notes: splitNotes(p.notes || "").text || (p.is_admin ? "Staff" : ""), isStaff: !!p.is_admin, depositCount: p.deposit_count, wagerRequired: p.wager_required,
      wagerDone: p.wager_done, wagerTag: splitNotes(p.notes || "").note.w, riskCount: p.risk_count, risks: p.risks || [],
      wagerLog: (p.wager_log || []).map((l) => ({ ...l, amount: Number(l.amount) })),
    })));
    const stamp = (iso: string) => (iso ? new Date(iso).toLocaleString("en-GB", { hour12: false }).replace(",", "") : "-");
    if (deps) setDeposits(deps.map((d: any) => ({
      id: d.id, userId: d.uid, userPhone: d.phone, method: d.method === "jazzcash" ? "JazzCash" : d.method === "easypaisa" ? "EasyPaisa" : d.method,
      senderAccountTitle: "", senderAccountNumber: d.sender, trxId: d.trx, amount: Number(d.amount), screenshotUrl: d.proof || "",
      status: d.status, createdAt: stamp(d.created_at), rejectionReason: d.reason || undefined,
    // staff deposits are only kept while pending, never in Completed / Rejected
    })).filter((d: any) => !staff.has(d.userPhone) || d.status === "Pending") as DepositOrder[]);
    if (wds) setWithdrawals(wds.map((w: any) => ({
      id: w.id, userId: w.uid, userPhone: w.phone, method: w.method === "jazzcash" ? "JazzCash" : "EasyPaisa",
      accountTitle: w.account_name, accountNumber: w.account_number, amount: Number(w.amount), status: w.status,
      createdAt: stamp(w.created_at), rejectionReason: w.reason || undefined, crossBetWarning: !!w.risk_flag,
      riskIncidents: w.risks || [], wagerAdded: Number(w.wager_added) || 0, wagerReason: w.reason || undefined,
    // staff withdrawals are only kept while pending, never in Approved / Rejected
    })).filter((w: any) => !staff.has(w.userPhone) || w.status === "Pending") as WithdrawalOrder[]);
  };
  useEffect(() => {
    if (!isAdminAuth) return;
    const stop = SW.poll(() => { loadLive(); }, 4000);
    const now = () => { loadLive(); };
    window.addEventListener(SW.ADMIN_REFRESH_EVENT, now);
    return () => { stop(); window.removeEventListener(SW.ADMIN_REFRESH_EVENT, now); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminAuth]);

  useEffect(() => {
    try {
      // users, deposits and withdrawals now come from the server (see loadLive)

      const storedPM = localStorage.getItem(PAYMENT_METHODS_KEY);
      const pmList: PaymentMethodConfig[] = storedPM ? JSON.parse(storedPM) : DEFAULT_PAYMENTS;
      setPaymentMethods(pmList.map((pm) => (pm.qrCodeUrl.includes("api.qrserver.com") ? { ...pm, qrCodeUrl: "" } : pm)));

      const storedHomeBanners = localStorage.getItem(`${PROMOS_KEY}_home`);
      setHomeBanners(storedHomeBanners ? JSON.parse(storedHomeBanners) : DEFAULT_HOME_BANNERS);

      const storedPromoBanners = localStorage.getItem(`${PROMOS_KEY}_promo`);
      setPromoBanners(storedPromoBanners ? JSON.parse(storedPromoBanners) : DEFAULT_PROMO_BANNERS);

      const storedPopups = localStorage.getItem(POPUPS_KEY);
      setPortraitPopups(storedPopups ? stripDemo(JSON.parse(storedPopups)) : DEFAULT_PORTRAIT_POPUPS);

      const storedGiftCodes = localStorage.getItem(GIFT_CODES_KEY);
      setGiftCodes(storedGiftCodes ? stripDemo(JSON.parse(storedGiftCodes)) : DEFAULT_GIFT_CODES);

      // Load latest synced settings from Cloud
      (supabase as any)
        .from("site_settings")
        .select("*")
        .then(({ data }: any) => {
          if (data && Array.isArray(data)) {
            const prevSnap = readSnapshot();
            const nextSnap = { ...prevSnap };
            // a setting with unpublished edits on this device keeps those edits
            const dirtyNow = readDirty();
            const keepLocal = (key: string) => dirtyNow.includes(key) && isKeyChanged(key, prevSnap);
            data = data.filter((row: any) => {
              if (!PUBLISH_KEYS.includes(row.key)) return true;
              const live = canonValue(row.key, row.value);
              nextSnap[row.key] = live;
              return !keepLocal(row.key);
            });
            writeSnapshot(nextSnap);
            data.forEach((row: any) => {
              if (AGENCY_KEYS.includes(row.key) || row.key === VIP_CONFIG_KEY) {
                try { localStorage.setItem(row.key, JSON.stringify(row.value)); } catch {}
              }
              if (row.key === "winzo_admin_bonus_config" || row.key === GAMES_CONFIG_KEY) {
                try { localStorage.setItem(row.key, JSON.stringify(row.value)); } catch {}
                window.dispatchEvent(new Event("winzo-games-config"));
              }
              if (row.key === `${PROMOS_KEY}_home` && Array.isArray(row.value)) {
                setHomeBanners(row.value);
                localStorage.setItem(`${PROMOS_KEY}_home`, JSON.stringify(row.value));
              }
              if (row.key === `${PROMOS_KEY}_promo` && Array.isArray(row.value)) {
                setPromoBanners(row.value);
                localStorage.setItem(`${PROMOS_KEY}_promo`, JSON.stringify(row.value));
              }
              if (row.key === POPUPS_KEY && Array.isArray(row.value)) {
                setPortraitPopups(row.value);
                localStorage.setItem(POPUPS_KEY, JSON.stringify(row.value));
              }
              if (row.key === PAYMENT_METHODS_KEY && Array.isArray(row.value)) {
                setPaymentMethods(row.value);
                localStorage.setItem(PAYMENT_METHODS_KEY, JSON.stringify(row.value));
              }
              if (row.key === GIFT_CODES_KEY && Array.isArray(row.value)) {
                setGiftCodes(row.value);
                localStorage.setItem(GIFT_CODES_KEY, JSON.stringify(row.value));
              }
            });
            window.dispatchEvent(new Event(DIRTY_EVENT));
          }
        });
    } catch (e) {
      console.error("Initialization error:", e);
    }
  }, []);

  // Save changes helpers
  const saveUsers = (updated: UserAccount[]) => {
    setUsers(updated);
    try {
      const stored = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}");
      updated.forEach((u) => {
        stored[u.phone] = {
          ...stored[u.phone],
          balance: u.balance,
          totalDeposit: u.totalDeposit,
          totalWithdraw: u.totalWithdraw,
          vip: u.vipLevel,
          isSuspended: u.isSuspended,
          depositRestricted: u.depositRestricted,
          withdrawRestricted: u.withdrawRestricted,
          notes: u.notes,
        };
      });
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(stored));
    } catch {}
  };

  const saveDeposits = (updated: DepositOrder[]) => {
    setDeposits(updated);
    localStorage.setItem(DEPOSITS_KEY, JSON.stringify(updated));
    try {
      const status = new Map(updated.map((d) => [d.id, d.status === "Pending" ? "Processing" : d.status]));
      const player = JSON.parse(localStorage.getItem("winzo_deposit_orders") || "[]");
      localStorage.setItem("winzo_deposit_orders", JSON.stringify(player.map((o: any) => (status.has(o.orderNo) ? { ...o, status: status.get(o.orderNo) } : o))));
    } catch {}
  };

  const saveWithdrawals = (updated: WithdrawalOrder[]) => {
    setWithdrawals(updated);
    localStorage.setItem(WITHDRAWALS_KEY, JSON.stringify(updated));
    try {
      updated.forEach((w) => {
        const key = `winzo_withdraw_orders_${w.userId}`;
        const player = JSON.parse(localStorage.getItem(key) || "null");
        if (!Array.isArray(player)) return;
        const st = w.status === "Approved" ? "Completed" : w.status === "Pending" ? "Processing" : "Rejected";
        localStorage.setItem(key, JSON.stringify(player.map((o: any) => (o.orderNo === w.id ? { ...o, status: st } : o))));
      });
    } catch {}
  };

  const savePaymentMethods = (updated: PaymentMethodConfig[]) => {
    saveLocal(PAYMENT_METHODS_KEY, updated); // throws when storage is full, so nothing changes on screen
    setPaymentMethods(updated);
    syncToCloud(PAYMENT_METHODS_KEY, updated);
  };

  const saveHomeBanners = (updated: RectangularBanner[]) => {
    setHomeBanners(updated);
    saveLocal(`${PROMOS_KEY}_home`, updated);
    syncToCloud(`${PROMOS_KEY}_home`, updated);
  };

  const savePromoBanners = (updated: RectangularBanner[]) => {
    setPromoBanners(updated);
    saveLocal(`${PROMOS_KEY}_promo`, updated);
    syncToCloud(`${PROMOS_KEY}_promo`, updated);
  };

  const savePortraitPopups = (updated: PortraitPopup[]) => {
    setPortraitPopups(updated);
    saveLocal(POPUPS_KEY, updated);
    syncToCloud(POPUPS_KEY, updated);
  };

  const saveGiftCodes = (updated: GiftCode[]) => {
    setGiftCodes(updated);
    saveLocal(GIFT_CODES_KEY, updated);
    syncToCloud(GIFT_CODES_KEY, updated);
  };

  // Not an admin (or not signed in): show nothing at all
  if (!isAdminAuth) {
    return <div className="min-h-screen bg-black" />;
  }

  const pendingDepositsCount = deposits.filter((d) => d.status === "Pending").length;
  const pendingWithdrawalsCount = withdrawals.filter((w) => w.status === "Pending").length;

  return (
    <div className="admin-layout">
      <ActionPinHost />
      {sidebarOpen && <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}

      {/* Sidebar */}
      <aside className={`admin-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="admin-brand">
          <div className="brand-icon">WP</div>
          <div>
            <h2>NOVAPLAY</h2>
            <span>OPERATOR CONSOLE</span>
          </div>
        </div>

        <div className="nav-groups">
          {navigation.map((group) => (
            <div className="nav-group" key={group.label}>
              <span className="group-label">{group.label}</span>
              {group.items.map((item) => {
                const badgeCount =
                  item.name === "Deposits" ? pendingDepositsCount : item.name === "Withdrawals" ? pendingWithdrawalsCount : item.name === "Live Support" ? supportBadge : 0;
                return (
                  <button
                    key={item.name}
                    className={`nav-item ${activeSection === item.name ? "active" : ""}`}
                    onClick={() => {
                      setActiveSection(item.name);
                      setSidebarOpen(false);
                    }}
                  >
                    <item.icon className="nav-icon" />
                    <span>{item.name}</span>
                    {badgeCount > 0 && (
                      <span className="ml-auto bg-amber-500/20 text-amber-400 text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-amber-500/30">
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="sidebar-foot">
          <div className="admin-avatar">AD</div>
          <div className="sidebar-user">
            <strong>03457795157</strong>
            <span>Super Admin</span>
          </div>
          <button
            onClick={() => { SW.adminLogout(); window.location.href = "/"; }}
            className="p-1.5 text-[#8290aa] hover:text-red-400 rounded-lg hover:bg-white/5 ml-auto"
            title="Log out of admin"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="admin-main">
        <header className="admin-topbar">
          <button className="menu-btn" onClick={() => setSidebarOpen(true)}>
            <Menu className="w-5 h-5" />
          </button>
          <div className="topbar-title">
            <span>Admin</span> / <strong>{activeSection}</strong>
          </div>
          <div className="topbar-actions">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-full font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Live Server Online
            </span>
            <Link to="/$" params={{ _splat: "" }} className="topbar-site-link">
              <ExternalLink className="w-3.5 h-3.5" /> Player Website
            </Link>
            <button
              onClick={handlePublish}
              disabled={publishState === "publishing" || (!hasUnpublished && publishState !== "done")}
              title={hasUnpublished ? "Send your content changes to every user's website" : "Nothing to publish. Edit banners, popups, gift codes, bonuses & wager, games, payment, agency or VIP settings first."}
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-lg transition disabled:cursor-not-allowed ${
                publishState === "done"
                  ? "bg-emerald-500 text-white"
                  : hasUnpublished
                    ? "bg-amber-400 text-black hover:bg-amber-300 animate-pulse"
                    : "bg-slate-600/60 text-slate-300 opacity-70"
              }`}
            >
              {publishState === "publishing" ? "Publishing..." : publishState === "done" ? "Published ✓" : hasUnpublished ? `Publish changes (${changedCount})` : "🔒 Nothing to publish"}
            </button>
          </div>
        </header>
        {(hasUnpublished || publishMsg) && (
          <div
            className={`mx-4 mt-3 px-4 py-2.5 rounded-lg text-xs font-medium border flex items-center justify-between gap-3 ${
              publishState === "error"
                ? "bg-red-500/10 border-red-500/40 text-red-300"
                : publishState === "done"
                  ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-300"
                  : "bg-amber-500/10 border-amber-500/40 text-amber-300"
            }`}
          >
            <span>
              {publishMsg || "You have unpublished changes. Users won't see them until you press Publish."}
            </span>
            {hasUnpublished && publishState !== "publishing" && (
              <button onClick={handlePublish} className="shrink-0 bg-amber-400 text-black font-bold px-3 py-1 rounded-md hover:bg-amber-300">
                Publish now
              </button>
            )}
          </div>
        )}

        <main className="admin-content">
          {activeSection === "Dashboard" && (
            <DashboardView
              users={users}
              deposits={deposits}
              withdrawals={withdrawals}
              onNavigate={(s) => setActiveSection(s)}
            />
          )}

          {activeSection === "Users" && (
            <UsersView
              users={users}
              onSelectUser={(u) => setSelectedUser(u)}
              onDeleted={(gone) => setUsers((prev) => prev.filter((u) => !gone.includes(u.phone)))}
            />
          )}

          {activeSection === "Agents" && <AgentsView />}

          {activeSection === "Games" && (
            <GamesManager />
          )}

          {activeSection === "Deposits" && (
            <DepositsManagerView
              deposits={deposits}
              users={users}
              onSaveDeposits={saveDeposits}
              onSaveUsers={saveUsers}
              onViewScreenshot={(url) => setPreviewScreenshot(url)}
            />
          )}

          {activeSection === "Withdrawals" && (
            <WithdrawalsManagerView
              withdrawals={withdrawals}
              users={users}
              onSaveWithdrawals={saveWithdrawals}
              onSaveUsers={saveUsers}
            />
          )}

          {activeSection === "Payment Methods" && (
            <PaymentMethodsView
              paymentMethods={paymentMethods}
              onSavePaymentMethods={savePaymentMethods}
            />
          )}

          {activeSection === "Promotions" && (
            <PromotionsView
              homeBanners={homeBanners}
              promoBanners={promoBanners}
              portraitPopups={portraitPopups}
              onSaveHomeBanners={saveHomeBanners}
              onSavePromoBanners={savePromoBanners}
              onSavePortraitPopups={savePortraitPopups}
              onTestPopups={() => setTestPopupIndex(0)}
            />
          )}

          {activeSection === "Gift Codes" && (
            <GiftCodesView
              giftCodes={giftCodes}
              onSaveGiftCodes={saveGiftCodes}
            />
          )}

          {activeSection === "Bonuses & Wager" && (
            <div className="space-y-4">
              <BonusWagerView users={users} />
              <AgencySettings onSaved={syncToCloud} />
              <VipSettings onSaved={syncToCloud} />
            </div>
          )}

          {activeSection === "Live Support" && <LiveSupportView />}
          {activeSection === "Settings" && <SettingsView />}
        </main>
      </div>

      {/* User Details Drawer Modal */}
      {selectedUser && (
        <UserDetailModal
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
          onDelete={async () => {
            const gone = await deleteAccountsForever([selectedUser.phone]);
            if (!gone.length) return;
            setUsers((prev) => prev.filter((u) => !gone.includes(u.phone)));
            setSelectedUser(null);
          }}
          onSave={async (updatedUser) => {
            // keep the hidden nickname / base tag that lives with the operator notes
            const fresh = await SW.adminPlayers();
            const cur = fresh?.find((x) => x.phone === updatedUser.phone);
            const keepTag = cur ? splitNotes(cur.notes || "").note : (notesCache[String(updatedUser.uid)] || {});
            const r = await SW.adminUpdatePlayer(updatedUser.phone, {
              suspended: !!updatedUser.isSuspended,
              depositRestricted: !!updatedUser.depositRestricted,
              withdrawRestricted: !!updatedUser.withdrawRestricted,
              notes: joinNotes(updatedUser.notes || "", keepTag),
            });
            if (!r.ok) { alert(r.message || "Could not save"); return; }
            setSelectedUser(null);
            SW.adminRefreshNow();
          }}
        />
      )}

      {/* Screenshot Proof Fullscreen Modal */}
      {previewScreenshot && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#11182a] border border-[#263047] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-[#263047] flex items-center justify-between">
              <span className="font-bold text-sm text-white flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#21d9cc]" /> Payment Receipt Proof
              </span>
              <button onClick={() => setPreviewScreenshot(null)} className="text-[#8290aa] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-center bg-black/40 min-h-[300px]">
              <img src={previewScreenshot} alt="Payment Receipt" className="max-h-[500px] rounded-lg object-contain" />
            </div>
            <div className="p-3 bg-[#0d1424] flex justify-end">
              <Button onClick={() => setPreviewScreenshot(null)} className="bg-[#1e2a44] hover:bg-[#263758] text-xs text-white">
                Close Viewer
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Portrait Popups Simulation Modal */}
      {testPopupIndex !== null && portraitPopups.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative max-w-xs w-full bg-[#11182a] rounded-2xl overflow-hidden border border-amber-500/30 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="absolute top-2 right-2 z-10">
              <button
                onClick={() => {
                  if (testPopupIndex < portraitPopups.length - 1) {
                    setTestPopupIndex(testPopupIndex + 1);
                  } else {
                    setTestPopupIndex(null);
                  }
                }}
                className="w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/90 border border-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative aspect-[3/4] w-full bg-slate-900">
              <img
                src={portraitPopups[testPopupIndex]?.imageUrl}
                alt={portraitPopups[testPopupIndex]?.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black via-black/70 to-transparent p-4 text-center">
                <h4 className="text-white font-bold text-sm mb-1">{portraitPopups[testPopupIndex]?.title}</h4>
                <p className="text-[10px] text-amber-300 font-medium">
                  Popup {testPopupIndex + 1} of {portraitPopups.length}
                </p>
              </div>
            </div>

            <div className="p-3 bg-[#0d1424] flex items-center justify-between text-xs text-[#8290aa]">
              <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                <input type="checkbox" className="rounded bg-[#17223b] border-[#263047]" />
                Don't show again today
              </label>
              <button
                onClick={() => {
                  if (testPopupIndex < portraitPopups.length - 1) {
                    setTestPopupIndex(testPopupIndex + 1);
                  } else {
                    setTestPopupIndex(null);
                  }
                }}
                className="text-[11px] text-[#21d9cc] font-semibold hover:underline"
              >
                {testPopupIndex < portraitPopups.length - 1 ? "Next Popup →" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// 1. DASHBOARD VIEW
// -------------------------------------------------------------
// ================================================================== //
// DASHBOARD NUMBERS EDITOR – the admin can set any dashboard number   //
// (or all of them to 0). We save the difference from the real number, //
// so new deposits, users etc. keep counting up from the chosen value.  //
// "Today" numbers go back to the real count at midnight.               //
// ================================================================== //
const STATS_ADJUST_KEY = "winzo_admin_dashboard_adjust";
type StatKey = "depToday" | "depTodayCount" | "wdToday" | "wdTodayCount" | "depAll" | "wdAll" | "users" | "newUsersToday" | "balances" | "bets" | "payouts";
const STAT_FIELDS: { key: StatKey; label: string; money: boolean; today?: boolean }[] = [
  { key: "depToday", label: "Deposits today (Rs)", money: true, today: true },
  { key: "depTodayCount", label: "Deposits approved today (count)", money: false, today: true },
  { key: "wdToday", label: "Withdrawals today (Rs)", money: true, today: true },
  { key: "wdTodayCount", label: "Withdrawals paid today (count)", money: false, today: true },
  { key: "depAll", label: "Total deposits, all time (Rs)", money: true },
  { key: "wdAll", label: "Total withdrawals, all time (Rs)", money: true },
  { key: "users", label: "Registered users", money: false },
  { key: "newUsersToday", label: "New users today", money: false, today: true },
  { key: "balances", label: "Player balances (Rs)", money: true },
  { key: "bets", label: "Total bets (Rs)", money: true },
  { key: "payouts", label: "Total payouts (Rs)", money: true },
];
type StatsAdjust = { day: string; adj: Partial<Record<StatKey, number>> };
function readStatsAdjust(): StatsAdjust {
  try {
    const v = JSON.parse(localStorage.getItem(STATS_ADJUST_KEY) || "null");
    if (v && typeof v === "object" && v.adj) return v as StatsAdjust;
  } catch {}
  return { day: "", adj: {} };
}
// Saved in the database through admin-only functions (see dashboard-stats.sql),
// so players can never read or change these numbers.
async function saveStatsAdjust(v: StatsAdjust, pin: string): Promise<boolean> {
  try { localStorage.setItem(STATS_ADJUST_KEY, JSON.stringify(v)); } catch {}
  const r = await SW.rpc("admin_set_stats_adjust", { p_token: SW.getAdminToken(), p_pin: pin, p_value: v });
  return !!r.ok;
}

function StatsEditor({ real, shown, onClose, onSaved }: {
  real: Record<StatKey, number>;
  shown: Record<StatKey, number>;
  onClose: () => void;
  onSaved: (v: StatsAdjust) => void;
}) {
  const [vals, setVals] = useState<Record<StatKey, string>>(() => {
    const o = {} as Record<StatKey, string>;
    STAT_FIELDS.forEach((f) => { o[f.key] = String(shown[f.key]); });
    return o;
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const setAll = (fn: (k: StatKey) => number) => {
    const o = {} as Record<StatKey, string>;
    STAT_FIELDS.forEach((f) => { o[f.key] = String(fn(f.key)); });
    setVals(o);
  };
  const save = async () => {
    setErr("");
    if (!(await requireActionPin("Change dashboard statistics"))) return;
    setBusy(true);
    const pad = (n: number) => String(n).padStart(2, "0");
    const d = new Date();
    const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const adj: Partial<Record<StatKey, number>> = {};
    STAT_FIELDS.forEach((f) => {
      const n = Math.max(0, Number(String(vals[f.key]).replace(/[^\d.]/g, "")) || 0);
      const diff = n - real[f.key];
      if (diff !== 0) adj[f.key] = diff;
    });
    const next: StatsAdjust = { day, adj };
    const ok = await saveStatsAdjust(next, lastPin);
    setBusy(false);
    onSaved(next);
    if (!ok) setErr("Saved on this device only. Run dashboard-stats.sql in your database once so every admin device shows the same numbers.");
    else onClose();
  };
  return (
    <div className="fixed inset-0 z-[200] bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#111a2e] border border-[#263047] rounded-2xl p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white">Edit dashboard statistics</h3>
          <button onClick={onClose} className="text-[#8290aa] hover:text-white"><X className="w-5 h-5" /></button>
        </div>
        <p className="text-xs text-[#8290aa]">These numbers only change what the dashboard shows. Player balances, deposits and withdrawals in the database are not touched. New activity keeps adding on top of the numbers you set. "Today" numbers go back to real at 12 AM.</p>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setAll(() => 0)} className="text-xs font-bold px-3 py-2 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30">Set all to 0</button>
          <button onClick={() => setAll((k) => real[k])} className="text-xs font-bold px-3 py-2 rounded-lg bg-[#17223b] text-white border border-[#263047] hover:bg-[#1f2d4e]">Use real numbers</button>
        </div>
        <div className="space-y-2">
          {STAT_FIELDS.map((f) => (
            <div key={f.key} className="flex items-center justify-between gap-3 p-2.5 bg-[#17223b] rounded-lg border border-[#263047]">
              <div>
                <div className="text-xs font-semibold text-white">{f.label}</div>
                <div className="text-[10px] text-[#8290aa]">Real: {f.money ? `Rs ${real[f.key].toLocaleString()}` : real[f.key]}</div>
              </div>
              <input
                inputMode="decimal"
                value={vals[f.key]}
                onChange={(e) => setVals((v) => ({ ...v, [f.key]: e.target.value }))}
                className="w-36 bg-[#0c1424] border border-[#263047] rounded-md px-2 py-1.5 text-sm text-white text-right"
              />
            </div>
          ))}
        </div>
        {err && <div className="text-xs text-red-400">{err}</div>}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="text-xs font-bold px-4 py-2 rounded-lg bg-[#17223b] text-white border border-[#263047]">Cancel</button>
          <button onClick={save} disabled={busy} className="text-xs font-bold px-4 py-2 rounded-lg bg-amber-400 text-black hover:bg-amber-300 disabled:opacity-60">{busy ? "Saving..." : "Save (PIN)"}</button>
        </div>
      </div>
    </div>
  );
}

function DashboardView({
  users: allUsers,
  deposits: allDeposits,
  withdrawals: allWithdrawals,
  onNavigate,
}: {
  users: UserAccount[];
  deposits: DepositOrder[];
  withdrawals: WithdrawalOrder[];
  onNavigate: (s: AdminSection) => void;
}) {
  // Staff accounts (admin panel accounts) are left out of every number on the dashboard
  const staffPhones = new Set(allUsers.filter((u) => u.isStaff).map((u) => u.phone));
  const users = allUsers.filter((u) => !u.isStaff);
  const deposits = allDeposits.filter((d) => !staffPhones.has(d.userPhone));
  const withdrawals = allWithdrawals.filter((w) => !staffPhones.has(w.userPhone));
  // Real numbers only, worked out from the orders and accounts saved on this site
  const pad = (n: number) => String(n).padStart(2, "0");
  const d0 = new Date();
  const today = `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}`;
  const isToday = (t: string) => (t || "").startsWith(today);

  const completedDeposits = deposits.filter((d) => d.status === "Completed");
  const approvedWithdrawals = withdrawals.filter((w) => w.status === "Approved");
  const depToday = completedDeposits.filter((d) => isToday(d.createdAt));
  const wdToday = approvedWithdrawals.filter((w) => isToday(w.createdAt));
  const totalDepositToday = depToday.reduce((a, d) => a + d.amount, 0);
  const totalWithdrawToday = wdToday.reduce((a, w) => a + w.amount, 0);
  const totalDepositAll = completedDeposits.reduce((a, d) => a + d.amount, 0);
  const totalWithdrawAll = approvedWithdrawals.reduce((a, w) => a + w.amount, 0);
  const netRevenue = totalDepositAll - totalWithdrawAll;
  const newUsersToday = users.filter((u) => isToday(u.registeredAt)).length;
  const totalBalance = users.reduce((a, u) => a + (u.balance || 0), 0);

  const pendingDeposits = deposits.filter((d) => d.status === "Pending").length;
  const pendingWithdrawals = withdrawals.filter((w) => w.status === "Pending").length;

  // admin-chosen numbers (see StatsEditor)
  const [statsAdj, setStatsAdj] = useState<StatsAdjust>(() => readStatsAdjust());
  const [editStats, setEditStats] = useState(false);
  useEffect(() => {
    SW.rpc("admin_get_stats_adjust", { p_token: SW.getAdminToken() }, true).then((r: any) => {
      const v = r?.ok ? r.value : null;
      if (v && v.adj) {
        setStatsAdj(v);
        try { localStorage.setItem(STATS_ADJUST_KEY, JSON.stringify(v)); } catch {}
      }
    });
  }, []);
  const real: Record<StatKey, number> = {
    depToday: totalDepositToday, depTodayCount: depToday.length,
    wdToday: totalWithdrawToday, wdTodayCount: wdToday.length,
    depAll: totalDepositAll, wdAll: totalWithdrawAll,
    users: users.length, newUsersToday, balances: totalBalance, bets: 0, payouts: 0,
  };
  const shown = {} as Record<StatKey, number>;
  STAT_FIELDS.forEach((f) => {
    const a = f.today && statsAdj.day !== today ? 0 : statsAdj.adj[f.key] || 0;
    shown[f.key] = Math.max(0, Math.round((real[f.key] + a) * 100) / 100);
  });
  const netShown = shown.depAll - shown.wdAll;
  const edited = STAT_FIELDS.some((f) => shown[f.key] !== real[f.key]);

  const activity = [
    ...deposits.map((d) => ({ id: d.id, time: d.createdAt, kind: "dep" as const, status: d.status, phone: d.userPhone, amount: d.amount })),
    ...withdrawals.map((w) => ({ id: w.id, time: w.createdAt, kind: "wd" as const, status: w.status, phone: w.userPhone, amount: w.amount })),
  ]
    .sort((a, b) => (a.time < b.time ? 1 : -1))
    .slice(0, 8);

  const Card = ({ icon: Icon, tone, label, value, sub, onClick }: { icon: LucideIcon; tone: string; label: string; value: string; sub: string; onClick?: () => void }) => (
    <div onClick={onClick} className={`metric-card ${onClick ? "cursor-pointer hover:border-amber-500/60 transition-colors" : ""}`}>
      <span className={`metric-icon ${tone}`}>
        <Icon className="w-5 h-5" />
      </span>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <small className="text-[#8290aa]">{sub}</small>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <span className="text-xs text-[#8290aa]">{edited ? "Showing your edited numbers. New activity is added on top." : "Showing real numbers."}</span>
        <button onClick={() => setEditStats(true)} className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500">
          <Edit3 className="w-3.5 h-3.5" /> Edit statistics
        </button>
      </div>
      {editStats && <StatsEditor real={real} shown={shown} onClose={() => setEditStats(false)} onSaved={setStatsAdj} />}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card icon={ArrowDownToLine} tone="bg-emerald-500/15 border-emerald-500/30 text-emerald-400" label="Deposits Today" value={`Rs ${shown.depToday.toLocaleString()}`} sub={`${shown.depTodayCount} approved today`} />
        <Card icon={ArrowUpFromLine} tone="bg-blue-500/15 border-blue-500/30 text-blue-400" label="Withdrawals Today" value={`Rs ${shown.wdToday.toLocaleString()}`} sub={`${shown.wdTodayCount} paid today`} />
        <Card icon={TrendingUp} tone="bg-amber-500/15 border-amber-500/30 text-amber-400" label="Net Revenue (all time)" value={`Rs ${netShown.toLocaleString()}`} sub={`Rs ${shown.depAll.toLocaleString()} in · Rs ${shown.wdAll.toLocaleString()} out`} />
        <Card icon={Users} tone="bg-purple-500/15 border-purple-500/30 text-purple-400" label="Registered Users" value={`${shown.users}`} sub={`${shown.newUsersToday} new today`} />
        <Card icon={Wallet} tone="bg-cyan-500/15 border-cyan-500/30 text-cyan-400" label="Player Balances" value={`Rs ${shown.balances.toLocaleString()}`} sub="Total held in player wallets" />
        <Card icon={Gamepad2} tone="bg-rose-500/15 border-rose-500/30 text-rose-400" label="Total Bets / Payouts" value={`Rs ${shown.bets.toLocaleString()}`} sub={`Rs ${shown.payouts.toLocaleString()} paid out`} />
        <Card icon={Clock3} tone="bg-amber-500/15 border-amber-500/30 text-amber-400" label="Pending Deposits" value={`${pendingDeposits} Orders`} sub="Click to review →" onClick={() => onNavigate("Deposits")} />
        <Card icon={Wallet} tone="bg-rose-500/15 border-rose-500/30 text-rose-400" label="Pending Withdrawals" value={`${pendingWithdrawals} Requests`} sub="Click to review →" onClick={() => onNavigate("Withdrawals")} />
      </div>

      <div className="admin-panel p-5">
        <h3 className="text-sm font-bold text-white mb-3">Quick Actions</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { s: "Deposits" as AdminSection, icon: ArrowDownToLine, c: "text-emerald-400", t: "Process Deposits", d: "Review receipts & TID" },
            { s: "Withdrawals" as AdminSection, icon: ArrowUpFromLine, c: "text-blue-400", t: "Approve Payouts", d: "EasyPaisa & JazzCash" },
            { s: "Promotions" as AdminSection, icon: ImageIcon, c: "text-amber-400", t: "Banners & Popups", d: "Change website pictures" },
            { s: "Payment Methods" as AdminSection, icon: CreditCard, c: "text-purple-400", t: "Deposit QR Setup", d: "PIN protected" },
          ].map((a) => (
            <button key={a.t} onClick={() => onNavigate(a.s)} className="p-3 bg-[#17223b] hover:bg-[#1f2d4e] rounded-xl border border-[#263047] text-left transition-colors">
              <a.icon className={`w-5 h-5 ${a.c} mb-2`} />
              <div className="text-xs font-bold text-white">{a.t}</div>
              <div className="text-[10px] text-[#8290aa]">{a.d}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="admin-panel p-5">
        <h3 className="text-sm font-bold text-white mb-3">Recent Activity</h3>
        {activity.length === 0 ? (
          <div className="p-4 text-center text-xs text-[#8290aa] bg-[#17223b] rounded-lg border border-dashed border-[#263047]">No deposits or withdrawals yet.</div>
        ) : (
          <div className="space-y-2 text-xs">
            {activity.map((a) => (
              <div key={a.id} className="p-3 bg-[#17223b] rounded-lg border border-[#263047] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-semibold flex items-center gap-2 ${a.status === "Pending" ? "text-amber-400" : a.status === "Rejected" ? "text-red-400" : a.kind === "dep" ? "text-emerald-400" : "text-blue-400"}`}>
                    <CircleCheck className="w-3.5 h-3.5 shrink-0" /> {a.kind === "dep" ? "Deposit" : "Withdrawal"} {a.status.toLowerCase()}
                  </span>
                  <span className="text-[#8290aa] text-[10px] shrink-0">{a.time}</span>
                </div>
                <div className="flex justify-between gap-3"><span className="text-[#8290aa]">User</span><span className="font-mono text-white">{a.phone}</span></div>
                <div className="flex justify-between gap-3"><span className="text-[#8290aa] shrink-0">Order number</span><span className="font-mono text-white break-all text-right">{a.id}</span></div>
                <div className="flex justify-between gap-3"><span className="text-[#8290aa]">Amount</span><span className={`font-mono font-bold ${a.kind === "dep" ? "text-emerald-400" : "text-blue-400"}`}>Rs {a.amount.toLocaleString()}</span></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 2. USERS MANAGEMENT VIEW
// -------------------------------------------------------------
/* ===================================================================== */
/* AGENTS: players inviting people with their link.                      */
/* Stats close every night at 12 AM (Pakistan time); commission (selected %   */
/* of team bets) is added automatically, salary is added here by hand.   */
/* ===================================================================== */
const agentRs = (n: number) => `Rs ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function AgentStatsGrid({ title, s }: { title: string; s: SW.AgentStats }) {
  const rows: [string, (x: SW.AgentSide) => string][] = [
    ["Registered", (x) => String(x.register)],
    ["Depositors", (x) => String(x.depositors)],
    ["Deposit amount", (x) => agentRs(x.deposit)],
    ["First deposits", (x) => String(x.first)],
    ["Members (all time)", (x) => String(x.members)],
  ];
  return (
    <div className="p-3 bg-[#17223b] rounded-xl border border-[#263047]">
      <div className="text-xs font-bold text-white mb-2">{title}</div>
      <div className="grid grid-cols-3 text-[11px] text-[#8290aa] font-semibold pb-1 border-b border-[#263047]">
        <span></span><span className="text-center">Direct</span><span className="text-right">Team (all levels)</span>
      </div>
      {rows.map(([label, f]) => (
        <div key={label} className="grid grid-cols-3 text-[12px] py-1 border-b border-[#263047]/50">
          <span className="text-[#8290aa]">{label}</span>
          <span className="text-center text-white">{f(s.direct)}</span>
          <span className="text-right text-white">{f(s.team)}</span>
        </div>
      ))}
      <div className="flex justify-between text-[12px] pt-2"><span className="text-[#8290aa]">Team bets</span><span className="text-white font-semibold">{agentRs(s.team_bet)}</span></div>
      <div className="flex justify-between text-[12px]"><span className="text-[#8290aa]">Commission</span><span className="text-emerald-400 font-bold">{agentRs(s.commission)}</span></div>
    </div>
  );
}

type AgentRow = SW.AdminAgent & { advance_balance: number; agent_marked: boolean; total_salary: number };
type WalletLogItem = { type: string; amount: number; detail: string; time: string };
const AGENT_ERR: Record<string, string> = {
  LOW_ADVANCE: "Amount is more than the advance balance",
  LOW_SALARY: "Amount is more than the agent reward",
  BAD_AMOUNT: "Enter a valid amount",
  BAD_ACTION: "Unknown action",
};
const agentErr = (r: any) => (r?.error && AGENT_ERR[r.error]) || r?.message || SW.errorText(r?.error) || "Failed";
const pkDay = (offset = 0) => {
  const d = new Date(Date.now() + 5 * 3600 * 1000 + offset * 86400000);
  return d.toISOString().slice(0, 10);
};
async function loadAgentRows(): Promise<{ day: string; items: AgentRow[] } | null> {
  const r: any = await SW.rpc("admin_agents", { p_token: SW.getAdminToken() });
  if (!r.ok) return null;
  return {
    day: String(r.day || ""),
    items: ((r.items as any[]) || []).map((a) => ({
      ...a,
      rank: a.rank === "head" ? "head" : "agent",
      balance: Number(a.balance) || 0, salary_balance: Number(a.salary_balance) || 0,
      advance_balance: Number(a.advance_balance) || 0, agent_marked: !!a.agent_marked,
      total_salary: Number(a.total_salary) || 0,
      direct_count: Number(a.direct_count) || 0, team_count: Number(a.team_count) || 0,
      yesterday: SW.normAgentStats(a.yesterday), today: SW.normAgentStats(a.today),
      yesterday_commission: Number(a.yesterday_commission) || 0, total_commission: Number(a.total_commission) || 0,
    })),
  };
}
async function loadWalletLog(phone: string) {
  const r: any = await SW.rpc("admin_agent_wallet_log", { p_token: SW.getAdminToken(), p_phone: phone }, true);
  if (!r.ok) return null;
  return {
    salary: Number(r.salary_balance) || 0,
    advance: Number(r.advance_balance) || 0,
    rank: (r.rank === "head" ? "head" : "agent") as "agent" | "head",
    marked: !!r.marked,
    items: ((r.items as any[]) || []).map((x) => ({ ...x, amount: Number(x.amount) || 0 })) as WalletLogItem[],
  };
}

/* Member notes: admin-only nickname + Active/Deposit Base tag.
   Saved inside the player's operator notes (only admins can read them), as a hidden
   last line, so it works with the existing admin login and needs no extra setup. */
type MemberBase = "active" | "deposit";
type MemberNote = { nick?: string | undefined; base?: MemberBase | undefined; w?: WagerTag | undefined };
type MemberRank = "agent" | "head" | "none";
const TAG_RE = /\s*\u27E6nb:(\{[^\u27E7]*\})\u27E7\s*$/;
function splitNotes(raw: string): { text: string; note: MemberNote } {
  const s = String(raw || "");
  const m = s.match(TAG_RE);
  if (!m) return { text: s, note: {} };
  let note: MemberNote = {};
  try {
    const j = JSON.parse(m[1] || "{}");
    const nick = typeof j.n === "string" ? j.n.slice(0, 40) : "";
    const base = j.b === "active" || j.b === "deposit" ? (j.b as MemberBase) : undefined;
    const w = parseWagerTag(j.w);
    note = { ...(nick ? { nick } : {}), ...(base ? { base } : {}), ...(w ? { w } : {}) };
  } catch {}
  return { text: s.slice(0, m.index).replace(/\s+$/, ""), note };
}
function joinNotes(text: string, note: MemberNote): string {
  const clean = splitNotes(text).text.replace(/\s+$/, "");
  const nick = (note.nick || "").replace(/[\u27E6\u27E7]/g, "").trim().slice(0, 40);
  const base = note.base === "active" || note.base === "deposit" ? note.base : undefined;
  const w = parseWagerTag(note.w);
  if (!nick && !base && !w) return clean;
  const tag = "\u27E6nb:" + JSON.stringify({ ...(nick ? { n: nick } : {}), ...(base ? { b: base } : {}), ...(w ? { w } : {}) }) + "\u27E7";
  return clean ? clean + "\n" + tag : tag;
}
/**
 * After a wager is added, store what the player should be shown.
 * `pre` is the player before the change; real = amount the server added, shown = amount the player sees.
 */
async function tagShownWager(phone: string, pre: { wager_required: number; wager_done: number; notes?: string | null } | undefined, real: number, shown: number) {
  const pl = await SW.adminPlayers();
  const post = pl?.find((x) => x.phone === phone);
  if (!post) return;
  const note = splitNotes(post.notes || "").note;
  const preTag = pre ? splitNotes(pre.notes || "").note.w ?? null : null;
  const R = post.wager_required;
  const continuing = !!pre && pre.wager_required > 0 && Math.abs(R - (pre.wager_required + real)) < 0.05;
  let w: WagerTag | undefined;
  if (continuing && pre) {
    const s = shownRequired(pre.wager_required, pre.wager_done, preTag) + shown;
    w = Math.abs(s - R) < 0.01 ? undefined : { r: R, s: Math.round(s * 100) / 100, d: pre.wager_done };
  } else {
    // the requirement started fresh with this wager
    w = Math.abs(shown - real) < 0.01 || R <= 0 ? undefined : { r: R, s: Math.round(Math.min(R, shown * (R / real)) * 100) / 100, d: post.wager_done };
  }
  const same = JSON.stringify(note.w ?? null) === JSON.stringify(w ?? null);
  if (same) return;
  await SW.adminUpdatePlayer(phone, {
    suspended: !!post.suspended, depositRestricted: !!post.deposit_restricted, withdrawRestricted: !!post.withdraw_restricted,
    notes: joinNotes(post.notes || "", { ...note, w }),
  });
}
async function freshPlayer(phone: string) {
  return (await SW.adminPlayers())?.find((x) => x.phone === phone);
}
function notesFromPlayers(pl: Array<{ uid: any; notes?: string | null }>): Record<string, MemberNote> {
  const out: Record<string, MemberNote> = {};
  for (const p of pl) {
    const n = splitNotes(p.notes || "").note;
    if (n.nick || n.base) out[String(p.uid)] = n;
  }
  return out;
}
let notesCache: Record<string, MemberNote> = {};
const notesSubs = new Set<() => void>();
const publishNotes = (n: Record<string, MemberNote>) => { notesCache = n || {}; notesSubs.forEach((f) => f()); };
async function refreshMemberNotes() {
  try {
    const pl = await SW.adminPlayers();
    if (pl) publishNotes(notesFromPlayers(pl));
  } catch (e) {
    console.warn("[member notes]", e);
  }
}
function useMemberNotes() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((x) => x + 1);
    notesSubs.add(f);
    return () => { notesSubs.delete(f); };
  }, []);
  return notesCache;
}

function MemberTags({ base, rank, staff }: { base?: MemberBase | undefined; rank?: MemberRank | undefined; staff?: boolean | undefined }) {
  if (!base && (!rank || rank === "none") && !staff) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {rank && rank !== "none" && (
        <span className={`whitespace-nowrap text-[10px] font-bold px-2 py-0.5 rounded-full border ${rank === "head" ? "bg-violet-500/20 text-violet-300 border-violet-500/40" : "bg-sky-500/20 text-sky-300 border-sky-500/40"}`}>{rank === "head" ? "Head agent" : "Agent"}</span>
      )}
      {base && (
        <span className={`whitespace-nowrap text-[10px] font-bold px-2 py-0.5 rounded-full border ${base === "active" ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40" : "bg-amber-500/15 text-amber-300 border-amber-500/40"}`}>{base === "active" ? "Active Base" : "Deposit Base"}</span>
      )}
      {staff && <span className="whitespace-nowrap text-[10px] font-bold px-2 py-0.5 rounded-full border bg-amber-500/20 text-amber-300 border-amber-500/40">Staff</span>}
    </div>
  );
}

function MemberEditor({ uid, phone, rank, showRank = true, onDone, onRankChanged }: {
  uid: string; phone: string; rank: MemberRank; showRank?: boolean; onDone: () => void; onRankChanged?: () => void;
}) {
  const notes = useMemberNotes();
  const cur = notes[uid] || {};
  const [nick, setNick] = useState(cur.nick || "");
  const [base, setBase] = useState<MemberBase | "none">(cur.base || "none");
  const [rk, setRk] = useState<MemberRank>(rank);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // load the latest notes from the server when the editor opens
  useEffect(() => {
    refreshMemberNotes().then(() => {
      const n = notesCache[uid];
      if (n) { setNick(n.nick || ""); setBase(n.base || "none"); }
    });
  }, [uid]);
  const save = async () => {
    setBusy(true); setErr("");
    try {
      if (showRank && rk !== rank) {
        if (rk === "none" && !window.confirm(`Remove ${phone} from agents? Their balances stay as they are.`)) { setBusy(false); return; }
        const r: any = await SW.rpc("admin_agent_set_rank", { p_token: SW.getAdminToken(), p_phone: phone, p_rank: rk });
        if (!r.ok) { setBusy(false); return setErr(agentErr(r)); }
        onRankChanged?.();
        SW.adminRefreshNow();
      }
      const pl = await SW.adminPlayers();
      if (!pl) { setBusy(false); return setErr("Could not reach the server. Log in again if this keeps happening."); }
      const p = pl.find((x) => String(x.uid) === String(uid)) || pl.find((x) => x.phone === phone);
      if (!p) { setBusy(false); return setErr("Player not found."); }
      const keepW = splitNotes(p.notes || "").note.w;
      const next: MemberNote = { ...(nick.trim() ? { nick: nick.trim().slice(0, 40) } : {}), ...(base !== "none" ? { base } : {}), ...(keepW ? { w: keepW } : {}) };
      const r: any = await SW.adminUpdatePlayer(p.phone, {
        suspended: !!p.suspended,
        depositRestricted: !!p.deposit_restricted,
        withdrawRestricted: !!p.withdraw_restricted,
        notes: joinNotes(p.notes || "", next),
      });
      if (!r || !r.ok) { setBusy(false); return setErr(r?.message || SW.errorText(r?.error) || "Could not save. Please try again."); }
      const all = { ...notesCache };
      if (next.nick || next.base) all[String(uid)] = next; else delete all[String(uid)];
      publishNotes(all);
      SW.adminRefreshNow();
      setBusy(false);
      onDone();
    } catch (e: any) {
      setBusy(false);
      setErr("Could not save: " + (e?.message || "network error. Check the internet and try again."));
    }
  };
  const pill = (on: boolean, tone: string) => `flex-1 text-[11px] h-8 ${on ? tone : "bg-[#0f1830] text-[#8290aa] hover:text-white"}`;
  return (
    <div className="mt-2 p-3 rounded-lg bg-[#0f1830] border border-[#21d9cc]/40 space-y-2.5" onClick={(e) => e.stopPropagation()}>
      <label className="block">
        <span className="block text-[10px] font-semibold text-[#8290aa] mb-1">Nickname (only admins see it)</span>
        <Input value={nick} onChange={(e) => setNick(e.target.value.slice(0, 40))} placeholder="e.g. Ali from Lahore" className="bg-[#17223b] border-[#263047] text-white h-9" />
      </label>
      <div>
        <span className="block text-[10px] font-semibold text-[#8290aa] mb-1">Base</span>
        <div className="flex gap-1">
          <Button onClick={() => setBase("none")} className={pill(base === "none", "bg-[#263047] text-white")}>None</Button>
          <Button onClick={() => setBase("active")} className={pill(base === "active", "bg-emerald-600 text-white")}>Active Base</Button>
          <Button onClick={() => setBase("deposit")} className={pill(base === "deposit", "bg-amber-500 text-[#0b1021] font-bold")}>Deposit Base</Button>
        </div>
      </div>
      {showRank && (
        <div>
          <span className="block text-[10px] font-semibold text-[#8290aa] mb-1">Agent role</span>
          <div className="flex gap-1">
            <Button onClick={() => setRk("none")} className={pill(rk === "none", "bg-[#263047] text-white")}>Not agent</Button>
            <Button onClick={() => setRk("agent")} className={pill(rk === "agent", "bg-sky-500 text-white")}>Agent</Button>
            <Button onClick={() => setRk("head")} className={pill(rk === "head", "bg-violet-500 text-white")}>Head agent</Button>
          </div>
        </div>
      )}
      {err && <div className="text-[11px] text-red-400">{err}</div>}
      <div className="flex gap-2 justify-end">
        <Button onClick={onDone} className="text-xs h-8 bg-[#17223b] text-white hover:bg-[#1e2a44]">Cancel</Button>
        <Button disabled={busy} onClick={save} className="text-xs h-8 bg-[#21d9cc] hover:bg-[#1cc4b8] text-[#0b1021] font-bold disabled:opacity-50">{busy ? "Saving…" : "Save"}</Button>
      </div>
    </div>
  );
}

function AgentsView() {
  const [data, setData] = useState<{ day: string; items: AgentRow[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "head" | "agent">("all");
  const [manage, setManage] = useState<string | null>(null);
  const notes = useMemberNotes();
  const load = () => { refreshMemberNotes(); return loadAgentRows().then((d) => { if (d) setData(d); setLoading(false); }); };
  useEffect(() => SW.poll(load, 20000), []);

  const q = search.trim();
  const ql = q.toLowerCase();
  const items = (data?.items ?? [])
    .filter((a) => (filter === "all" ? true : a.rank === filter))
    .filter((a) => !q || a.uid.includes(q) || a.phone.includes(q) || (notes[a.uid]?.nick || "").toLowerCase().includes(ql));
  const exact = q ? (data?.items ?? []).find((a) => a.uid === q) : undefined;
  const totals = (data?.items ?? []).reduce(
    (t, a) => ({ agents: t.agents + 1, comm: t.comm + a.yesterday_commission, sal: t.sal + a.salary_balance, adv: t.adv + a.advance_balance }),
    { agents: 0, comm: 0, sal: 0, adv: 0 },
  );
  const current = data?.items.find((a) => a.phone === manage) || null;

  return (
    <div className="space-y-4">
      <div className="admin-panel p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-white">Agents</h3>
          <p className="text-xs text-[#8290aa]">Players marked as Agent / Head agent from the Users section, plus anyone who invited people with their link. Stats close every night at 12:00 AM{data?.day ? ` (yesterday = ${data.day})` : ""}.</p>
        </div>

        {/* big UID search */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#8290aa] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by UID, phone or nickname" className="pl-9 bg-[#17223b] border-[#263047] text-white h-11 text-base" />
          </div>
          {exact && (
            <Button onClick={() => setManage(exact.phone)} className="bg-[#21d9cc] hover:bg-[#1cc4b8] text-[#0b1021] font-bold h-11">Open UID {exact.uid}</Button>
          )}
          <div className="flex gap-1">
            {(["all", "head", "agent"] as const).map((f) => (
              <Button key={f} onClick={() => setFilter(f)} className={`text-xs h-11 ${filter === f ? "bg-[#21d9cc] text-[#0b1021] font-bold" : "bg-[#17223b] text-white hover:bg-[#1e2a44]"}`}>
                {f === "all" ? "All" : f === "head" ? "Head agents" : "Agents"}
              </Button>
            ))}
          </div>
          <Button onClick={load} className="bg-[#17223b] hover:bg-[#1e2a44] text-white text-xs h-11"><RefreshCw className="w-3.5 h-3.5 mr-1" />Refresh</Button>
        </div>
        {q && !loading && items.length === 0 && (
          <div className="text-xs text-amber-300">No agent with UID/phone “{q}”. To add a user: Users section → open the user → Agent role → Agent or Head agent.</div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            ["Agents", String(totals.agents), "text-white"],
            ["Yesterday's commission", agentRs(totals.comm), "text-emerald-400"],
            ["Agent rewards (withdraw only)", agentRs(totals.sal), "text-sky-400"],
            ["Advance (locked)", agentRs(totals.adv), "text-amber-400"],
          ].map(([l, v, c]) => (
            <div key={l} className="p-3 bg-[#17223b] rounded-xl border border-[#263047]">
              <div className="text-[11px] text-[#8290aa]">{l}</div>
              <div className={`text-lg font-bold ${c}`}>{v}</div>
            </div>
          ))}
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-[#8290aa]">Loading agents…</div>
        ) : !data ? (
          <div className="py-10 text-center text-sm text-red-400">Could not load agents. Make sure agent-advance.sql has been run in the database.</div>
        ) : items.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#8290aa]">No agents yet. Mark a user as Agent from the Users section.</div>
        ) : (
          <div className="grid gap-2">
            {items.map((a) => (
              <button key={a.id} onClick={() => setManage(a.phone)} className="text-left p-3 rounded-xl bg-[#17223b] border border-[#263047] hover:border-[#21d9cc]/60 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    {notes[a.uid]?.nick && <div className="text-[13px] font-bold text-[#21d9cc] truncate">{notes[a.uid]!.nick}</div>}
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-white font-bold">UID {a.uid}</span>
                      <span className="text-[11px] text-[#8290aa]">{a.phone}</span>
                    </div>
                    <MemberTags rank={a.rank} base={notes[a.uid]?.base} staff={a.is_admin} />
                  </div>
                  <span className="text-xs font-bold text-[#21d9cc] shrink-0">Manage →</span>
                </div>
                <div className="grid grid-cols-3 md:grid-cols-6 gap-2 mt-2 text-[11px]">
                  {[
                    ["Team", `${a.direct_count} direct / ${a.team_count}`, "text-white"],
                    ["Yest. team deposit", agentRs(a.yesterday.team.deposit), "text-amber-300"],
                    ["Yest. commission", agentRs(a.yesterday_commission), "text-emerald-400"],
                    ["Game balance", agentRs(a.balance), "text-white"],
                    ["Agent reward", agentRs(a.salary_balance), "text-sky-300"],
                    ["Advance", agentRs(a.advance_balance), "text-amber-400"],
                  ].map(([l, v, c]) => (
                    <div key={l}>
                      <div className="text-[#8290aa]">{l}</div>
                      <div className={`font-semibold ${c}`}>{v}</div>
                    </div>
                  ))}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {current && (
        <AgentManageModal
          agent={current}
          day={data?.day || ""}
          onClose={() => setManage(null)}
          onChanged={load}
          rankOf={(phone) => { const m = data?.items.find((x) => x.phone === phone); return m && m.agent_marked ? m.rank : "none"; }}
        />
      )}
    </div>
  );
}

function AgentManageModal({ agent, day, onClose, onChanged, rankOf }: { agent: AgentRow; day: string; onClose: () => void; onChanged: () => void; rankOf: (phone: string) => MemberRank }) {
  const notes = useMemberNotes();
  const [editing, setEditing] = useState<string | null>(null);
  const [detail, setDetail] = useState<SW.AdminAgentDetail | null>(null);
  const [wallet, setWallet] = useState<Awaited<ReturnType<typeof loadWalletLog>>>(null);
  const [tab, setTab] = useState<"salary" | "advance" | "stats" | "team">("salary");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const yest = day || pkDay(-1);

  // salary form
  const [from, setFrom] = useState(yest);
  const [to, setTo] = useState(yest);
  const [rate, setRate] = useState<number>(agent.rank === "head" ? 12 : 7);
  const [rateText, setRateText] = useState("");
  const [base, setBase] = useState<number>(0);
  const [baseText, setBaseText] = useState("");
  const [amountText, setAmountText] = useState("");
  const [salNote, setSalNote] = useState("");
  const [baseLoading, setBaseLoading] = useState(false);

  // advance form
  const [advAmount, setAdvAmount] = useState("");
  const [advNote, setAdvNote] = useState("");

  const loadDetail = () => SW.adminAgentDetail(agent.phone).then(setDetail);
  const loadWallet = () => loadWalletLog(agent.phone).then(setWallet);
  useEffect(() => { loadDetail(); loadWallet(); }, [agent.phone]);
  useEffect(() => {
    let live = true;
    setBaseLoading(true);
    SW.rpc("admin_agent_salary_base", { p_token: SW.getAdminToken(), p_phone: agent.phone, p_from: from, p_to: to }, true).then((r: any) => {
      if (!live) return;
      setBaseLoading(false);
      setBase(r?.ok ? Number(r.team_deposit) || 0 : 0);
      setBaseText("");
      setAmountText("");
    });
    return () => { live = false; };
  }, [agent.phone, from, to]);

  const salaryBal = wallet?.salary ?? agent.salary_balance;
  const advanceBal = wallet?.advance ?? agent.advance_balance;
  const usedBase = baseText !== "" ? Number(baseText) || 0 : base;
  const usedRate = rateText !== "" ? Number(rateText) || 0 : rate;
  const suggested = Math.round(usedBase * usedRate) / 100;
  const amount = amountText !== "" ? Number(amountText) || 0 : suggested;
  const alreadyPaid = (detail?.salaries ?? []).filter((x) => x.day === to);

  const refreshAll = () => { loadDetail(); loadWallet(); onChanged(); SW.adminRefreshNow(); };

  const setRank = async (rank: "agent" | "head" | "none") => {
    if (rank === "none" && !window.confirm(`Remove ${agent.phone} from the Agents section? Their balances stay as they are.`)) return;
    const r: any = await SW.rpc("admin_agent_set_rank", { p_token: SW.getAdminToken(), p_phone: agent.phone, p_rank: rank });
    if (!r.ok) return setMsg({ ok: false, text: agentErr(r) });
    if (rank !== "none") { setRate(rank === "head" ? 12 : 7); setRateText(""); }
    setMsg({ ok: true, text: rank === "head" ? "Marked as Head agent (12%)" : rank === "agent" ? "Marked as Agent (7%)" : "Removed from agents" });
    onChanged();
    if (rank === "none") onClose();
  };

  const quick = (k: "y" | "7" | "m") => {
    if (k === "y") { setFrom(yest); setTo(yest); }
    if (k === "7") { setFrom(pkDay(-7)); setTo(yest); }
    if (k === "m") { setFrom(pkDay(0).slice(0, 8) + "01"); setTo(pkDay(0)); }
  };

  const paySalary = async () => {
    if (amount <= 0) return setMsg({ ok: false, text: "Agent reward amount must be more than 0" });
    if (alreadyPaid.length > 0 && !window.confirm(`Agent reward was already added for ${to} (${alreadyPaid.map((x) => agentRs(x.amount)).join(", ")}). Add ${agentRs(amount)} again?`)) return;
    setBusy(true);
    const note = salNote.trim() || `Agent reward ${usedRate}% of team deposits ${from === to ? from : `${from} to ${to}`}`;
    const r: any = await SW.rpc("admin_agent_add_salary", {
      p_token: SW.getAdminToken(), p_phone: agent.phone, p_day: to, p_rate: usedRate, p_base: usedBase, p_amount: amount, p_note: note,
    });
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: agentErr(r) });
    setMsg({ ok: true, text: `${agentRs(amount)} agent reward added. Agent reward is now ${agentRs(Number(r.salary_balance) || 0)} (withdraw only).` });
    setAmountText(""); setSalNote("");
    refreshAll();
  };

  const walletAction = async (action: "advance_add" | "advance_release" | "advance_remove" | "salary_deduct") => {
    const amt = Number(advAmount) || 0;
    if (amt <= 0) return setMsg({ ok: false, text: "Enter an amount first" });
    const label = {
      advance_add: `Add ${agentRs(amt)} advance (locked)`,
      advance_release: `Release ${agentRs(amt)} from advance to the agent reward (becomes withdrawable)`,
      advance_remove: `Remove ${agentRs(amt)} from advance`,
      salary_deduct: `Deduct ${agentRs(amt)} from the agent reward`,
    }[action];
    if (!window.confirm(`${label} for UID ${agent.uid}?`)) return;
    setBusy(true);
    // Adding advance doesn't ask for the PIN. Release, remove and deduct still do.
    const call = action === "advance_add" ? SW.rpcNoPin : SW.rpc;
    const r: any = await call("admin_agent_wallet", { p_token: SW.getAdminToken(), p_phone: agent.phone, p_action: action, p_amount: amt, p_note: advNote.trim() });
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: agentErr(r) });
    setMsg({ ok: true, text: `Done. Advance ${agentRs(Number(r.advance_balance) || 0)} · Agent reward ${agentRs(Number(r.salary_balance) || 0)}` });
    setAdvAmount(""); setAdvNote("");
    refreshAll();
  };

  const card = (l: string, v: string, c: string, s?: string) => (
    <div className="p-3 bg-[#17223b] rounded-xl border border-[#263047]">
      <div className="text-[11px] text-[#8290aa]">{l}</div>
      <div className={`text-lg font-bold ${c}`}>{v}</div>
      {s && <div className="text-[10px] text-[#8290aa]">{s}</div>}
    </div>
  );
  const field = "w-full h-10 rounded-md bg-[#0f1830] border border-[#263047] text-white text-sm px-2";

  return (
    <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-3" onClick={onClose}>
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-[#0f1830] border border-[#263047] rounded-2xl p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            {notes[agent.uid]?.nick && <div className="text-sm font-bold text-[#21d9cc] truncate">{notes[agent.uid]!.nick}</div>}
            <h3 className="text-base font-bold text-white">UID {agent.uid} · {agent.phone}</h3>
            <div className="flex items-center gap-2 flex-wrap">
              <MemberTags rank={agent.agent_marked ? agent.rank : "none"} base={notes[agent.uid]?.base} />
              <button onClick={() => setEditing(editing === agent.phone ? null : agent.phone)} className="text-[11px] font-bold text-[#21d9cc]">✎ Nickname & base</button>
            </div>
            {editing === agent.phone && <MemberEditor uid={agent.uid} phone={agent.phone} rank={agent.agent_marked ? agent.rank : "none"} showRank={false} onDone={() => setEditing(null)} />}
            <p className="text-xs text-[#8290aa]">{agent.direct_count} direct · {agent.team_count} in team · Total commission {agentRs(agent.total_commission)} · Total agent reward paid {agentRs(agent.total_salary)}</p>
          </div>
          <Button onClick={onClose} className="bg-[#17223b] hover:bg-[#1e2a44] text-white text-xs h-8">Close</Button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {card("Game balance", agentRs(agent.balance), "text-white", "Playable")}
          {card("Agent reward", agentRs(salaryBal), "text-sky-300", "Withdraw only")}
          {card("Advance", agentRs(advanceBal), "text-amber-400", "Locked until released")}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-[#8290aa]">Rank:</span>
          <Button onClick={() => setRank("agent")} className={`text-xs h-8 ${agent.rank === "agent" ? "bg-sky-500 text-white" : "bg-[#17223b] text-white hover:bg-[#1e2a44]"}`}>Agent · 7%</Button>
          <Button onClick={() => setRank("head")} className={`text-xs h-8 ${agent.rank === "head" ? "bg-violet-500 text-white" : "bg-[#17223b] text-white hover:bg-[#1e2a44]"}`}>Head agent · 12%</Button>
          {agent.agent_marked && <Button onClick={() => setRank("none")} className="text-xs h-8 bg-red-600/15 hover:bg-red-600 text-red-300 hover:text-white">Remove from agents</Button>}
        </div>
        {msg && <div className={`text-xs p-2 rounded-lg ${msg.ok ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>{msg.text}</div>}

        <div className="flex gap-1 border-b border-[#263047]">
          {(["salary", "advance", "stats", "team"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`px-3 py-2 text-xs font-semibold ${tab === t ? "text-[#21d9cc] border-b-2 border-[#21d9cc]" : "text-[#8290aa]"}`}>
              {t === "salary" ? "Agent reward" : t === "advance" ? "Advance & release" : t === "stats" ? "Earn statistics" : `Team (${detail?.members.length ?? agent.team_count})`}
            </button>
          ))}
        </div>

        {tab === "salary" && (
          <div className="space-y-3">
            <div className="p-4 bg-[#17223b] rounded-xl border border-[#263047] space-y-3">
              <div className="text-sm font-bold text-white">Add agent reward <span className="text-[11px] font-normal text-[#8290aa]">· goes to the agent reward: withdraw only, can't play games · no PIN needed</span></div>
              <div className="flex gap-1 flex-wrap">
                <Button onClick={() => quick("y")} className="text-xs h-8 bg-[#0f1830] text-white hover:bg-[#1e2a44]">Yesterday</Button>
                <Button onClick={() => quick("7")} className="text-xs h-8 bg-[#0f1830] text-white hover:bg-[#1e2a44]">Last 7 days</Button>
                <Button onClick={() => quick("m")} className="text-xs h-8 bg-[#0f1830] text-white hover:bg-[#1e2a44]">This month</Button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="block text-[11px] font-semibold text-[#8290aa] mb-1">From</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={field} /></label>
                <label className="block"><span className="block text-[11px] font-semibold text-[#8290aa] mb-1">To</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={field} /></label>
              </div>
              <div className="grid md:grid-cols-3 gap-3">
                <label className="block">
                  <span className="block text-[11px] font-semibold text-[#8290aa] mb-1">Team deposits (direct + indirect)</span>
                  <Input value={baseText !== "" ? baseText : baseLoading ? "" : String(base)} placeholder={baseLoading ? "Loading…" : "0"} onChange={(e) => { setBaseText(e.target.value.replace(/[^\d.]/g, "")); setAmountText(""); }} inputMode="decimal" className="bg-[#0f1830] border-[#263047] text-white h-10" />
                  {baseText !== "" && <button onClick={() => setBaseText("")} className="text-[10px] text-[#21d9cc] mt-1">Use real: {agentRs(base)}</button>}
                </label>
                <label className="block">
                  <span className="block text-[11px] font-semibold text-[#8290aa] mb-1">Agent reward %</span>
                  <div className="flex gap-1">
                    {[7, 12].map((r) => (
                      <Button key={r} onClick={() => { setRate(r); setRateText(""); setAmountText(""); }} className={`flex-1 text-xs h-10 ${rateText === "" && rate === r ? "bg-[#21d9cc] text-[#0b1021] font-bold" : "bg-[#0f1830] text-white hover:bg-[#1e2a44]"}`}>{r}%</Button>
                    ))}
                    <Input value={rateText} onChange={(e) => { setRateText(e.target.value.replace(/[^\d.]/g, "")); setAmountText(""); }} placeholder="Other %" inputMode="decimal" className="bg-[#0f1830] border-[#263047] text-white h-10 w-20" />
                  </div>
                </label>
                <label className="block">
                  <span className="block text-[11px] font-semibold text-[#8290aa] mb-1">Agent reward amount (you can edit)</span>
                  <Input value={amountText !== "" ? amountText : String(suggested)} onChange={(e) => setAmountText(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" className="bg-[#0f1830] border-[#263047] text-emerald-300 font-bold h-10" />
                  {amountText !== "" && <button onClick={() => setAmountText("")} className="text-[10px] text-[#21d9cc] mt-1">Use calculated: {agentRs(suggested)}</button>}
                </label>
              </div>
              <Input value={salNote} onChange={(e) => setSalNote(e.target.value)} placeholder="Note (optional)" className="bg-[#0f1830] border-[#263047] text-white h-9" />
              <div className="flex items-center justify-between flex-wrap gap-3 text-sm">
                <div className="text-[#8290aa]">{agentRs(usedBase)} × {usedRate}% = <b className="text-emerald-400">{agentRs(suggested)}</b>{alreadyPaid.length > 0 && <span className="ml-2 text-amber-300 text-xs">Already added for {to}: {alreadyPaid.map((x) => agentRs(x.amount)).join(", ")}</span>}</div>
                <Button disabled={busy || amount <= 0} onClick={paySalary} className="bg-[#21d9cc] hover:bg-[#1cc4b8] text-[#0b1021] font-bold text-sm h-10 px-5 disabled:opacity-50">
                  {busy ? "Adding…" : `Add ${agentRs(amount)} agent reward`}
                </Button>
              </div>
            </div>
            <div className="p-3 bg-[#17223b] rounded-xl border border-[#263047]">
              <div className="text-xs font-bold text-white mb-2">Agent reward history</div>
              {(detail?.salaries.length ?? 0) === 0 ? (
                <div className="text-xs text-[#8290aa]">No agent reward added yet.</div>
              ) : (
                <table className="w-full text-[12px]">
                  <thead><tr className="text-[#8290aa] text-left"><th className="py-1">For day</th><th>%</th><th>Team deposits</th><th className="text-right">Agent reward</th></tr></thead>
                  <tbody>
                    {detail!.salaries.map((x, i) => (
                      <tr key={i} className="border-t border-[#263047]/60 text-white">
                        <td className="py-1">{x.day}</td><td>{x.rate}%</td><td>{agentRs(x.base)}</td><td className="text-right text-emerald-400">{agentRs(x.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {tab === "advance" && (
          <div className="space-y-3">
            <div className="p-4 bg-[#17223b] rounded-xl border border-[#263047] space-y-3">
              <div className="text-sm font-bold text-white">Advance</div>
              <p className="text-[11px] text-[#8290aa]">Advance is locked: it can't be played or withdrawn. When you release part of it, that part moves to the agent reward and becomes withdrawable (still not playable). Example: advance Rs 50,000 → release Rs 2,000 → advance Rs 48,000, agent reward +Rs 2,000.</p>
              <div className="grid md:grid-cols-2 gap-3">
                <Input value={advAmount} onChange={(e) => setAdvAmount(e.target.value.replace(/[^\d.]/g, ""))} placeholder="Amount (Rs)" inputMode="decimal" className="bg-[#0f1830] border-[#263047] text-white h-10 text-base" />
                <Input value={advNote} onChange={(e) => setAdvNote(e.target.value)} placeholder="Note (optional)" className="bg-[#0f1830] border-[#263047] text-white h-10" />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <Button disabled={busy} onClick={() => walletAction("advance_add")} className="bg-amber-500 hover:bg-amber-400 text-[#0b1021] font-bold text-xs h-10">+ Add advance</Button>
                <Button disabled={busy} onClick={() => walletAction("advance_release")} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs h-10">Release to agent reward</Button>
                <Button disabled={busy} onClick={() => walletAction("advance_remove")} className="bg-[#0f1830] hover:bg-[#1e2a44] text-white text-xs h-10">− Remove advance</Button>
                <Button disabled={busy} onClick={() => walletAction("salary_deduct")} className="bg-[#0f1830] hover:bg-[#1e2a44] text-white text-xs h-10">− Deduct agent reward</Button>
              </div>
              {advanceBal > 0 && (
                <div className="flex gap-1 flex-wrap text-[11px]">
                  <span className="text-[#8290aa] mr-1 self-center">Quick release:</span>
                  {[1000, 2000, 5000].filter((v) => v <= advanceBal).map((v) => (
                    <button key={v} onClick={() => setAdvAmount(String(v))} className="px-2 py-1 rounded bg-[#0f1830] text-white">{agentRs(v)}</button>
                  ))}
                  <button onClick={() => setAdvAmount(String(advanceBal))} className="px-2 py-1 rounded bg-[#0f1830] text-white">All {agentRs(advanceBal)}</button>
                </div>
              )}
            </div>
            <div className="p-3 bg-[#17223b] rounded-xl border border-[#263047]">
              <div className="text-xs font-bold text-white mb-2">Agent reward & advance history</div>
              {(wallet?.items.length ?? 0) === 0 ? (
                <div className="text-xs text-[#8290aa]">{wallet ? "Nothing yet." : "Loading… (if this stays empty, run agent-advance.sql)"}</div>
              ) : (
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-[12px]">
                    <tbody>
                      {wallet!.items.map((x, i) => (
                        <tr key={i} className="border-t border-[#263047]/60 text-white">
                          <td className="py-1.5 text-[#8290aa] whitespace-nowrap pr-2">{new Date(x.time).toLocaleString()}</td>
                          <td className="pr-2 font-semibold">{x.type}</td>
                          <td className="pr-2 text-[11px] text-[#8290aa]">{x.detail}</td>
                          <td className={`text-right font-bold ${x.amount >= 0 ? "text-emerald-400" : "text-red-400"}`}>{x.amount >= 0 ? "+" : "−"}{agentRs(Math.abs(x.amount))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "stats" && (
          <div className="space-y-3">
            <div className="grid md:grid-cols-2 gap-3">
              <AgentStatsGrid title={`Yesterday (${day})`} s={agent.yesterday} />
              <AgentStatsGrid title="Today so far (live)" s={agent.today} />
            </div>
            <div className="p-3 bg-[#17223b] rounded-xl border border-[#263047]">
              <div className="text-xs font-bold text-white mb-2">Daily history</div>
              {(detail?.history.length ?? 0) === 0 ? (
                <div className="text-xs text-[#8290aa]">No closed days yet.</div>
              ) : (
                <table className="w-full text-[12px]">
                  <thead><tr className="text-[#8290aa] text-left"><th className="py-1">Day</th><th>Team bets</th><th>Team deposits</th><th className="text-right">Commission</th></tr></thead>
                  <tbody>
                    {detail!.history.map((h) => (
                      <tr key={h.day} className="border-t border-[#263047]/60 text-white">
                        <td className="py-1">{h.day}</td><td>{agentRs(h.team_bet)}</td><td>{agentRs(h.team_deposit)}</td><td className="text-right text-emerald-400">{agentRs(h.commission)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {tab === "team" && (
          <div className="p-3 bg-[#17223b] rounded-xl border border-[#263047] space-y-2">
            {(detail?.members.length ?? 0) === 0 ? (
              <div className="text-xs text-[#8290aa]">No team members.</div>
            ) : (
              <>
                <div className="text-[11px] text-[#8290aa]">Tap ✎ to add a nickname, mark Active Base / Deposit Base, or make a member Agent / Head agent.</div>
                {detail!.members.map((m) => {
                  const note = notes[m.uid] || {};
                  const rk = rankOf(m.phone);
                  return (
                    <div key={m.phone} className="p-3 rounded-lg bg-[#0f1830] border border-[#263047]">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          {note.nick && <div className="text-[13px] font-bold text-[#21d9cc] truncate">{note.nick}</div>}
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <span className="font-mono text-white font-semibold">{m.phone}</span>
                            <span className="text-[11px] text-[#8290aa]">UID {m.uid}</span>
                          </div>
                          <MemberTags rank={rk} base={note.base} />
                        </div>
                        <button onClick={() => setEditing(editing === m.phone ? null : m.phone)} className="shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-md bg-[#17223b] border border-[#263047] text-[#21d9cc] hover:border-[#21d9cc]/60">✎ Edit</button>
                      </div>
                      <div className="grid grid-cols-3 gap-2 mt-2 text-[11px]">
                        <div><div className="text-[#8290aa]">Level</div><div className="text-white font-semibold">{m.level === 1 ? "Direct" : `Level ${m.level}`}</div></div>
                        <div><div className="text-[#8290aa]">Total deposit</div><div className="text-amber-300 font-semibold">{agentRs(m.deposit)}</div></div>
                        <div className="text-right"><div className="text-[#8290aa]">Joined</div><div className="text-white">{new Date(m.joined).toLocaleDateString()}</div></div>
                      </div>
                      {editing === m.phone && <MemberEditor uid={m.uid} phone={m.phone} rank={rk} onDone={() => setEditing(null)} onRankChanged={onChanged} />}
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* Agent role box inside the user profile (Users section). Marking a user  */
/* copies them into the Agents section; they stay in Users as well.       */
function UserAgentRole({ phone }: { phone: string }) {
  const [info, setInfo] = useState<Awaited<ReturnType<typeof loadWalletLog>>>(null);
  const [msg, setMsg] = useState("");
  const load = () => loadWalletLog(phone).then(setInfo);
  useEffect(() => { load(); }, [phone]);
  const role = !info?.marked ? "none" : info.rank;
  const set = async (rank: "agent" | "head" | "none") => {
    const r: any = await SW.rpc("admin_agent_set_rank", { p_token: SW.getAdminToken(), p_phone: phone, p_rank: rank });
    if (!r.ok) return setMsg(agentErr(r));
    setMsg(rank === "none" ? "Removed from Agents section" : `Added to Agents section as ${rank === "head" ? "Head agent" : "Agent"}`);
    load();
    SW.adminRefreshNow();
  };
  return (
    <div className="p-4 bg-[#141d33] rounded-xl border border-[#263047] space-y-3">
      <h4 className="text-xs font-bold text-white flex items-center gap-1.5"><UserCheck className="w-4 h-4 text-violet-400" /> Agent role</h4>
      <div className="grid grid-cols-3 gap-2">
        {([["none", "Not agent"], ["agent", "Agent · 7%"], ["head", "Head agent · 12%"]] as const).map(([k, l]) => (
          <Button key={k} onClick={() => set(k)} className={`text-xs h-9 ${role === k ? (k === "head" ? "bg-violet-500 text-white" : k === "agent" ? "bg-sky-500 text-white" : "bg-[#263047] text-white") : "bg-[#1b253d] text-[#8290aa] hover:text-white"}`}>{l}</Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="p-2 rounded-lg bg-[#1b253d]"><div className="text-[#8290aa]">Agent reward (withdraw only)</div><div className="font-bold text-sky-300">{agentRs(info?.salary ?? 0)}</div></div>
        <div className="p-2 rounded-lg bg-[#1b253d]"><div className="text-[#8290aa]">Advance (locked)</div><div className="font-bold text-amber-400">{agentRs(info?.advance ?? 0)}</div></div>
      </div>
      <div className="text-[10px] text-[#8290aa]">Money added with “Add Balance” above is playable. Agent reward and advance are added from the Agents section.</div>
      {msg && <div className="text-[11px] text-emerald-400">{msg}</div>}
    </div>
  );
}

function UsersView({
  users,
  onSelectUser,
  onDeleted,
}: {
  users: UserAccount[];
  onSelectUser: (u: UserAccount) => void;
  onDeleted: (phones: string[]) => void;
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const isProtected = (u: UserAccount) => !!u.isStaff || u.phone === ADMIN_PHONE;

  const filtered = users.filter(
    (u) =>
      u.phone.includes(searchTerm) ||
      u.uid.includes(searchTerm) ||
      (u.notes && u.notes.toLowerCase().includes(searchTerm.toLowerCase()))
  );
  const pickable = filtered.filter((u) => !isProtected(u));
  // only count picks that still exist in the list
  const pickedNow = users.filter((u) => picked.has(u.phone) && !isProtected(u)).map((u) => u.phone);
  const allPicked = pickable.length > 0 && pickable.every((u) => picked.has(u.phone));
  const toggle = (phone: string) => setPicked((prev) => {
    const n = new Set(prev);
    if (n.has(phone)) n.delete(phone); else n.add(phone);
    return n;
  });
  const toggleAll = () => setPicked((prev) => {
    const n = new Set(prev);
    if (allPicked) pickable.forEach((u) => n.delete(u.phone)); else pickable.forEach((u) => n.add(u.phone));
    return n;
  });
  const deleteSelected = async () => {
    setBusy(true);
    const gone = await deleteAccountsForever(pickedNow);
    setBusy(false);
    if (!gone.length) return;
    setPicked((prev) => { const n = new Set(prev); gone.forEach((g) => n.delete(g)); return n; });
    onDeleted(gone);
  };

  return (
    <div className="admin-panel p-5 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base font-bold text-white">User Accounts & Player Profiles</h3>
          <p className="text-xs text-[#8290aa]">Search players, inspect details, add/deduct balance & manage restrictions</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#8290aa] absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search Phone, UID, Note..."
            className="w-full bg-[#17223b] border border-[#263047] rounded-xl pl-9 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#635bff]"
          />
        </div>
      </div>

      {/* Bulk permanent delete */}
      <div className="flex items-center justify-between flex-wrap gap-2 rounded-xl border border-[#263047] bg-[#0d1424] px-3 py-2">
        <label className="flex items-center gap-2 text-xs text-[#8290aa] cursor-pointer select-none">
          <input type="checkbox" checked={allPicked} onChange={toggleAll} disabled={!pickable.length} className="w-4 h-4 accent-[#ef4444]" />
          Select all {pickable.length ? `(${pickable.length})` : ""}
        </label>
        <div className="flex items-center gap-2">
          {pickedNow.length > 0 && (
            <button onClick={() => setPicked(new Set())} className="text-[11px] text-[#8290aa] hover:text-white">Clear</button>
          )}
          <Button
            onClick={deleteSelected}
            disabled={!pickedNow.length || busy}
            size="sm"
            className="bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white text-[11px] h-7 px-3 rounded-lg flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {busy ? "Deleting..." : `Delete permanently${pickedNow.length ? ` (${pickedNow.length})` : ""}`}
          </Button>
        </div>
      </div>

      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-xs text-[#edf1fa]">
          <thead>
            <tr className="border-b border-[#263047] text-[#8290aa]">
              <th className="py-2.5 pl-3 pr-0 w-6" />
              <th className="py-2.5 px-3">UID & Phone</th>
              <th className="py-2.5 px-3">Balance</th>
              <th className="py-2.5 px-3">Total Deposit</th>
              <th className="py-2.5 px-3">Total Withdraw</th>
              <th className="py-2.5 px-3">VIP</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.phone} className={`border-b border-[#1c263d] hover:bg-white/[0.02] ${picked.has(u.phone) ? "bg-red-500/[0.06]" : ""}`}>
                <td className="py-3 pl-3 pr-0">
                  <input
                    type="checkbox"
                    checked={picked.has(u.phone)}
                    onChange={() => toggle(u.phone)}
                    disabled={isProtected(u)}
                    title={isProtected(u) ? "Staff accounts can't be deleted" : "Select"}
                    className="w-4 h-4 accent-[#ef4444] disabled:opacity-30"
                  />
                </td>
                <td className="py-3 px-3">
                  <div className="font-mono font-bold text-white flex items-center gap-1.5">
                    {u.phone}
                    {(u.isStaff || u.phone === ADMIN_PHONE) && (
                      <span className="text-[9px] bg-[#635bff] px-1.5 py-0.5 rounded text-white font-sans font-bold">Staff</span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#8290aa] font-mono">UID: {u.uid}</div>
                </td>
                <td className="py-3 px-3 font-semibold text-[#21d9cc]">Rs {u.balance.toLocaleString()}</td>
                <td className="py-3 px-3 text-emerald-400">Rs {u.totalDeposit.toLocaleString()}</td>
                <td className="py-3 px-3 text-blue-400">Rs {u.totalWithdraw.toLocaleString()}</td>
                <td className="py-3 px-3">
                  <span className="bg-amber-500/15 text-amber-300 font-bold px-2 py-0.5 rounded border border-amber-500/30 text-[10px]">
                    VIP{u.vipLevel}
                  </span>
                </td>
                <td className="py-3 px-3">
                  <div className="flex flex-wrap gap-1">
                    {u.isSuspended ? (
                      <span className="bg-red-500/15 text-red-400 text-[10px] px-1.5 py-0.5 rounded font-semibold border border-red-500/30">
                        Suspended
                      </span>
                    ) : (
                      <span className="bg-emerald-500/15 text-emerald-400 text-[10px] px-1.5 py-0.5 rounded font-semibold border border-emerald-500/30">
                        Active
                      </span>
                    )}
                    {u.depositRestricted && (
                      <span className="bg-orange-500/15 text-orange-400 text-[10px] px-1.5 py-0.5 rounded border border-orange-500/30">
                        Dep Blocked
                      </span>
                    )}
                    {u.withdrawRestricted && (
                      <span className="bg-purple-500/15 text-purple-400 text-[10px] px-1.5 py-0.5 rounded border border-purple-500/30">
                        Wth Blocked
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-3 px-3 text-right">
                  <Button
                    onClick={() => onSelectUser(u)}
                    size="sm"
                    className="bg-[#1e2a44] hover:bg-[#28385c] text-white text-[11px] py-1 px-2.5 h-7 rounded-lg"
                  >
                    Manage User →
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// User Detail Modal / Drawer
/**
 * Store what the player should see as "wager left" after an admin change.
 * Works from the player's live numbers, so it is correct whatever the server did.
 */
async function setShownLeft(phone: string, shownLeft: number) {
  const p = await freshPlayer(phone);
  if (!p) return;
  const note = splitNotes(p.notes || "").note;
  const R = p.wager_required, D = p.wager_done, realLeft = Math.max(0, R - D);
  let w: WagerTag | undefined;
  if (R > 0 && realLeft > 0.01 && Math.abs(shownLeft - realLeft) >= 0.01) {
    const S = Math.max(0, Math.min(R, (Math.max(0, shownLeft) * R) / realLeft));
    w = { r: R, s: Math.round(S * 100) / 100, d: D };
  }
  if (JSON.stringify(note.w ?? null) === JSON.stringify(w ?? null)) return;
  await SW.adminUpdatePlayer(phone, {
    suspended: !!p.suspended, depositRestricted: !!p.deposit_restricted, withdrawRestricted: !!p.withdraw_restricted,
    notes: joinNotes(p.notes || "", { ...note, w }),
  });
}

/* Manage user > Wager: shows the live wager and lets the admin add, deduct or remove it. */
function UserWagerBox({ phone }: { phone: string }) {
  const [pl, setPl] = useState<Awaited<ReturnType<typeof freshPlayer>>>(undefined);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const load = async () => setPl(await freshPlayer(phone));
  useEffect(() => { load(); }, [phone]);

  const R = pl?.wager_required ?? 0, D = pl?.wager_done ?? 0;
  const left = Math.max(0, R - D);
  const tag = pl ? splitNotes(pl.notes || "").note.w ?? null : null;
  const seen = wagerView(R, D, tag);
  const rs = (n: number) => `Rs ${(Math.round(n * 100) / 100).toLocaleString()}`;

  const run = async (label: string, fn: () => Promise<{ ok: boolean; message?: string }>) => {
    setBusy(true); setMsg(null);
    try {
      const r = await fn();
      if (!r.ok) { setMsg({ ok: false, text: r.message || "Failed" }); return; }
      setMsg({ ok: true, text: label });
      setAmount(""); setReason("");
      await load();
      SW.adminRefreshNow();
    } finally { setBusy(false); }
  };
  const amt = () => {
    const a = Math.round((parseFloat(amount) || 0) * 100) / 100;
    if (!(a > 0)) { setMsg({ ok: false, text: "Enter a wager amount." }); return 0; }
    if (!reason.trim()) { setMsg({ ok: false, text: "Enter a reason." }); return 0; }
    return a;
  };

  const add = () => {
    const a = amt(); if (!a) return;
    const shownBefore = seen.left;
    run(`Added ${rs(a)} wager. Player now sees ${rs(shownBefore + a)} left.`, async () => {
      const r = await SW.adminAddWager(phone, a, reason.trim());
      if (r.ok) await setShownLeft(phone, shownBefore + a);
      return r;
    });
  };
  const deduct = () => {
    const a = amt(); if (!a) return;
    if (left <= 0) { setMsg({ ok: false, text: "This player has no wager to deduct." }); return; }
    const cut = Math.min(a, left);
    const newLeft = Math.round((left - cut) * 100) / 100;
    const newShown = Math.max(0, Math.round((seen.left - cut * seen.rate) * 100) / 100);
    run(newLeft > 0 ? `Deducted ${rs(cut)} wager. ${rs(newLeft)} left (player sees ${rs(newShown)}).` : "Wager fully removed.", async () => {
      const c = await SW.adminClearWager(phone, `Deduct ${cut}: ${reason.trim()}`);
      if (!c.ok || newLeft <= 0) { if (c.ok) await setShownLeft(phone, 0); return c; }
      const r = await SW.adminAddWager(phone, newLeft, `Remaining after deduct: ${reason.trim()}`);
      if (!r.ok) return r;
      // make sure exactly the new amount is left, whatever the server kept as "bet so far"
      const p = await freshPlayer(phone);
      const gap = p ? Math.round((newLeft - Math.max(0, p.wager_required - p.wager_done)) * 100) / 100 : 0;
      if (gap > 0.01) await SW.adminAddWager(phone, gap, `Remaining after deduct: ${reason.trim()}`);
      await setShownLeft(phone, newShown);
      return r;
    });
  };
  const removeAll = () => {
    if (left <= 0) { setMsg({ ok: false, text: "This player has no wager to remove." }); return; }
    if (!reason.trim()) { setMsg({ ok: false, text: "Enter a reason." }); return; }
    if (!confirm(`Remove the whole wager (${rs(left)}) for ${phone}?`)) return;
    run("Wager removed. The player can withdraw.", async () => {
      const c = await SW.adminClearWager(phone, reason.trim());
      if (c.ok) await setShownLeft(phone, 0);
      return c;
    });
  };

  return (
    <div className="p-4 bg-[#141d33] rounded-xl border border-[#263047] space-y-3">
      <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
        <Percent className="w-4 h-4 text-amber-400" /> Wager (betting requirement)
      </h4>
      {!pl ? (
        <div className="text-[11px] text-[#8290aa]">Loading…</div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div className="p-2 rounded-lg bg-[#17223b]"><div className="text-[10px] text-[#8290aa]">Required</div><div className="text-xs font-bold font-mono text-white">{rs(R)}</div></div>
          <div className="p-2 rounded-lg bg-[#17223b]"><div className="text-[10px] text-[#8290aa]">Bet so far</div><div className="text-xs font-bold font-mono text-blue-300">{rs(Math.min(D, R))}</div></div>
          <div className="p-2 rounded-lg bg-[#17223b]"><div className="text-[10px] text-[#8290aa]">Remaining</div><div className={`text-xs font-bold font-mono ${left > 0 ? "text-amber-300" : "text-emerald-400"}`}>{rs(left)}</div></div>
          <div className="p-2 rounded-lg bg-[#17223b]"><div className="text-[10px] text-[#8290aa]">Player sees left</div><div className="text-xs font-bold font-mono text-[#c9d2e3]">{rs(seen.left)}</div>{seen.rate < 0.999 && left > 0 ? <div className="text-[9px] text-[#8290aa]">bets count {Math.round(seen.rate * 100)}%</div> : null}</div>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-[11px] text-[#8290aa] block mb-1">Wager amount (PKR)</label>
          <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 1000" className="w-full bg-[#1b253d] border border-[#263047] rounded-lg px-3 py-1.5 text-xs text-white" />
        </div>
        <div>
          <label className="text-[11px] text-[#8290aa] block mb-1">Reason</label>
          <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Bonus wager, Correction" className="w-full bg-[#1b253d] border border-[#263047] rounded-lg px-3 py-1.5 text-xs text-white" />
        </div>
      </div>
      {msg && <div className={`text-[11px] ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</div>}
      <div className="flex gap-2">
        <Button disabled={busy} onClick={add} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-1.5 rounded-lg">
          <PlusCircle className="w-4 h-4 mr-1" /> Add wager
        </Button>
        <Button disabled={busy} onClick={deduct} className="flex-1 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs py-1.5 rounded-lg">
          <MinusCircle className="w-4 h-4 mr-1" /> Deduct wager
        </Button>
        <Button disabled={busy} onClick={removeAll} className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs py-1.5 rounded-lg">
          <Trash2 className="w-4 h-4 mr-1" /> Remove all
        </Button>
      </div>
      <p className="text-[10px] text-[#8290aa]">Add puts more betting on top of what is left. Deduct lowers what is left by the amount. Remove all clears it so the player can withdraw.</p>
    </div>
  );
}

function UserDetailModal({
  user,
  onClose,
  onSave,
  onDelete,
}: {
  user: UserAccount;
  onClose: () => void;
  onSave: (u: UserAccount) => void;
  onDelete: () => void;
}) {
  const [currentUser, setCurrentUser] = useState<UserAccount>({ ...user });
  const [adjustAmount, setAdjustAmount] = useState<string>("");
  const [adjustReason, setAdjustReason] = useState<string>("");
  const [feedback, setFeedback] = useState<string>("");

  const adjust = async (pin: string, delta: number) => {
    const r = await SW.adminAdjustBalance(pin, currentUser.phone, delta, adjustReason || (delta > 0 ? "Direct adjustment" : "Direct deduction"));
    if (!r.ok) { setFeedback(r.message || "Failed"); return; }
    const p = r.player;
    setCurrentUser({ ...currentUser, balance: Number(p?.balance ?? currentUser.balance), notes: p?.notes ?? currentUser.notes });
    setAdjustAmount("");
    setAdjustReason("");
    setFeedback(`Done. Rs ${Math.abs(delta).toLocaleString()} ${delta > 0 ? "added to" : "deducted from"} balance. Saved instantly.`);
    SW.adminRefreshNow();
  };

  const handleAddBalance = (pin: string) => {
    const amt = parseFloat(adjustAmount);
    if (isNaN(amt) || amt <= 0) {
      setFeedback("Please enter a valid amount to add.");
      return;
    }
    adjust(pin, amt);
  };

  const handleDeductBalance = (pin: string) => {
    const amt = parseFloat(adjustAmount);
    if (isNaN(amt) || amt <= 0) {
      setFeedback("Please enter a valid amount to deduct.");
      return;
    }
    if (amt > currentUser.balance) {
      setFeedback("Deduct amount exceeds current user balance!");
      return;
    }
    adjust(pin, -amt);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#11182a] border border-[#263047] rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="p-5 border-b border-[#263047] flex items-center justify-between sticky top-0 bg-[#11182a] z-10">
          <div>
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <Users className="w-5 h-5 text-[#21d9cc]" /> User Profile: {currentUser.phone}
            </h3>
            <p className="text-xs text-[#8290aa]">UID: {currentUser.uid} • Joined: {currentUser.registeredAt}</p>
          </div>
          <button onClick={onClose} className="text-[#8290aa] hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {feedback && (
            <div className="p-3 bg-[#21d9cc]/10 border border-[#21d9cc]/30 rounded-xl text-[#21d9cc] text-xs flex items-center gap-2">
              <CircleCheck className="w-4 h-4 shrink-0" />
              {feedback}
            </div>
          )}

          {/* Account Balance Banner */}
          <div className="grid grid-cols-3 gap-3 p-4 bg-[#17223b] rounded-xl border border-[#263047] text-center">
            <div>
              <div className="text-[11px] text-[#8290aa]">Current Balance</div>
              <div className="text-lg font-bold text-[#21d9cc] font-mono">Rs {currentUser.balance.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#8290aa]">Total Deposit</div>
              <div className="text-base font-bold text-emerald-400 font-mono">Rs {currentUser.totalDeposit.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#8290aa]">Total Withdraw</div>
              <div className="text-base font-bold text-blue-400 font-mono">Rs {currentUser.totalWithdraw.toLocaleString()}</div>
            </div>
          </div>

          {/* Add & Deduct Balance Section */}
          <div className="p-4 bg-[#141d33] rounded-xl border border-[#263047] space-y-3">
            <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-amber-400" /> Manual Balance Adjustment
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-[#8290aa] block mb-1">Adjustment Amount (PKR)</label>
                <input
                  type="number"
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(e.target.value)}
                  placeholder="e.g. 500"
                  className="w-full bg-[#1b253d] border border-[#263047] rounded-lg px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-[#8290aa] block mb-1">Reason / Note</label>
                <input
                  type="text"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="e.g. Bonus, Refund, Penalty"
                  className="w-full bg-[#1b253d] border border-[#263047] rounded-lg px-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <Button
                onClick={() => withPin(`Credit Rs ${adjustAmount || 0} to ${currentUser.phone}`, handleAddBalance)}
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-1.5 rounded-lg"
              >
                <PlusCircle className="w-4 h-4 mr-1" /> Add Balance (+)
              </Button>
              <Button
                onClick={() => withPin(`Deduct Rs ${adjustAmount || 0} from ${currentUser.phone}`, handleDeductBalance)}
                className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs py-1.5 rounded-lg"
              >
                <MinusCircle className="w-4 h-4 mr-1" /> Deduct Balance (-)
              </Button>
            </div>
          </div>

          {/* Wager: current numbers + add / deduct / remove */}
          <UserWagerBox phone={currentUser.phone} />

          {/* Agent role: copies the user into the Agents section */}
          <UserAgentRole phone={currentUser.phone} />

          {/* Status & Restrictions Toggles */}
          <div className="p-4 bg-[#141d33] rounded-xl border border-[#263047] space-y-4">
            <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-purple-400" /> Account Status & Restrictions
            </h4>

            <div className="flex items-center justify-between py-1 border-b border-[#1f2c47]">
              <div>
                <div className="text-xs font-semibold text-white">Suspend Account</div>
                <div className="text-[10px] text-[#8290aa]">User will be blocked from logging into the platform</div>
              </div>
              <Switch
                checked={currentUser.isSuspended ?? false}
                onCheckedChange={(c) => setCurrentUser({ ...currentUser, isSuspended: c })}
              />
            </div>

            <div className="flex items-center justify-between py-1 border-b border-[#1f2c47]">
              <div>
                <div className="text-xs font-semibold text-white">Deposit Restriction</div>
                <div className="text-[10px] text-[#8290aa]">User cannot create new deposit orders or scan QR</div>
              </div>
              <Switch
                checked={currentUser.depositRestricted ?? false}
                onCheckedChange={(c) => setCurrentUser({ ...currentUser, depositRestricted: c })}
              />
            </div>

            <div className="flex items-center justify-between py-1">
              <div>
                <div className="text-xs font-semibold text-white">Withdrawal Restriction</div>
                <div className="text-[10px] text-[#8290aa]">User cannot request balance cashouts</div>
              </div>
              <Switch
                checked={currentUser.withdrawRestricted ?? false}
                onCheckedChange={(c) => setCurrentUser({ ...currentUser, withdrawRestricted: c })}
              />
            </div>
          </div>

          {/* Operator Internal Notes */}
          <div>
            <label className="text-xs font-semibold text-[#8290aa] block mb-1">Operator Notes</label>
            <textarea
              value={currentUser.notes || ""}
              onChange={(e) => setCurrentUser({ ...currentUser, notes: e.target.value })}
              rows={3}
              className="w-full bg-[#17223b] border border-[#263047] rounded-xl p-3 text-xs text-white"
            />
          </div>
        </div>

        <div className="p-4 border-t border-[#263047] bg-[#0d1424] flex items-center justify-end gap-3 sticky bottom-0">
          {!(currentUser.isStaff || currentUser.phone === ADMIN_PHONE) && (
            <Button
              onClick={onDelete}
              className="mr-auto bg-red-600/15 hover:bg-red-600 border border-red-500/40 text-red-400 hover:text-white font-bold text-xs px-3 py-2 rounded-xl flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete account permanently
            </Button>
          )}
          <Button onClick={onClose} variant="ghost" className="text-xs text-[#8290aa] hover:text-white">
            Cancel
          </Button>
          <Button
            onClick={() => onSave(currentUser)}
            className="bg-[#21d9cc] hover:bg-[#1bc4b8] text-[#0b1021] font-bold text-xs px-5 py-2 rounded-xl"
          >
            Save User Changes
          </Button>
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 4. DEPOSITS CASHIER VIEW (Pending / Completed / Rejected)
// -------------------------------------------------------------
function DepositsManagerView({
  deposits,
  users,
  onSaveDeposits,
  onSaveUsers,
  onViewScreenshot,
}: {
  deposits: DepositOrder[];
  users: UserAccount[];
  onSaveDeposits: (d: DepositOrder[]) => void;
  onSaveUsers: (u: UserAccount[]) => void;
  onViewScreenshot: (url: string) => void;
}) {
  const [tab, setTab] = useState<"Pending" | "Completed" | "Rejected">("Pending");

  const filtered = deposits.filter((d) => d.status === tab);

  // Approve / reject runs on the server right away: no Publish needed
  const handleApprove = async (order: DepositOrder) => {
    const pre = await freshPlayer(order.userPhone);
    const r = await SW.adminDecideDeposit(order.id, true);
    if (!r.ok) { alert(r.message || "Could not approve"); return; }
    const realW = Number(r['wager']) || 0;
    if (realW > 0) {
      const c = getBonusConfig(), no = Number(r['deposit_no']) || 1;
      const x = no === 1 ? c.wagerFirstX : no === 2 ? c.wagerSecondX : c.wagerNextX;
      await tagShownWager(order.userPhone, pre, realW, shownFor(realW, x));
    }
    SW.adminRefreshNow();
    alert(
      `Deposit approved\n\nDeposit: Rs ${Number(r['deposit']).toLocaleString()}\nDeposit bonus: Rs ${Number(r['bonus']).toLocaleString()}` +
        (Number(r['first_bonus']) > 0 ? `\nFirst deposit bonus: Rs ${Number(r['first_bonus']).toLocaleString()}` : "") +
        `\nTotal credited: Rs ${Number(r['total']).toLocaleString()}\nWager added (deposit #${r['deposit_no']}): Rs ${Number(r['wager']).toLocaleString()}` +
        `\nPlayer sees: Rs ${shownFor(Number(r['wager']) || 0, (() => { const c = getBonusConfig(), no = Number(r['deposit_no']) || 1; return no === 1 ? c.wagerFirstX : no === 2 ? c.wagerSecondX : c.wagerNextX; })()).toLocaleString()}`,
    );
  };

  const handleReject = async (order: DepositOrder) => {
    const reason = prompt("Enter Rejection Reason for this deposit:", "Incorrect TID or payment unverified");
    if (reason === null) return;
    const r = await SW.adminDecideDeposit(order.id, false, reason);
    if (!r.ok) { alert(r.message || "Could not reject"); return; }
    SW.adminRefreshNow();
  };

  return (
    <div className="admin-panel p-5 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base font-bold text-white">Deposit Requests Queue</h3>
          <p className="text-xs text-[#8290aa]">Verify incoming payments, review transaction IDs, proofs, and credit user balance</p>
        </div>

        {/* 3 Dedicated Tabs */}
        <div className="flex bg-[#17223b] p-1 rounded-xl border border-[#263047]">
          {(["Pending", "Completed", "Rejected"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                tab === t ? "bg-[#21d9cc] text-[#0b1021]" : "text-[#8290aa] hover:text-white"
              }`}
            >
              {t} ({deposits.filter((d) => d.status === t).length})
            </button>
          ))}
        </div>
      </div>

      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-xs text-[#edf1fa]">
          <thead>
            <tr className="border-b border-[#263047] text-[#8290aa]">
              <th className="py-2.5 px-3">Order & Time</th>
              <th className="py-2.5 px-3">User</th>
              <th className="py-2.5 px-3">Method</th>
              <th className="py-2.5 px-3">Sender Details</th>
              <th className="py-2.5 px-3">TRX ID</th>
              <th className="py-2.5 px-3">Amount</th>
              <th className="py-2.5 px-3">Proof</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-[#8290aa]">
                  No {tab.toLowerCase()} deposit orders found.
                </td>
              </tr>
            ) : (
              filtered.map((d) => (
                <tr key={d.id} className="border-b border-[#1c263d]">
                  <td className="py-3 px-3">
                    <div className="font-mono font-bold text-white">{d.id}</div>
                    <div className="text-[10px] text-[#8290aa]">{d.createdAt}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-mono text-white">{d.userPhone}</div>
                    <div className="text-[10px] text-[#8290aa]">UID: {d.userId}</div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="bg-[#1e2a44] text-[#21d9cc] px-2 py-0.5 rounded text-[10px] font-semibold border border-[#263047]">
                      {d.method}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <div className="text-white font-medium">{d.senderAccountTitle}</div>
                    <div className="font-mono text-[10px] text-[#8290aa]">{d.senderAccountNumber}</div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="font-mono bg-[#11182a] px-2 py-1 rounded text-amber-300 font-bold border border-[#263047]">
                      {d.trxId}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-bold text-emerald-400 font-mono text-sm">
                    Rs {d.amount.toLocaleString()}
                  </td>
                  <td className="py-3 px-3">
                    {d.screenshotUrl ? (
                      <button
                        onClick={() => onViewScreenshot(d.screenshotUrl)}
                        className="w-10 h-10 rounded-lg overflow-hidden border border-[#263047] hover:border-[#21d9cc] transition-colors"
                      >
                        <img src={d.screenshotUrl} alt="Receipt" className="w-full h-full object-cover" />
                      </button>
                    ) : (
                      <span className="text-[10px] text-[#8290aa]">No proof</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right">
                    {d.status === "Pending" ? (
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          onClick={() => handleApprove(d)}
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] h-7 px-2.5 rounded-lg"
                        >
                          Approve
                        </Button>
                        <Button
                          onClick={() => handleReject(d)}
                          size="sm"
                          className="bg-rose-600 hover:bg-rose-500 text-white text-[11px] h-7 px-2.5 rounded-lg"
                        >
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          d.status === "Completed"
                            ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                            : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                        }`}
                      >
                        {d.status}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 5. WITHDRAWALS CASHIER VIEW (Pending / Approved / Rejected)
// -------------------------------------------------------------
function WithdrawalsManagerView({
  withdrawals,
  users,
  onSaveWithdrawals,
  onSaveUsers,
}: {
  withdrawals: WithdrawalOrder[];
  users: UserAccount[];
  onSaveWithdrawals: (w: WithdrawalOrder[]) => void;
  onSaveUsers: (u: UserAccount[]) => void;
}) {
  const [tab, setTab] = useState<"Pending" | "Approved" | "Rejected">("Pending");
  const [wagerFor, setWagerFor] = useState<{ order: WithdrawalOrder; mode: "reject" | "add" } | null>(null);
  const [riskFor, setRiskFor] = useState<WithdrawalOrder | null>(null);

  const filtered = withdrawals.filter((w) => w.status === tab);
  const flagged = (w: WithdrawalOrder) => !!w.crossBetWarning || (users.find((u) => u.phone === w.userPhone)?.riskCount ?? 0) >= 2;

  const handleApprove = async (order: WithdrawalOrder) => {
    if (flagged(order) && !confirm("This player has a CROSS / DOUBLE BET warning. Approve the payout anyway?")) return;
    const r = await SW.adminDecideWithdrawal(order.id, true);
    if (!r.ok) { alert(r.message || "Could not approve"); return; }
    SW.adminRefreshNow();
  };

  const handleAddWager = async (order: WithdrawalOrder, amount: number, shown: number, reason: string) => {
    const pre = await freshPlayer(order.userPhone);
    const r = await SW.adminAddWager(order.userPhone, amount, reason);
    if (!r.ok) { alert(r.message || "Could not add wager"); return; }
    await tagShownWager(order.userPhone, pre, amount, shown);
    SW.adminRefreshNow();
  };

  // reject = refund to the player + required wager, all on the server
  const handleReject = async (order: WithdrawalOrder, reason: string, wager: number, shown: number) => {
    const pre = await freshPlayer(order.userPhone);
    const r = await SW.adminDecideWithdrawal(order.id, false, reason, wager);
    if (!r.ok) { alert(r.message || "Could not reject"); return; }
    if (wager > 0) await tagShownWager(order.userPhone, pre, wager, shown);
    SW.adminRefreshNow();
  };

  return (
    <div className="admin-panel p-5 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base font-bold text-white">Withdrawal Cashout Requests</h3>
          <p className="text-xs text-[#8290aa]">Review payout destination, approve disbursements, or reject and refund balance</p>
        </div>

        {/* 3 Dedicated Tabs */}
        <div className="flex bg-[#17223b] p-1 rounded-xl border border-[#263047]">
          {(["Pending", "Approved", "Rejected"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                tab === t ? "bg-[#21d9cc] text-[#0b1021]" : "text-[#8290aa] hover:text-white"
              }`}
            >
              {t} ({withdrawals.filter((w) => w.status === t).length})
            </button>
          ))}
        </div>
      </div>

      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-xs text-[#edf1fa]">
          <thead>
            <tr className="border-b border-[#263047] text-[#8290aa]">
              <th className="py-2.5 px-3">Request ID & Time</th>
              <th className="py-2.5 px-3">User</th>
              <th className="py-2.5 px-3">Method</th>
              <th className="py-2.5 px-3">Destination Account</th>
              <th className="py-2.5 px-3">Amount</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#8290aa]">
                  No {tab.toLowerCase()} withdrawal requests found.
                </td>
              </tr>
            ) : (
              filtered.map((w) => (
                <tr key={w.id} className="border-b border-[#1c263d]">
                  <td className="py-3 px-3">
                    <div className="font-mono font-bold text-white">{w.id}</div>
                    <div className="text-[10px] text-[#8290aa]">{w.createdAt}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-mono text-white">{w.userPhone}</div>
                    <div className="text-[10px] text-[#8290aa]">UID: {w.userId}</div>
                    {flagged(w) && (
                      <button onClick={() => setRiskFor(w)} className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
                        <ShieldAlert className="w-3 h-3" /> CROSS BET WARNING
                      </button>
                    )}
                    {w.wagerAdded ? <div className="mt-1 text-[10px] text-amber-300">Wager +Rs {w.wagerAdded.toLocaleString()} · {w.wagerReason}</div> : null}
                    {w.status === "Rejected" && w.rejectionReason ? <div className="mt-0.5 text-[10px] text-rose-300">Reason: {w.rejectionReason}</div> : null}
                  </td>
                  <td className="py-3 px-3">
                    <span className="bg-[#1e2a44] text-[#21d9cc] px-2 py-0.5 rounded text-[10px] font-semibold border border-[#263047]">
                      {w.method}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <div className="text-white font-medium">{w.accountTitle}</div>
                    <div className="font-mono text-[10px] text-[#8290aa]">{w.accountNumber}</div>
                  </td>
                  <td className="py-3 px-3 font-bold text-blue-400 font-mono text-sm">
                    Rs {w.amount.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right">
                    {w.status === "Pending" ? (
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          onClick={() => handleApprove(w)}
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] h-7 px-2.5 rounded-lg"
                        >
                          Approve Payout
                        </Button>
                        <Button
                          onClick={() => setWagerFor({ order: w, mode: "reject" })}
                          size="sm"
                          className="bg-rose-600 hover:bg-rose-500 text-white text-[11px] h-7 px-2.5 rounded-lg"
                        >
                          Reject & Refund
                        </Button>
                        <Button
                          onClick={() => setWagerFor({ order: w, mode: "add" })}
                          size="sm"
                          className="bg-amber-600 hover:bg-amber-500 text-white text-[11px] h-7 px-2.5 rounded-lg"
                        >
                          + Wager
                        </Button>
                      </div>
                    ) : (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          w.status === "Approved"
                            ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                            : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                        }`}
                      >
                        {w.status}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {wagerFor && (() => {
        const o = wagerFor.order;
        const firstDep = (users.find((u) => u.phone === o.userPhone)?.depositCount ?? 0) <= 1;
        const cross = flagged(o); // cross bet: 3x real wager. First deposit players see 2x, later deposits see the full 3x
        return (
          <WagerModal
            title={wagerFor.mode === "reject" ? `Reject withdrawal ${o.id}` : `Add wager · ${o.userPhone}`}
            subtitle={wagerFor.mode === "reject" ? `Rs ${o.amount.toLocaleString()} will be refunded to the player. Pick the wager and enter a reason.` : "The player must bet this before withdrawing again."}
            confirmLabel={wagerFor.mode === "reject" ? "Reject, refund & add wager" : "Add wager"}
            base={o.amount}
            defaultX={wagerFor.mode === "reject" && cross ? 3 : 2}
            firstDeposit={firstDep}
            defaultReason={wagerFor.mode === "reject" ? (flagged(o) ? "Cross / double betting detected" : "Betting requirement not met") : ""}
            onClose={() => setWagerFor(null)}
            onConfirm={(amount, shown, reason) => {
              if (wagerFor.mode === "reject") handleReject(o, reason, amount, shown);
              else handleAddWager(o, amount, shown, reason);
              setWagerFor(null);
            }}
          />
        );
      })()}

      {riskFor && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setRiskFor(null)}>
          <div className="bg-[#11182a] border border-rose-500/40 rounded-2xl max-w-md w-full p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white flex items-center gap-2"><ShieldAlert className="w-4 h-4 text-rose-400" /> Betting risk · {riskFor.userPhone}</h4>
              <button onClick={() => setRiskFor(null)} className="text-[#8290aa] hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-1.5">
              {(getRiskIncidents(riskFor.userPhone).length ? getRiskIncidents(riskFor.userPhone) : riskFor.riskIncidents || []).map((r, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-[#17223b] border border-[#263047] text-xs">
                  <div className="flex justify-between"><span className={`font-bold ${r.type === "Cross bet" ? "text-rose-300" : "text-amber-300"}`}>{r.type}</span><span className="text-[10px] text-[#8290aa]">{r.time}</span></div>
                  <div className="text-[#c9d2e3] mt-0.5">{r.detail} · {r.game} · round {r.round}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// WAGER MODAL (amount + reason both required)
// -------------------------------------------------------------
function WagerModal({ title, subtitle, confirmLabel, defaultReason, base, defaultX = 2, firstDeposit = true, onClose, onConfirm }: {
  title: string; subtitle: string; confirmLabel: string; defaultReason?: string; base?: number; defaultX?: number; firstDeposit?: boolean;
  onClose: () => void; onConfirm: (amount: number, shown: number, reason: string) => void;
}) {
  const [baseStr, setBaseStr] = useState(base ? String(base) : "");
  const [xStr, setXStr] = useState(String(defaultX));
  const [reason, setReason] = useState(defaultReason || "");
  const [err, setErr] = useState("");
  const b = Number(baseStr) || 0, x = Number(xStr) || 0;
  // Smaller shown wager is for first deposit players only. Later deposits see the real wager (3x shows 3x).
  const real = Math.round(b * x * 100) / 100, shown = firstDeposit ? shownFor(real, x) : real;
  const submit = () => {
    if (!(b > 0)) return setErr("Enter the amount to multiply");
    if (!(x > 0)) return setErr("Pick a wager multiple");
    if (reason.trim().length < 3) return setErr("Enter a reason");
    onConfirm(real, shown, `${reason.trim()} (${x}x)`);
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-[#11182a] border border-[#263047] rounded-2xl max-w-sm w-full p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-white">{title}</h4>
            <p className="text-[11px] text-[#8290aa] mt-0.5">{subtitle}</p>
          </div>
          <button onClick={onClose} className="text-[#8290aa] hover:text-white"><X className="w-4 h-4" /></button>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#8290aa] mb-1">{base ? "Withdrawal amount (Rs)" : "Amount to multiply (Rs)"}</label>
          <Input inputMode="decimal" value={baseStr} onChange={(e) => setBaseStr(e.target.value.replace(/[^\d.]/g, ""))} placeholder="e.g. 500" className="bg-[#17223b] border-[#263047] text-white" />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#8290aa] mb-1">Wager</label>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((v) => (
              <button key={v} onClick={() => setXStr(String(v))} className={`flex-1 text-xs font-bold py-1.5 rounded-md border ${x === v ? "bg-[#21d9cc] text-[#0b1021] border-[#21d9cc]" : "bg-[#17223b] border-[#263047] text-[#c9d2e3] hover:border-[#21d9cc]"}`}>{v}x</button>
            ))}
            <div className="flex items-center gap-1 w-20">
              <Input inputMode="decimal" value={xStr} onChange={(e) => setXStr(e.target.value.replace(/[^\d.]/g, ""))} className="bg-[#17223b] border-[#263047] text-white h-8 px-2 text-xs" />
              <span className="text-xs text-[#8290aa]">x</span>
            </div>
          </div>
          <div className="mt-2 rounded-lg bg-[#17223b] border border-[#263047] p-2.5 text-[11px] space-y-0.5">
            <div className="flex justify-between"><span className="text-[#8290aa]">Real wager</span><span className="font-mono font-bold text-white">Rs {real.toLocaleString()}</span></div>
            <div className="flex justify-between"><span className="text-[#8290aa]">Player sees</span><span className="font-mono font-bold text-amber-300">Rs {shown.toLocaleString()}</span></div>
            {real > 0 && shown < real && <div className="text-[10px] text-[#8290aa]">Each Rs 100 bet lowers the player's wager by Rs {Math.round((shown / real) * 100)}.</div>}
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#8290aa] mb-1">Reason</label>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="Why is this wager added?" className="w-full rounded-lg bg-[#17223b] border border-[#263047] text-white text-xs p-2.5 outline-none focus:border-[#21d9cc]" />
        </div>
        {err && <p className="text-[11px] text-rose-400">{err}</p>}
        <div className="flex gap-2">
          <Button onClick={onClose} className="flex-1 bg-[#17223b] hover:bg-[#1e2a44] text-white text-xs h-9">Cancel</Button>
          <Button onClick={submit} className="flex-1 bg-[#21d9cc] hover:bg-[#1cc4b8] text-[#0b1021] font-bold text-xs h-9">{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}

// Bonus editor inputs live outside BonusWagerView: defined inside it, React
// rebuilt them on every refresh of the player list, which wiped what the admin
// was typing and made the bonus fields impossible to edit.
function BonusField({ label, value, onChange, suffix }: { label: string; value: number; onChange: (n: number) => void; suffix?: string }) {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => { if (!focused) setText(String(value)); }, [value, focused]);
  const commit = (raw: string) => onChange(Math.max(0, Number(raw.replace(/[^\d.]/g, "")) || 0));
  return (
    <label className="block">
      {label && <span className="block text-[11px] font-semibold text-[#8290aa] mb-1">{label}</span>}
      <div className="flex items-center gap-1.5">
        <Input
          value={text}
          onFocus={() => setFocused(true)}
          onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ""); setText(v); commit(v); }}
          onBlur={() => { setFocused(false); commit(text); }}
          inputMode="decimal"
          className="bg-[#17223b] border-[#263047] text-white h-9"
        />
        {suffix && <span className="text-xs text-[#8290aa] w-6">{suffix}</span>}
      </div>
    </label>
  );
}

function BonusCard({ title, desc, enabled, onToggle, children }: { title: string; desc: string; enabled?: boolean; onToggle?: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <div className="p-4 bg-[#17223b] rounded-xl border border-[#263047] space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-white">{title}</div>
          <div className="text-[11px] text-[#8290aa]">{desc}</div>
        </div>
        {onToggle && <Switch checked={!!enabled} onCheckedChange={onToggle} />}
      </div>
      {children}
    </div>
  );
}

// -------------------------------------------------------------
// BONUSES & WAGER VIEW
// -------------------------------------------------------------
function BonusWagerView({ users }: { users: UserAccount[] }) {
  // wager and cross/double bet data now come from the server (live, every device)
  const byPhone = (ph: string) => users.find((u) => u.phone === ph);
  const getWager = (ph: string) => {
    const u = byPhone(ph);
    return { required: u?.wagerRequired ?? 0, done: u?.wagerDone ?? 0, log: (u?.wagerLog ?? []).map((l, i) => ({ id: `${ph}-${i}`, ...l })) };
  };
  const getRiskIncidents = (ph: string) => byPhone(ph)?.risks ?? [];
  const completedDepositCount = (ph: string) => byPhone(ph)?.depositCount ?? 0;
  const done = (r: { ok: boolean; message?: string }) => { if (!r.ok) alert(r.message || "Failed"); SW.adminRefreshNow(); };
  const clearWager = (ph: string, reason: string) => {
    SW.adminClearWager(ph, reason).then(async (r) => {
      if (r.ok) { const p = await freshPlayer(ph); const note = p ? splitNotes(p.notes || "").note : null;
        if (p && note?.w) await SW.adminUpdatePlayer(ph, { suspended: !!p.suspended, depositRestricted: !!p.deposit_restricted, withdrawRestricted: !!p.withdraw_restricted, notes: joinNotes(p.notes || "", { ...note, w: undefined }) }); }
      done(r);
    });
  };
  const clearRisk = (ph: string) => { SW.adminClearRisk(ph).then(done); };
  const addWager = async (ph: string, amount: number, shown: number, reason: string) => {
    const pre = await freshPlayer(ph);
    const r = await SW.adminAddWager(ph, amount, reason);
    if (r.ok) await tagShownWager(ph, pre, amount, shown);
    done(r);
  };
  const notifyPlayer = (..._args: unknown[]) => {};
  const [cfg, setCfg] = useState<BonusConfig>(() => getBonusConfig());
  const [saved, setSaved] = useState("");
  const [tick, setTick] = useState(0);
  const [search, setSearch] = useState("");
  const [wagerUser, setWagerUser] = useState<string | null>(null);
  const [historyUser, setHistoryUser] = useState<string | null>(null);

  const set = <K extends keyof BonusConfig>(k: K, v: BonusConfig[K]) => setCfg((c) => ({ ...c, [k]: v }));
    const save = () => { 
    saveBonusConfig(cfg); 
    setCfg(getBonusConfig()); 
    syncToCloud("winzo_admin_bonus_config", cfg);
    setSaved("Saved"); 
    setTimeout(() => setSaved(""), 2000); 
  };

  const players = users
    .filter((u) => u.phone.includes(search.trim()) || u.uid.includes(search.trim()))
    .map((u) => {
      const w = getWager(u.phone);
      return { u, w, left: Math.max(0, w.required - w.done), seen: wagerView(w.required, w.done, u.wagerTag ?? null), risks: getRiskIncidents(u.phone), deposits: completedDepositCount(u.phone) };
    });
  void tick;

  return (
    <div className="space-y-4">
      <div className="admin-panel p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 className="text-base font-bold text-white">Bonuses</h3>
            <p className="text-xs text-[#8290aa]">Deposit bonus, first deposit bonus and daily loss bonus</p>
          </div>
          <div className="flex items-center gap-2">
            {saved && <span className="text-xs text-emerald-400">{saved}</span>}
            <Button onClick={() => { setCfg(DEFAULT_BONUS_CONFIG); }} className="bg-[#17223b] hover:bg-[#1e2a44] text-white text-xs h-8">Reset to defaults</Button>
            <Button onClick={save} className="bg-[#21d9cc] hover:bg-[#1cc4b8] text-[#0b1021] font-bold text-xs h-8">Save changes</Button>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-3">
          <BonusCard title="Deposit bonus" desc="Paid on every deposit, on the deposited amount only (not on bonuses)." enabled={cfg.depositBonusEnabled} onToggle={(v) => set("depositBonusEnabled", v)}>
            <BonusField label="Bonus percent" value={cfg.depositBonusPct} onChange={(n) => set("depositBonusPct", n)} suffix="%" />
            <p className="text-[11px] text-[#8290aa]">Example: Rs 500 deposit → +Rs {(500 * cfg.depositBonusPct / 100).toLocaleString()}</p>
          </BonusCard>

          <BonusCard title="Daily loss bonus" desc="After 12:00 AM, players who have deposited get this % of the previous day's net loss (bets − wins)." enabled={cfg.lossBonusEnabled} onToggle={(v) => set("lossBonusEnabled", v)}>
            <div className="grid grid-cols-2 gap-2">
              <BonusField label="Loss bonus percent" value={cfg.lossBonusPct} onChange={(n) => set("lossBonusPct", n)} suffix="%" />
              <BonusField label="Wager on loss bonus" value={cfg.lossBonusWagerX} onChange={(n) => set("lossBonusWagerX", n)} suffix="x" />
            </div>
          </BonusCard>
        </div>

        <BonusCard title="First deposit bonus" desc="Extra reward on the player's first approved deposit. The highest tier at or below the deposit amount is used." enabled={cfg.firstDepositEnabled} onToggle={(v) => set("firstDepositEnabled", v)}>
          <div className="space-y-2">
            {cfg.firstDepositTiers.map((t, i) => (
              <div key={i} className="flex items-end gap-2">
                <div className="flex-1"><BonusField label={i === 0 ? "Deposit from (Rs)" : ""} value={t.amount} onChange={(n) => set("firstDepositTiers", cfg.firstDepositTiers.map((x, j) => (j === i ? { ...x, amount: n } : x)))} /></div>
                <div className="flex-1"><BonusField label={i === 0 ? "Bonus (Rs)" : ""} value={t.bonus} onChange={(n) => set("firstDepositTiers", cfg.firstDepositTiers.map((x, j) => (j === i ? { ...x, bonus: n } : x)))} /></div>
                <button onClick={() => set("firstDepositTiers", cfg.firstDepositTiers.filter((_, j) => j !== i))} className="h-9 w-9 flex items-center justify-center rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/30" aria-label="Remove tier"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
            <Button onClick={() => set("firstDepositTiers", [...cfg.firstDepositTiers, { amount: 0, bonus: 0 }])} className="bg-[#1e2a44] hover:bg-[#263047] text-white text-xs h-8"><Plus className="w-3.5 h-3.5 mr-1" /> Add tier</Button>
          </div>
          <p className="text-[11px] text-[#8290aa]">
            Example first deposit Rs 500: {cfg.depositBonusPct}% = Rs {(500 * cfg.depositBonusPct / 100).toLocaleString()} + first bonus Rs {([...cfg.firstDepositTiers].sort((a, b) => a.amount - b.amount).filter((t) => 500 >= t.amount).pop()?.bonus ?? 0).toLocaleString()} → total credited Rs {(500 + 500 * cfg.depositBonusPct / 100 + ([...cfg.firstDepositTiers].sort((a, b) => a.amount - b.amount).filter((t) => 500 >= t.amount).pop()?.bonus ?? 0)).toLocaleString()}
          </p>
        </BonusCard>
      </div>

      <div className="admin-panel p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-white">Wager (betting requirement)</h3>
          <p className="text-xs text-[#8290aa]">Players must bet this many times (deposit + bonuses) before they can withdraw. Saved with the button above.</p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <BonusField label="1st deposit wager" value={cfg.wagerFirstX} onChange={(n) => set("wagerFirstX", n)} suffix="x" />
          <BonusField label="2nd deposit wager" value={cfg.wagerSecondX} onChange={(n) => set("wagerSecondX", n)} suffix="x" />
          <BonusField label="3rd & later deposits" value={cfg.wagerNextX} onChange={(n) => set("wagerNextX", n)} suffix="x" />
          <BonusField label="Cross/double bets before warning" value={cfg.riskFlagThreshold} onChange={(n) => set("riskFlagThreshold", Math.max(1, Math.round(n)))} />
        </div>
        <p className="text-[11px] text-[#8290aa]">Cross bet = betting opposite sides in the same round (e.g. Red and Green). Double bet = betting the same option twice in the same round. After {cfg.riskFlagThreshold} incidents, that player's withdrawals show a CROSS BET WARNING.</p>
      </div>

      <div className="admin-panel p-5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h3 className="text-base font-bold text-white">Player wagers & warnings</h3>
          <div className="relative">
            <Search className="w-4 h-4 text-[#8290aa] absolute left-2.5 top-2.5" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search phone or UID" className="pl-8 bg-[#17223b] border-[#263047] text-white h-9 w-56" />
          </div>
        </div>
        <div className="table-scroll overflow-x-auto">
          <table className="w-full text-left text-xs text-[#edf1fa]">
            <thead>
              <tr className="border-b border-[#263047] text-[#8290aa]">
                <th className="py-2.5 px-3">Player</th>
                <th className="py-2.5 px-3">Deposits</th>
                <th className="py-2.5 px-3">Required</th>
                <th className="py-2.5 px-3">Bet so far</th>
                <th className="py-2.5 px-3">Remaining</th>
                <th className="py-2.5 px-3">Player sees left</th>
                <th className="py-2.5 px-3">Cross / double bets</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {players.length === 0 ? (
                <tr><td colSpan={8} className="py-8 text-center text-[#8290aa]">No players yet.</td></tr>
              ) : (
                players.map(({ u, w, left, seen, risks, deposits }) => (
                  <tr key={u.phone} className="border-b border-[#1c263d]">
                    <td className="py-3 px-3"><div className="font-mono text-white">{u.phone}</div><div className="text-[10px] text-[#8290aa]">UID: {u.uid}</div></td>
                    <td className="py-3 px-3">{deposits}</td>
                    <td className="py-3 px-3 font-mono">Rs {w.required.toLocaleString()}</td>
                    <td className="py-3 px-3 font-mono text-blue-300">Rs {w.done.toLocaleString()}</td>
                    <td className={`py-3 px-3 font-mono font-bold ${left > 0 ? "text-amber-300" : "text-emerald-400"}`}>Rs {left.toLocaleString()}</td>
                    <td className="py-3 px-3 font-mono text-[#c9d2e3]">Rs {seen.left.toLocaleString()}{seen.rate < 0.999 && left > 0 ? <span className="block text-[10px] text-[#8290aa]">bets count {Math.round(seen.rate * 100)}%</span> : null}</td>
                    <td className="py-3 px-3">
                      {risks.length > 0 ? (
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${risks.length >= cfg.riskFlagThreshold ? "bg-rose-500/20 text-rose-300 border-rose-500/40" : "bg-amber-500/15 text-amber-300 border-amber-500/30"}`}>
                          {risks.filter((r) => r.type === "Cross bet").length} cross · {risks.filter((r) => r.type === "Double bet").length} double
                        </span>
                      ) : <span className="text-[#8290aa]">None</span>}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        <Button onClick={() => setWagerUser(u.phone)} size="sm" className="bg-amber-600 hover:bg-amber-500 text-white text-[11px] h-7 px-2.5 rounded-lg">+ Wager</Button>
                        <Button onClick={() => setHistoryUser(u.phone)} size="sm" className="bg-[#1e2a44] hover:bg-[#263047] text-white text-[11px] h-7 px-2.5 rounded-lg">History</Button>
                        {left > 0 && (
                          <Button onClick={() => { const r = prompt("Reason for clearing this wager:", "Cleared by admin"); if (r) { clearWager(u.phone, r); setTick((t) => t + 1); } }} size="sm" className="bg-[#1e2a44] hover:bg-[#263047] text-white text-[11px] h-7 px-2.5 rounded-lg">Clear wager</Button>
                        )}
                        {risks.length > 0 && (
                          <Button onClick={() => { if (confirm("Clear this player's cross/double bet warnings?")) { clearRisk(u.phone); setTick((t) => t + 1); } }} size="sm" className="bg-[#1e2a44] hover:bg-[#263047] text-white text-[11px] h-7 px-2.5 rounded-lg">Clear flags</Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {wagerUser && (
        <WagerModal
          title={`Add wager · ${wagerUser}`}
          firstDeposit={completedDepositCount(wagerUser) <= 1}
          subtitle="The player must bet this amount before withdrawing."
          confirmLabel="Add wager"
          onClose={() => setWagerUser(null)}
          onConfirm={(amount, shown, reason) => {
            addWager(wagerUser, amount, shown, reason);
            notifyPlayer(wagerUser, "Betting requirement added", `Rs ${shown.toLocaleString()} betting requirement was added to your account. Reason: ${reason}`);
            setWagerUser(null);
            setTick((t) => t + 1);
          }}
        />
      )}

      {historyUser && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setHistoryUser(null)}>
          <div className="bg-[#11182a] border border-[#263047] rounded-2xl max-w-md w-full p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">Wager history · {historyUser}</h4>
              <button onClick={() => setHistoryUser(null)} className="text-[#8290aa] hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="max-h-80 overflow-y-auto space-y-1.5">
              {getWager(historyUser).log.length === 0 && <p className="text-xs text-[#8290aa]">No wager added yet.</p>}
              {getWager(historyUser).log.map((l) => (
                <div key={l.id} className="p-2.5 rounded-lg bg-[#17223b] border border-[#263047] text-xs">
                  <div className="flex justify-between"><span className="font-bold text-white">{l.source}</span><span className={`font-mono font-bold ${l.amount >= 0 ? "text-amber-300" : "text-emerald-400"}`}>{l.amount >= 0 ? "+" : ""}Rs {l.amount.toLocaleString()}</span></div>
                  <div className="text-[#c9d2e3] mt-0.5">{l.reason}</div>
                  <div className="text-[10px] text-[#8290aa]">{l.time}</div>
                </div>
              ))}
              {getRiskIncidents(historyUser).length > 0 && <div className="pt-2 text-[11px] font-bold text-rose-300">Cross / double bets</div>}
              {getRiskIncidents(historyUser).map((r, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs">
                  <div className="flex justify-between"><span className="font-bold text-rose-300">{r.type}</span><span className="text-[10px] text-[#8290aa]">{r.time}</span></div>
                  <div className="text-[#c9d2e3] mt-0.5">{r.detail} · round {r.round}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// 6. PAYMENT METHODS & QR VIEW (PIN protected)
// -------------------------------------------------------------
function PaymentMethodsView({
  paymentMethods,
  onSavePaymentMethods,
}: {
  paymentMethods: PaymentMethodConfig[];
  onSavePaymentMethods: (pm: PaymentMethodConfig[]) => void;
}) {
  const [editingMethod, setEditingMethod] = useState<PaymentMethodConfig | null>(null);
  const [securityPinPrompt, setSecurityPinPrompt] = useState<PaymentMethodConfig | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");

  const handleVerifyPin = async () => {
    const r = await SW.adminCheckPin(pinInput);
    if (r.ok) {
      lastPin = pinInput;
      setEditingMethod(securityPinPrompt);
      setSecurityPinPrompt(null);
      setPinInput("");
      setPinError("");
    } else {
      setPinError(r.message || "Wrong PIN. Please try again.");
    }
  };

  return (
    <div className="admin-panel p-5 space-y-4">
      <div>
        <h3 className="text-base font-bold text-white">Deposit Channels & QR Code Management</h3>
        <p className="text-xs text-[#8290aa]">
          Manage EasyPaisa & JazzCash QR codes and payment details. Changes need your security PIN.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {paymentMethods.map((pm) => (
          <div key={pm.id} className="p-4 bg-[#17223b] rounded-xl border border-[#263047] space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white text-sm">{pm.name}</span>
              <span className="text-[10px] bg-emerald-500/15 text-emerald-400 font-semibold px-2 py-0.5 rounded border border-emerald-500/30">
                Active Gateway
              </span>
            </div>

            <div className="flex gap-3">
              <div className="w-24 h-24 bg-white p-1 rounded-xl shrink-0 border border-[#263047]">
                {pm.qrCodeUrl ? (
                  <img src={pm.qrCodeUrl} alt="Deposit QR" className="w-full h-full object-contain" />
                ) : (
                  <span className="w-full h-full flex items-center justify-center text-[10px] text-slate-500 text-center">No QR yet</span>
                )}
              </div>
              <div className="space-y-1 text-xs">
                <div>
                  <span className="text-[#8290aa] text-[10px] block">Account Title:</span>
                  <strong className="text-white">{pm.accountTitle || "Not set"}</strong>
                </div>
                <div>
                  <span className="text-[#8290aa] text-[10px] block">Account Number:</span>
                  <strong className="text-[#21d9cc] font-mono">{pm.accountNumber || "Not set"}</strong>
                </div>
                <div>
                  <span className="text-[#8290aa] text-[10px] block">Deposit Limits:</span>
                  <span className="text-amber-300 font-mono text-[11px]">
                    Rs {pm.minDeposit.toLocaleString()} - Rs {pm.maxDeposit.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#263047] flex justify-end">
              <Button
                onClick={() => setSecurityPinPrompt(pm)}
                size="sm"
                className="bg-[#1e2a44] hover:bg-[#28385c] text-white text-xs rounded-lg flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5 text-amber-400" /> Edit QR & Details
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Security PIN Challenge Dialog */}
      {securityPinPrompt && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#11182a] border border-[#263047] rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-amber-400">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <h4 className="font-bold text-white text-sm">Security Verification Required</h4>
            </div>
            <p className="text-xs text-[#8290aa]">
              Enter your security PIN to change the deposit QR code or account details.
            </p>

            {pinError && (
              <div className="p-2 bg-red-500/15 border border-red-500/40 rounded-lg text-red-400 text-xs font-semibold">
                {pinError}
              </div>
            )}

            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter security PIN"
              className="w-full bg-[#17223b] border border-[#263047] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#21d9cc]"
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                onClick={() => {
                  setSecurityPinPrompt(null);
                  setPinInput("");
                  setPinError("");
                }}
                variant="ghost"
                size="sm"
                className="text-xs text-[#8290aa]"
              >
                Cancel
              </Button>
              <Button
                onClick={handleVerifyPin}
                size="sm"
                className="bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-xl"
              >
                Unlock & Edit
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Method Editor Modal (Unlocked with PIN) */}
      {editingMethod && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#11182a] border border-[#263047] rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#263047] pb-3">
              <h4 className="font-bold text-white text-sm">Edit {editingMethod.name}</h4>
              <button onClick={() => setEditingMethod(null)} className="text-[#8290aa] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[#8290aa] block mb-1">Account Title</label>
                <input
                  type="text"
                  value={editingMethod.accountTitle}
                  onChange={(e) => setEditingMethod({ ...editingMethod, accountTitle: e.target.value })}
                  className="w-full bg-[#17223b] border border-[#263047] rounded-lg px-3 py-1.5 text-white"
                />
              </div>

              <div>
                <label className="text-[#8290aa] block mb-1">Account Number</label>
                <input
                  type="text"
                  value={editingMethod.accountNumber}
                  onChange={(e) => setEditingMethod({ ...editingMethod, accountNumber: e.target.value })}
                  className="w-full bg-[#17223b] border border-[#263047] rounded-lg px-3 py-1.5 text-white"
                />
              </div>

              <div>
                <label className="text-[#8290aa] block mb-1">QR Code</label>
                <div className="flex items-center gap-3">
                  <div className="w-24 h-24 bg-white p-1 rounded-xl shrink-0 border border-[#263047] flex items-center justify-center">
                    {editingMethod.qrCodeUrl ? (
                      <img src={editingMethod.qrCodeUrl} alt="QR" className="w-full h-full object-contain" />
                    ) : (
                      <span className="text-[10px] text-slate-500 text-center px-1">No QR yet</span>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#21d9cc]/15 border border-[#21d9cc]/40 text-[#21d9cc] font-bold hover:bg-[#21d9cc]/25">
                      <Upload className="w-4 h-4" /> {editingMethod.qrCodeUrl ? "Replace from gallery" : "Upload from gallery"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (!f) return;
                          try {
                            const url = await qrFileToDataUrl(f);
                            setEditingMethod((cur) => (cur ? { ...cur, qrCodeUrl: url } : cur));
                          } catch {
                            alert("Could not read this image. Please choose another picture.");
                          }
                        }}
                      />
                    </label>
                    {editingMethod.qrCodeUrl && (
                      <button type="button" onClick={() => setEditingMethod({ ...editingMethod, qrCodeUrl: "" })} className="text-left text-red-400 hover:text-red-300">
                        Remove QR
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[#8290aa] block mb-1">Min Deposit</label>
                  <input
                    type="number"
                    value={editingMethod.minDeposit}
                    onChange={(e) => setEditingMethod({ ...editingMethod, minDeposit: Number(e.target.value) })}
                    className="w-full bg-[#17223b] border border-[#263047] rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-[#8290aa] block mb-1">Max Deposit</label>
                  <input
                    type="number"
                    value={editingMethod.maxDeposit}
                    onChange={(e) => setEditingMethod({ ...editingMethod, maxDeposit: Number(e.target.value) })}
                    className="w-full bg-[#17223b] border border-[#263047] rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#263047]">
              <Button onClick={() => setEditingMethod(null)} variant="ghost" size="sm" className="text-xs text-[#8290aa]">
                Cancel
              </Button>
              <Button
                onClick={() => {
                  const next = paymentMethods.map((pm) => (pm.id === editingMethod.id ? editingMethod : pm));
                  try {
                    onSavePaymentMethods(next);
                    setEditingMethod(null);
                  } catch {
                    alert("Storage is full. Try a smaller QR picture.");
                  }
                }}
                size="sm"
                className="bg-[#21d9cc] hover:bg-[#1bc4b8] text-[#0b1021] font-bold text-xs rounded-xl"
              >
                Save QR & Details
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// 7. PROMOTIONS & POPUPS VIEW (Home Banners, Promo Banners, Login Popups)
//    Everything here is what the player website shows.
// -------------------------------------------------------------
function PromotionsView({
  homeBanners,
  promoBanners,
  portraitPopups,
  onSaveHomeBanners,
  onSavePromoBanners,
  onSavePortraitPopups,
  onTestPopups,
}: {
  homeBanners: RectangularBanner[];
  promoBanners: RectangularBanner[];
  portraitPopups: PortraitPopup[];
  onSaveHomeBanners: (b: RectangularBanner[]) => void;
  onSavePromoBanners: (b: RectangularBanner[]) => void;
  onSavePortraitPopups: (p: PortraitPopup[]) => void;
  onTestPopups: () => void;
}) {
  const [subTab, setSubTab] = useState<"HomeBanners" | "PromoBanners" | "PortraitPopups">("HomeBanners");
  const [newTitle, setNewTitle] = useState("");
  const [newImage, setNewImage] = useState("");
  const [busy, setBusy] = useState(false);

  const isPopup = subTab === "PortraitPopups";
  const list: { id: string; title: string; imageUrl: string; isActive: boolean }[] =
    subTab === "HomeBanners" ? homeBanners : subTab === "PromoBanners" ? promoBanners : portraitPopups;

  const saveList = (next: any[]) => {
    if (subTab === "HomeBanners") onSaveHomeBanners(next);
    else if (subTab === "PromoBanners") onSavePromoBanners(next);
    else onSavePortraitPopups(next.map((p, i) => ({ ...p, sequenceOrder: i + 1 })));
  };

  const pickImage = async (file: File | undefined, done: (url: string) => void) => {
    if (!file) return;
    setBusy(true);
    try {
      done(await imageFileToDataUrl(file, isPopup ? 720 : 1080));
    } catch {
      alert("Could not read this image. Please choose another picture.");
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = () => {
    if (!newImage) return alert("Please choose a picture from your gallery first.");
    const id = `${subTab === "HomeBanners" ? "hb" : subTab === "PromoBanners" ? "pb" : "pop"}_${Date.now()}`;
    const title = newTitle.trim() || (isPopup ? `Popup #${list.length + 1}` : "Promotion Banner");
    const item = isPopup
      ? { id, title, imageUrl: newImage, sequenceOrder: list.length + 1, isActive: true }
      : { id, title, imageUrl: newImage, targetLink: "", isActive: true };
    try {
      saveList([...list, item]);
      setNewTitle("");
      setNewImage("");
    } catch {
      alert("Storage is full. Remove an old picture or use a smaller one.");
    }
  };

  const update = (id: string, patch: Record<string, unknown>) => {
    try {
      saveList(list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    } catch {
      alert("Storage is full. Remove an old picture or use a smaller one.");
    }
  };
  const move = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    const tmp = next[idx];
    next[idx] = next[j]!;
    next[j] = tmp!;
    saveList(next);
  };
  const remove = (id: string) => {
    if (confirm("Remove this picture from the website?")) saveList(list.filter((x) => x.id !== id));
  };

  const tabs: { id: typeof subTab; label: string }[] = [
    { id: "HomeBanners", label: "1. Home Top Slider" },
    { id: "PromoBanners", label: "2. Promotion Banners" },
    { id: "PortraitPopups", label: "3. Login Popups" },
  ];
  const where =
    subTab === "HomeBanners"
      ? "Shown as the sliding pictures at the top of the Home page."
      : subTab === "PromoBanners"
        ? "Shown as the banners in the Promotion tab, top to bottom."
        : "Shown one after another when a player logs in.";

  return (
    <div className="admin-panel p-5 space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base font-bold text-white">Promotions, Banners & Login Popups</h3>
          <p className="text-xs text-[#8290aa]">Add, replace, hide, reorder or remove the pictures live on the player website</p>
        </div>
        <div className="flex bg-[#17223b] p-1 rounded-xl border border-[#263047] flex-wrap">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => { setSubTab(t.id); setNewImage(""); setNewTitle(""); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${subTab === t.id ? "bg-[#21d9cc] text-[#0b1021]" : "text-[#8290aa]"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Add new */}
      <div className="p-4 bg-[#17223b] rounded-xl border border-[#263047] space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h4 className="text-xs font-bold text-white">Add new {isPopup ? "popup (portrait 3:4)" : "banner (wide)"}</h4>
          <span className="text-[11px] text-[#8290aa]">{where}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-start">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Title (optional)"
            className="bg-[#11182a] border border-[#263047] rounded-lg px-3 py-2 text-xs text-white"
          />
          <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#21d9cc]/15 border border-[#21d9cc]/40 text-[#21d9cc] text-xs font-bold hover:bg-[#21d9cc]/25">
            <Upload className="w-4 h-4" /> {newImage ? "Change picture" : "Choose from gallery"}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => { pickImage(e.target.files?.[0], setNewImage); e.target.value = ""; }} />
          </label>
        </div>
        {busy && <div className="text-[11px] text-amber-300">Preparing picture…</div>}
        {newImage && (
          <div className={`${isPopup ? "w-32 aspect-[3/4]" : "w-full max-w-sm aspect-[3/1]"} rounded-lg overflow-hidden bg-black/40 border border-[#263047]`}>
            <img src={newImage} alt="New" className="w-full h-full object-cover" />
          </div>
        )}
        <div className="flex justify-between items-center pt-1 gap-2 flex-wrap">
          {isPopup && (
            <Button onClick={onTestPopups} size="sm" className="bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 text-xs rounded-lg">
              Preview popups (player view) →
            </Button>
          )}
          <Button onClick={handleAdd} size="sm" className="bg-[#635bff] hover:bg-[#5248e5] text-white font-bold text-xs rounded-lg ml-auto">
            <Plus className="w-4 h-4 mr-1" /> Add to website
          </Button>
        </div>
      </div>

      {list.length === 0 && (
        <div className="p-6 text-center text-xs text-[#8290aa] bg-[#17223b] rounded-xl border border-dashed border-[#263047]">
          Nothing here yet. {isPopup ? "No popup will show when players log in." : "Add a picture above."}
        </div>
      )}

      <div className={`grid gap-4 ${isPopup ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4" : "grid-cols-1 md:grid-cols-2"}`}>
        {list.map((b, idx) => (
          <div key={b.id} className={`p-3 bg-[#17223b] rounded-xl border space-y-2 ${b.isActive ? "border-[#263047]" : "border-dashed border-[#3a4560] opacity-60"}`}>
            <div className={`${isPopup ? "aspect-[3/4]" : subTab === "HomeBanners" ? "aspect-[3/1]" : "aspect-[16/7]"} rounded-lg overflow-hidden bg-black/40 relative`}>
              <img src={b.imageUrl} alt={b.title} className="w-full h-full object-cover" />
              <span className="absolute top-1.5 left-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/70 text-white">#{idx + 1}</span>
              {!b.isActive && <span className="absolute top-1.5 right-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/70 text-amber-300">Hidden</span>}
            </div>
            <input
              value={b.title}
              onChange={(e) => update(b.id, { title: e.target.value })}
              className="w-full bg-[#11182a] border border-[#263047] rounded-md px-2 py-1 text-xs text-white"
            />
            <div className="flex items-center justify-between gap-1 flex-wrap text-[11px]">
              <div className="flex items-center gap-1">
                <button onClick={() => move(idx, -1)} disabled={idx === 0} className="px-1.5 py-0.5 rounded bg-[#11182a] text-white disabled:opacity-30">↑</button>
                <button onClick={() => move(idx, 1)} disabled={idx === list.length - 1} className="px-1.5 py-0.5 rounded bg-[#11182a] text-white disabled:opacity-30">↓</button>
              </div>
              <label className="cursor-pointer flex items-center gap-1 text-[#21d9cc] hover:text-white">
                <RefreshCw className="w-3.5 h-3.5" /> Replace
                <input type="file" accept="image/*" className="hidden" onChange={(e) => { pickImage(e.target.files?.[0], (url) => update(b.id, { imageUrl: url })); e.target.value = ""; }} />
              </label>
              <button onClick={() => update(b.id, { isActive: !b.isActive })} className="flex items-center gap-1 text-amber-300 hover:text-white">
                {b.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />} {b.isActive ? "Hide" : "Show"}
              </button>
              <button onClick={() => remove(b.id)} className="flex items-center gap-1 text-red-400 hover:text-red-300">
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 8. GIFT CODES VIEW (Conditional Vouchers)
// -------------------------------------------------------------
function GiftCodesView({
  giftCodes,
  onSaveGiftCodes,
}: {
  giftCodes: GiftCode[];
  onSaveGiftCodes: (gc: GiftCode[]) => void;
}) {
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Form State
  const [codeName, setCodeName] = useState("");
  const [cashAmount, setCashAmount] = useState(500);
  const [minDeposit, setMinDeposit] = useState(1000);
  const [depositDays, setDepositDays] = useState(3);
  const [depositCount, setDepositCount] = useState(1);
  const [claimLimit, setClaimLimit] = useState(100);
  const [expiryDate, setExpiryDate] = useState("2026-03-31");
  const [isVisible, setIsVisible] = useState(true);

  const handleCreateCode = () => {
    if (!codeName.trim()) return;
    const newCode: GiftCode = {
      id: `gc_${Date.now()}`,
      code: codeName.trim().toUpperCase(),
      amount: cashAmount,
      minDepositCondition: minDeposit,
      depositDaysCondition: depositDays,
      minDepositCountCondition: depositCount,
      totalLimit: claimLimit,
      usedCount: 0,
      expiresAt: expiryDate,
      isVisibleToUsers: isVisible,
      isActive: true,
    };
    onSaveGiftCodes([newCode, ...giftCodes]);
    setShowCreateModal(false);
    setCodeName("");
  };

  return (
    <div className="admin-panel p-5 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base font-bold text-white">Gift Codes & Redemption Vouchers</h3>
          <p className="text-xs text-[#8290aa]">Create custom promo codes with deposit limits, claim quotas, and time rules</p>
        </div>
        <Button
          onClick={() => setShowCreateModal(true)}
          className="bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-xl flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Create New Gift Code
        </Button>
      </div>

      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-xs text-[#edf1fa]">
          <thead>
            <tr className="border-b border-[#263047] text-[#8290aa]">
              <th className="py-2.5 px-3">Code Name</th>
              <th className="py-2.5 px-3">Reward Amount</th>
              <th className="py-2.5 px-3">Usage & Quota</th>
              <th className="py-2.5 px-3">Conditions</th>
              <th className="py-2.5 px-3">Expires</th>
              <th className="py-2.5 px-3">Visibility</th>
              <th className="py-2.5 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {giftCodes.map((gc) => (
              <tr key={gc.id} className="border-b border-[#1c263d]">
                <td className="py-3 px-3">
                  <span className="font-mono font-bold text-amber-300 text-sm bg-black/40 px-2 py-0.5 rounded border border-amber-500/20">
                    {gc.code}
                  </span>
                </td>
                <td className="py-3 px-3 font-bold text-emerald-400 font-mono">Rs {gc.amount.toLocaleString()}</td>
                <td className="py-3 px-3">
                  <span className="font-mono text-white">
                    {gc.usedCount} / {gc.totalLimit}
                  </span>
                  <div className="w-20 h-1.5 bg-[#17223b] rounded-full overflow-hidden mt-1">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${Math.min(100, (gc.usedCount / gc.totalLimit) * 100)}%` }}
                    />
                  </div>
                </td>
                <td className="py-3 px-3 text-[11px] text-[#8290aa]">
                  {gc.minDepositCondition > 0 ? (
                    <div>
                      Min Dep: <strong className="text-white">Rs {gc.minDepositCondition}</strong> (in {gc.depositDaysCondition}d, {gc.minDepositCountCondition}+ times)
                    </div>
                  ) : (
                    <span className="text-emerald-400">No deposit requirement</span>
                  )}
                </td>
                <td className="py-3 px-3 font-mono text-[11px] text-[#8290aa]">{gc.expiresAt}</td>
                <td className="py-3 px-3">
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                      gc.isVisibleToUsers ? "bg-emerald-500/15 text-emerald-400" : "bg-purple-500/15 text-purple-400"
                    }`}
                  >
                    {gc.isVisibleToUsers ? "Public / Listed" : "Private / Secret"}
                  </span>
                </td>
                <td className="py-3 px-3 text-right">
                  <button
                    onClick={() => onSaveGiftCodes(giftCodes.filter((x) => x.id !== gc.id))}
                    className="text-red-400 hover:text-red-300 text-xs"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create Gift Code Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#11182a] border border-[#263047] rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#263047] pb-3">
              <h4 className="font-bold text-white text-base flex items-center gap-2">
                <Gift className="w-5 h-5 text-amber-400" /> Create Conditional Gift Code
              </h4>
              <button onClick={() => setShowCreateModal(false)} className="text-[#8290aa] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[#8290aa] block mb-1">Code Name (Custom)</label>
                  <input
                    type="text"
                    value={codeName}
                    onChange={(e) => setCodeName(e.target.value)}
                    placeholder="e.g. VIP500, LUCKY2026"
                    className="w-full bg-[#17223b] border border-[#263047] rounded-lg px-3 py-2 text-white font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="text-[#8290aa] block mb-1">Reward Cash Amount (Rs)</label>
                  <input
                    type="number"
                    value={cashAmount}
                    onChange={(e) => setCashAmount(Number(e.target.value))}
                    className="w-full bg-[#17223b] border border-[#263047] rounded-lg px-3 py-2 text-white"
                  />
                </div>
              </div>

              {/* Conditions Box */}
              <div className="p-3 bg-[#141d33] rounded-xl border border-[#263047] space-y-3">
                <span className="text-[11px] font-bold text-amber-300 block">Eligibility Conditions</span>

                <div>
                  <label className="text-[#8290aa] block mb-1">Condition 1: Min Deposit Amount (Rs)</label>
                  <input
                    type="number"
                    value={minDeposit}
                    onChange={(e) => setMinDeposit(Number(e.target.value))}
                    placeholder="e.g. 1000 (0 for free)"
                    className="w-full bg-[#1b253d] border border-[#263047] rounded-lg px-3 py-1.5 text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[#8290aa] block mb-1">Condition 2: Time Window (Days)</label>
                    <input
                      type="number"
                      value={depositDays}
                      onChange={(e) => setDepositDays(Number(e.target.value))}
                      placeholder="e.g. 3 days"
                      className="w-full bg-[#1b253d] border border-[#263047] rounded-lg px-3 py-1.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[#8290aa] block mb-1">Condition 3: Deposit Count (Times)</label>
                    <input
                      type="number"
                      value={depositCount}
                      onChange={(e) => setDepositCount(Number(e.target.value))}
                      placeholder="e.g. 1 time"
                      className="w-full bg-[#1b253d] border border-[#263047] rounded-lg px-3 py-1.5 text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[#8290aa] block mb-1">Total Members Limit (Quota)</label>
                  <input
                    type="number"
                    value={claimLimit}
                    onChange={(e) => setClaimLimit(Number(e.target.value))}
                    className="w-full bg-[#17223b] border border-[#263047] rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-[#8290aa] block mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full bg-[#17223b] border border-[#263047] rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between p-3 bg-[#17223b] rounded-xl border border-[#263047]">
                <div>
                  <div className="text-xs font-semibold text-white">Visible to Users in Promotions</div>
                  <div className="text-[10px] text-[#8290aa]">When off, code remains secret for private VIP groups</div>
                </div>
                <Switch checked={isVisible} onCheckedChange={setIsVisible} />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#263047]">
              <Button onClick={() => setShowCreateModal(false)} variant="ghost" size="sm" className="text-xs text-[#8290aa]">
                Cancel
              </Button>
              <Button
                onClick={handleCreateCode}
                size="sm"
                className="bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-xl"
              >
                Create Gift Code
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// 9. SYSTEM SETTINGS VIEW
// -------------------------------------------------------------
function SettingsView() {
  return (
    <div className="admin-panel p-5 space-y-4">
      <h3 className="text-base font-bold text-white">System Settings & Platform Switches</h3>
      <div className="space-y-3">
        <PaymentMaintenanceSettings />

        <div className="flex items-center justify-between p-3.5 bg-[#17223b] rounded-xl border border-[#263047]">
          <div>
            <div className="text-sm font-semibold text-white">Fast Register with Phone Only</div>
            <div className="text-xs text-[#8290aa]">Instant registration without SMS OTP requirement</div>
          </div>
          <Switch defaultChecked />
        </div>

        <div className="flex items-center justify-between p-3.5 bg-[#17223b] rounded-xl border border-[#263047]">
          <div>
            <div className="text-sm font-semibold text-white">Instant Withdrawal Auto-Approval</div>
            <div className="text-xs text-[#8290aa]">Automatically approve withdrawals below Rs 2,000 for VIP3+</div>
          </div>
          <Switch />
        </div>
      </div>
    </div>
  );
}
