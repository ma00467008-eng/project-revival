import { useState, useEffect, useRef } from "react";
import { createFileRoute } from '@tanstack/react-router'
import { getBonusConfig, firstDepositBonusFor, hasDeposited, recordBet, recordWin, remainingWager, getWager, isRiskFlagged, getRiskIncidents, settleLossBonus } from "@/lib/bonus-engine";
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
function adminPayFor(id: DepositMethodId): AdminPayMethod | null {
  const list = readAdmin<AdminPayMethod[]>("winzo_admin_payment_methods") || [];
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
    gradient: "linear-gradient(135deg,#21D9CC,#201D2B)",
    action: "deposit",
  },
  {
    id: "aviator",
    tag: "Hot",
    title: "Aviator",
    subtitle: "Cash out before the plane flies away",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/SPRIBE/aviator_20260812174827906.png",
    gradient: "linear-gradient(135deg,#E53935,#201D2B)",
    action: "game",
    gameId: "aviator-spribe",
  },
  {
    id: "wingo",
    tag: "Lottery",
    title: "Win Go",
    subtitle: "New round every 30 seconds",
    img: "https://ossimg.pakvipacting.com/Pakvip/banner/Banner_20260823173234k1c5.png",
    gradient: "linear-gradient(135deg,#BED921,#201D2B)",
    action: "game",
    gameId: "wingo-30s",
  },
  {
    id: "chicken",
    tag: "New",
    title: "Chicken Road",
    subtitle: "Cross the road, grow your multiplier",
    img: "https://ossimg.pakvipacting.com/Pakvip/banner/Banner_20260823173234k1c5.png",
    gradient: "linear-gradient(135deg,#FFB300,#201D2B)",
    action: "game",
    gameId: "chicken-road-original",
  },
];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "WinZO - Pakistan's #1 Online Casino & Gaming Platform" },
      {
        name: "description",
        content: "Official WinZO: Pakistan's #1 Online Casino, Live Win Go, Lottery, Aviator, JILI Slots, JazzCash & EasyPaisa 24/7 Fast Payouts.",
      },
      {
        property: "og:title",
        content: "WinZO - Pakistan's #1 Online Casino & Gaming Platform",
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
  bgL1: "#15131E",
  bgL2: "#201D2B",
  bgL3: "#282537",
  bgPill: "#38374B",
  border: "rgba(255, 255, 255, 0.08)",
  cyan: "#21D9CC",
  lime: "#BED921",
  gradient: "linear-gradient(90deg, #21D9CC 0%, #BED921 100%)",
  textL1: "#E6EBF0",
  textL2: "#9EA2A8",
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

interface GameItem {
  id: string;
  title: string;
  provider: string;
  rtp: string;
  hot?: boolean;
  img: string;
}

const BET_PRESETS = [10, 50, 100, 200, 500, 1000] as const;
const AVIATOR_AUTO_CASHOUT_PRESETS = [1.5, 2, 3, 5] as const;

// 1. Recommended Games (pakvip21 exact)
const RECOMMENDED_GAMES: GameItem[] = [
  {
    id: "aviator-spribe",
    title: "Aviator",
    provider: "SPRIBE",
    rtp: "96.66%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/SPRIBE/aviator_20260812174827906.png",
  },
  {
    id: "aviator-tb",
    title: "Aviator",
    provider: "TB_Chess",
    rtp: "97.01%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/TB_Chess/800_20260812175121657.png",
  },
  {
    id: "chicken-road-tb",
    title: "Chicken Road 2",
    provider: "TB_Chess",
    rtp: "97.68%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/TB_Chess/121.png",
  },
  {
    id: "chicken-road-inout",
    title: "Chicken Road 2",
    provider: "INOUT",
    rtp: "97.55%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/INOUT/chicken-road-two.png",
  },
  {
    id: "jackpot-fishing",
    title: "JackPot Fishing",
    provider: "JILI",
    rtp: "97.96%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/32.png",
  },
  {
    id: "royal-fishing",
    title: "Royal Fishing",
    provider: "JILI",
    rtp: "96.49%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/1.png",
  },
];

// 2. Top Games
const TOP_GAMES: GameItem[] = [
  {
    id: "super-ace",
    title: "Super Ace",
    provider: "JILI",
    rtp: "98.40%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/51.png",
  },
  {
    id: "fortune-gems-2",
    title: "Fortune Gems 2",
    provider: "JILI",
    rtp: "98.12%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/109.png",
  },
  {
    id: "money-coming",
    title: "Money Coming",
    provider: "JILI",
    rtp: "97.80%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/58.png",
  },
  {
    id: "crazy-777",
    title: "Crazy 777",
    provider: "JILI",
    rtp: "97.45%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/43.png",
  },
  {
    id: "golden-empire",
    title: "Golden Empire",
    provider: "JILI",
    rtp: "97.60%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/48.png",
  },
  {
    id: "mega-ace",
    title: "Mega Ace",
    provider: "JILI",
    rtp: "98.50%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/115.png",
  },
];

// 3. Lottery Games
const LOTTERY_GAMES: GameItem[] = [
  {
    id: "wingo-30s",
    title: "Win Go 30s",
    provider: "WinZO",
    rtp: "98.90%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/lotterycategory/lotterycategory_202608101818434tdn.png",
  },
  {
    id: "k3-lottery",
    title: "K3 Lotre",
    provider: "WinZO",
    rtp: "98.30%",
    img: "https://ossimg.pakvipacting.com/Pakvip/lotterycategory/lotterycategory_20260810181852r5xt.png",
  },
  {
    id: "5d-lottery",
    title: "5D Lotre",
    provider: "WinZO",
    rtp: "98.15%",
    img: "https://ossimg.pakvipacting.com/Pakvip/lotterycategory/lotterycategory_202608101819028h63.png",
  },
  {
    id: "trx-wingo",
    title: "Trx Win Go",
    provider: "WinZO",
    rtp: "98.70%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/lotterycategory/lotterycategory_20260810181917mlmi.png",
  },
  {
    id: "motorace",
    title: "MotoRace",
    provider: "WinZO",
    rtp: "97.50%",
    img: "https://ossimg.pakvipacting.com/Pakvip/lotterycategory/lotterycategory_20260811123643rnhj.png",
  },
];

// 4. Original / Mini Games
const ORIGINAL_GAMES: GameItem[] = [
  {
    id: "mines-jili",
    title: "Mines",
    provider: "JILI",
    rtp: "97.50%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/229.png",
  },
  {
    id: "plinko-spribe",
    title: "Plinko",
    provider: "SPRIBE",
    rtp: "98.40%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/SPRIBE/plinko.png",
  },
  {
    id: "go-rush",
    title: "Go Rush",
    provider: "JILI",
    rtp: "97.80%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/224.png",
  },
  {
    id: "limbo-tb",
    title: "Limbo",
    provider: "TB_Chess",
    rtp: "98.20%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/TB_Chess/110.png",
  },
  {
    id: "cricket-tb",
    title: "Cricket",
    provider: "TB_Chess",
    rtp: "97.30%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/TB_Chess/810.png",
  },
  {
    id: "chicken-road-original",
    title: "Chicken Road",
    provider: "INOUT",
    rtp: "98.00%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/INOUT/chicken-road.png",
  },
];

// 5. Slots (JILI, BGAMING, INOUT)
const SLOT_GAMES: GameItem[] = [
  {
    id: "fortune-gems",
    title: "Fortune Gems",
    provider: "JILI",
    rtp: "98.00%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/49.png",
  },
  {
    id: "charge-buffalo",
    title: "Charge Buffalo",
    provider: "JILI",
    rtp: "96.90%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/77.png",
  },
  {
    id: "boxing-king",
    title: "Boxing King",
    provider: "JILI",
    rtp: "97.10%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/102.png",
  },
  {
    id: "all-lucky-clover",
    title: "All Lucky Clover",
    provider: "BGAMING",
    rtp: "97.40%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/BGAMING/AllLuckyClover.png",
  },
  {
    id: "space-xy",
    title: "Space XY",
    provider: "BGAMING",
    rtp: "97.60%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/BGAMING/SpaceXY.png",
  },
  {
    id: "aviamasters",
    title: "Aviamasters",
    provider: "BGAMING",
    rtp: "97.20%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/BGAMING/Aviamasters.png",
  },
];

// 6. Fishing Games
const FISHING_GAMES: GameItem[] = [
  {
    id: "mega-fishing",
    title: "Mega Fishing",
    provider: "JILI",
    rtp: "97.40%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/74.png",
  },
  {
    id: "happy-fishing",
    title: "Happy Fishing",
    provider: "JILI",
    rtp: "96.90%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/82.png",
  },
  {
    id: "dragon-master",
    title: "Dragon Master",
    provider: "JDB",
    rtp: "96.50%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JDB/7006.png",
  },
  {
    id: "oneshot-fishing",
    title: "OneShot Fishing",
    provider: "CQ9",
    rtp: "96.80%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/CQ9/AT01.png",
  },
  {
    id: "bombing-fishing",
    title: "Bombing Fishing",
    provider: "JILI",
    rtp: "97.10%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/20.png",
  },
  {
    id: "cai-shen-fishing",
    title: "Cai Shen Fishing",
    provider: "JDB",
    rtp: "96.70%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JDB/7003.png",
  },
];

// 7. Live Casino Games
const CASINO_GAMES: GameItem[] = [
  {
    id: "crazy-time",
    title: "Crazy Time Live",
    provider: "EVOLUTION",
    rtp: "96.50%",
    hot: true,
    img: "https://images.unsplash.com/photo-1518173946687-a4c8a383392e?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "lightning-roulette",
    title: "Lightning Roulette",
    provider: "EVOLUTION",
    rtp: "97.30%",
    img: "https://images.unsplash.com/photo-1606167668584-78701c57f13d?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "dragon-tiger",
    title: "Dragon Tiger",
    provider: "EVOLUTION",
    rtp: "96.80%",
    img: "https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=400&q=80",
  },
];

// 8. PVC / Cards
const PVC_GAMES: GameItem[] = [
  {
    id: "teen-patti",
    title: "Teen Patti 20-20",
    provider: "TB_Chess",
    rtp: "97.50%",
    hot: true,
    img: "https://images.unsplash.com/photo-1511193311914-0346f16efe90?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "andar-bahar",
    title: "Andar Bahar",
    provider: "TB_Chess",
    rtp: "98.00%",
    img: "https://images.unsplash.com/photo-1528722828814-77b9b83aafb2?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "card-365",
    title: "Card 365",
    provider: "Card365",
    rtp: "97.20%",
    img: "https://ossimg.pakvipacting.com/Pakvip/vendorlogo/vendorlogo_20260810181404ot98.png",
  },
];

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
const LOGO_EP_WIDE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAaQAAAB1CAMAAAA2h2U5AAAAwFBMVEUjrFwhr1shrls0MEQHfzE1MEEM8nhLJUsZLz8AuD00MEA1MEEA//90AAAAAP8hr1sAVVUlwGRISEg1MD9VVQBVqlX///8AAAAzLT42MEI8PD00LkBVVVUzLT4zLT4zLT4isFwzLT4yKjgzLT4zLD0AAH9VAFUvKEY0LkAhrlszLkAkumE0LkAzLEEDqlU0LUA0LkAzM0Y0MD1/AH8AAFUzMD4A/wB/f38hsVwAf38islw+Hj4/vz8hsFwhsVwlqlajORx1AAAAQHRSTlMeYZExA9ACBgcEapUBAgHJA/8HaQMDAQD9/gb8A07PsP2NEm4vAgMP0PuP/rIvBFBwECoCA0oBAo8C0AgET68TN6B6xwAAGolJREFUeNrtXQd73KjWHqdssu22ryBAxaiOp3iauxPn//+rCwckUSU59nodZ/Tss0k0koDzcuB0Zuh4Pfa6QrObu7PTu3fn6PxFGpwdaf5YiP5AN6fLU34tT09eBqUjSI+9ztG7f5+envH/zk6XL4PSEaRHY3SyFBCpa/YSKB1BevR+dNZjdLZ8OIL0Ghnp67JjI4HWN/THEaRXdn1B75ZnOkovsd4dQXoaSMuvR5COnHQE6el70tk5lyWOIL0y6e7q26m+2r07SnevlZXOOuFudvXLEaTXiNINoATq0gm6PVocXuP1Czo5XfKNabm8O9ruXu11i76dPNzdPZx8O1rBX/OKJ/hJ/eUI0mvlpS98Kzr/9Qr9nSDVMeFXXB3heBWXCxKJw//yXxzRuOa4ao/W3RWHX+F/VnFoLox+ofv94LlXm03F/H/1+EB4b2J7JP03u25WvmbsD8lhidk+gYKV6KP1rNawBRI8RPJyUxTFJlkT+Ofg94n7/iimnk7+RXPQmAB1PEwoNPnZ4TbdVwdnyIGYk2+Ek8TX10WWRhTDRaOUXd4PkV78kidblvGLbdbyToX2q6y9ViWqHRibpBCvpOKtIilz4BydYKjUvpCg2mm26H5fZbkkq/FOyb+BLqAp0TvGinI3OIkEmvsNjIRtk1zeOXjaQYj195jLQ6LN98b4yND0BX4rN4zJZ1XDldGwyUn3SRYBOOoSYKXbPDQwTrt8C2/IK5rDszG6xP2V6MzGu0rWLI2wflGaFaUFgv6FwmFmghb9zxFR9xLtnUv+Dd69zaprikZZkg9MNt4t2n+Tzwx+M0aZ1k77ttb71OYKMSsya3zRnO1DMPGb+8W8f54uSrfhmf74b3N+x74opgXxthAjwqgGacTbmhe8m+iyv2eChPJibr6i5gKVVOm+/D74hRak/vUWpMv+Hr0U7yRzvSneyjwJTelyRfWx839wZuTfYNrNRj2b9pM4c6GOvMObh6a60zCVDWfazVnfQJnZX+9enJeenSkWRKDOsyveG41cGon56rOlnmnQd+6i/zSeChLVOEl/B10sqN0WkN6HUuE8GvFJzVedTGunA6m7Z3JSjPJFFKChnL61vdRdMF/DBXBS3/CsJwv1k0++5yPU1tshTEs/iS9QswoMoetc9Xwg7VZ44khQ7n00whl5DEj1IAn5NOSbWvxdDc/aURdD9IsoH1ts0anAIWKXpYfEXBiYD4wBhsFUI08HaUMCjbkjQXkaGkmmLXdjIMUjJJTT1+ClfB5u2AUpDlK8H5u9tYffwGni7igHtKcjbfCHFUpPB2nP8MBIKmMkWXgkbDJI4ySUKF33bzRpuOGtA5JBk+DY9J3vApUDs0b/qSXxNZmPtgFPx88BUpSFu4fTvNIxYoP9otNAEj2m48PTiPiIhmdSw6AT6Jd1+zpfuz6nOJqEkiLxWJe6F3fPwkkRHR6JJkcOj10TDoc5KU8n0FA0XXu23ZGGBUgXxKI4COwgoXtmuX9D6pQRD28AEXOTblI/os47Uil6Oki6/OuKoOtuJNXBGnurK3moNgCSTRAqhzdExE/TG545qynfOVKWJOskEUqnOQv6eWORnM65tsy17Aj7QbIGgWkqLA1lKd/B+lr0PJzUCfZRmqaRTSljlTJ/ijIYSepsoCPLXWooO1FWJMl+zceXpdTQJDO5ITrTvGsYYx9IiFBqCMLrjhhrQ0TshBO7Bbx6r17YM0r9nKTvzjgrTf0WW6R4JpBwxPY5GK4yk+a4ZaU/kTGfKQXbgPghsaXjIZAqtDea3e60vq4XkT4+tSuZqxdXytr7l3PsgiT0He1peFgZjoWWhw3Zi/haoFt4hcALiYWSIvG9xnp8SYMm6qqWjZCif4nTr34mkPCqf88U/9tdydqRMH2vjWSLJ4NktE35agp27UMVS4N6qQEuNQCLg4W1QLwCDROGXU7a6ZtUYdi1Lwy7SNslS9DgNO9Nt4T/Rj0gaesj/4xp6uW/ty9hMFg8D0h8TiFStYZpQ95tCW6afQR1u5big73NDIJUGP39j21e75qhcjSmHIVTojWMLBmLg0SG6VF/0ixVHTmYl7+8tOpA0l/4ZKv8CDQraVx7JpB0GU78aqgAeCO/aSwJtLRGYihQk0GKSnLhmMbhU3x3yhL5FYMzxhqe6bqcRW8XkNLpZkTTe9sUYTShSNxocn/q+hLFS7SF6FlA4rcr85WEugiWUXC2WZR8BCcV6NZsW1jEQJxgZbsWvae2RKub9HJqLXf9QoTTJnZ9elrzra6emxsMsayGpUeZbTQ1AgzMAqhKa2aD06JBz2UW8vTLmDxigbEH14Hgt3xN3pP4Hg2aoeFm5Y3D+JRbVd/wOlkiwBkCpJ6kHmqYz0uQDAq6LVh2FvnRyrwXLVrXDmnnXC5s+fGzcRJncKdba33yiKGYOy5z7eP5RGXWlO74klCUufJCd7NOIBcfPCTyNby3OKmbLZzexOMd11ftvcvbbgsmtbx6knBYZCwpiRpJZfnenw6SZ+U2VmlQKo2pw7ep2PGaZniintQYBgeuyaZZscnNOBHi7wrdo3qoqwKkbrjQohOGUjhcY84/D/fxld41sK49loAoyhbJvpFRAMR0VT2Vk0rP5GHYWg2JLhXlaHitH7Y42FYvGF+abS+leTk2Ix+IvkU3Yw3PtCbpfANTugaBXU7vwtWWzeWs9PntU+za7ny2ZjUSUJ+r+hlBam+a690GW5y2MxQDT3hAOd125zEXSqtQKtf22JzGOlWvPf5U7F/uBJemTIsDqNfb1LsX62b03De2zENiEjJ6irUvNYMcnu6qSL2ualu82+tavC8siky3goc8FTARs02jwWTIVr6FudK7KkAytDw5sxkrigXLLJtXPztD/mPvuqJIXDu2CNPeGulBDuMgsRGQMp+XXCO5METWBmqFD6QmnQjSsJlfRDksGuQ1vfsbzg1XRWybCKgWphJZBurY6WU2FaQx73IEQQ7xNJDiUZCYN1zQJO8EWumbwYhntuJ9GvKxYbq9UBLC2PD49Tk1/Emiq1NcPTj9dHAsdwGQCl8fYrRf4WGYiomjMOM0fCAVLw4S2C2HYZqrUBtzeJfedVZveHYuzG0TnKa495/H3wcSxMGleGActKXU+FT7PpCyvxSkC5QzOjQNWxpO4CRjnZ2doNtaRK2M+BXFLKjR1D1pEe7DJaM4DJRaUkdHcZ2+DCf9+ShO4l1vtqsoPD7hPq9k7OfYZmjsSaezq6sYAs+Goq3McCS9l39O3ZM6fS5PWKZcsx5mWguBdBQkY1/93j3JFBzY6P7djM9R8YkyUSG61Os+r0TDa/o4kN6hLwj9Azg1hD+eb1AfYeOPGAwsKwaJhSoklbodH4mKOaf2KBxOckZh6S+TQbKkO9OB4pUHy0eBFHdmBQh2lzPR4wOtxmZHpev+HCRVLgIiZOfYFyLLhePPqArY5vgqe3CGdp/6goQFRCXR0yqacsNs3zbdc1YaAclSyB+hJ1mYkGFl1tIpR0AS3yt1M9C98J7PzfHxN/5hMopvW7cU89k/l3e3H65kG/cbO5ZemAOg4f8bNK+ENbFeT+Iwl6wzkFVdLo7l24aJZYLkqJkH06Y22eLgfjTFz2MWAvLlyTzVsqIUNcoi1We+lB0MJXk3vGEIkE6X79CvvYETYkOyNE0hE2N9L3/4puWH2lrjYdDC33oiVWi6iWkth1Jm2Fzv4hHFlEQjy900212NVtjxA4btnIO2O7QrRLrDzkrFipEVUqAmrW3rHTCscZBulqL+4SyY33Ug1e3t+d3Jv9D5bTuPvRYtjZNS7HLSZiX4xbuoED3Ql6a5tel4dmfTzzPVCn5tU8aEzbGhVYZzY5iTcoDIKwWQSvc3whOm/Os4EmKr4dlXUdrjBJ1f6emLXUqhSjR79+/l3VekGG7E6Vd7nH55slJLGvVlNTQafYH7Dz7JQJO5KB0DyZ08Vr9K95X1iO8tDFJTqGwKEb+BBv09sM56N9WQc5uD9E1U9uC8FE53n6ETUUXn9KZf87IBh6brPs81mwYfxfBuoZZon7ejC4hgPpPiIz2zMXLc55ndtZJO4iSiGYS8ArUTomB6r22ur033pDALvRNFWJYPXMbzV8n5Bc2gjg6H6eQbcpy/9ticmDzgJE2YYcjJZNbfUe4Vg1lTU9VKTFtjIMaBEnQRdkW2S4xvZfZH8g+BpHWfelK5av0ViYgRlWyl4xziuRWIgk6WwEtiObs9dyoTcNY5OZUFj+Ah8cTBCenq2qhsEqqRp9j7eEu/3F1BDOoVrVgrNs0NnQISnzwXWjsE7Sl1on3tkK4SdREkxI2sCoFkzHxIP4ntWCjsCFJOwyjc8Ax9UwWnBDNxUD7cdkBdnXM1d9ZiZNRYNv1MjMBWFgyOtOQ9yBBWYSgVhANmthpqeTrppqe2HSMbjrtbfUY1tCKgNeyTrdhraguQuySDI4U+wqYHR+ruHgyxol1wg0g8N6ZVKW0OVlSm1rCdWcZB+gCsBCidPnydKXD4BcrTt693eoFlUWL5yrOkzRM1EdZOSqecOWaXooXu4rvfzM01p/a0kCVlQ/J1wiI3VDoYwTrvRIF8a0DLd+9YSapWmHHbM5LMp4cZW1MKpxtd52oWugSe+oOA6WLdqo2eMOOrD7O7FoYl4NSl0c5mN3fL5dmZVoOvLUvl5EhwpbcorAh/3Q6SuTkB7/M8B5uDkdjbevyJ4xVUER7RZJCEi6ooeSNrU5/sY9N8Afsp4yPJfHHzQZBMWR06mxVJSUgubA6RT57xBOzLhiNvwD5UI+/KVYoaYf98eHfz7kYcx7A8PTOqwj78ch5wFtNA3kYL0nvqpMpo8SjuIA5uTASlmpaeTUt9kR+3/Qe6elyn3iQe+qjUl9p2y1JtfNTr3Ub30xueQV1/vfarYCh5GQipxe4X5ONW97uDG2VPdep4FtXOTQZzrHDGpuYnRW4jlO46W2SMysm5XAPKbOXLu3Vb1rzb9eOSyK7Of3kwUTqDywLoTK/5L3TiAedd6si1MckmuH8p3ffkG5gGuJwOUtBp9ZzpmNd2EEJocuk5htlj0jH/QOd3SxuTUxejE/RhYmLzxqOJNumEvNy+Qk09MGwrObvxgMTCCZmWLTD+NJBfzBYTnX5T0o5Ftq6uDuUDDRdOYvMtOn9YDkPEVdlZZxbyhwNq7OArEYDyMZTMGgsDQVJRboC082WfB+cQTneHqSUC0uklAshInE2nexhB848pEXCLhKH17CwIEdeivhkYCQ73oyRI7fer3i9G4zQME3mgAdBmLIusp9hGIHZHJkCZAwnUUxATf3qxjbFQEYxZbluLAm/g7LOv2AZfx76emhqRvtKJ45wc417lK/Yik9YuA87vTYqDEZJ0YVcwOiAfqmISVB5vnVO2xts7ULydgfhiPChe3KPHVEQRVWuGvNuJJ4o0z7wN18hbtubqHH27AZHb4Cf4F9hWr249gytXloQJuZ9NCCTeqd/mPlWH3xOpO251QidICkt+K90txgapgd6NU0pNH6v2FW93YxplvSBlZrQQKhfUMz4Rv7/xFdGqYCpht4/esjXSSgfK61JBowBaLu9uZgEbOQc8kcExKh0eTAkVbKJUXiYniXAa/gbF7Tu0LXLWOOWzKonqdm48nG7ByrNxwxlskETK56XoXfcuTRMSrDuX/09KtZHMfxNxPbHwCqqRYB2kdnCpvYChsphHfY9VNDhbI4QChQn5CI2GtzkkDWdaw1q9uysB09ebu05PEprS3c0Jv30eOCOogpiLRQYid5r9Jkkdo4SGTcsI7UThQyWlpxkr1k48u4mq+r54NvmMgHbMdWw6IEHvyqJ7GeIAQhjFxrMsIWokmnOuy34IllJrx7dhWTu8VNVqHGx4v11JCq5Y0pJQk89ToyjhLYjYs68nNzcPDw83NyfSlvdhoIq8NJOSnF/9P1GT95ftfFM5IISIl0hrnPe4mJI++ibOmzLf9RUYDatU6d+T4i6tjux2TYOGKNVnD5FdQ/RKj7t+HN1c2+X9+ELfQfdidO34Bst7qoZJQxrtfb1hqwbr1fmv1ie+nI8VVm5DLnzO9wCyWhZU5S1hC16xXK4Qcec+qIibzKiFGSSeuIGKHLpGx4ozV123yPdXYLXHF5PRdtFhpGFPyenb8y9fzsXF/3iJkxi89Gr4DjFvQjRIPZkjfpDexPU6i7dL4UbU5rsYCZDtA/+OIL00RtJeIFAig4GDXa2eI0gvfPW143C6t3Z7Yvl+oWzxEaQXv3SLsvJFS6ERXNH5wioSdI2OIP0dq50evskVcK0iAylMa5dWqvMI0otepm8esq3LJid7cEXTkGfoLwFJRdcMic/VgV+VEZH11JNYYusshFcI0oUdFUa7AAc3TyZG6MhJf6/gMOiKtnxoE0Cq0B6OvpiMX8kY+71EVbinl7/LAyW0nuzLdfmk8e/fl/vmBxDBkwm51nieo8eCVGLqL9gQmiyYBjI7O11BhuD0ceRELNCoesLghfsif/3KbIzKUWe78N7FjwZJlNx+JEgJ+t9hkASPayClFK+eBJLQ1X8AkETkMRup+sD+harHcxINpdP6ZAJ5xFCafgytkAdU/s6YMFKteymTg5T9FCAJ02oZrvrg8949P0hK1qR4aMVDsk5t+TOCBIaGzYp6zwqCROv4JUCKSbwOFhxohXT284IEfopyAcctGaduRVly4fFz2ucnGftVDI6IDiR5xfbvoKLEwnUAV92BtI3/09dCA59H+3Bb2dADUuXVl+LY61uqu9s/FkiKWezz65KAH9c9icz4jM5JvmaCVyPDWtyHDzpRbZAuWnemXbcZbh488xF1pT9/LJDa0xBFOsW2KIpk3chZF9Avfivaa2ssT/kly9JscYkUSGv5TJsKgshmkQnfPH9ykyQNgsZ4cwglm6QQPqsk4X9rAOf7DXyMz5V8s9mUAZB4L/ebRAQGVAYU+2QjjrO0jzls1knZyGddkMjrPwy4evyZqvbGTtXZG/NSglQYhwE22/b3FeFaNGdCdZ5eJqyIGHfpCJv2CDq45mUuKsWgxguSCC8Rwvlqo2HBb4owJFGOLPmYfRTRH2yeZlxEkrc34iMGSPkqTdPyBzmxWZ1OfBi3tKlLuwmhbbBW4gjYQhyhRkVUpTzpZN7/nhY0ApDE7xIksCP2cU8QcglhW5iKj638IJUfpc2E9oF+UutSwmmRgJYsgi9x1Gru/Fl0oYMUQyFu9uaP1ZZhN6Is7yqVpiU+6ORjyrc5AEkGZIvfRR4RlR4qJn4HkLKPKUS+8fmciqhPBg+nmTgmJJJAekCiIk+LUx9kU5wRWRS1kJMBTjkRKQ1cq1YRsoLnAEBhMO5BAt+niOGYvXWMCqATnIArc+g4SNdIRIgKkCA4jIrjP0UpBgkiSAk7edYR2fEVkNOO7JqmkUI+XoF1QZ614gcJOI8lpSiGohqsIQ0Fd3clIgokzsEJ3/swhD7lLUhQREwczVC9dU4SpXDxAsmTkOEkBNCTLhRI4F8UseWV+B2cjVLFIupAqv9HAJJyLXLqyoot/IlahmF4QYrwXJ4ecxAuSrGZVWLlbO/KI0M6kDCr1borj4iQIPEtbE5lb942SDD3uwNMCKTuqkIKCiQGhJE250aynQESUSBBsvWawql5KmBWlPwIcRInMlfLKgJZDVBEAYJ64W6t8stbkATspI4bMCymREZ+7kgDv4HmPXv7O1IfQ0sUJj1IMO07cfdCJK6ZIMU6SFusGR/kjuEHiT+lTpQ6iNQCUTUgg3dbD4Twa3YgJW25TMFWCsEcyQ0JDqZ448tdxXfxviiTZIseJDl59TAJNgDSBRCxM3dfoH2Qk3rc5Sc3slznrp88DPfLXaNrxXsJElfTxM62BpV59ua3JC2oXroqDJCoXqlNghgCSWxJhqOHhPYkM7cMCzmuMVIw2kU0B9/RzgMS6GftkbhvHKRcj8xTQlsPUq4joFSZQZAoTYluMKJBZTa2LFGlUd8nHgVJK8zx5kEyJzBUzXRA0jlpM8ZJOkh5kJMMkKIWJKaBVNJRkGgXw/HGQQLNMu+3go21J+2NaJbhPanSN5CW/CGQKoNnGMyOfvMb56RyBzK7nB0/gXTXH33jSndcytIECyinOCDdMVNUDEp3VBccCinWRfpSSTTBwQ8S/8BaqMT52+eknpDKwkmppSdJyfhTu507yqwGUqyUrtYWR9KwCK5BmcKv0FBXQLRWcvoQSLlSseI3v9xBtVZhUZBG1wzbyizomCWcRnQhawUM7ElqBVIfY2GLgwg2I51+DMBKgNXp1VJrHgbpQqT//AwWB2W7k7Y5VaPMACmGBS6S/oS1tO0ZIEFxSciobw9gUpn+MiY9aBZqA/GS1nwOAC9QezcaBUnOD1g53zonXUO5HJyyYisqW2MHJDDe4XRRsEz8zQEJKlGBGTxrFPekbFuIkm5hTqJQXS4m64U0HR1UKSF5d89oNAEkZS/JfgSn35OlcLGGqZPiMVNxdxwkuZHHMg5TOgFxlNEeJAog1bJuiUgCz6FCEu0+loU5SZaLg8pyKmExVjqqvEtljWsLpIUJElfrJB++fZDkUSxAWlrkGCtOSpVnNpbFKOD3j6WmzGK13ImikxIWIFwhP0YxZXmvzOrZHcJ5V4DBAPxHGZE/1WhLpfNIYCu8ixvl9DNAAhmDtk4/saNFPwEnCSoXIgU/XZSoKdgiAXUlYaxQR6ShzSKFGgI5mFAlSAVjCZxYID9QtI+jvPtYHkkLuh13B35FCSydb/V+rKQfni5yETQDTj++khrL3Vpykrx3DWst+xlAErrqJyhVEI6PgGoF11WBPSF7lf0xAqUB6ljVCMj7Wgewvja58MWWBSuKtfXqbrNlxUb4sRZs8V4UzGn60gPwoRr+6HLm+V/J7qfgpC4/HaRnVdhTi7uTIXW1LOjbFjrWSxfUetyEJOBIDlLs/AVBrRj35oTr5wBpxJ/Rh694Oen7rkN3DKwBXhuUOZqddgQpNP9TY3t5LdcRpGuU/M7UJVQczwHKR5D+/v2K6Ye2GgVajyC9IpC0fADmHnJ9BOk1gNQlbaSry9fYxf8CiB5+ggtHdcsAAAAASUVORK5CYII=";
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
    "Copy the Transaction ID (TID) from the Easypaisa receipt and take a screenshot.",
    "Come back here, tap \"I paid\" and submit the TID and screenshot.",
  ],
  jazzcash: [
    "Open the JazzCash app and log in with your MPIN.",
    "Tap \"Scan QR\" and scan the code on this page, or choose \"Money Transfer\" → \"Mobile Account\" and enter the account number shown.",
    "Enter the exact order amount and confirm the payment.",
    "Copy the Transaction ID (TID) from the JazzCash receipt and take a screenshot.",
    "Come back here, tap \"I paid\" and submit the TID and screenshot.",
  ],
  trc20: [
    "Open your crypto wallet (Binance, Trust Wallet, TronLink, etc).",
    "Choose USDT and select the TRON (TRC20) network only.",
    "Scan the QR or paste the address shown and send the exact amount.",
    "Copy the transaction hash (TxID) and take a screenshot.",
    "Come back here, tap \"I paid\" and submit the TxID and screenshot.",
  ],
  bep20: [
    "Open your crypto wallet (Binance, Trust Wallet, MetaMask, etc).",
    "Choose USDT and select the BNB Smart Chain (BEP20) network only.",
    "Scan the QR or paste the address shown and send the exact amount.",
    "Copy the transaction hash (TxID) and take a screenshot.",
    "Come back here, tap \"I paid\" and submit the TxID and screenshot.",
  ],
};

const DEPOSIT_RULES = [
  { title: "Exact amount only", text: "Send exactly the order amount. A different amount cannot be matched and will not be credited.", color: "#FF5C5C" },
  { title: "10 minute limit", text: "Each QR / account is valid for 10 minutes. If time runs out, create a new deposit order.", color: "#FFB300" },
  { title: "One order, one payment", text: "Do not save the QR or pay the same order twice. Every order has a unique order number.", color: "#21D9CC" },
  { title: "Don't cancel after paying", text: "Never cancel an order after sending money. Submit your TID and screenshot instead.", color: "#A06BFF" },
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
      <circle cx="20" cy="20" r="20" fill="#1E2026" />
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
    <div className="relative overflow-hidden rounded-2xl p-4 text-white shadow-[0_10px_30px_rgba(0,0,0,0.35)]" style={{ background: b.grad }}>
      <div className="pointer-events-none absolute -top-12 -right-10 w-40 h-40 rounded-full bg-white/15" />
      <div className="pointer-events-none absolute -bottom-14 -left-8 w-36 h-36 rounded-full bg-black/10" />
      <div className="relative flex items-center gap-3">
        <div className="h-14 px-3 rounded-xl bg-white flex items-center justify-center shadow-md" style={{ minWidth: 56 }}>
          {b.wide ? <img src={b.wide} alt={b.name} className="h-10 max-w-[120px] object-contain" draggable={false} /> : <MethodLogo id={id} size={40} />}
        </div>
        <div className="min-w-0">
          <div className="text-[17px] font-black leading-tight drop-shadow">{title}</div>
          <div className="text-[11.5px] text-white/85 mt-0.5">{sub ?? `Pay securely with ${b.name}`}</div>
        </div>
      </div>
      <div className="relative mt-3 flex items-center gap-3 text-[10.5px] font-semibold text-white/90">
        <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> Secure</span>
        <span className="flex items-center gap-1"><Zap className="w-3.5 h-3.5" /> Fast credit</span>
        {withdraw ? <span className="flex items-center gap-1"><Lock className="w-3.5 h-3.5" /> Verified payout</span> : <span className="flex items-center gap-1"><Gift className="w-3.5 h-3.5" /> +{getBonusConfig().depositBonusPct}% bonus</span>}
      </div>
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

      <p className="mt-7 text-[16px] font-black text-white">{title}</p>
      <p key={stageIdx} className="mt-1.5 text-[12.5px] font-semibold dp-fade" style={{ color: b.main === "#ED1C24" ? "#FF8A8F" : b.main }}>{stages[stageIdx]}</p>

      <div className="mt-5 w-full max-w-[280px]">
        <div className="relative h-3 rounded-full bg-white/10 overflow-hidden">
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
          <span className="text-[#9EA2A8] flex items-center gap-1">
            {[0, 1, 2].map((i) => (
              <span key={i} className="w-1.5 h-1.5 rounded-full bg-white" style={{ animation: `dpBounce 1s ${i * 0.15}s infinite` }} />
            ))}
          </span>
          <span className="font-black text-white">{Math.floor(progress)}%</span>
        </div>
      </div>

      <div className="mt-6 w-full max-w-[300px] space-y-2 text-left">
        {stages.map((s, i) => (
          <div key={s} className={`flex items-center gap-2.5 px-3 py-2 rounded-xl transition ${i <= stageIdx ? "bg-white/[0.06]" : "opacity-40"}`}>
            {i < stageIdx ? (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" style={{ color: "#2BD06D" }} />
            ) : i === stageIdx ? (
              <span className="w-4 h-4 rounded-full border-2 border-white/20 flex-shrink-0" style={{ borderTopColor: b.main, animation: "dpSpin .8s linear infinite" }} />
            ) : (
              <span className="w-4 h-4 rounded-full border-2 border-white/15 flex-shrink-0" />
            )}
            <span className="text-[12px] text-white/90">{s}</span>
          </div>
        ))}
      </div>
      <p className="mt-6 text-[11px] text-[#6F7380] flex items-center gap-1"><Lock className="w-3 h-3" /> 256-bit encrypted · Do not close this page</p>
    </div>
  );
}

function FakeQr({ seed }: { seed: string }) {
  // Placeholder pattern until a real QR image is set in DEPOSIT_METHODS.
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const n = 25;
  const cells: boolean[] = [];
  for (let i = 0; i < n * n; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    cells.push(((h >> 16) & 1) === 1);
  }
  const finder = (x: number, y: number) => {
    const inBox = (ox: number, oy: number) => x >= ox && x < ox + 7 && y >= oy && y < oy + 7;
    const ring = (ox: number, oy: number) => {
      const dx = x - ox, dy = y - oy;
      return dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
    };
    if (inBox(0, 0)) return ring(0, 0) ? 1 : 0;
    if (inBox(n - 7, 0)) return ring(n - 7, 0) ? 1 : 0;
    if (inBox(0, n - 7)) return ring(0, n - 7) ? 1 : 0;
    return -1;
  };
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className="w-full h-full" shapeRendering="crispEdges">
      <rect width={n} height={n} fill="#fff" />
      {cells.map((on, i) => {
        const x = i % n, y = Math.floor(i / n);
        const f = finder(x, y);
        const fill = f === -1 ? on : f === 1;
        return fill ? <rect key={i} x={x} y={y} width="1" height="1" fill="#111" /> : null;
      })}
    </svg>
  );
}

function DepositFlow({ balance, onClose, toast }: { balance: number; onClose: () => void; toast: (m: string) => void }) {
  const bonusCfg = getBonusConfig();
  const DEPOSIT_BONUS = bonusCfg.depositBonusEnabled ? bonusCfg.depositBonusPct / 100 : 0;
  const bonusPct = bonusCfg.depositBonusEnabled ? bonusCfg.depositBonusPct : 0;
  const isFirstDeposit = !hasDeposited(sessionPhone());
  const firstBonus = (a: number) => (isFirstDeposit ? firstDepositBonusFor(a, bonusCfg) : 0);
  const C = { bg: "#15131E", card: "#201D2B", card2: "#282537", border: "rgba(255,255,255,0.08)", grad: "linear-gradient(90deg, #21D9CC 0%, #BED921 100%)" };
  const AMOUNT_COLORS = ["#21D9CC", "#3FA2FF", "#A06BFF", "#FF6FB5", "#FFB300", "#FF7A45", "#2BD06D", "#F2554F", "#FFD54A"];
  const [method, setMethod] = useState<DepositMethodId>("easypaisa");
  const [amount, setAmount] = useState<number>(500);
  const [custom, setCustom] = useState("500");
  const [step, setStep] = useState<"form" | "loading" | "account" | "qr" | "proof" | "submitting" | "done">("form");
  const [fromAccount, setFromAccount] = useState("");
  const [orderNo, setOrderNo] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [txId, setTxId] = useState("");
  const [shot, setShot] = useState<string>("");
  const [orders, setOrders] = useState<DepositOrder[]>([]);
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
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("winzo_deposit_orders");
      if (raw) setOrders(JSON.parse(raw));
    } catch {}
  }, []);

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

  const saveOrders = (list: DepositOrder[]) => {
    setOrders(list);
    localStorage.setItem("winzo_deposit_orders", JSON.stringify(list));
  };

  // 10-minute QR countdown
  useEffect(() => {
    if (step !== "qr" && step !== "proof") return;
    if (secondsLeft <= 0) {
      toast("Order expired. Please create a new deposit.");
      setStep("form");
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [step, secondsLeft]);

  const baseM = DEPOSIT_METHODS.find((x) => x.id === method)!;
  const adminPm = adminPayFor(method);
  const m = adminPm
    ? { ...baseM, receiveName: adminPm.accountTitle || baseM.receiveName, receiveAccount: adminPm.accountNumber || baseM.receiveAccount, qrImage: adminPm.qrCodeUrl || "" }
    : baseM;
  const isUsdt = method === "trc20" || method === "bep20";
  const usdtValid = usdtAmount >= USDT_MIN && usdtAmount <= USDT_MAX;
  const liveRate = rate ?? USDT_FALLBACK_RATE;
  const usdtPkr = usdtAmount * liveRate;
  const b = BRAND[method];
  const isWallet = method === "easypaisa" || method === "jazzcash";
  const valid = amount >= DEPOSIT_MIN && amount <= DEPOSIT_MAX;
  const fdTiers = [...bonusCfg.firstDepositTiers].filter((t) => t.amount > 0).sort((x, y) => x.amount - y.amount);
  const fd0 = fdTiers[0] ?? { amount: 0, bonus: 0 };
  const fdMax = fdTiers.reduce((m, t) => Math.max(m, t.bonus), 0);
  const fdCurrent = [...fdTiers].reverse().find((t) => amount >= t.amount);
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
    const ms = 10000 + Math.floor(Math.random() * 10000);
    setLoadMs(ms);
    setStep("loading");
    setTimeout(() => setStep("account"), ms);
  };

  const submitAccount = () => {
    if (fromAccount.trim().length < 6) return toast(`Please enter a valid ${m.accountLabel.toLowerCase()}`);
    setOrderNo(newOrderNo());
    setSecondsLeft(600);
    setTxId("");
    setShot("");
    setStep("qr");
  };

  const submitProof = () => {
    if (txId.trim().length < 4) return toast("Please enter the transaction ID");
    if (!shot) return toast("Please upload the payment screenshot");
    setStep("submitting");
    setTimeout(() => {
      saveOrders([
        { orderNo, amount, method, time: fmtTime(new Date()), status: "Processing", fromAccount: fromAccount.trim(), txId: txId.trim() },
        ...orders,
      ]);
      // send to the admin Deposits queue
      const ph = sessionPhone();
      pushAdminOrder("winzo_admin_deposits", {
        id: orderNo, userId: ph, userPhone: ph,
        method: method === "jazzcash" ? "JazzCash" : "EasyPaisa",
        senderAccountTitle: "", senderAccountNumber: fromAccount.trim(), trxId: txId.trim(),
        amount, screenshotUrl: shot, status: "Pending", createdAt: adminStamp(),
      });
      setStep("done");
    }, 10000);
  };

  const statusColor = (s: DepositOrder["status"]) => (s === "Completed" ? "#17B15E" : s === "Rejected" ? "#F2554F" : "#FFB300");
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const timePct = (secondsLeft / 600) * 100;

  const TopBar = ({ title, onBack, brand }: { title: string; onBack: () => void; brand?: boolean }) => (
    <div
      className="sticky top-0 z-10 h-12 flex items-center justify-center border-b flex-shrink-0"
      style={brand ? { background: b.grad, borderColor: "rgba(255,255,255,0.15)" } : { background: "linear-gradient(90deg, #1E2A3A 0%, #201D2B 50%, #2A1F35 100%)", borderColor: C.border }}
    >
      <button onClick={onBack} className="absolute left-2 w-9 h-9 flex items-center justify-center text-white" aria-label="Back">
        <ChevronRight className="w-5 h-5 rotate-180" />
      </button>
      <h2 className="text-[15px] font-black text-white flex items-center gap-2">
        {brand && <MethodLogo id={method} size={22} />}
        {title}
      </h2>
      <button onClick={() => toast("Customer service is online 24/7")} className="absolute right-2 w-9 h-9 flex items-center justify-center text-white/90" aria-label="Help">
        <Headphones className="w-[18px] h-[18px]" />
      </button>
    </div>
  );

  const SectionTitle = ({ icon: Icon, title, color }: { icon: typeof Wallet; title: string; color: string }) => (
    <div className="flex items-center gap-2 mb-3">
      <span className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${color}22` }}>
        <Icon className="w-4 h-4" style={{ color }} />
      </span>
      <h3 className="text-[13.5px] font-black text-white">{title}</h3>
    </div>
  );

  const StepsCard = () => (
    <div className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
      <SectionTitle icon={BookOpen} title={`How to pay with ${b.name}`} color={b.main === "#ED1C24" ? "#FF6B70" : b.main} />
      <ol className="space-y-2.5">
        {PAY_STEPS[method].map((t, i) => (
          <li key={t} className="flex gap-3">
            <span className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black text-white flex-shrink-0 shadow" style={{ background: b.grad }}>{i + 1}</span>
            <span className="text-[12px] leading-relaxed text-[#C9CDD3] pt-0.5">{t}</span>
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
        className="relative w-full max-w-md h-full overflow-y-auto overflow-x-hidden flex flex-col md:border-x md:border-white/10"
        style={{ background: "radial-gradient(120% 50% at 50% 0%, #1F2B3D 0%, #15131E 55%)" }}
      >
        {step === "form" && (
          <>
            <TopBar title="Deposit" onBack={onClose} />
            <div className="p-3 space-y-3.5 pb-10 dp-fade">
              {/* Balance */}
              <div className="relative overflow-hidden rounded-2xl p-4 shadow-[0_10px_30px_rgba(33,217,204,0.25)]" style={{ background: "linear-gradient(135deg, #21D9CC 0%, #1A9FD6 50%, #6B4DFF 100%)" }}>
                <div className="pointer-events-none absolute -top-10 -right-8 w-36 h-36 rounded-full bg-white/15" />
                <div className="pointer-events-none absolute -bottom-12 left-10 w-32 h-32 rounded-full bg-[#FFD54A]/20" />
                <div className="relative flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-white/90 text-[12px] font-semibold">
                    <Wallet className="w-4 h-4" /> Total balance
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold text-white">PKR</span>
                </div>
                <div className="relative mt-1.5 flex items-center gap-2">
                  <span className="text-[28px] font-black text-white drop-shadow"><span className="text-base mr-1">Rs</span>{money(balance)}</span>
                  <button onClick={() => toast("Balance refreshed")} className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center" aria-label="Refresh">
                    <RefreshCw className="w-3.5 h-3.5 text-white" />
                  </button>
                </div>
                <div className="relative mt-3 flex gap-2">
                  <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/20 text-[10.5px] font-bold text-white"><Gift className="w-3 h-3 text-[#FFD54A]" /> {bonusPct}% bonus on every deposit</span>
                  <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/20 text-[10.5px] font-bold text-white"><Zap className="w-3 h-3 text-[#FFD54A]" /> Fast</span>
                </div>
              </div>

              {/* First deposit bonus */}
              {isFirstDeposit && !isUsdt && bonusCfg.firstDepositEnabled && fdTiers.length > 0 && (
                <div className="relative overflow-hidden rounded-2xl p-[1.5px] shadow-[0_12px_34px_rgba(255,170,40,0.28)]" style={{ background: "linear-gradient(135deg, #FFE27A 0%, #FF9A3C 45%, #FF4F7B 100%)" }}>
                  <div className="relative overflow-hidden rounded-[15px] p-3.5" style={{ background: "linear-gradient(160deg, #3A1D12 0%, #2A1530 55%, #1C1730 100%)" }}>
                    <div className="pointer-events-none absolute -top-14 -right-10 w-44 h-44 rounded-full bg-[#FFB74A]/20 blur-2xl" />
                    <div className="pointer-events-none absolute -bottom-16 -left-10 w-40 h-40 rounded-full bg-[#FF4F7B]/20 blur-2xl" />
                    <div className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent" style={{ animation: "dpShimmer 3.2s ease-in-out infinite" }} />

                    {/* header */}
                    <div className="relative flex items-center gap-3">
                      <div className="relative w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-[0_6px_18px_rgba(255,170,40,0.45)]" style={{ background: "linear-gradient(135deg, #FFE27A 0%, #FF9A3C 100%)", animation: "dpPulse 2.4s ease-in-out infinite" }}>
                        <Gift className="w-8 h-8 text-[#7A2E00]" />
                        <span className="absolute -top-1.5 -right-1.5 px-1.5 py-[1px] rounded-full bg-[#FF3B5C] text-[8.5px] font-black text-white border border-white/70">NEW</span>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-black tracking-[0.18em] text-[#FFB74A]">NEW MEMBER EXCLUSIVE</div>
                        <div className="text-[19px] leading-tight font-black bg-clip-text text-transparent" style={{ backgroundImage: "linear-gradient(90deg, #FFF3C4 0%, #FFD54A 50%, #FF9A3C 100%)" }}>FIRST DEPOSIT BONUS</div>
                        <div className="text-[11px] text-white/75">Up to <b className="text-[#FFD54A]">Rs {fdMax.toLocaleString()}</b> extra + {bonusPct}% on every deposit</div>
                      </div>
                    </div>

                    {/* tiers */}
                    <div className="relative mt-3.5 grid grid-cols-4 gap-1.5">
                      {fdTiers.map((t) => {
                        const on = valid && amount >= t.amount && fdCurrent?.amount === t.amount;
                        return (
                          <button
                            key={t.amount}
                            onClick={() => { setAmount(t.amount); setCustom(String(t.amount)); }}
                            className="relative rounded-xl pt-2 pb-1.5 text-center border transition active:scale-95"
                            style={on
                              ? { background: "linear-gradient(160deg, #FFE27A 0%, #FF9A3C 100%)", borderColor: "#FFF3C4", boxShadow: "0 0 16px rgba(255,190,70,0.6)" }
                              : { background: "rgba(255,255,255,0.05)", borderColor: "rgba(255,213,74,0.25)" }}
                          >
                            {on && <CheckCircle2 className="absolute -top-1.5 -right-1.5 w-4 h-4 text-[#17B15E] bg-white rounded-full" />}
                            <div className={`text-[9.5px] font-semibold ${on ? "text-[#7A2E00]" : "text-white/60"}`}>Deposit</div>
                            <div className={`text-[12px] font-black ${on ? "text-[#4A1B00]" : "text-white"}`}>{t.amount >= 1000 ? `${t.amount / 1000}K` : t.amount}+</div>
                            <div className={`mt-0.5 mx-1 rounded-md py-[2px] text-[11.5px] font-black ${on ? "bg-white/70 text-[#C2410C]" : "bg-[#FFD54A]/15 text-[#FFD54A]"}`}>+{t.bonus}</div>
                          </button>
                        );
                      })}
                    </div>

                    {/* live calculation */}
                    <div className="relative mt-3 rounded-xl p-2.5 border border-white/10 bg-black/25">
                      {valid && fdCurrent ? (
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="text-center"><div className="text-white/55">Deposit</div><div className="font-black text-white">Rs {amount.toLocaleString()}</div></div>
                          <span className="text-white/40 font-black">+</span>
                          <div className="text-center"><div className="text-white/55">{bonusPct}% bonus</div><div className="font-black text-[#7CE7FF]">Rs {money(amount * DEPOSIT_BONUS)}</div></div>
                          <span className="text-white/40 font-black">+</span>
                          <div className="text-center"><div className="text-white/55">1st bonus</div><div className="font-black text-[#FFD54A]">Rs {fdCurrent.bonus.toLocaleString()}</div></div>
                          <span className="text-white/40 font-black">=</span>
                          <div className="text-center px-2 py-1 rounded-lg" style={{ background: "linear-gradient(135deg, #17B15E 0%, #21D9CC 100%)" }}><div className="text-[9.5px] text-white/85">You get</div><div className="font-black text-white text-[12.5px]">Rs {money(amount * (1 + DEPOSIT_BONUS) + fdCurrent.bonus)}</div></div>
                        </div>
                      ) : (
                        <div className="text-center text-[11.5px] text-white/80">Deposit at least <b className="text-[#FFD54A]">Rs {fd0.amount.toLocaleString()}</b> to unlock <b className="text-[#FFD54A]">+Rs {fd0.bonus.toLocaleString()}</b> bonus. Tap a level to choose it.</div>
                      )}
                    </div>
                    <p className="relative mt-2 text-[10px] leading-snug text-white/55">You get the bonus of the highest level your deposit reaches. Example: Rs {(fdTiers[1]?.amount ? Math.round((fd0.amount + fdTiers[1].amount) / 2) : fd0.amount).toLocaleString()} gets +Rs {fd0.bonus}. Paid once, on your first approved deposit.</p>
                  </div>
                </div>
              )}

              {/* Payment methods */}
              <div className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <SectionTitle icon={CreditCard} title="Payment method" color="#3FA2FF" />
                <div className="grid grid-cols-4 gap-2">
                  {DEPOSIT_METHODS.map((pm) => {
                    const active = pm.id === method;
                    const pb = BRAND[pm.id];
                    return (
                      <button
                        key={pm.id}
                        onClick={() => setMethod(pm.id)}
                        className="relative pt-3 pb-2 rounded-xl border flex flex-col items-center gap-1.5 transition active:scale-95"
                        style={active ? { background: pb.soft, borderColor: pb.main, boxShadow: `0 0 14px ${pb.soft}` } : { backgroundColor: C.card2, borderColor: C.border }}
                      >
                        <MethodLogo id={pm.id} size={38} />
                        <span className={`text-[10px] font-bold leading-tight ${active ? "text-white" : "text-[#9EA2A8]"}`}>{pm.label}</span>
                        <span className="absolute -top-1.5 -right-1 text-[8px] font-black px-1 rounded bg-gradient-to-r from-[#FF5C5C] to-[#FF9A3C] text-white">+3%</span>
                        {active && <CheckCircle2 className="absolute top-1 left-1 w-3.5 h-3.5" style={{ color: pb.main }} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected method + smart pick */}
              <div className="relative overflow-hidden rounded-2xl p-3.5 text-white" style={{ background: b.grad }}>
                <div className="pointer-events-none absolute -top-10 -right-6 w-28 h-28 rounded-full bg-white/15" />
                <div className="relative flex items-center gap-3">
                  <div className="h-12 px-2.5 rounded-xl bg-white flex items-center justify-center shadow" style={{ minWidth: 48 }}>
                    {b.wide ? <img src={b.wide} alt={b.name} className="h-8 max-w-[96px] object-contain" draggable={false} /> : <MethodLogo id={method} size={34} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[14px] font-black flex items-center gap-1.5">Smart pick <Sparkles className="w-3.5 h-3.5 text-[#FFE680]" /></div>
                    <div className="text-[11px] text-white/85">{b.name} channel auto assigned · {isUsdt ? `${USDT_MIN} - ${USDT_MAX.toLocaleString()} USDT` : `Rs ${DEPOSIT_MIN} - ${DEPOSIT_MAX.toLocaleString()}`}</div>
                  </div>
                  <CheckCircle2 className="w-6 h-6 text-white" />
                </div>
              </div>

              {isUsdt ? (
                <>
              {/* USDT amount */}
              <div className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <SectionTitle icon={DollarSign} title="Deposit amount (USDT)" color="#26A17B" />
                <div className="grid grid-cols-3 gap-2">
                  {USDT_AMOUNTS.map((a) => {
                    const active = a === usdtAmount;
                    return (
                      <button
                        key={a}
                        onClick={() => { setUsdtAmount(a); setUsdtCustom(String(a)); }}
                        className="py-2.5 rounded-xl border flex items-center justify-center gap-1.5 transition active:scale-95"
                        style={active ? { background: b.grad, borderColor: b.main, boxShadow: `0 4px 14px ${b.main}55` } : { backgroundColor: C.card2, borderColor: `${b.main}40` }}
                      >
                        <MethodLogo id={method} size={20} />
                        <span className="text-[15px] font-black text-white">{a >= 1000 ? `${a / 1000}K` : a}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex items-center gap-2 px-3 h-12 rounded-xl border-2 transition" style={{ backgroundColor: C.card2, borderColor: usdtValid || !usdtCustom ? `${b.main}66` : "#F2554F" }}>
                  <MethodLogo id={method} size={24} />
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
                    className="dp-input flex-1 min-w-0 bg-transparent outline-none font-bold text-white placeholder:text-[#6F7380] placeholder:font-normal"
                  />
                  <span className="text-[12px] font-black" style={{ color: b.main }}>USDT</span>
                  {usdtCustom && (
                    <button onClick={() => { setUsdtCustom(""); setUsdtAmount(0); }} aria-label="Clear">
                      <X className="w-4 h-4 text-[#6F7380]" />
                    </button>
                  )}
                </div>

                {/* Live conversion */}
                <div className="mt-3 p-3 rounded-xl border" style={{ background: b.soft, borderColor: `${b.main}40` }}>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[10.5px] text-[#9EA2A8]">You pay</div>
                      <div className="flex items-center gap-1.5 text-[16px] font-black text-white"><MethodLogo id={method} size={18} />{usdtValid ? usdtAmount.toLocaleString(undefined, { maximumFractionDigits: 2 }) : 0} USDT</div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#9EA2A8]" />
                    <div className="text-right">
                      <div className="text-[10.5px] text-[#9EA2A8]">You receive</div>
                      <div className="text-[16px] font-black text-[#2BD06D]">≈ Rs {usdtValid ? money(usdtPkr) : "0.00"}</div>
                    </div>
                  </div>
                  <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 text-[#C9CDD3]">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: rate ? "#2BD06D" : "#FFB300", animation: "dpPulse 1.2s infinite" }} />
                      1 USDT ≈ Rs {liveRate.toFixed(2)}
                    </span>
                    <button onClick={loadRate} className="flex items-center gap-1 text-[#9EA2A8]">
                      {rate ? `Live · ${rateAt}` : "Estimated rate"} <RefreshCw className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                {!usdtValid && usdtCustom && <p className="mt-2 text-[11px] text-[#F2554F]">Enter an amount between {USDT_MIN} and {USDT_MAX.toLocaleString()} USDT</p>}
                <button
                  onClick={startDeposit}
                  disabled={!usdtValid}
                  className="relative overflow-hidden mt-3.5 w-full py-3.5 rounded-full text-[15px] font-black text-white shadow-lg active:scale-[0.98] transition disabled:opacity-40 disabled:shadow-none"
                  style={{ background: b.grad }}
                >
                  <span className="absolute inset-y-0 w-1/4 bg-gradient-to-r from-transparent via-white/50 to-transparent" style={{ animation: "dpShimmer 2.2s ease-in-out infinite" }} />
                  <span className="relative">Deposit {usdtValid ? `${usdtAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })} USDT` : ""}</span>
                </button>
              </div>

                </>
              ) : (
                <>
              {/* Amount */}
              <div className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <SectionTitle icon={DollarSign} title="Deposit amount" color="#FFB300" />
                <div className="grid grid-cols-3 gap-2">
                  {DEPOSIT_AMOUNTS.map((a, i) => {
                    const active = a === amount;
                    const col = AMOUNT_COLORS[i % AMOUNT_COLORS.length];
                    return (
                      <button
                        key={a}
                        onClick={() => { setAmount(a); setCustom(String(a)); }}
                        className="relative py-2.5 rounded-xl border transition active:scale-95 overflow-hidden"
                        style={active ? { background: `linear-gradient(135deg, ${col} 0%, ${col}AA 100%)`, borderColor: col, boxShadow: `0 4px 14px ${col}55` } : { backgroundColor: C.card2, borderColor: `${col}40` }}
                      >
                        <div className={`text-[15px] font-black ${active ? "text-[#15131E]" : "text-white"}`}>
                          <span className="text-[10px] mr-0.5">Rs</span>{a >= 1000 ? `${a / 1000}K` : a}
                        </div>
                        <div className="text-[9.5px] font-bold" style={{ color: active ? "rgba(21,19,30,0.75)" : col }}>+{bonusPct}% Rs {Math.round(a * DEPOSIT_BONUS)}{firstBonus(a) > 0 ? ` +${firstBonus(a)}` : ""}</div>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex items-center gap-2 px-3 h-12 rounded-xl border-2 transition" style={{ backgroundColor: C.card2, borderColor: valid || !custom ? "rgba(33,217,204,0.35)" : "#F2554F" }}>
                  <span className="text-[15px] font-black text-[#21D9CC]">Rs</span>
                  <input
                    inputMode="numeric"
                    value={custom}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                      setCustom(v);
                      setAmount(Number(v) || 0);
                    }}
                    placeholder={`${DEPOSIT_MIN} - ${DEPOSIT_MAX.toLocaleString()}`}
                    className="dp-input flex-1 min-w-0 bg-transparent outline-none font-bold text-white placeholder:text-[#6F7380] placeholder:font-normal"
                  />
                  {custom && (
                    <button onClick={() => { setCustom(""); setAmount(0); }} aria-label="Clear">
                      <X className="w-4 h-4 text-[#6F7380]" />
                    </button>
                  )}
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                  <div className="py-2 rounded-lg bg-[#3FA2FF]/10"><div className="text-[10px] text-[#9EA2A8]">Amount</div><div className="text-[12px] font-black text-[#3FA2FF]">Rs {valid ? amount.toLocaleString() : 0}</div></div>
                  <div className="py-2 rounded-lg bg-[#FF5C5C]/10"><div className="text-[10px] text-[#9EA2A8]">Bonus {bonusPct}%{isFirstDeposit ? " + 1st" : ""}</div><div className="text-[12px] font-black text-[#FF6B6B]">+Rs {valid ? money(amount * DEPOSIT_BONUS + firstBonus(amount)) : "0.00"}</div></div>
                  <div className="py-2 rounded-lg bg-[#2BD06D]/10"><div className="text-[10px] text-[#9EA2A8]">You get</div><div className="text-[12px] font-black text-[#2BD06D]">Rs {valid ? money(amount * (1 + DEPOSIT_BONUS) + firstBonus(amount)) : "0.00"}</div></div>
                </div>
                {!valid && custom && <p className="mt-2 text-[11px] text-[#F2554F]">Enter an amount between Rs {DEPOSIT_MIN} and Rs {DEPOSIT_MAX.toLocaleString()}</p>}
                <button
                  onClick={startDeposit}
                  disabled={!valid}
                  className="relative overflow-hidden mt-3.5 w-full py-3.5 rounded-full text-[15px] font-black text-[#15131E] shadow-[0_8px_22px_rgba(33,217,204,0.35)] active:scale-[0.98] transition disabled:opacity-40 disabled:shadow-none"
                  style={{ background: C.grad }}
                >
                  <span className="absolute inset-y-0 w-1/4 bg-gradient-to-r from-transparent via-white/50 to-transparent" style={{ animation: "dpShimmer 2.2s ease-in-out infinite" }} />
                  <span className="relative">Deposit {valid ? `Rs ${amount.toLocaleString()}` : ""}</span>
                </button>
              </div>

                </>
              )}

              {/* How to pay */}
              <StepsCard />

              {/* Instructions */}
              <div className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <SectionTitle icon={Info} title="Recharge instructions" color="#FF6B6B" />
                <div className="grid grid-cols-2 gap-2">
                  {(isUsdt ? USDT_RULES : DEPOSIT_RULES).map((r) => (
                    <div key={r.title} className="p-2.5 rounded-xl border-l-[3px]" style={{ background: `${r.color}12`, borderColor: r.color }}>
                      <div className="text-[11.5px] font-black" style={{ color: r.color }}>{r.title}</div>
                      <div className="mt-1 text-[10.5px] leading-snug text-[#B4B8BF]">{r.text}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* History */}
              <div>
                <div className="px-0.5"><SectionTitle icon={History} title="Deposit history" color="#A06BFF" /></div>
                {orders.length === 0 ? (
                  <div className="py-10 rounded-2xl border text-center" style={{ backgroundColor: C.card, borderColor: C.border }}>
                    <Receipt className="w-9 h-9 mx-auto text-[#A06BFF]/50" />
                    <div className="mt-2 text-[12px] text-[#6F7380]">No deposit records yet</div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {orders.map((o) => {
                      const ob = BRAND[o.method];
                      return (
                        <div key={o.orderNo} className="relative overflow-hidden p-3.5 pl-4 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                          <span className="absolute left-0 top-0 bottom-0 w-1" style={{ background: ob.grad }} />
                          <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
                            <span className="px-3 py-1 rounded-lg text-[12px] font-bold text-white" style={{ background: ob.grad }}>Deposit</span>
                            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-bold" style={{ color: statusColor(o.status), background: `${statusColor(o.status)}1F` }}>
                              <span className="w-1.5 h-1.5 rounded-full" style={{ background: statusColor(o.status), animation: o.status === "Processing" ? "dpPulse 1s infinite" : undefined }} />
                              {o.status}
                            </span>
                          </div>
                          <div className="pt-2.5 space-y-2 text-[12px]">
                            <div className="flex justify-between"><span className="text-[#9EA2A8]">Order amount</span><span className="font-black text-[#FFB300]">Rs {money(o.amount)}</span></div>
                            <div className="flex justify-between items-center">
                              <span className="text-[#9EA2A8]">Type</span>
                              <span className="flex items-center gap-1.5 text-white font-semibold"><MethodLogo id={o.method} size={18} />{DEPOSIT_METHODS.find((x) => x.id === o.method)?.label}</span>
                            </div>
                            <div className="flex justify-between"><span className="text-[#9EA2A8]">Time</span><span className="text-white">{o.time}</span></div>
                            <div className="flex justify-between items-center">
                              <span className="text-[#9EA2A8]">Order number</span>
                              <button onClick={() => copy(o.orderNo, "Order number copied")} className="flex items-center gap-1 text-white font-mono text-[11px]">
                                {o.orderNo}<Copy className="w-3 h-3 text-[#9EA2A8]" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {step === "loading" && (
          <>
            <TopBar title={b.name} onBack={() => setStep("form")} brand />
            <DepositLoader
              id={method}
              duration={loadMs}
              title={`Connecting to ${b.name}`}
              stages={["Creating secure session", `Finding a ${b.name} channel`, "Assigning receiving account", "Preparing your order"]}
            />
          </>
        )}

        {step === "account" && (
          <>
            <TopBar title={b.name} onBack={() => setStep("form")} brand />
            <div className="p-3 space-y-3.5 pb-10 dp-fade">
              <BrandBanner id={method} title={`Deposit with ${b.name}`} sub="Step 1 of 3 · Enter your sending account" />

              {/* Progress steps */}
              <div className="flex items-center gap-1.5 px-1">
                {["Account", "Pay", "Confirm"].map((s, i) => (
                  <div key={s} className="flex-1">
                    <div className="h-1.5 rounded-full" style={{ background: i === 0 ? b.grad : "rgba(255,255,255,0.1)" }} />
                    <div className={`mt-1 text-[10px] font-bold ${i === 0 ? "text-white" : "text-[#6F7380]"}`}>{i + 1}. {s}</div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-2xl border text-center" style={{ backgroundColor: C.card, borderColor: b.main + "55" }}>
                <div className="text-[12px] text-[#9EA2A8]">Deposit amount</div>
                <div className="text-[30px] font-black text-white"><span className="text-base mr-1" style={{ color: b.main === "#ED1C24" ? "#FF6B70" : b.main }}>Rs</span>{money(amount)}</div>
                <div className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full bg-[#FF5C5C]/15 text-[11px] font-bold text-[#FF6B6B]"><Gift className="w-3 h-3" /> Bonus +Rs {money(amount * DEPOSIT_BONUS + firstBonus(amount))}</div>
              </div>

              <div className="p-4 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <label className="text-[13px] font-black text-white flex items-center gap-2"><Smartphone className="w-4 h-4" style={{ color: b.main === "#ED1C24" ? "#FF6B70" : b.main }} /> {m.accountLabel}</label>
                <p className="text-[11px] text-[#9EA2A8] mt-1">Enter the {b.name} account you will send the payment from. It must match the sender on your receipt.</p>
                <div className="mt-3 flex items-center gap-2 h-12 px-3 rounded-xl border-2 bg-[#282537] focus-within:border-white/40 transition" style={{ borderColor: b.main + "66" }}>
                  <MethodLogo id={method} size={24} />
                  <input
                    value={fromAccount}
                    onChange={(e) => setFromAccount(isWallet ? e.target.value.replace(/\D/g, "").slice(0, 11) : e.target.value.trim())}
                    inputMode={isWallet ? "numeric" : "text"}
                    placeholder={isWallet ? "03XXXXXXXXX" : "Wallet address"}
                    className="dp-input flex-1 min-w-0 bg-transparent text-white outline-none placeholder:text-[#6F7380]"
                  />
                </div>
                <button onClick={submitAccount} className="mt-4 w-full py-3.5 rounded-full text-[15px] font-black text-white active:scale-[0.98] transition shadow-lg" style={{ background: b.grad }}>
                  Submit
                </button>
              </div>

              <StepsCard />
            </div>
          </>
        )}

        {(step === "qr" || step === "proof") && (
          <>
            <TopBar title={b.name} onBack={() => setStep("form")} brand />
            <div className="p-3 space-y-3.5 pb-10 dp-fade">
              <BrandBanner id={method} title={`Scan & pay with ${b.name}`} sub="Step 2 of 3 · Send the exact amount" />

              <div className="flex items-center gap-1.5 px-1">
                {["Account", "Pay", "Confirm"].map((s, i) => (
                  <div key={s} className="flex-1">
                    <div className="h-1.5 rounded-full" style={{ background: i <= 1 ? b.grad : "rgba(255,255,255,0.1)" }} />
                    <div className={`mt-1 text-[10px] font-bold ${i <= 1 ? "text-white" : "text-[#6F7380]"}`}>{i + 1}. {s}</div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-2xl border text-center" style={{ backgroundColor: C.card, borderColor: b.main + "55" }}>
                <div className="text-[11px] text-[#9EA2A8]">Send exactly</div>
                <button onClick={() => copy(String(amount), "Amount copied")} className="inline-flex items-center gap-1.5 text-[30px] font-black text-[#FFB300]">
                  Rs {money(amount)} <Copy className="w-4 h-4 text-[#9EA2A8]" />
                </button>

                <div className="relative mx-auto mt-3 w-56 h-56 p-[3px] rounded-[22px]" style={{ background: b.grad, animation: "dpGlow 2.4s ease-in-out infinite" }}>
                  <div className="relative w-full h-full rounded-[19px] bg-white p-3">
                    {m.qrImage ? <img src={m.qrImage} alt="Payment QR" className="w-full h-full object-contain" /> : <FakeQr seed={orderNo} />}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="p-1 rounded-xl bg-white shadow"><MethodLogo id={method} size={38} /></div>
                    </div>
                  </div>
                </div>

                {/* Countdown */}
                <div className="mt-3.5 mx-auto max-w-[240px]">
                  <div className={`flex items-center justify-center gap-1.5 text-[13px] font-black ${secondsLeft < 60 ? "text-[#F2554F]" : "text-white"}`}>
                    <Clock className="w-4 h-4" /> Expires in {mm}:{ss}
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full rounded-full transition-[width] duration-1000 ease-linear" style={{ width: `${timePct}%`, background: secondsLeft < 60 ? "#F2554F" : b.grad }} />
                  </div>
                </div>

                <div className="mt-4 space-y-2 text-[12px] text-left">
                  {([
                    ["Account name", m.receiveName],
                    ["Account", m.receiveAccount],
                    ["Order number", orderNo],
                    ["Your account", fromAccount],
                  ] as [string, string][]).map(([k, v]) => (
                    <div key={k} className="flex justify-between items-center px-3 py-2.5 rounded-xl bg-[#282537] border-l-[3px]" style={{ borderColor: b.main }}>
                      <span className="text-[#9EA2A8]">{k}</span>
                      <button onClick={() => copy(v, `${k} copied`)} className="flex items-center gap-1 text-white font-semibold max-w-[60%] truncate">
                        <span className="truncate">{v}</span><Copy className="w-3 h-3 text-[#9EA2A8] flex-shrink-0" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-3 p-2.5 rounded-xl bg-[#F2554F]/10 border border-[#F2554F]/30 text-[11px] text-[#FF8A85] text-left flex gap-2">
                  <Info className="w-4 h-4 flex-shrink-0 mt-px" />
                  <span>Send the exact amount only, no more and no less. This QR is valid for this order only and expires in 10 minutes.</span>
                </div>
                <button onClick={() => setStep("proof")} className="mt-4 w-full py-3.5 rounded-full text-[15px] font-black text-white active:scale-[0.98] transition shadow-lg" style={{ background: b.grad }}>
                  I paid
                </button>
              </div>

              <StepsCard />
            </div>

            {step === "proof" && (
              <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/75">
                <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl overflow-hidden dp-fade" style={{ backgroundColor: C.card }}>
                  <div className="relative px-5 py-4 flex items-center gap-3 text-white" style={{ background: b.grad }}>
                    <MethodLogo id={method} size={34} />
                    <div className="flex-1">
                      <h3 className="text-[15px] font-black">Payment proof</h3>
                      <div className="text-[11px] text-white/85">Step 3 of 3 · {b.name} · Rs {money(amount)}</div>
                    </div>
                    <button onClick={() => setStep("qr")} className="w-8 h-8 rounded-full bg-black/20 flex items-center justify-center" aria-label="Close">
                      <X className="w-4 h-4 text-white" />
                    </button>
                  </div>
                  <div className="p-5 space-y-3.5">
                    <div>
                      <label className="text-[12px] font-bold text-white">Transaction ID (TID)</label>
                      <input
                        value={txId}
                        onChange={(e) => setTxId(e.target.value.trim())}
                        placeholder={`Enter ${b.name} transaction ID`}
                        className="dp-input mt-1.5 w-full h-12 px-3 rounded-xl border-2 bg-[#282537] text-white outline-none placeholder:text-[#6F7380]"
                        style={{ borderColor: b.main + "55" }}
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-bold text-white">Payment screenshot</label>
                      <label className="mt-1.5 flex flex-col items-center justify-center h-40 rounded-xl border-2 border-dashed bg-[#282537] cursor-pointer overflow-hidden" style={{ borderColor: b.main + "77" }}>
                        {shot ? (
                          <img src={shot} alt="Payment screenshot" className="w-full h-full object-contain" />
                        ) : (
                          <>
                            <span className="w-11 h-11 rounded-full flex items-center justify-center" style={{ background: b.soft }}>
                              <Download className="w-5 h-5 rotate-180" style={{ color: b.main === "#ED1C24" ? "#FF6B70" : b.main }} />
                            </span>
                            <span className="mt-2 text-[12px] text-[#9EA2A8]">Tap to upload your {b.name} receipt</span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) setShot(URL.createObjectURL(f));
                          }}
                        />
                      </label>
                    </div>
                    <button onClick={submitProof} className="w-full py-3.5 rounded-full text-[15px] font-black text-white active:scale-[0.98] transition shadow-lg" style={{ background: b.grad }}>
                      Submit
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {step === "submitting" && (
          <>
            <TopBar title={b.name} onBack={() => {}} brand />
            <DepositLoader
              id={method}
              duration={10000}
              title="Submitting your payment"
              stages={["Uploading screenshot", "Verifying transaction ID", "Matching your order", "Sending for confirmation"]}
            />
          </>
        )}

        {step === "done" && (
          <>
            <TopBar title={b.name} onBack={() => setStep("form")} brand />
            <div className="flex-1 flex flex-col items-center justify-center px-6 text-center py-16 dp-fade">
              <div className="relative w-28 h-28 flex items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-[#2BD06D]/25" style={{ animation: "dpRipple 1.8s ease-out infinite" }} />
                <div className="relative w-24 h-24 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(43,208,109,0.45)]" style={{ background: "linear-gradient(135deg, #2BD06D, #0E9F4F)", animation: "dpPop .6s ease both" }}>
                  <Check className="w-12 h-12 text-white" strokeWidth={3} />
                </div>
              </div>
              <h3 className="mt-6 text-[19px] font-black text-white">Order submitted</h3>
              <p className="mt-2 text-[12.5px] text-[#9EA2A8] leading-relaxed">
                Your order will be confirmed shortly. It can take 5 minutes to 2 hours.
              </p>
              <div className="mt-5 w-full p-4 rounded-2xl border text-left space-y-2 text-[12px]" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <div className="flex justify-between items-center"><span className="text-[#9EA2A8]">Method</span><span className="flex items-center gap-1.5 text-white font-bold"><MethodLogo id={method} size={18} />{b.name}</span></div>
                <div className="flex justify-between"><span className="text-[#9EA2A8]">Amount</span><span className="font-black text-[#FFB300]">Rs {money(amount)}</span></div>
                <div className="flex justify-between"><span className="text-[#9EA2A8]">Bonus</span><span className="font-black text-[#FF6B6B]">+Rs {money(amount * DEPOSIT_BONUS + firstBonus(amount))}</span></div>
                <div className="flex justify-between"><span className="text-[#9EA2A8]">Status</span><span className="font-black text-[#FFB300]">Processing</span></div>
                <div className="flex justify-between"><span className="text-[#9EA2A8]">Order</span><span className="font-mono text-white text-[11px]">{orderNo}</span></div>
              </div>
              <button onClick={() => setStep("form")} className="mt-6 w-full py-3.5 rounded-full text-[15px] font-black text-[#15131E] shadow-[0_8px_22px_rgba(33,217,204,0.35)]" style={{ background: C.grad }}>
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
type WithdrawOrder = { orderNo: string; amount: number; method: WithdrawMethodId; account: string; time: string; status: "Processing" | "Completed" | "Rejected" };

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

function WithdrawFlow({ balance, uid, onClose, onWithdraw, toast }: { balance: number; uid: string; onClose: () => void; onWithdraw: (amount: number, method: WithdrawMethodId) => void; toast: (m: string) => void }) {
  const C = { card: "#201D2B", card2: "#282537", border: "rgba(255,255,255,0.08)", grad: "linear-gradient(90deg, #21D9CC 0%, #BED921 100%)" };
  const accKey = `winzo_bound_accounts_${uid}`;
  const nameKey = `winzo_bound_name_${uid}`;
  const ordKey = `winzo_withdraw_orders_${uid}`;

  const [screen, setScreen] = useState<"main" | "bind" | "loading" | "done">("main");
  const [method, setMethod] = useState<WithdrawMethodId>("easypaisa");
  const [accounts, setAccounts] = useState<BoundAccount[]>([]);
  const [lockedName, setLockedName] = useState("");
  const [orders, setOrders] = useState<WithdrawOrder[]>([]);
  const [amountStr, setAmountStr] = useState("");
  const [bindName, setBindName] = useState("");
  const [bindAccount, setBindAccount] = useState("");
  const [bindError, setBindError] = useState("");
  const [lastOrder, setLastOrder] = useState<WithdrawOrder | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setAccounts(JSON.parse(localStorage.getItem(accKey) || "[]"));
      setLockedName(localStorage.getItem(nameKey) || "");
      setOrders(JSON.parse(localStorage.getItem(ordKey) || "[]"));
    } catch {}
  }, [uid]);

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
  const wagerInfo = getWager(sessionPhone());
  const wagerLeft = Math.max(0, wagerInfo.required - wagerInfo.done);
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

  const saveBind = () => {
    const name = (lockedName || bindName).trim().replace(/\s+/g, " ");
    const acc = bindAccount.trim();
    if (name.length < 3) return setBindError("Please enter your full name as on your account");
    if (!/^03\d{9}$/.test(acc)) return setBindError(`Please enter a valid ${pm.label} number (03XXXXXXXXX)`);
    if (accounts.some((a) => a.method === method)) return setBindError(`A ${pm.label} account is already bound to this game account`);
    let registry: Record<string, string> = {};
    try { registry = JSON.parse(localStorage.getItem(BIND_REGISTRY_KEY) || "{}"); } catch {}
    const key = `${method}:${acc}`;
    if (registry[key] && registry[key] !== uid) return setBindError("This account is already bound to a different game account");
    registry[key] = uid;
    localStorage.setItem(BIND_REGISTRY_KEY, JSON.stringify(registry));
    const next = [...accounts, { method, bank: pm.label, name, account: acc, boundAt: fmtTime(new Date()) }];
    setAccounts(next);
    localStorage.setItem(accKey, JSON.stringify(next));
    if (!lockedName) {
      setLockedName(name);
      localStorage.setItem(nameKey, name);
    }
    toast(`${pm.label} account bound successfully`);
    setScreen("main");
  };

  const submitWithdraw = () => {
    if (!bound) return toast(`Please bind a ${pm.label} account first`);
    const wagerLeftNow = remainingWager(sessionPhone());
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
    setTimeout(() => {
      const next = [order, ...orders];
      setOrders(next);
      localStorage.setItem(ordKey, JSON.stringify(next));
      const ph = sessionPhone();
      pushAdminOrder("winzo_admin_withdrawals", {
        id: order.orderNo, userId: uid, userPhone: ph,
        method: method === "jazzcash" ? "JazzCash" : "EasyPaisa",
        accountTitle: lockedName || bound.name || "", accountNumber: bound.account,
        amount, status: "Pending", createdAt: adminStamp(d),
        crossBetWarning: isRiskFlagged(ph),
        riskIncidents: getRiskIncidents(ph).slice(0, 10),
      });
      onWithdraw(amount, method);
      setLastOrder(order);
      setAmountStr("");
      setScreen("done");
    }, 6000);
  };

  const TopBar = ({ title, onBack, brand }: { title: string; onBack: () => void; brand?: boolean }) => (
    <div
      className="sticky top-0 z-10 h-12 flex items-center justify-center border-b flex-shrink-0"
      style={brand ? { background: b.grad, borderColor: "rgba(255,255,255,0.15)" } : { background: "linear-gradient(90deg, #1E2A3A 0%, #201D2B 50%, #2A1F35 100%)", borderColor: C.border }}
    >
      <button onClick={onBack} className="absolute left-2 w-9 h-9 flex items-center justify-center text-white" aria-label="Back">
        <ChevronRight className="w-5 h-5 rotate-180" />
      </button>
      <h2 className="text-[15px] font-black text-white flex items-center gap-2">
        {brand && <MethodLogo id={pm.logo} size={22} />}
        {title}
      </h2>
      <button onClick={() => toast("Customer service is online 24/7")} className="absolute right-2 w-9 h-9 flex items-center justify-center text-white/90" aria-label="Help">
        <Headphones className="w-[18px] h-[18px]" />
      </button>
    </div>
  );

  const SectionTitle = ({ icon: Icon, title, color }: { icon: typeof Wallet; title: string; color: string }) => (
    <div className="flex items-center gap-2 mb-3">
      <span className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${color}22` }}>
        <Icon className="w-4 h-4" style={{ color }} />
      </span>
      <h3 className="text-[13.5px] font-black text-white">{title}</h3>
    </div>
  );

  const rules = [
    { text: <>Need to bet <b className="text-[#FF6B6B]">Rs 0.00</b> to be able to withdraw</>, color: "#FF6B6B" },
    { text: <>Withdrawal time <b className="text-[#FFB300]">00:00 - 23:59</b></>, color: "#FFB300" },
    { text: <>Remaining withdrawals today <b className="text-[#21D9CC]">{remainingToday}</b></>, color: "#21D9CC" },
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
        className="relative w-full max-w-md h-full overflow-y-auto overflow-x-hidden flex flex-col md:border-x md:border-white/10"
        style={{ background: "radial-gradient(120% 50% at 50% 0%, #1F2B3D 0%, #15131E 55%)" }}
      >
        {screen === "main" && (
          <>
            <TopBar title="Withdraw" onBack={onClose} />
            <div className="p-3 space-y-3.5 pb-10 dp-fade">
              {/* Balance */}
              <div className="relative overflow-hidden rounded-2xl p-4 shadow-[0_10px_30px_rgba(91,120,255,0.25)]" style={{ background: "linear-gradient(135deg, #5BB8FF 0%, #2771E0 50%, #6B4DFF 100%)" }}>
                <div className="pointer-events-none absolute -top-10 -right-8 w-36 h-36 rounded-full bg-white/15" />
                <div className="pointer-events-none absolute -bottom-12 left-10 w-32 h-32 rounded-full bg-[#21D9CC]/20" />
                <div className="relative flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-white/90 text-[12px] font-semibold"><Wallet className="w-4 h-4" /> Available balance</div>
                  <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold text-white">PKR</span>
                </div>
                <div className="relative mt-1.5 flex items-center gap-2">
                  <span className="text-[28px] font-black text-white drop-shadow"><span className="text-base mr-1">Rs</span>{money(balance)}</span>
                  <button onClick={() => toast("Balance refreshed")} className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center" aria-label="Refresh">
                    <RefreshCw className="w-3.5 h-3.5 text-white" />
                  </button>
                </div>
                <div className="relative mt-3 flex gap-2">
                  <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/20 text-[10.5px] font-bold text-white"><ShieldCheck className="w-3 h-3 text-[#7CFFB2]" /> Secure payout</span>
                  <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/20 text-[10.5px] font-bold text-white"><Clock className="w-3 h-3 text-[#FFD54A]" /> 24/7</span>
                </div>
              </div>

              {/* Betting requirement (wager) */}
              <div className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: wagerLeft > 0 ? "rgba(255,179,0,0.45)" : "rgba(23,177,94,0.4)" }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[13px] font-black text-white"><Zap className="w-4 h-4" style={{ color: wagerLeft > 0 ? "#FFB300" : "#17B15E" }} /> Betting requirement</div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: wagerLeft > 0 ? "rgba(255,179,0,0.15)" : "rgba(23,177,94,0.15)", color: wagerLeft > 0 ? "#FFB300" : "#17B15E" }}>{wagerLeft > 0 ? "In progress" : "Completed"}</span>
                </div>
                <div className="mt-2.5 h-2 rounded-full bg-black/30 overflow-hidden">
                  <div className="h-full rounded-full transition-all" style={{ width: `${wagerPct}%`, background: wagerLeft > 0 ? "linear-gradient(90deg,#FFB300,#FF6B6B)" : "linear-gradient(90deg,#17B15E,#21D9CC)" }} />
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div><div className="text-[#9EA2A8]">Required</div><div className="font-black text-white">Rs {money(wagerInfo.required)}</div></div>
                  <div><div className="text-[#9EA2A8]">Bet so far</div><div className="font-black text-[#3FA2FF]">Rs {money(wagerInfo.done)}</div></div>
                  <div><div className="text-[#9EA2A8]">Remaining</div><div className="font-black" style={{ color: wagerLeft > 0 ? "#FFB300" : "#17B15E" }}>Rs {money(wagerLeft)}</div></div>
                </div>
                {wagerLeft > 0 && <p className="mt-2 text-[10.5px] text-[#9EA2A8]">Bet Rs {money(wagerLeft)} more to unlock withdrawals.</p>}
                {wagerLeft > 0 && wagerInfo.log[0]?.reason && <p className="mt-1 text-[10.5px] text-[#FFB300]">Latest: {wagerInfo.log[0].source} · {wagerInfo.log[0].reason}</p>}
              </div>

              {/* Methods */}
              <div className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <SectionTitle icon={CreditCard} title="Withdrawal method" color="#3FA2FF" />
                <div className="grid grid-cols-3 gap-2">
                  {WITHDRAW_METHODS.map((w) => {
                    const active = w.id === method;
                    const wb = BRAND[w.logo];
                    return (
                      <button
                        key={w.id}
                        onClick={() => pickMethod(w.id)}
                        className="relative pt-3 pb-2 rounded-xl border flex flex-col items-center gap-1.5 transition"
                        style={active ? { background: wb.soft, borderColor: wb.main, boxShadow: `0 0 14px ${wb.soft}` } : { backgroundColor: C.card2, borderColor: C.border }}
                      >
                        <MethodLogo id={w.logo} size={40} />
                        <span className={`text-[11px] font-bold ${active ? "text-white" : "text-[#9EA2A8]"}`}>{w.label}</span>
                        {active && <CheckCircle2 className="absolute top-1 left-1 w-3.5 h-3.5" style={{ color: wb.main }} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bound account */}
              {bound ? (
                <div className="relative overflow-hidden rounded-2xl p-4 text-white" style={{ background: b.grad }}>
                  <div className="pointer-events-none absolute -top-10 -right-6 w-32 h-32 rounded-full bg-white/15" />
                  <div className="relative flex items-center gap-3">
                    <div className="h-12 px-2.5 rounded-xl bg-white flex items-center justify-center shadow" style={{ minWidth: 48 }}>
                      {b.wide ? <img src={b.wide} alt={b.name} className="h-8 max-w-[96px] object-contain" draggable={false} /> : <MethodLogo id={pm.logo} size={34} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] text-white/85">{bound.bank}</div>
                      <div className="text-[17px] font-black tracking-wider">{mask(bound.account)}</div>
                      <div className="text-[11.5px] text-white/90 truncate">{bound.name}</div>
                    </div>
                    <span className="px-2 py-1 rounded-full bg-black/20 text-[10px] font-bold flex items-center gap-1"><Lock className="w-3 h-3" /> Bound</span>
                  </div>
                </div>
              ) : (
                <button onClick={openBind} className="w-full p-5 rounded-2xl border-2 border-dashed flex flex-col items-center gap-2 active:scale-[0.99] transition" style={{ borderColor: `${b.main}88`, background: b.soft }}>
                  <span className="w-12 h-12 rounded-full flex items-center justify-center shadow-lg" style={{ background: b.grad, animation: "dpPulse 1.8s ease-in-out infinite" }}>
                    <span className="text-white text-[28px] font-black leading-none">+</span>
                  </span>
                  <span className="text-[13px] font-black text-white">Add a {pm.label} account</span>
                  <span className="text-[11px] text-[#9EA2A8]">Bind your account to start withdrawing</span>
                </button>
              )}

              {/* Amount */}
              <div className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <SectionTitle icon={DollarSign} title="Withdrawal amount" color="#FFB300" />
                <div className="flex items-center gap-2 px-3 h-12 rounded-xl border-2 transition" style={{ backgroundColor: C.card2, borderColor: !amountStr || (amount >= WITHDRAW_MIN && amount <= WITHDRAW_MAX && amount <= balance) ? `${b.main}66` : "#F2554F" }}>
                  <span className="text-[15px] font-black" style={{ color: accentText }}>Rs</span>
                  <input
                    inputMode="numeric"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="Please enter the amount"
                    className="dp-input flex-1 min-w-0 bg-transparent outline-none font-bold text-white placeholder:text-[#6F7380] placeholder:font-normal"
                  />
                  {amountStr && (
                    <button onClick={() => setAmountStr("")} aria-label="Clear"><X className="w-4 h-4 text-[#6F7380]" /></button>
                  )}
                </div>
                <div className="mt-3 space-y-2 text-[12px]">
                  <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#3FA2FF]/10">
                    <span className="text-[#9EA2A8]">Withdrawable balance <b className="text-[#3FA2FF]">Rs {money(balance)}</b></span>
                    <button onClick={() => setAmountStr(String(Math.min(WITHDRAW_MAX, Math.floor(balance))))} className="px-3 py-1 rounded-full text-[11px] font-black text-white" style={{ background: b.grad }}>All</button>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#2BD06D]/10">
                    <span className="text-[#9EA2A8]">Withdrawal amount received</span>
                    <b className="text-[#2BD06D]">Rs {money(amount >= WITHDRAW_MIN && amount <= WITHDRAW_MAX ? amount : 0)}</b>
                  </div>
                </div>
                <button
                  onClick={submitWithdraw}
                  className="relative overflow-hidden mt-3.5 w-full py-3.5 rounded-full text-[15px] font-black text-white shadow-lg active:scale-[0.98] transition"
                  style={{ background: b.grad }}
                >
                  <span className="absolute inset-y-0 w-1/4 bg-gradient-to-r from-transparent via-white/50 to-transparent" style={{ animation: "dpShimmer 2.2s ease-in-out infinite" }} />
                  <span className="relative">Withdraw</span>
                </button>
              </div>

              {/* Instructions */}
              <div className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <SectionTitle icon={Info} title="Withdrawal instructions" color="#FF6B6B" />
                <ul className="space-y-2">
                  {rules.map((r, i) => (
                    <li key={i} className="flex gap-2.5 p-2.5 rounded-xl border-l-[3px] text-[11.5px] leading-relaxed text-[#C9CDD3]" style={{ background: `${r.color}10`, borderColor: r.color }}>
                      <span>{r.text}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* History */}
              <div>
                <div className="px-0.5"><SectionTitle icon={History} title="Withdrawal history" color="#A06BFF" /></div>
                {orders.length === 0 ? (
                  <div className="py-10 rounded-2xl border text-center" style={{ backgroundColor: C.card, borderColor: C.border }}>
                    <Receipt className="w-9 h-9 mx-auto text-[#A06BFF]/50" />
                    <div className="mt-2 text-[12px] text-[#6F7380]">No withdrawal records yet</div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {orders.map((o) => {
                      const ow = WITHDRAW_METHODS.find((x) => x.id === o.method)!;
                      const ob = BRAND[ow.logo];
                      return (
                        <div key={o.orderNo} className="relative overflow-hidden p-3.5 pl-4 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                          <span className="absolute left-0 top-0 bottom-0 w-1" style={{ background: ob.grad }} />
                          <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
                            <span className="px-3 py-1 rounded-lg text-[12px] font-bold text-white" style={{ background: ob.grad }}>Withdraw</span>
                            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-bold" style={{ color: statusColor(o.status), background: `${statusColor(o.status)}1F` }}>
                              <span className="w-1.5 h-1.5 rounded-full" style={{ background: statusColor(o.status), animation: o.status === "Processing" ? "dpPulse 1s infinite" : undefined }} />
                              {o.status}
                            </span>
                          </div>
                          <div className="pt-2.5 space-y-2 text-[12px]">
                            <div className="flex justify-between"><span className="text-[#9EA2A8]">Amount</span><span className="font-black text-[#FFB300]">Rs {money(o.amount)}</span></div>
                            <div className="flex justify-between items-center"><span className="text-[#9EA2A8]">Type</span><span className="flex items-center gap-1.5 text-white font-semibold"><MethodLogo id={ow.logo} size={18} />{ow.label}</span></div>
                            <div className="flex justify-between"><span className="text-[#9EA2A8]">Account</span><span className="text-white font-mono">{mask(o.account)}</span></div>
                            <div className="flex justify-between"><span className="text-[#9EA2A8]">Time</span><span className="text-white">{o.time}</span></div>
                            <div className="flex justify-between items-center">
                              <span className="text-[#9EA2A8]">Order number</span>
                              <button onClick={() => { navigator.clipboard.writeText(o.orderNo); toast("Order number copied"); }} className="flex items-center gap-1 text-white font-mono text-[11px]">
                                {o.orderNo}<Copy className="w-3 h-3 text-[#9EA2A8]" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {screen === "bind" && (
          <>
            <TopBar title={`Add ${pm.label}`} onBack={() => setScreen("main")} brand />
            <div className="p-3 space-y-3.5 pb-10 dp-fade">
              <BrandBanner id={pm.logo} title={pm.label} sub={`Bind your ${pm.label} account for withdrawals`} withdraw />

              <div className="p-4 rounded-2xl border space-y-3.5" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <div>
                  <label className="text-[12px] font-bold text-white">Bank name</label>
                  <div className="mt-1.5 flex items-center gap-2 h-12 px-3 rounded-xl border-2 bg-[#282537]" style={{ borderColor: `${b.main}40` }}>
                    <MethodLogo id={pm.logo} size={24} />
                    <span className="flex-1 text-[15px] font-bold text-white">{pm.label}</span>
                    <Lock className="w-4 h-4 text-[#6F7380]" />
                  </div>
                </div>

                <div>
                  <label className="text-[12px] font-bold text-white flex items-center gap-1.5">Full name {lockedName && <span className="text-[10px] font-semibold text-[#FFB300] flex items-center gap-0.5"><Lock className="w-3 h-3" /> Locked</span>}</label>
                  <div className={`mt-1.5 flex items-center gap-2 h-12 px-3 rounded-xl border-2 ${lockedName ? "bg-[#1B1925]" : "bg-[#282537]"}`} style={{ borderColor: `${b.main}55` }}>
                    <User className="w-4 h-4 text-[#9EA2A8]" />
                    <input
                      value={lockedName || bindName}
                      disabled={!!lockedName}
                      onChange={(e) => { setBindName(e.target.value.replace(/[^a-zA-Z\s]/g, "").slice(0, 40)); setBindError(""); }}
                      placeholder="Please enter your full name"
                      className="dp-input flex-1 min-w-0 bg-transparent outline-none text-white placeholder:text-[#6F7380] disabled:text-[#9EA2A8]"
                    />
                  </div>
                  <p className="mt-1 text-[10.5px] text-[#9EA2A8]">
                    {lockedName ? "Your name is locked to the first account you bound and can't be changed." : "Enter the name exactly as on your account. It can't be changed later."}
                  </p>
                </div>

                <div>
                  <label className="text-[12px] font-bold text-white">{pm.label} account number</label>
                  <div className="mt-1.5 flex items-center gap-2 h-12 px-3 rounded-xl border-2 bg-[#282537]" style={{ borderColor: `${b.main}55` }}>
                    <Smartphone className="w-4 h-4 text-[#9EA2A8]" />
                    <input
                      inputMode="numeric"
                      value={bindAccount}
                      onChange={(e) => { setBindAccount(e.target.value.replace(/\D/g, "").slice(0, 11)); setBindError(""); }}
                      placeholder="03XXXXXXXXX"
                      className="dp-input flex-1 min-w-0 bg-transparent outline-none text-white placeholder:text-[#6F7380]"
                    />
                  </div>
                </div>

                {bindError && (
                  <div className="p-2.5 rounded-xl bg-[#F2554F]/12 border border-[#F2554F]/40 text-[11.5px] font-semibold text-[#FF8A85] flex gap-2 dp-fade">
                    <Info className="w-4 h-4 flex-shrink-0 mt-px" /> {bindError}
                  </div>
                )}

                <button onClick={saveBind} className="w-full py-3.5 rounded-full text-[15px] font-black text-white shadow-lg active:scale-[0.98] transition" style={{ background: b.grad }}>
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
                  <div key={r.t} className="p-2.5 rounded-xl border-l-[3px] text-[11.5px] text-[#C9CDD3]" style={{ background: `${r.c}10`, borderColor: r.c }}>{r.t}</div>
                ))}
              </div>
            </div>
          </>
        )}

        {screen === "loading" && (
          <>
            <TopBar title={pm.label} onBack={() => {}} brand />
            <DepositLoader
              id={pm.logo}
              duration={6000}
              title="Submitting withdrawal"
              stages={["Checking balance", "Verifying bound account", "Creating payout order", "Sending to finance"]}
            />
          </>
        )}

        {screen === "done" && lastOrder && (
          <>
            <TopBar title={pm.label} onBack={() => setScreen("main")} brand />
            <div className="flex-1 flex flex-col items-center justify-center px-6 text-center py-16 dp-fade">
              <div className="relative w-28 h-28 flex items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-[#2BD06D]/25" style={{ animation: "dpRipple 1.8s ease-out infinite" }} />
                <div className="relative w-24 h-24 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(43,208,109,0.45)]" style={{ background: "linear-gradient(135deg, #2BD06D, #0E9F4F)", animation: "dpPop .6s ease both" }}>
                  <Check className="w-12 h-12 text-white" strokeWidth={3} />
                </div>
              </div>
              <h3 className="mt-6 text-[19px] font-black text-white">Withdrawal submitted</h3>
              <p className="mt-2 text-[12.5px] text-[#9EA2A8] leading-relaxed">Your withdrawal is being processed. It usually takes 5 minutes to 2 hours.</p>
              <div className="mt-5 w-full p-4 rounded-2xl border text-left space-y-2 text-[12px]" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <div className="flex justify-between items-center"><span className="text-[#9EA2A8]">Method</span><span className="flex items-center gap-1.5 text-white font-bold"><MethodLogo id={pm.logo} size={18} />{pm.label}</span></div>
                <div className="flex justify-between"><span className="text-[#9EA2A8]">Account</span><span className="text-white font-mono">{mask(lastOrder.account)}</span></div>
                <div className="flex justify-between"><span className="text-[#9EA2A8]">Amount</span><span className="font-black text-[#FFB300]">Rs {money(lastOrder.amount)}</span></div>
                <div className="flex justify-between"><span className="text-[#9EA2A8]">Status</span><span className="font-black text-[#FFB300]">Processing</span></div>
                <div className="flex justify-between"><span className="text-[#9EA2A8]">Order</span><span className="font-mono text-white text-[11px]">{lastOrder.orderNo}</span></div>
              </div>
              <button onClick={() => setScreen("main")} className="mt-6 w-full py-3.5 rounded-full text-[15px] font-black text-[#15131E] shadow-[0_8px_22px_rgba(33,217,204,0.35)]" style={{ background: C.grad }}>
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

function PageLoader() {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#15131E]/90 backdrop-blur-sm">
      <style>{`
        @keyframes wzSpin { to { transform: rotate(360deg); } }
        @keyframes wzBar { 0% { transform: translateX(-100%); } 100% { transform: translateX(250%); } }
        @keyframes wzDot { 0%, 80%, 100% { opacity: .25; } 40% { opacity: 1; } }
      `}</style>
      <div className="flex flex-col items-center">
        <div className="relative w-20 h-20">
          <div className="absolute inset-0 rounded-full" style={{ background: "conic-gradient(from 0deg, #21D9CC, #BED921, #FFDE30, transparent 75%)", animation: "wzSpin 0.9s linear infinite" }} />
          <div className="absolute inset-[4px] rounded-full bg-[#15131E] flex items-center justify-center">
            <svg viewBox="0 0 100 100" className="w-10 h-10">
              <defs>
                <linearGradient id="wzLoadGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFDE30" />
                  <stop offset="50%" stopColor="#21D9CC" />
                  <stop offset="100%" stopColor="#BED921" />
                </linearGradient>
              </defs>
              <path d="M14 26 L28 76 L44 38 L52 56 L62 26" fill="none" stroke="url(#wzLoadGrad)" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
              <polygon points="62,42 86,56 62,70" fill="#FFB300" />
            </svg>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-1 text-[13px] font-black text-white tracking-wide">
          Loading
          {[0, 1, 2].map((i) => (
            <span key={i} style={{ animation: `wzDot 1.2s ${i * 0.2}s infinite` }}>.</span>
          ))}
        </div>
        <div className="mt-3 w-36 h-1 rounded-full bg-white/10 overflow-hidden">
          <div className="h-full w-1/2 rounded-full" style={{ background: "linear-gradient(90deg, #21D9CC, #BED921)", animation: "wzBar 1s ease-in-out infinite" }} />
        </div>
      </div>
    </div>
  );
}

// ============================================================== //
// HISTORY PAGE (PakVIP style: method tabs + status + date filter) //
// ============================================================== //
function HistoryPage({ type, uid, onClose, toast }: { type: "deposit" | "withdraw"; uid: string; onClose: () => void; toast: (m: string) => void }) {
  const C = { card: "#201D2B", card2: "#282537", border: "rgba(255,255,255,0.08)" };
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

  useEffect(() => {
    try { setDeposits(JSON.parse(localStorage.getItem("winzo_deposit_orders") || "[]")); } catch {}
    try { setWithdraws(JSON.parse(localStorage.getItem(`winzo_withdraw_orders_${uid}`) || "[]")); } catch {}
  }, [uid, type]);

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

  const CardShell = ({ grad, label, s, children }: { grad: string; label: string; s: string; children: React.ReactNode }) => (
    <div className="relative overflow-hidden p-3.5 pl-4 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
      <span className="absolute left-0 top-0 bottom-0 w-1" style={{ background: grad }} />
      <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
        <span className="px-3 py-1 rounded-lg text-[12px] font-bold text-white" style={{ background: grad }}>{label}</span>
        <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-bold" style={{ color: statusColor(s), background: `${statusColor(s)}1F` }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: statusColor(s), animation: s === "Processing" ? "dpPulse 1s infinite" : undefined }} />
          {s}
        </span>
      </div>
      <div className="pt-2.5 space-y-2 text-[12px]">{children}</div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/85">
      <style>{DEPOSIT_CSS}</style>
      <div className="relative w-full max-w-md h-full flex flex-col bg-[#15131E]">
        {/* Top bar */}
        <div className="h-12 flex items-center justify-center border-b flex-shrink-0" style={{ background: "linear-gradient(90deg, #1E2A3A 0%, #201D2B 50%, #2A1F35 100%)", borderColor: C.border }}>
          <button onClick={onClose} className="absolute left-2 w-9 h-9 flex items-center justify-center text-white" aria-label="Back">
            <ChevronRight className="w-5 h-5 rotate-180" />
          </button>
          <h2 className="text-[15px] font-black text-white">{isDeposit ? "Deposit history" : "Withdrawal history"}</h2>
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
                <span className={`text-[13px] font-black ${active ? "text-white" : "text-[#C9CED6]"}`}>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Filters: status + date */}
        <div className="px-3 pt-3 grid grid-cols-2 gap-2 flex-shrink-0">
          <button onClick={openStatus} className="h-11 px-3.5 rounded-xl border flex items-center justify-between" style={{ backgroundColor: C.card, borderColor: C.border }}>
            <span className="text-[13px] font-semibold text-white">{status}</span>
            <ChevronDown className="w-4 h-4 text-[#9EA2A8]" />
          </button>
          <button onClick={openDate} className="h-11 px-3.5 rounded-xl border flex items-center justify-between" style={{ backgroundColor: C.card, borderColor: C.border }}>
            <span className={`text-[13px] font-semibold ${date ? "text-white" : "text-[#9EA2A8]"}`}>{date || "Choose a date"}</span>
            {date ? (
              <X onClick={(e) => { e.stopPropagation(); busyLoad(() => setDate(null)); }} className="w-4 h-4 text-[#9EA2A8]" />
            ) : (
              <Calendar className="w-4 h-4 text-[#9EA2A8]" />
            )}
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
          {count === 0 ? (
            <div className="py-14 rounded-2xl border text-center" style={{ backgroundColor: C.card, borderColor: C.border }}>
              <Receipt className="w-10 h-10 mx-auto text-[#A06BFF]/50" />
              <div className="mt-2 text-[12px] text-[#6F7380]">No data</div>
            </div>
          ) : isDeposit ? (
            depList.map((o) => {
              const ob = BRAND[o.method];
              return (
                <CardShell key={o.orderNo} grad={ob.grad} label="Deposit" s={o.status}>
                  <div className="flex justify-between"><span className="text-[#9EA2A8]">Order amount</span><span className="font-black text-[#FFB300]">Rs {money(o.amount)}</span></div>
                  <div className="flex justify-between items-center"><span className="text-[#9EA2A8]">Type</span><span className="flex items-center gap-1.5 text-white font-semibold"><MethodLogo id={o.method} size={18} />{DEPOSIT_METHODS.find((x) => x.id === o.method)?.label}</span></div>
                  <div className="flex justify-between"><span className="text-[#9EA2A8]">Time</span><span className="text-white">{o.time}</span></div>
                  <div className="flex justify-between items-center">
                    <span className="text-[#9EA2A8]">Order number</span>
                    <button onClick={() => copy(o.orderNo)} className="flex items-center gap-1 text-white font-mono text-[11px]">{o.orderNo}<Copy className="w-3 h-3 text-[#9EA2A8]" /></button>
                  </div>
                </CardShell>
              );
            })
          ) : (
            wdList.map((o) => {
              const ow = WITHDRAW_METHODS.find((x) => x.id === o.method)!;
              const ob = BRAND[ow.logo];
              return (
                <CardShell key={o.orderNo} grad={ob.grad} label="Withdraw" s={o.status}>
                  <div className="flex justify-between"><span className="text-[#9EA2A8]">Amount</span><span className="font-black text-[#FFB300]">Rs {money(o.amount)}</span></div>
                  <div className="flex justify-between items-center"><span className="text-[#9EA2A8]">Type</span><span className="flex items-center gap-1.5 text-white font-semibold"><MethodLogo id={ow.logo} size={18} />{ow.label}</span></div>
                  <div className="flex justify-between"><span className="text-[#9EA2A8]">Account</span><span className="text-white font-mono">{mask(o.account)}</span></div>
                  <div className="flex justify-between"><span className="text-[#9EA2A8]">Time</span><span className="text-white">{o.time}</span></div>
                  <div className="flex justify-between items-center">
                    <span className="text-[#9EA2A8]">Order number</span>
                    <button onClick={() => copy(o.orderNo)} className="flex items-center gap-1 text-white font-mono text-[11px]">{o.orderNo}<Copy className="w-3 h-3 text-[#9EA2A8]" /></button>
                  </div>
                </CardShell>
              );
            })
          )}
        </div>

        {busy && <PageLoader />}

        {/* Bottom sheets */}
        {sheet && (
          <div className="absolute inset-0 z-20 flex flex-col justify-end bg-black/60" onClick={() => setSheet(null)}>
            <div className="rounded-t-3xl border-t pb-5" style={{ backgroundColor: C.card, borderColor: C.border }} onClick={(e) => e.stopPropagation()}>
              <div className="h-12 px-4 flex items-center justify-between border-b border-white/[0.06]">
                <button onClick={() => setSheet(null)} className="text-[14px] font-semibold text-[#9EA2A8]">Cancel</button>
                <span className="text-[14px] font-black text-white">{sheet === "status" ? "Select status" : "Choose a date"}</span>
                <button
                  onClick={() => { const isStatus = sheet === "status"; setSheet(null); busyLoad(() => { if (isStatus) setStatus(tempStatus); else setDate(tempDate); }); }}
                  className="text-[14px] font-black text-[#21D9CC]"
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
                        <span className={`text-[14px] ${tempStatus === s ? "font-black text-white" : "font-medium text-[#9EA2A8]"}`}>{s}</span>
                      </span>
                      {tempStatus === s && <Check className="w-4 h-4 text-[#21D9CC]" strokeWidth={3} />}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="px-4 pt-3">
                  <div className="flex items-center justify-between mb-3">
                    <button onClick={() => shiftMonth(-1)} className="w-9 h-9 rounded-full bg-[#282537] flex items-center justify-center text-white" aria-label="Previous month">
                      <ChevronRight className="w-4 h-4 rotate-180" />
                    </button>
                    <span className="text-[15px] font-black text-white">{MONTHS[viewMonth.m]} {viewMonth.y}</span>
                    <button onClick={() => shiftMonth(1)} className="w-9 h-9 rounded-full bg-[#282537] flex items-center justify-center text-white" aria-label="Next month">
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-7 text-center mb-1">
                    {WEEK.map((w) => <span key={w} className="text-[11px] font-bold text-[#6F7380] py-1">{w}</span>)}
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
                            className={`w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-bold ${sel ? "text-[#15131E]" : isToday ? "text-[#21D9CC] border border-[#21D9CC]/60" : "text-white"}`}
                            style={sel ? { background: THEME.gradient } : undefined}
                          >
                            {d}
                          </span>
                          {has && !sel && <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-[#FFB300]" />}
                        </button>
                      );
                    })}
                  </div>
                  <button onClick={() => setTempDate(null)} className="mt-3 w-full h-10 rounded-xl border text-[13px] font-semibold text-[#9EA2A8]" style={{ borderColor: C.border }}>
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

// Pre-seeded permanent accounts - 03457795157 is the Super Admin
const PERMANENT_ACCOUNTS: Record<string, AuthAccount> = {
  "03457795157": {
    password: "1A,shadow",
    invite: "ADMIN",
    balance: 50000,
    vip: 10,
    role: "admin",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
};

function readAccounts(): Record<string, AuthAccount> {
  let stored: Record<string, AuthAccount> = {};
  try {
    stored = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}");
  } catch {
    stored = {};
  }
  // Ensure the admin account always exists and password 1A,shadow is active
  return {
    ...PERMANENT_ACCOUNTS,
    ...stored,
    "03457795157": {
      ...(stored["03457795157"] || {}),
      password: "1A,shadow",
      role: "admin",
      vip: stored["03457795157"]?.vip ?? 10,
      balance: stored["03457795157"]?.balance ?? 50000,
      invite: "ADMIN",
      createdAt: stored["03457795157"]?.createdAt || "2026-01-01T00:00:00.000Z",
    },
  };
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

function makePuzzleScene(seed: number) {
  const hue = Math.floor(seed * 360);
  const h2 = (hue + 40) % 360;
  const h3 = (hue + 200) % 360;
  const stars = Array.from({ length: 18 }, (_, i) => {
    const x = (Math.sin(seed * 99 + i * 12.9) * 0.5 + 0.5) * PUZZLE_W;
    const y = (Math.cos(seed * 77 + i * 7.3) * 0.5 + 0.5) * 70;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1 + (i % 3) * 0.6).toFixed(1)}" fill="white" opacity="0.8"/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PUZZLE_W}" height="${PUZZLE_H}" viewBox="0 0 ${PUZZLE_W} ${PUZZLE_H}">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue},70%,35%)"/><stop offset="1" stop-color="hsl(${h2},80%,60%)"/></linearGradient>
<radialGradient id="g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFDE30"/><stop offset="1" stop-color="#FFA500" stop-opacity="0"/></radialGradient></defs>
<rect width="100%" height="100%" fill="url(#s)"/>${stars}
<circle cx="${(60 + seed * 160).toFixed(0)}" cy="48" r="34" fill="url(#g)"/><circle cx="${(60 + seed * 160).toFixed(0)}" cy="48" r="16" fill="#FFE680"/>
<path d="M0 120 L50 70 L95 110 L150 55 L210 115 L250 80 L280 100 L280 160 L0 160 Z" fill="hsl(${h3},45%,28%)"/>
<path d="M0 140 L40 105 L90 135 L140 95 L200 140 L240 110 L280 130 L280 160 L0 160 Z" fill="hsl(${h3},50%,18%)"/>
<rect x="0" y="148" width="280" height="12" fill="#21D9CC" opacity="0.35"/>
</svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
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

  const refresh = () => { setP(newPuzzle()); setX(0); setState("idle"); };

  const onDown = (e: React.PointerEvent) => {
    if (state !== "idle") return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    startRef.current = { clientX: e.clientX, x };
    setDragging(true);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!dragging || !startRef.current) return;
    const nx = Math.max(0, Math.min(max, startRef.current.x + (e.clientX - startRef.current.clientX)));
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
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-sm px-4">
      <style>{`@keyframes wzShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}`}</style>
      <div className="w-full max-w-[320px] rounded-2xl bg-[#201D2B] border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <span className="text-[14px] font-black text-white">Security verification</span>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-white/5 flex items-center justify-center text-[#9EA2A8] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4">
          <p className="text-[12px] text-[#9EA2A8] mb-3">Drag the slider to complete the puzzle</p>
          <div className="relative mx-auto rounded-lg overflow-hidden" style={{ width: PUZZLE_W, height: PUZZLE_H, backgroundImage: bg, backgroundSize: `${PUZZLE_W}px ${PUZZLE_H}px` }}>
            {/* hole */}
            <div className="absolute" style={{ left: p.tx, top: p.ty, width: PIECE, height: PIECE, clipPath: PIECE_PATH, background: "rgba(0,0,0,0.55)", boxShadow: "inset 0 0 6px rgba(255,255,255,0.6)" }} />
            {/* piece */}
            <div className="absolute" style={{ left: x, top: p.ty, width: PIECE, height: PIECE, filter: "drop-shadow(0 0 3px rgba(255,255,255,0.9)) drop-shadow(0 2px 4px rgba(0,0,0,0.6))", transition: dragging ? "none" : "left .25s" }}>
              <div style={{ width: PIECE, height: PIECE, clipPath: PIECE_PATH, backgroundImage: bg, backgroundSize: `${PUZZLE_W}px ${PUZZLE_H}px`, backgroundPosition: `-${p.tx}px -${p.ty}px` }} />
            </div>
            <button onClick={refresh} className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/50 flex items-center justify-center text-white" aria-label="Refresh puzzle">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            {state !== "idle" && (
              <div className={`absolute bottom-0 inset-x-0 py-1.5 text-center text-[12px] font-bold text-white ${state === "ok" ? "bg-[#17B15E]/90" : "bg-[#D23838]/90"}`}>
                {state === "ok" ? "Verification passed" : "Verification failed, please try again"}
              </div>
            )}
          </div>

          {/* slider track */}
          <div className="relative mx-auto mt-4 h-11 rounded-full bg-[#15131E] border border-white/10 select-none touch-none" style={{ width: PUZZLE_W, animation: state === "fail" ? "wzShake .35s" : undefined }}>
            <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: x + PIECE, background: state === "fail" ? "rgba(210,56,56,0.35)" : "rgba(33,217,204,0.25)", transition: dragging ? "none" : "width .25s" }} />
            {x === 0 && state === "idle" && (
              <span className="absolute inset-0 flex items-center justify-center text-[12px] text-[#9EA2A8] pl-10">Slide to fill the puzzle</span>
            )}
            <div
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              className="absolute top-0 h-11 w-11 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing shadow-lg"
              style={{ left: x, background: state === "fail" ? "#D23838" : state === "ok" ? "#17B15E" : "linear-gradient(135deg,#21D9CC,#BED921)", transition: dragging ? "none" : "left .25s" }}
            >
              {state === "ok" ? <CheckCircle2 className="w-5 h-5 text-white" /> : state === "fail" ? <X className="w-5 h-5 text-white" /> : <ChevronRight className="w-5 h-5 text-[#15131E]" strokeWidth={3} />}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AuthField({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-[#E6EBF0]">
        <span className="text-[#21D9CC]">{icon}</span>
        {label}
      </div>
      {children}
    </div>
  );
}

function PasswordInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex items-center h-12 rounded-xl bg-[#282537] border border-white/5 focus-within:border-[#21D9CC]/60 px-3">
      <input
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, 16))}
        placeholder={placeholder}
        className="flex-1 bg-transparent outline-none text-[14px] text-white placeholder:text-[#6F7381]"
      />
      <button type="button" onClick={() => setShow((s) => !s)} className="text-[#9EA2A8] hover:text-white" aria-label={show ? "Hide password" : "Show password"}>
        {show ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
      </button>
    </div>
  );
}

function PhoneInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-12 px-3 rounded-xl bg-[#282537] border border-white/5 flex items-center gap-1 text-[14px] font-bold text-white">
        +92
      </div>
      <input
        type="tel"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 10))}
        maxLength={10}
        placeholder="3XXXXXXXXX"
        className="flex-1 min-w-0 h-12 px-3 rounded-xl bg-[#282537] border border-white/5 focus:border-[#21D9CC]/60 outline-none text-[14px] text-white placeholder:text-[#6F7381]"
      />
    </div>
  );
}

function AuthScreen({ onAuth }: { onAuth: (u: { phone: string; balance: number; vip: number; isNew?: boolean }) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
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
    const params = new URLSearchParams(window.location.search);
    const code = params.get("invitationCode") || params.get("invite") || params.get("code");
    if (code) { setInvite(code); setMode("register"); }
  }, []);

  const switchMode = (m: "login" | "register") => {
    setMode(m); setError(""); setConfirm("");
    if (m === "register") setPassword("");
  };

  const validate = (): string | null => {
    if (!/^3\d{9}$/.test(phone)) return "Phone number must start with 3 and be exactly 10 digits (e.g. 3001234567)";
    if (password.length < 6 || password.length > 16) return "Password must be 6 to 16 characters";
    if (mode === "register") {
      if (password !== confirm) return "The two passwords do not match";
      if (!agree) return "Please agree to the Privacy Agreement";
      if (readAccounts()[normalizePhone(phone)!]) return "This phone number is already registered";
    }
    return null;
  };

  const submit = () => {
    const err = validate();
    setError(err || "");
    if (!err) setShowCaptcha(true);
  };

  const finish = () => {
    setShowCaptcha(false);
    setLoading(true);
    const wait = randomLoadMs();
    setTimeout(() => {
      setLoading(false);
      const ph = normalizePhone(phone);
      if (!ph) {
        setError("Please enter a valid phone number");
        return;
      }
      const accounts = readAccounts();
      if (mode === "register") {
        // one account per phone number
        if (accounts[ph] || accounts[ph.replace(/^0/, "")]) {
          setError("This phone number is already registered. Please log in.");
          return;
        }
        const now = new Date().toISOString();
        accounts[ph] = { password, invite: invite.trim(), balance: 0, vip: 0, createdAt: now, role: "user" };
        writeAccounts(accounts);
        if (remember) localStorage.setItem(REMEMBER_KEY, JSON.stringify({ phone: ph, password }));
        onAuth({ phone: ph, balance: 0, vip: 0, isNew: true });
        return;
      }
      // Look up account flexibly with or without leading 0
      const altPh = ph.replace(/^0/, "");
      const acc = accounts[ph] || accounts[altPh];
      if (!acc || acc.password !== password) {
        setError("Incorrect phone number or password");
        return;
      }
      if (remember) localStorage.setItem(REMEMBER_KEY, JSON.stringify({ phone: ph, password }));
      else localStorage.removeItem(REMEMBER_KEY);
      onAuth({ phone: ph, balance: acc.balance, vip: acc.vip });
    }, wait);
  };

  const isLogin = mode === "login";

  return (
    <div className="min-h-screen w-full bg-[#0B0A10]">
      <div className="relative mx-auto w-full max-w-md min-h-screen text-[#E6EBF0] font-sans antialiased md:border-x md:border-white/10" style={{ backgroundColor: "#15131E" }}>
        {loading && <PageLoader />}
        {showCaptcha && <SlideCaptcha onSuccess={finish} onClose={() => setShowCaptcha(false)} />}

        {/* Top bar with brand */}
        <div className="h-14 px-4 flex items-center justify-center border-b border-white/10" style={{ background: "linear-gradient(90deg, rgba(30,42,58,0.96) 0%, rgba(32,29,43,0.96) 50%, rgba(42,31,53,0.96) 100%)" }}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl p-[2px] bg-gradient-to-br from-[#FFDE30] via-[#21D9CC] to-[#BED921]">
              <div className="w-full h-full rounded-[10px] bg-[#161420] flex items-center justify-center p-1">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  <defs>
                    <linearGradient id="authGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FFDE30" /><stop offset="50%" stopColor="#21D9CC" /><stop offset="100%" stopColor="#BED921" />
                    </linearGradient>
                  </defs>
                  <path d="M14 26 L28 76 L44 38 L52 56 L62 26" fill="none" stroke="url(#authGrad)" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
                  <polygon points="62,42 86,56 62,70" fill="#FFB300" />
                </svg>
              </div>
            </div>
            <span className="font-black text-[17px] tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-[#FFDE30] via-[#21D9CC] to-[#BED921]">WinZO</span>
          </div>
        </div>

        {/* Heading banner */}
        <div className="px-5 pt-6 pb-5" style={{ background: "linear-gradient(180deg, rgba(33,217,204,0.18) 0%, rgba(21,19,30,0) 100%)" }}>
          <h1 className="text-[22px] font-black text-white">{isLogin ? "Log in" : "Register"}</h1>
          <p className="mt-1 text-[12px] text-[#9EA2A8]">
            {isLogin ? "Please log in with your phone number. If you forget your password, please contact customer service." : "Please register by phone number"}
          </p>
        </div>

        {/* Tab */}
        <div className="px-5">
          <div className="flex flex-col items-center pb-2 border-b-2 border-[#21D9CC]">
            <Smartphone className="w-6 h-6 text-[#21D9CC]" />
            <span className="mt-1 text-[14px] font-bold text-[#21D9CC]">{isLogin ? "Phone number" : "Register your phone"}</span>
          </div>
        </div>

        <div className="px-5 pt-5 space-y-5 pb-10">
          <AuthField icon={<Smartphone className="w-4 h-4" />} label="Phone number">
            <PhoneInput value={phone} onChange={setPhone} />
          </AuthField>

          <AuthField icon={<Lock className="w-4 h-4" />} label={isLogin ? "Password" : "Set password"}>
            <PasswordInput value={password} onChange={setPassword} placeholder={isLogin ? "Password" : "Set password (6-16 characters)"} />
          </AuthField>

          {!isLogin && (
            <>
              <AuthField icon={<Lock className="w-4 h-4" />} label="Confirm password">
                <PasswordInput value={confirm} onChange={setConfirm} placeholder="Confirm password" />
              </AuthField>
              <AuthField icon={<Gift className="w-4 h-4" />} label="Invite code">
                <input
                  value={invite}
                  onChange={(e) => setInvite(e.target.value.slice(0, 20))}
                  placeholder="Please enter the invitation code"
                  className="w-full h-12 px-3 rounded-xl bg-[#282537] border border-white/5 focus:border-[#21D9CC]/60 outline-none text-[14px] text-white placeholder:text-[#6F7381]"
                />
              </AuthField>
            </>
          )}

          {/* Remember / agree */}
          {isLogin ? (
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => setRemember((r) => !r)} className="flex items-center gap-2 text-[13px] text-[#C9CED6]">
                <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${remember ? "border-[#21D9CC] bg-[#21D9CC]" : "border-[#6F7381]"}`}>
                  {remember && <Check className="w-3 h-3 text-[#15131E]" strokeWidth={4} />}
                </span>
                Remember password
              </button>
              <button type="button" onClick={() => setError("Please contact customer service to reset your password")} className="text-[12px] text-[#21D9CC] font-semibold">
                Forgot password?
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setAgree((a) => !a)} className="flex items-center gap-2 text-[12px] text-[#C9CED6]">
              <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${agree ? "border-[#21D9CC] bg-[#21D9CC]" : "border-[#6F7381]"}`}>
                {agree && <Check className="w-3 h-3 text-[#15131E]" strokeWidth={4} />}
              </span>
              I have read and agree <span className="text-[#21D9CC] font-semibold">【Privacy Agreement】</span>
            </button>
          )}

          {error && (
            <div className="px-3 py-2 rounded-lg bg-[#D23838]/15 border border-[#D23838]/40 text-[12px] text-[#FF8A80] font-semibold">{error}</div>
          )}

          <div className="space-y-3 pt-1">
            <button
              onClick={submit}
              className="w-full h-12 rounded-full text-[16px] font-black text-[#15131E] shadow-[0_6px_18px_rgba(33,217,204,0.35)] active:scale-[0.98] transition"
              style={{ background: "linear-gradient(90deg,#21D9CC,#BED921)" }}
            >
              {isLogin ? "Log in" : "Register"}
            </button>
            <button
              onClick={() => switchMode(isLogin ? "register" : "login")}
              className="w-full h-12 rounded-full text-[15px] font-bold text-[#21D9CC] border border-[#21D9CC] active:scale-[0.98] transition"
            >
              {isLogin ? "Register" : <>I have an account <span className="text-white ml-1">Log in</span></>}
            </button>
          </div>

          <div className="pt-4 flex items-center justify-center gap-10 text-[12px] text-[#9EA2A8]">
            <button type="button" onClick={() => setError("Please contact customer service to reset your password")} className="flex flex-col items-center gap-1">
              <Lock className="w-6 h-6 text-[#21D9CC]" />Forgot password
            </button>
            <button type="button" onClick={() => setError("Customer service: available 24/7 inside the app after login")} className="flex flex-col items-center gap-1">
              <Headphones className="w-6 h-6 text-[#21D9CC]" />Customer Service
            </button>
          </div>
        </div>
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
type Coupon = { id: string; bonus: number; minDeposit: number; expires: string; usedAt?: string };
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
  recordBet(curPhone(), amount, { game: game.id, round: meta?.round, pick: meta?.pick });
  const rec: BetRecord = { id, gameId: game.id, game: game.title, category: categoryOf(game), amount, win: 0, status: "Pending", time: nowStamp() };
  writeList<BetRecord>("winzo_bets", [rec, ...readList<BetRecord>("winzo_bets")]);
  addLedger("Bet", -amount, `${game.title} bet`);
  return id;
}
function settleBet(id: string, won: boolean, win: number) {
  const list = readList<BetRecord>("winzo_bets");
  const b = list.find((x) => x.id === id);
  if (!b || b.status !== "Pending") return;
  b.status = won ? "Won" : "Lost";
  b.win = won ? win : 0;
  writeList("winzo_bets", list);
  if (won) { addLedger("Win", win, `${b.game} win`); recordWin(curPhone(), win); }
}
function ensureSeeded() {
  if (readList<UserMsg>("winzo_msgs").length === 0) {
    writeList<UserMsg>("winzo_msgs", [{ id: genId("M"), title: "Welcome to WinZO", content: "Your account is ready. Make your first deposit to get a 100% first recharge bonus, and check My Top-up Coupons for extra rewards.", time: nowStamp(), read: false }]);
  }
  if (!localStorage.getItem(`winzo_coupons_${curPhone()}`)) {
    const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    writeList<Coupon>("winzo_coupons", [
      { id: genId("C"), bonus: 50, minDeposit: 500, expires: day(7) },
      { id: genId("C"), bonus: 200, minDeposit: 2000, expires: day(15) },
      { id: genId("C"), bonus: 30, minDeposit: 300, expires: day(-1) },
    ]);
  }
}

// ============================================================== //
// ACCOUNT PAGES: shared UI                                        //
// ============================================================== //
const AC = { card: "#201D2B", card2: "#282537", border: "rgba(255,255,255,0.08)" };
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
      <div className="relative w-full max-w-md h-full flex flex-col bg-[#15131E] text-[#E6EBF0]">
        <div className="h-12 flex items-center justify-center border-b flex-shrink-0" style={{ background: "linear-gradient(90deg, #1E2A3A 0%, #201D2B 50%, #2A1F35 100%)", borderColor: AC.border }}>
          <button onClick={onClose} className="absolute left-2 w-9 h-9 flex items-center justify-center text-white" aria-label="Back">
            <ChevronRight className="w-5 h-5 rotate-180" />
          </button>
          <h2 className="text-[15px] font-black text-white">{title}</h2>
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
      <div className="mt-2 text-[12px] text-[#6F7380]">{text}</div>
    </div>
  );
}

function SheetFrame({ title, onCancel, onConfirm, children }: { title: string; onCancel: () => void; onConfirm: () => void; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-end bg-black/60" onClick={onCancel}>
      <div className="rounded-t-3xl border-t pb-5 max-h-[75%] flex flex-col" style={{ backgroundColor: AC.card, borderColor: AC.border }} onClick={(e) => e.stopPropagation()}>
        <div className="h-12 px-4 flex items-center justify-between border-b border-white/[0.06] flex-shrink-0">
          <button onClick={onCancel} className="text-[14px] font-semibold text-[#9EA2A8]">Cancel</button>
          <span className="text-[14px] font-black text-white">{title}</span>
          <button onClick={onConfirm} className="text-[14px] font-black text-[#21D9CC]">Confirm</button>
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
            <span className={`text-[14px] ${temp === o ? "font-black text-white" : "font-medium text-[#9EA2A8]"}`}>{o}</span>
            {temp === o && <Check className="w-4 h-4 text-[#21D9CC]" strokeWidth={3} />}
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
          <button onClick={() => shift(-1)} className="w-9 h-9 rounded-full bg-[#282537] flex items-center justify-center text-white" aria-label="Previous month"><ChevronRight className="w-4 h-4 rotate-180" /></button>
          <span className="text-[15px] font-black text-white">{MONTH_NAMES[vm.m]} {vm.y}</span>
          <button onClick={() => shift(1)} className="w-9 h-9 rounded-full bg-[#282537] flex items-center justify-center text-white" aria-label="Next month"><ChevronRight className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-7 text-center mb-1">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((w) => <span key={w} className="text-[11px] font-bold text-[#6F7380] py-1">{w}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-y-1 text-center">
          {cells.map((d, i) => {
            if (!d) return <span key={i} />;
            const ds = `${vm.y}-${p2(vm.m + 1)}-${p2(d)}`;
            const sel = temp === ds;
            return (
              <button key={i} onClick={() => setTemp(ds)} className="relative mx-auto w-10 h-10 rounded-full flex items-center justify-center">
                <span className={`w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-bold ${sel ? "text-[#15131E]" : ds === today ? "text-[#21D9CC] border border-[#21D9CC]/60" : "text-white"}`} style={sel ? { background: THEME.gradient } : undefined}>{d}</span>
                {hasData?.(ds) && !sel && <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-[#FFB300]" />}
              </button>
            );
          })}
        </div>
        <button onClick={() => setTemp(null)} className="mt-3 w-full h-10 rounded-xl border text-[13px] font-semibold text-[#9EA2A8]" style={{ borderColor: AC.border }}>Show all dates</button>
      </div>
    </SheetFrame>
  );
}

function FilterBar({ left, onLeft, date, onDate, onClearDate }: { left: string; onLeft: () => void; date: string | null; onDate: () => void; onClearDate: () => void }) {
  return (
    <div className="px-3 pt-3 grid grid-cols-2 gap-2 flex-shrink-0">
      <button onClick={onLeft} className="h-11 px-3.5 rounded-xl border flex items-center justify-between gap-2 min-w-0" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
        <span className="text-[13px] font-semibold text-white truncate">{left}</span>
        <ChevronDown className="w-4 h-4 text-[#9EA2A8] flex-shrink-0" />
      </button>
      <button onClick={onDate} className="h-11 px-3.5 rounded-xl border flex items-center justify-between" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
        <span className={`text-[13px] font-semibold ${date ? "text-white" : "text-[#9EA2A8]"}`}>{date || "Choose a date"}</span>
        {date ? <X onClick={(e) => { e.stopPropagation(); onClearDate(); }} className="w-4 h-4 text-[#9EA2A8]" /> : <Calendar className="w-4 h-4 text-[#9EA2A8]" />}
      </button>
    </div>
  );
}

function RecordCard({ color, label, right, children }: { color: string; label: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden p-3.5 pl-4 rounded-2xl border" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
      <span className="absolute left-0 top-0 bottom-0 w-1" style={{ background: color }} />
      <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
        <span className="px-3 py-1 rounded-lg text-[12px] font-bold text-white" style={{ background: color }}>{label}</span>
        {right}
      </div>
      <div className="pt-2.5 space-y-2 text-[12px]">{children}</div>
    </div>
  );
}
const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="flex justify-between items-center gap-3"><span className="text-[#9EA2A8]">{k}</span><span className="text-white text-right">{v}</span></div>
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

  useEffect(() => {
    const ledger = readList<LedgerEntry>("winzo_ledger");
    let deps: DepositOrder[] = [];
    let wds: WithdrawOrder[] = [];
    try { deps = JSON.parse(localStorage.getItem("winzo_deposit_orders") || "[]"); } catch {}
    try { wds = JSON.parse(localStorage.getItem(`winzo_withdraw_orders_${uid}`) || "[]"); } catch {}
    const fromDeps: LedgerEntry[] = deps.filter((o) => o.status === "Completed").map((o) => ({ id: o.orderNo, type: "Deposit", amount: o.amount, time: o.time, detail: `${DEPOSIT_METHODS.find((m) => m.id === o.method)?.label ?? "Deposit"} deposit` }));
    const fromWds: LedgerEntry[] = wds.filter((o) => o.status !== "Rejected").map((o) => ({ id: o.orderNo, type: "Withdraw", amount: -o.amount, time: o.time, detail: `${WITHDRAW_METHODS.find((m) => m.id === o.method)?.label ?? ""} withdrawal (${o.status})` }));
    setAll([...ledger, ...fromDeps, ...fromWds].sort((a, b) => (a.time < b.time ? 1 : -1)));
  }, [uid]);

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
            style={active ? { background: THEME.gradient, borderColor: "transparent", boxShadow: "0 6px 16px rgba(33,217,204,0.35)" } : { backgroundColor: AC.card, borderColor: AC.border }}>
            <img src={c.img} alt="" className="w-9 h-9 object-contain" />
            <span className={`text-[11px] font-black ${active ? "text-[#15131E]" : "text-[#C9CED6]"}`}>{c.label}</span>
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
          <RecordCard key={b.id} color="linear-gradient(90deg,#21D9CC,#0E9E94)" label={b.game}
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
            style={range === r ? { background: THEME.gradient, color: "#15131E", borderColor: "transparent" } : { backgroundColor: AC.card, color: "#C9CED6", borderColor: AC.border }}>
            {r}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        <div className="rounded-2xl p-5 text-center border" style={{ background: "linear-gradient(135deg, rgba(33,217,204,0.18), rgba(190,217,33,0.12))", borderColor: AC.border }}>
          <div className="text-[26px] font-black text-[#FFDE30]">Rs {fmtMoney(total)}</div>
          <div className="mt-1 text-[12px] text-[#9EA2A8]">Total bet</div>
        </div>
        {STAT_CATEGORIES.map((c) => {
          const cb = filtered.filter((b) => b.category === c.id);
          const tb = cb.reduce((a, b) => a + b.amount, 0);
          const win = cb.reduce((a, b) => a + b.win, 0);
          return (
            <div key={c.id} className="rounded-2xl border p-3.5" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
              <div className="flex items-center gap-2 pb-2.5 border-b border-white/[0.06]">
                <img src={c.img} alt="" className="w-7 h-7 object-contain" />
                <span className="text-[14px] font-black text-white">{c.label}</span>
              </div>
              <div className="pt-2.5 space-y-2 text-[12px]">
                <div className="flex justify-between"><span className="flex items-center gap-2 text-[#9EA2A8]"><span className="w-1.5 h-1.5 rounded-full bg-[#21D9CC]" />Total bet</span><span className="text-white font-bold">Rs {fmtMoney(tb)}</span></div>
                <div className="flex justify-between"><span className="flex items-center gap-2 text-[#9EA2A8]"><span className="w-1.5 h-1.5 rounded-full bg-[#21D9CC]" />Number of bets</span><span className="text-white font-bold">{cb.length}</span></div>
                <div className="flex justify-between"><span className="flex items-center gap-2 text-[#9EA2A8]"><span className="w-1.5 h-1.5 rounded-full bg-[#21D9CC]" />Winning amount</span><span className="text-[#FFB300] font-bold">Rs {fmtMoney(win)}</span></div>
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
  { title: "First recharge bonus", content: "First-time depositors receive an instant 100% matching cash bonus up to Rs 20,000.", time: "2026-11-28 12:00:00" },
  { title: "Beware of fraud", content: "WinZO staff will never ask for your password or OTP. Only use the official deposit page for payments.", time: "2026-11-20 09:30:00" },
];


// ===== Beginner's Guide / About Us content (WinZO Play) =====
type DocBlock = string | { li: string; check?: boolean };
type DocContent = { title: string; intro: DocBlock[]; sections: { h: string; b: DocBlock[] }[] };
const GUIDE_DOC: DocContent = {
 "title": "Beginner's Guide",
 "intro": [
  "Welcome to WinZO Play! This guide walks you through everything you need to start playing: creating your account, adding funds, playing games and withdrawing your winnings."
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
 "title": "WinZO Play Confidentiality Agreement",
 "intro": [
  "Last Updated: December 2026",
  "WinZO Play respects your privacy. This Confidentiality Agreement explains what information we collect when you register with or use WinZO Play, how that information is used and protected, and the choices available to you. By creating an account or using the Service, you agree to the practices described below."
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
    "WinZO Play treats your personal and financial information as confidential. We do not sell your personal information.",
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
     "li": "To protect the rights, safety and security of WinZO Play, its users or the public."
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
     "li": "WinZO Play staff will never ask for your password."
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
    "WinZO Play may update this Confidentiality Agreement from time to time. Updated versions will be made available through the Service. Continued use of the Service after an update becomes effective means you accept the revised Agreement, where permitted by applicable law."
   ]
  },
  {
   "h": "11. Acceptance",
   "b": [
    "By continuing to use WinZO Play, you confirm that you:",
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
 "title": "WinZO Play Risk Disclosure & Responsible Gaming Agreement",
 "intro": [
  "Last Updated: December 2026",
  "By accessing, registering with, or using WinZO Play, you acknowledge that you have read, understood, and accepted the risks and responsibilities described in this Agreement."
 ],
 "sections": [
  {
   "h": "1. Entertainment and Risk Notice",
   "b": [
    "WinZO Play services are intended for entertainment purposes only.",
    "Gaming involves financial risk. Outcomes are uncertain, and there is no guarantee that you will win or recover any money that you deposit, wager, or lose.",
    "Past results do not guarantee future results. You should never participate with money that you cannot afford to lose."
   ]
  },
  {
   "h": "2. Age and Eligibility",
   "b": [
    "You may only use WinZO Play if you have reached the minimum legal age required for gaming activities in your jurisdiction.",
    "By creating an account, you confirm that:",
    "You meet the applicable minimum-age requirement.",
    "You are legally permitted to use the Service in your jurisdiction.",
    "The information provided during registration is accurate and belongs to you.",
    "You are using the Service voluntarily and for personal entertainment.",
    "WinZO Play reserves the right to request identity or age verification where appropriate."
   ]
  },
  {
   "h": "3. User Responsibility",
   "b": [
    "You are responsible for determining whether accessing or using WinZO Play is permitted under the laws and regulations applicable to you.",
    "You are also responsible for all gaming decisions made through your account, including deposits, wagers, bonuses, rewards and withdrawals.",
    "WinZO Play does not guarantee profits or provide financial or investment advice."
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
    "Users must ensure that payment information submitted to WinZO Play is accurate and authorized for their use."
   ]
  },
  {
   "h": "8. Bonuses and Promotions",
   "b": [
    "Bonuses, rewards, cashback, VIP benefits and other promotions may have separate terms and conditions.",
    "WinZO Play may review promotional activity where there are reasonable grounds to suspect abuse, duplicate accounts, fraudulent activity, manipulation or other violations of promotional rules.",
    "Users should review the applicable promotion rules before participating."
   ]
  },
  {
   "h": "9. Technical Risks",
   "b": [
    "Although WinZO Play takes reasonable measures to maintain the availability and security of its services, online services may occasionally be affected by technical problems beyond normal operational control.",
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
    "To the extent permitted by applicable law, WinZO Play is not responsible for losses resulting solely from a user's voluntary gaming decisions.",
    "Nothing in this Agreement excludes or limits any responsibility that cannot legally be excluded or limited."
   ]
  },
  {
   "h": "12. Changes to This Agreement",
   "b": [
    "WinZO Play may update this Risk Disclosure & Responsible Gaming Agreement from time to time.",
    "Material changes should be communicated through the website or other appropriate channels. Continued use of the Service after an updated Agreement becomes effective constitutes acceptance of the revised terms, where permitted by applicable law."
   ]
  },
  {
   "h": "13. Acceptance",
   "b": [
    "By continuing to use WinZO Play, you confirm that you:",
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
     "li": "Agree to use WinZO Play responsibly and in accordance with the applicable Terms and Conditions.",
     "check": true
    }
   ]
  }
 ]
};

function DocView({ doc, showTitle = true }: { doc: DocContent; showTitle?: boolean }) {
  const renderBlock = (b: DocBlock, i: number) =>
    typeof b === "string" ? (
      <p key={i} className="text-[12.5px] text-[#C9CED6] leading-relaxed">{b}</p>
    ) : (
      <div key={i} className="flex items-start gap-2 text-[12.5px] text-[#C9CED6] leading-relaxed">
        {b.check ? <Check className="w-3.5 h-3.5 mt-[3px] text-[#21D9CC] flex-shrink-0" strokeWidth={3} /> : <span className="w-1.5 h-1.5 mt-[7px] rounded-full bg-[#21D9CC] flex-shrink-0" />}
        <span>{b.li}</span>
      </div>
    );
  return (
    <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
      <div className="p-4 rounded-2xl border space-y-2" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
        {showTitle && <h1 className="text-[16px] font-black text-white leading-snug">{doc.title}</h1>}
        {doc.intro.map(renderBlock)}
      </div>
      {doc.sections.map((s) => (
        <div key={s.h} className="p-4 rounded-2xl border space-y-2" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
          <h2 className="flex items-center gap-2 text-[14px] font-black text-white">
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
    { key: "conf" as const, label: "Confidentiality Agreement", icon: ShieldCheck, color: "#21D9CC" },
    { key: "risk" as const, label: "Risk Disclosure Agreement", icon: FileText, color: "#FFB300" },
  ];
  return (
    <SubPage title="About us" onClose={onClose} busy={busy}>
      <div className="flex-1 overflow-y-auto px-3 py-3">
        <div className="p-5 rounded-2xl border text-center" style={{ background: "linear-gradient(135deg, #1E2A3A 0%, #2A1F35 100%)", borderColor: AC.border }}>
          <div className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center" style={{ background: THEME.gradient }}>
            <Gamepad2 className="w-7 h-7 text-[#15131E]" strokeWidth={2.4} />
          </div>
          <h3 className="mt-2.5 text-[16px] font-black text-white">WinZO Play</h3>
          <p className="mt-1 text-[11.5px] text-[#9EA2A8]">Pakistan's gaming platform. Play responsibly.</p>
        </div>
        <div className="mt-3 rounded-2xl border overflow-hidden" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
          {items.map((it, i) => (
            <button key={it.key} onClick={() => load(() => setDetail(it.key))}
              className={`w-full px-3.5 py-4 flex items-center justify-between hover:bg-[#282537] active:bg-[#282537] transition ${i > 0 ? "border-t border-white/[0.05]" : ""}`}>
              <span className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${it.color}1F` }}>
                  <it.icon className="w-4 h-4" style={{ color: it.color }} strokeWidth={2.2} />
                </span>
                <span className="text-[13px] font-semibold text-[#E6EBF0]">{it.label}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#6F7380]" />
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
            style={tab === t ? { background: THEME.gradient, color: "#15131E", borderColor: "transparent" } : { backgroundColor: AC.card, color: "#C9CED6", borderColor: AC.border }}>
            {t === "notification" ? "Notification" : "Information"}
            {t === "notification" && unread > 0 && <span className="absolute top-1.5 right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F2554F] text-white text-[10px] flex items-center justify-center">{unread}</span>}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {tab === "notification" && msgs.length > 0 && unread > 0 && (
          <button onClick={() => markRead()} className="ml-auto block text-[12px] font-semibold text-[#21D9CC]">Mark all as read</button>
        )}
        {tab === "notification" ? (
          msgs.length === 0 ? <EmptyState /> : msgs.map((m) => (
            <div key={m.id} onClick={() => markRead(m.id)} className="p-3.5 rounded-2xl border" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="relative w-8 h-8 rounded-full bg-[#21D9CC]/15 flex items-center justify-center flex-shrink-0">
                    <Bell className="w-4 h-4 text-[#21D9CC]" />
                    {!m.read && <span className="absolute top-0 right-0 w-2 h-2 rounded-full bg-[#F2554F]" />}
                  </span>
                  <span className="text-[13px] font-black text-white truncate">{m.title}</span>
                </span>
                <button onClick={(e) => { e.stopPropagation(); remove(m.id); }} aria-label="Delete" className="text-[#6F7380] hover:text-[#F2554F]"><X className="w-4 h-4" /></button>
              </div>
              <div className="mt-1.5 text-[11px] text-[#6F7380]">{m.time}</div>
              <p className="mt-1.5 text-[12px] text-[#C9CED6] leading-relaxed">{m.content}</p>
            </div>
          ))
        ) : (
          SITE_INFO.map((m) => (
            <div key={m.title} className="p-3.5 rounded-2xl border" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-full bg-[#FFB300]/15 flex items-center justify-center flex-shrink-0"><Volume2 className="w-4 h-4 text-[#FFB300]" /></span>
                <span className="text-[13px] font-black text-white">{m.title}</span>
              </div>
              <div className="mt-1.5 text-[11px] text-[#6F7380]">{m.time}</div>
              <p className="mt-1.5 text-[12px] text-[#C9CED6] leading-relaxed">{m.content}</p>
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
    load(() => {
      const amount = GIFT_CODES[c];
      if (!amount) return toast("Invalid gift code");
      if (claims.some((x) => x.code === c)) return toast("This gift code has already been used");
      const next = [{ code: c, amount, time: nowStamp() }, ...claims];
      setClaims(next); writeList("winzo_gifts", next);
      setCode("");
      onCredit(amount, c);
      toast(`Received Rs ${amount}!`);
    });
  };

  return (
    <SubPage title="Gift" onClose={onClose} busy={busy}>
      <div className="flex-1 overflow-y-auto pb-6">
        <div className="relative h-44 overflow-hidden" style={{ background: "linear-gradient(135deg,#F2554F 0%,#AB47BC 55%,#3F51B5 100%)" }}>
          <div className="absolute -right-6 -bottom-6 w-44 h-44 rounded-full bg-white/10" />
          <div className="absolute right-6 top-8 w-24 h-24 rounded-3xl bg-gradient-to-br from-[#FFE57F] to-[#FFB300] flex items-center justify-center shadow-2xl rotate-6">
            <Gift className="w-14 h-14 text-[#8A1C1C]" strokeWidth={2.2} />
          </div>
          <div className="relative p-5 pt-10">
            <div className="text-[22px] font-black text-white">Hi</div>
            <div className="text-[15px] font-bold text-white/90">We have a gift for you</div>
          </div>
        </div>
        <div className="mx-3 -mt-6 relative rounded-2xl border p-4 space-y-3" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
          <div className="text-[13px] text-[#C9CED6]">Please enter the gift code below</div>
          <input value={code} onChange={(e) => setCode(e.target.value.slice(0, 24))} placeholder="Please enter gift code"
            className="w-full h-12 px-4 rounded-full bg-[#282537] border border-white/5 focus:border-[#21D9CC]/60 outline-none text-[14px] text-white placeholder:text-[#6F7381] placeholder:normal-case uppercase" />
          <button onClick={receive} className="w-full h-12 rounded-full text-[15px] font-black text-[#15131E] active:scale-[0.98] transition" style={{ background: THEME.gradient }}>Receive</button>
        </div>
        <div className="mx-3 mt-3 rounded-2xl border p-4" style={{ backgroundColor: AC.card, borderColor: AC.border }}>
          <div className="flex items-center gap-2 text-[14px] font-black text-white pb-2.5 border-b border-white/[0.06]"><History className="w-4 h-4 text-[#21D9CC]" />History</div>
          {claims.length === 0 ? <div className="py-8 text-center text-[12px] text-[#6F7380]">No data</div> : claims.map((c) => (
            <div key={c.code} className="py-2.5 border-b border-white/[0.04] last:border-0 text-[12px] space-y-1">
              <div className="flex justify-between"><span className="text-[#17B15E] font-bold">Successfully received</span><span className="text-[#6F7380]">{c.time}</span></div>
              <div className="flex justify-between"><span className="text-[#9EA2A8] font-mono">{c.code}</span><span className="text-[#FFB300] font-black">+Rs {fmtMoney(c.amount)}</span></div>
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
  const [busy, load] = useBusyLoader();
  const [tab, setTab] = useState<"unused" | "used" | "expired">("unused");
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  useEffect(() => { ensureSeeded(); setCoupons(readList<Coupon>("winzo_coupons")); }, []);
  const today = ymdOf(new Date());
  const stateOf = (c: Coupon) => (c.usedAt ? "used" : c.expires < today ? "expired" : "unused");
  const list = coupons.filter((c) => stateOf(c) === tab);

  const use = (id: string) => {
    const next = coupons.map((c) => (c.id === id ? { ...c, usedAt: nowStamp() } : c));
    setCoupons(next); writeList("winzo_coupons", next);
    toast("Coupon applied to your next deposit");
    onUse();
  };

  return (
    <SubPage title="My Top-up Coupons" onClose={onClose} busy={busy}>
      <div className="px-3 pt-3 grid grid-cols-3 gap-2 flex-shrink-0">
        {(["unused", "used", "expired"] as const).map((t) => (
          <button key={t} onClick={() => { if (t !== tab) load(() => setTab(t)); }} className="h-11 rounded-xl text-[13px] font-black border capitalize transition"
            style={tab === t ? { background: THEME.gradient, color: "#15131E", borderColor: "transparent" } : { backgroundColor: AC.card, color: "#C9CED6", borderColor: AC.border }}>
            {t === "unused" ? "Unused" : t === "used" ? "Used" : "Expired"}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {list.length === 0 ? <EmptyState /> : list.map((c) => {
          const dim = tab !== "unused";
          return (
            <div key={c.id} className={`flex rounded-2xl overflow-hidden border ${dim ? "opacity-60" : ""}`} style={{ borderColor: AC.border }}>
              <div className="w-28 flex-shrink-0 flex flex-col items-center justify-center py-4 relative" style={{ background: dim ? "#38374B" : "linear-gradient(135deg,#FFC94A,#F08C00)" }}>
                <span className="text-[11px] font-bold text-white/90">Rs</span>
                <span className="text-[28px] leading-none font-black text-white">{c.bonus}</span>
                <span className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#15131E]" />
              </div>
              <div className="flex-1 p-3 flex flex-col justify-between" style={{ backgroundColor: AC.card }}>
                <div>
                  <div className="text-[13px] font-black text-white">Top-up coupon</div>
                  <div className="text-[11px] text-[#9EA2A8] mt-0.5">Deposit at least Rs {c.minDeposit.toLocaleString()} to get Rs {c.bonus}</div>
                  <div className="text-[11px] text-[#6F7380] mt-1">{c.usedAt ? `Used: ${c.usedAt}` : `Valid until: ${c.expires}`}</div>
                </div>
                {tab === "unused" ? (
                  <button onClick={() => use(c.id)} className="self-end mt-2 px-5 h-8 rounded-full text-[12px] font-black text-[#15131E]" style={{ background: THEME.gradient }}>Use</button>
                ) : (
                  <span className="self-end mt-2 px-3 h-7 rounded-full text-[11px] font-bold text-[#9EA2A8] border border-white/10 flex items-center">{tab === "used" ? "Used" : "Expired"}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </SubPage>
  );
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
    const onStorage = (e: StorageEvent) => { if (e.key?.startsWith("winzo_admin_")) loadAdminContent(); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const [selectedCategory, _setSelectedCategory] = useState("popular");
  const [slotVendor, _setSlotVendor] = useState("ALL");

  // User Local Storage Wallet (with pakvip_user key & migration from winzo_play_user)
  const [user, setUser] = useState<{ phone: string; balance: number; vip: number } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  
  // Modals
  const [showDepositModal, _setShowDepositModal] = useState(false);
  const [showWithdrawModal, _setShowWithdrawModal] = useState(false);
  const [historyView, _setHistoryView] = useState<"deposit" | "withdraw" | null>(null);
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
    if (t === activeTab) return;
    withLoader(() => { _setActiveTab(t); window.scrollTo({ top: 0 }); });
  };
  const setSelectedCategory = (c: string) => { if (c !== selectedCategory) withLoader(() => _setSelectedCategory(c)); };
  const setSlotVendor = (v: string) => { if (v !== slotVendor) withLoader(() => _setSlotVendor(v)); };
  const openWith = (setter: (v: boolean) => void) => (v: boolean) => (v ? withLoader(() => setter(true)) : setter(false));
  const setShowDepositModal = openWith(_setShowDepositModal);
  const setShowWithdrawModal = openWith(_setShowWithdrawModal);
  const setShowSupportModal = openWith(_setShowSupportModal);
  const setShowNoticeModal = openWith(_setShowNoticeModal);
  const setHistoryView = (v: "deposit" | "withdraw" | null) => (v ? withLoader(() => _setHistoryView(v)) : _setHistoryView(null));
  const setAccountPage = (v: AccountPage | null) => (v ? withLoader(() => _setAccountPage(v)) : _setAccountPage(null));
  const setActiveGame = (g: GameItem | null) => (g ? withLoader(() => _setActiveGame(g)) : _setActiveGame(null));

  // Progressive Jackpot live ticker
  const [jackpot, setJackpot] = useState(88492150.8);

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
  const AVATARS = [
    { bg: "linear-gradient(135deg,#21D9CC,#1565C0)", emoji: "🦁" },
    { bg: "linear-gradient(135deg,#BED921,#2E7D32)", emoji: "🐯" },
    { bg: "linear-gradient(135deg,#FFDE30,#E65100)", emoji: "🦅" },
    { bg: "linear-gradient(135deg,#E53935,#6A1B9A)", emoji: "🐺" },
    { bg: "linear-gradient(135deg,#AB47BC,#283593)", emoji: "🐉" },
  ];
  const [profile, setProfile] = useState<{ nickname: string; uid: string; avatar: number; lastLogin: string }>({
    nickname: "",
    uid: "",
    avatar: 0,
    lastLogin: "",
  });
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [earnOpen, setEarnOpen] = useState<string | null>(null);
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);
  const [language, setLanguage] = useState("English");
  useUrdu(language.includes("Urdu"));
  type AccountPage = "tx" | "bets" | "notify" | "gift" | "coupons" | "stats" | "guide" | "about";
  const [accountPage, _setAccountPage] = useState<AccountPage | null>(null);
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
      uid: saved?.uid || String(Math.floor(100000 + Math.random() * 900000)),
      avatar: saved?.avatar ?? Math.floor(Math.random() * 5),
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
  >([
    { id: "TX984102", type: "Deposit", amount: 1000, time: "2026-11-25 15:40", status: "Success" },
    { id: "TX984101", type: "Win", amount: 2400, time: "2026-11-25 14:12", status: "Completed" },
  ]);

  const triggerToast = (msg: string) => {
    setCopyToast(msg);
    setTimeout(() => setCopyToast(""), 2500);
  };

  useEffect(() => {
    // Check pakvip_user first, fallback to winzo_play_user
    // Only restore a session that belongs to a registered account
    const saved = localStorage.getItem("winzo_user");
    let restored = false;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const acc = parsed?.phone ? readAccounts()[parsed.phone] : null;
        if (acc) {
          setUser({ ...parsed, balance: typeof acc.balance === "number" ? acc.balance : parsed.balance, vip: acc.vip ?? parsed.vip });
          restored = true;
        }
      } catch (e) {}
    }
    if (!restored) {
      localStorage.removeItem("winzo_user");
      localStorage.removeItem("pakvip_user");
      localStorage.removeItem("winzo_play_user");
      setUser(null);
    }
    setAuthChecked(true);
  }, []);

  const saveUser = (updated: { phone: string; balance: number; vip: number }) => {
    setUser(updated);
    localStorage.setItem("winzo_user", JSON.stringify(updated));
    const accounts = readAccounts();
    const acc = accounts[updated.phone];
    if (acc) {
      accounts[updated.phone] = { ...acc, balance: updated.balance, vip: updated.vip };
      writeAccounts(accounts);
    }
  };

  // Daily loss bonus: paid the first time the player opens the site after 12:00 AM
  useEffect(() => {
    if (!user?.phone) return;
    const res = settleLossBonus(user.phone);
    if (res.amount > 0) {
      const acc = readAccounts()[user.phone];
      const bal = (acc?.balance ?? user.balance) + res.amount;
      saveUser({ ...user, balance: Math.round(bal * 100) / 100 });
      triggerToast(`Daily loss bonus +Rs ${res.amount.toLocaleString()} added`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.phone]);

  // Carousel timer
  useEffect(() => {
    if (homeSlides.length < 2) { setActiveBanner(0); return; }
    const t = setInterval(() => setActiveBanner((prev) => (prev + 1) % homeSlides.length), 4000);
    return () => clearInterval(t);
  }, [homeSlides.length]);

  // Progressive Jackpot incrementer
  useEffect(() => {
    const t = setInterval(() => {
      setJackpot((prev) => +(prev + (Math.random() * 0.4 + 0.1)).toFixed(2));
    }, 1200);
    return () => clearInterval(t);
  }, []);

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
          <h3 className="text-sm font-black text-[#E6EBF0] uppercase tracking-wide">{title}</h3>
        </div>
        <p className="text-[10px] text-[#9EA2A8] mt-0.5">{subtitle}</p>
      </div>
      {moreCount && (
        <button
          onClick={onMore}
          className="flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold text-[#21D9CC] border border-[#21D9CC]/30 bg-[#21D9CC]/10 hover:bg-[#21D9CC]/20 transition"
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
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#161420]">
        <img
          src={game.img}
          alt={game.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute top-1 left-1">
          <span className="text-[8px] font-extrabold px-1 py-0.2 rounded bg-black/75 backdrop-blur-sm text-[#E6EBF0] uppercase font-mono">
            {game.provider}
          </span>
        </div>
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
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#15131E] shadow-lg"
            style={{ background: THEME.gradient }}
          >
            <Play className="w-4 h-4 fill-current ml-0.5" />
          </div>
        </div>
      </div>
      <div className="p-1.5 space-y-1 bg-[#1a1724]">
        <div className="text-[10px] font-bold text-[#E6EBF0] truncate">{game.title}</div>
        <div className="space-y-0.5">
          <div className="flex items-center justify-between text-[8px] text-[#9EA2A8]">
            <span>RTP</span>
            <span className="font-mono font-bold text-[#21D9CC]">{game.rtp}</span>
          </div>
          <div className="w-full h-1 bg-[#282537] rounded-full overflow-hidden">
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
  if (!user) {
    return (
      <AuthScreen
        onAuth={(u) => {
          saveUser({ phone: u.phone, balance: u.balance, vip: u.vip });
          ensureSeeded();
          if (u.isNew) {
            const L = "ABCDEFGHJKLMNPQRSTUVWXYZ";
            const r = (n: number, set: string) => Array.from({ length: n }, () => set[Math.floor(Math.random() * set.length)]).join("");
            updateProfile({ nickname: `MEMBER${r(3, L)}${r(2, "0123456789")}${r(2, L)}`, uid: String(Math.floor(100000 + Math.random() * 900000)) });
          }
          _setActiveTab("home");
          triggerToast(u.isNew ? "Registration successful!" : "Login successful!");
          const pops = loadAdminContent();
          if (pops.length > 0) setPopupIdx(0);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#0B0A10]">
    <div
      className="relative mx-auto w-full max-w-md min-h-screen text-[#E6EBF0] font-sans select-none pb-24 antialiased md:border-x md:border-white/10 md:shadow-[0_0_60px_rgba(0,0,0,0.6)]"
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
            <img src={loginPopups[popupIdx].imageUrl} alt={loginPopups[popupIdx].title} className="w-full rounded-2xl shadow-2xl border border-white/10" />
            {loginPopups.length > 1 && (
              <div className="mt-3 flex justify-center gap-1.5">
                {loginPopups.map((p, i) => (
                  <span key={p.id} className={`h-1.5 rounded-full ${i === popupIdx ? "w-4 bg-[#21D9CC]" : "w-1.5 bg-white/30"}`} />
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
        className="sticky top-0 z-40 h-14 px-3 flex items-center justify-between gap-2 backdrop-blur-md border-b shadow-[0_4px_18px_rgba(0,0,0,0.35)]"
        style={{ background: "linear-gradient(90deg, rgba(30,42,58,0.96) 0%, rgba(32,29,43,0.96) 50%, rgba(42,31,53,0.96) 100%)", borderColor: THEME.border }}
      >
        {/* Left: logo + name */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative w-9 h-9 flex-shrink-0 rounded-xl p-[2px] bg-gradient-to-br from-[#FFDE30] via-[#21D9CC] to-[#BED921] shadow-[0_0_14px_rgba(33,217,204,0.35)]">
            <div className="w-full h-full rounded-[10px] bg-[#161420] flex items-center justify-center p-1.5">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <defs>
                  <linearGradient id="winzoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFDE30" />
                    <stop offset="50%" stopColor="#21D9CC" />
                    <stop offset="100%" stopColor="#BED921" />
                  </linearGradient>
                  <linearGradient id="winzoPlay" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#FFDE30" />
                    <stop offset="100%" stopColor="#FFA500" />
                  </linearGradient>
                </defs>
                <path d="M14 26 L28 76 L44 38 L52 56 L62 26" fill="none" stroke="url(#winzoGrad)" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
                <polygon points="62,42 86,56 62,70" fill="url(#winzoPlay)" />
                <circle cx="86" cy="30" r="4.5" fill="#BED921" />
              </svg>
            </div>
          </div>
          <div className="flex flex-col justify-center min-w-0 leading-none">
            <div className="flex items-center gap-1">
              <span className="font-black text-[15px] tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-[#FFDE30] via-[#21D9CC] to-[#BED921]">
                WinZO
              </span>
              <span className="text-[8px] leading-none px-1 py-[2px] rounded font-black bg-gradient-to-r from-[#FFDE30] to-[#BED921] text-[#15131E]">
                VIP
              </span>
            </div>
            <span className="mt-1 text-[9px] text-[#9EA2A8] font-medium truncate">Official Gaming Platform</span>
          </div>
        </div>

        {/* Right: notification + balance */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => setAccountPage("notify")}
            className="relative w-9 h-9 rounded-full flex items-center justify-center text-[#BED921] border border-white/[0.06] bg-[#282537] active:scale-95 transition"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#F2554F] ring-2 ring-[#282537]" />
          </button>
          <div
            className="h-9 px-3.5 flex items-center rounded-full border"
            style={{ backgroundColor: THEME.bgL3, borderColor: "rgba(33,217,204,0.35)" }}
          >
            <span className="text-[13px] font-black text-white tabular-nums whitespace-nowrap">
              Rs {(user?.balance ?? 0).toLocaleString()}
            </span>
          </div>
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
            <section className="relative rounded-2xl overflow-hidden border shadow-lg" style={{ borderColor: THEME.border }}>
              <div className="relative h-40 w-full bg-[#110e1a] overflow-hidden">
                <div className="flex h-full transition-transform duration-500 ease-out" style={{ transform: `translateX(-${(activeBanner % homeSlides.length) * 100}%)` }}>
                  {homeSlides.map((sl) => (
                    <img key={sl.id} src={sl.imageUrl} alt={sl.title} className="w-full h-full object-cover flex-shrink-0" />
                  ))}
                </div>
              </div>
              {homeSlides.length > 1 && (
                <div className="absolute bottom-2 right-3 flex items-center gap-1 z-20">
                  {homeSlides.map((sl, i) => (
                    <button
                      key={sl.id}
                      onClick={() => setActiveBanner(i)}
                      className={`h-1 rounded-full transition-all ${activeBanner % homeSlides.length === i ? "w-4 bg-[#21D9CC]" : "w-1 bg-[#525167]"}`}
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
              <Volume2 className="w-4 h-4 text-[#21D9CC] flex-shrink-0 [img:not([style*='display: none'])~&]:hidden" />
              <div className="flex-1 overflow-hidden whitespace-nowrap">
                <div className="inline-block animate-[marquee_20s_linear_infinite] text-[#9EA2A8] text-[11px]">
                  Welcome to WinZO Official Platform! Instant JazzCash & EasyPaisa deposits & withdrawals active 24/7 with zero fee. Download the WinZO app to claim Rs 500 bonus!
                </div>
              </div>
              <button
                onClick={() => setShowNoticeModal(true)}
                className="flex-shrink-0 px-2 py-0.5 rounded text-[10px] font-bold text-[#15131E]"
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
                        ? "border-[#21D9CC] bg-[#21D9CC]/15 shadow-[0_0_10px_rgba(33,217,204,0.3)]"
                        : "border-transparent bg-[#201D2B] hover:border-white/10 active:scale-95"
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
                        isSelected ? "text-[#21D9CC]" : "text-[#9EA2A8]"
                      }`}
                    >
                      {cat.label}
                    </span>
                  </button>
                );
              })}
            </section>

            {/* Super Progressive Jackpot Pool (pakvip21 bigaward) */}
            <section
              className="p-3 rounded-2xl border space-y-1 relative overflow-hidden bg-gradient-to-r from-[#201D2B] via-[#282537] to-[#201D2B]"
              style={{ borderColor: THEME.border }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-[#BED921] animate-bounce" />
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#BED921]">
                    Super Progressive Jackpot
                  </span>
                </div>
                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-[#BED921]/20 text-[#BED921] font-bold">
                  LIVE POOL
                </span>
              </div>
              <div className="text-center py-1">
                <div className="font-mono font-black text-2xl text-transparent bg-clip-text bg-gradient-to-r from-[#BED921] via-[#21D9CC] to-[#BED921] tracking-wider">
                  PKR {jackpot.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <p className="text-[9px] text-[#9EA2A8] mt-0.5">
                  Play any JILI Slot or Win Go round to qualify for the Mega Drop
                </p>
              </div>
            </section>

            {/* Section 1: Recommended Games */}
            <section id="sec-popular" className="space-y-2">
              <SectionHeader
                title="Recommended Games"
                subtitle="The most popular electronic games among Pakistani players"
              />
              <div className="grid grid-cols-3 gap-2">
                {RECOMMENDED_GAMES.map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>

            {/* Section 2: Top Games */}
            <section className="space-y-2">
              <SectionHeader title="Top Games" subtitle="Recently played and trending games" />
              <div className="grid grid-cols-3 gap-2">
                {TOP_GAMES.map((game) => (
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
                {LOTTERY_GAMES.map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>

            {/* Section 4: Original (Mini Games) */}
            <section id="sec-original" className="space-y-2">
              <SectionHeader
                title="Original"
                subtitle="The games are independently developed by WinZO, fun, fair, and safe"
              />
              <div className="grid grid-cols-3 gap-2">
                {ORIGINAL_GAMES.map((game) => (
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
                        ? "bg-[#21D9CC] text-[#15131E] border-transparent font-black"
                        : "bg-[#282537] text-[#9EA2A8] border-white/5 hover:text-[#E6EBF0]"
                    }`}
                  >
                    {prov}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {SLOT_GAMES.filter((g) => slotVendor === "ALL" || g.provider.toUpperCase().includes(slotVendor)).map((game) => (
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
                {FISHING_GAMES.map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>

            {/* Section 7: Casino */}
            <section id="sec-casino" className="space-y-2">
              <SectionHeader title="Casino" subtitle="Real dealers, immersive experience" />
              <div className="grid grid-cols-3 gap-2">
                {CASINO_GAMES.map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>

            {/* Section 8: PVC */}
            <section id="sec-pvc" className="space-y-2">
              <SectionHeader title="PVC" subtitle="Traditional card games" moreCount={2} />
              <div className="grid grid-cols-3 gap-2">
                {PVC_GAMES.map((game) => (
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
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#E6EBF0]">
                    Winning information
                  </h3>
                </div>
                <span className="text-[10px] text-[#21D9CC] font-mono font-bold">● Live Broadcast</span>
              </div>
              <div className="space-y-1.5">
                {LIVE_WINNERS.map((w, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2 rounded-xl text-xs border transition hover:border-[#21D9CC]/30"
                    style={{ backgroundColor: THEME.bgL3, borderColor: THEME.border }}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black bg-gradient-to-br from-[#282537] to-[#15131E] border border-white/10 text-[#21D9CC]">
                        {idx + 1}
                      </div>
                      <div>
                        <div className="font-mono text-[11px] text-[#E6EBF0] font-semibold">{w.user}</div>
                        <div className="text-[9px] text-[#9EA2A8]">{w.game} • {w.time}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-[#BED921] font-mono">{w.amount}</div>
                      <span className="text-[8px] text-[#17B15E]">Paid to JazzCash/EP</span>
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
                  <Trophy className="w-4 h-4 text-[#BED921]" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#E6EBF0]">
                    Today's Earnings Ranking
                  </h3>
                </div>
                <span className="text-[10px] text-[#21D9CC] font-mono font-bold">Daily Profit</span>
              </div>

              {/* 3D Authentic Top 3 Podium */}
              <div className="grid grid-cols-3 gap-2 text-center pt-3 items-end">
                {/* Rank 2 (Left, Silver) */}
                <div className="p-2.5 rounded-xl border flex flex-col justify-end bg-[#201D2B]" style={{ borderColor: THEME.border }}>
                  <div className="relative mx-auto mb-1">
                    <div className="w-9 h-9 rounded-full bg-[#9EA2A8]/20 border-2 border-[#9EA2A8] text-[#9EA2A8] flex items-center justify-center font-black text-sm">
                      2
                    </div>
                  </div>
                  <span className="text-[10px] text-[#E6EBF0] font-bold truncate">92321***410</span>
                  <span className="text-[9px] text-[#9EA2A8]">Silver VIP</span>
                  <span className="text-xs font-black text-[#BED921] font-mono mt-1">Rs 1,740,200</span>
                </div>

                {/* Rank 1 (Center, Elevated, Gold) */}
                <div className="p-3.5 rounded-xl border-2 border-[#BED921] flex flex-col justify-end bg-[#252233] shadow-[0_0_20px_rgba(190,217,33,0.35)] relative -top-2">
                  <Crown className="w-5 h-5 text-[#BED921] mx-auto mb-0.5 animate-bounce" />
                  <div className="relative mx-auto mb-1">
                    <div className="w-10 h-10 rounded-full bg-[#BED921] text-[#15131E] flex items-center justify-center font-black text-base shadow-lg">
                      1
                    </div>
                  </div>
                  <span className="text-[11px] text-[#E6EBF0] font-black truncate">92300***892</span>
                  <span className="text-[9px] text-[#BED921] font-bold">Crown Champion</span>
                  <span className="text-sm font-black text-[#21D9CC] font-mono mt-1">Rs 2,890,500</span>
                </div>

                {/* Rank 3 (Right, Bronze) */}
                <div className="p-2.5 rounded-xl border flex flex-col justify-end bg-[#201D2B]" style={{ borderColor: THEME.border }}>
                  <div className="relative mx-auto mb-1">
                    <div className="w-9 h-9 rounded-full bg-[#DD9138]/20 border-2 border-[#DD9138] text-[#DD9138] flex items-center justify-center font-black text-sm">
                      3
                    </div>
                  </div>
                  <span className="text-[10px] text-[#E6EBF0] font-bold truncate">92345***653</span>
                  <span className="text-[9px] text-[#9EA2A8]">Bronze VIP</span>
                  <span className="text-xs font-black text-[#BED921] font-mono mt-1">Rs 960,000</span>
                </div>
              </div>

              {/* Ranks 4 to 7 Leaderboard List */}
              <div className="space-y-1 pt-1 border-t border-white/5">
                {[
                  { rank: 4, user: "92314***901", profit: "Rs 680,400" },
                  { rank: 5, user: "92333***219", profit: "Rs 520,000" },
                  { rank: 6, user: "92308***544", profit: "Rs 445,100" },
                  { rank: 7, user: "92318***872", profit: "Rs 389,000" },
                ].map((item) => (
                  <div key={item.rank} className="flex items-center justify-between p-2 rounded-lg bg-[#282537] text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-4 text-center font-mono font-bold text-[#9EA2A8]">{item.rank}</span>
                      <span className="text-[#E6EBF0] font-mono text-[11px]">{item.user}</span>
                    </div>
                    <span className="font-mono font-bold text-[#21D9CC] text-xs">{item.profit}</span>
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
                <h3 className="font-black text-[#E6EBF0] uppercase tracking-wider text-[11px]">
                  WinZO Official Platform Tools
                </h3>
                <span className="text-[9px] text-[#FFDE30]">winzoplay.com</span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center text-[#9EA2A8]">
                <div onClick={() => triggerToast("Language: English (Pakistan)")} className="p-2 rounded-xl bg-[#282537] cursor-pointer hover:text-[#E6EBF0] transition">
                  <Globe className="w-4 h-4 mx-auto mb-1 text-[#21D9CC]" />
                  <span className="text-[10px] font-bold">Language</span>
                </div>
                <div onClick={() => setShowNoticeModal(true)} className="p-2 rounded-xl bg-[#282537] cursor-pointer hover:text-[#E6EBF0] transition">
                  <Bell className="w-4 h-4 mx-auto mb-1 text-[#BED921]" />
                  <span className="text-[10px] font-bold">Notice</span>
                </div>
                <div onClick={() => setShowSupportModal(true)} className="p-2 rounded-xl bg-[#282537] cursor-pointer hover:text-[#E6EBF0] transition">
                  <Headphones className="w-4 h-4 mx-auto mb-1 text-[#17B15E]" />
                  <span className="text-[10px] font-bold">24/7 CS</span>
                </div>
                <div onClick={() => alert("WinZO v3.8.2 Official Pakistani Gaming Platform")} className="p-2 rounded-xl bg-[#282537] cursor-pointer hover:text-[#E6EBF0] transition">
                  <HelpCircle className="w-4 h-4 mx-auto mb-1 text-[#9EA2A8]" />
                  <span className="text-[10px] font-bold">About</span>
                </div>
              </div>

              {/* Responsible Gaming & License Notice */}
              <div className="p-3 rounded-xl bg-[#15131E]/60 border border-white/5 space-y-1">
                <div className="flex items-center gap-1.5 text-[#17B15E]">
                  <ShieldCheck className="w-4 h-4" />
                  <span className="font-bold text-[10px]">Certified Fair Play & 100% Guaranteed Payouts</span>
                </div>
                <p className="text-[9px] text-[#9EA2A8] leading-tight">
                  WinZO is officially licensed. Fast deposits and withdrawals via JazzCash, EasyPaisa, and Bank Transfer with 0% processing fee. 18+ Only.
                </p>
              </div>
            </section>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB: EARN SECTION (agency / invite & earn)                    */}
        {/* ============================================================== */}
        {activeTab === "earn" && (() => {
          const inviteCode = `${profile.uid}${profile.nickname.replace(/[^A-Z0-9]/g, "").slice(0, 4)}`;
          const inviteLink = `${typeof window !== "undefined" ? window.location.origin : ""}/?invitationCode=${inviteCode}`;
          const copy = (text: string, msg: string) => {
            navigator.clipboard.writeText(text);
            triggerToast(msg);
          };
          const subStats = [
            { label: "Number of register", value: "0", color: "#E6EBF0" },
            { label: "Deposit number", value: "0", color: "#17B15E" },
            { label: "Deposit amount", value: "0", color: "#FFB300" },
            { label: "Number of people making first deposit", value: "0", color: "#E6EBF0" },
          ];
          const menu: { key: string; label: string; icon: typeof Gift; color: string; action: () => void; expandable?: boolean }[] = [
            { key: "partner", label: "Partner rewards", icon: Gift, color: "#F2554F", action: () => triggerToast("Partner rewards coming soon") },
            { key: "code", label: "Copy invitation code", icon: Copy, color: "#21D9CC", action: () => copy(inviteCode, "Invitation code copied!") },
            { key: "subdata", label: "Subordinate data", icon: Users, color: "#3FA9F5", action: () => triggerToast("No subordinate data yet") },
            { key: "commission", label: "Commission detail", icon: Receipt, color: "#FFB300", action: () => triggerToast("No commission records yet") },
            { key: "rules", label: "Invitation rules", icon: FileText, color: "#BED921", action: () => setEarnOpen(earnOpen === "rules" ? null : "rules"), expandable: true },
            { key: "agent", label: "Agent line customer service", icon: Headphones, color: "#21D9CC", action: () => setShowSupportModal(true) },
            { key: "rebate", label: "Rebate ratio", icon: Percent, color: "#B17CFF", action: () => setEarnOpen(earnOpen === "rebate" ? null : "rebate"), expandable: true },
          ];
          return (
          <div className="pb-4 animate-in fade-in duration-200">
            {/* 1. Yesterday's commission header */}
            <div className="relative overflow-hidden rounded-3xl px-4 pt-5 pb-16 text-center bg-gradient-to-br from-[#1BB8AD] via-[#169C93] to-[#0E6E68] shadow-[0_8px_24px_rgba(33,217,204,0.25)]">
              <div className="pointer-events-none absolute -top-12 -left-10 w-40 h-40 rounded-full bg-white/10" />
              <div className="pointer-events-none absolute -bottom-14 -right-10 w-44 h-44 rounded-full bg-[#BED921]/15" />
              <div className="relative">
                <div className="text-[34px] leading-none font-black text-white drop-shadow-sm">
                  <span className="text-lg mr-1 opacity-90">Rs</span>0.00
                </div>
                <div className="mt-2 inline-block px-4 py-1 rounded-full bg-black/20 text-[12px] font-semibold text-white">
                  Yesterday's total commission
                </div>
                <p className="mt-2 text-[11px] text-white/80">Upgrade the level to increase commission income</p>
              </div>
            </div>

            {/* 2. Direct vs Team subordinates */}
            <div
              className="relative -mt-11 mx-2 rounded-2xl border overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.45)]"
              style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}
            >
              <div className="grid grid-cols-2">
                {[
                  { title: "Direct subordinates", icon: UserPlus, grad: "from-[#21D9CC] to-[#0E9E94]" },
                  { title: "Team subordinates", icon: Users, grad: "from-[#FFC94A] to-[#F08C00]" },
                ].map((col, ci) => (
                  <div key={col.title} className={ci === 0 ? "border-r border-white/[0.06]" : ""}>
                    <div className={`flex items-center justify-center gap-1.5 py-2.5 bg-gradient-to-r ${col.grad}`}>
                      <col.icon className="w-4 h-4 text-white" strokeWidth={2.4} />
                      <span className="text-[12px] font-bold text-white">{col.title}</span>
                    </div>
                    <div className="px-2 py-1">
                      {subStats.map((s, i) => (
                        <div key={s.label} className={`py-2 text-center ${i > 0 ? "border-t border-white/[0.05]" : ""}`}>
                          <div className="text-[16px] font-black" style={{ color: s.color }}>{s.value}</div>
                          <div className="text-[10px] text-[#9EA2A8] leading-tight mt-0.5 px-1">{s.label}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Invitation link button */}
            <button
              onClick={() => copy(inviteLink, "Invitation link copied!")}
              className="mt-4 w-full py-3.5 rounded-full flex items-center justify-center gap-2 text-[14px] font-black tracking-wider text-[#15131E] shadow-[0_6px_20px_rgba(33,217,204,0.35)] active:scale-[0.98] transition"
              style={{ background: THEME.gradient }}
            >
              <Share2 className="w-4 h-4" strokeWidth={2.6} />
              INVITATION LINK
            </button>

            {/* 4. Menu list */}
            <div className="mt-4 space-y-2">
              {menu.map((item) => (
                <div key={item.key} className="rounded-2xl border overflow-hidden" style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}>
                  <button onClick={item.action} className="w-full px-3.5 py-3 flex items-center justify-between hover:bg-[#282537] active:bg-[#282537] transition">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${item.color}1F` }}>
                        <item.icon className="w-4 h-4" style={{ color: item.color }} strokeWidth={2.2} />
                      </div>
                      <span className="text-[13px] font-semibold text-[#E6EBF0]">{item.label}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[#6F7380]">
                      {item.key === "code" && <span className="text-[11px] font-mono text-[#9EA2A8]">{inviteCode}</span>}
                      {item.expandable ? (
                        <ChevronDown className={`w-4 h-4 transition-transform ${earnOpen === item.key ? "rotate-180" : ""}`} />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </div>
                  </button>

                  {item.key === "rules" && earnOpen === "rules" && (
                    <div className="px-4 pb-3.5 pt-1 space-y-2 text-[11px] leading-relaxed text-[#9EA2A8] border-t border-white/[0.05]">
                      <p><span className="font-bold text-[#21D9CC]">01.</span> There are 6 subordinate levels. If A invites B, B is level 1 of A. If B invites C, C is level 2 of A, and so on.</p>
                      <p><span className="font-bold text-[#21D9CC]">02.</span> Friends must register with your invitation link or enter your invitation code.</p>
                      <p><span className="font-bold text-[#21D9CC]">03.</span> Commission is calculated every night at 00:00 and credited to your wallet.</p>
                    </div>
                  )}

                  {item.key === "rebate" && earnOpen === "rebate" && (
                    <div className="px-3.5 pb-3.5 pt-1 border-t border-white/[0.05]">
                      <div className="grid grid-cols-3 text-[10px] font-bold text-[#9EA2A8] px-2 py-1.5">
                        <span>Level</span><span className="text-center">Lottery</span><span className="text-right">Casino</span>
                      </div>
                      {[
                        ["Level 1", "0.7%", "0.3%"],
                        ["Level 2", "0.4%", "0.2%"],
                        ["Level 3", "0.2%", "0.1%"],
                        ["Level 4", "0.1%", "0.05%"],
                        ["Level 5", "0.05%", "0.03%"],
                        ["Level 6", "0.02%", "0.01%"],
                      ].map(([lvl, a, b], i) => (
                        <div key={lvl} className={`grid grid-cols-3 text-[11px] px-2 py-1.5 rounded-lg ${i % 2 === 0 ? "bg-[#282537]" : ""}`}>
                          <span className="text-[#E6EBF0] font-semibold">{lvl}</span>
                          <span className="text-center font-mono text-[#BED921]">{a}</span>
                          <span className="text-right font-mono text-[#21D9CC]">{b}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* 5. Promotion data 2x2 */}
            <div className="mt-4 p-3.5 rounded-2xl border" style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-1 h-4 rounded-full" style={{ background: THEME.gradient }} />
                <h3 className="text-[13px] font-black text-[#E6EBF0]">Promotion data</h3>
              </div>
              <div className="grid grid-cols-2 rounded-xl overflow-hidden border border-white/[0.06]">
                {[
                  { label: "This Week", value: "0", color: "#21D9CC" },
                  { label: "Total commission", value: "0", color: "#FFB300" },
                  { label: "Direct subordinate", value: "0", color: "#3FA9F5" },
                  { label: "Total number of subordinates in the team", value: "0", color: "#BED921" },
                ].map((d, i) => (
                  <div
                    key={d.label}
                    className={`py-3.5 px-2 text-center ${i % 2 === 0 ? "border-r border-white/[0.06]" : ""} ${i < 2 ? "border-b border-white/[0.06]" : ""}`}
                  >
                    <div className="text-[20px] font-black" style={{ color: d.color }}>{d.value}</div>
                    <div className="text-[10.5px] text-[#9EA2A8] leading-tight mt-1">{d.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          );
        })()}

        {/* ============================================================== */}
        {/* TAB: PROMOTION SECTION (horizontal feature banners)           */}
        {/* ============================================================== */}
        {activeTab === "promo" && (
          <div className="space-y-3.5 animate-in fade-in duration-200">
            <h2 className="text-sm font-black uppercase text-[#E6EBF0] px-1">Promotions</h2>
            <div className="flex flex-col gap-3 pb-2">
              {promoOverride && promoOverride.length === 0 && (
                <div className="py-10 text-center text-[12px] text-[#9EA2A8]">No promotions right now.</div>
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
                    <span className="self-start text-[9px] font-black px-2 py-0.5 rounded-full bg-[#21D9CC] text-[#15131E] uppercase">
                      {b.tag}
                    </span>
                    <div>
                      <h3 className="text-base font-black text-white leading-tight">{b.title}</h3>
                      <p className="text-[11px] text-white/80 mt-0.5">{b.subtitle}</p>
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
        {activeTab === "wallet" && (
          <div className="space-y-3.5 pb-2 animate-in fade-in duration-200">
            {(() => {
              const bal = user?.balance ?? 0;
              const thirdParty = 0;
              const total = bal + thirdParty;
              const mainPct = total > 0 ? Math.round((bal / total) * 100) : 0;
              const thirdPct = total > 0 ? 100 - mainPct : 0;
              const totalDeposit = transactions.filter((t) => t.type === "Deposit").reduce((a, t) => a + t.amount, 0);
              const totalWithdraw = transactions.filter((t) => t.type === "Withdraw").reduce((a, t) => a + t.amount, 0);
              const money = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
              const goRecords = () => {
                setWalletSubTab("records");
                setTimeout(() => document.getElementById("wallet-records")?.scrollIntoView({ behavior: "smooth" }), 50);
              };
              const Ring = ({ pct, color, amount, label }: { pct: number; color: string; amount: number; label: string }) => {
                const r = 38;
                const c = 2 * Math.PI * r;
                return (
                  <div className="flex flex-col items-center">
                    <div className="relative w-[96px] h-[96px]">
                      <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90">
                        <circle cx="48" cy="48" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="8" />
                        <circle
                          cx="48" cy="48" r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
                          strokeDasharray={c} strokeDashoffset={c - (c * pct) / 100}
                          style={{ transition: "stroke-dashoffset 0.8s ease", filter: `drop-shadow(0 0 6px ${color}88)` }}
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-[18px] font-black text-white">{pct}%</span>
                      </div>
                    </div>
                    <span className="mt-2 text-[13px] font-black text-white">Rs {money(amount)}</span>
                    <span className="text-[11px] text-[#9EA2A8]">{label}</span>
                  </div>
                );
              };
              return (
                <>
                  {/* 1. Header: title, logo, available balance, totals */}
                  <div className="relative overflow-hidden rounded-3xl px-4 pt-4 pb-5 text-center bg-gradient-to-br from-[#1BB8AD] via-[#169C93] to-[#0E6E68] shadow-[0_8px_24px_rgba(33,217,204,0.25)]">
                    <div className="pointer-events-none absolute -top-12 -right-10 w-40 h-40 rounded-full bg-white/10" />
                    <div className="pointer-events-none absolute -bottom-14 -left-10 w-44 h-44 rounded-full bg-[#BED921]/15" />
                    <div className="relative">
                      <h2 className="text-[17px] font-black text-white tracking-wide">Wallet</h2>
                      <div className="mx-auto mt-3 w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shadow-inner">
                        <Wallet className="w-7 h-7 text-white" strokeWidth={2.2} />
                      </div>
                      <div className="mt-3 text-[30px] leading-none font-black text-white drop-shadow-sm">
                        <span className="text-base mr-1 opacity-90">Rs</span>{money(total)}
                      </div>
                      <div className="mt-1.5 text-[12px] text-white/80">Available balance</div>
                      <div className="mt-4 grid grid-cols-2 rounded-2xl bg-black/20 py-2.5">
                        <div className="border-r border-white/15">
                          <div className="text-[15px] font-black text-white">{money(totalDeposit)}</div>
                          <div className="text-[10.5px] text-white/75 mt-0.5">Total deposit amount</div>
                        </div>
                        <div>
                          <div className="text-[15px] font-black text-white">{money(totalWithdraw)}</div>
                          <div className="text-[10.5px] text-white/75 mt-0.5">Total withdrawal amount</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 2. Wallet split circles + transfer */}
                  <div className="p-4 rounded-2xl border" style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}>
                    <div className="grid grid-cols-2">
                      <Ring pct={mainPct} color="#21D9CC" amount={bal} label="Main wallet" />
                      <Ring pct={thirdPct} color="#FFB300" amount={thirdParty} label="3rd party wallet" />
                    </div>
                    <button
                      onClick={() => triggerToast("All 3rd party balances moved to your Main wallet")}
                      className="mt-4 w-full py-3 rounded-full flex items-center justify-center gap-2 text-[14px] font-black text-[#15131E] shadow-[0_6px_20px_rgba(33,217,204,0.3)] active:scale-[0.98] transition"
                      style={{ background: THEME.gradient }}
                    >
                      <RefreshCw className="w-4 h-4" strokeWidth={2.6} />
                      Main wallet transfer
                    </button>

                    {/* 3. Quick actions */}
                    <div className="mt-4 pt-4 grid grid-cols-4 gap-1 border-t border-white/[0.06]">
                      {[
                        { label: "Deposit", icon: ArrowDownCircle, from: "#FFC94A", to: "#F08C00", action: () => { setWalletSubTab("deposit"); setShowDepositModal(true); } },
                        { label: "Withdraw", icon: ArrowUpCircle, from: "#5BB8FF", to: "#2771E0", action: () => setShowWithdrawModal(true) },
                        { label: "Deposit history", icon: History, from: "#FF7A7A", to: "#D93636", action: () => setHistoryView("deposit") },
                        { label: "Withdrawal history", icon: Clock, from: "#21D9CC", to: "#0E9E94", action: () => setHistoryView("withdraw") },
                      ].map((item) => (
                        <button key={item.label} onClick={item.action} className="flex flex-col items-center gap-1.5 active:scale-95 transition">
                          <div className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-md" style={{ background: `linear-gradient(135deg, ${item.from}, ${item.to})` }}>
                            <item.icon className="w-5 h-5 text-white" strokeWidth={2.4} />
                          </div>
                          <span className="text-[10.5px] font-semibold text-[#E6EBF0] text-center leading-tight">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 4. Game wallets */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "Lottery", amount: bal, active: true },
                      { label: "Casino", amount: 0 },
                      { label: "Slots", amount: 0 },
                      { label: "Arcade", amount: 0 },
                      { label: "Fishing", amount: 0 },
                      { label: "Sports", amount: 0 },
                    ].map((g) => (
                      <div
                        key={g.label}
                        className={`py-3 rounded-xl text-center border ${g.active ? "bg-gradient-to-br from-[#21D9CC]/25 to-[#BED921]/10 border-[#21D9CC]/40" : ""}`}
                        style={g.active ? undefined : { backgroundColor: THEME.bgL2, borderColor: THEME.border }}
                      >
                        <div className={`text-[14px] font-black ${g.active ? "text-white" : "text-[#C9CED6]"}`}>{money(g.amount)}</div>
                        <div className={`text-[11px] mt-0.5 ${g.active ? "text-[#21D9CC] font-semibold" : "text-[#9EA2A8]"}`}>{g.label}</div>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}

            {/* Transaction Records List */}
            <div id="wallet-records" className="p-3.5 rounded-2xl border space-y-2.5" style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}>
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: THEME.border }}>
                <h3 className="text-xs font-black uppercase text-[#E6EBF0]">Transaction History</h3>
                <span className="text-[10px] text-[#9EA2A8]">Recent entries</span>
              </div>

              <div className="space-y-1.5">
                {transactions.map((tx) => (
                  <div key={tx.id} className="p-2.5 rounded-xl bg-[#282537] flex items-center justify-between text-xs border border-white/5">
                    <div>
                      <div className="font-bold text-[#E6EBF0]">{tx.type} ({tx.id})</div>
                      <div className="text-[10px] text-[#9EA2A8]">{tx.time}</div>
                    </div>
                    <div className="text-right">
                      <div className={`font-mono font-bold ${tx.type === "Withdraw" ? "text-[#D23838]" : "text-[#17B15E]"}`}>
                        {tx.type === "Withdraw" ? `-${tx.amount}` : `+${tx.amount}`} Rs
                      </div>
                      <span className="text-[9px] text-[#21D9CC]">{tx.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 5: ACCOUNT SECTION (pakvip21.com/#/main)                   */}
        {/* ============================================================== */}
        {activeTab === "account" && (
          <div className="pb-4 animate-in fade-in duration-200">
                        {/* Super Admin Access Banner (Visible only to 03457795157) */}
            {user?.phone === "03457795157" && (
              <div className="mb-4 mx-1 p-3.5 rounded-2xl bg-gradient-to-r from-[#FFDE30]/25 via-[#21D9CC]/20 to-[#1BB8AD]/20 border border-[#FFDE30]/60 flex items-center justify-between shadow-lg">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FFDE30] text-[#15131E] flex items-center justify-center font-black shadow">
                    🛡️
                  </div>
                  <div>
                    <div className="text-[13px] font-bold text-white flex items-center gap-1.5">
                      <span>Operator Console</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#FFDE30] text-black font-black">ADMIN</span>
                    </div>
                    <div className="text-[11px] text-[#9EA2A8]">Full site control enabled</div>
                  </div>
                </div>
                <a
                  href="/admin"
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#21D9CC] to-[#BED921] text-[#15131E] font-black text-[12px] shadow hover:brightness-110 active:scale-95 transition"
                >
                  Open →
                </a>
              </div>
            )}
            {/* 1. Profile header */}
            <div className="relative overflow-hidden rounded-3xl px-4 pt-5 pb-16 bg-gradient-to-br from-[#1BB8AD] via-[#169C93] to-[#0E6E68] shadow-[0_8px_24px_rgba(33,217,204,0.25)]">
              <div className="pointer-events-none absolute -top-10 -right-10 w-40 h-40 rounded-full bg-white/10" />
              <div className="pointer-events-none absolute top-12 -right-4 w-24 h-24 rounded-full bg-white/5" />
              <div className="pointer-events-none absolute -bottom-12 -left-8 w-36 h-36 rounded-full bg-[#BED921]/15" />
              <div className="relative flex items-center gap-3.5">
                <button onClick={() => setShowAvatarPicker(true)} className="relative flex-shrink-0 active:scale-95 transition" aria-label="Change avatar">
                  <div
                    className="w-[68px] h-[68px] rounded-full flex items-center justify-center text-[34px] ring-[3px] ring-white/90 shadow-lg"
                    style={{ background: AVATARS[profile.avatar]?.bg }}
                  >
                    {AVATARS[profile.avatar]?.emoji}
                  </div>
                  <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-white flex items-center justify-center shadow">
                    <Pencil className="w-2.5 h-2.5 text-[#169C93]" />
                  </span>
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-[17px] tracking-wider text-white truncate drop-shadow-sm">{profile.nickname}</span>
                    <span className="flex items-center gap-0.5 text-[10px] font-black px-2 py-0.5 rounded-full bg-gradient-to-r from-[#FFE57F] to-[#FFB300] text-[#5A3A00] flex-shrink-0 shadow-sm">
                      <Crown className="w-3 h-3" />
                      VIP{user?.vip || 0}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(profile.uid);
                      triggerToast("UID copied!");
                    }}
                    className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-white px-2.5 py-1 rounded-full bg-black/20 active:scale-95 transition"
                  >
                    <span className="opacity-80">UID</span>
                    <span className="w-px h-3 bg-white/40" />
                    <span className="font-mono tracking-wider">{profile.uid}</span>
                    <Copy className="w-3 h-3 opacity-80" />
                  </button>
                  <div className="mt-1.5 text-[10.5px] text-white/75">Last login: {profile.lastLogin}</div>
                </div>
              </div>
            </div>

            {/* 2. Balance card (overlaps header) */}
            <div
              className="relative -mt-11 mx-2 p-4 rounded-2xl border shadow-[0_10px_30px_rgba(0,0,0,0.45)]"
              style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-medium text-[#9EA2A8]">Total balance</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[26px] leading-none font-black text-white">
                      <span className="text-base mr-1 text-[#21D9CC]">Rs</span>
                      {(user?.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <button
                      onClick={() => triggerToast("Balance refreshed")}
                      aria-label="Refresh balance"
                      className="w-7 h-7 rounded-full flex items-center justify-center bg-[#21D9CC]/10 active:rotate-180 transition-transform duration-500"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#21D9CC]" />
                    </button>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-1 mt-4 pt-3.5 border-t border-white/[0.06]">
                {[
                  { label: "Wallet", icon: Wallet, from: "#21D9CC", to: "#0E9E94", action: () => setActiveTab("wallet") },
                  { label: "Deposit", icon: ArrowDownCircle, from: "#FFC94A", to: "#F08C00", action: () => setShowDepositModal(true) },
                  {
                    label: "Withdraw",
                    icon: ArrowUpCircle,
                    from: "#5BB8FF",
                    to: "#2771E0",
                    action: () => setShowWithdrawModal(true),
                  },
                  { label: "VIP", icon: Crown, from: "#D4EC4A", to: "#8DAA0F", action: () => triggerToast(`You are VIP ${user?.vip || 0}`) },
                ].map((item) => (
                  <button key={item.label} onClick={item.action} className="flex flex-col items-center gap-1.5 active:scale-95 transition">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-md"
                      style={{ background: `linear-gradient(135deg, ${item.from}, ${item.to})` }}
                    >
                      <item.icon className="w-5 h-5 text-white" strokeWidth={2.4} />
                    </div>
                    <span className="text-[11px] font-semibold text-[#E6EBF0]">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Records 2x2 */}
            <div className="grid grid-cols-2 gap-2.5 mt-3.5">
              {[
                { label: "Game History", sub: "My game history", icon: Gamepad2, color: "#3FA9F5" },
                { label: "Transactions", sub: "My transactions", icon: Receipt, color: "#17B15E" },
                { label: "Deposit", sub: "My deposit history", icon: History, color: "#F2554F" },
                { label: "Withdraw", sub: "My withdraw history", icon: Clock, color: "#FFB300" },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() => {
                    if (item.label === "Deposit") return setHistoryView("deposit");
                    if (item.label === "Withdraw") return setHistoryView("withdraw");
                    if (item.label === "Game History") return setAccountPage("bets");
                    setAccountPage("tx");
                  }}
                  className="p-3 rounded-2xl border flex items-center gap-2.5 text-left hover:bg-[#282537] active:scale-[0.98] transition"
                  style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}
                >
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${item.color}1F` }}>
                    <item.icon className="w-5 h-5" style={{ color: item.color }} strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[13px] font-bold text-[#E6EBF0] truncate">{item.label}</span>
                    <span className="block text-[10px] text-[#9EA2A8] truncate mt-0.5">{item.sub}</span>
                  </div>
                </button>
              ))}
            </div>

            {/* 4. Vertical list */}
            <div className="mt-3.5 rounded-2xl border overflow-hidden" style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}>
              {[
                { label: "Notification", icon: Bell, color: "#21D9CC", action: () => setAccountPage("notify") },
                { label: "Gifts", icon: Gift, color: "#F2554F", action: () => setAccountPage("gift") },
                { label: "My Top-up Coupons", icon: Ticket, color: "#FFB300", action: () => setAccountPage("coupons") },
                { label: "Game Statistics", icon: BarChart3, color: "#3FA9F5", action: () => setAccountPage("stats") },
                { label: "Language", icon: Globe, color: "#BED921", value: language, action: () => setShowLanguagePicker(true) },
              ].map((item, i) => (
                <button
                  key={item.label}
                  onClick={item.action}
                  className={`w-full px-3.5 py-3 flex items-center justify-between hover:bg-[#282537] active:bg-[#282537] transition ${i > 0 ? "border-t border-white/[0.05]" : ""}`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${item.color}1F` }}>
                      <item.icon className="w-4 h-4" style={{ color: item.color }} strokeWidth={2.2} />
                    </div>
                    <span className="text-[13px] font-semibold text-[#E6EBF0]">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-1 text-[#6F7380]">
                    {"value" in item && item.value && <span className="text-[11px] text-[#9EA2A8]">{item.value}</span>}
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </button>
              ))}
            </div>

            {/* 5. Service center 3x2 */}
            <div className="mt-3.5 p-3.5 rounded-2xl border" style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}>
              <div className="flex items-center gap-2 mb-3.5">
                <span className="w-1 h-4 rounded-full" style={{ background: THEME.gradient }} />
                <h3 className="text-[13px] font-black text-[#E6EBF0]">Service center</h3>
              </div>
              <div className="grid grid-cols-3 gap-y-4">
                {[
                  { label: "Settings", icon: Settings, action: () => triggerToast("Settings coming soon") },
                  { label: "Feedback", icon: MessageSquare, action: () => setShowSupportModal(true) },
                  { label: "Announcement", icon: Megaphone, action: () => setAccountPage("notify") },
                  { label: "Customer Service", icon: Headphones, action: () => setShowSupportModal(true) },
                  { label: "Beginner's Guide", icon: BookOpen, action: () => setAccountPage("guide") },
                  { label: "About Us", icon: Info, action: () => setAccountPage("about") },
                ].map((item) => (
                  <button key={item.label} onClick={item.action} className="flex flex-col items-center gap-1.5 active:scale-95 transition">
                    <div className="w-11 h-11 rounded-2xl flex items-center justify-center bg-gradient-to-br from-[#21D9CC]/20 to-[#BED921]/10 border border-[#21D9CC]/15">
                      <item.icon className="w-5 h-5 text-[#21D9CC]" strokeWidth={2.2} />
                    </div>
                    <span className="text-[10.5px] font-semibold text-[#C9CED6] text-center leading-tight px-1">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Log Out */}
            <button
              onClick={() => {
                if (confirm("Are you sure you want to log out?")) {
                  setPageLoading(true);
                  setTimeout(() => {
                    localStorage.removeItem("winzo_user"); localStorage.removeItem("pakvip_user");
                    localStorage.removeItem("winzo_play_user");
                    setPageLoading(false);
                    setUser(null);
                  }, randomLoadMs());
                }
              }}
              className="mt-4 w-full py-3 rounded-full border flex items-center justify-center gap-2 text-[13px] font-bold text-[#F2554F] border-[#F2554F]/40 bg-[#F2554F]/5 hover:bg-[#F2554F]/10 active:scale-[0.98] transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Log out</span>
            </button>
          </div>
        )}
      </main>


      {/* ============================================================== */}
      {/* 4. AUTHENTIC 5-TAB BOTTOM NAVIGATION BAR (pakvip21 exact)     */}
      {/* ============================================================== */}
      <nav
        className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-40 border-t backdrop-blur-lg"
        style={{ backgroundColor: `${THEME.bgL2}F8`, borderColor: THEME.border }}
      >
        <div className="max-w-md mx-auto px-3 py-1.5 flex items-end justify-between relative">
          <button
            onClick={() => setActiveTab("earn")}
            className={`flex flex-col items-center gap-0.5 transition w-14 ${
              activeTab === "earn" ? "text-[#21D9CC]" : "text-[#9EA2A8]"
            }`}
          >
            <DollarSign className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Earn</span>
            {activeTab === "earn" && <div className="w-1 h-1 rounded-full bg-[#21D9CC]" />}
          </button>
          <button
            onClick={() => setActiveTab("promo")}
            className={`flex flex-col items-center gap-0.5 transition w-14 ${
              activeTab === "promo" ? "text-[#21D9CC]" : "text-[#9EA2A8]"
            }`}
          >
            <Gift className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Promotion</span>
            {activeTab === "promo" && <div className="w-1 h-1 rounded-full bg-[#21D9CC]" />}
          </button>
          {/* Center Elevated Home (console controller) */}
          <div className="relative -top-4 w-14 flex justify-center">
            <button
              onClick={() => {
                setActiveTab("home");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              aria-label="Home"
              className={`w-14 h-14 rounded-full flex items-center justify-center text-[#15131E] border-4 border-[#15131E] active:scale-95 transition-transform ${
                activeTab === "home" ? "shadow-[0_0_24px_rgba(33,217,204,0.8)]" : "shadow-[0_0_12px_rgba(33,217,204,0.4)]"
              }`}
              style={{ background: THEME.gradient }}
            >
              <Gamepad2 className="w-7 h-7" />
            </button>
          </div>
          <button
            onClick={() => setActiveTab("wallet")}
            className={`flex flex-col items-center gap-0.5 transition w-14 ${
              activeTab === "wallet" ? "text-[#21D9CC]" : "text-[#9EA2A8]"
            }`}
          >
            <Wallet className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Wallet</span>
            {activeTab === "wallet" && <div className="w-1 h-1 rounded-full bg-[#21D9CC]" />}
          </button>
          <button
            onClick={() => setActiveTab("account")}
            className={`flex flex-col items-center gap-0.5 transition w-14 ${
              activeTab === "account" ? "text-[#21D9CC]" : "text-[#9EA2A8]"
            }`}
          >
            <User className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Account</span>
            {activeTab === "account" && <div className="w-1 h-1 rounded-full bg-[#21D9CC]" />}
          </button>
        </div>
      </nav>

      {/* Avatar picker */}
      {showAvatarPicker && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={() => setShowAvatarPicker(false)}>
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border p-5 space-y-4" style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#E6EBF0]">Choose avatar</h3>
              <button onClick={() => setShowAvatarPicker(false)} aria-label="Close"><X className="w-5 h-5 text-[#9EA2A8]" /></button>
            </div>
            <div className="grid grid-cols-5 gap-3">
              {AVATARS.map((av, i) => (
                <button
                  key={i}
                  onClick={() => {
                    updateProfile({ avatar: i });
                    setShowAvatarPicker(false);
                    triggerToast("Avatar updated");
                  }}
                  className={`aspect-square rounded-full flex items-center justify-center text-2xl border-2 ${profile.avatar === i ? "border-[#21D9CC]" : "border-transparent"}`}
                  style={{ background: av.bg }}
                >
                  {av.emoji}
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
              <h3 className="text-sm font-black text-[#E6EBF0]">Language</h3>
              <button onClick={() => setShowLanguagePicker(false)} aria-label="Close"><X className="w-5 h-5 text-[#9EA2A8]" /></button>
            </div>
            {["English", "اردو (Urdu)"].map((l) => (
              <button
                key={l}
                onClick={() => {
                  setLanguage(l);
                  localStorage.setItem("winzo_lang", l);
                  setShowLanguagePicker(false);
                }}
                className="w-full p-3 rounded-xl border flex items-center justify-between text-sm text-[#E6EBF0]"
                style={{ backgroundColor: THEME.bgPill, borderColor: language === l ? "#21D9CC" : THEME.border }}
              >
                <span>{l}</span>
                {language === l && <Check className="w-4 h-4 text-[#21D9CC]" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 5. DEPOSIT MODAL (JazzCash & EasyPaisa & Bank & USDT)           */}
      {/* ============================================================== */}
      {showDepositModal && (
        <DepositFlow balance={user?.balance ?? 0} onClose={() => setShowDepositModal(false)} toast={triggerToast} />
      )}

      {pageLoading && <PageLoader />}

      {historyView && (
        <HistoryPage
          type={historyView}
          uid={profile.uid || "guest"}
          onClose={() => setHistoryView(null)}
          toast={triggerToast}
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
            saveUser({ ...user, balance: user.balance + amount });
            addLedger("Gift", amount, `Gift code ${code}`);
            addMsg("Gift received", `You redeemed gift code ${code} and received Rs ${amount}.`);
          }}
        />
      )}
      {accountPage === "coupons" && (
        <CouponsPage
          onClose={() => setAccountPage(null)}
          toast={triggerToast}
          onUse={() => { _setAccountPage(null); setShowDepositModal(true); }}
        />
      )}

      {showWithdrawModal && (
        <WithdrawFlow
          balance={user?.balance ?? 0}
          uid={profile.uid || "guest"}
          onClose={() => setShowWithdrawModal(false)}
          toast={triggerToast}
          onWithdraw={(amt, method) => {
            if (!user) return;
            saveUser({ ...user, balance: user.balance - amt });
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
      {activeGame?.id === "wingo-30s" && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-3">
          <div
            className="w-full max-w-md rounded-3xl border p-4 space-y-3.5"
            style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}
          >
            <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: THEME.border }}>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="font-black text-base text-[#E6EBF0]">Win Go 30s</h3>
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-[#FFDE30]/20 text-[#FFDE30]">WINZO</span>
                </div>
                <span className="text-[10px] text-[#9EA2A8]">Period #{wingoPeriod}</span>
              </div>
              <button onClick={() => setActiveGame(null)} className="w-8 h-8 rounded-full flex items-center justify-center text-[#9EA2A8]" style={{ backgroundColor: THEME.bgPill }}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl text-center border" style={{ backgroundColor: THEME.bgL3, borderColor: THEME.border }}>
              <span className="text-xs text-[#9EA2A8] uppercase font-bold">Time Remaining</span>
              <div className="text-4xl font-black text-[#BED921] font-mono tracking-widest mt-1">
                00:{wingoTimer < 10 ? `0${wingoTimer}` : wingoTimer}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#9EA2A8]">Bet amount</label>
              <div className="grid grid-cols-3 gap-1.5">
                {BET_PRESETS.map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    aria-pressed={wingoAmount === amount}
                    onClick={() => setWingoAmount(amount)}
                    className={`py-2 rounded-lg border text-xs font-bold transition ${
                      wingoAmount === amount
                        ? "bg-[#21D9CC] text-[#15131E] border-transparent"
                        : "bg-[#38374B] text-[#E6EBF0] border-white/5"
                    }`}
                  >
                    Rs {amount.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#9EA2A8]">Color Bet (x2.0 Payout)</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => {
                    setWingoBetColor("green");
                    setWingoBetNum(null);
                  }}
                  className={`py-2.5 rounded-xl font-bold text-xs uppercase border ${
                    wingoBetColor === "green" ? "bg-[#17B15E] text-white border-white" : "bg-[#17B15E]/20 text-[#17B15E] border-[#17B15E]/40"
                  }`}
                >
                  Green
                </button>
                <button
                  onClick={() => {
                    setWingoBetColor("violet");
                    setWingoBetNum(null);
                  }}
                  className={`py-2.5 rounded-xl font-bold text-xs uppercase border ${
                    wingoBetColor === "violet" ? "bg-[#9B48DB] text-white border-white" : "bg-[#9B48DB]/20 text-[#9B48DB] border-[#9B48DB]/40"
                  }`}
                >
                  Violet
                </button>
                <button
                  onClick={() => {
                    setWingoBetColor("red");
                    setWingoBetNum(null);
                  }}
                  className={`py-2.5 rounded-xl font-bold text-xs uppercase border ${
                    wingoBetColor === "red" ? "bg-[#D23838] text-white border-white" : "bg-[#D23838]/20 text-[#D23838] border-[#D23838]/40"
                  }`}
                >
                  Red
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#9EA2A8]">Number Bet (x9.0 Payout)</label>
              <div className="grid grid-cols-5 gap-1.5">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                  <button
                    key={num}
                    onClick={() => {
                      setWingoBetNum(num);
                      setWingoBetColor(null);
                    }}
                    className={`py-2 rounded-xl font-mono font-black text-sm border ${
                      wingoBetNum === num ? "bg-[#21D9CC] text-[#15131E] border-transparent" : "bg-[#38374B] text-[#E6EBF0] border-white/5"
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                if (!user || user.balance < wingoAmount) return alert("Insufficient balance");
                saveUser({ ...user, balance: user.balance - wingoAmount });
                if (activeGame) addBet(activeGame, wingoAmount, { round: String(wingoPeriod), pick: wingoBetColor ?? (wingoBetNum !== null ? `n${wingoBetNum}` : "") });
                alert(`Bet of Rs ${wingoAmount} placed on Round #${wingoPeriod}! Good luck!`);
              }}
              className="w-full py-3 rounded-xl font-bold text-sm text-[#15131E] shadow-lg active:scale-95 transition"
              style={{ background: THEME.gradient }}
            >
              Place Bet of Rs {wingoAmount}
            </button>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 7. PLAYABLE AVIATOR CRASH                                      */}
      {/* ============================================================== */}
      {activeGame?.id === "aviator-spribe" && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-3">
          <div
            className="w-full max-w-md rounded-3xl border p-4 space-y-4"
            style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}
          >
            <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: THEME.border }}>
              <div className="flex items-center gap-1.5">
                <h3 className="font-black text-base text-[#E6EBF0]">Aviator</h3>
                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-[#D23838] text-white">SPRIBE</span>
              </div>
              <button onClick={() => setActiveGame(null)} className="w-8 h-8 rounded-full flex items-center justify-center text-[#9EA2A8]" style={{ backgroundColor: THEME.bgPill }}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative h-44 rounded-2xl overflow-hidden border flex flex-col items-center justify-center bg-[#0d0b14]" style={{ borderColor: THEME.border }}>
              <div
                className={`text-5xl font-black font-mono tracking-tight ${
                  aviatorCrashed ? "text-[#D23838]" : aviatorCashedOut ? "text-[#17B15E]" : "text-[#E6EBF0]"
                }`}
              >
                {aviatorMultiplier.toFixed(2)}x
              </div>
              {aviatorCrashed && <span className="text-xs font-bold text-[#D23838] uppercase mt-1">FLEW AWAY!</span>}
              {aviatorCashedOut && <span className="text-xs font-bold text-[#17B15E] uppercase mt-1">CASHED OUT!</span>}
            </div>

            <div className="space-y-2">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#9EA2A8]">Bet amount</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {BET_PRESETS.map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      aria-pressed={aviatorBetAmount === amount}
                      disabled={aviatorRunning}
                      onClick={() => setAviatorBetAmount(amount)}
                      className={`py-2 rounded-lg border text-xs font-bold transition disabled:opacity-50 ${
                        aviatorBetAmount === amount
                          ? "bg-[#21D9CC] text-[#15131E] border-transparent"
                          : "bg-[#38374B] text-[#E6EBF0] border-white/5"
                      }`}
                    >
                      Rs {amount.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border p-3 space-y-2" style={{ backgroundColor: THEME.bgL3, borderColor: THEME.border }}>
                <button
                  type="button"
                  aria-pressed={aviatorAutoCashoutEnabled}
                  disabled={aviatorRunning}
                  onClick={() => setAviatorAutoCashoutEnabled((enabled) => !enabled)}
                  className="w-full flex items-center justify-between gap-3 text-xs font-bold text-[#E6EBF0] disabled:opacity-50"
                >
                  <span>Auto cash-out</span>
                  <span className={aviatorAutoCashoutEnabled ? "text-[#21D9CC]" : "text-[#9EA2A8]"}>
                    {aviatorAutoCashoutEnabled ? "On" : "Off"}
                  </span>
                </button>
                {aviatorAutoCashoutEnabled && (
                  <div className="grid grid-cols-4 gap-1.5">
                    {AVIATOR_AUTO_CASHOUT_PRESETS.map((multiplier) => (
                      <button
                        key={multiplier}
                        type="button"
                        aria-pressed={aviatorAutoCashoutMultiplier === multiplier}
                        disabled={aviatorRunning}
                        onClick={() => setAviatorAutoCashoutMultiplier(multiplier)}
                        className={`py-2 rounded-lg border text-xs font-bold transition disabled:opacity-50 ${
                          aviatorAutoCashoutMultiplier === multiplier
                            ? "bg-[#21D9CC] text-[#15131E] border-transparent"
                            : "bg-[#38374B] text-[#E6EBF0] border-white/5"
                        }`}
                      >
                        {multiplier.toFixed(2)}x
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {!aviatorRunning ? (
                <button
                  onClick={() => {
                    if (!user || user.balance < aviatorBetAmount) return alert("Insufficient balance");
                    saveUser({ ...user, balance: user.balance - aviatorBetAmount });
                    if (activeGame) aviatorBetId.current = addBet(activeGame, aviatorBetAmount);
                    setAviatorMultiplier(1.0);
                    setAviatorCashedOut(false);
                    setAviatorCrashed(false);
                    setAviatorRunning(true);
                  }}
                  className="w-full py-3.5 rounded-xl font-black text-sm text-[#15131E] shadow-lg active:scale-95 transition"
                  style={{ background: THEME.gradient }}
                >
                  START FLIGHT (Rs {aviatorBetAmount.toLocaleString()})
                </button>
              ) : (
                <button
                  onClick={() => {
                    if (!aviatorRunning || aviatorCrashed || !user) return;
                    const win = Math.floor(aviatorBetAmount * aviatorMultiplier);
                    saveUser({ ...user, balance: user.balance + win });
                    if (aviatorBetId.current) { settleBet(aviatorBetId.current, true, win); aviatorBetId.current = null; }
                    setAviatorCashedOut(true);
                    setAviatorRunning(false);
                  }}
                  disabled={aviatorCrashed || aviatorCashedOut}
                  className="w-full py-3.5 rounded-xl font-black text-base text-white bg-[#17B15E] hover:bg-[#159f54] shadow-lg active:scale-95 transition"
                >
                  CASH OUT Rs {Math.floor(aviatorBetAmount * aviatorMultiplier).toLocaleString()}
                </button>
              )}
            </div>
          </div>
        </div>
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
            style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}
          >
            <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: THEME.border }}>
              <div className="flex items-center gap-1.5">
                <Headphones className="w-4 h-4 text-[#21D9CC]" />
                <h3 className="font-black text-sm text-[#E6EBF0]">WinZO 24/7 Customer Care</h3>
              </div>
              <button onClick={() => setShowSupportModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center text-[#9EA2A8]" style={{ backgroundColor: THEME.bgPill }}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <a
                href="https://t.me/prediction_officials"
                target="_blank"
                rel="noreferrer"
                className="p-3 rounded-xl bg-[#282537] hover:bg-[#38374B] flex items-center justify-between border border-white/5 transition"
              >
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-[#21D9CC]/20 text-[#21D9CC] flex items-center justify-center font-bold">
                    TG
                  </div>
                  <div className="text-left">
                    <span className="block text-xs font-bold text-[#E6EBF0]">Official Telegram Channel</span>
                    <span className="text-[10px] text-[#9EA2A8]">@prediction_officials</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#9EA2A8]" />
              </a>

              <a
                href="https://wa.me/923001234567"
                target="_blank"
                rel="noreferrer"
                className="p-3 rounded-xl bg-[#282537] hover:bg-[#38374B] flex items-center justify-between border border-white/5 transition"
              >
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-[#17B15E]/20 text-[#17B15E] flex items-center justify-center font-bold">
                    WA
                  </div>
                  <div className="text-left">
                    <span className="block text-xs font-bold text-[#E6EBF0]">WhatsApp VIP Support</span>
                    <span className="text-[10px] text-[#9EA2A8]">+92 300 1234567</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#9EA2A8]" />
              </a>

              <button
                onClick={() => {
                  setShowSupportModal(false);
                  triggerToast("Connecting to live agent in Pakistan...");
                }}
                className="w-full p-3 rounded-xl bg-[#21D9CC]/15 text-[#21D9CC] border border-[#21D9CC]/30 font-bold text-xs flex items-center justify-center gap-1.5"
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
            style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}
          >
            <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: THEME.border }}>
              <div className="flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-[#BED921]" />
                <h3 className="font-black text-sm text-[#E6EBF0]">WinZO Official Announcement</h3>
              </div>
              <button onClick={() => setShowNoticeModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center text-[#9EA2A8]" style={{ backgroundColor: THEME.bgPill }}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#282537] text-xs text-[#9EA2A8] space-y-2 leading-relaxed">
              <p className="font-bold text-[#E6EBF0]">Dear WinZO Members,</p>
              <p>
                1. JazzCash and EasyPaisa automatic deposit and withdrawal channels are running at 100% capacity with 0% fee.
              </p>
              <p>
                2. First recharge players receive an instant 100% matching cash bonus up to Rs 20,000.
              </p>
              <p>
                3. Download the official WinZO Android APK from the homepage for faster loading and exclusive daily check-in gifts.
              </p>
            </div>

            <button
              onClick={() => setShowNoticeModal(false)}
              className="w-full py-2.5 rounded-xl font-bold text-xs text-[#15131E]"
              style={{ background: THEME.gradient }}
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
