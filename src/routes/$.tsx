import { supabase } from "@/integrations/supabase/client";
import { useState, useEffect, useRef, Fragment } from "react";
import { createFileRoute } from '@tanstack/react-router'
import { SettingsPage } from "@/components/SettingsPage";
import VipPage from "@/components/VipPage";
import { SupportCenter, type SupportStart } from "@/components/SupportCenter";
import { useAgentLines } from "@/lib/support-store";
import { TopUpCouponsPage, type TopUpCoupon, type CouponTab } from "@/components/CouponsPage";
import WinGoGame from "@/components/WinGoGame";
import TrxWinGoGame from "@/components/TrxWinGoGame";
import K3Game from "@/components/K3Game";
import FiveDGame from "@/components/FiveDGame";
import MotoRaceGame from "@/components/MotoRaceGame";
import ChickenRoad2Game from "@/components/ChickenRoad2Game";
import AviatorGame from "@/components/AviatorGame";
import PartnerRewards from "@/components/PartnerRewards";
import SubordinateData from "@/components/SubordinateData";
import FortuneGemsGame from "@/components/FortuneGemsGame";
import SuperAceGame from "@/components/SuperAceGame";
import { EnterGameConfirm, InoutLoader } from "@/components/GameEntry";
import { DownloadAppBar, useRegisterAppWorker } from "@/components/DownloadApp";
import { MaintenancePage, usePaymentMaint } from "@/components/PaymentMaintenance";
import { type GameItem, RECOMMENDED_GAMES, TOP_GAMES, LOTTERY_GAMES, ORIGINAL_GAMES, SLOT_GAMES, FISHING_GAMES, CASINO_GAMES, PVC_GAMES, BUILT_GAME_IDS, GAMES_CONFIG_KEY, readGameOverrides, visibleGames, fetchGameOverrides, watchGameOverrides, type GameOverride } from "@/lib/game-catalog";
import { getBonusConfig, firstDepositBonusFor } from "@/lib/bonus-engine";
import { readWagerTag, wagerView } from "@/lib/wager-display";
import * as SW from "@/lib/server-wallet";
import AccountMain from "@/components/AccountMain";
import { PvPage, PvNav, PvBalance, PvIcon, PvEmpty, PvSmartPick, WalletMain, EarnMain, Arrow as PvArrow } from "@/components/PakvipWallet";
import { PV_IMG } from "@/components/pakvip-assets";
import { PV_AVATARS, CAPTCHA_SCENES } from "@/components/siteImages";
import type { ServerPlayer } from "@/lib/server-wallet";
import {
  Volume2,
  Gamepad2,
  Gift,
  Wallet,
  User,
  Flame,
  X,
  ChevronRight,
  Globe,
  Play,
  Trophy,
  MessageCircle,
  Zap,
  CheckCircle2,
  Bell,
  Headphones,
  HelpCircle,
  ShieldCheck,
  TrendingUp,
  Award,
  Copy,
  Share2,
  Users,
  Calendar,
  CreditCard,
  Lock,
  ArrowDownCircle,
  ArrowUpCircle,
  Clock,
  LogOut,
  RefreshCw,
  QrCode,
  DollarSign,
  Sparkles,
  Download,
  Smartphone,
  Search,
  Crown,
  ChevronDown,
  ChevronsRight,
  Check,
  Eye,
  EyeOff,
  Settings,
  MessageSquare,
  Megaphone,
  BookOpen,
  Info,
  Ticket,
  BarChart3,
  Receipt,
  History,
  Pencil,
  Gem,
  UserPlus,
  FileText,
  Percent,
  ChevronLeft as ChevronLeftIcon,
  ScanLine,
  AlertTriangle,
} from "lucide-react";

// ============================================================== //
// ADMIN-CONTROLLED CONTENT (set in /admin, saved in this browser)  //
// ============================================================== //
type AdminBanner = { id: string; title: string; imageUrl: string; targetLink?: string; isActive: boolean };
type AdminPopup = { id: string; title: string; imageUrl: string; sequenceOrder: number; isActive: boolean };
type AdminPayMethod = { id: string; name: string; accountTitle: string; accountNumber: string; qrCodeUrl: string; isActive: boolean };
function readAdmin<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
const DEFAULT_HOME_SLIDES = [
  "https://ossimg.pakvipacting.com/Pakvip/banner/Banner_20260823173234k1c5.png",
  "https://ossimg.pakvipacting.com/Pakvip/banner/Banner_20260823172133g2ho.png",
];
// Receiving account + QR for a payment method, as set in Admin > Payment Methods
function adminPayFor(id: DepositMethodId, list: AdminPayMethod[]): AdminPayMethod | null {
  const want = id === "easypaisa" ? "easypaisa" : id === "jazzcash" ? "jazzcash" : "";
  if (!want) return null;
  return list.find((m) => m.id === `pm_${want}` || m.name.toLowerCase().replace(/\s/g, "").includes(want)) || null;
}
function pushAdminOrder(key: string, order: Record<string, unknown>) {
  try {
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    localStorage.setItem(key, JSON.stringify([order, ...list]));
  } catch {
    // storage full: keep the order without the screenshot
    try {
      const list = JSON.parse(localStorage.getItem(key) || "[]");
      localStorage.setItem(key, JSON.stringify([{ ...order, screenshotUrl: "" }, ...list]));
    } catch {}
  }
}
const adminStamp = (d = new Date()) => {
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const sessionPhone = (): string => {
  try { return JSON.parse(localStorage.getItem("winzo_user") || "null")?.phone || ""; } catch { return ""; }
};
// ---- server data helpers (orders live in the database, not this browser) ----
const stampOf = (iso: string) => {
  const d = new Date(iso);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};
async function loadMyDeposits(): Promise<DepositOrder[]> {
  const list = await SW.myDeposits();
  return list.map((d) => ({
    orderNo: d.id, amount: d.amount, method: d.method as DepositMethodId, time: stampOf(d.created_at),
    status: d.status === "Pending" ? "Processing" : d.status, fromAccount: d.sender, txId: d.trx,
  }));
}
async function loadMyWithdrawals(): Promise<WithdrawOrder[]> {
  const list = await SW.myWithdrawals();
  return list.map((w) => ({
    orderNo: w.id, amount: w.amount, method: w.method as WithdrawMethodId, account: w.account, time: stampOf(w.created_at),
    status: w.status === "Pending" ? "Processing" : w.status === "Approved" ? "Completed" : "Rejected",
    reason: w.status === "Rejected" ? String(w.reason || "").trim() : "",
  }));
}
// live copy of the logged-in player from the server
function useServerMe(): ServerPlayer | null {
  const [me, setMe] = useState<ServerPlayer | null>(SW.getMe());
  useEffect(() => SW.onMe(setMe), []);
  return me;
}

// Promotion banners: add as many as you like, they stack vertically
const PROMO_BANNERS: {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  img: string;
  gradient: string;
  action: "game" | "deposit";
  gameId?: string;
}[] = [
  {
    id: "first-deposit",
    tag: "Bonus",
    title: "First Deposit Bonus",
    subtitle: "Get extra on your first deposit",
    img: "https://ossimg.pakvipacting.com/Pakvip/banner/Banner_20260823172133g2ho.png",
    gradient: "linear-gradient(135deg,#F0960E,#FFFFFF)",
    action: "deposit",
  },
  {
    id: "aviator",
    tag: "Hot",
    title: "Aviator",
    subtitle: "Cash out before the plane flies away",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/SPRIBE/aviator_20260812174827906.png",
    gradient: "linear-gradient(135deg,#E53935,#FFFFFF)",
    action: "game",
    gameId: "aviator-spribe",
  },
  {
    id: "wingo",
    tag: "Lottery",
    title: "Win Go",
    subtitle: "New round every 30 seconds",
    img: "https://ossimg.pakvipacting.com/Pakvip/banner/Banner_20260823173234k1c5.png",
    gradient: "linear-gradient(135deg,#F5B73B,#FFFFFF)",
    action: "game",
    gameId: "wingo-30s",
  },
  {
    id: "chicken",
    tag: "New",
    title: "Chicken Road",
    subtitle: "Cross the road, grow your multiplier",
    img: "https://ossimg.pakvipacting.com/Pakvip/banner/Banner_20260823173234k1c5.png",
    gradient: "linear-gradient(135deg,#FFB300,#FFFFFF)",
    action: "game",
    gameId: "chicken-road-original",
  },
];

export const Route = createFileRoute("/$")({
  head: () => ({
    meta: [
      { title: "Star Club - Pakistan's #1 Online Casino & Gaming Platform" },
      {
        name: "description",
        content: "Official Star Club: Pakistan's #1 Online Casino, Live Win Go, Lottery, Aviator, JILI Slots, JazzCash & EasyPaisa 24/7 Fast Payouts.",
      },
      {
        property: "og:title",
        content: "Star Club - Pakistan's #1 Online Casino & Gaming Platform",
      },
      {
        property: "og:description",
        content: "Play Super Ace, Aviator, Fortune Gems 2, and Win Go with instant PKR payouts.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "icon", href: "/pakvip/images/favico.ico" }],
  }),
  component: WinzoApp,
});

// Authentic pakvip21.com Theme Colors
const THEME = {
  bgL1: "#1A1918",
  bgL2: "#222121",
  bgL3: "#2B2A28",
  bgPill: "#3B3833",
  border: "#454037",
  cyan: "#F0960E",
  lime: "#F5B73B",
  gradient: "linear-gradient(90deg, #F5B73B 0%, #F0960E 100%)",
  textL1: "#F5F3F0",
  textL2: "#A8A5A1",
};
// White theme used by the deposit, withdraw, history and customer care screens
const LIGHT = {
  bgL1: "#F2F3F5",
  bgL2: "#FFFFFF",
  bgL3: "#F7F3EE",
  bgPill: "#EDE3D8",
  border: "#EADFD3",
  cyan: "#B1835A",
  lime: "#D9AD82",
  gradient: "linear-gradient(90deg, #D9AD82 0%, #B1835A 100%)",
  textL1: "#1E2637",
  textL2: "#768096",
};


// Official 3D Category Tabs from pakvip21 CDN
const CATEGORIES = [
  {
    id: "popular",
    label: "Hot Slots",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_202608131718483ic9.png",
  },
  {
    id: "lottery",
    label: "Lottery",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_20260810182325juft.png",
  },
  {
    id: "original",
    label: "Original",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_20260813171856trpj.png",
  },
  {
    id: "slots",
    label: "Slots",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_20260810182333aqc4.png",
  },
  {
    id: "fishing",
    label: "Fishing",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_2026081018222762uc.png",
  },
  {
    id: "casino",
    label: "Casino",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_20260810182256xty3.png",
  },
  {
    id: "pvc",
    label: "PVC",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_202608101822434ox5.png",
  },
  {
    id: "sports",
    label: "Sports",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_20260810182310dacc.png",
  },
];

const BET_PRESETS = [10, 50, 100, 200, 500, 1000] as const;
const AVIATOR_AUTO_CASHOUT_PRESETS = [1.5, 2, 3, 5] as const;


// Live Winning Information from pakvip21 API
const LIVE_WINNERS = [
  { user: "92300***781", game: "Aviator", amount: "Rs 1,240,500", time: "Just now" },
  { user: "Ali_Khan***92", game: "Super Ace", amount: "Rs 48,200", time: "1m ago" },
  { user: "92345***824", game: "Win Go 30s", amount: "Rs 350,000", time: "2m ago" },
  { user: "Malik***110", game: "Fortune Gems 2", amount: "Rs 18,900", time: "3m ago" },
  { user: "92312***993", game: "Space XY", amount: "Rs 92,600", time: "4m ago" },
  { user: "Farhan***567", game: "Cai Shen Fishing", amount: "Rs 64,000", time: "5m ago" },
  { user: "92333***812", game: "Chicken Road 2", amount: "Rs 115,000", time: "6m ago" },
  { user: "Raja***404", game: "Boxing King", amount: "Rs 27,800", time: "7m ago" },
];


// ============================================================== //
// DEPOSIT FLOW (full-screen recharge page)                       //
// ============================================================== //
type DepositMethodId = "easypaisa" | "jazzcash" | "trc20" | "bep20";
type DepositOrder = {
  orderNo: string;
  amount: number;
  method: DepositMethodId;
  time: string;
  status: "Processing" | "Completed" | "Rejected";
  fromAccount: string;
  txId: string;
};

// Put your real receiving details and QR image URLs here later.
const DEPOSIT_METHODS: {
  id: DepositMethodId;
  label: string;
  accountLabel: string;
  receiveName: string;
  receiveAccount: string;
  qrImage: string;
}[] = [
  { id: "easypaisa", label: "EasyPaisa", accountLabel: "EasyPaisa account number", receiveName: "Your account name", receiveAccount: "03XX XXXXXXX", qrImage: "" },
  { id: "jazzcash", label: "JazzCash", accountLabel: "JazzCash account number", receiveName: "Your account name", receiveAccount: "03XX XXXXXXX", qrImage: "" },
  { id: "trc20", label: "USDT-TRC20", accountLabel: "Your TRC20 wallet address", receiveName: "USDT (TRC20)", receiveAccount: "Your TRC20 address", qrImage: "" },
  { id: "bep20", label: "USDT-BEP20", accountLabel: "Your BEP20 wallet address", receiveName: "USDT (BEP20)", receiveAccount: "Your BEP20 address", qrImage: "" },
];
const DEPOSIT_AMOUNTS = [500, 1000, 2000, 3000, 5000, 10000, 20000, 30000, 50000];
const DEPOSIT_MIN = 300;
const DEPOSIT_MAX = 50000;
const DEPOSIT_BONUS = 0.03;

// Official brand logos (from Wikimedia Commons), embedded so no extra files are needed.
const LOGO_EP_ICON = "data:image/png;base64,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";
const LOGO_JC_ICON = "data:image/png;base64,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";
const LOGO_EP_WIDE = "data:image/png;base64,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";
const LOGO_JC_FULL = "data:image/png;base64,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";

// Brand colours used to theme each payment page
const BRAND: Record<DepositMethodId, { name: string; main: string; dark: string; soft: string; grad: string; wide?: string }> = {
  easypaisa: { name: "Easypaisa", main: "#22B05A", dark: "#0E7A3B", soft: "rgba(34,176,90,0.14)", grad: "linear-gradient(135deg, #2BD06D 0%, #13934A 55%, #0B6A35 100%)", wide: LOGO_EP_WIDE },
  jazzcash: { name: "JazzCash", main: "#ED1C24", dark: "#A50F16", soft: "rgba(237,28,36,0.14)", grad: "linear-gradient(135deg, #FFC20E 0%, #F2552B 45%, #C4141B 100%)", wide: LOGO_JC_FULL },
  trc20: { name: "USDT · TRC20", main: "#26A17B", dark: "#15745A", soft: "rgba(38,161,123,0.14)", grad: "linear-gradient(135deg, #3CCB9C 0%, #26A17B 50%, #126B51 100%)" },
  bep20: { name: "USDT · BEP20", main: "#F3BA2F", dark: "#B8860B", soft: "rgba(243,186,47,0.14)", grad: "linear-gradient(135deg, #FFD966 0%, #F3BA2F 50%, #B88A12 100%)" },
};

// Step-by-step guide per method (edit freely)
const PAY_STEPS: Record<DepositMethodId, string[]> = {
  easypaisa: [
    "Open the Easypaisa app and log in with your MPIN.",
    "Tap \"Scan QR\" and scan the code on this page, or choose \"Send Money\" → \"Easypaisa Account\" and enter the account number shown.",
    "Enter the exact order amount and confirm the payment.",
    "Copy the Transaction ID (TID) from the Easypaisa receipt.",
    "Come back here, tap \"I paid\" and submit the TID.",
  ],
  jazzcash: [
    "Open the JazzCash app and log in with your MPIN.",
    "Tap \"Scan QR\" and scan the code on this page, or choose \"Money Transfer\" → \"Mobile Account\" and enter the account number shown.",
    "Enter the exact order amount and confirm the payment.",
    "Copy the Transaction ID (TID) from the JazzCash receipt.",
    "Come back here, tap \"I paid\" and submit the TID.",
  ],
  trc20: [
    "Open your crypto wallet (Binance, Trust Wallet, TronLink, etc).",
    "Choose USDT and select the TRON (TRC20) network only.",
    "Scan the QR or paste the address shown and send the exact amount.",
    "Copy the transaction hash (TxID).",
    "Come back here, tap \"I paid\" and submit the TxID.",
  ],
  bep20: [
    "Open your crypto wallet (Binance, Trust Wallet, MetaMask, etc).",
    "Choose USDT and select the BNB Smart Chain (BEP20) network only.",
    "Scan the QR or paste the address shown and send the exact amount.",
    "Copy the transaction hash (TxID).",
    "Come back here, tap \"I paid\" and submit the TxID.",
  ],
};

const DEPOSIT_RULES = [
  { title: "Exact amount only", text: "Send exactly the order amount. A different amount cannot be matched and will not be credited.", color: "#FF5C5C" },
  { title: "10 minute limit", text: "Each QR / account is valid for 10 minutes. If time runs out, create a new deposit order.", color: "#FFB300" },
  { title: "One order, one payment", text: "Do not save the QR or pay the same order twice. Every order has a unique order number.", color: "#A0703F" },
  { title: "Don't cancel after paying", text: "Never cancel an order after sending money. Submit your TID instead.", color: "#A06BFF" },
  { title: "Processing time", text: "Orders are normally confirmed within 5 minutes and can take up to 2 hours.", color: "#3FA2FF" },
  { title: "Need help?", text: "Contact customer service with your order number if your deposit is not credited.", color: "#2BD06D" },
];

// USDT deposits are entered in USDT, Rs value is calculated from the live rate
const USDT_AMOUNTS = [10, 20, 50, 80, 100, 200, 300, 500, 1000, 2000, 3000, 5000];
const USDT_MIN = 10;
const USDT_MAX = 50000;
const USDT_FALLBACK_RATE = 280; // used only if the live rate can't be loaded
// Set to true when you want USDT deposits to go through
const USDT_DEPOSIT_ENABLED = false;

async function fetchUsdtPkrRate(): Promise<number | null> {
  try {
    const r = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=pkr");
    const j = await r.json();
    if (j?.tether?.pkr) return Number(j.tether.pkr);
  } catch {}
  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD");
    const j = await r.json();
    if (j?.rates?.PKR) return Number(j.rates.PKR);
  } catch {}
  return null;
}

const USDT_RULES = [
  { title: "Correct network only", text: "TRC20 orders must be sent on TRON, BEP20 orders on BNB Smart Chain. Wrong network means the funds are lost.", color: "#FF5C5C" },
  { title: "10 - 50,000 USDT", text: "Minimum deposit is 10 USDT and maximum is 50,000 USDT per order.", color: "#FFB300" },
  { title: "Live exchange rate", text: "The Rs amount is calculated from the live USDT rate at the time you create the order.", color: "#26A17B" },
  { title: "Exact amount", text: "Send exactly the USDT amount of the order. Network fees are paid separately by you.", color: "#A06BFF" },
  { title: "Confirmation time", text: "Credited after blockchain confirmations, usually 1 - 10 minutes.", color: "#3FA2FF" },
  { title: "One address, one order", text: "The deposit address is for this order only. Don't save it and pay again later.", color: "#2BD06D" },
];

const DEPOSIT_CSS = `
html{scrollbar-gutter:stable}
@keyframes dpSpin{to{transform:rotate(360deg)}}
@keyframes dpSpinRev{to{transform:rotate(-360deg)}}
@keyframes dpPulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.08);opacity:.85}}
@keyframes dpRipple{0%{transform:scale(.6);opacity:.7}100%{transform:scale(1.9);opacity:0}}
@keyframes dpShimmer{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}
@keyframes dpStripes{to{background-position:28px 0}}
@keyframes dpBounce{0%,80%,100%{transform:translateY(0);opacity:.4}40%{transform:translateY(-6px);opacity:1}}
@keyframes dpFadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
@keyframes dpPop{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.12);opacity:1}100%{transform:scale(1)}}
@keyframes dpGlow{0%,100%{box-shadow:0 0 0 0 rgba(255,255,255,.0)}50%{box-shadow:0 0 22px 2px rgba(255,255,255,.18)}}
.dp-fade{animation:dpFadeUp .35s ease both}
.dp-input{font-size:16px !important}
`;

function MethodLogo({ id, size = 36 }: { id: DepositMethodId; size?: number }) {
  if (id === "easypaisa" || id === "jazzcash")
    return (
      <span className="inline-flex items-center justify-center bg-white overflow-hidden shadow-sm flex-shrink-0" style={{ width: size, height: size, borderRadius: size * 0.26 }}>
        <img src={id === "easypaisa" ? LOGO_EP_ICON : LOGO_JC_ICON} alt={id === "easypaisa" ? "Easypaisa" : "JazzCash"} className="w-[86%] h-[86%] object-contain" draggable={false} />
      </span>
    );
  if (id === "trc20")
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" className="flex-shrink-0">
        <circle cx="20" cy="20" r="20" fill="#26A17B" />
        <path d="M11 10.5h18v4.2h-6.8v3.1c4.6.3 8 1.3 8 2.5s-3.4 2.2-8 2.5v8.7h-4.4v-8.7c-4.6-.3-8-1.3-8-2.5s3.4-2.2 8-2.5v-3.1H11v-4.2zm6.8 9.1c-3 .2-5.2.6-5.2 1.1 0 .6 3.3 1.1 7.4 1.1s7.4-.5 7.4-1.1c0-.5-2.2-.9-5.2-1.1v2c-.7.1-1.4.1-2.2.1s-1.5 0-2.2-.1v-2z" fill="#fff" />
      </svg>
    );
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className="flex-shrink-0">
      <circle cx="20" cy="20" r="20" fill="#FFFFFF" />
      <g fill="#F3BA2F">
        <path d="M20 9l6 6-3.3 3.3-6-6z" />
        <path d="M20 9l3.3 3.3-6 6-3.3-3.3z" />
        <path d="M12.7 16.7L16 20l-3.3 3.3L9.4 20z" />
        <path d="M27.3 16.7l3.3 3.3-3.3 3.3L24 20z" />
        <path d="M20 16.7l3.3 3.3-3.3 3.3-3.3-3.3z" />
        <path d="M14 25l6 6 6-6-3.3-3.3L20 24.4l-2.7-2.7z" />
      </g>
    </svg>
  );
}

// Big brand banner shown at the top of every payment page
function BrandBanner({ id, title, sub, withdraw }: { id: DepositMethodId; title: string; sub?: string; withdraw?: boolean }) {
  const b = BRAND[id];
  return (
    <div className="relative overflow-hidden rounded-2xl p-4 text-[#1E2637] shadow-[0_10px_30px_rgba(0,0,0,0.35)]" style={{ background: b.grad }}>
      <div className="pointer-events-none absolute -top-12 -right-10 w-40 h-40 rounded-full bg-[#EDE3D8]" />
      <div className="pointer-events-none absolute -bottom-14 -left-8 w-36 h-36 rounded-full bg-black/10" />
      <div className="relative flex items-center gap-3">
        <div className="h-14 px-2.5 rounded-xl bg-white flex items-center justify-center shadow-md flex-shrink-0" style={{ minWidth: 56 }}>
          {b.wide ? <img src={b.wide} alt={b.name} className="h-9 w-[96px] object-contain" draggable={false} /> : <MethodLogo id={id} size={40} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[17px] font-black leading-tight drop-shadow">{title}</div>
          <div className="text-[11.5px] text-[#1E2637]/85 mt-0.5">{sub ?? `Pay securely with ${b.name}`}</div>
        </div>
      </div>
      <div className="relative mt-3 flex items-center gap-3 text-[10.5px] font-semibold text-[#1E2637]/90">
        <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> Secure</span>
        <span className="flex items-center gap-1"><Zap className="w-3.5 h-3.5" /> Fast credit</span>
        {withdraw ? <span className="flex items-center gap-1"><Lock className="w-3.5 h-3.5" /> Verified payout</span> : <span className="flex items-center gap-1"><Gift className="w-3.5 h-3.5" /> +{getBonusConfig().depositBonusPct}% bonus</span>}
      </div>
    </div>
  );
}

// Simple deposit loader: dark site background with one spinning circle
function BlackSpinner(_p: { id?: DepositMethodId; text?: string }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center" style={{ background: "#FFFFFF" }}>
      <style>{"@keyframes bkSpin{to{transform:rotate(360deg)}}"}</style>
      <span
        className="w-11 h-11 rounded-full"
        style={{ border: "4px solid rgba(177,131,90,0.18)", borderTopColor: "#B1835A", animation: "bkSpin .8s linear infinite" }}
        aria-label="Loading"
      />
    </div>
  );
}

// Animated loader: brand logo, spinning rings, ripple, stage text and striped progress bar
function DepositLoader({ id, title, stages, duration }: { id: DepositMethodId; title: string; stages: string[]; duration: number }) {
  const b = BRAND[id];
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => {
      const p = Math.min(99, ((Date.now() - start) / duration) * 100);
      setProgress(p);
    }, 120);
    return () => clearInterval(t);
  }, [duration]);
  const stageIdx = Math.min(stages.length - 1, Math.floor((progress / 100) * stages.length));
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center dp-fade">
      <div className="relative w-40 h-40 flex items-center justify-center">
        <span className="absolute inset-6 rounded-full" style={{ background: b.main, animation: "dpRipple 1.8s ease-out infinite" }} />
        <span className="absolute inset-6 rounded-full" style={{ background: b.main, animation: "dpRipple 1.8s ease-out .9s infinite" }} />
        <span className="absolute inset-0 rounded-full" style={{ background: `conic-gradient(from 0deg, transparent 0deg, ${b.main} 120deg, #FFD54A 200deg, transparent 260deg)`, animation: "dpSpin 1.4s linear infinite", WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 6px), #000 calc(100% - 5px))", mask: "radial-gradient(farthest-side, transparent calc(100% - 6px), #000 calc(100% - 5px))" }} />
        <span className="absolute inset-3 rounded-full border-2 border-dashed border-white/25" style={{ animation: "dpSpinRev 6s linear infinite" }} />
        <span className="absolute inset-0" style={{ animation: "dpSpin 3s linear infinite" }}>
          <span className="absolute left-1/2 -top-1 -ml-1.5 w-3 h-3 rounded-full bg-[#FFD54A] shadow-[0_0_10px_#FFD54A]" />
        </span>
        <div className="relative w-20 h-20 rounded-2xl bg-white flex items-center justify-center shadow-xl" style={{ animation: "dpPulse 1.6s ease-in-out infinite" }}>
          <MethodLogo id={id} size={64} />
        </div>
      </div>

      <p className="mt-7 text-[16px] font-black text-[#1E2637]">{title}</p>
      <p key={stageIdx} className="mt-1.5 text-[12.5px] font-semibold dp-fade" style={{ color: b.main === "#ED1C24" ? "#FF8A8F" : b.main }}>{stages[stageIdx]}</p>

      <div className="mt-5 w-full max-w-[280px]">
        <div className="relative h-3 rounded-full bg-[#F7F3EE] overflow-hidden">
          <div
            className="h-full rounded-full transition-[width] duration-150 ease-linear relative overflow-hidden"
            style={{
              width: `${progress}%`,
              backgroundImage: `repeating-linear-gradient(45deg, rgba(255,255,255,.22) 0 7px, transparent 7px 14px), ${b.grad}`,
              backgroundSize: "28px 28px, 100% 100%",
              animation: "dpStripes .6s linear infinite",
            }}
          >
            <span className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent" style={{ animation: "dpShimmer 1.2s ease-in-out infinite" }} />
          </div>
        </div>
        <div className="mt-2 flex justify-between text-[11px]">
          <span className="text-[#768096] flex items-center gap-1">
            {[0, 1, 2].map((i) => (
              <span key={i} className="w-1.5 h-1.5 rounded-full bg-white" style={{ animation: `dpBounce 1s ${i * 0.15}s infinite` }} />
            ))}
          </span>
          <span className="font-black text-[#1E2637]">{Math.floor(progress)}%</span>
        </div>
      </div>

      <div className="mt-6 w-full max-w-[300px] space-y-2 text-left">
        {stages.map((s, i) => (
          <div key={s} className={`flex items-center gap-2.5 px-3 py-2 rounded-xl transition ${i <= stageIdx ? "bg-white/[0.06]" : "opacity-40"}`}>
            {i < stageIdx ? (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" style={{ color: "#2BD06D" }} />
            ) : i === stageIdx ? (
              <span className="w-4 h-4 rounded-full border-2 border-[#EADFD3] flex-shrink-0" style={{ borderTopColor: b.main, animation: "dpSpin .8s linear infinite" }} />
            ) : (
              <span className="w-4 h-4 rounded-full border-2 border-[#EADFD3] flex-shrink-0" />
            )}
            <span className="text-[12px] text-[#1E2637]/90">{s}</span>
          </div>
        ))}
      </div>
      <p className="mt-6 text-[11px] text-[#7D8597] flex items-center gap-1"><Lock className="w-3 h-3" /> 256-bit encrypted · Do not close this page</p>
    </div>
  );
}

function QrUnavailable({ small = false }: { small?: boolean | undefined }) {
  return (
    <div className={`flex h-full w-full items-center justify-center p-2 text-center text-[#667085] ${small ? "text-[8px]" : "text-[12px]"}`}>
      Real payment QR unavailable
    </div>
  );
}

// Simple drawings used in the 3-step "How to pay" guide
function GuideArt({ step, small, qr }: { step: 1 | 2 | 3; small?: boolean; qr?: React.ReactNode }) {
  if (step === 1)
    return (
      <div className={small ? "w-[56px] h-[56px]" : "w-[150px] h-[150px] rounded-[14px] border border-[#E4E8EE] p-2.5"}>
        {qr ?? <QrUnavailable small={small} />}
      </div>
    );
  if (step === 2)
    return (
      <svg viewBox="0 0 300 170" className="w-full h-full">
        <rect width="300" height="170" fill="#1F3A3A" />
        <circle cx="40" cy="38" r="16" fill="none" stroke="#fff" strokeWidth="2.5" />
        <rect x="32" y="30" width="12" height="10" rx="1.5" fill="none" stroke="#fff" strokeWidth="2" />
        <rect x="36" y="34" width="12" height="10" rx="1.5" fill="#1F3A3A" stroke="#fff" strokeWidth="2" />
        <rect x="70" y="24" width="120" height="28" rx="14" fill="none" stroke="#fff" strokeWidth="2" />
        <text x="130" y="43" textAnchor="middle" fontSize="13" fill="#fff" fontFamily="Arial">Enter Till ID</text>
        <rect x="0" y="80" width="300" height="90" rx="14" fill="#fff" />
        <text x="16" y="108" fontSize="15" fontWeight="700" fill="#1E2637" fontFamily="Arial">Recent Scans</text>
        {[30, 85, 195, 250].map((x) => <circle key={x} cx={x} cy="145" r="9" fill="none" stroke="#98A2B3" strokeWidth="2" />)}
        <rect x="124" y="122" width="52" height="44" rx="8" fill="#5A0F14" />
        <rect x="136" y="132" width="28" height="24" rx="3" fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="6 4" />
        <path d="M100 118 L128 138" stroke="#E5322D" strokeWidth="3" markerEnd="url(#ga)" />
        <path d="M90 70 L52 52" stroke="#E5322D" strokeWidth="3" markerEnd="url(#ga)" />
        <defs><marker id="ga" markerWidth="8" markerHeight="8" refX="5" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="#E5322D" /></marker></defs>
      </svg>
    );
  return (
    <svg viewBox="0 0 300 170" className="w-full h-full">
      <rect width="300" height="170" fill="#fff" />
      <circle cx="150" cy="20" r="11" fill="#5A0F14" />
      <text x="150" y="46" textAnchor="middle" fontSize="11" fontWeight="700" fill="#8B1A1A" fontFamily="Arial">Transaction Successful</text>
      <rect x="80" y="56" width="140" height="104" rx="6" fill="#fff" stroke="#E4E8EE" />
      <text x="150" y="78" textAnchor="middle" fontSize="13" fontWeight="700" fill="#1E2637" fontFamily="Arial">Rs. 10.00</text>
      <line x1="88" y1="92" x2="212" y2="92" stroke="#E4E8EE" strokeDasharray="3 3" />
      <text x="88" y="108" fontSize="8" fill="#667085" fontFamily="Arial">Transaction Amount</text>
      <text x="212" y="108" textAnchor="end" fontSize="8" fill="#667085" fontFamily="Arial">Rs. 10.00</text>
      <text x="88" y="124" fontSize="8" fill="#667085" fontFamily="Arial">Transaction Fee</text>
      <text x="212" y="124" textAnchor="end" fontSize="8" fill="#10894E" fontFamily="Arial">Free</text>
      <text x="88" y="142" fontSize="8" fill="#667085" fontFamily="Arial">TID</text>
      <rect x="150" y="133" width="64" height="13" fill="none" stroke="#E5322D" strokeWidth="1.5" />
      <text x="182" y="143" textAnchor="middle" fontSize="8" fill="#1E2637" fontFamily="Arial">72691212xxxx</text>
      <path d="M70 165 L146 144" stroke="#E5322D" strokeWidth="2.5" markerEnd="url(#gb)" />
      <defs><marker id="gb" markerWidth="8" markerHeight="8" refX="5" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="#E5322D" /></marker></defs>
    </svg>
  );
}

function DepositFlow({ balance, onClose, onSubmitted, toast, onVoucher }: { balance: number; onClose: () => void; onSubmitted?: () => void; toast: (m: string) => void; onVoucher?: (o: DepositOrder) => void }) {
  const bonusCfg = getBonusConfig();
  const DEPOSIT_BONUS = bonusCfg.depositBonusEnabled ? bonusCfg.depositBonusPct / 100 : 0;
  const bonusPct = bonusCfg.depositBonusEnabled ? bonusCfg.depositBonusPct : 0;
  const srvMe = useServerMe();
  const isFirstDeposit = (srvMe?.deposit_count ?? 0) === 0;
  const firstBonus = (a: number) => (isFirstDeposit ? firstDepositBonusFor(a, bonusCfg) : 0);
  const C = { bg: "#F2F3F5", card: "#FFFFFF", card2: "#F7F3EE", border: "rgba(177,131,90,0.18)", grad: "linear-gradient(90deg, #B1835A 0%, #D9AD82 100%)" };
  const AMOUNT_COLORS = ["#21D9CC", "#3FA2FF", "#A06BFF", "#FF6FB5", "#FFB300", "#FF7A45", "#2BD06D", "#F2554F", "#FFD54A"];
  const [method, setMethod] = useState<DepositMethodId>("easypaisa");
  const [amount, setAmount] = useState<number>(500);
  const [custom, setCustom] = useState("500");
  const [step, setStep] = useState<"form" | "loading" | "account" | "qr" | "proof" | "submitting" | "done">("form");
  const [fromAccount, setFromAccount] = useState("");
  const [orderNo, setOrderNo] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [txId, setTxId] = useState("");
  const [guide, setGuide] = useState<0 | 1 | 2 | 3>(0);
  const [notesOpen, setNotesOpen] = useState(false);
  const [orders, setOrders] = useState<DepositOrder[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<AdminPayMethod[]>([]);
  const [paymentMethodsLoaded, setPaymentMethodsLoaded] = useState(false);
  const [paymentMethodsError, setPaymentMethodsError] = useState(false);
  const [paymentMethodRetry, setPaymentMethodRetry] = useState(0);
  const [qrImageFailed, setQrImageFailed] = useState(false);
  const [loadMs, setLoadMs] = useState(15000);
  const [usdtAmount, setUsdtAmount] = useState<number>(10);
  const [usdtCustom, setUsdtCustom] = useState("10");
  const [rate, setRate] = useState<number | null>(null);
  const [rateAt, setRateAt] = useState("");
  const loadRate = async () => {
    const r = await fetchUsdtPkrRate();
    setRate(r);
    const d = new Date();
    setRateAt(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`);
  };
  useEffect(() => {
    loadRate();
    const t = setInterval(loadRate, 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    let active = true;
    const loadPaymentMethods = async () => {
      setPaymentMethodsLoaded(false);
      setPaymentMethodsError(false);
      const { data, error } = await (supabase as any)
        .from("site_settings")
        .select("value")
        .eq("key", "winzo_admin_payment_methods")
        .maybeSingle();
      if (!active) return;
      if (error) {
        setPaymentMethods([]);
        setPaymentMethodsError(true);
      } else {
        const value = data?.value;
        setPaymentMethods(Array.isArray(value)
          ? value.filter((item: unknown): item is AdminPayMethod =>
              !!item && typeof item === "object" &&
              typeof (item as AdminPayMethod).id === "string" &&
              typeof (item as AdminPayMethod).name === "string" &&
              typeof (item as AdminPayMethod).qrCodeUrl === "string")
          : []);
      }
      setPaymentMethodsLoaded(true);
    };
    void loadPaymentMethods();
    return () => { active = false; };
  }, [paymentMethodRetry]);
  const scrollRef = useRef<HTMLDivElement>(null);

  // deposit history comes from the server and refreshes by itself
  useEffect(() => SW.poll(() => { loadMyDeposits().then(setOrders); }, 5000), []);

  // Keep the page width/zoom stable: lock background scroll without shifting the layout
  useEffect(() => {
    const body = document.body;
    const prevOverflow = body.style.overflow;
    const prevPad = body.style.paddingRight;
    const sbw = window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = "hidden";
    if (sbw > 0) body.style.paddingRight = `${sbw}px`;
    return () => {
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPad;
    };
  }, []);

  // Each new page starts at the top
  useEffect(() => {
    if (step !== "proof") scrollRef.current?.scrollTo({ top: 0 });
  }, [step]);


  // 10-minute QR countdown
  useEffect(() => {
    if (step !== "account" && step !== "qr" && step !== "proof") return;
    if (secondsLeft <= 0) {
      toast("Order expired. Please create a new deposit.");
      setStep("form");
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [step, secondsLeft]);

  const baseM = DEPOSIT_METHODS.find((x) => x.id === method)!;
  const adminPm = adminPayFor(method, paymentMethods);
  const m = adminPm
    ? { ...baseM, receiveName: adminPm.accountTitle || baseM.receiveName, receiveAccount: adminPm.accountNumber || baseM.receiveAccount, qrImage: adminPm.qrCodeUrl || "" }
    : baseM;
  const qrAvailable = Boolean(m.qrImage && !qrImageFailed);
  useEffect(() => { setQrImageFailed(false); }, [m.qrImage]);
  const isUsdt = method === "trc20" || method === "bep20";
  const usdtValid = usdtAmount >= USDT_MIN && usdtAmount <= USDT_MAX;
  const liveRate = rate ?? USDT_FALLBACK_RATE;
  const usdtPkr = usdtAmount * liveRate;
  const b = BRAND[method];
  const isWallet = method === "easypaisa" || method === "jazzcash";
  const valid = amount >= DEPOSIT_MIN && amount <= DEPOSIT_MAX;
  const money = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtTime = (d: Date) => {
    const p = (x: number) => String(x).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  };
  const newOrderNo = () => {
    const d = new Date();
    const p = (x: number) => String(x).padStart(2, "0");
    return `RC${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${Math.floor(100000 + Math.random() * 900000)}`;
  };
  const copy = (t: string, msg = "Copied!") => {
    navigator.clipboard.writeText(t);
    toast(msg);
  };

  const startDeposit = () => {
    if (isUsdt) {
      if (!usdtValid) return toast(`Amount must be between ${USDT_MIN} and ${USDT_MAX.toLocaleString()} USDT`);
      if (!USDT_DEPOSIT_ENABLED) return toast("USDT channel is busy right now. Please try again later or use Easypaisa / JazzCash.");
    }
    if (!valid) return toast(`Amount must be between Rs ${DEPOSIT_MIN} and Rs ${DEPOSIT_MAX.toLocaleString()}`);
    setFromAccount("");
    const ms = 3000 + Math.floor(Math.random() * 2001); // 3-5s
    setLoadMs(ms);
    setStep("loading");
    setTimeout(() => {
      setOrderNo(newOrderNo());
      setSecondsLeft(600);
      setTxId("");
      setGuide(0);
      setStep("account");
    }, ms);
  };

  const submitAccount = () => {
    if (!/^03\d{9}$/.test(fromAccount.trim())) return toast(`Please enter your ${b.name} number, e.g. 03XXXXXXXXX`);
    setStep("qr");
  };

  // Save the order's QR as a PNG (goes to Downloads / Gallery on phones)
  const saveQr = async () => {
    if (!paymentMethodsLoaded) return toast("The payment QR is still loading. Please wait a moment.");
    if (!m.qrImage || qrImageFailed) {
      setPaymentMethodRetry((n) => n + 1);
      return toast("The real payment QR is unavailable. Reloading it, please try again.");
    }
    const src = m.qrImage;
    const download = (href: string, fileName: string) => {
      const a = document.createElement("a");
      a.href = href; a.download = fileName; a.rel = "noopener";
      document.body.appendChild(a); a.click(); a.remove();
    };
    // Turn the stored QR (data URL or normal link) into an image file
    const toBlob = async (): Promise<Blob> => {
      const dataMatch = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(src);
      if (dataMatch) {
        const type = dataMatch[1] || "image/png";
        const body = dataMatch[3] ?? "";
        if (dataMatch[2]) {
          const bin = atob(body.replace(/\s/g, ""));
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          return new Blob([bytes], { type });
        }
        return new Blob([decodeURIComponent(body)], { type });
      }
      const response = await fetch(src, { mode: "cors", cache: "no-store" });
      if (!response.ok) throw new Error("QR download failed");
      return response.blob();
    };
    try {
      const blob = await toBlob();
      if (!blob.type.startsWith("image/") || blob.size === 0) throw new Error("Invalid QR image");
      const extension = blob.type.includes("jpeg") || blob.type.includes("jpg") ? "jpg" : (blob.type.split("/")[1] || "png").replace("svg+xml", "svg");
      const fileName = `${b.name}-QR-${orderNo || "order"}.${extension}`;
      const file = new File([blob], fileName, { type: blob.type });
      const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
      if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && nav.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: fileName });
          toast("Choose Save Image / Save to Photos to keep it in your gallery.");
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return;
        }
      }
      const url = URL.createObjectURL(blob);
      download(url, fileName);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast("QR code saved. Check your Downloads or Gallery.");
    } catch {
      // Last resort: open the real QR so the user can long-press and save it
      const w = window.open(src, "_blank", "noopener");
      toast(w ? "Long-press the QR and choose Save image." : "Could not save the QR. Please take a screenshot instead.");
    }
  };

  const submitProof = async () => {
    if (!/^\d{11,12}$/.test(txId.trim())) return toast("Enter the full 11 or 12-digit Transaction ID");
    setStep("submitting");
    const started = Date.now();
    // the order goes straight to the admin Deposits queue on the server
    const r = await SW.createDeposit({ id: orderNo, method, amount, sender: fromAccount.trim(), trx: txId.trim(), proof: "" });
    if (!r.ok) {
      setStep("proof");
      return toast(r.message || "Could not submit the order. Please try again.");
    }
    loadMyDeposits().then(setOrders);
    const wait = Math.max(0, 1500 - (Date.now() - started));
    setTimeout(() => {
      toast("Your deposit request has been received");
      if (onSubmitted) onSubmitted();
      else setStep("done");
    }, wait);
  };

  const statusColor = (s: DepositOrder["status"]) => (s === "Completed" ? "#17B15E" : s === "Rejected" ? "#F2554F" : "#FFB300");
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const timePct = (secondsLeft / 600) * 100;

  const TopBar = ({ title, onBack, brand }: { title: string; onBack: () => void; brand?: boolean }) => (
    <div
      className="sticky top-0 z-10 h-12 flex items-center justify-center border-b flex-shrink-0"
      style={brand ? { background: b.grad, borderColor: "rgba(255,255,255,0.15)" } : { background: "linear-gradient(90deg, #FFFFFF 0%, #FFFFFF 50%, #FFFFFF 100%)", borderColor: C.border }}
    >
      <button onClick={onBack} className="absolute left-2 w-9 h-9 flex items-center justify-center text-[#1E2637]" aria-label="Back">
        <ChevronRight className="w-5 h-5 rotate-180" />
      </button>
      <h2 className="text-[15px] font-black text-[#1E2637] flex items-center gap-2">
        {brand && <MethodLogo id={method} size={22} />}
        {title}
      </h2>
      <button onClick={() => toast("Customer service is online 24/7")} className="absolute right-2 w-9 h-9 flex items-center justify-center text-[#1E2637]/90" aria-label="Help">
        <Headphones className="w-[18px] h-[18px]" />
      </button>
    </div>
  );

  const SectionTitle = ({ icon: Icon, title, color }: { icon: typeof Wallet; title: string; color: string }) => (
    <div className="flex items-center gap-2 mb-3">
      <span className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${color}22` }}>
        <Icon className="w-4 h-4" style={{ color }} />
      </span>
      <h3 className="text-[13.5px] font-black text-[#1E2637]">{title}</h3>
    </div>
  );

  const StepsCard = () => (
    <div className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
      <SectionTitle icon={BookOpen} title={`How to pay with ${b.name}`} color={b.main === "#ED1C24" ? "#FF6B70" : b.main} />
      <ol className="space-y-2.5">
        {PAY_STEPS[method].map((t, i) => (
          <li key={t} className="flex gap-3">
            <span className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black text-[#1E2637] flex-shrink-0 shadow" style={{ background: b.grad }}>{i + 1}</span>
            <span className="text-[12px] leading-relaxed text-[#4A5060] pt-0.5">{t}</span>
          </li>
        ))}
      </ol>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/85">
      <style>{DEPOSIT_CSS}</style>
      <div
        ref={scrollRef}
        className="relative w-full max-w-md h-full overflow-y-auto overflow-x-hidden flex flex-col md:border-x md:border-[#EADFD3]"
        style={{ background: "radial-gradient(120% 50% at 50% 0%, #FFFFFF 0%, #F2F3F5 55%)" }}
      >
        {step === "form" && (
          <PvPage style={{ minHeight: "100%" }}>
            <PvNav
              title="Deposit"
              onBack={onClose}
              right="Deposit history"
              onRight={() => document.getElementById("pv-dep-history")?.scrollIntoView({ behavior: "smooth" })}
            />
            <div className="rc">
              <PvBalance label="Balance" amount={`Rs${money(balance)}`} onRefresh={() => toast("Balance refreshed")} />

              {/* Payment methods (4 columns) */}
              <div className="tab">
                {DEPOSIT_METHODS.map((pm) => (
                  <button key={pm.id} className={pm.id === method ? "on" : ""} onClick={() => setMethod(pm.id)}>
                    {bonusPct > 0 && (
                      <div className="gift" style={{ backgroundImage: `url(${PV_IMG.gift})` }}>
                        <span>+{bonusPct}%</span>
                      </div>
                    )}
                    <div className="top"><MethodLogo id={pm.id} size={34} /></div>
                    <div className="bot">{pm.label}</div>
                  </button>
                ))}
              </div>

              {/* Channel (auto-assigned) */}
              <PvSmartPick />

              {/* Deposit amount */}
              <div className="box">
                <div className="pm-t">
                  <PvIcon name="saveWallet" />
                  {isUsdt ? "Deposit amount (USDT)" : "Deposit amount"}
                </div>
                {isUsdt ? (
                  <>
                    <div className="pm-l">
                      {USDT_AMOUNTS.map((a) => (
                        <button key={a} className={a === usdtAmount ? "on" : ""} onClick={() => { setUsdtAmount(a); setUsdtCustom(String(a)); }}>
                          <div className="amount"><MethodLogo id={method} size={18} />{a >= 1000 ? `${a / 1000}K` : a}</div>
                        </button>
                      ))}
                    </div>
                    <div className="pm-in">
                      <div className="pl"><MethodLogo id={method} size={22} /></div>
                      <input
                        inputMode="decimal"
                        value={usdtCustom}
                        onChange={(e) => {
                          let v = e.target.value.replace(/[^\d.]/g, "");
                          const parts = v.split(".");
                          if (parts.length > 2) v = parts[0] + "." + parts.slice(1).join("");
                          const [i = "", d] = v.split(".");
                          v = d !== undefined ? `${i.slice(0, 5)}.${d.slice(0, 2)}` : i.slice(0, 5);
                          setUsdtCustom(v);
                          setUsdtAmount(Number(v) || 0);
                        }}
                        placeholder={`${USDT_MIN} - ${USDT_MAX.toLocaleString()}`}
                      />
                      <span className="u">USDT</span>
                      {usdtCustom && <button className="x" onClick={() => { setUsdtCustom(""); setUsdtAmount(0); }} aria-label="Clear">✕</button>}
                    </div>
                    {!usdtValid && usdtCustom && <p className="pm-err">Enter an amount between {USDT_MIN} and {USDT_MAX.toLocaleString()} USDT</p>}
                    <div className="rd">
                      <div className="rd-h">
                        <span className="tg">Actual credit</span>
                        <span className="v">≈ Rs{usdtValid ? money(usdtPkr) : "0.00"}</span>
                      </div>
                      <div className="rd-b">
                        <div className="rd-r"><span className="lb">You pay</span><span className="tk" /><span className="v">{usdtValid ? usdtAmount.toLocaleString(undefined, { maximumFractionDigits: 2 }) : 0} USDT</span></div>
                        <div className="rd-r">
                          <span className="lb rw">Rate {rate ? `· Live ${rateAt}` : "· Estimated"}</span><span className="tk" />
                          <button className="v rw" style={{ background: "none", border: "none", padding: 0 }} onClick={loadRate}>1 USDT ≈ Rs{liveRate.toFixed(2)}</button>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="pm-l">
                      {DEPOSIT_AMOUNTS.map((a) => {
                        const bonus = Math.round(a * DEPOSIT_BONUS) + firstBonus(a);
                        return (
                          <button key={a} className={a === amount ? "on" : ""} onClick={() => { setAmount(a); setCustom(String(a)); }}>
                            <div className="amount"><span>Rs</span>{a >= 1000 ? `${a / 1000}K` : a}</div>
                            {bonus > 0 && <div className="gift">Bonus <b>+ Rs{bonus}</b></div>}
                          </button>
                        );
                      })}
                    </div>
                    <div className="pm-in">
                      <div className="pl">Rs</div>
                      <input
                        inputMode="numeric"
                        value={custom}
                        onChange={(e) => {
                          const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                          setCustom(v);
                          setAmount(Number(v) || 0);
                        }}
                        placeholder={`${DEPOSIT_MIN} - ${DEPOSIT_MAX.toLocaleString()}`}
                      />
                      {custom && <button className="x" onClick={() => { setCustom(""); setAmount(0); }} aria-label="Clear">✕</button>}
                    </div>
                    {!valid && custom && <p className="pm-err">Enter an amount between Rs{DEPOSIT_MIN} and Rs{DEPOSIT_MAX.toLocaleString()}</p>}
                    {valid && (
                      <div className="rd">
                        <div className="rd-h">
                          <span className="tg">Actual credit</span>
                          <span className="v">Rs{money(amount * (1 + DEPOSIT_BONUS) + firstBonus(amount))}</span>
                        </div>
                        <div className="rd-b">
                          <div className="rd-r"><span className="lb">You pay</span><span className="tk" /><span className="v">Rs{money(amount)}</span></div>
                          <div className="rd-r"><span className="lb rw">Bonus {bonusPct}%{isFirstDeposit ? " + 1st deposit" : ""}</span><span className="tk" /><span className="v rw">+Rs{money(amount * DEPOSIT_BONUS + firstBonus(amount))}</span></div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Recharge instructions */}
              <div className="intro">
                <div className="intro-t">
                  <PvIcon name="shuoming" />
                  Recharge instructions
                </div>
                <div className="intro-l">
                  {(isUsdt ? USDT_RULES : DEPOSIT_RULES).map((r) => (
                    <p key={r.title}><span>{r.title}:</span> {r.text}</p>
                  ))}
                  {PAY_STEPS[method].map((t, i) => (
                    <p key={t}>Step {i + 1}: {t}</p>
                  ))}
                </div>
              </div>

              {/* Deposit history */}
              <div className="rec" id="pv-dep-history">
                <div className="rec-t">
                  <PvIcon name="historyHead" />
                  <span>Deposit history</span>
                </div>
                {orders.length === 0 ? (
                  <PvEmpty />
                ) : (
                  orders.map((o) => (
                    <div className="rec-i" key={o.orderNo}>
                      <div className="rec-h">
                        <span className="tg">Deposit</span>
                        <span className={o.status === "Completed" ? "ok" : o.status === "Rejected" ? "no" : "pd"}>{o.status}</span>
                      </div>
                      <div className="rec-r money"><span>Balance</span><span>Rs{money(o.amount)}</span></div>
                      <div className="rec-r"><span>Type</span><span>{DEPOSIT_METHODS.find((x) => x.id === o.method)?.label}</span></div>
                      <div className="rec-r"><span>Time</span><span>{o.time}</span></div>
                      <div className="rec-r">
                        <span>Order number</span>
                        <button onClick={() => copy(o.orderNo, "Order number copied")}>{o.orderNo}<PvIcon name="copy" /></button>
                      </div>
                      {o.status !== "Completed" && onVoucher && (
                        <button onClick={() => onVoucher(o)} className="mt-2 w-full h-9 rounded-full text-[13px] font-bold text-white active:opacity-80" style={{ background: "#FA5A5A" }}>
                          Submit deposit voucher
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Fixed bottom bar */}
            <div className="fx">
              <div className="fx-b">
                <div className="fx-i">
                  <p>Recharge method: {b.name}</p>
                  <h2>Channel: Smart pick</h2>
                </div>
                {isUsdt ? (
                  <button className={`fx-btn ${usdtValid ? "on" : ""}`} onClick={startDeposit}>
                    Deposit {usdtValid ? `${usdtAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })} USDT` : ""}
                  </button>
                ) : (
                  <button className={`fx-btn ${valid ? "on" : ""}`} onClick={startDeposit}>
                    Deposit {valid ? `Rs${money(amount)}` : ""}
                  </button>
                )}
              </div>
            </div>
          </PvPage>
        )}

        {step === "loading" && <BlackSpinner />}

        {(step === "account" || step === "qr" || step === "proof") && (
          <div className="min-h-full pb-8 dp-fade" style={{ background: "#EEF1F4" }}>
            <div className="mx-3 mt-3 rounded-[18px] bg-white p-3.5 shadow-[0_1px_6px_rgba(16,24,40,.06)] border border-[#E4E8EE]">
              {/* header */}
              <div className="flex items-center gap-2.5">
                <button onClick={() => (step === "account" ? setStep("form") : setStep("account"))} aria-label="Back" className="w-8 h-8 -ml-1 flex items-center justify-center text-[#1E2637]">
                  <ChevronRight className="w-5 h-5 rotate-180" />
                </button>
                <ScanLine className="w-7 h-7 text-[#10894E]" strokeWidth={2.2} />
                <h2 className="text-[19px] font-black text-[#14202E]">Scan-to-pay</h2>
              </div>

              {/* amount + expiry */}
              <div className="mt-3 rounded-[16px] px-4 py-3.5 flex items-stretch text-white" style={{ background: "#183C56" }}>
                <div className="flex-1 min-w-0">
                  <div className="text-[12px] text-white/70">Amount to pay</div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-[24px] font-black leading-none">PKR {amount.toLocaleString()}</span>
                    <button onClick={() => copy(String(amount), "Amount copied")} aria-label="Copy amount" className="w-7 h-7 rounded-md bg-white/10 flex items-center justify-center"><Copy className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
                <div className="w-px bg-white/15 mx-3" />
                <div className="flex-1 text-center">
                  <div className="text-[12px] text-white/70">Expires in</div>
                  <div className={`mt-1 text-[24px] font-black leading-none tracking-wider ${secondsLeft < 60 ? "text-[#FF8A85]" : ""}`}>{mm}:{ss}</div>
                  <div className="mt-2 h-[5px] rounded-full bg-white/15 overflow-hidden">
                    <div className="h-full rounded-full transition-[width] duration-1000 ease-linear" style={{ width: `${timePct}%`, background: "#2DD4BF" }} />
                  </div>
                </div>
              </div>

              {step === "account" ? (
                <>
                  <h3 className="mt-5 text-[22px] font-black text-[#14202E]">Your payment details</h3>
                  <div className="mt-2 text-[13px] text-[#667085]">Payment wallet</div>
                  <div className="mt-2 rounded-[12px] px-3 py-2.5 text-[12.5px] font-semibold text-[#5B4A2E]" style={{ background: "#FFF6E5" }}>
                    Use your own {b.name} wallet number, e.g. 03XXXXXXXXX.
                  </div>
                  <div className="mt-3 rounded-[16px] p-3.5 border-2" style={{ borderColor: "#BFEBD3", background: "#F1FBF5" }}>
                    <div className="flex items-center gap-3">
                      <MethodLogo id={method} size={44} />
                      <span className="flex-1 text-[15px] font-black text-[#14202E]">{b.name}</span>
                      <span className="w-6 h-6 rounded-full border-[6px] border-[#10894E] bg-white" />
                    </div>
                    <div className="my-3 h-px bg-[#D6EFE0]" />
                    <label className="text-[13px] font-bold text-[#14202E]">Your wallet mobile number</label>
                    <input
                      value={fromAccount}
                      onChange={(e) => setFromAccount(e.target.value.replace(/\D/g, "").slice(0, 11))}
                      inputMode="numeric"
                      placeholder="03XXXXXXXXX"
                      className="dp-input mt-2 w-full h-12 px-3.5 rounded-[12px] border-2 border-[#D0D5DD] bg-white text-[#14202E] outline-none focus:border-[#10894E] placeholder:text-[#98A2B3] tracking-wider"
                    />
                  </div>
                  <div className="mt-4 rounded-[14px] bg-white border border-[#EEF0F3] border-l-[4px] p-3.5" style={{ borderLeftColor: "#F0A020" }}>
                    <div className="flex items-center gap-2 text-[14px] font-black text-[#14202E]"><AlertTriangle className="w-4 h-4 text-[#E07A00]" /> Payment notes</div>
                    <ol className="mt-2.5 space-y-2">
                      {["One order, one QR. Never reuse a saved QR.", `Pay exactly PKR ${amount.toLocaleString()}. No extra or less.`, "Complete payment before the countdown ends.", "New payment? New platform order, fresh QR."].map((t, i) => (
                        <li key={t} className="flex items-start gap-2.5 text-[12.5px] text-[#344054]">
                          <span className="w-5 h-5 rounded-full bg-[#EEF1F4] flex items-center justify-center text-[11px] font-bold flex-shrink-0">{i + 1}</span>
                          <span className="pt-px">{t}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <button onClick={submitAccount} className="mt-4 w-full h-[50px] rounded-[12px] text-[16px] font-black text-white active:scale-[0.98] transition" style={{ background: "#10894E" }}>
                    Continue to payment
                  </button>
                  <p className="mt-2 text-center text-[11.5px] text-[#98A2B3]">Your payment QR will appear next.</p>
                </>
              ) : (
                <>
                  {/* wallet row */}
                  <div className="mt-3 rounded-[14px] border border-[#E4E8EE] px-3 py-2.5 flex items-center gap-3">
                    <MethodLogo id={method} size={36} />
                    <span className="text-[14px] font-black text-[#14202E]">{b.name}</span>
                    <span className="flex-1 text-[14px] font-semibold text-[#344054] tracking-wide">{fromAccount}</span>
                    <button onClick={() => setStep("account")} className="text-[14px] font-bold text-[#10894E] underline">Edit</button>
                  </div>
                  {/* warning */}
                  <div className="mt-3 rounded-[14px] px-3.5 py-3 text-white" style={{ background: "#A5161D" }}>
                    <div className="text-[13.5px] font-black">One QR · One payment only · Repeat payment = lost funds.</div>
                    <div className="mt-1 text-[12px] text-white/85">New deposit? New QR. Pay now. No old-QR reuse or private transfers. Losses are yours; no compensation.</div>
                  </div>
                  {/* stepper */}
                  <div className="mt-3 flex items-center gap-1.5 text-[12px]">
                    {["Save QR", "Scan & pay", "Add details"].map((s, i) => (
                      <Fragment key={s}>
                        {i > 0 && <span className="flex-1 h-px bg-[#D0D5DD]" />}
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${i === 0 ? "bg-[#183C56] text-white" : "bg-[#EEF1F4] text-[#667085]"}`}>{i + 1}</span>
                        <span className={i === 0 ? "font-bold text-[#14202E]" : "text-[#98A2B3]"}>{s}</span>
                      </Fragment>
                    ))}
                  </div>
                  {/* QR card */}
                  <div className="mt-3 rounded-[16px] border border-[#E4E8EE] p-3 flex gap-3">
                    <div className="w-[118px] h-[118px] flex-shrink-0 rounded-[12px] border border-[#E4E8EE] bg-white p-2">
                      {qrAvailable ? <img src={m.qrImage} alt="Payment QR" className="w-full h-full object-contain" onError={() => setQrImageFailed(true)} /> : <QrUnavailable />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[17px] font-black text-[#14202E]">Scan &amp; Pay</div>
                      <div className="mt-1 text-[12.5px] text-[#667085]">Save QR, then scan in your wallet.</div>
                      <button onClick={saveQr} className="mt-2.5 w-full h-[42px] rounded-[10px] text-white text-[14px] font-bold flex items-center justify-center gap-2 active:scale-[0.98]" style={{ background: "#183C56" }}>
                        <Download className="w-4 h-4" /> Save QR
                      </button>
                      <div className="mt-1.5 text-center text-[11px] text-[#98A2B3]">Long-press the QR code to save it</div>
                    </div>
                  </div>
                  {/* app guide */}
                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-[14px] font-black text-[#14202E]">{b.name} · app guide</span>
                    <button onClick={() => setGuide(1)} className="text-[13px] font-bold text-[#10894E]">How to pay ›</button>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {["Tap Scan", "Gallery icon", "Copy TID"].map((t, i) => (
                      <button key={t} onClick={() => setGuide((i + 1) as 1 | 2 | 3)} className="rounded-[12px] border border-[#E4E8EE] p-1.5 bg-white">
                        <div className="h-[70px] rounded-[8px] overflow-hidden bg-[#F5F6F8] flex items-center justify-center"><GuideArt step={(i + 1) as 1 | 2 | 3} small qr={qrAvailable ? <img src={m.qrImage} alt="" className="w-full h-full object-contain" onError={() => setQrImageFailed(true)} /> : <QrUnavailable small />} /></div>
                        <div className="mt-1.5 flex items-center justify-center gap-1 text-[11.5px] font-semibold text-[#344054]">
                          <span className="w-4 h-4 rounded-full bg-[#EEF1F4] text-[10px] flex items-center justify-center">{i + 1}</span>{t}
                        </div>
                      </button>
                    ))}
                  </div>
                  <button onClick={() => setGuide(1)} className="mt-4 w-full h-[50px] rounded-[12px] text-[16px] font-black text-white flex items-center justify-center gap-2 active:scale-[0.98]" style={{ background: "#10894E" }}>
                    <CheckCircle2 className="w-5 h-5" /> I paid
                  </button>
                  <div className="mt-2 flex items-center justify-between text-[12px]">
                    <span className="text-[#98A2B3]">Pay exactly PKR {amount.toLocaleString()} · Before expiry</span>
                    <button onClick={() => setNotesOpen(true)} className="font-bold text-[#10894E]">Payment notes ›</button>
                  </div>
                </>
              )}
            </div>

            {/* 3-step guide */}
            {guide > 0 && (
              <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 px-4" onClick={() => setGuide(0)}>
                <div className="w-full max-w-[380px] rounded-[22px] bg-white p-4 dp-fade" onClick={(e) => e.stopPropagation()}>
                  <div className="relative flex justify-center">
                    <span className="px-5 py-1.5 rounded-full text-[15px] font-black text-[#10894E]" style={{ background: "#E8F8EF" }}>{guide} / 3</span>
                    <button onClick={() => setGuide(0)} aria-label="Close" className="absolute right-0 top-0 w-[46px] h-[34px] rounded-full bg-[#EEF1F4] flex items-center justify-center"><X className="w-4 h-4 text-[#344054]" /></button>
                  </div>
                  <div className="mt-3 flex items-center justify-center gap-2">
                    <MethodLogo id={method} size={26} /><span className="text-[17px] font-black text-[#14202E]">{b.name}</span>
                  </div>
                  <div className="mt-3 h-[200px] rounded-[14px] border border-[#E4E8EE] bg-white overflow-hidden flex items-center justify-center">
                    <GuideArt step={guide as 1 | 2 | 3} qr={qrAvailable ? <img src={m.qrImage} alt="" className="w-full h-full object-contain" onError={() => setQrImageFailed(true)} /> : <QrUnavailable />} />
                  </div>
                  <div className="mt-2 text-center text-[11.5px] text-[#98A2B3]">
                    {guide === 1 ? "This order's QR · one payment only" : guide === 2 ? "Example screens only · scan this order's saved QR." : "Example receipt only · use your own payment's ID."}
                  </div>
                  <h4 className="mt-3 text-center text-[19px] font-black text-[#14202E]">
                    {guide === 1 ? "1. Save this payment QR" : guide === 2 ? `2. Scan in ${b.name}` : `3. Copy your ${b.name} TID`}
                  </h4>
                  <p className="mt-1.5 text-center text-[12.5px] text-[#667085] px-2">
                    {guide === 1 ? `Save this order's QR to your gallery. Pay exactly PKR ${amount.toLocaleString()}.` : guide === 2 ? `Open ${b.name} → tap the bottom Scan icon → tap the gallery icon and pick the saved QR.` : "After paying, copy the full Transaction ID (TID) from your receipt."}
                  </p>
                  {guide === 1 && (
                    <button onClick={saveQr} className="mt-2 mx-auto flex items-center gap-1.5 text-[12.5px] font-bold text-[#183C56]"><Download className="w-4 h-4" /> Save QR to gallery</button>
                  )}
                  <div className="mt-3 flex justify-center gap-1.5">
                    {[1, 2, 3].map((i) => <span key={i} className="h-[5px] rounded-full" style={{ width: 22, background: i === guide ? "#10894E" : "#E4E8EE" }} />)}
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <button disabled={guide === 1} onClick={() => setGuide((g) => (g > 1 ? ((g - 1) as 1 | 2 | 3) : g))} className={`h-[48px] rounded-[12px] border text-[15px] font-black ${guide === 1 ? "border-[#EEF0F3] text-[#B0B7C3]" : "border-[#D0D5DD] text-[#344054]"}`}>Previous</button>
                    <button onClick={() => (guide < 3 ? setGuide((guide + 1) as 2 | 3) : (setGuide(0), setStep("proof")))} className="h-[48px] rounded-[12px] text-[15px] font-black text-white leading-tight" style={{ background: "#10894E" }}>
                      {guide < 3 ? "Next step" : "Enter payment details"}
                    </button>
                  </div>
                  <button onClick={() => setGuide(0)} className="mt-3 w-full text-center text-[13.5px] font-semibold text-[#475467] underline">Close guide</button>
                </div>
              </div>
            )}

            {/* payment notes */}
            {notesOpen && (
              <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55" onClick={() => setNotesOpen(false)}>
                <div className="w-full max-w-md rounded-t-[22px] bg-white p-5 dp-fade" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-between">
                    <h4 className="text-[18px] font-black text-[#14202E]">Payment notes</h4>
                    <button onClick={() => setNotesOpen(false)} aria-label="Close" className="w-[46px] h-[34px] rounded-full bg-[#EEF1F4] flex items-center justify-center"><X className="w-4 h-4" /></button>
                  </div>
                  <ol className="mt-3 space-y-2.5">
                    {["One order, one QR. Never reuse a saved QR.", `Pay exactly PKR ${amount.toLocaleString()}. No extra or less.`, "Complete payment before the countdown ends.", "New payment? New platform order, fresh QR."].map((t, i) => (
                      <li key={t} className="flex items-start gap-2.5 text-[13px] text-[#344054]"><span className="w-5 h-5 rounded-full bg-[#EEF1F4] flex items-center justify-center text-[11px] font-bold flex-shrink-0">{i + 1}</span>{t}</li>
                    ))}
                  </ol>
                </div>
              </div>
            )}

            {/* Transaction ID */}
            {step === "proof" && (
              <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55" onClick={() => setStep("qr")}>
                <div className="w-full max-w-md rounded-t-[22px] bg-white p-5 pb-6 dp-fade max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-between">
                    <h4 className="text-[19px] font-black text-[#14202E]">Enter your Transaction ID</h4>
                    <button onClick={() => setStep("qr")} aria-label="Close" className="w-[46px] h-[34px] rounded-full bg-[#EEF1F4] flex items-center justify-center"><X className="w-4 h-4" /></button>
                  </div>
                  <p className="mt-2 text-[13px] text-[#667085]">Already paid? Enter the full 11/12-digit Transaction ID from your receipt.</p>
                  <input
                    value={txId}
                    onChange={(e) => setTxId(e.target.value.replace(/\D/g, "").slice(0, 12))}
                    inputMode="numeric"
                    placeholder="Full 11/12-digit Transaction ID"
                    className="dp-input mt-3 w-full h-[52px] px-4 rounded-[12px] border-2 border-[#D0D5DD] bg-white text-[#14202E] outline-none focus:border-[#10894E] placeholder:text-[#98A2B3] tracking-wider"
                  />
                  <p className="mt-1.5 text-[12px] text-[#98A2B3]">Only the full ID is accepted · 11 or 12 digits.</p>
                  <button onClick={submitProof} className="mt-4 w-full h-[50px] rounded-[12px] text-[16px] font-black text-white active:scale-[0.98]" style={{ background: "#10894E" }}>
                    Submit
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {step === "submitting" && <BlackSpinner />}

        {step === "done" && (
          <>
            <TopBar title={b.name} onBack={() => setStep("form")} brand />
            <div className="flex-1 flex flex-col items-center justify-center px-6 text-center py-16 dp-fade">
              <div className="relative w-28 h-28 flex items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-[#2BD06D]/25" style={{ animation: "dpRipple 1.8s ease-out infinite" }} />
                <div className="relative w-24 h-24 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(43,208,109,0.45)]" style={{ background: "linear-gradient(135deg, #2BD06D, #0E9F4F)", animation: "dpPop .6s ease both" }}>
                  <Check className="w-12 h-12 text-[#1E2637]" strokeWidth={3} />
                </div>
              </div>
              <h3 className="mt-6 text-[19px] font-black text-[#1E2637]">Order submitted</h3>
              <p className="mt-2 text-[12.5px] text-[#768096] leading-relaxed">
                Your order will be confirmed shortly. It can take 5 minutes to 2 hours.
              </p>
              <div className="mt-5 w-full p-4 rounded-2xl border text-left space-y-2 text-[12px]" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <div className="flex justify-between items-center"><span className="text-[#768096]">Method</span><span className="flex items-center gap-1.5 text-[#1E2637] font-bold"><MethodLogo id={method} size={18} />{b.name}</span></div>
                <div className="flex justify-between"><span className="text-[#768096]">Amount</span><span className="font-black text-[#FFB300]">Rs {money(amount)}</span></div>
                <div className="flex justify-between"><span className="text-[#768096]">Bonus</span><span className="font-black text-[#FF6B6B]">+Rs {money(amount * DEPOSIT_BONUS + firstBonus(amount))}</span></div>
                <div className="flex justify-between"><span className="text-[#768096]">Status</span><span className="font-black text-[#FFB300]">Processing</span></div>
                <div className="flex justify-between"><span className="text-[#768096]">Order</span><span className="font-mono text-[#1E2637] text-[11px]">{orderNo}</span></div>
              </div>
              <button onClick={() => setStep("form")} className="mt-6 w-full py-3.5 rounded-full text-[15px] font-black text-[#FFFFFF] shadow-[0_8px_22px_rgba(177,131,90,0.35)]" style={{ background: C.grad }}>
                Back to deposit
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}


// ============================================================== //
// WITHDRAW FLOW (full-screen withdrawal page + account binding)  //
// ============================================================== //
type WithdrawMethodId = "easypaisa" | "jazzcash" | "usdt";
type BoundAccount = { method: WithdrawMethodId; bank: string; name: string; account: string; boundAt: string };
type WithdrawOrder = { orderNo: string; amount: number; method: WithdrawMethodId; account: string; time: string; status: "Processing" | "Completed" | "Rejected"; reason?: string };
// Small red tag with the rejection reason. Long reasons are cut with "…"; tap to read all of it.
function RejectReason({ reason }: { reason: string }) {
  const [open, setOpen] = useState(false);
  return (
    <em
      onClick={() => setOpen((v) => !v)}
      title={reason}
      style={{
        marginLeft: "auto", maxWidth: open ? "62%" : "52%", fontStyle: "normal", fontSize: 10, lineHeight: "15px",
        padding: "1px 6px", borderRadius: 4, color: "#F2554F", background: "rgba(242,85,79,0.12)",
        border: "1px solid rgba(242,85,79,0.35)", cursor: "pointer", textAlign: "left",
        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: open ? "normal" : "nowrap", wordBreak: "break-word",
      }}
    >
      {reason}
    </em>
  );
}

const WITHDRAW_MIN = 500;
const WITHDRAW_MAX = 50000;
const WITHDRAW_DAILY_LIMIT = 3;
// Set to true when you want the USDT withdrawal option to open
const USDT_WITHDRAW_ENABLED = false;

const WITHDRAW_METHODS: { id: WithdrawMethodId; label: string; logo: DepositMethodId }[] = [
  { id: "easypaisa", label: "Easypaisa", logo: "easypaisa" },
  { id: "jazzcash", label: "JazzCash", logo: "jazzcash" },
  { id: "usdt", label: "USDT", logo: "trc20" },
];

// NOTE: binding data is saved in this browser only. To stop the same account being bound
// to two game accounts on different phones, this check must also run on your server.
const BIND_REGISTRY_KEY = "winzo_bind_registry"; // { "easypaisa:03001234567": "<uid>" }

function WithdrawFlow({ balance, uid, onClose, onWithdraw, onSubmitted, toast }: { balance: number; uid: string; onClose: () => void; onWithdraw: (amount: number, method: WithdrawMethodId) => void; onSubmitted?: () => void; toast: (m: string) => void }) {
  const C = { card: "#222121", card2: "#2B2A28", border: "#454037", grad: "linear-gradient(90deg, #B1835A 0%, #D9AD82 100%)" };
  const srvMe = useServerMe();

  const [screen, setScreen] = useState<"main" | "bind" | "loading" | "done">("main");
  const [method, setMethod] = useState<WithdrawMethodId>("easypaisa");
  const [accounts, setAccounts] = useState<BoundAccount[]>([]);
  const [lockedName, setLockedName] = useState("");
  const [showBoundName, setShowBoundName] = useState(false);
  const [orders, setOrders] = useState<WithdrawOrder[]>([]);
  const [amountStr, setAmountStr] = useState("");
  const [bindName, setBindName] = useState("");
  const [bindAccount, setBindAccount] = useState("");
  const [bindError, setBindError] = useState("");
  const [lastOrder, setLastOrder] = useState<WithdrawOrder | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // bound accounts and withdrawal records come from the server
  const loadAccounts = async () => {
    const list = await SW.myAccounts();
    const mapped: BoundAccount[] = list.map((a) => ({
      method: a.method as WithdrawMethodId,
      bank: WITHDRAW_METHODS.find((m) => m.id === a.method)?.label ?? a.method,
      name: a.name, account: a.account, boundAt: stampOf(a.created_at),
    }));
    setAccounts(mapped);
    setLockedName(mapped[0]?.name || "");
  };
  useEffect(() => { loadAccounts(); }, [uid]);
  useEffect(() => SW.poll(() => { loadMyWithdrawals().then(setOrders); }, 5000), [uid]);

  useEffect(() => {
    const body = document.body;
    const prevOverflow = body.style.overflow;
    const prevPad = body.style.paddingRight;
    const sbw = window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = "hidden";
    if (sbw > 0) body.style.paddingRight = `${sbw}px`;
    return () => {
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPad;
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [screen]);

  const pm = WITHDRAW_METHODS.find((x) => x.id === method)!;
  const b = BRAND[pm.logo];
  // the server counts the real wager; the player sees the smaller figure (see src/lib/wager-display.ts)
  const wv = wagerView(srvMe?.wager_required ?? 0, srvMe?.wager_done ?? 0, readWagerTag(srvMe?.notes),
    (srvMe?.deposit_count ?? 0) === 1 ? getBonusConfig().wagerFirstX : 1);
  const wagerInfo = { required: wv.required, done: wv.done, log: [] as { source: string; reason: string }[] };
  const wagerLeft = wv.left;
  const wagerPct = wagerInfo.required > 0 ? Math.min(100, (wagerInfo.done / wagerInfo.required) * 100) : 100;
  const bound = accounts.find((a) => a.method === method);
  const amount = Number(amountStr) || 0;
  const money = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const p2 = (x: number) => String(x).padStart(2, "0");
  const fmtTime = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  const today = fmtTime(new Date()).slice(0, 10);
  const usedToday = orders.filter((o) => o.time.startsWith(today)).length;
  const remainingToday = Math.max(0, WITHDRAW_DAILY_LIMIT - usedToday);
  const mask = (acc: string) => (acc.length > 7 ? `${acc.slice(0, 4)}****${acc.slice(-3)}` : acc);
  const statusColor = (s: WithdrawOrder["status"]) => (s === "Completed" ? "#17B15E" : s === "Rejected" ? "#F2554F" : "#FFB300");
  const accentText = b.main === "#ED1C24" ? "#FF6B70" : b.main;

  const pickMethod = (id: WithdrawMethodId) => {
    if (id === "usdt" && !USDT_WITHDRAW_ENABLED) return; // USDT stays locked for now
    setMethod(id);
  };

  const openBind = () => {
    setBindName(lockedName);
    setBindAccount("");
    setBindError("");
    setScreen("bind");
  };

  const [binding, setBinding] = useState(false);
  const saveBind = async () => {
    const name = (lockedName || bindName).trim().replace(/\s+/g, " ");
    const acc = bindAccount.trim();
    if (name.length < 3) return setBindError("Please enter your full name as on your account");
    if (!/^03\d{9}$/.test(acc)) return setBindError(`Please enter a valid ${pm.label} number (03XXXXXXXXX)`);
    if (accounts.some((a) => a.method === method)) return setBindError(`A ${pm.label} account is already bound to this game account`);
    if (binding) return;
    setBinding(true);
    // the server checks the account number against every game account
    const r = await SW.bindAccount(method, name, acc);
    setBinding(false);
    if (!r.ok) return setBindError(r.message || "Could not bind this account");
    await loadAccounts();
    toast(`${pm.label} account bound successfully`);
    setScreen("main");
  };

  const submitWithdraw = async () => {
    if (!bound) return toast(`Please bind a ${pm.label} account first`);
    const wagerLeftNow = wagerLeft;
    if (wagerLeftNow > 0) return toast(`Complete your betting requirement first. Rs ${money(wagerLeftNow)} left to bet`);
    if (amount < WITHDRAW_MIN || amount > WITHDRAW_MAX) return toast(`Withdrawal amount must be Rs ${WITHDRAW_MIN} - Rs ${WITHDRAW_MAX.toLocaleString()}`);
    if (amount > balance) return toast("Insufficient withdrawable balance");
    if (remainingToday <= 0) return toast("You have reached today's withdrawal limit");
    const d = new Date();
    const order: WithdrawOrder = {
      orderNo: `WD${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}${p2(d.getHours())}${p2(d.getMinutes())}${Math.floor(100000 + Math.random() * 900000)}`,
      amount,
      method,
      account: bound.account,
      time: fmtTime(d),
      status: "Processing",
    };
    setScreen("loading");
    const started = Date.now();
    // the server checks balance, wager and daily limit, takes the money and sends the order to admin
    const r = await SW.createWithdrawal(order.orderNo, method, amount);
    if (!r.ok) {
      setScreen("main");
      return toast(r.error === "WAGER_LEFT" ? `Complete your betting requirement first. Rs ${money(Math.round((Number(r.left) || 0) * wv.rate * 100) / 100)} left to bet` : (r.message || "Withdrawal failed"));
    }
    loadMyWithdrawals().then(setOrders);
    // short 1-2s spinner, then straight to the withdrawal history (status: Processing)
    setTimeout(() => {
      onWithdraw(amount, method);
      setLastOrder(order);
      setAmountStr("");
      toast("Your withdrawal request has been received");
      if (onSubmitted) onSubmitted();
      else setScreen("done");
    }, Math.max(0, 1000 + Math.floor(Math.random() * 1000) - (Date.now() - started)));
  };

  const TopBar = ({ title, onBack, brand }: { title: string; onBack: () => void; brand?: boolean }) => (
    <div
      className="sticky top-0 z-10 h-12 flex items-center justify-center border-b flex-shrink-0"
      style={brand ? { background: b.grad, borderColor: "rgba(255,255,255,0.15)" } : { background: "#222121", borderColor: C.border }}
    >
      <button onClick={onBack} className="absolute left-2 w-9 h-9 flex items-center justify-center text-[#F5F3F0]" aria-label="Back">
        <ChevronRight className="w-5 h-5 rotate-180" />
      </button>
      <h2 className="text-[15px] font-black text-[#F5F3F0] flex items-center gap-2">
        {brand && <MethodLogo id={pm.logo} size={22} />}
        {title}
      </h2>
      <button onClick={() => toast("Customer service is online 24/7")} className="absolute right-2 w-9 h-9 flex items-center justify-center text-[#F5F3F0]/90" aria-label="Help">
        <Headphones className="w-[18px] h-[18px]" />
      </button>
    </div>
  );

  const SectionTitle = ({ icon: Icon, title, color }: { icon: typeof Wallet; title: string; color: string }) => (
    <div className="flex items-center gap-2 mb-3">
      <span className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${color}22` }}>
        <Icon className="w-4 h-4" style={{ color }} />
      </span>
      <h3 className="text-[13.5px] font-black text-[#F5F3F0]">{title}</h3>
    </div>
  );

  const rules = [
    { text: <>Need to bet <b className="text-[#FF6B6B]">Rs 0.00</b> to be able to withdraw</>, color: "#FF6B6B" },
    { text: <>Withdrawal time <b className="text-[#FFB300]">00:00 - 23:59</b></>, color: "#FFB300" },
    { text: <>Remaining withdrawals today <b className="text-[#A0703F]">{remainingToday}</b></>, color: "#A0703F" },
    { text: <>Withdrawal amount range <b className="text-[#2BD06D]">Rs {money(WITHDRAW_MIN)} - Rs {money(WITHDRAW_MAX)}</b></>, color: "#2BD06D" },
    { text: <>After a successful request, funds usually arrive within <b className="text-[#3FA2FF]">5 minutes to 2 hours</b></>, color: "#3FA2FF" },
    { text: <>Please confirm your beneficiary account details before withdrawing. If the details are wrong, the company is not responsible for the loss</>, color: "#A06BFF" },
    { text: <>If your beneficiary details are wrong, please contact customer service to change them</>, color: "#FF6FB5" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/85">
      <style>{DEPOSIT_CSS}</style>
      <div
        ref={scrollRef}
        className="relative w-full max-w-md h-full overflow-y-auto overflow-x-hidden flex flex-col md:border-x md:border-[#2B2A28]"
        style={{ background: "#1A1918" }}
      >
        {screen === "main" && (() => {
          const amtOk = amount >= WITHDRAW_MIN && amount <= WITHDRAW_MAX && amount <= balance;
          const canSubmit = !!bound && amtOk && wagerLeft <= 0 && remainingToday > 0;
          return (
          <PvPage style={{ minHeight: "100%" }}>
            <PvNav
              title="Withdraw"
              onBack={onClose}
              right="Withdrawal history"
              onRight={() => document.getElementById("pv-wd-history")?.scrollIntoView({ behavior: "smooth" })}
            />
            <div className="wd">
              <PvBalance label="Available balance" amount={`Rs${money(balance)}`} onRefresh={() => toast("Balance refreshed")} />

              {/* Withdrawal types */}
              <div className="way">
                {WITHDRAW_METHODS.map((w) => {
                  const locked = w.id === "usdt" && !USDT_WITHDRAW_ENABLED;
                  return (
                    <button key={w.id} className={`${w.id === method ? "on" : ""} ${locked ? "lock" : ""}`} onClick={() => (locked ? toast("USDT withdrawals are coming soon") : pickMethod(w.id))}>
                      <div><MethodLogo id={w.logo} size={36} /></div>
                      <span>{w.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Bound account */}
              {bound ? (
                <button className="acc" onClick={() => setShowBoundName((v) => !v)}>
                  <div className="t" style={{ backgroundImage: `url(${PV_IMG.card})` }}>{bound.bank}</div>
                  <div className="n">{showBoundName ? bound.name : mask(bound.account)}</div>
                  <PvArrow className="ra" />
                </button>
              ) : (
                <button className="acc add" style={{ backgroundImage: `url(${PV_IMG.add})` }} onClick={openBind}>
                  Add {pm.label}
                </button>
              )}

              {/* Amount */}
              <div className="wc">
                <div className="wc-in">
                  <span className="pl">Rs</span>
                  <input
                    inputMode="numeric"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="Please enter the amount"
                  />
                </div>
                <div className="wc-cw">
                  <div>Withdrawable balance <span>Rs{money(balance)}</span></div>
                  <button onClick={() => setAmountStr(String(Math.min(WITHDRAW_MAX, Math.floor(balance))))}>All</button>
                </div>
                <div className="wc-am">
                  <span>Withdrawal amount received</span>
                  <span className="num">Rs{money(amount >= WITHDRAW_MIN && amount <= WITHDRAW_MAX ? amount : 0)}</span>
                </div>
                <div className="wc-btn">
                  <button className={canSubmit ? "on" : ""} onClick={submitWithdraw}>Withdraw</button>
                </div>
                <div className="intro">
                  <div className="intro-l">
                    <p>Need to bet <span>Rs{money(wagerLeft)}</span> to be able to withdraw</p>
                    {wagerLeft > 0 && wv.rate < 0.999 && <p>Bets count <span>{Math.round(wv.rate * 100)}%</span> toward this wager</p>}
                    <p>Withdraw time <span>00:00-23:59</span></p>
                    <p>Inday Remaining Withdrawal Times <span>{remainingToday}</span></p>
                    <p>Withdrawal amount range <span>Rs{money(WITHDRAW_MIN)}-Rs{money(WITHDRAW_MAX)}</span></p>
                    <p>After a successful request, funds usually arrive within <span>5 minutes to 2 hours</span></p>
                    <p>Please confirm your beneficiary account details before withdrawing. If the details are wrong, the company is not responsible for the loss</p>
                    <p>If your beneficiary details are wrong, please contact customer service to change them</p>
                  </div>
                </div>
              </div>

              {/* Withdrawal history */}
              <div className="wh" id="pv-wd-history">
                <div className="wh-h">
                  <PvIcon name="historyHead" />
                  <h1>Withdrawal history</h1>
                </div>
                <div className="wh-c">
                  {orders.length === 0 ? (
                    <PvEmpty />
                  ) : (
                    orders.map((o) => {
                      const ow = WITHDRAW_METHODS.find((x) => x.id === o.method);
                      return (
                        <div className="wh-i" key={o.orderNo}>
                          <div className="wh-ih">
                            <span>Withdraw</span>
                            {o.status === "Rejected" && o.reason ? <RejectReason reason={o.reason} /> : null}
                            <span className={o.status === "Completed" ? "g" : o.status === "Processing" ? "r" : ""} style={o.status === "Rejected" && o.reason ? { marginLeft: 6, flexShrink: 0 } : undefined}>{o.status}</span>
                          </div>
                          <div className="wh-ib">
                            <div><span>Balance</span><span>Rs{money(o.amount)}</span></div>
                            <div><span>Type</span><span>{ow?.label ?? o.method}</span></div>
                            <div><span>Account</span><AccountReveal account={o.account} name={accounts.find((a) => a.account === o.account)?.name || lockedName} /></div>
                            <div><span>Time</span><span>{o.time}</span></div>
                            <div>
                              <span>Order number</span>
                              <span>{o.orderNo}</span>
                              <span onClick={() => { navigator.clipboard.writeText(o.orderNo); toast("Order number copied"); }} style={{ padding: 0, margin: 0 }}>
                                <PvIcon name="copy" />
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </PvPage>
          );
        })()}

        {screen === "bind" && (
          <>
            <TopBar title={`Add ${pm.label}`} onBack={() => setScreen("main")} brand />
            <div className="p-3 space-y-3.5 pb-10 dp-fade">
              <BrandBanner id={pm.logo} title={pm.label} sub={`Bind your ${pm.label} account for withdrawals`} withdraw />

              <div className="p-4 rounded-2xl border space-y-3.5" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <div>
                  <label className="text-[12px] font-bold text-[#F5F3F0]">Bank name</label>
                  <div className="mt-1.5 flex items-center gap-2 h-12 px-3 rounded-xl border-2 bg-[#2B2A28]" style={{ borderColor: `${b.main}40` }}>
                    <MethodLogo id={pm.logo} size={24} />
                    <span className="flex-1 text-[15px] font-bold text-[#F5F3F0]">{pm.label}</span>
                    <Lock className="w-4 h-4 text-[#7D8597]" />
                  </div>
                </div>

                <div>
                  <label className="text-[12px] font-bold text-[#F5F3F0] flex items-center gap-1.5">Full name {lockedName && <span className="text-[10px] font-semibold text-[#FFB300] flex items-center gap-0.5"><Lock className="w-3 h-3" /> Locked</span>}</label>
                  <div className={`mt-1.5 flex items-center gap-2 h-12 px-3 rounded-xl border-2 ${lockedName ? "bg-[#2B2A28]" : "bg-[#2B2A28]"}`} style={{ borderColor: `${b.main}55` }}>
                    <User className="w-4 h-4 text-[#768096]" />
                    <input
                      value={lockedName || bindName}
                      disabled={!!lockedName}
                      onChange={(e) => { setBindName(e.target.value.replace(/[^a-zA-Z\s]/g, "").slice(0, 40)); setBindError(""); }}
                      placeholder="Please enter your full name"
                      className="dp-input flex-1 min-w-0 bg-transparent outline-none text-[#F5F3F0] placeholder:text-[#A0A7B6] disabled:text-[#768096]"
                    />
                  </div>
                  <p className="mt-1 text-[10.5px] text-[#768096]">
                    {lockedName ? "Your name is locked to the first account you bound and can't be changed." : "Enter the name exactly as on your account. It can't be changed later."}
                  </p>
                </div>

                <div>
                  <label className="text-[12px] font-bold text-[#F5F3F0]">{pm.label} account number</label>
                  <div className="mt-1.5 flex items-center gap-2 h-12 px-3 rounded-xl border-2 bg-[#2B2A28]" style={{ borderColor: `${b.main}55` }}>
                    <Smartphone className="w-4 h-4 text-[#768096]" />
                    <input
                      inputMode="numeric"
                      value={bindAccount}
                      onChange={(e) => { setBindAccount(e.target.value.replace(/\D/g, "").slice(0, 11)); setBindError(""); }}
                      placeholder="03XXXXXXXXX"
                      className="dp-input flex-1 min-w-0 bg-transparent outline-none text-[#F5F3F0] placeholder:text-[#A0A7B6]"
                    />
                  </div>
                </div>

                {bindError && (
                  <div className="p-2.5 rounded-xl bg-[#F2554F]/12 border border-[#F2554F]/40 text-[11.5px] font-semibold text-[#FF8A85] flex gap-2 dp-fade">
                    <Info className="w-4 h-4 flex-shrink-0 mt-px" /> {bindError}
                  </div>
                )}

                <button onClick={saveBind} className="w-full py-3.5 rounded-full text-[15px] font-black text-[#1E2637] shadow-lg active:scale-[0.98] transition" style={{ background: b.grad }}>
                  Save
                </button>
              </div>

              <div className="p-3.5 rounded-2xl border space-y-2" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <SectionTitle icon={ShieldCheck} title="Binding rules" color="#21D9CC" />
                {[
                  { t: "One payment account can only be bound to one game account.", c: "#FF6B6B" },
                  { t: "Your full name is locked after your first binding and is used for all methods.", c: "#FFB300" },
                  { t: "You can bind a different account number for each method.", c: "#2BD06D" },
                  { t: "To change a bound account, contact customer service.", c: "#3FA2FF" },
                ].map((r) => (
                  <div key={r.t} className="p-2.5 rounded-xl border-l-[3px] text-[11.5px] text-[#C9C4BC]" style={{ background: `${r.c}10`, borderColor: r.c }}>{r.t}</div>
                ))}
              </div>
            </div>
          </>
        )}

        {screen === "loading" && <BlackSpinner />}

        {screen === "done" && lastOrder && (
          <>
            <TopBar title={pm.label} onBack={() => setScreen("main")} brand />
            <div className="flex-1 flex flex-col items-center justify-center px-6 text-center py-16 dp-fade">
              <div className="relative w-28 h-28 flex items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-[#2BD06D]/25" style={{ animation: "dpRipple 1.8s ease-out infinite" }} />
                <div className="relative w-24 h-24 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(43,208,109,0.45)]" style={{ background: "linear-gradient(135deg, #2BD06D, #0E9F4F)", animation: "dpPop .6s ease both" }}>
                  <Check className="w-12 h-12 text-[#F5F3F0]" strokeWidth={3} />
                </div>
              </div>
              <h3 className="mt-6 text-[19px] font-black text-[#F5F3F0]">Withdrawal submitted</h3>
              <p className="mt-2 text-[12.5px] text-[#768096] leading-relaxed">Your withdrawal is being processed. It usually takes 5 minutes to 2 hours.</p>
              <div className="mt-5 w-full p-4 rounded-2xl border text-left space-y-2 text-[12px]" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <div className="flex justify-between items-center"><span className="text-[#768096]">Method</span><span className="flex items-center gap-1.5 text-[#F5F3F0] font-bold"><MethodLogo id={pm.logo} size={18} />{pm.label}</span></div>
                <div className="flex justify-between"><span className="text-[#768096]">Account</span><span className="text-[#F5F3F0] font-mono">{mask(lastOrder.account)}</span></div>
                <div className="flex justify-between"><span className="text-[#768096]">Amount</span><span className="font-black text-[#FFB300]">Rs {money(lastOrder.amount)}</span></div>
                <div className="flex justify-between"><span className="text-[#768096]">Status</span><span className="font-black text-[#FFB300]">Processing</span></div>
                <div className="flex justify-between"><span className="text-[#768096]">Order</span><span className="font-mono text-[#F5F3F0] text-[11px]">{lastOrder.orderNo}</span></div>
              </div>
              <button onClick={() => setScreen("main")} className="mt-6 w-full py-3.5 rounded-full text-[15px] font-black text-[#FFFFFF] shadow-[0_8px_22px_rgba(177,131,90,0.35)]" style={{ background: C.grad }}>
                Back to withdraw
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}


// ============================================================== //
// PAGE LOADER (shown 2-5s whenever the user switches tab/section) //
// ============================================================== //
const randomLoadMs = () => 3000 + Math.floor(Math.random() * 2001); // 3-5s (login / logout / register)

// Bottom bar icons drawn to match the PakVIP tab bar (filled grey, teal→lime when active)
function NavIcon({ kind, active }: { kind: "earn" | "promo" | "wallet" | "account"; active: boolean }) {
  const gid = `navg-${kind}`, mid = `navm-${kind}`;
  const fill = active ? `url(#${gid})` : "currentColor";
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F0960E" /><stop offset="1" stopColor="#F5B73B" />
        </linearGradient>
        <mask id={mid} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <rect width="24" height="24" fill="#fff" />
          {kind === "earn" && <path d="M13.4 7.4c-3 1.1-4.6 3.6-3.4 5.4 1.1 1.6 3.4 1.3 4.9-.2l2.3 2.6" fill="none" stroke="#000" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />}
          {kind === "promo" && <><rect x="11.2" y="6" width="1.6" height="15" fill="#000" /><rect x="2" y="10.9" width="20" height="1.1" fill="#000" /></>}
          {kind === "wallet" && <><rect x="14.2" y="11.1" width="6.5" height="4" rx="2" fill="#000" /><circle cx="16.4" cy="13.1" r="0.9" fill="#fff" /></>}
          {kind === "account" && <path d="M9.9 10.4h4.2a2.1 2.1 0 01-4.2 0z" fill="#000" />}
        </mask>
      </defs>
      <g mask={`url(#${mid})`} fill={fill}>
        {kind === "earn" && <path d="M12 20.8s-8.6-5.2-8.6-11.1c0-3.2 2.3-5.4 5-5.4 1.6 0 2.9.8 3.6 2 .7-1.2 2-2 3.6-2 2.7 0 5 2.2 5 5.4 0 5.9-8.6 11.1-8.6 11.1z" />}
        {kind === "promo" && <>
          <path d="M11.6 7.4C10.4 5 8.2 3.6 6.9 4.5c-1.2.8-.6 2.7 1.5 3.4z" /><path d="M12.4 7.4c1.2-2.4 3.4-3.8 4.7-2.9 1.2.8.6 2.7-1.5 3.4z" />
          <rect x="3" y="7.4" width="18" height="4" rx="1" /><rect x="4.2" y="11.6" width="15.6" height="8.9" rx="1.2" />
        </>}
        {kind === "wallet" && <>
          <path d="M7 6.9l8.6-2.8c.8-.3 1.6.3 1.6 1.1v1.7z" />
          <rect x="3.3" y="7.4" width="16.4" height="12.4" rx="2.2" />
        </>}
        {kind === "account" && <>
          <path d="M12 3.6c1.4 0 2.6.5 3.5 1.3.9-.9 2.2-1.4 3.4-1.4-.6.7-1 1.6-1.1 2.6.5.8.8 1.8.8 2.9a6.6 6.6 0 01-6.6 5.5A5.5 5.5 0 016.5 9c0-3 2.5-5.4 5.5-5.4z" />
          <path d="M5.2 20.6c.4-2.7 3.2-4.3 6.8-4.3s6.4 1.6 6.8 4.3c.1.5-.3.9-.8.9H6c-.5 0-.9-.4-.8-.9z" />
        </>}
      </g>
    </svg>
  );
}

// Center tab icon drawn like 92coco's: dark-brown game controller on a light-gold pill
function NavHomeIcon({ active = true }: { active?: boolean }) {
  return (
    <svg viewBox="0 0 32 24" className="w-[31px] h-[23px]" aria-hidden="true">
      <path d="M9.2 4.2h13.6c3.6 0 6.2 2.6 6.9 6.3l1 5.6c.5 2.9-1.6 5.2-4.2 5.2-1.7 0-3-.9-3.9-2.3l-1.3-2H10.7l-1.3 2c-.9 1.4-2.2 2.3-3.9 2.3-2.6 0-4.7-2.3-4.2-5.2l1-5.6c.7-3.7 3.3-6.3 6.9-6.3z" fill={active ? "#432d06" : "#F0960E"} />
      <path d="M9.4 8.6v5.2M6.8 11.2H12" stroke={active ? "#FFE7A3" : "#2B2A28"} strokeWidth="1.9" strokeLinecap="round" />
      {[[21.6, 9.4], [24.6, 12.3], [18.7, 12.3], [21.6, 15.2]].map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.45" fill={active ? "#FFE7A3" : "#2B2A28"} />)}
    </svg>
  );
}

function PageLoader() {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#1A1918]/90 backdrop-blur-sm">
      <style>{`
        @keyframes wzSpin { to { transform: rotate(360deg); } }
        @keyframes wzBar { 0% { transform: translateX(-100%); } 100% { transform: translateX(250%); } }
        @keyframes wzDot { 0%, 80%, 100% { opacity: .25; } 40% { opacity: 1; } }
      `}</style>
      <div className="flex flex-col items-center">
        <div className="relative w-20 h-20">
          <div className="absolute inset-0 rounded-full" style={{ background: "conic-gradient(from 0deg, #F0960E, #F5B73B, #FFDE30, transparent 75%)", animation: "wzSpin 0.9s linear infinite" }} />
          <div className="absolute inset-[4px] rounded-full bg-[#1A1918] flex items-center justify-center">
            <img src="/logo-92flash.png" alt="Star Club" className="w-11 h-11 object-contain" />
          </div>
        </div>
        <div className="mt-4 flex items-center gap-1 text-[13px] font-black text-[#F5F3F0] tracking-wide">
          Loading
          {[0, 1, 2].map((i) => (
            <span key={i} style={{ animation: `wzDot 1.2s ${i * 0.2}s infinite` }}>.</span>
          ))}
        </div>
        <div className="mt-3 w-36 h-1 rounded-full bg-[#2B2A28] overflow-hidden">
          <div className="h-full w-1/2 rounded-full" style={{ background: "linear-gradient(90deg, #F0960E, #F5B73B)", animation: "wzBar 1s ease-in-out infinite" }} />
        </div>
      </div>
    </div>
  );
}

// Withdrawal account: shows the hidden number; tap to show the holder name instead (tap again to go back)
function AccountReveal({ account, name, className, style }: { account: string; name?: string; className?: string; style?: React.CSSProperties }) {
  const [showName, setShowName] = useState(false);
  const hidden = account.length > 7 ? `${account.slice(0, 4)}****${account.slice(-3)}` : account;
  return (
    <span
      role="button"
      className={className}
      style={{ cursor: "pointer", ...style }}
      onClick={(e) => { e.stopPropagation(); setShowName((v) => !v); }}
      title={showName ? "Tap to show account number" : "Tap to show name"}
    >
      {showName ? (name || "Name not available") : hidden}
    </span>
  );
}

// ============================================================== //
// HISTORY PAGE (PakVIP style: method tabs + status + date filter) //
// ============================================================== //
function HistoryPage({ type, uid, onClose, toast, onVoucher }: { type: "deposit" | "withdraw"; uid: string; onClose: () => void; toast: (m: string) => void; onVoucher?: (o: DepositOrder) => void }) {
  const C = { card: "#222121", card2: "#2B2A28", border: "#454037" };
  const isDeposit = type === "deposit";
  type Tab = "easypaisa" | "jazzcash" | "usdt";
  type StatusFilter = "All" | "Processing" | "Completed" | "Rejected";
  const TABS: { id: Tab; label: string; logo: DepositMethodId }[] = [
    { id: "easypaisa", label: "Easypaisa", logo: "easypaisa" },
    { id: "jazzcash", label: "JazzCash", logo: "jazzcash" },
    { id: "usdt", label: "USDT", logo: "trc20" },
  ];
  const STATUSES: StatusFilter[] = ["All", "Processing", "Completed", "Rejected"];
  const WEEK = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  const [deposits, setDeposits] = useState<DepositOrder[]>([]);
  const [withdraws, setWithdraws] = useState<WithdrawOrder[]>([]);
  const [accNames, setAccNames] = useState<{ account: string; name: string }[]>([]);
  const [tab, setTab] = useState<Tab>("easypaisa");
  const [status, setStatus] = useState<StatusFilter>("All");
  const [date, setDate] = useState<string | null>(null); // "YYYY-MM-DD"
  const [sheet, setSheet] = useState<"status" | "date" | null>(null);
  const [tempStatus, setTempStatus] = useState<StatusFilter>("All");
  const [tempDate, setTempDate] = useState<string | null>(null);
  const [viewMonth, setViewMonth] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; });
  const [busy, setBusy] = useState(false);
  const busyLoad = (fn: () => void) => {
    if (busy) return;
    fn(); // instant: loaders only run on login / logout / register
  };

  useEffect(() => SW.poll(() => {
    loadMyDeposits().then(setDeposits);
    loadMyWithdrawals().then(setWithdraws);
  }, 6000), [uid, type]);
  useEffect(() => { if (!isDeposit) SW.myAccounts().then((l) => setAccNames(l.map((a) => ({ account: a.account, name: a.name })))); }, [uid, type]);
  const nameFor = (acc: string) => accNames.find((a) => a.account === acc)?.name || accNames[0]?.name || "";

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const p2 = (n: number) => String(n).padStart(2, "0");
  const ymd = (y: number, m: number, d: number) => `${y}-${p2(m + 1)}-${p2(d)}`;
  const todayStr = (() => { const d = new Date(); return ymd(d.getFullYear(), d.getMonth(), d.getDate()); })();
  const money = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const mask = (acc: string) => (acc.length > 7 ? `${acc.slice(0, 4)}****${acc.slice(-3)}` : acc);
  const statusColor = (s: string) => (s === "Completed" ? "#17B15E" : s === "Rejected" ? "#F2554F" : "#FFB300");
  const copy = (v: string) => { navigator.clipboard?.writeText(v); toast("Order number copied"); };
  const depTab = (m: DepositMethodId): Tab => (m === "trc20" || m === "bep20" ? "usdt" : m);

  const match = (orderTab: Tab, s: string, time: string) =>
    orderTab === tab && (status === "All" || s === status) && (!date || time.slice(0, 10) === date);
  const depList = deposits.filter((o) => match(depTab(o.method), o.status, o.time));
  const wdList = withdraws.filter((o) => match(o.method as Tab, o.status, o.time));
  const count = isDeposit ? depList.length : wdList.length;

  // Calendar grid for viewMonth
  const firstDay = new Date(viewMonth.y, viewMonth.m, 1).getDay();
  const daysInMonth = new Date(viewMonth.y, viewMonth.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const shiftMonth = (n: number) => setViewMonth(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const ordersOn = (ds: string) => (isDeposit ? deposits.some((o) => o.time.startsWith(ds)) : withdraws.some((o) => o.time.startsWith(ds)));

  const openStatus = () => { setTempStatus(status); setSheet("status"); };
  const openDate = () => {
    setTempDate(date);
    const base = date ? new Date(date + "T00:00:00") : new Date();
    setViewMonth({ y: base.getFullYear(), m: base.getMonth() });
    setSheet("date");
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/85">
      <style>{DEPOSIT_CSS}</style>
      <div className="relative w-full max-w-md h-full flex flex-col bg-[#1A1918]">
        {/* Top bar */}
        <div className="h-12 flex items-center justify-center border-b flex-shrink-0" style={{ background: "#222121", borderColor: C.border }}>
          <button onClick={onClose} className="absolute left-2 w-9 h-9 flex items-center justify-center text-[#F5F3F0]" aria-label="Back">
            <ChevronRight className="w-5 h-5 rotate-180" />
          </button>
          <h2 className="text-[15px] font-black text-[#F5F3F0]">{isDeposit ? "Deposit history" : "Withdrawal history"}</h2>
        </div>

        {/* Method tabs with logos */}
        <div className="px-3 pt-3 flex gap-2 overflow-x-auto no-scrollbar flex-shrink-0">
          {TABS.map((t) => {
            const active = tab === t.id;
            const br = BRAND[t.logo];
            return (
              <button
                key={t.id}
                onClick={() => { if (t.id !== tab) busyLoad(() => setTab(t.id)); }}
                className="flex-1 min-w-[104px] h-11 px-3 rounded-xl flex items-center justify-center gap-2 border transition active:scale-95"
                style={active ? { background: br.grad, borderColor: "transparent", boxShadow: `0 6px 16px ${br.main}55` } : { backgroundColor: C.card, borderColor: C.border }}
              >
                <span className="rounded-lg bg-white p-[2px] flex items-center justify-center"><MethodLogo id={t.logo} size={22} /></span>
                <span className={`text-[13px] font-black ${active ? "text-[#1E2637]" : "text-[#A8A5A1]"}`}>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Filters: status + date */}
        <div className="px-3 pt-3 grid grid-cols-2 gap-2 flex-shrink-0">
          <button onClick={openStatus} className="h-11 px-3.5 rounded-xl border flex items-center justify-between" style={{ backgroundColor: C.card, borderColor: C.border }}>
            <span className="text-[13px] font-semibold text-[#F5F3F0]">{status}</span>
            <ChevronDown className="w-4 h-4 text-[#A8A5A1]" />
          </button>
          <button onClick={openDate} className="h-11 px-3.5 rounded-xl border flex items-center justify-between" style={{ backgroundColor: C.card, borderColor: C.border }}>
            <span className={`text-[13px] font-semibold ${date ? "text-[#F5F3F0]" : "text-[#A8A5A1]"}`}>{date || "Choose a date"}</span>
            {date ? (
              <X onClick={(e) => { e.stopPropagation(); busyLoad(() => setDate(null)); }} className="w-4 h-4 text-[#A8A5A1]" />
            ) : (
              <Calendar className="w-4 h-4 text-[#A8A5A1]" />
            )}
          </button>
        </div>

        {/* List: same cards and colours as the history on the Deposit and Withdraw pages */}
        <PvPage className="flex-1 overflow-y-auto px-3 py-3">
          {count === 0 ? (
            <PvEmpty />
          ) : isDeposit ? (
            <div className="rec" style={{ margin: 0 }}>
              {depList.map((o) => (
                <div className="rec-i" key={o.orderNo}>
                  <div className="rec-h">
                    <span className="tg">Deposit</span>
                    <span className={o.status === "Completed" ? "ok" : o.status === "Rejected" ? "no" : "pd"}>{o.status}</span>
                  </div>
                  <div className="rec-r money"><span>Balance</span><span>Rs{money(o.amount)}</span></div>
                  <div className="rec-r"><span>Type</span><span>{DEPOSIT_METHODS.find((x) => x.id === o.method)?.label}</span></div>
                  <div className="rec-r"><span>Time</span><span>{o.time}</span></div>
                  <div className="rec-r">
                    <span>Order number</span>
                    <button onClick={() => copy(o.orderNo)}>{o.orderNo}<PvIcon name="copy" /></button>
                  </div>
                  {o.status !== "Completed" && onVoucher && (
                    <button onClick={() => onVoucher(o)} className="mt-2 w-full h-9 rounded-full text-[13px] font-bold text-white active:opacity-80" style={{ background: "#FA5A5A" }}>
                      Submit deposit voucher
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="wh" style={{ marginTop: 0 }}>
              <div className="wh-c" style={{ marginTop: 0 }}>
                {wdList.map((o) => {
                  const ow = WITHDRAW_METHODS.find((x) => x.id === o.method);
                  return (
                    <div className="wh-i" key={o.orderNo}>
                      <div className="wh-ih">
                        <span>Withdraw</span>
                        {o.status === "Rejected" && o.reason ? <RejectReason reason={o.reason} /> : null}
                        <span className={o.status === "Completed" ? "g" : o.status === "Processing" ? "r" : ""} style={o.status === "Rejected" && o.reason ? { marginLeft: 6, flexShrink: 0 } : undefined}>{o.status}</span>
                      </div>
                      <div className="wh-ib">
                        <div><span>Balance</span><span>Rs{money(o.amount)}</span></div>
                        <div><span>Type</span><span>{ow?.label ?? o.method}</span></div>
                        <div><span>Account</span><AccountReveal account={o.account} name={nameFor(o.account)} /></div>
                        <div><span>Time</span><span>{o.time}</span></div>
                        <div>
                          <span>Order number</span>
                          <span>{o.orderNo}</span>
                          <span onClick={() => copy(o.orderNo)} style={{ padding: 0, margin: 0 }}>
                            <PvIcon name="copy" />
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </PvPage>

        {busy && <PageLoader />}

        {/* Bottom sheets */}
        {sheet && (
          <div className="absolute inset-0 z-20 flex flex-col justify-end bg-black/60" onClick={() => setSheet(null)}>
            <div className="rounded-t-3xl border-t pb-5" style={{ backgroundColor: C.card, borderColor: C.border }} onClick={(e) => e.stopPropagation()}>
              <div className="h-12 px-4 flex items-center justify-between border-b border-white/[0.06]">
                <button onClick={() => setSheet(null)} className="text-[14px] font-semibold text-[#A8A5A1]">Cancel</button>
                <span className="text-[14px] font-black text-[#F5F3F0]">{sheet === "status" ? "Select status" : "Choose a date"}</span>
                <button
                  onClick={() => { const isStatus = sheet === "status"; setSheet(null); busyLoad(() => { if (isStatus) setStatus(tempStatus); else setDate(tempDate); }); }}
                  className="text-[14px] font-black text-[#F0960E]"
                >
                  Confirm
                </button>
              </div>

              {sheet === "status" ? (
                <div className="py-2">
                  {STATUSES.map((s) => (
                    <button key={s} onClick={() => setTempStatus(s)} className="w-full h-12 px-5 flex items-center justify-between">
                      <span className="flex items-center gap-2.5">
                        {s !== "All" && <span className="w-2 h-2 rounded-full" style={{ background: statusColor(s) }} />}
                        <span className={`text-[14px] ${tempStatus === s ? "font-black text-[#F5F3F0]" : "font-medium text-[#A8A5A1]"}`}>{s}</span>
                      </span>
                      {tempStatus === s && <Check className="w-4 h-4 text-[#F0960E]" strokeWidth={3} />}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="px-4 pt-3">
                  <div className="flex items-center justify-between mb-3">
                    <button onClick={() => shiftMonth(-1)} className="w-9 h-9 rounded-full bg-[#2B2A28] flex items-center justify-center text-[#F5F3F0]" aria-label="Previous month">
                      <ChevronRight className="w-4 h-4 rotate-180" />
                    </button>
                    <span className="text-[15px] font-black text-[#F5F3F0]">{MONTHS[viewMonth.m]} {viewMonth.y}</span>
                    <button onClick={() => shiftMonth(1)} className="w-9 h-9 rounded-full bg-[#2B2A28] flex items-center justify-center text-[#F5F3F0]" aria-label="Next month">
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-7 text-center mb-1">
                    {WEEK.map((w) => <span key={w} className="text-[11px] font-bold text-[#A8A5A1] py-1">{w}</span>)}
                  </div>
                  <div className="grid grid-cols-7 gap-y-1 text-center">
                    {cells.map((d, i) => {
                      if (!d) return <span key={i} />;
                      const ds = ymd(viewMonth.y, viewMonth.m, d);
                      const sel = tempDate === ds;
                      const isToday = ds === todayStr;
                      const has = ordersOn(ds);
                      return (
                        <button key={i} onClick={() => setTempDate(ds)} className="relative mx-auto w-10 h-10 rounded-full flex items-center justify-center">
                          <span
                            className={`w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-bold ${sel ? "text-[#FFFFFF]" : isToday ? "text-[#F0960E] border border-[#F0960E]/60" : "text-[#F5F3F0]"}`}
                            style={sel ? { background: LIGHT.gradient } : undefined}
                          >
                            {d}
                          </span>
                          {has && !sel && <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-[#FFB300]" />}
                        </button>
                      );
                    })}
                  </div>
                  <button onClick={() => setTempDate(null)} className="mt-3 w-full h-10 rounded-xl border text-[13px] font-semibold text-[#A8A5A1]" style={{ borderColor: C.border }}>
                    Show all dates
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================== //
// AUTH: Login / Register + slide puzzle captcha                  //
// ============================================================== //
type AuthAccount = { password: string; invite: string; balance: number; vip: number; createdAt: string; role?: "admin" | "user" };
const ACCOUNTS_KEY = "winzo_accounts";
const REMEMBER_KEY = "winzo_remember";

// Accounts now live on the server (see src/lib/server-wallet.ts). Nothing is pre-seeded here.

function readAccounts(): Record<string, AuthAccount> {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeAccounts(a: Record<string, AuthAccount>) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(a));
  } catch (e) {
    console.error("Failed to save accounts", e);
  }
}

// Accepts 3XXXXXXXXX, 03XXXXXXXXX, 923XXXXXXXXX or +923XXXXXXXXX and returns 03XXXXXXXXX
function normalizePhone(raw: string): string | null {
  if (!raw) return null;
  const d = raw.replace(/\D/g, "");
  if (/^3\d{9}$/.test(d)) return "0" + d;
  if (/^03\d{9}$/.test(d)) return d;
  if (/^923\d{9}$/.test(d)) return "0" + d.slice(2);
  if (/^00923\d{9}$/.test(d)) return "0" + d.slice(4);
  return null;
}

const PUZZLE_W = 280;
const PUZZLE_H = 160;
const PIECE = 44;
const PIECE_PATH = "path('M0 8 H12 A6 6 0 0 1 24 8 H36 V20 A6 6 0 0 1 36 32 V44 H0 Z')";

// Real nature photos for the slide puzzle background (see src/components/siteImages.ts)
function makePuzzleScene(seed: number) {
  const src = CAPTCHA_SCENES[Math.floor(seed * CAPTCHA_SCENES.length) % CAPTCHA_SCENES.length];
  return `url("${src}")`;
}

function SlideCaptcha({ onSuccess, onClose }: { onSuccess: () => void; onClose: () => void }) {
  const newPuzzle = () => ({
    seed: Math.random(),
    tx: Math.floor(90 + Math.random() * (PUZZLE_W - PIECE - 100)),
    ty: Math.floor(12 + Math.random() * (PUZZLE_H - PIECE - 24)),
  });
  const [p, setP] = useState(newPuzzle);
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  const startRef = useRef<{ clientX: number; x: number } | null>(null);
  const bg = makePuzzleScene(p.seed);
  const max = PUZZLE_W - PIECE;
  // grow the puzzle to fill most of the phone width (max 1.35x)
  const zoom = typeof window === "undefined" ? 1 : Math.max(1, Math.min(1.35, ((window.innerWidth || 320) - 32) / PUZZLE_W));

  const refresh = () => { setP(newPuzzle()); setX(0); setState("idle"); };

  const onDown = (e: React.PointerEvent) => {
    if (state !== "idle") return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    startRef.current = { clientX: e.clientX, x };
    setDragging(true);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!dragging || !startRef.current) return;
    const nx = Math.max(0, Math.min(max, startRef.current.x + (e.clientX - startRef.current.clientX) / zoom));
    setX(nx);
  };
  const onUp = () => {
    if (!dragging) return;
    setDragging(false);
    startRef.current = null;
    if (Math.abs(x - p.tx) <= 5) {
      setState("ok");
      setTimeout(onSuccess, 600);
    } else {
      setState("fail");
      setTimeout(refresh, 900);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50" style={{ fontFamily: COCO_FONT }} onClick={onClose}>
      <style>{`@keyframes wzShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}`}</style>
      {/* Only the picture and the slider: no white card, title or footer */}
      <div style={{ width: PUZZLE_W, zoom: zoom } as React.CSSProperties} onClick={(e) => e.stopPropagation()}>
        <div className="relative overflow-hidden" style={{ width: PUZZLE_W, height: PUZZLE_H, backgroundImage: bg, backgroundSize: `${PUZZLE_W}px ${PUZZLE_H}px` }}>
          {/* hole */}
          <div className="absolute" style={{ left: p.tx, top: p.ty, width: PIECE, height: PIECE, clipPath: PIECE_PATH, background: "rgba(255,255,255,0.55)", boxShadow: "inset 0 0 8px rgba(0,0,0,0.35)" }} />
          {/* piece */}
          <div className="absolute" style={{ left: x, top: p.ty, width: PIECE, height: PIECE, filter: "drop-shadow(0 0 2px rgba(255,255,255,.9)) drop-shadow(0 2px 4px rgba(0,0,0,0.5))", transition: dragging ? "none" : "left .25s" }}>
            <div style={{ width: PIECE, height: PIECE, clipPath: PIECE_PATH, backgroundImage: bg, backgroundSize: `${PUZZLE_W}px ${PUZZLE_H}px`, backgroundPosition: `-${p.tx}px -${p.ty}px` }} />
          </div>
          <button onClick={refresh} aria-label="Refresh puzzle" className="absolute top-[6px] right-[6px] w-[24px] h-[24px] rounded-full bg-black/30 text-white flex items-center justify-center">
            <RefreshCw className="w-[14px] h-[14px]" />
          </button>
          {state !== "idle" && (
            <div className={`absolute bottom-0 inset-x-0 py-1.5 text-center text-[12px] text-white ${state === "ok" ? "bg-[#17B15E]/90" : "bg-[#D23838]/90"}`}>
              {state === "ok" ? "Verification passed" : "Verification failed, please try again"}
            </div>
          )}
        </div>

        {/* slider track, directly under the picture */}
        <div className="relative h-[40px] bg-[#2B2A28] select-none touch-none" style={{ width: PUZZLE_W, animation: state === "fail" ? "wzShake .35s" : undefined }}>
          <div className="absolute inset-y-0 left-0" style={{ width: x + 20, background: state === "fail" ? "rgba(210,56,56,0.18)" : "rgba(240,150,14,0.18)", transition: dragging ? "none" : "width .25s" }} />
          {x === 0 && state === "idle" && (
            <span className="absolute inset-0 flex items-center justify-center pl-10 text-[12px] text-[#A8A5A1]">Hold and slide</span>
          )}
          <div
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            className="absolute top-0 h-[40px] w-[44px] flex items-center justify-center cursor-grab active:cursor-grabbing"
            style={{ left: x, background: state === "fail" ? "#D23838" : state === "ok" ? "#17B15E" : "#fff", transition: dragging ? "none" : "left .25s" }}
          >
            {state === "ok" ? <Check className="w-5 h-5 text-white" strokeWidth={3} /> : state === "fail" ? <X className="w-5 h-5 text-white" /> : <ChevronsRight className="w-5 h-5 text-[#F5F3F0]" strokeWidth={2} />}
          </div>
        </div>
      </div>
    </div>
  );
}

const COCO_FONT = '-apple-system, BlinkMacSystemFont, "Helvetica Neue", Helvetica, "Segoe UI", Arial, Roboto, "PingFang SC", "Microsoft YaHei", sans-serif';

// Gold "filled" label icons like 92coco's login form
function CocoIcon({ kind }: { kind: "phone" | "lock" | "invite" }) {
  if (kind === "phone") return (
    <svg viewBox="0 0 24 24" className="w-[23px] h-[23px]" aria-hidden><rect x="5" y="2" width="14" height="20" rx="3" fill="#F5B73B" /><rect x="5" y="12" width="14" height="10" rx="3" fill="#F0960E" /><rect x="10" y="16" width="4" height="1.6" rx=".8" fill="#fff" /></svg>
  );
  if (kind === "lock") return (
    <svg viewBox="0 0 24 24" className="w-[23px] h-[23px]" aria-hidden><path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10" stroke="#F0960E" strokeWidth="2.2" fill="none" /><rect x="4" y="9.5" width="16" height="12.5" rx="3" fill="#F0960E" /><circle cx="12" cy="15.5" r="2" fill="#fff" /></svg>
  );
  return (
    <svg viewBox="0 0 24 24" className="w-[23px] h-[23px]" aria-hidden><rect x="5" y="2.5" width="14" height="12" rx="2" fill="#F5B73B" /><path d="M8 6.5h8M8 9.5h8" stroke="#fff" strokeWidth="1.4" /><path d="M3 11l9 5 9-5v8.5A2.5 2.5 0 0 1 18.5 22h-13A2.5 2.5 0 0 1 3 19.5z" fill="#F0960E" /></svg>
  );
}

function AuthField({ icon, label, children, hint }: { icon: React.ReactNode; label: string; children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-[9px] mb-[13px] text-[15px] text-[#F5F3F0] leading-none">
        {icon}
        {label}
      </div>
      {children}
      {hint}
    </div>
  );
}

const COCO_INPUT = "h-[47px] rounded-[10.7px] bg-[#222121] outline-none text-[14px] text-[#F5F3F0] placeholder:text-[#b7bccb] px-[15px]";

function PasswordInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex items-center h-[47px] rounded-[10.7px] bg-[#222121] pl-[15px] pr-3">
      <input
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, 16))}
        placeholder={placeholder}
        className="flex-1 min-w-0 bg-transparent outline-none text-[14px] text-[#F5F3F0] placeholder:text-[#b7bccb]"
      />
      <button type="button" onClick={() => setShow((s) => !s)} className="text-[#b7bccb] p-1" aria-label={show ? "Hide password" : "Show password"}>
        {show ? <Eye className="w-[21px] h-[21px]" strokeWidth={1.7} /> : <EyeOff className="w-[21px] h-[21px]" strokeWidth={1.7} />}
      </button>
    </div>
  );
}

function PhoneInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-[7px]">
      <div className="h-[47px] w-[99px] shrink-0 rounded-[10.7px] bg-[#222121] flex items-center justify-between pl-[18px] pr-[14px] text-[15px] text-[#A8A5A1]">
        +92
        <ChevronDown className="w-[17px] h-[17px] text-[#A8A5A1]" strokeWidth={2} />
      </div>
      <input
        type="tel"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 10))}
        maxLength={10}
        placeholder="Please enter the phone number"
        className={`flex-1 min-w-0 ${COCO_INPUT}`}
      />
    </div>
  );
}

// Bottom sheet shown when a guest taps Earn / Wallet / Account (same behaviour as pakvip21.com):
// the page stays where it is and this sheet slides up from the bottom.
const GUEST_GIFT_IMG = "data:image/webp;base64,UklGRno0AABXRUJQVlA4WAoAAAAQAAAA/QAAAwEAQUxQSKMNAAABoIbtvyE3++9ubNZI06Rpktq229S2bdt927Svatu2bdtNytjWbnb+H3ayO3POmTNfI2ICQDWXHTW4Aqj3HmEoRI9WbdXjEBHjAlWa8zUUHazShgsi+e3VWckvKPq1iCrTbkDxhaDKW2SKPSqkypxvo2hyQ1CjToENQro1CrCXYRaKLwP16dBg1cOE3HxjXsydFY0dJaoWL/bQU3U4DLidiWZm3+quleQ/FE1vDWqzyoV8tDBvSyEJrB+KGJdq1UaXXyjhVX/LtNdFTjiByhyUjJK+CrYIZpg89wOV2T8DJb7qZpHr2qjkO9VAZdaNQ8n/1lgCWt8gV1CZ7rdR+uwOFnGyZ83OI6ZNHdmxRjEtCfNQzofORLhUruPOEd6d93zOQdGcHxeGl5TNL1IWQ0f5NFWWvs0yvg3hhZrrvqKFv9cGyLQC5d2jBSjUaNCYUX1re0pSeNCFdDT9XJQLiq1ORQkjpjjIUfq3TGnbxu3+lYeImP19T293S3wWhWPBg8lzqdR29MLQNSvmDW8d4MiIdm9R4guBMoxEoj+MsDWn8sZINHcIYeVH7H+XiQWnvNw/JlhHnf2CTJQ8vKVk2uNkIZ4NLKhnPJr9K5AkbatjCWh58pVRJegqchTljO8ilWcYafi9rVjx72j25xAguNGZXJT4x39VKSr3EOVNHSZRwyziMLaZSC2jGbHHBxUFcr3WZqCMCWv9aAl+iXJnD5emP1L4oYxJhSyx5NtT/TVAcO3HKPOPCQ5U+L9G+dP7SjKPBtxvAwD2m42IqXdnV7YGojtGouzCyQoUFL+LJCZ2lGI3FbldAAAcu04eWdUOCG8fjyT+GKQlzfYQkhnXXoILVOAVe6C0YwySmbvWi7A5AiEY1cSy63RkNaSkeiQSe8mXqK7pSOz3ahZdowOX0+F1Hwl+Xo2gCj+Q4HdVLLlAyS0bGjShSPT72sQ4nkGiP1WzYC8l0WVpqJdKFn6rQcpYgSz8WNm8RZTk1aHA7hSS/qo8GWXCkfTXAWYNoMTYkYLOecThg2JE/IPkPy5jTtMcOrAvebaXkcLjzgTUTqQA75Uww+cPHUJ38hpn04Ch8lkdQiqvehZke4sOQzMxHTmabUhlTj/Z6qbTgcccC4CVdCQGmQRtP3/i3z7BdkQERNOB0bVk0mxFWrfYFNDVQMUDRwAo8xxNUx6saF1YvjlI6z0XeaokUYMLC/CNoWItAMBkNPPHqSEu8rg8owbny/M/0pvaRMzuBg3GriYrzUHEG+VkaZ5LT3ItOUr+pgjfFhKBeTT8KGnSPc883CjLRqT4ir0Mk5DqlWK1UijYBqa68bHmvZHDL4omYaB0zs/pSqsuYnOKvJQ6IgB+ww+FGQq6IcdMpPqtl2Q98unCvVoT6GYgbqeuAAAo1GzW6RiR0TLY36ULp0l2CCn/U1jE+w1pP8uDpSX6brp9c6yjDHUyKfvjL1GZSNoMDUVgBWH6wSClTgdyLkPa12mkGY7UTxGrHEfWTmtJ5HV7Q11SZXPsSgX6e4ocoW+TmHYLUZeLAPGt86jDdVoxqyrzb0QnJXzc18cTyn+n75xWBBpnEvTKB8j/G+mP9jPxGXYuBcWNT2ffMNJ331bM7iQ5twKBfNfXDMBRAFXW/0DW3rQWg8bJhAiHigGFLXNY8HbBqihk73FNAdqtZGTPtwcaNyELBWTy/1BwvTQSPvYAKr2/8csYM6w2y5f4tw/Q2TyfCWzOqWsG+IfLlLS7LtC6HGUU4u+8VLJPHubAZEGOmE21gFrbm3LgLT+3GV+VazeY7XFFsowniysAxT6xsgj7naH4sPOZyiR0Mw9qJ0qiD9/U2BmoDsmXBYWDJQB07e4ZlOiFqwWayXpL8j4fmtGyJNA+E+X+NLEQgH3zUwo0EizVTosqKCf5591/OxUFFu6VDfHVUC8A62mRSvPByyKAkv1Wbd+8esGEXnXKFLYHNto8JgDx07ziAKWWJCpK/mBQRMdPRCD+WNOydKHhn/IV5Ii1MriFEYIofFkTMvOzcnz0A2V0+UoMIgo5ekFQiIQGoJD2r0hSUONkUErNUS7ZaqMYMItDMpY4gXI2zeGOtIGgpE4PuSNjioeSwAzuwNyXm/uX1SqGzx/uQETh9+lF7UroFAFCecQ05+uZhS2LKEDpD5ximvV+59CKToyDbln8gohC7M3VvSq6aximWc81pobIe5vGNi/nzCgo+ph3RNPCL85v6+esYRDU/cNDphnfbmwZWdtbxxoISeYkU/2vS2vGtglwZgqMSOMnU2N62KXQvsH27ICO7wSeMjWkfjw4rrozK2BoBlcJgoCIaIy6OremHQuCVoQJXIUomCJi/o9d/fytKau46g/ytyAIiCggYta71Q2d6LFrtT8ZuVzQ/0lGREFANPw4PMSPDreBdwzI68YHi/e8ExBRQMT0J9P8ySs28RXy/Fc/KDTlZjwiCgJizuvQWlqiqq4OR77XjwcApzpz76QiooBoeDu9FDFWjfanIPc/cwFTj477IxFRQMx6NMeHCIdOZzNRBcYGiwBYV1rwEREFxNy7g71lc+pz24CqMLdNAQAQuOSTAQUBMfNSiJUstt3vGVElCn3MASg16Y2AKKDxZ2igdNqWZ/WoHkeaB1Bu8RcBBQHzH3ewkihgRwaqySmWAARuTkYUECOWlpBCNzAM1eUMy8Cu/bkMFATMPhJomc3CHFSZsyQAcBkdhiig4U4HrSVjc1BtTpcEoOruVBQQfwy3M69iFKrOKRKBw4hPAgqYMNfBrOWoPidIBVDlqB4FTJzhYIbLExUyRjoosj0DBUycYFVQhTgVMkIGcF6YiQL+GmpTQIdsFTJYDnBclYwCfm9ZwLB8FTJAFrCdmYoCHvYWm4TqU+gpDzgszURMnu4gMlWFGDrJBM57jIiRfTQmk1RIbhu5oPILFPC6r8l4FZLVRDbNoHjEjClaABhlVB+ptWUDh9XZiDdLAMBgg/pIrCwf+N5FTOwEAN1z1UdseQI0s/SYv8EDoEWG+ojyJQAqf0LhdXOA6knq43cJEqwXpQvxs6zAP1Z9hHuTAFVeYNp/zlDit/p470qEwwYhdZ0XFA5TH08diYAOcXHrioDXR/Vx3ZaMQiferCgEbi/UxwENGZqOK3vagsMd9bEGCPWsWkYDVufUx1RSdDY6ADikOgxdSNFoAAB2qo7EAGLAdKPquGxHivi/aiO9I5D9l8rIn6UlbL66SJ1mDYRPUhXPOwLxA9RD3t2xhYH8Vga18KWbA9AYnKYShLFAp9srlZDdgBJYrBKyatNS7KU6yG1CC9R8pwqy61IDfnuzVUBGJXrAqvXBMCPvJZWjCEBbfEYG58X7UgVgd5XzoktRBls472cx2jZy3tdCtIVy3mt32qZx3gNH2gZw3iUdbSEGvjsGtLfI5bsD1NXP5rs91FVP57td1AUl8t1m6spG8t1q6op95bs51Hm84rsR1Nnf5bvO1OnOcZ3QlDrYz3V5dehby3UZVeibz3VJgfSN4rqoMvR147rwovS1NPDce3f66mXy3DNH+qqn8NwdG/oqxvPcZS19/r957gTQX4XrttKn65vMc3Poc/srm+P0fekrfVHguITm9Dn9o+e4mBANddA0huPiZhTXUed4id8E/YdRrtTBQo7DjBVu9A3juZu+QH83I7ehfrqGAa30/PanJjCwXia/PSnEggpJ/HbHlQV+sfx204kFJSP47ao9Cwp957eLNixw/8xvZ3UscHrFb0c0LLC9zW/bgIXa0/y2hgmwm9/msGEDv41gQyi3GXuzYRG36UPYMIPbsluyYSy3ZTRgw0BuS67Gho5GXosLZEODXF6L8mVDhTRe+1mUDaViee2TOxu8w3ntmSMbnF/w2nUbNlhf5bUjGjbAIV7bDozcwmvrWPEvr4WyYgmvLWPFFF6bx4oBvDaJFa2NnDaEFbVy+UzozIryKXxmaMSKYj/5LLMCK+yf8Fl0CVbACT67b8eMWXz2PzCzehaPGduww+oij713Ywc0SeOwacDShfz12Isptv8ZOCu6DrBVNziMq762Aub6/JvITfqDZYHFFbYkcVH+tRAdMLrqzkzuMdzsZgMMb3BKzzXZJ1vbANu1HW/xS87JhqCANv2e8UnWofqgkK7jPvJH8o66oKDec6P4Im1rBVBYv1Ux/BC3sRoocNCODD6I+i8YFLrBsRzl+73ED5Rb1/6Xwn1e4AvK3iNPwfJfTy4MSm99ULlud/YCDiz1UKmOegAf+u7NVqTICsCLuvbHk5QnazhwpFXt3RkK83uolicAtO1uGxUkZmNF4E6nvjcNChG+Ihi41LH/UyV4v8AXuNVj8CPWPR9RCLjWfWkiy16M8QTurbjyN6OEZ0PdgYsDNqYxKOtCHw/g5roHDIzJOdnCCnha2+M9S3KONrUC3vYeePTL70f/jT2npy7vQhstcLmzuy2ArvWlfKpyL7e2Ar636XqHBkEk/WArW+B/+wFPSItd27Z/6Jkz/zfQgDp0G/WWpIjQIAAAnQ5UpNeEj6R8W1AWVGmR+REkvJ5QDFSr35Lfcj0b5Qmq1u+fWBny7w90B9Ub/H+SRDkXezqDKq51LFOCvCvtbUAtWzU7nmtB1tnOjqCmrbtcyzEj40IbG1Db9s03hWUiYsa7lfXtQJWXbD9h5sS2hYFHAQBWUDggsCYAADCZAJ0BKv4ABAE+YSqRRaQioZSqJkBABgS1N34+PYAMltLly+cP6f++/tv7QNgfvP9+/XHHum27hf8H3i/L7/ceqb8/ewJ+qH+2/xH5J/GX63/7//1vUz/Ov8j/6/9H7sP/K/dX3b/37/bfsh8BP90/zv/v9rf/xeyr/df+V///cL/mH+T/9HrsfuD8Gn7e/t/8Bn8y/wv/5/1nuAegB/4PUA7KP/IfiX+oHyx8jv4v5F+hPnC+W94HRC+18G/mzqI+yeEEF2ys/rJkw/E/9b2Cf55/h/Sf0Tqh/86/wnpuezD0Lv2DbnOekv7abBtF9kCVhtHfCoSJ0qPv0PCJC4aicRWxQvLH3Gra48SlifPU5dg99uIW/NoYFYZAw4FbBHHygL+SryOGcwwHWkmemCOwKVBkRVvst/IfEpZhY1ckmvp7GdqsY2LALbqO2jEzCBKURGG69EMiWuVg+qD+tbBsTos679YaCzjcgP2jnDmIlePs5bcCD5lro7zjoNCpW3TOzDb6Z5wndVuL/fmW8O6ArmOoAZLEjSN5HpttasNl5FPB3LlZ+5rHjZhrekCWhimLQrDlpHFxd9i7D5X//ElNoPJAZ4Kkp3WRLdJYteHV29TiweQIPYJvajj8jsGrudlhSefG1IeJ311Dd0Y5JmHTJWE3L6nTNfpEHwpLFMxAd4tXXyueAEt5e3L3zbSwe6oWQa16xrrhE4bNb0jooWvSNBbY7YlPA6xqtxV08EEcaP/C8IPgI1HmWkAsoC2R13mYmJV5WuIoGml4w34ZoXncfWSqx+/TZPAj6sF/mdWtoLfQLWETJLn1hw766l2q55aNQezY2akoCRPzsPgKnk6ZFg9PXlfDvRbwPK8HM3ev/p6WLS9VJRmkRMamaKbO+uFbbh7sCWq1A6hLtv56jBrWpx5G1aSAWPB3BLNg6jq/QpdSf7+dTe0Fy4v9MH+OFF3ynmymIE5n83aePhUj/SFg8PY3snkXvym7yKek9hPWEoLdf54M7rKuWdeLB10rtjF+1d0wpXQd4jSTNtiRHvQMY7/94j/GAs9VdB8dCG2WBQUcWN6r8RPjqQ7TSSKxxf2BdZ6BuQyZXPQwLak2+/SL1f5SYOytOn2Vy8aRXYV3/8xcybCRduzxuT5tvmRJb//5d5R+Hr6HSh7mYb3M2osAD1aFwiZKA5P4iIaWCm3Uig0WW9am5ZnmuTjd76X8IMQlKzVfAQOQ+hUSVc+gW9i//+Jzc7fb6Bzc/6iklc+voXXHRnVnwHZkV+VS+KBgUsckPKq4+Qh328lnVT/Zvgt+4V5b2HOrWmC4KsZOvYkK5zhWAYlbQlYiC+RRou6Ssye0wITZM9QJFPi/o/anPUZz04nKj32DBtMrl6WvyaP8yTyv8PID1gOdkXwvTWYFkizjOBeCu8VERRunu1e36lCNhG2ip9YCH7s4GNWiR8AV+MhemjXjGlQCucNvKpFOAOOntudFQaHD8wOwB1ka2EPfdOONF9o0GaWX2aX6sAH/Ydy2f8/e9edqlFYHXNKthWlNRXOb4Ff7ZZqRDzzVrYrzxpTky0psSu4cRjOAi/tZe/lFG2cWL9s48rw14Jz+E8NMIUE2/auBJn+m5n7abEL+MLXP4LRgQlHQtl3SL+2mvoAA/uxBwAAHn+JtX3dWW5sAkIoqofd5GqAEJmPT8W2K4dndUrB9IIWKWtLYBZ55+r/83TFKJzDfdVal7frSsJWKdTcIMX8mzTjoVVo0FSLGKWAY9zvb63CWKeIq4k3fQVoeeqqVmNHYhGGiCKhkiOLfLPVO8Y/uM+tPyJtHMkS4wxZ+wHtt482jaUg2cbDQvLJHsXK+4jyNhnocz9lJ3YCw/dCD7GPZCm45DQAFS60DN8IPFgFjG9PPXnk5jwksrFMxcsPbSdBd7H8ML52xNz/f1y0gK7WYiiUrD3ULwHZ6CYMvNbPgui3fiOlEYcszghVgN8aCT0scmFODu9DcBXA1XfJ2Zjg5YNOfshVvforC89hIURxAOKc/SYQXcdi8osPboh7j5jeuV/+8ESrIcZ+743XJ5fTUTRsPsq669NI9xXDwHVXZP1XmqgOxYIGf6pISp1VabXlIZO9Y8o+me63GSC//F9QE0RxSd4ZXIVdhpzvwMMQugJzFwT9lvtAyi9rWG6N9XAs2jbPvBifdbPznyZWybdqX0DSySCz8Qm0rEgbN/bMAO3ZAPS/n5YN6Wr8jZXIcQatWogyf6b9vLEXHSkiKV+Wvm6USxJ27oUW+GbL9RIZHQnVGB/zABzwmE9LaVO5I3Qj0w/kvawjTTckY8xz21Su23LBLGb08Ub0qSgPcNiT+uWXvgWGEUzHdJMvwuBqcCMEmeQ9CfEiFMXjsADdAjesMtShbkxKg1TJP3InkAnqXl5hNm9h4Z3pswM+X5ZyjxdDFzyiUuDHPyI/Wn8o64BqRCgJWMy+KZyO3kdXD/HdOgxJUQSXv73fniLjzejkqixcE8PQtpgVUw6Y77cYvmSBx5WFiYeMrIothAcNwT0Z8ucwW7U9VY9KTh8PjVfWKO8ITt9z8GPCCLNW6v1Wc0X2E+9UtlTs7Sz823yi7Qopiz2iAC6yKAC7r4/OrWyE3tkXNeevqp7xnswFL8W9ghh795ECJoxzRCw7VPGUvxY158Z+o+ZQG8NFZY8T3ckaGUweNyFSDN/ksYl+pwWoj9BvZb7AwQMlcFV9EFJqsVmo98a2W3jv0ZfBemS+FjabOG0PMnU9anzRMcbY8YxAPc1V5stzlyh57ul1HRzbj2c9flCeiFeHc71ab7mv9sYlfRfh2jSig6PIBBQ9RrS6GBVmuLdQZtdlD/OzegdTYbuHdvbMtTjlGK4fNJiZl5Vc1mlbn8KiMfJpSunkm3uH8hXmr9T7OuY7A3rBqoYNoQMhInMvffR3tu8JyMUa+geHQ3IgUSTJ78rR5w81pItoQVfhNdQWgSOcOZAyOZxMzc2AYQ8uJIJahGwHIs8UJMl7QyN1ZJ/M+lA3XwQRIqGbx04EdFWKsXYJPUtU74lIIFhxv//MGlzcT1LxLK87nqWJK6EDmurJO+JyzQO5cQWgbKSbgiaTyD7AbVmrUvkcGjFu8Z4rL6vyYHJVEfaIKwOtaEQFstqgFKuPw3Zkk6+xO5rRB0TYj4EfmI6ZYunanM1UeSh1TtpP//7964oMFgI7EaqPXiR87zD1PTwduaiwlIcT4nYPUIjFnEcLfRuK7Uj1JX/+rOXboGEAfsf4yGEnVisfKqgh10WpY2AqdqCcfZudBQa5PoMAjxr/4nZz1qTJ/IojAalOzUwTbvCweXxAg2WCGnqfiWGHt3cbJXvB9NLmLBp1aUKJ+hxXRnlxfdW5SOI6S5nQCclel0I8klgIqlKqB+hhySN+J7C2U6Afsy4i9uKwKh6k91cIL/4WH8P13pIZLnaVO4gKO8YCOwik/lG6pTa3r8Dsdo10ZKEyDZePaYXeQET5EvJWWxSTaVJmyevlXpuzktoYUczdzFQHNTM6A2/4mck8p7SD3vG5ABoPC4heNde47iamzvn6Bo0zSUcJo7Fhrt5DwcqcKsC6YYAWq6bKBYAA8SP9aMuHnQr9+wMuTAcbWGbJWPt7uNl7Lf/S+2T9kAM4LFDpDEv3bm7XZWhA5w+X2lQjiU5YKBxg1PzU6df+7MaOofxXOFuPAAKA0HBjEXyawLCOVmKA4Sjl9QPeKf2wJnCEheyNWRzlvtphDGok/dpMhq3qvjTc/y2eXkgD4HYouS9e59lxSoggkbqtl/kPmtIw5lwFZgeQIOrKrMroKm2/1420jJFOv7Cuwr9r8dn7nkNg7PQeY9N0wGK1B9FGfORwFvE1tyOmm3vr6hpgklxgd854eXJpvNAMldDfSvepmzsD2npEg8Y30qphkFLhQ4wdGNLiM6MqjgX+tUwQez+V5qaW+ApDSIBUWt9pOzva5rEx/XqAuayAqddG7ale5t8E5w/wen4slOn/1tLGap2gaOniWl9B5PXq/rVPoLrB84GTPx3ma2jdUkgrEykibGlqfmtD2peVhujP/hxkdWlP8KIdmsvsBaOFiu6DImhWhXl86WPfmIhHjhreEX9Vzk4/lM9Emi5Flk9Nnb8Dg3NToQDXBJqqIYgQrwOGQR4rZbE9khRgOLR8nsvJH6pdZRub9S3pKCEr1MycSxcDGFlE1GspU1XJWP8DEQMe976PVi7fA0lSDsyfD9S9niraeTKJYj/Ipl6J6BHo/4pR5W5KA+q5KTRdn8dIcIF2iK3hu9CfLefHeyJ/dQYIe6hgcjND0yNH5szJUrz1t99XQ6elgHfq5xWu6iL13Ye9PBsUPVdbpuM00vca3PWspiUQuhvJv8atrbOKBiF0x7EUj3IJnYSqz4WtKEv8XTrZnFdDQkHASEKd37Oy5mOo2CHWxS3AMWvTObCgSDFENcVmVHL0jPP42CXxDG3Zew4HhR/GIvdl0vyNN26f65Kr05Ce9P1E2yLVVL1XzQLe7W6RJ9qCLaWxI3bna7NdjpTO2ouJOiBSzidaSYQIT7y+DHO+R6E3nEF2v2ij6KFvlkhofsjLP+QyYYWafcznUn1FTbRxARrGLxzi1YOO8Dy0VwFVlX8uQuY4/6+oZcV0gIbqKDWM2lKSIaTfv30CITuuo1co49DvMPGBoE5mTnwekTakNj8BNGOJ1DvO4BpMFI+yYS+iIWVQC8CB8ExgH6dvPkwawegFs5GfN28Tr9XF4jZOjp36SFYIMhUlkHs9g83mfciME2fAUI0k0Nav73+KLCO/waHgV640pIWGP2yhLqig9yzjmwjDDPeV21nm67Sz39QULpZsj1cK2agdZnR/t55KPElDqv0ejAcsQYiX4EXso9zb9KyKC6JSf9wLrWGkzYDYD6VZjtfhavgCxJr/7JeUflGf6EPxJZShpbqYLRYF9K+wYviooqBsr8TQ/dRh60pUUmPWSdiQoXwzX4wPd8skmM6Kz6wPe4pbCNQvoU6MDftVbmRRBggtPG8V0RJ7ReYVyRVlv5HoSTgHeN4uncQwQ/Ulo/Qg4E0732fi6wIZurWTHrMMM2ar9BB1pz/1TPV1EzBuQXlqrEimMS6v4YzcLaC/hkyPgYC/ngU5worGXs8xDU7fi4iGbfVIxtMeda6oVqeOMXRu5D/Q0jr5FVhhz5jRsHfxTR2jiCSKmSMzCxoIoHynHuvXcN9xxlVw07lV83zeeGmx3ySkHw+upq3pV4aYn65aIegYf2iB9atQgwDWW44ETUQuLapG4DTVyEEYHkSxZUhGVRv2hKBx3jNZekkc9VkObhyOmseC++ptBNMxJtkk82mVSWGohxNvw19VGCxx6ms0LofXCKF5YkXYxsrbb8yuI39q9n0x7+Hb7soX7rgltVax+ezfDlCOQLG/T3UtTfEjRJg4u7yzlDhqfQ6IQnr0P+N8h1stK3xTgbiiwbh1ZoFxSSkl+ZeMV0Pi6iLoURIzBbgAAAlztAy075wWWGcT38bU3GRt7vy9YsKq8x39JsPKIh116WX/Kikfa0Psc2QJdtx6/By8lsdeJNorsOwDJNda+NyjqkMaSgv6at0dkSCzXwZ9LvynG/N7gCqZHIgrzCZW4ahX5i1/0jERw59xRxpD4IUKE4r/KPASi18RdN6abRFcRcLGpJn8sGKVf4t0mTA2Xy66kUa/6hYlJGd6uOZA5R+s5Hn9FBL8MJZI0GyS+5Ob4KEz3Rn2ZnIu9l2l6CweWp59BCDisBUxH5aiODS5JICoBgf7KVeDbN/AyJ8WzfRQpGoEdFPX9U88gW8iL1gxS4xGPg/DVpFI4C/Nqc7zjviEsBejUsN05eJc4j7+93Ycj9q5xaN3MSimybVJgqCjfzefiF1xtB68oJQtgh/AVOn6ZD7NW3sIlU9xt2djuSczpCcMxFNXp4kYfO940E1kekoANfuKXYxiZGmOGwienvWUwvFKwxaZwvTxh+4PHAH+sWqRimz5ohaMvBqIegxB1dqdaxa3rqxAkwtc5cyfKYA2L6kYYFsPaUqg2dUch3scph/v2CWTChdKA4jdXCL/U2F1/IFOg7q3IXbqlmg9Cm+k2f3QkTra3IQcv+CST1va76/ZX5iMicLp4sxtlvtm0N45AKCnfollAyKEj02kdFGJLM6ggrW8ll+2ppdcGnKN7iyggsrk0r3q6FgxgepO3lUR9AVQ/7ljKXYRP9zZ5lxKThxOZVJxzUo8W0U47vRv1sJOLWEUCV1rjRQqXKdCF3JDsH8R6KIiRtPzvHJ6yklIQsfQM369Cb6D8Sqgs32BK18hhuNBzaJT0bOUvvjXP3O5HRsIXmSsGpAZ/BSbzvdryaII0CaldGbShryrixMj6M0Rv7GQXs6GJvgHev2kSJNYNLJfPU1K5L7DRq+CJfw7fDHm1T7LcmWFUCDTHDwIZaoUTHDj1kG0i1MUjjB0/WTvnFSHTeJR0vruTvWqpgi1IBofd9Gih3a35vR/qlukf9Kc4RBy2fUebUR5GlJazOOvLjWwlqvN4iYw1xubdej2jw+7Ac5xjZzFa9xd/6VhKmKqzDmyqs8CNCkn6bMV4eONgUJcC859aob3sxRaKPlgpbq1IxaEWxU8+C8Q7NK37hLk3Tinj+vvJySZcLw/6Ak/PcIPM/IRbSlCE2kRYukkdr/gJIL9MZwbZPDRpVnlzK9k46VLQJFklMQ5G3O5nQvM5xReFusdYkpE6S9Zgy0z26Bi0d5fKcn6R48DBQhx2uLdgiM1FIlDvW8R/UI60tDE7Xmqp6m/rm1IC08qZ682Ol0hK4SvlOtfjWHzYp8Elio4Bdi7JFQco6ih76uIaqMJsfrySiJfB5pd/qav4ULIfLQbO33+zrpW4yTmLtVj7ZqfPaPXjI7I9h2J1zSYwnUV/Cj6h1ahAU/VhyonGaqFp6ngWAmSu7L+BFxpjrvHPmlMQ7/kSfBYFrniJNV4wr/pJSEBDXFgnYu6DUL5m1T2KE8BlvJmxB0coLpzYurx8SZvluPltaM/p2VFnrne1neoJRe1Oylw1M7N9thklaDZ5eZzBWXhHm0aIO0DFvqgpsvCUmXWSzCownvGSwWkqpGbCb2BbiEf5ePRpNvXyGk5qRJ33Wulalf7FF0i24WmYfXvRyUyvi/f0KZvdhs7Zj5cqr79U7a3y/EHuK2Zz7z8dgaj8Bap/3PaZM73G+UpIZRuCK+7ebqg6QvLB0Cer8Wr2KIOzFbQheD9Jbhgo7SE0yN2pUyzYSuiyBUnKxfgXhFkAGy7BXDaobUAk936rWqJKGwbzcor9P0Av/aYET9VkQxQ2+LFlLIX2GgusAF9HjqMfFddt+2SCTWor+syyTp0zTDmyCexRH03P18+AvqLaf11mMz6R/ZSihWZHEMi8wKYsZiex62TD7Bb4c2nHxEL5KrhnQFiUfeaZJN7jHTp24Dk6spWWtELe27l4qqJ5YHTWyJE6LfrAJi22SuKCjTavlFye9/77eRDS3x9khforFk4jpOHlNjn69axD5asbrj3gZ8DlMBXSmuGMPRPed6ZG0XLpeocUxG5tm/geE74NW6yfYuSYEVI5q8np6hdGrDaVU+CIf19XMfTpmCE1upZpBEGK+cMQNhsRPefqRx7Pxv4x2jHccCG3zogjcjdcrXeznZbCSnD4TYd4UKpeC1Wh0z+e0rHdTXaVwdzCZXbiH5HrjD5CD3CRlEZrKYNEOYt4FPz7BJ9feyjX2FAzEJxkmaBfPhhEkLbgVcznwNIQh4rLWAX9NlO3wnCS+h7zHQvK/f1G+Xu1GVMR9Evu4BUAshS/8b/UihkeudEs9wN+dIG+IF7kPMf0kqKQ3mLqov1N6zjehN+keaYgoNes8mvnAOpXDPj97skWCOGTT1mfPmwjw4qB8335CyNvqeA24VEaQ5YN9jLS192Vw+dpSkNL3+lGxcfG9iJcaoMiX4c2/ucjkE8KRmswm2AGblsAtimhV+lt8WFffkk2JGKvr6PGD0PhfNZ8/kzqB1PiCHJxVCfaAuGIvAtIX9HZ3cn3RjuaCqxZHYQAjx4UibKd2+Z7HGaarQdgNmXaBaFysgQYTNvjCIPHA1mXHVGGq5Ig3ASVtKR67X4DrGIcMBRRodY3SFNCgwtArGdRt+d2rpmM7BswWieJJvtJ3kgxuNjqE9ekpuIuRU66AJcZTDBv4RfOehrMeja1iftvouuS1WgxX8jXDPEYGEY4yci8KhlTI8Xrhqdyyvw8SJxCti3KLf8bGEV9jTlJ1CxaX/WaaRmDtKy/zfN1vlXkEn28088IbK81leKU+VgebDU/473ntHhAjp7A31wqkxGI6zC+g1twsSb5H5S4+OQOymXgbfj0NHfR0EFq6vvUIaUfVuwDxPs1DlZ/egBFzHc9NSnrCH5BaCzmH+OM7Igfn25zMwBIh9yhh/zqgYOJRI8mPIjl/zLR9xSrRuAZRGXqkmzhDYlfqXUijxBT8r4aI8dk7F/w3mFVe05YI2P7EV4CiXSHvZ4RNz0HqS0+oBtLIrF/AbPxBY23CHH2DhKpS1A4KMhYbGLh1fSaV36mNPaOjHKLqzJjQzAjhEUAHo610AVSrNg06U+Xlo3kQoC4aW5PLphaUYYQCKpRpRcCE2z3xpUA+k5e4DTb5uCpKRwSco6g2mImUmxdohNv8hA0m/5brMAQ+ylDe20/7xKKPkfLoes01/Gaaa3lPK4ybMSWc0+ixb51zYiwwmrXXLs0v7bmZDLl6um5yUAqISnrGihb82YCsAkut4Wg3DJwkps2k+OeKJf9V4WiHPIx80KWX4cPQls5wV8bviyEJ2nbeyuK7kxphEaC6Y0LJWupKo7mpO2EeQ4ICOUxoQeUMSTWqU8AaregUtFQnkaz0CdVcqkYwcff9IdlwaRJIp18sj35nLfWkMZ/RODto1ojetJRK/RLRDq0HTZEzAq60lphr6YHY0KSdTJvAe3h/MOb66VZnRgU81RqUpEzVP82y3CM0GnqopJIycbZsgt/e7isQ1zD6dG77FG76YSbL+qAMET4HPkvuJ2+a8bnmp4IsW6xIUvQPZ9I1/VP8eCDjx+jnY+vHcsUwAkuY0yVgevCct/UxXWyMTW3e1dYP8PGOrk9ZJD4Qxwh3T4pMJAEtt5KMmiRfL7y+h4oxTdcdPU8c47Vu6Xdxhwfq7fZT1HDCCuOMeP9w2ua6a/C1IWSnx5wJ6GsO4Tu2zZ8F8SL1Upj4PYy0F9oBtuJnZp06uwnlPaGZd5MDcHwaEXAfcK0vuNHizt2Qsq/gf6K8CLTqIo/z6XOzk7apmOaBp/9qKjL3NPnWILq7/6IL6CqnFu49b4j/86TEHqHE//fuK74IXdfA9IKoWwBm/VITKin16nIsfBB0Ue+HJ+P02Zep0Nd9gcax+l1FdKIL8y/dn4QfUfUafhEAcF8jnS+75Vqnt2q8fgZ0cmUZ8Bl3eCfy5b5/Zzh7BW8bOdY50ut66NnuWKeulVaYeqHT5ab4gaRbZipyxO1ub7vgnkRaId3vy6u5agbqTiZ4CSckhPP8RQVwctVGSzwIkswv+krI3XSwC3qffJe9oWG3kYoRQfMmOPEYuPOpDP+kwJ8/lilkSFkLLe4iuq2TD8g8IVba/gArL4AFDHrOXF8nFY9l3K439dOM9uRAsMVkRkVk+zsdavMle8/bLO27xvDUahRqSoFw45hHXeOFQ8LL0l0riOkxsH7PIGrnQBH4+x4OoT8qKTe2IjgaL/CnweVlD97iWBubd0jQ1D2S9JzqvxeK6KzAP6LP6orddtzBJMdoA1eClpmw9TB6BOi1qR43+v4fntwNNMqBveVBg1tj7SDVrDJNRDTP2cbfCrorV2qbB2Dh8qDuR1QrOq9rMA6JVHXfqQZqCQficZ5eYPktRzKbf2B+mSgXmYihza5L7YvTexHEIB8HxgBohqDWbhNoG3X36PD/cM87PjrYASQfzg1ujpYUCUykzZ8YhTgK72RAEswwX/wGqYr+tzmVqCpZIUQkjtjsPsXiU9xDiP6NNAK//5o8/lrG57fDOluvhwzqGS5vbVuxSskJtLNUOg6W0VNwqpIZwnf/03afITk3buDqUZMvJPwLAedtOSqzxYhqV0+ad5Aq2fOFtWA4oXRhcGkGHxz4U9shrpyJ+ba5R5lZTYcPLJt+m4XTLvGk0gOpZJ9Crpfpz/7sLsX7UXUvw10rp5uLTu7r7NgNpXiMO1UMkRZDmYQugqkB0QO5cWiBaDuhUQEiAWSjcPCGmJTRlJgjkWGUQBIV8tne3XoHkzCKv1hqllms/jnxQGkHL8aFIvOLzWh5fOcUP3Nh1fQJwqEE8bizazdMPcMiCTsWkw/qvuhNpKv1GxeZZhUnp5sGgZSjAyHRzYESR5xl9eWKit5pON7moTCsoZIlegmD0TRxU8oiULmY0wHBOcr1FqZLY6QaoBWR7vZI7Yw61syv2uE3GAQCC6ZLMO4MyIEjIC97eDrRRuYASRyx6UPD3f8MG3RLxNPTFAaHA53YVliwvNp+Tf002G/CKl0I+8Yk4LdG6WzaTGVJvUsUVH5+xfy91T6K30NSXaAyV/qkh8feeseTZSc4ZbwWL0WU5QrWmZQz0olfc2JVrUm13NoHYTla99p/slvvLh8UfkwzTcDwA1gBUAkWuo7hXM+fZuR6ZYHZUmrTSuq8BntRL4WkqskpaWCIFoMUyeKzsFg9cJQcLMhuKUG5Ul43LnsfRWbtb4+B0V6F3LB36+k+kRPycqGS8cwB8nvqZiVDB6YTcre502zI+ebrEaHMd7KUPyQv1IexKs77r0HVsPpuLZ/7hiC+4MKFQUx7s0TL7UjtiQ89IDwBR4g5M6No0H9g+NDiyFilWsoqmKW3p5p4Ub7WPkjkr+/fsLZRT2h+85Uvzo/DgDTn/qTKyOA/Fi1yZH1prFhlSYcxxCNnItvNIByDebGZswRkz0jfv9QQkUSTeV8AR2c8TzhV8sVxAH601TIp0rAmS1JDJUGycaBoEUoPuAMzR7inJ3jBgjNZ7QG4kJHTqe3ekt7hCl/Wi/U7x8UDzjgaXtkmHkoUO4noxbfzgycSfGaGBromNK0MoO5UqOOWA3KbYBT/Fh4+OD7H2X58/FAMzNR6r9VKEnUuT5JaBs5r97oKQReA9vK+M3x0J6pkr9x3AWnSAKgLEA/1XehAfB3kwuxiWyEJUKO7MQNX/mnGWVxnhnRZzvigktMCf9rVRgPCehEAZgjY9Y85a7/8RXsyNX0kgwTpddivH1wUjMUIF5AAB2Vt5ZQj8TLxRX+YrokrCU5UQJhLeky91/1KHQnlqoiRY47IhxYaKR/5nPcVB7PaF5OmtNY951EV533uZZpr01ZrcxLO2DE44dCG/Fd7ZD8FT6mtQ9aY9BjFT35qCVAKxo0XcO1hIVq8I+czowR2q+Ydd8i9u4KB4M+9uSTQZ9zlcsbtWI9psmFsJLRDzkVgwx+DPhGmx8hEeaZrh9lrD6wlozigy0KbX0JIez8ZQ5beujN/rWnWEwzC7mvcVurd0ehB/AGEPIOoRN7wq7qo7XdUi1Iigf3v1vggJM/I2a5V+PSLG6ZfhfOUR0gEAFCXakCt7lTFSocPubXXbey0UYQQ4LsAMG3Zh9gK0S4P4ROyyJrDZ8Tiewb4ZCkPpVztiffDm2jrM7kgLKnAVs9uB2qbCiVNFVyMQ8VIAVYj5UqA3PJiuQXmjtwhxfjoBz3xk9ux46esx6MGaKOfIg4diQNXcQ97Jc4exNqSbYMzRZqVAXgUYZbUqVaPwHs7xr+0CFVVycbi2ZvRkhitgpedLsP56qpTj/NcDOsIoFXIU7WGZVSFGj/ci40fqtBtTN1Osw09x3F0n5N55qmsIOQXgEVsJIFXVNklMWPKQmqFh0A9+tfbjVP1Hv+a1acE86/5pUzZCqcYR19/tdNjKRoNND2gnzz9j8CoezzQJFUzyLQ2Rj3K86jRl2SoUFjt/MlNJKjVBXvRkG2YY3aycuNcyo+FitUUhAZliHoFLyebGRPOxKt79a/8YXFvtot6E5JEPsiOnqV+Wa4LPzB31Z+YQMXpEuAxUniiBZBwLCEZAuEj2+EAMZ5L6SnsNvHy7Af255YF934V6w18um1hE8T7xG38heJblPyEAwsQSe7AIjmOMAx5k/Lsa2T35rtm1yuMl0sDcz4Q1gZ0qnQVWLq2i86p4UwVO5QoVjunkZNvfegjDGinWwtYN/bYkU80sZuPa/1HBhbU2E8um1YQLvzskF5L+0Bluf7EYw/N8tWl510jDTUHZStnK54SUK2iWvL0rKSY7e+KvQZBVzn6Rq4lfpimqxeKl5XNiCavGYCTkUQb3bH6qqYIUxqGb7wOapgb46+3MXo97ILtWPw102HLTIFTAWslCq1hi/cUAqTz0Zj1h1kNed/6O7eYH+11l2/cWhdYyO1ilANEmgxt+l2F9JNlYUNEgwI9gMV5jKAqhrxSyA4aGfTuHZ29eNjPGkRE68zXfkkxBP0QJ6o0z7l7yvaQUuLRGzW9AyehNoVYZfTEPjzl8aH2YoeozzlSgB3yYLD1zU0exK+Un13dBFnJs6mmAAAoJbEWHGUSLd0PXw2vvHNSmnRbx6voUYfw+k3MGom0qmHUJkJk+6r2/NTThjjOAwyPZnYs+RhK4tzDfPX/N1lXuWw3/TL+oqCOc3s46D6AkroD8lNhkcxWFm1gRNyTc3qcl56u/DOUHVOlNOaZGZxoBw3DQ77MKefUFuYpN7PJajhUabizBvuwKcCXc1YUx5XK+7CJBqzC3DYjPvEXN9yO6ZZV7Z6+jXhlMLrjHmitgBmBahC28QcQW1vokx/HqdAQPA7SXq0zgWuDWb+IPS37POT8+NcBFxi481C9nHGuBD/tJtBisnKRwu1Ntzp9pzwFUxbHruoZWiYgxGteSTlFZCj1zWpPmCExzRhk8S5/y4+/nz/bo0tFqW7utph7ud91amOv8kmu5koxN7uDuwg+nSZ7nKMnnzI/c1BkeU4wyKk76v3Y/8Bawv/9R7xd3zbcXyi4LIiRirldYnQFrpLWQmV4DmX9u6fBAAAAABI4nL2EjZe7bIbbJrOGTkHBqA1vY44WcQ2GBgf3J9b45zKlC++Kbujxidj6r5lLihKgWQdvAHgk/sRxeOAgP0Jy3nvJcTt23jEDjDpyednKtADAM//HjL2e+mBl/iZZ//m3//5J3zVHmkHQ5qGKGIvdfTH+clZs92icdqAAAAAAAA=";
function GuestLoginSheet({ open, onLogin, onClose }: { open: boolean; onLogin: () => void; onClose: () => void }) {
  if (!open) return null;
  const Leaf = ({ flip }: { flip?: boolean }) => (
    <svg viewBox="0 0 16 28" className="w-3.5 h-6" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <defs><linearGradient id="glg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F5B73B" /><stop offset="1" stopColor="#F0960E" /></linearGradient></defs>
      <path d="M8 2c4 3 5 8 1 11-3 2-3 5 1 7" stroke="url(#glg)" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="10" cy="25" r="2.6" fill="#F0960E" />
    </svg>
  );
  return (
    <div className="fixed inset-0 z-[90] flex justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60 animate-in fade-in duration-200" onClick={onClose} />
      <div className="relative mt-auto w-full max-w-md animate-in slide-in-from-bottom duration-300">
        <img src={GUEST_GIFT_IMG} alt="" draggable={false} className="absolute left-1/2 -translate-x-1/2 -top-[92px] w-[170px] h-[170px] object-contain pointer-events-none select-none drop-shadow-[0_8px_18px_rgba(255,60,90,0.35)]" />
        <div className="rounded-t-[26px] pt-[96px] pb-7 px-6 text-center" style={{ background: "linear-gradient(180deg,#222121 0%,#222121 26%,#1A1918 52%)" }}>
          <div className="flex items-center justify-center gap-2.5">
            <Leaf />
            <h2 className="text-[21px] font-black text-[#F5F3F0] tracking-wide">Event Rewards</h2>
            <Leaf flip />
          </div>
          <p className="mt-5 text-[14px] leading-[1.6] text-[#F5F3F0]/90">
            Log in to join <span className="text-[#F08C1A] font-bold">Event Rewards</span> and unlock all <b className="font-black">8</b> exclusive rewards
          </p>
          <button onClick={onLogin} className="mt-9 w-full max-w-[320px] h-[46px] rounded-full font-black text-[16px] text-[#FFFFFF] active:scale-95 transition" style={{ background: "linear-gradient(90deg,#F0960E 0%,#F5B73B 100%)" }}>
            Log in now to participate
          </button>
          <button onClick={onClose} className="mt-5 block mx-auto text-[14px] text-[#F5F3F0]/85 active:opacity-70">
            Not logging in now, continue browsing
          </button>
        </div>
      </div>
    </div>
  );
}

function AuthScreen({ onAuth, onBack, onMode, initialMode = "login" }: { onAuth: (u: { phone: string; balance: number; vip: number; uid?: string; isNew?: boolean }) => void; onBack?: () => void; onMode?: (m: "login" | "register") => void; initialMode?: "login" | "register" }) {
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [invite, setInvite] = useState("");
  const [remember, setRemember] = useState(true);
  const [agree, setAgree] = useState(true);
  const [error, setError] = useState("");
  const [showCaptcha, setShowCaptcha] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const r = JSON.parse(localStorage.getItem(REMEMBER_KEY) || "null");
      if (r?.phone) { setPhone(String(r.phone).replace(/^0/, "")); setPassword(r.password || ""); setRemember(true); }
    } catch {}
    // invite links look like site.com/#/register?invitationCode=123456 (old ?invitationCode= links still work)
    const hashQuery = window.location.hash.includes("?") ? window.location.hash.slice(window.location.hash.indexOf("?") + 1) : "";
    const pick = (q: string) => { const u = new URLSearchParams(q); return u.get("invitationCode") || u.get("invite") || u.get("code"); };
    const code = pick(hashQuery) || pick(window.location.search);
    const digits = (code || "").replace(/\D/g, "");
    if (digits || window.location.hash.startsWith("#/register") || window.location.pathname === "/register") { if (digits) setInvite(digits); setMode("register"); onMode?.("register"); }
  }, []);

  const switchMode = (m: "login" | "register") => {
    setMode(m); setError(""); setConfirm("");
    onMode?.(m);
    if (m === "register") setPassword("");
  };

  const validate = (): string | null => {
    if (!/^3\d{9}$/.test(phone)) return "Phone number must start with 3 and be exactly 10 digits (e.g. 3001234567)";
    if (password.length < 6 || password.length > 16) return "Password must be 6 to 16 characters";
    if (mode === "register") {
      if (password !== confirm) return "The two passwords do not match";
      if (!agree) return "Please agree to the Privacy Agreement";
    }
    return null;
  };

  const submit = () => {
    const err = validate();
    setError(err || "");
    if (!err) setShowCaptcha(true);
  };

  const finish = async () => {
    setShowCaptcha(false);
    const ph = normalizePhone(phone);
    if (!ph) {
      setError("Please enter a valid phone number");
      return;
    }
    setLoading(true);
    const started = Date.now();
    // accounts live on the server: one account per phone number, checked there
    const r = mode === "register" ? await SW.register(ph, password, invite.trim()) : await SW.login(ph, password);
    await new Promise((res) => setTimeout(res, Math.max(0, randomLoadMs() - (Date.now() - started))));
    setLoading(false);
    if (!r.ok || !r.player) {
      setError(r.message || "Something went wrong. Please try again.");
      return;
    }
    if (remember) localStorage.setItem(REMEMBER_KEY, JSON.stringify({ phone: ph, password }));
    else localStorage.removeItem(REMEMBER_KEY);
    const pl = r.player as ServerPlayer;
    onAuth({ phone: pl.phone, balance: Number(pl.balance) || 0, vip: Number(pl.vip) || 0, uid: pl.uid, isNew: mode === "register" });
  };

  const isLogin = mode === "login";
  const ready = /^3\d{9}$/.test(phone) && password.length >= 6 && (isLogin || (confirm.length >= 6 && agree));

  return (
    <div className="min-h-screen w-full bg-[#2B2A28]">
      <div className="relative mx-auto w-full max-w-[400px] min-h-screen text-[#F5F3F0] antialiased" style={{ backgroundColor: "#1A1918", fontFamily: COCO_FONT }}>
        {loading && <PageLoader />}
        {showCaptcha && <SlideCaptcha onSuccess={finish} onClose={() => setShowCaptcha(false)} />}

        {/* Gold header: back, logo, then the page title */}
        <div className="relative text-white" style={{ background: "linear-gradient(90deg,#F5B73B 0%,#F0960E 100%)" }}>
          <div className="relative h-[49px] flex items-center justify-center">
            {onBack && (
              <button onClick={onBack} className="absolute left-[14px] top-1/2 -translate-y-1/2 p-1" aria-label="Back">
                <ChevronLeftIcon className="w-[24px] h-[24px] text-white" strokeWidth={2} />
              </button>
            )}
            <div className="flex items-center gap-1.5">
              <img src="/logo-92flash.png" alt="" className="h-[30px] w-[30px] object-contain drop-shadow" />
              <span className="text-[21px] font-extrabold italic tracking-wide" style={{ color: "#fff6dc", textShadow: "0 1px 0 #F5B73B, 0 2px 4px rgba(90,50,10,.45)" }}>Star Club</span>
            </div>
          </div>
          <div className="px-[21px] pt-[18px] pb-[40px]">
            <h1 className="text-[17px] font-bold leading-[1.2]">{isLogin ? "Log in" : "Register"}</h1>
            <p className="mt-[16px] text-[11.7px] leading-[1.4] text-white/95">
              {isLogin ? <>Please log in with your phone number<br />If you forget your password, please contact customer service</> : "Please register by phone number"}
            </p>
          </div>
        </div>

        {/* Tab */}
        <div className="px-[21px]">
          <div className="flex flex-col items-center pt-[10px] pb-[9px] border-b-[2px] border-[#F0960E]">
            <CocoIcon kind="phone" />
            <span className="mt-[9px] text-[15px] font-bold text-[#F0960E]">{isLogin ? "Phone Number" : "Register your phone"}</span>
          </div>
        </div>

        <div className="px-[21px] pt-[32px] pb-[110px]">
          <div className="space-y-[29px]">
            <AuthField
              icon={<CocoIcon kind="phone" />}
              label="Phone number"
              hint={!isLogin ? <p className="mt-[8px] -mb-[12px] text-[11.7px] leading-[1.35] text-[#F0960E]">The phone number cannot start with 0 when registering!<br />Example: 3001234567</p> : undefined}
            >
              <PhoneInput value={phone} onChange={setPhone} />
            </AuthField>

            <AuthField icon={<CocoIcon kind="lock" />} label={isLogin ? "Password" : "Set password"}>
              <PasswordInput value={password} onChange={setPassword} placeholder={isLogin ? "Password" : "Set password"} />
            </AuthField>

            {!isLogin && (
              <>
                <AuthField icon={<CocoIcon kind="lock" />} label="Confirm password">
                  <PasswordInput value={confirm} onChange={setConfirm} placeholder="Confirm password" />
                </AuthField>
                <AuthField icon={<CocoIcon kind="invite" />} label="Invite code">
                  <input
                    value={invite}
                    onChange={(e) => setInvite(e.target.value.replace(/\D/g, "").slice(0, 11))}
                    placeholder="Optional"
                    className={`w-full ${COCO_INPUT}`}
                  />
                </AuthField>
              </>
            )}
          </div>

          {/* Remember / agree */}
          {isLogin ? (
            <div className="mt-[24px] flex items-center justify-between">
              <button type="button" onClick={() => setRemember((r) => !r)} className="flex items-center gap-[10px] text-[12.5px] text-[#A8A5A1]">
                <span className={`w-[20px] h-[20px] rounded-full flex items-center justify-center ${remember ? "bg-[#F0960E]" : "border border-[#c4c8d3]"}`}>
                  {remember && <Check className="w-3 h-3 text-white" strokeWidth={4} />}
                </span>
                Remember password
              </button>
              <button type="button" onClick={() => setError("Please contact customer service to reset your password")} className="text-[13px] text-[#F0960E]">
                Forgot password?
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setAgree((a) => !a)} className="mt-[26px] flex items-center gap-[10px] text-[12.5px] text-[#A8A5A1]">
              <span className={`w-[20px] h-[20px] rounded-full flex items-center justify-center ${agree ? "bg-[#F0960E]" : "border border-[#c4c8d3]"}`}>
                {agree && <Check className="w-3 h-3 text-white" strokeWidth={4} />}
              </span>
              I have read and agree <span className="text-[#e8564d]">【Privacy Agreement】</span>
            </button>
          )}

          {error && (
            <div className="mt-4 px-3 py-2 rounded-[8px] bg-[#e8564d]/10 text-[12px] text-[#d23838]">{error}</div>
          )}

          <div className="mt-[34px] flex flex-col items-center gap-[19px]">
            <button
              onClick={submit}
              className="w-[77%] h-[43px] rounded-full text-[19px] font-bold tracking-[0.2em] active:opacity-80 transition-opacity"
              style={ready ? { background: "linear-gradient(90deg,#F5B73B,#F0960E)", color: "#fff" } : { background: "#ccd0de", color: "#A8A5A1" }}
            >
              {isLogin ? "Log in" : "Register"}
            </button>
            <button
              onClick={() => switchMode(isLogin ? "register" : "login")}
              className="w-[77%] h-[43px] rounded-full border border-[#F0960E] text-[#F0960E] active:opacity-80 transition"
            >
              {isLogin ? <span className="text-[19px] font-bold tracking-[0.2em]">Register</span> : <><span className="text-[13px] tracking-[0.2em] text-[#A8A5A1]">I have an account</span> <span className="ml-2 text-[17px] font-bold tracking-[0.15em]">Login</span></>}
            </button>
          </div>
        </div>

        {/* Floating customer service */}
        <button
          type="button"
          onClick={() => setError("Customer service: available 24/7 inside the app after login")}
          className="fixed z-20 bottom-[120px] w-[60px] h-[60px] rounded-full flex items-center justify-center shadow-[0_4px_12px_rgba(240,150,14,.35)]"
          style={{ right: "max(14px, calc(50vw - 186px))", background: "radial-gradient(circle at 35% 30%,#FFE7A3,#F5B73B 55%,#F0960E)" }}
          aria-label="Customer service"
        >
          <span className="w-[42px] h-[42px] rounded-full bg-white/95 flex items-center justify-center"><Headphones className="w-6 h-6 text-[#F0960E]" strokeWidth={2.2} /></span>
        </button>
      </div>
    </div>
  );
}

// ============================================================== //
// ACCOUNT PAGES: shared storage helpers                           //
// ============================================================== //
type LedgerEntry = { id: string; type: string; amount: number; time: string; detail: string };
type BetRecord = { id: string; gameId: string; game: string; category: string; amount: number; win: number; status: "Pending" | "Won" | "Lost"; time: string };
type UserMsg = { id: string; title: string; content: string; time: string; read: boolean };
type Coupon = TopUpCoupon;
type GiftClaim = { code: string; amount: number; time: string };

// Gift codes users can redeem once per account. Edit these to add your own codes.
const GIFT_CODES: Record<string, number> = {
  WINZO100: 100,
  WELCOME500: 500,
  LUCKY88: 88,
  VIP2026: 2026,
};

const nowStamp = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};
const genId = (prefix: string) => `${prefix}${Date.now()}${Math.floor(1000 + Math.random() * 9000)}`;
const curPhone = (): string => {
  try { return JSON.parse(localStorage.getItem("winzo_user") || "null")?.phone || "guest"; } catch { return "guest"; }
};
function readList<T>(key: string): T[] {
  try { return JSON.parse(localStorage.getItem(`${key}_${curPhone()}`) || "[]"); } catch { return []; }
}
function writeList<T>(key: string, list: T[]) {
  localStorage.setItem(`${key}_${curPhone()}`, JSON.stringify(list));
}
function addLedger(type: string, amount: number, detail: string) {
  writeList<LedgerEntry>("winzo_ledger", [{ id: genId("TR"), type, amount, time: nowStamp(), detail }, ...readList<LedgerEntry>("winzo_ledger")]);
}
function addMsg(title: string, content: string) {
  writeList<UserMsg>("winzo_msgs", [{ id: genId("M"), title, content, time: nowStamp(), read: false }, ...readList<UserMsg>("winzo_msgs")]);
}
const ALL_GAME_LISTS: Record<string, GameItem[]> = {
  lottery: LOTTERY_GAMES,
  original: ORIGINAL_GAMES,
  slots: SLOT_GAMES,
  fishing: FISHING_GAMES,
  casino: CASINO_GAMES,
  pvc: PVC_GAMES,
  sports: [],
};
const STAT_CATEGORIES = CATEGORIES.filter((c) => c.id !== "popular");
function categoryOf(game: GameItem): string {
  if (/wingo|win go|lottery|k3|5d/i.test(game.id + game.title)) return "lottery";
  for (const [cat, list] of Object.entries(ALL_GAME_LISTS)) if (list.some((g) => g.id === game.id)) return cat;
  for (const [cat, list] of Object.entries(ALL_GAME_LISTS)) if (list.some((g) => g.title === game.title)) return cat;
  return "original";
}
function addBet(game: GameItem, amount: number, meta?: { round?: string; pick?: string }): string {
  const id = genId("BT");
  // the server takes the stake, counts wager and checks cross / double bets
  SW.placeBet(id, game.id, amount, meta?.round || "", meta?.pick || "");
  const rec: BetRecord = { id, gameId: game.id, game: game.title, category: categoryOf(game), amount, win: 0, status: "Pending", time: nowStamp() };
  writeList<BetRecord>("winzo_bets", [rec, ...readList<BetRecord>("winzo_bets")]);
  addLedger("Bet", -amount, `${game.title} bet`);
  return id;
}
function settleBet(id: string, won: boolean, win: number) {
  SW.settleBet(id, won ? win : 0);
  const list = readList<BetRecord>("winzo_bets");
  const b = list.find((x) => x.id === id);
  if (!b || b.status !== "Pending") return;
  b.status = won ? "Won" : "Lost";
  b.win = won ? win : 0;
  writeList("winzo_bets", list);
  if (won) addLedger("Win", win, `${b.game} win`);
}
function ensureSeeded() {
  if (readList<UserMsg>("winzo_msgs").length === 0) {
    writeList<UserMsg>("winzo_msgs", [{ id: genId("M"), title: "Welcome to Star Club", content: "Your account is ready. Make your first deposit to get an exclusive first recharge bonus, and check My Top-up Coupons for extra rewards.", time: nowStamp(), read: false }]);
  }
  // no top-up coupons for now: start every account empty and clear any old demo coupons once
  if (!localStorage.getItem(`winzo_coupons_cleared_${curPhone()}`)) {
    writeList<Coupon>("winzo_coupons", []);
    localStorage.setItem(`winzo_coupons_cleared_${curPhone()}`, "1");
  }
}

// ============================================================== //
// ACCOUNT PAGES: shared UI                                        //
// ============================================================== //
const AC = { card: "#222121", card2: "#2B2A28", border: "rgba(240,150,14,0.18)" };
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const p2 = (n: number) => String(n).padStart(2, "0");
const ymdOf = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const fmtMoney = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function useBusyLoader() {
  const [busy, setBusy] = useState(false);
  const run = (fn: () => void) => {
    if (busy) return;
    fn(); // instant: loaders only run on login / logout / register
  };
  return [busy, run] as const;
}

function SubPage({ title, onClose, busy, children }: { title: string; onClose: () => void; busy?: boolean; children: React.ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/85">
      <div className="relative w-full max-w-md h-full flex flex-col bg-[#1A1918] text-[#F5F3F0]">
        <div className="h-12 flex items-center justify-center border-b flex-shrink-0" style={{ background: "linear-gradient(90deg, #222121 0%, #222121 50%, #222121 100%)", borderColor: AC.border }}>
          <button onClick={onClose} className="absolute left-2 w-9 h-9 flex items-center justify-center text-[#F5F3F0]" aria-label="Back">
            <ChevronRight className="w-5 h-5 rotate-180" />
          </button>
          <h2 className="text-[15px] font-black text-[#F5F3F0]">{title}</h2>
        </div>
        {children}
        {busy && <PageLoader />}
      </div>
    </div>
  );
}

function EmptyState({ text = "No data" }: { text?: string }) {
  return (
    <div className="py-14 rounded-2xl border text-center" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
      <Receipt className="w-10 h-10 mx-auto text-[#A06BFF]/50" />
      <div className="mt-2 text-[12px] text-[#A8A5A1]">{text}</div>
    </div>
  );
}

function SheetFrame({ title, onCancel, onConfirm, children }: { title: string; onCancel: () => void; onConfirm: () => void; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-end bg-black/60" onClick={onCancel}>
      <div className="rounded-t-3xl border-t pb-5 max-h-[75%] flex flex-col" style={{ backgroundColor: AC.card, borderColor: AC.border }} onClick={(e) => e.stopPropagation()}>
        <div className="h-12 px-4 flex items-center justify-between border-b border-white/[0.06] flex-shrink-0">
          <button onClick={onCancel} className="text-[14px] font-semibold text-[#A8A5A1]">Cancel</button>
          <span className="text-[14px] font-black text-[#F5F3F0]">{title}</span>
          <button onClick={onConfirm} className="text-[14px] font-black text-[#F08C1A]">Confirm</button>
        </div>
        <div className="overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function OptionSheet({ title, options, value, onConfirm, onCancel }: { title: string; options: string[]; value: string; onConfirm: (v: string) => void; onCancel: () => void }) {
  const [temp, setTemp] = useState(value);
  return (
    <SheetFrame title={title} onCancel={onCancel} onConfirm={() => onConfirm(temp)}>
      <div className="py-2">
        {options.map((o) => (
          <button key={o} onClick={() => setTemp(o)} className="w-full h-12 px-5 flex items-center justify-between">
            <span className={`text-[14px] ${temp === o ? "font-black text-[#F5F3F0]" : "font-medium text-[#A8A5A1]"}`}>{o}</span>
            {temp === o && <Check className="w-4 h-4 text-[#F08C1A]" strokeWidth={3} />}
          </button>
        ))}
      </div>
    </SheetFrame>
  );
}

function DateSheet({ value, onConfirm, onCancel, hasData }: { value: string | null; onConfirm: (v: string | null) => void; onCancel: () => void; hasData?: (ds: string) => boolean }) {
  const [temp, setTemp] = useState<string | null>(value);
  const [vm, setVm] = useState(() => { const d = value ? new Date(value + "T00:00:00") : new Date(); return { y: d.getFullYear(), m: d.getMonth() }; });
  const firstDay = new Date(vm.y, vm.m, 1).getDay();
  const days = new Date(vm.y, vm.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const shift = (n: number) => setVm(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const today = ymdOf(new Date());
  return (
    <SheetFrame title="Choose a date" onCancel={onCancel} onConfirm={() => onConfirm(temp)}>
      <div className="px-4 pt-3">
        <div className="flex items-center justify-between mb-3">
          <button onClick={() => shift(-1)} className="w-9 h-9 rounded-full bg-[#2B2A28] flex items-center justify-center text-[#F5F3F0]" aria-label="Previous month"><ChevronRight className="w-4 h-4 rotate-180" /></button>
          <span className="text-[15px] font-black text-[#F5F3F0]">{MONTH_NAMES[vm.m]} {vm.y}</span>
          <button onClick={() => shift(1)} className="w-9 h-9 rounded-full bg-[#2B2A28] flex items-center justify-center text-[#F5F3F0]" aria-label="Next month"><ChevronRight className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-7 text-center mb-1">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((w) => <span key={w} className="text-[11px] font-bold text-[#A8A5A1] py-1">{w}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-y-1 text-center">
          {cells.map((d, i) => {
            if (!d) return <span key={i} />;
            const ds = `${vm.y}-${p2(vm.m + 1)}-${p2(d)}`;
            const sel = temp === ds;
            return (
              <button key={i} onClick={() => setTemp(ds)} className="relative mx-auto w-10 h-10 rounded-full flex items-center justify-center">
                <span className={`w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-bold ${sel ? "text-[#FFFFFF]" : ds === today ? "text-[#F08C1A] border border-[#F0960E]/60" : "text-[#F5F3F0]"}`} style={sel ? { background: THEME.gradient } : undefined}>{d}</span>
                {hasData?.(ds) && !sel && <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-[#FFB300]" />}
              </button>
            );
          })}
        </div>
        <button onClick={() => setTemp(null)} className="mt-3 w-full h-10 rounded-xl border text-[13px] font-semibold text-[#A8A5A1]" style={{ borderColor: AC.border }}>Show all dates</button>
      </div>
    </SheetFrame>
  );
}

function FilterBar({ left, onLeft, date, onDate, onClearDate }: { left: string; onLeft: () => void; date: string | null; onDate: () => void; onClearDate: () => void }) {
  return (
    <div className="px-3 pt-3 grid grid-cols-2 gap-2 flex-shrink-0">
      <button onClick={onLeft} className="h-11 px-3.5 rounded-xl border flex items-center justify-between gap-2 min-w-0" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
        <span className="text-[13px] font-semibold text-[#F5F3F0] truncate">{left}</span>
        <ChevronDown className="w-4 h-4 text-[#A8A5A1] flex-shrink-0" />
      </button>
      <button onClick={onDate} className="h-11 px-3.5 rounded-xl border flex items-center justify-between" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
        <span className={`text-[13px] font-semibold ${date ? "text-[#F5F3F0]" : "text-[#A8A5A1]"}`}>{date || "Choose a date"}</span>
        {date ? <X onClick={(e) => { e.stopPropagation(); onClearDate(); }} className="w-4 h-4 text-[#A8A5A1]" /> : <Calendar className="w-4 h-4 text-[#A8A5A1]" />}
      </button>
    </div>
  );
}

function RecordCard({ color, label, right, children }: { color: string; label: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden p-3.5 pl-4 rounded-2xl border" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
      <span className="absolute left-0 top-0 bottom-0 w-1" style={{ background: color }} />
      <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
        <span className="px-3 py-1 rounded-lg text-[12px] font-bold text-[#F5F3F0]" style={{ background: color }}>{label}</span>
        {right}
      </div>
      <div className="pt-2.5 space-y-2 text-[12px]">{children}</div>
    </div>
  );
}
const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="flex justify-between items-center gap-3"><span className="text-[#A8A5A1]">{k}</span><span className="text-[#F5F3F0] text-right">{v}</span></div>
);

// ============================================================== //
// TRANSACTIONS                                                    //
// ============================================================== //
const TX_TYPES = ["All", "Deposit", "Withdraw", "Bet", "Win", "Gift", "Coupon bonus", "Turntable bonus"];
const txColor = (t: string) =>
  t === "Deposit" ? "linear-gradient(90deg,#17B15E,#0E8F49)" : t === "Withdraw" ? "linear-gradient(90deg,#3FA9F5,#2771E0)" : t === "Bet" ? "linear-gradient(90deg,#F2554F,#C62828)" : t === "Win" ? "linear-gradient(90deg,#FFC94A,#F08C00)" : "linear-gradient(90deg,#AB47BC,#7B1FA2)";

function TransactionsPage({ uid, onClose }: { uid: string; onClose: () => void }) {
  const [busy, load] = useBusyLoader();
  const [type, setType] = useState("All");
  const [date, setDate] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"type" | "date" | null>(null);
  const [all, setAll] = useState<LedgerEntry[]>([]);

  // every balance change is recorded on the server
  useEffect(() => SW.poll(() => {
    SW.myLedger().then((rows) => setAll(rows.map((r) => ({ id: String(r.id), type: r.type, amount: r.amount, time: stampOf(r.created_at), detail: r.detail }))));
  }, 8000), [uid]);

  const list = all.filter((t) => (type === "All" || t.type === type) && (!date || t.time.startsWith(date)));

  return (
    <SubPage title="Transaction" onClose={onClose} busy={busy}>
      <FilterBar left={type} onLeft={() => setSheet("type")} date={date} onDate={() => setSheet("date")} onClearDate={() => load(() => setDate(null))} />
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {list.length === 0 ? <EmptyState /> : list.map((t) => (
          <RecordCard key={t.id + t.time} color={txColor(t.type)} label={t.type} right={<span className={`text-[14px] font-black ${t.amount >= 0 ? "text-[#17B15E]" : "text-[#F2554F]"}`}>{t.amount >= 0 ? "+" : "-"}Rs {fmtMoney(Math.abs(t.amount))}</span>}>
            <Row k="Detail" v={t.detail} />
            <Row k="Time" v={t.time} />
            <Row k="Order number" v={<span className="font-mono text-[11px]">{t.id}</span>} />
          </RecordCard>
        ))}
      </div>
      {sheet === "type" && <OptionSheet title="Select type" options={TX_TYPES} value={type} onCancel={() => setSheet(null)} onConfirm={(v) => { setSheet(null); load(() => setType(v)); }} />}
      {sheet === "date" && <DateSheet value={date} hasData={(ds) => all.some((t) => t.time.startsWith(ds))} onCancel={() => setSheet(null)} onConfirm={(v) => { setSheet(null); load(() => setDate(v)); }} />}
    </SubPage>
  );
}

// ============================================================== //
// BET HISTORY (Game History)                                      //
// ============================================================== //
function CategoryTabs({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div className="px-3 pt-3 flex gap-2 overflow-x-auto no-scrollbar flex-shrink-0">
      {STAT_CATEGORIES.map((c) => {
        const active = value === c.id;
        return (
          <button key={c.id} onClick={() => onChange(c.id)} className="flex-shrink-0 w-[72px] h-[72px] rounded-xl flex flex-col items-center justify-center gap-1 border transition active:scale-95"
            style={active ? { background: THEME.gradient, borderColor: "transparent", boxShadow: "0 6px 16px rgba(240,150,14,0.35)" } : { backgroundColor: AC.card, borderColor: AC.border }}>
            <img src={c.img} alt="" className="w-9 h-9 object-contain" />
            <span className={`text-[11px] font-black ${active ? "text-[#FFFFFF]" : "text-[#D6D2CC]"}`}>{c.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function BetHistoryPage({ onClose }: { onClose: () => void }) {
  const [busy, load] = useBusyLoader();
  const [cat, setCat] = useState("lottery");
  const [game, setGame] = useState("All");
  const [date, setDate] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"game" | "date" | null>(null);
  const [bets, setBets] = useState<BetRecord[]>([]);
  useEffect(() => { setBets(readList<BetRecord>("winzo_bets")); }, []);

  const gameNames = ["All", ...Array.from(new Set([...(ALL_GAME_LISTS[cat] || []).map((g) => g.title), ...bets.filter((b) => b.category === cat).map((b) => b.game)]))];
  const list = bets.filter((b) => b.category === cat && (game === "All" || b.game === game) && (!date || b.time.startsWith(date)));
  const sColor = (s: string) => (s === "Won" ? "#17B15E" : s === "Lost" ? "#F2554F" : "#FFB300");

  return (
    <SubPage title="Bet history" onClose={onClose} busy={busy}>
      <CategoryTabs value={cat} onChange={(id) => { if (id !== cat) load(() => { setCat(id); setGame("All"); }); }} />
      <FilterBar left={game} onLeft={() => setSheet("game")} date={date} onDate={() => setSheet("date")} onClearDate={() => load(() => setDate(null))} />
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {list.length === 0 ? <EmptyState /> : list.map((b) => (
          <RecordCard key={b.id} color="linear-gradient(90deg,#F0960E,#F0960E)" label={b.game}
            right={<span className="px-2.5 py-1 rounded-full text-[12px] font-bold" style={{ color: sColor(b.status), background: `${sColor(b.status)}1F` }}>{b.status === "Won" ? "Succeed" : b.status === "Lost" ? "Failed" : "Pending"}</span>}>
            <Row k="Bet amount" v={<span className="font-black text-[#FFB300]">Rs {fmtMoney(b.amount)}</span>} />
            <Row k="Winning amount" v={<span className={b.win > 0 ? "font-black text-[#17B15E]" : ""}>Rs {fmtMoney(b.win)}</span>} />
            <Row k="Time" v={b.time} />
            <Row k="Order number" v={<span className="font-mono text-[11px]">{b.id}</span>} />
          </RecordCard>
        ))}
      </div>
      {sheet === "game" && <OptionSheet title="Select game" options={gameNames} value={game} onCancel={() => setSheet(null)} onConfirm={(v) => { setSheet(null); load(() => setGame(v)); }} />}
      {sheet === "date" && <DateSheet value={date} hasData={(ds) => bets.some((b) => b.category === cat && b.time.startsWith(ds))} onCancel={() => setSheet(null)} onConfirm={(v) => { setSheet(null); load(() => setDate(v)); }} />}
    </SubPage>
  );
}

// ============================================================== //
// GAME STATISTICS                                                 //
// ============================================================== //
function GameStatsPage({ onClose }: { onClose: () => void }) {
  const [busy, load] = useBusyLoader();
  const RANGES = ["Today", "Yesterday", "This week", "This month"] as const;
  const [range, setRange] = useState<(typeof RANGES)[number]>("Today");
  const [bets, setBets] = useState<BetRecord[]>([]);
  useEffect(() => { setBets(readList<BetRecord>("winzo_bets")); }, []);

  const inRange = (time: string) => {
    const d = new Date(time.replace(" ", "T"));
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (range === "Today") return d >= start;
    if (range === "Yesterday") { const y = new Date(start); y.setDate(y.getDate() - 1); return d >= y && d < start; }
    if (range === "This week") { const w = new Date(start); w.setDate(w.getDate() - w.getDay()); return d >= w; }
    return d >= new Date(now.getFullYear(), now.getMonth(), 1);
  };
  const filtered = bets.filter((b) => inRange(b.time));
  const total = filtered.reduce((a, b) => a + b.amount, 0);

  return (
    <SubPage title="Game statistics" onClose={onClose} busy={busy}>
      <div className="px-3 pt-3 grid grid-cols-4 gap-2 flex-shrink-0">
        {RANGES.map((r) => (
          <button key={r} onClick={() => { if (r !== range) load(() => setRange(r)); }} className="h-10 rounded-full text-[12px] font-bold border transition"
            style={range === r ? { background: THEME.gradient, color: "#FFFFFF", borderColor: "transparent" } : { backgroundColor: AC.card, color: "#D6D2CC", borderColor: AC.border }}>
            {r}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        <div className="rounded-2xl p-5 text-center border" style={{ background: "linear-gradient(135deg, rgba(240,150,14,0.18), rgba(245,183,59,0.12))", borderColor: AC.border }}>
          <div className="text-[26px] font-black text-[#FFDE30]">Rs {fmtMoney(total)}</div>
          <div className="mt-1 text-[12px] text-[#A8A5A1]">Total bet</div>
        </div>
        {STAT_CATEGORIES.map((c) => {
          const cb = filtered.filter((b) => b.category === c.id);
          const tb = cb.reduce((a, b) => a + b.amount, 0);
          const win = cb.reduce((a, b) => a + b.win, 0);
          return (
            <div key={c.id} className="rounded-2xl border p-3.5" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
              <div className="flex items-center gap-2 pb-2.5 border-b border-white/[0.06]">
                <img src={c.img} alt="" className="w-7 h-7 object-contain" />
                <span className="text-[14px] font-black text-[#F5F3F0]">{c.label}</span>
              </div>
              <div className="pt-2.5 space-y-2 text-[12px]">
                <div className="flex justify-between"><span className="flex items-center gap-2 text-[#A8A5A1]"><span className="w-1.5 h-1.5 rounded-full bg-[#F0960E]" />Total bet</span><span className="text-[#F5F3F0] font-bold">Rs {fmtMoney(tb)}</span></div>
                <div className="flex justify-between"><span className="flex items-center gap-2 text-[#A8A5A1]"><span className="w-1.5 h-1.5 rounded-full bg-[#F0960E]" />Number of bets</span><span className="text-[#F5F3F0] font-bold">{cb.length}</span></div>
                <div className="flex justify-between"><span className="flex items-center gap-2 text-[#A8A5A1]"><span className="w-1.5 h-1.5 rounded-full bg-[#F0960E]" />Winning amount</span><span className="text-[#FFB300] font-bold">Rs {fmtMoney(win)}</span></div>
              </div>
            </div>
          );
        })}
      </div>
    </SubPage>
  );
}

// ============================================================== //
// NOTIFICATIONS                                                   //
// ============================================================== //
const SITE_INFO: { title: string; content: string; time: string }[] = [
  { title: "Fast JazzCash & Easypaisa payments", content: "JazzCash and Easypaisa deposit and withdrawal channels are running 24/7 with 0% fee.", time: "2026-12-01 10:00:00" },
  { title: "First recharge bonus", content: "Get an exclusive bonus on your first deposit.", time: "2026-11-28 12:00:00" },
  { title: "Beware of fraud", content: "Star Club staff will never ask for your password or OTP. Only use the official deposit page for payments.", time: "2026-11-20 09:30:00" },
];


// ===== Beginner's Guide / About Us content (Star Club) =====
type DocBlock = string | { li: string; check?: boolean };
type DocContent = { title: string; intro: DocBlock[]; sections: { h: string; b: DocBlock[] }[] };
const GUIDE_DOC: DocContent = {
 "title": "Beginner's Guide",
 "intro": [
  "Welcome to Star Club! This guide walks you through everything you need to start playing: creating your account, adding funds, playing games and withdrawing your winnings."
 ],
 "sections": [
  {
   "h": "1. Register Your Account",
   "b": [
    {
     "li": "Tap Register and enter your phone number."
    },
    {
     "li": "Create a password and enter it again to confirm."
    },
    {
     "li": "Enter an invite code if you have one."
    },
    {
     "li": "Slide the puzzle piece into place to complete verification."
    },
    "Once registered you are signed in automatically. Tick Remember password on the login page to sign in faster next time."
   ]
  },
  {
   "h": "2. Make a Deposit",
   "b": [
    {
     "li": "Tap the balance or open Wallet, then choose Deposit."
    },
    {
     "li": "Select a payment method: Easypaisa, JazzCash or USDT."
    },
    {
     "li": "Pick or enter an amount and follow the on-screen payment steps."
    },
    {
     "li": "Submit your transaction details. Your balance updates once the deposit is confirmed."
    },
    "You can check the status of every deposit in Account → Deposit History."
   ]
  },
  {
   "h": "3. Choose a Game",
   "b": [
    "Browse games by category from the home page: Lottery, Slots, Casino, Fishing, Mini games and more.",
    {
     "li": "Tap a game to open it."
    },
    {
     "li": "Read the game rules before placing your first bet."
    },
    {
     "li": "Start with small bets while you learn how each game works."
    }
   ]
  },
  {
   "h": "4. Place a Bet",
   "b": [
    {
     "li": "Choose your selection (for example a color, number or size in Win Go)."
    },
    {
     "li": "Choose your bet amount and multiplier."
    },
    {
     "li": "Confirm the bet before the countdown ends."
    },
    "Your bets and results are saved in Account → Game History, and your totals by category appear in Game Statistics."
   ]
  },
  {
   "h": "5. Withdraw Your Winnings",
   "b": [
    {
     "li": "Open Wallet and choose Withdraw."
    },
    {
     "li": "Add or select your Easypaisa, JazzCash or USDT account."
    },
    {
     "li": "Enter the amount and confirm."
    },
    "Withdrawals may be reviewed before payment. Track every request in Account → Withdrawal History."
   ]
  },
  {
   "h": "6. Bonuses, Gifts and Coupons",
   "b": [
    {
     "li": "Gifts: enter a gift code in Account → Gifts to claim its reward."
    },
    {
     "li": "Top-up coupons: view Unused, Used and Expired coupons in My Top-up Coupons."
    },
    {
     "li": "Activities: check the Activity page for current promotions and invite rewards."
    },
    "Bonuses may carry wagering or eligibility requirements, so read the rules of each offer."
   ]
  },
  {
   "h": "7. Keep Your Account Safe",
   "b": [
    {
     "li": "Never share your password or verification codes."
    },
    {
     "li": "Use a strong password that you don't use elsewhere."
    },
    {
     "li": "Log out on shared devices."
    },
    {
     "li": "Contact Customer Service right away if something looks wrong."
    }
   ]
  },
  {
   "h": "8. Play Responsibly",
   "b": [
    "Gaming should be entertainment. Set a budget, take breaks, never chase losses and only play with money you can afford to lose."
   ]
  },
  {
   "h": "9. Need Help?",
   "b": [
    "Tap Customer Service in the Account section any time. Our support team is available to help with deposits, withdrawals and account questions."
   ]
  }
 ]
};
const CONFIDENTIALITY_DOC: DocContent = {
 "title": "Star Club Confidentiality Agreement",
 "intro": [
  "Last Updated: December 2026",
  "Star Club respects your privacy. This Confidentiality Agreement explains what information we collect when you register with or use Star Club, how that information is used and protected, and the choices available to you. By creating an account or using the Service, you agree to the practices described below."
 ],
 "sections": [
  {
   "h": "1. Information We Collect",
   "b": [
    "When you use the Service, we may collect:",
    {
     "li": "Account information such as your phone number, password (stored in protected form), invite code and profile details."
    },
    {
     "li": "Transaction information such as deposits, withdrawals, payment method, order numbers, amounts and status."
    },
    {
     "li": "Gaming activity such as bets placed, game results, bonuses, gift codes and coupons used."
    },
    {
     "li": "Device and technical information such as device type, browser, IP address, language and log-in times."
    }
   ]
  },
  {
   "h": "2. How We Use Your Information",
   "b": [
    "We use your information to:",
    {
     "li": "Create, verify and maintain your account."
    },
    {
     "li": "Process deposits, withdrawals, bonuses and rewards."
    },
    {
     "li": "Provide customer support and respond to your requests."
    },
    {
     "li": "Detect and prevent fraud, duplicate accounts, abuse and unauthorized access."
    },
    {
     "li": "Improve the performance, security and features of the Service."
    },
    {
     "li": "Send service notices, announcements and account messages."
    }
   ]
  },
  {
   "h": "3. Confidentiality of Your Data",
   "b": [
    "Star Club treats your personal and financial information as confidential. We do not sell your personal information.",
    "Access to user data is limited to authorized personnel and service providers who need it to operate the Service and who are required to keep it confidential."
   ]
  },
  {
   "h": "4. Sharing of Information",
   "b": [
    "We may share information only where necessary, including:",
    {
     "li": "With payment providers to complete deposits and withdrawals."
    },
    {
     "li": "With technical service providers that host or secure the Service."
    },
    {
     "li": "Where required by applicable law, regulation, court order or a lawful request from authorities."
    },
    {
     "li": "To protect the rights, safety and security of Star Club, its users or the public."
    }
   ]
  },
  {
   "h": "5. Data Security",
   "b": [
    "We use reasonable technical and organizational measures to protect your information against loss, misuse and unauthorized access.",
    "However, no method of transmission or storage over the internet is completely secure, and we cannot guarantee absolute security."
   ]
  },
  {
   "h": "6. Your Responsibilities",
   "b": [
    "You are responsible for keeping your account credentials confidential.",
    {
     "li": "Do not share your password, verification codes or payment details with anyone."
    },
    {
     "li": "Star Club staff will never ask for your password."
    },
    {
     "li": "Log out of shared or public devices after use."
    },
    {
     "li": "Contact customer service immediately if you suspect unauthorized access."
    }
   ]
  },
  {
   "h": "7. Data Retention",
   "b": [
    "We keep your information for as long as your account is active and as needed to provide the Service, resolve disputes, prevent fraud and meet legal or regulatory obligations."
   ]
  },
  {
   "h": "8. Your Choices",
   "b": [
    "You may review and update your profile information in your account. You may also contact customer service to ask questions about your data or to request account closure, subject to applicable rules and any pending transactions."
   ]
  },
  {
   "h": "9. Cookies and Local Storage",
   "b": [
    "The Service may use cookies, local storage and similar technologies to keep you signed in, remember your preferences (such as language and remembered password) and improve your experience."
   ]
  },
  {
   "h": "10. Changes to This Agreement",
   "b": [
    "Star Club may update this Confidentiality Agreement from time to time. Updated versions will be made available through the Service. Continued use of the Service after an update becomes effective means you accept the revised Agreement, where permitted by applicable law."
   ]
  },
  {
   "h": "11. Acceptance",
   "b": [
    "By continuing to use Star Club, you confirm that you:",
    {
     "li": "Have read and understood this Confidentiality Agreement.",
     "check": true
    },
    {
     "li": "Consent to the collection and use of your information as described.",
     "check": true
    },
    {
     "li": "Will keep your account credentials safe and confidential.",
     "check": true
    }
   ]
  }
 ]
};
const RISK_DOC: DocContent = {
 "title": "Star Club Risk Disclosure & Responsible Gaming Agreement",
 "intro": [
  "Last Updated: December 2026",
  "By accessing, registering with, or using Star Club, you acknowledge that you have read, understood, and accepted the risks and responsibilities described in this Agreement."
 ],
 "sections": [
  {
   "h": "1. Entertainment and Risk Notice",
   "b": [
    "Star Club services are intended for entertainment purposes only.",
    "Gaming involves financial risk. Outcomes are uncertain, and there is no guarantee that you will win or recover any money that you deposit, wager, or lose.",
    "Past results do not guarantee future results. You should never participate with money that you cannot afford to lose."
   ]
  },
  {
   "h": "2. Age and Eligibility",
   "b": [
    "You may only use Star Club if you have reached the minimum legal age required for gaming activities in your jurisdiction.",
    "By creating an account, you confirm that:",
    "You meet the applicable minimum-age requirement.",
    "You are legally permitted to use the Service in your jurisdiction.",
    "The information provided during registration is accurate and belongs to you.",
    "You are using the Service voluntarily and for personal entertainment.",
    "Star Club reserves the right to request identity or age verification where appropriate."
   ]
  },
  {
   "h": "3. User Responsibility",
   "b": [
    "You are responsible for determining whether accessing or using Star Club is permitted under the laws and regulations applicable to you.",
    "You are also responsible for all gaming decisions made through your account, including deposits, wagers, bonuses, rewards and withdrawals.",
    "Star Club does not guarantee profits or provide financial or investment advice."
   ]
  },
  {
   "h": "4. Financial Risk",
   "b": [
    "Before participating, you should understand that:",
    "You may lose some or all of the funds used for gaming.",
    "Winning is never guaranteed.",
    "Increasing your wager does not guarantee that previous losses will be recovered.",
    "Bonuses and promotional rewards may be subject to wagering, withdrawal and eligibility requirements.",
    "You should set reasonable spending limits based on your personal circumstances.",
    "Never borrow money or use funds required for essential living expenses to participate in gaming."
   ]
  },
  {
   "h": "5. Responsible Gaming",
   "b": [
    "Gaming should remain a form of entertainment and should not interfere with your financial responsibilities, work, relationships or daily life.",
    "Users are encouraged to:",
    "Set personal deposit and spending limits.",
    "Set reasonable time limits.",
    "Avoid chasing losses.",
    "Take breaks when necessary.",
    "Stop playing if gaming is no longer enjoyable or manageable.",
    "Where responsible-gaming controls are available, users are encouraged to use them when appropriate."
   ]
  },
  {
   "h": "6. Account Security",
   "b": [
    "You are responsible for maintaining the confidentiality and security of your account credentials.",
    "Do not share your password, verification codes, payment credentials or account access with another person.",
    "If you believe your account has been accessed without authorization, you should contact customer support as soon as possible."
   ]
  },
  {
   "h": "7. Deposits and Withdrawals",
   "b": [
    "Deposits and withdrawals may be subject to account verification, transaction reviews, payment-provider requirements and applicable platform rules.",
    "Processing times may vary depending on the payment method, verification requirements, system conditions and other relevant factors.",
    "Users must ensure that payment information submitted to Star Club is accurate and authorized for their use."
   ]
  },
  {
   "h": "8. Bonuses and Promotions",
   "b": [
    "Bonuses, rewards, cashback, VIP benefits and other promotions may have separate terms and conditions.",
    "Star Club may review promotional activity where there are reasonable grounds to suspect abuse, duplicate accounts, fraudulent activity, manipulation or other violations of promotional rules.",
    "Users should review the applicable promotion rules before participating."
   ]
  },
  {
   "h": "9. Technical Risks",
   "b": [
    "Although Star Club takes reasonable measures to maintain the availability and security of its services, online services may occasionally be affected by technical problems beyond normal operational control.",
    "These may include internet interruptions, device problems, network delays, maintenance, payment-provider interruptions or other technical failures.",
    "Users are responsible for maintaining a suitable device and internet connection when accessing the Service."
   ]
  },
  {
   "h": "10. Game Results",
   "b": [
    "Game results are determined according to the applicable game mechanics and systems.",
    "Users acknowledge that gaming outcomes involve uncertainty and that no strategy, betting pattern or previous result can guarantee a future winning result.",
    "Any attempt to manipulate games, exploit technical errors, use unauthorized software or otherwise obtain an unfair advantage may result in account review or other action permitted under the applicable Terms and Conditions."
   ]
  },
  {
   "h": "11. Limitation of Responsibility",
   "b": [
    "To the extent permitted by applicable law, Star Club is not responsible for losses resulting solely from a user's voluntary gaming decisions.",
    "Nothing in this Agreement excludes or limits any responsibility that cannot legally be excluded or limited."
   ]
  },
  {
   "h": "12. Changes to This Agreement",
   "b": [
    "Star Club may update this Risk Disclosure & Responsible Gaming Agreement from time to time.",
    "Material changes should be communicated through the website or other appropriate channels. Continued use of the Service after an updated Agreement becomes effective constitutes acceptance of the revised terms, where permitted by applicable law."
   ]
  },
  {
   "h": "13. Acceptance",
   "b": [
    "By continuing to use Star Club, you confirm that you:",
    {
     "li": "Understand that gaming involves financial risk.",
     "check": true
    },
    {
     "li": "Understand that winning is not guaranteed.",
     "check": true
    },
    {
     "li": "Confirm that you meet the applicable age and eligibility requirements.",
     "check": true
    },
    {
     "li": "Accept responsibility for your gaming decisions.",
     "check": true
    },
    {
     "li": "Agree to use Star Club responsibly and in accordance with the applicable Terms and Conditions.",
     "check": true
    }
   ]
  }
 ]
};

function DocView({ doc, showTitle = true }: { doc: DocContent; showTitle?: boolean }) {
  const renderBlock = (b: DocBlock, i: number) =>
    typeof b === "string" ? (
      <p key={i} className="text-[12.5px] text-[#D6D2CC] leading-relaxed">{b}</p>
    ) : (
      <div key={i} className="flex items-start gap-2 text-[12.5px] text-[#D6D2CC] leading-relaxed">
        {b.check ? <Check className="w-3.5 h-3.5 mt-[3px] text-[#F08C1A] flex-shrink-0" strokeWidth={3} /> : <span className="w-1.5 h-1.5 mt-[7px] rounded-full bg-[#F0960E] flex-shrink-0" />}
        <span>{b.li}</span>
      </div>
    );
  return (
    <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
      <div className="p-4 rounded-2xl border space-y-2" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
        {showTitle && <h1 className="text-[16px] font-black text-[#F5F3F0] leading-snug">{doc.title}</h1>}
        {doc.intro.map(renderBlock)}
      </div>
      {doc.sections.map((s) => (
        <div key={s.h} className="p-4 rounded-2xl border space-y-2" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
          <h2 className="flex items-center gap-2 text-[14px] font-black text-[#F5F3F0]">
            <span className="w-1 h-4 rounded-full flex-shrink-0" style={{ background: THEME.gradient }} />
            {s.h}
          </h2>
          {s.b.map(renderBlock)}
        </div>
      ))}
      <div className="h-4" />
    </div>
  );
}

function GuidePage({ onClose }: { onClose: () => void }) {
  return (
    <SubPage title="Beginner's Guide" onClose={onClose}>
      <DocView doc={GUIDE_DOC} showTitle={false} />
    </SubPage>
  );
}

function AboutPage({ onClose }: { onClose: () => void }) {
  const [busy, load] = useBusyLoader();
  const [detail, setDetail] = useState<"conf" | "risk" | null>(null);
  const items = [
    { key: "conf" as const, label: "Confidentiality Agreement", icon: ShieldCheck, color: "#F08C1A" },
    { key: "risk" as const, label: "Risk Disclosure Agreement", icon: FileText, color: "#FFB300" },
  ];
  return (
    <SubPage title="About us" onClose={onClose} busy={busy}>
      <div className="flex-1 overflow-y-auto px-3 py-3">
        <div className="p-5 rounded-2xl border text-center" style={{ background: "linear-gradient(135deg, #222121 0%, #222121 100%)", borderColor: AC.border }}>
          <div className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center" style={{ background: THEME.gradient }}>
            <Gamepad2 className="w-7 h-7 text-[#FFFFFF]" strokeWidth={2.4} />
          </div>
          <h3 className="mt-2.5 text-[16px] font-black text-[#F5F3F0]">Star Club</h3>
          <p className="mt-1 text-[11.5px] text-[#A8A5A1]">Pakistan's gaming platform. Play responsibly.</p>
        </div>
        <div className="mt-3 rounded-2xl border overflow-hidden" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
          {items.map((it, i) => (
            <button key={it.key} onClick={() => load(() => setDetail(it.key))}
              className={`w-full px-3.5 py-4 flex items-center justify-between hover:bg-[#2B2A28] active:bg-[#2B2A28] transition ${i > 0 ? "border-t border-white/[0.05]" : ""}`}>
              <span className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${it.color}1F` }}>
                  <it.icon className="w-4 h-4" style={{ color: it.color }} strokeWidth={2.2} />
                </span>
                <span className="text-[13px] font-semibold text-[#F5F3F0]">{it.label}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#A8A5A1]" />
            </button>
          ))}
        </div>
      </div>
      {detail && (
        <SubPage title={detail === "conf" ? "Confidentiality Agreement" : "Risk Disclosure Agreement"} onClose={() => setDetail(null)}>
          <DocView doc={detail === "conf" ? CONFIDENTIALITY_DOC : RISK_DOC} />
        </SubPage>
      )}
    </SubPage>
  );
}

function NotificationsPage({ onClose }: { onClose: () => void }) {
  const [busy, load] = useBusyLoader();
  const [tab, setTab] = useState<"notification" | "information">("notification");
  const [msgs, setMsgs] = useState<UserMsg[]>([]);
  useEffect(() => { ensureSeeded(); setMsgs(readList<UserMsg>("winzo_msgs")); }, []);
  const markRead = (id?: string) => {
    const next = msgs.map((m) => (!id || m.id === id ? { ...m, read: true } : m));
    setMsgs(next); writeList("winzo_msgs", next);
  };
  const remove = (id: string) => { const next = msgs.filter((m) => m.id !== id); setMsgs(next); writeList("winzo_msgs", next); };
  const unread = msgs.filter((m) => !m.read).length;

  return (
    <SubPage title="Notification" onClose={onClose} busy={busy}>
      <div className="px-3 pt-3 grid grid-cols-2 gap-2 flex-shrink-0">
        {(["notification", "information"] as const).map((t) => (
          <button key={t} onClick={() => { if (t !== tab) load(() => setTab(t)); }} className="relative h-11 rounded-xl text-[13px] font-black border transition"
            style={tab === t ? { background: THEME.gradient, color: "#FFFFFF", borderColor: "transparent" } : { backgroundColor: AC.card, color: "#D6D2CC", borderColor: AC.border }}>
            {t === "notification" ? "Notification" : "Information"}
            {t === "notification" && unread > 0 && <span className="absolute top-1.5 right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F2554F] text-white text-[10px] flex items-center justify-center">{unread}</span>}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {tab === "notification" && msgs.length > 0 && unread > 0 && (
          <button onClick={() => markRead()} className="ml-auto block text-[12px] font-semibold text-[#F08C1A]">Mark all as read</button>
        )}
        {tab === "notification" ? (
          msgs.length === 0 ? <EmptyState /> : msgs.map((m) => (
            <div key={m.id} onClick={() => markRead(m.id)} className="p-3.5 rounded-2xl border" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="relative w-8 h-8 rounded-full bg-[#F0960E]/15 flex items-center justify-center flex-shrink-0">
                    <Bell className="w-4 h-4 text-[#F08C1A]" />
                    {!m.read && <span className="absolute top-0 right-0 w-2 h-2 rounded-full bg-[#F2554F]" />}
                  </span>
                  <span className="text-[13px] font-black text-[#F5F3F0] truncate">{m.title}</span>
                </span>
                <button onClick={(e) => { e.stopPropagation(); remove(m.id); }} aria-label="Delete" className="text-[#A8A5A1] hover:text-[#F2554F]"><X className="w-4 h-4" /></button>
              </div>
              <div className="mt-1.5 text-[11px] text-[#A8A5A1]">{m.time}</div>
              <p className="mt-1.5 text-[12px] text-[#D6D2CC] leading-relaxed">{m.content}</p>
            </div>
          ))
        ) : (
          SITE_INFO.map((m) => (
            <div key={m.title} className="p-3.5 rounded-2xl border" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-full bg-[#FFB300]/15 flex items-center justify-center flex-shrink-0"><Volume2 className="w-4 h-4 text-[#FFB300]" /></span>
                <span className="text-[13px] font-black text-[#F5F3F0]">{m.title}</span>
              </div>
              <div className="mt-1.5 text-[11px] text-[#A8A5A1]">{m.time}</div>
              <p className="mt-1.5 text-[12px] text-[#D6D2CC] leading-relaxed">{m.content}</p>
            </div>
          ))
        )}
      </div>
    </SubPage>
  );
}

// ============================================================== //
// GIFTS (redeem code)                                             //
// ============================================================== //
function GiftPage({ onClose, onCredit, toast }: { onClose: () => void; onCredit: (amount: number, code: string) => void; toast: (m: string) => void }) {
  const [busy, load] = useBusyLoader();
  const [code, setCode] = useState("");
  const [claims, setClaims] = useState<GiftClaim[]>([]);
  useEffect(() => { setClaims(readList<GiftClaim>("winzo_gifts")); }, []);

  const receive = () => {
    const c = code.trim().toUpperCase();
    if (!c) return toast("Please enter the gift code");
    load(async () => {
      // the server checks the code, its limits and that you have not used it yet
      const r = await SW.redeemGift(c);
      if (!r.ok) {
        toast(r.message || "Invalid or expired gift code");
        return;
      }
      const amount = Number(r.amount) || 0;
      onCredit(amount, c);
      const next = [{ code: c, amount, time: nowStamp() }, ...claims];
      setClaims(next);
      writeList("winzo_gifts", next);
      toast(`Successfully claimed Rs ${amount.toLocaleString()}!`);
      setCode("");
    });
  };

  return (
    <SubPage title="Gift" onClose={onClose} busy={busy}>
      <div className="flex-1 overflow-y-auto pb-6">
        <div className="relative h-44 overflow-hidden" style={{ background: "linear-gradient(135deg,#F2554F 0%,#AB47BC 55%,#3F51B5 100%)" }}>
          <div className="absolute -right-6 -bottom-6 w-44 h-44 rounded-full bg-[#2B2A28]" />
          <div className="absolute right-6 top-8 w-24 h-24 rounded-3xl bg-gradient-to-br from-[#FFE57F] to-[#FFB300] flex items-center justify-center shadow-2xl rotate-6">
            <Gift className="w-14 h-14 text-[#8A1C1C]" strokeWidth={2.2} />
          </div>
          <div className="relative p-5 pt-10">
            <div className="text-[22px] font-black text-[#F5F3F0]">Hi</div>
            <div className="text-[15px] font-bold text-[#F5F3F0]/90">We have a gift for you</div>
          </div>
        </div>
        <div className="mx-3 -mt-6 relative rounded-2xl border p-4 space-y-3" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
          <div className="text-[13px] text-[#D6D2CC]">Please enter the gift code below</div>
          <input value={code} onChange={(e) => setCode(e.target.value.slice(0, 24))} placeholder="Please enter gift code"
            className="w-full h-12 px-4 rounded-full bg-[#2B2A28] border border-[#454037] focus:border-[#F0960E]/60 outline-none text-[14px] text-[#F5F3F0] placeholder:text-[#A8A5A1] placeholder:normal-case uppercase" />
          <button onClick={receive} className="w-full h-12 rounded-full text-[15px] font-black text-[#FFFFFF] active:scale-[0.98] transition" style={{ background: THEME.gradient }}>Receive</button>
        </div>
        <div className="mx-3 mt-3 rounded-2xl border p-4" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
          <div className="flex items-center gap-2 text-[14px] font-black text-[#F5F3F0] pb-2.5 border-b border-white/[0.06]"><History className="w-4 h-4 text-[#F08C1A]" />History</div>
          {claims.length === 0 ? <div className="py-8 text-center text-[12px] text-[#A8A5A1]">No data</div> : claims.map((c) => (
            <div key={c.code} className="py-2.5 border-b border-white/[0.04] last:border-0 text-[12px] space-y-1">
              <div className="flex justify-between"><span className="text-[#17B15E] font-bold">Successfully received</span><span className="text-[#A8A5A1]">{c.time}</span></div>
              <div className="flex justify-between"><span className="text-[#A8A5A1] font-mono">{c.code}</span><span className="text-[#FFB300] font-black">+Rs {fmtMoney(c.amount)}</span></div>
            </div>
          ))}
        </div>
      </div>
    </SubPage>
  );
}

// ============================================================== //
// MY TOP-UP COUPONS                                               //
// ============================================================== //
function CouponsPage({ onClose, onUse, toast }: { onClose: () => void; onUse: () => void; toast: (m: string) => void }) {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  useEffect(() => { ensureSeeded(); setCoupons(readList<Coupon>("winzo_coupons")); }, []);
  const today = ymdOf(new Date());
  const stateOf = (c: Coupon): CouponTab => (c.usedAt ? "used" : c.expires && c.expires < today ? "expired" : "unused");
  const use = (c: Coupon) => {
    const next = coupons.map((x) => (x.id === c.id ? { ...x, usedAt: nowStamp() } : x));
    setCoupons(next); writeList("winzo_coupons", next);
    toast("Coupon applied to your next deposit");
    onUse();
  };
  return <TopUpCouponsPage onBack={onClose} coupons={coupons} stateOf={stateOf} onUse={use} />;
}

// ============================================================== //
// URDU TRANSLATION (translates visible text across the app)       //
// ============================================================== //
const UR: Record<string, string> = {
  "Home": "ہوم", "Earn": "کمائیں", "Promotion": "پروموشن", "Promotions": "پروموشنز", "Wallet": "والیٹ", "Account": "اکاؤنٹ",
  "Deposit": "جمع کریں", "Withdraw": "رقم نکالیں", "VIP": "وی آئی پی", "Total balance": "کل بیلنس", "Last login:": "آخری لاگ ان:",
  "Game History": "گیم ہسٹری", "My game history": "میری گیم ہسٹری", "Transactions": "لین دین", "My transactions": "میرے لین دین",
  "My deposit history": "میری جمع کی تاریخ", "My withdraw history": "میری نکالنے کی تاریخ",
  "Notification": "اطلاع", "Gifts": "تحائف", "Gift": "تحفہ", "My Top-up Coupons": "میرے ٹاپ اپ کوپن", "Game Statistics": "گیم کے اعداد و شمار", "Game statistics": "گیم کے اعداد و شمار",
  "Language": "زبان", "Settings": "ترتیبات", "Feedback": "رائے", "Announcement": "اعلان", "Customer Service": "کسٹمر سروس", "Beginner's Guide": "ابتدائی رہنما", "About Us": "ہمارے بارے میں", "About us": "ہمارے بارے میں", "Confidentiality Agreement": "رازداری کا معاہدہ", "Risk Disclosure Agreement": "خطرے کے انکشاف کا معاہدہ",
  "Log out": "لاگ آؤٹ", "Log in": "لاگ ان", "Register": "رجسٹر", "Phone number": "فون نمبر", "Password": "پاس ورڈ", "Set password": "پاس ورڈ بنائیں", "Confirm password": "پاس ورڈ کی تصدیق",
  "Invite code": "دعوتی کوڈ", "Remember password": "پاس ورڈ یاد رکھیں", "Forgot password?": "پاس ورڈ بھول گئے؟", "Forgot password": "پاس ورڈ بھول گئے", "Register your phone": "اپنا فون رجسٹر کریں",
  "Security verification": "سیکیورٹی تصدیق", "Drag the slider to complete the puzzle": "پزل مکمل کرنے کے لیے سلائیڈر کھینچیں", "Slide to fill the puzzle": "پزل بھرنے کے لیے سلائیڈ کریں",
  "Deposit history": "جمع کی تاریخ", "Withdrawal history": "نکالنے کی تاریخ", "Transaction": "لین دین", "Bet history": "شرط کی تاریخ", "Choose a date": "تاریخ منتخب کریں",
  "All": "تمام", "Processing": "زیر عمل", "Completed": "مکمل", "Rejected": "مسترد", "Pending": "زیر التواء", "Succeed": "کامیاب", "Failed": "ناکام",
  "No data": "کوئی ڈیٹا نہیں", "Cancel": "منسوخ", "Confirm": "تصدیق", "Show all dates": "تمام تاریخیں دکھائیں", "Select type": "قسم منتخب کریں", "Select game": "گیم منتخب کریں", "Select status": "حالت منتخب کریں",
  "Detail": "تفصیل", "Time": "وقت", "Order number": "آرڈر نمبر", "Order amount": "آرڈر کی رقم", "Amount": "رقم", "Type": "قسم", "Bet amount": "شرط کی رقم", "Winning amount": "جیتی ہوئی رقم",
  "Today": "آج", "Yesterday": "کل", "This week": "یہ ہفتہ", "This Week": "یہ ہفتہ", "This month": "یہ مہینہ", "Total bet": "کل شرط", "Number of bets": "شرطوں کی تعداد",
  "Information": "معلومات", "Mark all as read": "سب کو پڑھا ہوا نشان زد کریں", "Hi": "سلام", "We have a gift for you": "ہمارے پاس آپ کے لیے ایک تحفہ ہے",
  "Please enter the gift code below": "براہ کرم نیچے گفٹ کوڈ درج کریں", "Receive": "وصول کریں", "History": "تاریخ", "Successfully received": "کامیابی سے وصول ہوا",
  "Unused": "غیر استعمال شدہ", "Used": "استعمال شدہ", "Expired": "میعاد ختم", "Use": "استعمال کریں", "Top-up coupon": "ٹاپ اپ کوپن",
  "Lottery": "لاٹری", "Original": "اوریجنل", "Slots": "سلاٹس", "Fishing": "فشنگ", "Casino": "کیسینو", "Sports": "کھیل", "Hot Slots": "مقبول سلاٹس", "Arcade": "آرکیڈ",
  "Bet": "شرط", "Win": "جیت", "Coupon bonus": "کوپن بونس", "Turntable bonus": "اسپن بونس",
  "Loading": "لوڈ ہو رہا ہے", "Detail ": "تفصیل", "RECOMMENDED GAMES": "تجویز کردہ گیمز", "SUPER PROGRESSIVE JACKPOT": "سپر پروگریسو جیک پاٹ", "LIVE POOL": "لائیو پول",
  "Official Gaming Platform": "آفیشل گیمنگ پلیٹ فارم", "Partner rewards": "پارٹنر انعامات", "Invitation rules": "دعوت کے قوانین", "Copy invitation code": "دعوتی کوڈ کاپی کریں",
  "Subordinate data": "ماتحت ڈیٹا", "Commission detail": "کمیشن کی تفصیل", "Total commission": "کل کمیشن", "Rebate ratio": "ریبیٹ تناسب", "Direct subordinate": "براہ راست ماتحت",
  "Number of register": "رجسٹریشن کی تعداد", "Deposit number": "جمع کی تعداد", "Deposit amount": "جمع کی رقم", "I Understand": "میں سمجھ گیا",
  "Please enter the phone number": "براہ کرم فون نمبر درج کریں", "Please enter the invitation code": "براہ کرم دعوتی کوڈ درج کریں", "Please enter gift code": "براہ کرم گفٹ کوڈ درج کریں",
};

function applyUrdu(root: HTMLElement, on: boolean, store: WeakMap<Node, { en: string; ur: string }>) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n: Node | null;
  while ((n = walker.nextNode())) {
    const v = n.nodeValue || "";
    const rec = store.get(n);
    if (on) {
      if (rec && v === rec.ur) continue;
      const key = v.trim();
      const t = UR[key];
      if (t) { const ur = v.replace(key, t); store.set(n, { en: v, ur }); n.nodeValue = ur; }
    } else if (rec && v === rec.ur) {
      n.nodeValue = rec.en;
      store.delete(n);
    }
  }
  root.querySelectorAll<HTMLInputElement>("input[placeholder]").forEach((el) => {
    const en = el.dataset["enPh"] || el.placeholder;
    if (on && UR[en]) { el.dataset["enPh"] = en; el.placeholder = UR[en]; }
    if (!on && el.dataset["enPh"]) { el.placeholder = el.dataset["enPh"]; delete el.dataset["enPh"]; }
  });
}

function useUrdu(enabled: boolean) {
  useEffect(() => {
    const store = new WeakMap<Node, { en: string; ur: string }>();
    const root = document.body;
    applyUrdu(root, enabled, store);
    if (!enabled) return;
    let raf = 0;
    const obs = new MutationObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => applyUrdu(root, true, store));
    });
    obs.observe(root, { childList: true, subtree: true, characterData: true });
    return () => { obs.disconnect(); cancelAnimationFrame(raf); applyUrdu(root, false, store); };
  }, [enabled]);
}

export function WinzoApp() {
  // Navigation Tabs: earn | promo | home | wallet | account
  const [activeTab, _setActiveTab] = useState<"earn" | "promo" | "home" | "wallet" | "account">("home");
  const [activeBanner, setActiveBanner] = useState(0);
  const [homeSlides, setHomeSlides] = useState<{ id: string; title: string; imageUrl: string }[]>(DEFAULT_HOME_SLIDES.map((u, i) => ({ id: `d${i}`, title: "Promotion", imageUrl: u })));
  const [promoOverride, setPromoOverride] = useState<AdminBanner[] | null>(null);
  const [loginPopups, setLoginPopups] = useState<AdminPopup[]>([]);
  const [popupIdx, setPopupIdx] = useState<number | null>(null);
  const loadAdminContent = () => {
    const hb = readAdmin<AdminBanner[]>("winzo_admin_promos_home");
    if (hb) setHomeSlides(hb.filter((b) => b.isActive && b.imageUrl));
    const pb = readAdmin<AdminBanner[]>("winzo_admin_promos_promo");
    setPromoOverride(pb ? pb.filter((b) => b.isActive && b.imageUrl) : null);
    const pops = (readAdmin<AdminPopup[]>("winzo_admin_popups") || []).filter((p) => p.isActive && p.imageUrl).sort((a, b) => a.sequenceOrder - b.sequenceOrder);
    setLoginPopups(pops);
    return pops;
  };
   useEffect(() => {
    loadAdminContent();

    // Fetch latest shared banners & popups from Cloud
    (supabase as any)
      .from("site_settings")
      .select("*")
      .then(({ data }: any) => {
        if (data && Array.isArray(data)) {
          data.forEach((row: any) => {
            try {
              localStorage.setItem(row.key, JSON.stringify(row.value));
            } catch {}
          });
          loadAdminContent();
        }
      });

    const onStorage = (e: StorageEvent) => { if (e.key?.startsWith("winzo_admin_")) loadAdminContent(); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const [selectedCategory, _setSelectedCategory] = useState("popular");
  const [slotVendor, _setSlotVendor] = useState("ALL");

  // User Local Storage Wallet (with pakvip_user key & migration from winzo_play_user)
  const [user, setUser] = useState<{ phone: string; balance: number; vip: number } | null>(null);
  // Guests can browse Home and Promotion; anything else opens the login page (like pakvip21.com)
  const [showAuth, setShowAuth] = useState<null | "login" | "register">(null);
  const askLogin = (m: "login" | "register" = "login") => { setShowAuth(m); window.scrollTo({ top: 0 }); };
  const [guestSheet, setGuestSheet] = useState(false);
  useEffect(() => {
    if (!user && (activeTab === "earn" || activeTab === "wallet" || activeTab === "account")) _setActiveTab("home");
  }, [user, activeTab]);
  const [authChecked, setAuthChecked] = useState(false);
  
  // Modals
  const [showDepositModal, _setShowDepositModal] = useState(false);
  const [showWithdrawModal, _setShowWithdrawModal] = useState(false);
  // One maintenance switch (Admin > Settings); re-checked each time a deposit, withdraw or history page opens
  const [historyView, _setHistoryView] = useState<"deposit" | "withdraw" | null>(null);
  const payMaint = usePaymentMaint(`${showDepositModal}-${showWithdrawModal}-${historyView}`);
  const [showChestModal, setShowChestModal] = useState(false);
  const [showTurntableModal, setShowTurntableModal] = useState(false);
  const [showSupportModal, _setShowSupportModal] = useState(false);
  const [showNoticeModal, _setShowNoticeModal] = useState(false);
  const [chestOpened, setChestOpened] = useState(false);
  const [chestReward, setChestReward] = useState(0);

  // Active Playable Game Modal
  const [activeGame, _setActiveGame] = useState<GameItem | null>(null);

  // Loading gap (2-5s) on every tab / section switch
  const [pageLoading, setPageLoading] = useState(false);
  const loadingRef = useRef(false);
  const withLoader = (fn: () => void) => {
    fn(); // instant: no loader on tab / section switches
  };
  const setActiveTab = (t: "earn" | "promo" | "home" | "wallet" | "account") => {
    // Guests stay on the current page and get the login sheet (like pakvip21.com)
    if (!user && (t === "earn" || t === "wallet" || t === "account")) { setGuestSheet(true); return; }
    if (t === activeTab) return;
    withLoader(() => { _setActiveTab(t); window.scrollTo({ top: 0 }); });
  };
  const setSelectedCategory = (c: string) => { if (c !== selectedCategory) withLoader(() => _setSelectedCategory(c)); };
  const setSlotVendor = (v: string) => { if (v !== slotVendor) withLoader(() => _setSlotVendor(v)); };
  const openWith = (setter: (v: boolean) => void) => (v: boolean) => (v ? withLoader(() => setter(true)) : setter(false));
  const needLogin = (setter: (v: boolean) => void) => (v: boolean) => { if (v && !user) { askLogin(); return; } setter(v); };
  const setShowDepositModal = needLogin(openWith(_setShowDepositModal));
  const setShowWithdrawModal = needLogin(openWith(_setShowWithdrawModal));
  const setShowSupportModal = openWith(_setShowSupportModal);
  const setShowNoticeModal = openWith(_setShowNoticeModal);
  const setHistoryView = (v: "deposit" | "withdraw" | null) => (v ? (user ? withLoader(() => _setHistoryView(v)) : askLogin()) : _setHistoryView(null));
  const setAccountPage = (v: AccountPage | null) => (v ? (user ? withLoader(() => _setAccountPage(v)) : askLogin()) : _setAccountPage(null));
  // Games: admin edits (name, photo, maintenance, hidden) from the admin Games section
  const [gameOverrides, setGameOverrides] = useState<Record<string, GameOverride>>({});
  useEffect(() => {
    const load = () => setGameOverrides(readGameOverrides());
    load();
    const onStorage = (e: StorageEvent) => { if (!e.key || e.key === GAMES_CONFIG_KEY) load(); };
    window.addEventListener("storage", onStorage);
    window.addEventListener("winzo-games-config", load);
    // live: maintenance / hide set in the admin panel reaches players within ~15s
    const stopWatch = watchGameOverrides(15000);
    return () => { stopWatch(); window.removeEventListener("storage", onStorage); window.removeEventListener("winzo-games-config", load); };
  }, []);
  const view = (list: GameItem[]) => visibleGames(list, gameOverrides);

  // Opening a game:
  // - under maintenance -> message
  // - player has no approved recharge yet -> "requires recharge" message
  // - recharged -> opens only games listed in BUILT_GAME_IDS (none yet), otherwise nothing happens
  const setActiveGame = (g: GameItem | null) => {
    if (!g) { _setActiveGame(null); return; }
    if (!user) { askLogin(); return; }
    if (gameOverrides[g.id]?.isMaintenance) { triggerToast("This game is under maintenance"); return; }
    // double-check the live setting so a game put under maintenance a moment ago can't be opened
    fetchGameOverrides().then((live) => {
      if (live?.[g.id]?.isMaintenance || live?.[g.id]?.isHidden) { triggerToast("This game is under maintenance"); return; }
      openGameChecked(g);
    });
  };
  const openGameChecked = (g: GameItem) => {
    if (!user) { askLogin(); return; }
    if ((srvMe?.deposit_count ?? 0) === 0) {
      // the first deposit may have been approved since login: check the server once before blocking
      SW.refreshMe().then((r) => {
        if (((r.player as ServerPlayer | undefined)?.deposit_count ?? 0) > 0) openRecharged(g);
        else setRechargeNeeded(true);
      });
      return;
    }
    openRecharged(g);
  };
  const openRecharged = (g: GameItem) => {
    if (!BUILT_GAME_IDS.has(g.id)) return;
    // Lottery games open straight away; every other game asks first, then shows the INOUT loader
    if (LOTTERY_GAMES.some((x) => x.id === g.id)) { withLoader(() => _setActiveGame(g)); return; }
    setConfirmGame(g);
  };
  const [rechargeNeeded, setRechargeNeeded] = useState(false);
  const [confirmGame, setConfirmGame] = useState<GameItem | null>(null);
  const [enteringGame, setEnteringGame] = useState<{ game: GameItem; ms: number } | null>(null);
  const confirmEnterGame = () => {
    const g = confirmGame;
    if (!g) return;
    setConfirmGame(null);
    // Fortune Gems (NG loader) and Super Ace (JILI loader) have their own loading screens, so skip the INOUT loader
    if (g.id === "fortune-gems" || g.id === "fortune-gems-2" || g.id === "super-ace") { _setActiveGame(g); return; }
    const ms = 4000 + Math.floor(Math.random() * 3001); // 4-7 seconds
    setEnteringGame({ game: g, ms });
    setTimeout(() => { _setActiveGame(g); setEnteringGame(null); }, ms);
  };

  // 3-5s loader before opening a page (used by Customer Service)
  const openAfterLoading = (fn: () => void) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setPageLoading(true);
    setTimeout(() => { fn(); setPageLoading(false); loadingRef.current = false; }, randomLoadMs());
  };

  // Win Go State
  const [wingoTimer, setWingoTimer] = useState(30);
  const [wingoPeriod, setWingoPeriod] = useState(20261125091);
  const [wingoBetColor, setWingoBetColor] = useState<"green" | "violet" | "red" | null>(null);
  const [wingoBetNum, setWingoBetNum] = useState<number | null>(null);
  const [wingoAmount, setWingoAmount] = useState(100);

  // Aviator State
  const [aviatorRunning, setAviatorRunning] = useState(false);
  const [aviatorMultiplier, setAviatorMultiplier] = useState(1.0);
  const [aviatorCrashed, setAviatorCrashed] = useState(false);
  const [aviatorCashedOut, setAviatorCashedOut] = useState(false);
  const [aviatorBetAmount, setAviatorBetAmount] = useState(200);
  const [aviatorAutoCashoutEnabled, setAviatorAutoCashoutEnabled] = useState(false);
  const [aviatorAutoCashoutMultiplier, setAviatorAutoCashoutMultiplier] = useState(2);

  // Turntable State
  const [turntableSpinning, setTurntableSpinning] = useState(false);
  const [turntableAngle, setTurntableAngle] = useState(0);
  const [turntablePrize, setTurntablePrize] = useState<string | null>(null);

  // Deposit Form State
  const [depositAmount, setDepositAmount] = useState(1000);
  const [depositMethod, setDepositMethod] = useState<"jazzcash" | "easypaisa" | "bank" | "usdt">("jazzcash");
  const [depositTid, setDepositTid] = useState("");
  const [depositSuccessMsg, setDepositSuccessMsg] = useState("");

  // Activity Tab State: Gift Code & Attendance
  const [giftCode, setGiftCode] = useState("");
  const [giftClaimMsg, setGiftClaimMsg] = useState("");
  const [attendanceDay, setAttendanceDay] = useState(1);
  const [attendanceClaimed, setAttendanceClaimed] = useState(false);

  // Wallet Tab Sub-tabs
  const [walletSubTab, setWalletSubTab] = useState<"deposit" | "withdraw" | "records">("deposit");
  const [withdrawAmount, setWithdrawAmount] = useState(1000);
  const [withdrawMethod, setWithdrawMethod] = useState<"jazzcash" | "easypaisa">("jazzcash");
  const [withdrawAccountTitle, setWithdrawAccountTitle] = useState("");
  const [withdrawPhone, setWithdrawPhone] = useState("");
  const [withdrawMsg, setWithdrawMsg] = useState("");

  // Toast / Copy notification
  // Account profile (random nickname, UID, avatar, last login)
  const AVATARS = PV_AVATARS.map((img) => ({ bg: "#2B2A28", emoji: "", img }));
  const [profile, setProfile] = useState<{ nickname: string; uid: string; avatar: number; lastLogin: string }>({
    nickname: "",
    uid: "",
    avatar: 0,
    lastLogin: "",
  });
  // 11-digit invitation code (separate from the 6-digit UID), loaded from the server
  const [myInviteCode, setMyInviteCode] = useState("");
  const inviteUid = String(SW.getMe()?.uid || profile.uid || "");
  useEffect(() => {
    let live = true;
    if (!inviteUid) { setMyInviteCode(""); return; }
    SW.inviteCodeFor(inviteUid).then((c) => { if (live) setMyInviteCode(c); });
    return () => { live = false; };
  }, [inviteUid]);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [earnOpen, setEarnOpen] = useState<string | null>(null);
  const [partnerOpen, setPartnerOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  // live numbers for today (registrations, deposits, team bets, commission so far)
  const [agentLive, setAgentLive] = useState<SW.AgentLive | null>(null);
  useEffect(() => {
    if (activeTab !== "earn" || !user) return;
    return SW.poll(() => {
      SW.agentLive().then((a) => {
        if (!a) return;
        setAgentLive(a);
        if (a.paidNow > 0) { triggerToast(`Team commission Rs ${a.paidNow.toFixed(2)} added to your wallet`); SW.refreshMe(); SW.agentMe().then((m) => { if (m) setAgent(m); }); }
      });
    }, 10000);
  }, [activeTab, user?.phone]);
  // Deposit number, deposit amount and first-deposit count per level, read from the
  // per-level subordinate data so Direct shows only level 1 and Team only level 2+.
  type LvDep = { depositors: number; deposit: number; first: number };
  const [lvDep, setLvDep] = useState<Record<string, { d1: LvDep; all: LvDep }>>({});
  useEffect(() => {
    if (activeTab !== "earn" || !user) return;
    const pk = (offset: number) => {
      const d = new Date(Date.now() + 5 * 3600 * 1000 - offset * 86400 * 1000);
      return d.toISOString().slice(0, 10);
    };
    const pick = (r: SW.SubordinateData | string): LvDep | null =>
      typeof r === "string" ? null : { depositors: r.summary.depositors, deposit: r.summary.deposit, first: r.summary.first_count };
    return SW.poll(() => {
      [pk(0), pk(1)].forEach((day) => {
        Promise.all([SW.agentSubordinates(day, 1, ""), SW.agentSubordinates(day, 0, "")]).then(([a, b]) => {
          const d1 = pick(a), all = pick(b);
          if (!d1 || !all) return;
          setLvDep((m) => ({ ...m, [day]: { d1, all } }));
        });
      });
    }, 15000);
  }, [activeTab, user?.phone]);
  // Agent stats for the Earn section: yesterday's numbers (closed every night at 12 AM),
  // commission totals and the salary wallet
  const [agent, setAgent] = useState<SW.AgentMe | null>(null);
  const [earnSlide, setEarnSlide] = useState(0);
  const earnTouchX = useRef<number | null>(null);
  const [salaryOpen, setSalaryOpen] = useState(false);
  const [salaryAccounts, setSalaryAccounts] = useState<SW.ServerBound[]>([]);
  const [salaryMethod, setSalaryMethod] = useState("");
  const [salaryAmount, setSalaryAmount] = useState("");
  const [salaryBusy, setSalaryBusy] = useState(false);
  // salary wallet (withdraw only) and advance (locked) shown apart from the game balance
  const [extraBal, setExtraBal] = useState<{ salary: number; advance: number }>({ salary: 0, advance: 0 });
  const loadExtraBal = () => {
    if (!SW.getToken()) return;
    SW.rpc("player_extra_balances", { p_token: SW.getToken() }, true).then((r: any) => {
      if (r?.ok) setExtraBal({ salary: Number(r.salary_balance) || 0, advance: Number(r.advance_balance) || 0 });
    });
  };
  // Salary / advance are only shown to people who have received them at least once.
  // Once seen, we remember it for that account so the card stays after a full withdrawal.
  const [extraSeen, setExtraSeen] = useState<{ salary: boolean; advance: boolean }>({ salary: false, advance: false });
  const extraSeenKey = user?.phone ? `92f_extra_seen_${user.phone}` : "";
  useEffect(() => {
    if (!extraSeenKey) { setExtraSeen({ salary: false, advance: false }); return; }
    try {
      const v = JSON.parse(localStorage.getItem(extraSeenKey) || "{}");
      setExtraSeen({ salary: !!v.salary, advance: !!v.advance });
    } catch { setExtraSeen({ salary: false, advance: false }); }
  }, [extraSeenKey]);
  useEffect(() => {
    if (!extraSeenKey) return;
    const salary = extraSeen.salary || extraBal.salary > 0 || (agent?.salary_balance ?? 0) > 0 || (agent?.salaries.length ?? 0) > 0;
    const advance = extraSeen.advance || extraBal.advance > 0;
    if (salary !== extraSeen.salary || advance !== extraSeen.advance) {
      setExtraSeen({ salary, advance });
      try { localStorage.setItem(extraSeenKey, JSON.stringify({ salary, advance })); } catch { /* ignore */ }
    }
  }, [extraSeenKey, extraBal.salary, extraBal.advance, agent?.salary_balance, agent?.salaries.length]);
  // load agent info once after login so salary history is known on Account / Wallet too
  useEffect(() => {
    if (!user || !SW.getToken()) return;
    SW.agentMe().then((a) => { if (a) setAgent(a); });
  }, [user?.phone]);
  useEffect(() => {
    if (!user) { setExtraBal({ salary: 0, advance: 0 }); return; }
    if (activeTab !== "account" && activeTab !== "wallet" && activeTab !== "earn") return;
    return SW.poll(loadExtraBal, 15000);
  }, [activeTab, user?.phone]);
  useEffect(() => {
    if (activeTab !== "earn" || !user) return;
    return SW.poll(() => { SW.agentMe().then((a) => { if (a) setAgent(a); }); }, 30000);
  }, [activeTab, user?.phone]);
  useEffect(() => {
    if (activeTab !== "earn") return;
    const t = setInterval(() => setEarnSlide((x) => (x + 1) % 2), 6000);
    return () => clearInterval(t);
  }, [activeTab, earnSlide]);
  const openSalaryWithdraw = async () => {
    setSalaryOpen(true);
    setSalaryAmount("");
    const acc = await SW.myAccounts();
    setSalaryAccounts(acc);
    setSalaryMethod(acc[0]?.method || "");
  };
  const submitSalaryWithdraw = async () => {
    const amt = Number(salaryAmount) || 0;
    if (!salaryMethod) return triggerToast("Please bind a withdrawal account first (Wallet → Withdraw)");
    if (amt < 500 || amt > 50000) return triggerToast("Agent reward withdrawal must be Rs 500 - Rs 50,000");
    if (amt > Math.max(agent?.salary_balance ?? 0, extraBal.salary)) return triggerToast("Not enough agent reward balance");
    setSalaryBusy(true);
    const r = await SW.withdrawSalary(`SAL${Date.now()}${Math.floor(Math.random() * 1000)}`, salaryMethod, amt);
    setSalaryBusy(false);
    if (!r.ok) return triggerToast(r.message || "Withdrawal failed");
    triggerToast("Agent reward withdrawal submitted. It will be processed soon.");
    setSalaryOpen(false);
    SW.agentMe().then((a) => { if (a) setAgent(a); });
    loadExtraBal();
  };
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);
  const [language, setLanguage] = useState("English");
  useUrdu(language.includes("Urdu"));
  type AccountPage = "tx" | "bets" | "notify" | "gift" | "coupons" | "stats" | "guide" | "about" | "settings" | "support" | "vip";
  const [accountPage, _setAccountPage] = useState<AccountPage | null>(null);
  // where the Self Service Center opens (deposit voucher from a history card, or live chat)
  const [supportStart, setSupportStart] = useState<SupportStart | null>(null);
  const openSupport = (start: SupportStart | null) => { setSupportStart(start); _setAccountPage("support"); };
  const toVoucher = (o: DepositOrder) => openSupport({ s: "voucher", order: { orderNo: o.orderNo, amount: o.amount, method: o.method, time: o.time, status: o.status === "Processing" ? "Pending" : o.status } });
  const agentLines = useAgentLines();

  // ---------- Page links: every section has its own address ----------
  // 92flash11.site/earn, /wallet, /account, /vip, /deposit, /login, /register?invitationCode=123 ...
  // Guests opening a members-only link go to /login first, then land on that page after signing in.
  // Signed-in users opening /login or /register go to the home page.
  const TAB_PATH: Record<typeof activeTab, string> = { home: "/", earn: "/earn", promo: "/promotion", wallet: "/wallet", account: "/account" };
  const PAGE_PATH: Record<AccountPage, string> = {
    tx: "/transactions", bets: "/bet-history", notify: "/notification", gift: "/gift", coupons: "/coupons",
    stats: "/game-statistics", guide: "/guide", about: "/about", settings: "/settings", support: "/customer-service", vip: "/vip",
  };
  const currentPath = (() => {
    if (!user && showAuth) return showAuth === "register" ? "/register" : "/login";
    if (showDepositModal) return "/deposit";
    if (showWithdrawModal) return "/withdraw";
    if (historyView) return `/${historyView}-history`;
    if (accountPage) return PAGE_PATH[accountPage];
    return TAB_PATH[activeTab];
  })();
  const pendingPath = useRef<string | null>(null);
  const fromLink = useRef(false);
  const linkReady = useRef(false);
  const [linkTick, setLinkTick] = useState(0);
  const openPath = (raw: string, signedIn: boolean = !!user) => {
    const path = (raw.replace(/\/+$/, "") || "/").toLowerCase();
    setLinkTick((n) => n + 1);
    const tab = (Object.keys(TAB_PATH) as (typeof activeTab)[]).find((k) => TAB_PATH[k] === path);
    const page = (Object.keys(PAGE_PATH) as AccountPage[]).find((k) => PAGE_PATH[k] === path);
    const overlay = ["/deposit", "/withdraw", "/deposit-history", "/withdraw-history"].includes(path);
    const known = path === "/" || path === "/login" || path === "/register" || !!tab || !!page || overlay;
    if (!known) { fromLink.current = true; _setShowDepositModal(false); _setShowWithdrawModal(false); _setHistoryView(null); _setAccountPage(null); _setActiveTab("home"); setShowAuth(null); window.history.replaceState(window.history.state, "", "/"); return; }
    fromLink.current = true;
    if (path === "/login" || path === "/register") {
      if (signedIn) { setShowAuth(null); _setActiveTab("home"); return; }
      setShowAuth(path === "/register" ? "register" : "login");
      return;
    }
    const guestOk = path === "/" || tab === "promo";
    if (!signedIn && !guestOk) { pendingPath.current = path; setShowAuth("login"); return; }
    setShowAuth(null);
    setGuestSheet(false);
    _setShowDepositModal(path === "/deposit");
    _setShowWithdrawModal(path === "/withdraw");
    _setHistoryView(path === "/deposit-history" ? "deposit" : path === "/withdraw-history" ? "withdraw" : null);
    _setAccountPage(page ?? null);
    if (tab) _setActiveTab(tab);
    else if (page) _setActiveTab("account");
    else if (overlay) _setActiveTab("wallet");
  };
  // first load: open the page in the address (old #/register?invitationCode= links still work)
  useEffect(() => {
    if (!authChecked || linkReady.current) return;
    linkReady.current = true;
    const h = window.location.hash;
    if (h.startsWith("#/")) {
      const [hp = "/", hq] = h.slice(1).split("?");
      const q = new URLSearchParams(hq || window.location.search.slice(1));
      const code = q.get("invitationCode") || q.get("invite") || q.get("code");
      const target = hp === "/register" || code ? "/register" : hp;
      window.history.replaceState(window.history.state, "", target + (code ? `?invitationCode=${encodeURIComponent(code)}` : ""));
      openPath(target);
    } else {
      const q = new URLSearchParams(window.location.search);
      openPath(!user && (q.get("invitationCode") || q.get("invite")) ? "/register" : window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authChecked]);
  // keep the address bar in step with the screen
  useEffect(() => {
    if (!linkReady.current) return;
    const replace = fromLink.current;
    fromLink.current = false;
    if (window.location.pathname === currentPath) return;
    const keepQuery = currentPath === "/register" ? window.location.search : "";
    if (replace) window.history.replaceState(window.history.state, "", currentPath + keepQuery);
    else window.history.pushState(window.history.state, "", currentPath + keepQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPath, linkTick]);
  // phone / browser back button
  useEffect(() => {
    const onPop = () => openPath(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  });
  const aviatorBetId = useRef<string | null>(null);

  useEffect(() => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const digits = "0123456789";
    const rnd = (set: string, n: number) => Array.from({ length: n }, () => set[Math.floor(Math.random() * set.length)]).join("");
    let saved: { nickname: string; uid: string; avatar: number; lastLogin: string } | null = null;
    try {
      saved = JSON.parse(localStorage.getItem("winzo_profile") || "null");
    } catch {
      saved = null;
    }
    const now = new Date();
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
    const next = {
      nickname: saved?.nickname || `MEMBER${rnd(chars, 3)}${rnd(digits, 2)}${rnd(chars, 2)}`,
      uid: saved?.uid && /^\d{6}$/.test(saved.uid) ? saved.uid : String(100000 + Math.floor(Math.random() * 900000)),
      avatar: saved?.avatar ?? Math.floor(Math.random() * AVATARS.length),
      lastLogin: fmt(now),
    };
    setProfile(next);
    localStorage.setItem("winzo_profile", JSON.stringify(next));
    const savedLang = localStorage.getItem("winzo_lang");
    if (savedLang) setLanguage(savedLang);
  }, []);

  const updateProfile = (patch: Partial<{ nickname: string; uid: string; avatar: number; lastLogin: string }>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem("winzo_profile", JSON.stringify(next));
      return next;
    });
  };

  const [copyToast, setCopyToast] = useState("");

  // Transactions Log
  const [transactions, setTransactions] = useState<
    { id: string; type: "Deposit" | "Withdraw" | "Win"; amount: number; time: string; status: string }[]
  >([]);

  // Wallet totals: real numbers from the database (successful deposits, paid withdrawals)
  const [walletTotals, setWalletTotals] = useState({ deposit: 0, withdraw: 0 });
  useEffect(() => {
    if (activeTab !== "wallet" || !user) return;
    return SW.poll(async () => {
      const [deps, wds] = await Promise.all([SW.myDeposits(), SW.myWithdrawals()]);
      setWalletTotals({
        deposit: deps.filter((d) => d.status === "Completed").reduce((a, d) => a + (Number(d.amount) || 0), 0),
        withdraw: wds.filter((w) => w.status === "Approved").reduce((a, w) => a + (Number(w.amount) || 0), 0),
      });
    }, 10000);
  }, [activeTab, user?.phone]);

  useRegisterAppWorker();
  const triggerToast = (msg: string) => {
    setCopyToast(msg);
    setTimeout(() => setCopyToast(""), 2500);
  };

  // Restore the session from the server: the balance is always the real one in the database
  useEffect(() => {
    let alive = true;
    (async () => {
      const r = SW.getToken() ? await SW.refreshMe() : { ok: false };
      if (!alive) return;
            if (r.ok && r.player) {
        const pl = r.player as ServerPlayer;
        const u = { phone: pl.phone, balance: Number(pl.balance) || 0, vip: Number(pl.vip) || 0 };
        setUser(u);
        localStorage.setItem("winzo_user", JSON.stringify(u));
        if (pl.uid) updateProfile({ uid: pl.uid }) 
      } else {
        SW.setToken("");
        localStorage.removeItem("winzo_user");
        localStorage.removeItem("pakvip_user");
        localStorage.removeItem("winzo_play_user");
        setUser(null);
      }
      setAuthChecked(true);
    })();
    return () => { alive = false; };
  }, []);

  // Screen-only update. Money changes are done by the server; this just keeps the
  // number on screen in step until the next server refresh.
  const saveUser = (updated: { phone: string; balance: number; vip: number }) => {
    setUser(updated);
    localStorage.setItem("winzo_user", JSON.stringify(updated));
  };

  // Live balance: every server reply and a refresh every 4 seconds keep all devices in sync
  const srvMe = useServerMe();
  useEffect(() => {
    if (!srvMe) return;
    setUser((prev) => {
      if (!prev || prev.phone !== srvMe.phone) return prev;
      if (prev.balance === srvMe.balance && prev.vip === srvMe.vip) return prev;
      const u = { ...prev, balance: srvMe.balance, vip: srvMe.vip };
      localStorage.setItem("winzo_user", JSON.stringify(u));
      return u;
    });
    if (srvMe.uid && profile.uid !== srvMe.uid) updateProfile({ uid: srvMe.uid });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [srvMe]);
  useEffect(() => {
    if (!user?.phone) return;
    return SW.poll(() => { if (!SW.gameCallsPending()) SW.refreshMe(); }, 4000);
  }, [user?.phone]);
  useEffect(() => SW.onSessionLost((code) => {
    localStorage.removeItem("winzo_user");
    setUser(null);
    _setActiveTab("home");
    triggerToast(SW.errorText(code));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  // Daily loss bonus: the server pays it once per day after 12:00 AM (Pakistan time)
  useEffect(() => {
    if (!user?.phone) return;
    SW.claimLossBonus().then((r) => {
      const amt = Number(r.amount) || 0;
      if (r.ok && amt > 0) triggerToast(`Daily loss bonus +Rs ${amt.toLocaleString()} added`);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.phone]);

  // Carousel timer
  useEffect(() => {
    if (homeSlides.length < 2) { setActiveBanner(0); return; }
    const t = setInterval(() => setActiveBanner((prev) => (prev + 1) % homeSlides.length), 4000);
    return () => clearInterval(t);
  }, [homeSlides.length]);

  // Win Go countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setWingoTimer((prev) => {
        if (prev <= 1) {
          setWingoPeriod((p) => p + 1);
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Aviator demo round, with optional automatic cash-out.
  useEffect(() => {
    if (!aviatorRunning || aviatorCrashed || aviatorCashedOut) return;

    const timer = window.setTimeout(() => {
      const next = +(aviatorMultiplier + 0.06).toFixed(2);
      setAviatorMultiplier(next);

      if (next > 1.35 && Math.random() < 0.035) {
        if (aviatorBetId.current) { settleBet(aviatorBetId.current, false, 0); aviatorBetId.current = null; }
        setAviatorCrashed(true);
        setAviatorRunning(false);
        return;
      }

      if (aviatorAutoCashoutEnabled && next >= aviatorAutoCashoutMultiplier && user) {
        const win = Math.floor(aviatorBetAmount * next);
        saveUser({ ...user, balance: user.balance + win });
        if (aviatorBetId.current) { settleBet(aviatorBetId.current, true, win); aviatorBetId.current = null; }
        setAviatorCashedOut(true);
        setAviatorRunning(false);
      }
    }, 100);

    return () => window.clearTimeout(timer);
  }, [
    aviatorRunning,
    aviatorMultiplier,
    aviatorCrashed,
    aviatorCashedOut,
    aviatorAutoCashoutEnabled,
    aviatorAutoCashoutMultiplier,
    aviatorBetAmount,
    user,
    saveUser,
  ]);

  // Lucky Turntable Spin
  const spinTurntable = () => {
    if (turntableSpinning || !user) return;
    setTurntableSpinning(true);
    setTurntablePrize(null);
    const prizes = [
      { label: "Rs 100", amount: 100 },
      { label: "Rs 200", amount: 200 },
      { label: "Rs 500", amount: 500 },
      { label: "Rs 1,000", amount: 1000 },
      { label: "Rs 50", amount: 50 },
      { label: "Rs 2,000", amount: 2000 },
      { label: "Rs 300", amount: 300 },
      { label: "Rs 5,000", amount: 5000 },
    ];
    const pickedIdx = Math.floor(Math.random() * prizes.length);
    const degrees = 360 * 5 + (pickedIdx * 45) + 22.5;
    setTurntableAngle((prev) => prev + degrees);

    setTimeout(() => {
      setTurntableSpinning(false);
      const won = prizes[pickedIdx];
        if (!won) return;
      setTurntablePrize(won.label);
      saveUser({ ...user, balance: user.balance + won.amount });
      addLedger("Turntable bonus", won.amount, "Lucky turntable prize");
    }, 3800);
  };

  // Section Header Component (Pakvip21 style)
  const SectionHeader = ({
    title,
    subtitle,
    moreCount,
    onMore,
  }: {
    title: string;
    subtitle: string;
    moreCount?: number;
    onMore?: () => void;
  }) => (
    <div className="flex items-center justify-between pt-1">
      <div>
        <div className="flex items-center gap-1.5">
          <span className="w-1 h-3.5 rounded-full" style={{ background: THEME.gradient }} />
          <h3 className="text-sm font-black text-[#F5F3F0] uppercase tracking-wide">{title}</h3>
        </div>
        <p className="text-[10px] text-[#A8A5A1] mt-0.5">{subtitle}</p>
      </div>
      {moreCount && (
        <button
          onClick={onMore}
          className="flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold text-[#F08C1A] border border-[#F0960E]/30 bg-[#F0960E]/10 hover:bg-[#F0960E]/20 transition"
        >
          <span>More {moreCount}</span>
          <ChevronRight className="w-3 h-3" />
        </button>
      )}
    </div>
  );

  // 3-Column Poster Card Component (Pakvip21 exact 124x168)
  const GameCard = ({ game }: { game: GameItem }) => (
    <div
      onClick={() => setActiveGame(game)}
      className="group cursor-pointer rounded-xl overflow-hidden border transition-all duration-200 hover:scale-[1.03] active:scale-95 flex flex-col justify-between"
      style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#1A1918]">
        <img
          src={game.img}
          alt={game.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
        />
        {game.isMaintenance && (
          <div className="absolute inset-0 z-10 bg-black/70 flex items-center justify-center">
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-[#D23838] text-white uppercase">Maintenance</span>
          </div>
        )}
        {game.hot && (
          <div className="absolute top-1 right-1">
            <span className="text-[8px] font-black px-1 py-0.2 rounded bg-[#D23838] text-white flex items-center gap-0.5">
              <Flame className="w-2 h-2" />
              HOT
            </span>
          </div>
        )}
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-200">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#FFFFFF] shadow-lg"
            style={{ background: THEME.gradient }}
          >
            <Play className="w-4 h-4 fill-current ml-0.5" />
          </div>
        </div>
      </div>
      <div className="p-1.5 space-y-1 bg-[#222121]">
        <div className="text-[11px] font-bold text-[#F5F3F0] truncate">{game.title}</div>
        <div className="space-y-0.5">
          <div className="flex items-center justify-between text-[9px] font-semibold text-[#BDB9B3]">
            <span>RTP</span>
            <span className="font-mono font-extrabold text-[#F5B73B]">{game.rtp}</span>
          </div>
          <div className="w-full h-1 bg-[#454037] rounded-full overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: game.rtp,
                background: THEME.gradient,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );

  if (!authChecked) return <PageLoader />;
  if (!user && showAuth) {
    return (
      <AuthScreen
        key={showAuth}
        initialMode={showAuth}
        onBack={() => { pendingPath.current = null; setShowAuth(null); }}
        onMode={(m) => { if (window.location.pathname !== `/${m}`) window.history.replaceState(window.history.state, "", m === "register" ? "/register" + window.location.search : "/login"); }}
        onAuth={(u) => {
          setShowAuth(null);
          saveUser({ phone: u.phone, balance: u.balance, vip: u.vip });
          ensureSeeded();
                    if (u.isNew) {
            const L = "ABCDEFGHJKLMNPQRSTUVWXYZ";
            const r = (n: number, set: string) => Array.from({ length: n }, () => set[Math.floor(Math.random() * set.length)]).join("");
            updateProfile({ nickname: `MEMBER${r(3, L)}${r(2, "0123456789")}${r(2, L)}`, uid: u.uid || String(100000 + Math.floor(Math.random() * 900000)) });
          } else if (u.uid) {
            updateProfile({ uid: u.uid });
          }
          const next = pendingPath.current;
          pendingPath.current = null;
          if (next) openPath(next, true); else _setActiveTab("home");
          triggerToast(u.isNew ? "Registration successful!" : "Login successful!");
          const pops = loadAdminContent();
          if (pops.length > 0) setPopupIdx(0);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#1A1918]">
    <div
      className="relative mx-auto w-full max-w-md min-h-screen text-[#F5F3F0] font-sans select-none pb-24 antialiased md:border-x md:border-[#454037] md:shadow-[0_0_60px_rgba(0,0,0,0.6)]"
      style={{ backgroundColor: THEME.bgL1 }}
      dir="ltr"
    >
      {/* Login popups (set in Admin > Promotions > Login Popups) */}
      {popupIdx !== null && loginPopups[popupIdx] && (
        <div className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="relative w-full max-w-[320px] animate-in fade-in zoom-in duration-200">
            <button
              onClick={() => setPopupIdx(popupIdx + 1 < loginPopups.length ? popupIdx + 1 : null)}
              className="absolute -top-3 -right-3 z-10 w-8 h-8 rounded-full bg-black/80 border border-white/30 text-white flex items-center justify-center"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
            <img src={loginPopups[popupIdx].imageUrl} alt={loginPopups[popupIdx].title} className="w-full rounded-2xl shadow-2xl border border-[#454037]" />
            {loginPopups.length > 1 && (
              <div className="mt-3 flex justify-center gap-1.5">
                {loginPopups.map((p, i) => (
                  <span key={p.id} className={`h-1.5 rounded-full ${i === popupIdx ? "w-4 bg-[#F0960E]" : "w-1.5 bg-white/30"}`} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {copyToast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-full bg-[#17B15E] text-white text-xs font-bold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{copyToast}</span>
        </div>
      )}

      {/* ============================================================== */}
      {/* 1. TOP HEADER (pakvip21.com layout)                            */}
      {/* ============================================================== */}
      {activeTab === "home" && (
      <header
        className="sticky top-0 z-40 h-14 px-3 flex items-center justify-between gap-2 border-b shadow-[0_2px_12px_rgba(0,0,0,0.35)]"
        style={{ background: THEME.bgL2, borderColor: THEME.border }}
      >
        {/* Left: Star Club logo */}
        <div className="flex items-center min-w-0">
          <img src="/logo-92flash.png" alt="Star Club" className="h-[40px] w-[40px] flex-shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(240,150,14,0.35)]" />
          <span
            className="ml-1.5 text-[20px] font-black italic tracking-wide whitespace-nowrap"
            style={{ background: "linear-gradient(180deg, #FFF3B0 0%, #F7C948 45%, #D9931A 100%)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", filter: "drop-shadow(0 1px 2px rgba(0,0,0,.45))" }}
          >
            Star Club
          </span>
        </div>

        {/* Right: notification + balance */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => setAccountPage("notify")}
            className="relative w-9 h-9 rounded-full flex items-center justify-center text-[#F0960E] border border-white/[0.06] bg-[#2B2A28] active:scale-95 transition"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#F2554F] ring-2 ring-[#454037]" />
          </button>
          {user ? (
          <div
            className="h-9 px-3.5 flex items-center rounded-full border"
            style={{ backgroundColor: THEME.bgL3, borderColor: "rgba(240,150,14,0.35)" }}
          >
            <span className="text-[13px] font-black text-[#F5F3F0] tabular-nums whitespace-nowrap">
              Rs {(user?.balance ?? 0).toLocaleString()}
            </span>
          </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button onClick={() => askLogin("login")} className="h-8 px-3 rounded-full text-[12px] font-bold border border-[#F0960E] text-[#F08C1A] active:scale-95 transition">Log in</button>
              <button onClick={() => askLogin("register")} className="h-8 px-3 rounded-full text-[12px] font-bold text-[#FFFFFF] active:scale-95 transition" style={{ background: "linear-gradient(90deg,#F0960E 0%,#F5B73B 100%)" }}>Register</button>
            </div>
          )}
        </div>
      </header>
      )}

      {/* ============================================================== */}
      {/* 2. TAB CONTENT SWITCHER                                        */}
      {/* ============================================================== */}
      <main className="max-w-md mx-auto px-2.5 pt-2">
        {/* ============================================================== */}
        {/* TAB 1: HOME SECTION                                           */}
        {/* ============================================================== */}
        {activeTab === "home" && (
          <div className="space-y-4">
            {/* Banner Carousel (pictures set in Admin > Promotions > Home Top Slider) */}
            {homeSlides.length > 0 && (
            <section className="relative -mx-1 rounded-2xl overflow-hidden border shadow-lg" style={{ borderColor: THEME.border }}>
              {/* Fixed-size frame: the page never moves. Any picture size fits fully inside,
                  and empty space is filled with a blurred copy of the same picture. */}
              <div className="relative aspect-[657/310] w-full bg-[#1A1918] overflow-hidden">
                <div className="flex h-full transition-transform duration-500 ease-out" style={{ transform: `translateX(-${(activeBanner % homeSlides.length) * 100}%)` }}>
                  {homeSlides.map((sl) => (
                    <div key={sl.id} className="relative w-full h-full flex-shrink-0 overflow-hidden">
                      <img src={sl.imageUrl} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover scale-110 blur-md opacity-70" />
                      <img src={sl.imageUrl} alt={sl.title} className="relative w-full h-full object-contain" />
                    </div>
                  ))}
                </div>
              </div>
              {homeSlides.length > 1 && (
                <div className="absolute bottom-2 right-3 flex items-center gap-1 z-20">
                  {homeSlides.map((sl, i) => (
                    <button
                      key={sl.id}
                      onClick={() => setActiveBanner(i)}
                      className={`h-1 rounded-full transition-all ${activeBanner % homeSlides.length === i ? "w-4 bg-[#F0960E]" : "w-1 bg-[#3B3833]"}`}
                    />
                  ))}
                </div>
              )}
            </section>
            )}

            {/* Notice Marquee */}
            <section
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs"
              style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}
            >
              <img
                src="/pakvip/images/noticeBarSpeaker-Cfctxsme.svg"
                alt="Speaker"
                className="w-4 h-4 flex-shrink-0"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = "none";
                }}
              />
              <Volume2 className="w-4 h-4 text-[#F08C1A] flex-shrink-0 [img:not([style*='display: none'])~&]:hidden" />
              <div className="flex-1 overflow-hidden whitespace-nowrap">
                <div className="inline-block animate-[marquee_20s_linear_infinite] text-[#A8A5A1] text-[11px]">
                  Welcome to Star Club Official Platform! Instant JazzCash & EasyPaisa deposits & withdrawals active 24/7 with zero fee. Download the Star Club app to claim Rs 500 bonus!
                </div>
              </div>
              <button
                onClick={() => setShowNoticeModal(true)}
                className="flex-shrink-0 px-2 py-0.5 rounded text-[10px] font-bold text-[#FFFFFF]"
                style={{ background: THEME.gradient }}
              >
                Detail
              </button>
            </section>

            {/* 3D Category Bar (pakvip21 exact) */}
            <section className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
              {CATEGORIES.map((cat) => {
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => {
                      setSelectedCategory(cat.id);
                      const el = document.getElementById(`sec-${cat.id}`);
                      if (el) el.scrollIntoView({ behavior: "smooth" });
                    }}
                    className={`flex-shrink-0 flex flex-col items-center justify-center p-1.5 rounded-xl transition border min-w-[62px] ${
                      isSelected
                        ? "border-[#F0960E] bg-[#F0960E]/15 shadow-[0_0_10px_rgba(240,150,14,0.3)]"
                        : "border-transparent bg-[#222121] hover:border-[#454037] active:scale-95"
                    }`}
                  >
                    <div className="w-11 h-11 rounded-lg flex items-center justify-center overflow-hidden mb-1">
                      <img
                        src={cat.img}
                        alt={cat.label}
                        className="w-10 h-10 object-contain drop-shadow"
                        loading="lazy"
                      />
                    </div>
                    <span
                      className={`text-[10px] font-bold truncate max-w-[64px] ${
                        isSelected ? "text-[#F08C1A]" : "text-[#A8A5A1]"
                      }`}
                    >
                      {cat.label}
                    </span>
                  </button>
                );
              })}
            </section>

            {/* Section 1: Recommended Games */}
            <section id="sec-popular" className="space-y-2">
              <SectionHeader
                title="Recommended Games"
                subtitle="The most popular electronic games among Pakistani players"
              />
              <div className="grid grid-cols-3 gap-2">
                {view(RECOMMENDED_GAMES).map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>

            {/* Section 2: Top Games */}
            <section className="space-y-2">
              <SectionHeader title="Top Games" subtitle="Recently played and trending games" />
              <div className="grid grid-cols-3 gap-2">
                {view(TOP_GAMES).map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>

            {/* Section 3: Lottery */}
            <section id="sec-lottery" className="space-y-2">
              <SectionHeader
                title="Lottery"
                subtitle="Fair and diverse lottery gameplay"
                moreCount={5}
                onMore={() => {
                  const wg = LOTTERY_GAMES.find((g) => g.id === "wingo-30s");
                  if (wg) setActiveGame(wg);
                }}
              />
              <div className="grid grid-cols-3 gap-2">
                {view(LOTTERY_GAMES).map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>

            {/* Section 4: Original (Mini Games) */}
            <section id="sec-original" className="space-y-2">
              <SectionHeader
                title="Original"
                subtitle="The games are independently developed by Star Club, fun, fair, and safe"
              />
              <div className="grid grid-cols-3 gap-2">
                {view(ORIGINAL_GAMES).map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>

            {/* Section 5: Slots */}
            <section id="sec-slots" className="space-y-2">
              <SectionHeader
                title="Slots"
                subtitle="Online real-time game dealers, all verified fair games"
              />
              {/* Vendor Filter Buttons */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {["ALL", "JILI", "BGAMING", "INOUT", "CQ9", "JDB", "TURBO", "PP"].map((prov) => (
                  <button
                    key={prov}
                    onClick={() => setSlotVendor(prov)}
                    className={`flex-shrink-0 text-[9px] font-mono font-bold px-2 py-0.5 rounded-md border transition ${
                      slotVendor === prov
                        ? "bg-[#F0960E] text-[#FFFFFF] border-transparent font-black"
                        : "bg-[#2B2A28] text-[#A8A5A1] border-[#454037] hover:text-[#F5F3F0]"
                    }`}
                  >
                    {prov}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {view(SLOT_GAMES).filter((g) => slotVendor === "ALL" || g.provider.toUpperCase().includes(slotVendor)).map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>

            {/* Section 6: Fishing */}
            <section id="sec-fishing" className="space-y-2">
              <SectionHeader
                title="Fishing"
                subtitle="Classic arcade gameplay, super cool special effects"
              />
              <div className="grid grid-cols-3 gap-2">
                {view(FISHING_GAMES).map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>

            {/* Section 7: Casino */}
            <section id="sec-casino" className="space-y-2">
              <SectionHeader title="Casino" subtitle="Real dealers, immersive experience" />
              <div className="grid grid-cols-3 gap-2">
                {view(CASINO_GAMES).map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>

            {/* Section 8: PVC */}
            <section id="sec-pvc" className="space-y-2">
              <SectionHeader title="PVC" subtitle="Traditional card games" moreCount={2} />
              <div className="grid grid-cols-3 gap-2">
                {view(PVC_GAMES).map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>

            {/* Section 9: Winning Information (pakvip21 winner.vue) */}
            <section
              className="rounded-2xl p-3 border space-y-2"
              style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-[#17B15E] animate-ping" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#F5F3F0]">
                    Winning information
                  </h3>
                </div>
                <span className="text-[10px] text-[#F08C1A] font-mono font-bold">● Live Broadcast</span>
              </div>
              <div className="space-y-1.5">
                {LIVE_WINNERS.map((w, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2 rounded-xl text-xs border transition hover:border-[#F0960E]/30"
                    style={{ backgroundColor: THEME.bgL3, borderColor: THEME.border }}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black bg-gradient-to-br from-[#2B2A28] to-[#1A1918] border border-[#454037] text-[#F08C1A]">
                        {idx + 1}
                      </div>
                      <div>
                        <div className="font-mono text-[11px] text-[#F5F3F0] font-semibold">{w.user}</div>
                        <div className="text-[9px] text-[#A8A5A1]">{w.game} • {w.time}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-[#F0960E] font-mono">{w.amount}</div>
                      <span className="text-[8px] font-semibold text-[#0F8A4C]">Paid to JazzCash/EP</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Section 10: Today's Earnings Chart (pakvip21 DailyProfitRank) */}
            <section
              className="rounded-2xl p-3.5 border space-y-3"
              style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-[#F0960E]" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#F5F3F0]">
                    Today's Earnings Ranking
                  </h3>
                </div>
                <span className="text-[10px] text-[#F08C1A] font-mono font-bold">Daily Profit</span>
              </div>

              {/* 3D Authentic Top 3 Podium */}
              <div className="grid grid-cols-3 gap-2 text-center pt-3 items-end">
                {/* Rank 2 (Left, Silver) */}
                <div className="p-2.5 rounded-xl border flex flex-col justify-end bg-[#222121]" style={{ borderColor: THEME.border }}>
                  <div className="relative mx-auto mb-1">
                    <div className="w-9 h-9 rounded-full bg-[#9EA2A8]/20 border-2 border-[#D8CBBE] text-[#A8A5A1] flex items-center justify-center font-black text-sm">
                      2
                    </div>
                  </div>
                  <span className="text-[10px] text-[#F5F3F0] font-bold truncate">92321***410</span>
                  <span className="text-[9px] text-[#A8A5A1]">Silver VIP</span>
                  <span className="text-xs font-black text-[#F0960E] font-mono mt-1">Rs 1,740,200</span>
                </div>

                {/* Rank 1 (Center, Elevated, Gold) */}
                <div className="p-3.5 rounded-xl border-2 border-[#F5B73B] flex flex-col justify-end bg-[#222121] shadow-[0_0_20px_rgba(245,183,59,0.35)] relative -top-2">
                  <Crown className="w-5 h-5 text-[#F0960E] mx-auto mb-0.5 animate-bounce" />
                  <div className="relative mx-auto mb-1">
                    <div className="w-10 h-10 rounded-full bg-[#F5B73B] text-[#FFFFFF] flex items-center justify-center font-black text-base shadow-lg">
                      1
                    </div>
                  </div>
                  <span className="text-[11px] text-[#F5F3F0] font-black truncate">92300***892</span>
                  <span className="text-[9px] text-[#F0960E] font-bold">Crown Champion</span>
                  <span className="text-sm font-black text-[#F08C1A] font-mono mt-1">Rs 2,890,500</span>
                </div>

                {/* Rank 3 (Right, Bronze) */}
                <div className="p-2.5 rounded-xl border flex flex-col justify-end bg-[#222121]" style={{ borderColor: THEME.border }}>
                  <div className="relative mx-auto mb-1">
                    <div className="w-9 h-9 rounded-full bg-[#DD9138]/20 border-2 border-[#DD9138] text-[#DD9138] flex items-center justify-center font-black text-sm">
                      3
                    </div>
                  </div>
                  <span className="text-[10px] text-[#F5F3F0] font-bold truncate">92345***653</span>
                  <span className="text-[9px] text-[#A8A5A1]">Bronze VIP</span>
                  <span className="text-xs font-black text-[#F0960E] font-mono mt-1">Rs 960,000</span>
                </div>
              </div>

              {/* Ranks 4 to 7 Leaderboard List */}
              <div className="space-y-1 pt-1 border-t border-[#454037]">
                {[
                  { rank: 4, user: "92314***901", profit: "Rs 680,400" },
                  { rank: 5, user: "92333***219", profit: "Rs 520,000" },
                  { rank: 6, user: "92308***544", profit: "Rs 445,100" },
                  { rank: 7, user: "92318***872", profit: "Rs 389,000" },
                ].map((item) => (
                  <div key={item.rank} className="flex items-center justify-between p-2 rounded-lg bg-[#2B2A28] text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-4 text-center font-mono font-bold text-[#A8A5A1]">{item.rank}</span>
                      <span className="text-[#F5F3F0] font-mono text-[11px]">{item.user}</span>
                    </div>
                    <span className="font-mono font-bold text-[#F08C1A] text-xs">{item.profit}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Section 11: PAKVIP Platform Info & Basic Tools */}
            <section
              className="rounded-2xl p-3.5 border space-y-3 text-xs"
              style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-black text-[#F5F3F0] uppercase tracking-wider text-[11px]">
                  Star Club Official Platform Tools
                </h3>
                <span className="text-[9px] text-[#FFDE30]">starclub</span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center text-[#A8A5A1]">
                <div onClick={() => triggerToast("Language: English (Pakistan)")} className="p-2 rounded-xl bg-[#2B2A28] cursor-pointer hover:text-[#F5F3F0] transition">
                  <Globe className="w-4 h-4 mx-auto mb-1 text-[#F08C1A]" />
                  <span className="text-[10px] font-bold">Language</span>
                </div>
                <div onClick={() => setShowNoticeModal(true)} className="p-2 rounded-xl bg-[#2B2A28] cursor-pointer hover:text-[#F5F3F0] transition">
                  <Bell className="w-4 h-4 mx-auto mb-1 text-[#F0960E]" />
                  <span className="text-[10px] font-bold">Notice</span>
                </div>
                <div onClick={() => setShowSupportModal(true)} className="p-2 rounded-xl bg-[#2B2A28] cursor-pointer hover:text-[#F5F3F0] transition">
                  <Headphones className="w-4 h-4 mx-auto mb-1 text-[#17B15E]" />
                  <span className="text-[10px] font-bold">24/7 CS</span>
                </div>
                <div onClick={() => alert("Star Club v3.8.2 Official Pakistani Gaming Platform")} className="p-2 rounded-xl bg-[#2B2A28] cursor-pointer hover:text-[#F5F3F0] transition">
                  <HelpCircle className="w-4 h-4 mx-auto mb-1 text-[#A8A5A1]" />
                  <span className="text-[10px] font-bold">About</span>
                </div>
              </div>

              {/* Responsible Gaming & License Notice */}
              <div className="p-3 rounded-xl bg-[#1A1918]/60 border border-[#454037] space-y-1">
                <div className="flex items-center gap-1.5 text-[#17B15E]">
                  <ShieldCheck className="w-4 h-4" />
                  <span className="font-bold text-[10px]">Certified Fair Play & 100% Guaranteed Payouts</span>
                </div>
                <p className="text-[9px] text-[#A8A5A1] leading-tight">
                  Star Club is officially licensed. Fast deposits and withdrawals via JazzCash, EasyPaisa, and Bank Transfer with 0% processing fee. 18+ Only.
                </p>
              </div>
            </section>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB: EARN SECTION (agency / invite & earn)                    */}
        {/* ============================================================== */}
        {activeTab === "earn" && user && (() => {
          // invitation code: its own 11-digit number, separate from the 6-digit UID
          const inviteCode = myInviteCode;
          // default directly to the requested domain
          const siteBase = (() => {
            const LIVE = "https://92flash11.site";
            let base = (readAdmin<string>("winzo_admin_site_url") || "").trim().replace(/\/+$/, "");
            // the old lovable.app address is retired: links now use 92flash11.site
            if (/winzovip11|lovable\.app/i.test(base)) base = LIVE;
            if (!base) {
              const o = window.location.origin;
              // preview / editor addresses can't be opened by other people, so use the live site
              base = /lovableproject\.com|lovable\.app|id-preview|localhost|127\.0\.0\.1/i.test(o) ? LIVE : o;
            }
            if (!/^https?:\/\//i.test(base)) base = "https://" + base;
            // lovable.app sites have no "www." address — it gives "site can't be reached"
            return base.replace(/^(https?:\/\/)www\.([^/]+\.lovable\.app)/i, "$1$2");
          })();
          const inviteLink = `${siteBase}/register?invitationCode=${inviteCode}`;
          const copy = (text: string, msg: string) => {
            navigator.clipboard.writeText(text);
            triggerToast(msg);
          };
          const ag = agent;
          const ys0 = ag?.yesterday ?? SW.emptyAgentStats;
          // put the per-level deposit figures in; Earn then takes Direct out of the team total
          const fixLv = <T extends { direct: SW.AgentSide; team: SW.AgentSide }>(x: T, day: string): T => {
            const lv = lvDep[day];
            if (!lv) return x;
            return {
              ...x,
              direct: { ...x.direct, depositors: lv.d1.depositors, deposit: lv.d1.deposit, first: lv.d1.first },
              team: { ...x.team, depositors: Math.max(lv.all.depositors, lv.d1.depositors), deposit: Math.max(lv.all.deposit, lv.d1.deposit), first: Math.max(lv.all.first, lv.d1.first) },
            };
          };
          const pkDayOf = (offset: number) => new Date(Date.now() + 5 * 3600 * 1000 - offset * 86400 * 1000).toISOString().slice(0, 10);
          const ys = fixLv(ys0, ag?.day || pkDayOf(1));
          const liveFixed = agentLive ? fixLv(agentLive, agentLive.day || pkDayOf(0)) : agentLive;
          const rs = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          const subStatsFor = (x: SW.AgentSide) => [
            { label: "Number of register", value: String(x.register), color: "#F5F3F0" },
            { label: "Deposit number", value: String(x.depositors), color: "#17B15E" },
            { label: "Deposit amount", value: rs(x.deposit), color: "#FFB300" },
            { label: "Number of people making first deposit", value: String(x.first), color: "#F5F3F0" },
          ];
          const menu: { key: string; label: string; icon: typeof Gift; color: string; action: () => void; expandable?: boolean }[] = [
            { key: "partner", label: "Partner rewards", icon: Gift, color: "#F2554F", action: () => setPartnerOpen(true) },
            { key: "code", label: "Copy invitation code", icon: Copy, color: "#F08C1A", action: () => copy(inviteCode, "Invitation code copied!") },
            { key: "subdata", label: "Subordinate data", icon: Users, color: "#3FA9F5", action: () => triggerToast("No subordinate data yet") },
            { key: "commission", label: "Commission detail", icon: Receipt, color: "#FFB300", action: () => setEarnOpen(earnOpen === "commission" ? null : "commission"), expandable: true },
            { key: "rules", label: "Invitation rules", icon: FileText, color: "#F0960E", action: () => setEarnOpen(earnOpen === "rules" ? null : "rules"), expandable: true },
            { key: "agent", label: "Agent line customer service", icon: Headphones, color: "#F08C1A", action: () => setShowSupportModal(true) },
            { key: "rebate", label: "Rebate ratio", icon: Percent, color: "#B17CFF", action: () => setEarnOpen(earnOpen === "rebate" ? null : "rebate"), expandable: true },
          ];
          return (
          <div className="animate-in fade-in duration-200">
            <EarnMain
              money={(n) => `Rs${rs(n)}`}
              yesterdayCommission={ag?.yesterday_commission ?? 0}
              totalCommission={ag?.total_commission ?? 0}
              weekCommission={ag?.week_commission ?? 0}
              teamBetYesterday={ys.team_bet}
              direct={ys.direct}
              team={ys.team}
              directMembers={ys.direct.members}
              teamMembers={ys.team.members}
              day={ag?.day}
              slide={earnSlide}
              setSlide={setEarnSlide}
              inviteCode={inviteCode}
              onInviteLink={() => copy(inviteLink, "Invitation link copied!")}
              onCopyCode={() => copy(inviteCode, "Invitation code copied!")}
              onPartner={() => setPartnerOpen(true)}
              onSubordinate={() => setSubOpen(true)}
              live={liveFixed}
              onAgentService={() => setShowSupportModal(true)}
              open={earnOpen}
              setOpen={setEarnOpen}
              history={ag?.history ?? []}
              salaryBalance={Math.max(ag?.salary_balance ?? 0, extraBal.salary)}
              advanceBalance={extraBal.advance}
              showSalary={extraSeen.salary}
              showAdvance={extraSeen.advance}
              headAgent={ag?.rank === "head"}
              onSalaryWithdraw={openSalaryWithdraw}
            />
            {subOpen && <SubordinateData onClose={() => setSubOpen(false)} onToast={triggerToast} />}
            {partnerOpen && (
              <PartnerRewards
                inviteLink={inviteLink}
                onClose={() => setPartnerOpen(false)}
                onToast={triggerToast}
                onRewarded={() => { if (SW.getToken()) SW.refreshMe(); }}
              />
            )}
            {salaryOpen && (
              <div className="fixed inset-0 z-[80] bg-black/70 flex items-end justify-center" onClick={() => setSalaryOpen(false)}>
                <div className="w-full max-w-md rounded-t-3xl p-5 space-y-3" style={{ backgroundColor: THEME.bgL2 }} onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[15px] font-black text-[#F5F3F0]">Withdraw agent reward</h3>
                    <button onClick={() => setSalaryOpen(false)} className="text-[#A8A5A1] text-sm">Close</button>
                  </div>
                  <div className="text-[12px] text-[#A8A5A1]">Agent reward balance <b className="text-[#FFB300]">Rs {rs(Math.max(ag?.salary_balance ?? 0, extraBal.salary))}</b></div>
                  {salaryAccounts.length === 0 ? (
                    <div className="text-[12px] text-[#F2554F]">No withdrawal account bound. Bind one in Wallet → Withdraw first.</div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {salaryAccounts.map((a) => (
                        <button key={a.method} onClick={() => setSalaryMethod(a.method)} className={`p-2.5 rounded-xl border text-left ${salaryMethod === a.method ? "border-[#F0960E] bg-[#F0960E]/10" : "border-[#454037]"}`}>
                          <div className="text-[12px] font-bold text-[#F5F3F0] capitalize">{a.method}</div>
                          <div className="text-[10.5px] text-[#A8A5A1] font-mono">{a.account}</div>
                        </button>
                      ))}
                    </div>
                  )}
                  <input value={salaryAmount} onChange={(e) => setSalaryAmount(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" placeholder="Amount (Rs 500 - 50,000)" className="w-full h-11 px-3 rounded-xl bg-black/30 border border-[#454037] text-white text-[14px] outline-none" />
                  <button disabled={salaryBusy} onClick={submitSalaryWithdraw} className="w-full py-3 rounded-full text-[14px] font-black text-[#FFFFFF] disabled:opacity-60" style={{ background: THEME.gradient }}>{salaryBusy ? "Submitting…" : "Withdraw agent reward"}</button>
                  {(ag?.salaries.length ?? 0) > 0 && (
                    <div className="pt-1">
                      <div className="text-[11px] font-bold text-[#A8A5A1] mb-1">Agent reward history</div>
                      <div className="max-h-36 overflow-y-auto space-y-1">
                        {ag!.salaries.map((x, i) => (
                          <div key={i} className="flex justify-between text-[11px] px-2 py-1.5 rounded-lg bg-black/20">
                            <span className="text-[#A8A5A1]">{x.day} · {x.rate}%</span>
                            <span className="font-bold text-[#17B15E]">+Rs {rs(x.amount)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          );
        })()}

        {/* ============================================================== */}
        {/* TAB: PROMOTION SECTION (horizontal feature banners)           */}
        {/* ============================================================== */}
        {activeTab === "promo" && (
          <div className="space-y-3.5 animate-in fade-in duration-200">
            <h2 className="text-sm font-black uppercase text-[#F5F3F0] px-1">Promotions</h2>
            <div className="flex flex-col gap-3 pb-2">
              {promoOverride && promoOverride.length === 0 && (
                <div className="py-10 text-center text-[12px] text-[#A8A5A1]">No promotions right now.</div>
              )}
              {promoOverride && promoOverride.map((b) => (
                <button
                  key={b.id}
                  onClick={() => { if ((b.targetLink || "").toLowerCase().includes("deposit")) setShowDepositModal(true); }}
                  className="relative w-full rounded-2xl overflow-hidden border text-left active:scale-[0.98] transition-transform"
                  style={{ borderColor: THEME.border }}
                >
                  <img src={b.imageUrl} alt={b.title} className="w-full h-auto block" />
                </button>
              ))}
              {!promoOverride && PROMO_BANNERS.map((b) => (
                <button
                  key={b.id}
                  onClick={() => {
                    if (b.action === "deposit") {
                      setShowDepositModal(true);
                      return;
                    }
                    const all = [...RECOMMENDED_GAMES, ...TOP_GAMES, ...LOTTERY_GAMES, ...ORIGINAL_GAMES, ...SLOT_GAMES, ...FISHING_GAMES, ...CASINO_GAMES, ...PVC_GAMES];
                    const g = all.find((x) => x.id === b.gameId);
                    if (g) setActiveGame(g);
                  }}
                  className="relative w-full h-36 rounded-2xl overflow-hidden border text-left active:scale-[0.98] transition-transform"
                  style={{ borderColor: THEME.border, background: b.gradient }}
                >
                  <img src={b.img} alt={b.title} className="absolute right-0 top-0 h-full w-1/2 object-cover opacity-90" />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-transparent" />
                  <div className="relative z-10 h-full p-4 flex flex-col justify-between max-w-[60%]">
                    <span className="self-start text-[9px] font-black px-2 py-0.5 rounded-full bg-[#F0960E] text-[#FFFFFF] uppercase">
                      {b.tag}
                    </span>
                    <div>
                      <h3 className="text-base font-black text-[#F5F3F0] leading-tight">{b.title}</h3>
                      <p className="text-[11px] text-[#F5F3F0]/80 mt-0.5">{b.subtitle}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 4: WALLET SECTION (pakvip21.com/#/wallet)                  */}
        {/* ============================================================== */}
        {activeTab === "wallet" && user && (
          <div className="animate-in fade-in duration-200">
            <WalletMain
              mainBalance={user?.balance ?? 0}
              thirdParty={0}
              salaryBalance={extraBal.salary}
              advanceBalance={extraBal.advance}
              showSalary={extraSeen.salary}
              showAdvance={extraSeen.advance}
              onSalaryWithdraw={() => { setActiveTab("earn"); openSalaryWithdraw(); }}
              totalDeposit={walletTotals.deposit}
              totalWithdraw={walletTotals.withdraw}
              money={(n) => `Rs${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              onTransfer={async () => { if (SW.getToken()) { await SW.refreshMe(); loadExtraBal(); } triggerToast("All 3rd party balances moved to your Main wallet"); }}
              onDeposit={() => { setWalletSubTab("deposit"); setShowDepositModal(true); }}
              onWithdraw={() => setShowWithdrawModal(true)}
              onDepositHistory={() => setHistoryView("deposit")}
              onWithdrawHistory={() => setHistoryView("withdraw")}
            />
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 5: ACCOUNT SECTION (pakvip21.com/#/main)                   */}
        {/* ============================================================== */}
        <GuestLoginSheet open={!user && guestSheet} onClose={() => setGuestSheet(false)} onLogin={() => { setGuestSheet(false); askLogin("login"); }} />
        {activeTab === "account" && user && (
          <div className="animate-in fade-in duration-200">
            <AccountMain
              nickname={profile.nickname}
              uid={srvMe?.uid || profile.uid}
              vip={user?.vip || 0}
              lastLogin={profile.lastLogin}
              balance={user?.balance ?? 0}
              salaryBalance={extraBal.salary}
              advanceBalance={extraBal.advance}
              showSalary={extraSeen.salary}
              showAdvance={extraSeen.advance}
              avatar={<img src={(AVATARS[profile.avatar] ?? AVATARS[0])?.img} alt="Avatar" className="w-full h-full object-cover" draggable={false} />}
              avatarBg={(AVATARS[profile.avatar] ?? AVATARS[0])?.bg}
              language={language}
              onAvatar={() => setShowAvatarPicker(true)}
              onCopyUid={() => { navigator.clipboard.writeText(srvMe?.uid || profile.uid); triggerToast("UID copied!"); }}
              onRefresh={async () => { if (SW.getToken()) { await SW.refreshMe(); loadExtraBal(); } triggerToast("Balance refreshed"); }}
              onWallet={() => setActiveTab("wallet")}
              onDeposit={() => setShowDepositModal(true)}
              onWithdraw={() => setShowWithdrawModal(true)}
              onVip={() => setAccountPage("vip")}
              onGameHistory={() => setAccountPage("bets")}
              onTransactions={() => setAccountPage("tx")}
              onDepositHistory={() => setHistoryView("deposit")}
              onWithdrawHistory={() => setHistoryView("withdraw")}
              onNotifications={() => setAccountPage("notify")}
              onGifts={() => setAccountPage("gift")}
              onCoupons={() => setAccountPage("coupons")}
              onGameStats={() => setAccountPage("stats")}
              onLanguage={() => setShowLanguagePicker(true)}
              onSettings={() => setAccountPage("settings")}
              onFeedback={() => openAfterLoading(() => openSupport(null))}
              onAnnouncement={() => setAccountPage("notify")}
              onCustomerService={() => openAfterLoading(() => openSupport(null))}
              onGuide={() => setAccountPage("guide")}
              onAbout={() => setAccountPage("about")}
              extraTop={!!user?.phone && srvMe?.is_admin ? (
                <a href="/admin" className="flex items-center justify-between px-3.5 py-3 rounded-[10px] bg-[#222121] border border-[#DD9138]/50">
                  <span className="text-[13px] font-bold text-[#F5F3F0]">Operator Console <span className="ml-1 text-[9px] px-1.5 py-0.5 rounded bg-[#DD9138] text-white font-black">ADMIN</span></span>
                  <span className="text-[12px] font-bold text-[#F08C1A]">Open →</span>
                </a>
              ) : null}
              onLogout={() => {
                setPageLoading(true);
                  setTimeout(() => {
                    SW.logout();
                    localStorage.removeItem("winzo_user"); localStorage.removeItem("pakvip_user");
                    localStorage.removeItem("winzo_play_user");
                    setPageLoading(false);
                    setUser(null);
                    _setActiveTab("home");
                    setShowAuth("login");
                  }, randomLoadMs());
              }}
            />
          </div>
        )}
      </main>


      {/* ============================================================== */}
      {/* 4. AUTHENTIC 5-TAB BOTTOM NAVIGATION BAR (pakvip21 exact)     */}
      {/* ============================================================== */}
      {activeTab === "home" && <DownloadAppBar toast={triggerToast} />}
      {/* ============================================================== */}
      <nav
        className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-40 border-t backdrop-blur-lg"
        style={{ backgroundColor: `${THEME.bgL2}F8`, borderColor: THEME.border }}
      >
        <div className="max-w-md mx-auto px-2 pt-2 pb-1.5 flex items-center justify-between relative">
          <button
            onClick={() => setActiveTab("earn")}
            className={`flex flex-col items-center gap-0.5 transition w-16 ${
              activeTab === "earn" ? "text-[#F5F3F0]" : "text-[#A8A5A1]"
            }`}
          >
            <NavIcon kind="earn" active={activeTab === "earn"} />
            <span className="text-[11px] font-medium">Earn</span>
          </button>
          <button
            onClick={() => setActiveTab("promo")}
            className={`flex flex-col items-center gap-0.5 transition w-16 ${
              activeTab === "promo" ? "text-[#F5F3F0]" : "text-[#A8A5A1]"
            }`}
          >
            <NavIcon kind="promo" active={activeTab === "promo"} />
            <span className="text-[11px] font-medium">Promotion</span>
          </button>
          {/* Center Home: light-gold pill with a dark controller, like 92coco */}
          <button
            onClick={() => {
              setActiveTab("home");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            aria-label="Home"
            className="w-16 flex items-center justify-center active:scale-95 transition-transform"
          >
            <span
              className="w-[64px] h-[41px] rounded-full flex items-center justify-center"
              style={{ background: activeTab === "home" ? "linear-gradient(90deg,#F5B73B 0%,#F5853B 100%)" : "linear-gradient(90deg,#3B3833 0%,#2B2A28 100%)", boxShadow: activeTab === "home" ? "0 2px 8px rgba(240,150,14,.35)" : undefined }}
            >
              <NavHomeIcon active={activeTab === "home"} />
            </span>
          </button>
          <button
            onClick={() => setActiveTab("wallet")}
            className={`flex flex-col items-center gap-0.5 transition w-16 ${
              activeTab === "wallet" ? "text-[#F5F3F0]" : "text-[#A8A5A1]"
            }`}
          >
            <NavIcon kind="wallet" active={activeTab === "wallet"} />
            <span className="text-[11px] font-medium">Wallet</span>
          </button>
          <button
            onClick={() => setActiveTab("account")}
            className={`flex flex-col items-center gap-0.5 transition w-16 ${
              activeTab === "account" ? "text-[#F5F3F0]" : "text-[#A8A5A1]"
            }`}
          >
            <NavIcon kind="account" active={activeTab === "account"} />
            <span className="text-[11px] font-medium">Account</span>
          </button>
        </div>
      </nav>

      {/* Avatar picker */}
      {showAvatarPicker && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={() => setShowAvatarPicker(false)}>
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border p-5 space-y-4" style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#F5F3F0]">Choose avatar</h3>
              <button onClick={() => setShowAvatarPicker(false)} aria-label="Close"><X className="w-5 h-5 text-[#A8A5A1]" /></button>
            </div>
            <div className="grid grid-cols-4 gap-3 max-h-[60vh] overflow-y-auto pr-1">
              {AVATARS.map((av, i) => (
                <button
                  key={i}
                  onClick={() => {
                    updateProfile({ avatar: i });
                    setShowAvatarPicker(false);
                    triggerToast("Avatar updated");
                  }}
                  className={`relative aspect-square rounded-full overflow-hidden border-[3px] ${profile.avatar === i ? "border-[#F0960E]" : "border-transparent"}`}
                  style={{ background: av.bg }}
                >
                  <img src={av.img} alt={`Avatar ${i + 1}`} className="w-full h-full object-cover" loading="lazy" draggable={false} />
                  {profile.avatar === i && (
                    <span className="absolute bottom-0.5 right-0.5 w-5 h-5 rounded-full bg-[#F0960E] flex items-center justify-center"><Check className="w-3 h-3 text-[#FFFFFF]" strokeWidth={3} /></span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Language picker */}
      {showLanguagePicker && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={() => setShowLanguagePicker(false)}>
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border p-5 space-y-3" style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#F5F3F0]">Language</h3>
              <button onClick={() => setShowLanguagePicker(false)} aria-label="Close"><X className="w-5 h-5 text-[#A8A5A1]" /></button>
            </div>
            {["English", "اردو (Urdu)"].map((l) => (
              <button
                key={l}
                onClick={() => {
                  setLanguage(l);
                  localStorage.setItem("winzo_lang", l);
                  setShowLanguagePicker(false);
                }}
                className="w-full p-3 rounded-xl border flex items-center justify-between text-sm text-[#F5F3F0]"
                style={{ backgroundColor: THEME.bgPill, borderColor: language === l ? "#F0960E" : THEME.border }}
              >
                <span>{l}</span>
                {language === l && <Check className="w-4 h-4 text-[#F08C1A]" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 5. DEPOSIT MODAL (JazzCash & EasyPaisa & Bank & USDT)           */}
      {/* ============================================================== */}
      {rechargeNeeded && (
        <div className="fixed inset-0 z-[320] flex items-center justify-center bg-black/60 px-[30px]" onClick={() => setRechargeNeeded(false)}>
          <div className="w-full max-w-[320px] rounded-[14px] bg-[#222121] px-[20px] pt-[24px] pb-[18px] text-center" onClick={(e) => e.stopPropagation()}>
            <div className="text-[#F5F3F0] text-[17px] font-semibold">Recharge required</div>
            <p className="mt-[10px] text-[#A8A5A1] text-[14px] leading-[21px]">This game requires a recharge to enter. Please make your first deposit to play.</p>
            <div className="mt-[20px] flex gap-[10px]">
              <button onClick={() => setRechargeNeeded(false)} className="flex-1 h-[40px] rounded-full border border-[#F0960E] text-[#F5B73B] text-[14px] font-semibold">Cancel</button>
              <button
                onClick={() => { setRechargeNeeded(false); setShowDepositModal(true); }}
                className="flex-1 h-[40px] rounded-full text-white text-[14px] font-semibold"
                style={{ background: "linear-gradient(90deg,#F0960E 0%,#F5B73B 100%)" }}
              >
                Recharge
              </button>
            </div>
          </div>
        </div>
      )}
      {showDepositModal && payMaint.enabled && (
        <MaintenancePage onClose={() => setShowDepositModal(false)} />
      )}
      {showDepositModal && !payMaint.enabled && (
        <DepositFlow balance={user?.balance ?? 0} onClose={() => setShowDepositModal(false)} onSubmitted={() => { setShowDepositModal(false); _setHistoryView("deposit"); }} toast={triggerToast} onVoucher={toVoucher} />
      )}

      {pageLoading && <PageLoader />}

      {confirmGame && <EnterGameConfirm game={confirmGame} onConfirm={confirmEnterGame} onCancel={() => setConfirmGame(null)} />}
      {enteringGame && <InoutLoader game={enteringGame.game} durationMs={enteringGame.ms} />}

      {historyView && payMaint.enabled && (
        <MaintenancePage onClose={() => setHistoryView(null)} />
      )}
      {historyView && !payMaint.enabled && (
        <HistoryPage
          type={historyView}
          uid={profile.uid || "guest"}
          onClose={() => setHistoryView(null)}
          toast={triggerToast}
          onVoucher={toVoucher}
        />
      )}

      {accountPage === "support" && user && (
        <SupportCenter
          phone={user.phone}
          uid={profile.uid || "guest"}
          nickname={profile.nickname}
          setPassword={(p, pw) => {
            if (p !== user.phone) return;
            SW.resetPassword(pw).then((r) => { if (!r.ok) triggerToast(r.message || "Could not update password"); });
          }}
          toast={triggerToast}
          start={supportStart}
          onClose={() => { setAccountPage(null); setSupportStart(null); }}
        />
      )}
      {accountPage === "settings" && user && (
        <SettingsPage
          phone={user.phone}
          profile={profile}
          avatars={AVATARS}
          onUpdateProfile={updateProfile}
          getPassword={(p) => (p === user.phone ? "" : null)}
          setPassword={(p, pw) => {
            if (p !== user.phone) return triggerToast("Please contact customer service to reset another account");
            SW.resetPassword(pw).then((r) => { if (!r.ok) triggerToast(r.message || "Could not update password"); });
          }}
          changePassword={async (cur, next) => {
            const r = await SW.changePassword(cur, next);
            return r.ok ? null : r.error === "BAD_LOGIN" ? "Current password is incorrect" : (r.message || "Could not update password");
          }}
          onContactSupport={() => { setAccountPage(null); setShowSupportModal(true); }}
          toast={triggerToast}
          onClose={() => setAccountPage(null)}
        />
      )}
      {accountPage === "tx" && <TransactionsPage uid={profile.uid || "guest"} onClose={() => setAccountPage(null)} />}
      {accountPage === "bets" && <BetHistoryPage onClose={() => setAccountPage(null)} />}
      {accountPage === "stats" && <GameStatsPage onClose={() => setAccountPage(null)} />}
      {accountPage === "notify" && <NotificationsPage onClose={() => setAccountPage(null)} />}
      {accountPage === "guide" && <GuidePage onClose={() => setAccountPage(null)} />}
      {accountPage === "about" && <AboutPage onClose={() => setAccountPage(null)} />}
      {accountPage === "gift" && (
        <GiftPage
          onClose={() => setAccountPage(null)}
          toast={triggerToast}
          onCredit={(amount, code) => {
            if (!user) return;
            // the server already added the money; just record it on this device
            addLedger("Gift", amount, `Gift code ${code}`);
            addMsg("Gift received", `You redeemed gift code ${code} and received Rs ${amount}.`);
          }}
        />
      )}
      {accountPage === "vip" && (
        <VipPage
          nickname={profile.nickname}
          avatar={<img src={(AVATARS[profile.avatar] ?? AVATARS[0])?.img} alt="Avatar" className="w-full h-full object-cover" draggable={false} />}
          avatarBg={(AVATARS[profile.avatar] ?? AVATARS[0])?.bg}
          onClose={() => setAccountPage(null)}
          toast={triggerToast}
          onRefreshBalance={() => { if (SW.getToken()) SW.refreshMe(); }}
        />
      )}
      {accountPage === "coupons" && (
        <CouponsPage
          onClose={() => setAccountPage(null)}
          toast={triggerToast}
          onUse={() => { _setAccountPage(null); setShowDepositModal(true); }}
        />
      )}

      {showWithdrawModal && payMaint.enabled && (
        <MaintenancePage onClose={() => setShowWithdrawModal(false)} />
      )}
      {showWithdrawModal && !payMaint.enabled && (
        <WithdrawFlow
          balance={user?.balance ?? 0}
          uid={profile.uid || "guest"}
          onClose={() => setShowWithdrawModal(false)}
          onSubmitted={() => { setShowWithdrawModal(false); _setHistoryView("withdraw"); }}
          toast={triggerToast}
          onWithdraw={(amt, method) => {
            if (!user) return;
            SW.refreshMe();
            setTransactions((prev) => [
              { id: `TX${Math.floor(100000 + Math.random() * 900000)}`, type: "Withdraw", amount: amt, time: "Just now", status: `Processing · ${method === "jazzcash" ? "JazzCash" : method === "easypaisa" ? "Easypaisa" : "USDT"}` },
              ...prev,
            ]);
          }}
        />
      )}

      {/* ============================================================== */}
      {/* 6. PLAYABLE WIN GO 30S LOTTERY                                 */}
      {/* ============================================================== */}
      {activeGame?.id === "wingo-30s" && user && (
        <WinGoGame
          phone={user.phone}
          balance={user.balance}
          onClose={() => setActiveGame(null)}
          onAdjustBalance={(delta) => {
            try {
              const cur = JSON.parse(localStorage.getItem("winzo_user") || "null");
              if (!cur) return;
              saveUser({ ...cur, balance: Math.round((Number(cur.balance) + delta) * 100) / 100 });
            } catch {}
          }}
          onRecordBet={(amount, meta) => (activeGame ? addBet(activeGame, amount, { round: meta.round, pick: meta.pick }) : undefined)}
          onSettleBet={(id, won, win) => settleBet(id, won, win)}
          onDeposit={() => { setActiveGame(null); setShowDepositModal(true); }}
          onWithdraw={() => { setActiveGame(null); setShowWithdrawModal(true); }}
          onToast={triggerToast}
        />
      )}

      {/* ============================================================== */}
      {/* 6b. PLAYABLE TRX WIN GO (1/3/5/10 MIN)                         */}
      {/* ============================================================== */}
      {activeGame?.id === "trx-wingo" && user && (
        <TrxWinGoGame
          phone={user.phone}
          balance={user.balance}
          onClose={() => setActiveGame(null)}
          onAdjustBalance={(delta) => {
            try {
              const cur = JSON.parse(localStorage.getItem("winzo_user") || "null");
              if (!cur) return;
              saveUser({ ...cur, balance: Math.round((Number(cur.balance) + delta) * 100) / 100 });
            } catch {}
          }}
          onRecordBet={(amount, meta) => (activeGame ? addBet(activeGame, amount, { round: meta.round, pick: meta.pick }) : undefined)}
          onSettleBet={(id, won, win) => settleBet(id, won, win)}
          onDeposit={() => { setActiveGame(null); setShowDepositModal(true); }}
          onWithdraw={() => { setActiveGame(null); setShowWithdrawModal(true); }}
          onToast={triggerToast}
        />
      )}

      {(activeGame?.id === "chicken-road-inout" || activeGame?.id === "chicken-road-tb") && user && (
        <ChickenRoad2Game
          phone={user.phone}
          balance={user.balance}
          onClose={() => setActiveGame(null)}
          onAdjustBalance={(delta) => {
            try {
              const cur = JSON.parse(localStorage.getItem("winzo_user") || "null");
              if (!cur) return;
              saveUser({ ...cur, balance: Math.round((Number(cur.balance) + delta) * 100) / 100 });
            } catch {}
          }}
          onRecordBet={(amount, meta) => (activeGame ? addBet(activeGame, amount, { round: meta.round, pick: meta.pick }) : undefined)}
          onSettleBet={(id, won, win) => settleBet(id, won, win)}
          onDeposit={() => { setActiveGame(null); setShowDepositModal(true); }}
          onWithdraw={() => { setActiveGame(null); setShowWithdrawModal(true); }}
          onToast={triggerToast}
        />
      )}
 {(activeGame?.id === "fortune-gems" || activeGame?.id === "fortune-gems-2") && user && (
        <FortuneGemsGame
          phone={user.phone}
          balance={user.balance}
          onClose={() => setActiveGame(null)}
          onAdjustBalance={(delta) => {
            try {
              const cur = JSON.parse(localStorage.getItem("winzo_user") || "null");
              if (!cur) return;
              saveUser({ ...cur, balance: Math.round((Number(cur.balance) + delta) * 100) / 100 });
            } catch {}
          }}
          onRecordBet={(amount, meta) => (activeGame ? addBet(activeGame, amount, { round: meta.round, pick: meta.pick }) : undefined)}
          onSettleBet={(id, won, win) => settleBet(id, won, win)}
          onDeposit={() => { setActiveGame(null); setShowDepositModal(true); }}
          onWithdraw={() => { setActiveGame(null); setShowWithdrawModal(true); }}
          onToast={triggerToast}
        />
      )}
      {activeGame?.id === "super-ace" && user && (
        <SuperAceGame
          phone={user.phone}
          balance={user.balance}
          onClose={() => setActiveGame(null)}
          onAdjustBalance={(delta) => {
            try {
              const cur = JSON.parse(localStorage.getItem("winzo_user") || "null");
              if (!cur) return;
              saveUser({ ...cur, balance: Math.round((Number(cur.balance) + delta) * 100) / 100 });
            } catch {}
          }}
          onRecordBet={(amount, meta) => (activeGame ? addBet(activeGame, amount, { round: meta.round, pick: meta.pick }) : undefined)}
          onSettleBet={(id, won, win) => settleBet(id, won, win)}
          onDeposit={() => { setActiveGame(null); setShowDepositModal(true); }}
          onWithdraw={() => { setActiveGame(null); setShowWithdrawModal(true); }}
          onToast={triggerToast}
        />
      )}
      {(activeGame?.id === "aviator-spribe" || activeGame?.id === "aviator-tb") && user && (
        <AviatorGame
          phone={user.phone}
          balance={user.balance}
          onClose={() => setActiveGame(null)}
          onAdjustBalance={(delta) => {
            try {
              const cur = JSON.parse(localStorage.getItem("winzo_user") || "null");
              if (!cur) return;
              saveUser({ ...cur, balance: Math.round((Number(cur.balance) + delta) * 100) / 100 });
            } catch {}
          }}
          onRecordBet={(amount, meta) => (activeGame ? addBet(activeGame, amount, { round: meta.round, pick: meta.pick }) : undefined)}
          onSettleBet={(id, won, win) => settleBet(id, won, win)}
          onDeposit={() => { setActiveGame(null); setShowDepositModal(true); }}
          onWithdraw={() => { setActiveGame(null); setShowWithdrawModal(true); }}
          onToast={triggerToast}
        />
      )}
      {activeGame?.id === "motorace" && user && (
        <MotoRaceGame
          phone={user.phone}
          balance={user.balance}
          onClose={() => setActiveGame(null)}
          onAdjustBalance={(delta) => {
            try {
              const cur = JSON.parse(localStorage.getItem("winzo_user") || "null");
              if (!cur) return;
              saveUser({ ...cur, balance: Math.round((Number(cur.balance) + delta) * 100) / 100 });
            } catch {}
          }}
          onRecordBet={(amount, meta) => (activeGame ? addBet(activeGame, amount, { round: meta.round, pick: meta.pick }) : undefined)}
          onSettleBet={(id, won, win) => settleBet(id, won, win)}
          onDeposit={() => { setActiveGame(null); setShowDepositModal(true); }}
          onWithdraw={() => { setActiveGame(null); setShowWithdrawModal(true); }}
          onToast={triggerToast}
        />
      )}
      {activeGame?.id === "5d-lottery" && user && (
        <FiveDGame
          phone={user.phone}
          balance={user.balance}
          onClose={() => setActiveGame(null)}
          onAdjustBalance={(delta) => {
            try {
              const cur = JSON.parse(localStorage.getItem("winzo_user") || "null");
              if (!cur) return;
              saveUser({ ...cur, balance: Math.round((Number(cur.balance) + delta) * 100) / 100 });
            } catch {}
          }}
          onRecordBet={(amount, meta) => (activeGame ? addBet(activeGame, amount, { round: meta.round, pick: meta.pick }) : undefined)}
          onSettleBet={(id, won, win) => settleBet(id, won, win)}
          onDeposit={() => { setActiveGame(null); setShowDepositModal(true); }}
          onWithdraw={() => { setActiveGame(null); setShowWithdrawModal(true); }}
          onToast={triggerToast}
        />
      )}
      {activeGame?.id === "k3-lottery" && user && (
  <K3Game
    phone={user.phone}
    balance={user.balance}
    onClose={() => setActiveGame(null)}
    onAdjustBalance={(delta) => {
      try {
        const cur = JSON.parse(localStorage.getItem("winzo_user") || "null");
        if (!cur) return;
        saveUser({ ...cur, balance: Math.round((Number(cur.balance) + delta) * 100) / 100 });
      } catch {}
    }}
    onRecordBet={(amount, meta) => (activeGame ? addBet(activeGame, amount, { round: meta.round, pick: meta.pick }) : undefined)}
    onSettleBet={(id, won, win) => settleBet(id, won, win)}
    onDeposit={() => { setActiveGame(null); setShowDepositModal(true); }}
    onWithdraw={() => { setActiveGame(null); setShowWithdrawModal(true); }}
    onToast={triggerToast}
  />
)}


      {/* ============================================================== */}
      {/* 8. LUCKY TREASURE CHEST MODAL                                  */}
      {/* ============================================================== */}

      {/* ============================================================== */}
      {/* 9. LUCKY TURNTABLE WHEEL MODAL                                 */}
      {/* ============================================================== */}

      {/* ============================================================== */}
      {/* 10. 24/7 CUSTOMER SUPPORT MODAL                                */}
      {/* ============================================================== */}
      {showSupportModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="w-full max-w-sm rounded-3xl border p-5 space-y-4"
            style={{ backgroundColor: LIGHT.bgL2, borderColor: LIGHT.border }}
          >
            <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: LIGHT.border }}>
              <div className="flex items-center gap-1.5">
                <Headphones className="w-4 h-4 text-[#A0703F]" />
                <h3 className="font-black text-sm text-[#1E2637]">92 Flash 24/7 Customer Care</h3>
              </div>
              <button onClick={() => setShowSupportModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center text-[#768096]" style={{ backgroundColor: LIGHT.bgPill }}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {(agentLines || []).map((l, k) => (
                <a
                  key={`${l.link}-${k}`}
                  href={l.link}
                  target="_blank"
                  rel="noreferrer"
                  className="p-3 rounded-xl bg-[#F7F3EE] hover:bg-[#EDE3D8] flex items-center justify-between border border-[#EADFD3] transition"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-[#B1835A]/20 text-[#A0703F] flex items-center justify-center font-bold text-[11px]">
                      {/t\.me|telegram/i.test(l.link) ? "TG" : /wa\.me|whatsapp/i.test(l.link) ? "WA" : l.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="text-left">
                      <span className="block text-xs font-bold text-[#1E2637]">{l.name}</span>
                      {l.sub && <span className="text-[10px] text-[#768096]">{l.sub}</span>}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#768096]" />
                </a>
              ))}

              <button
                onClick={() => {
                  setShowSupportModal(false);
                  if (!user) { askLogin(); return; }
                  openSupport({ s: "chat" });
                }}
                className="w-full p-3 rounded-xl bg-[#B1835A]/15 text-[#A0703F] border border-[#B1835A]/30 font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Start Live Chat Support</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 11. OFFICIAL NOTICE MODAL                                      */}
      {/* ============================================================== */}
      {showNoticeModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="w-full max-w-sm rounded-3xl border p-5 space-y-3.5"
            style={{ backgroundColor: LIGHT.bgL2, borderColor: LIGHT.border }}
          >
            <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: LIGHT.border }}>
              <div className="flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-[#B1835A]" />
                <h3 className="font-black text-sm text-[#1E2637]">92 Flash Official Announcement</h3>
              </div>
              <button onClick={() => setShowNoticeModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center text-[#768096]" style={{ backgroundColor: LIGHT.bgPill }}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#F7F3EE] text-xs text-[#768096] space-y-2 leading-relaxed">
              <p className="font-bold text-[#1E2637]">Dear 92 Flash Members,</p>
              <p>
                1. JazzCash and EasyPaisa automatic deposit and withdrawal channels are running at 100% capacity with 0% fee.
              </p>
              <p>
                2. Get an exclusive bonus on your first deposit.
              </p>
              <p>
                3. Download the official 92 Flash Android APK from the homepage for faster loading and exclusive daily check-in gifts.
              </p>
            </div>

            <button
              onClick={() => setShowNoticeModal(false)}
              className="w-full py-2.5 rounded-xl font-bold text-xs text-[#FFFFFF]"
              style={{ background: LIGHT.gradient }}
            >
              I Understand
            </button>
          </div>
        </div>
      )}
    </div>
    </div>
  );
}
