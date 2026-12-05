import { useState, useEffect } from "react";
import { createFileRoute } from '@tanstack/react-router'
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

function MethodLogo({ id, size = 36 }: { id: DepositMethodId; size?: number }) {
  if (id === "easypaisa")
    return (
      <svg width={size} height={size} viewBox="0 0 40 40">
        <rect width="40" height="40" rx="10" fill="#1DB954" />
        <path d="M27 21.5H14.5c.4 3 2.6 5 5.6 5 2 0 3.6-.8 4.7-2.2l2.2 1.8c-1.6 2.1-4 3.4-7 3.4-5.1 0-8.6-3.6-8.6-8.5S14.9 12.5 20 12.5c4.8 0 7.9 3.4 7.9 8 0 .4 0 .7-.1 1zM14.6 19h10.1c-.4-2.6-2.3-4-4.9-4-2.7 0-4.7 1.6-5.2 4z" fill="#fff" />
      </svg>
    );
  if (id === "jazzcash")
    return (
      <svg width={size} height={size} viewBox="0 0 40 40">
        <rect width="40" height="40" rx="10" fill="#E31E24" />
        <circle cx="29" cy="11" r="4" fill="#FFD200" />
        <path d="M22 11h4v13.5c0 4.4-2.6 6.5-6.4 6.5-2.4 0-4.3-.9-5.6-2.5l2.4-2.6c.9 1 1.9 1.6 3.1 1.6 1.6 0 2.5-1 2.5-3.1V11z" fill="#fff" />
      </svg>
    );
  if (id === "trc20")
    return (
      <svg width={size} height={size} viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="20" fill="#26A17B" />
        <path d="M11 10.5h18v4.2h-6.8v3.1c4.6.3 8 1.3 8 2.5s-3.4 2.2-8 2.5v8.7h-4.4v-8.7c-4.6-.3-8-1.3-8-2.5s3.4-2.2 8-2.5v-3.1H11v-4.2zm6.8 9.1c-3 .2-5.2.6-5.2 1.1 0 .6 3.3 1.1 7.4 1.1s7.4-.5 7.4-1.1c0-.5-2.2-.9-5.2-1.1v2c-.7.1-1.4.1-2.2.1s-1.5 0-2.2-.1v-2z" fill="#fff" />
      </svg>
    );
  return (
    <svg width={size} height={size} viewBox="0 0 40 40">
      <circle cx="20" cy="20" r="20" fill="#1E2026" />
      <g fill="#F3BA2F">
        <path d="M20 9l3.3 3.3-6 6-3.3-3.3z" transform="rotate(0 20 20)" />
        <path d="M20 9l6 6-3.3 3.3-6-6z" />
        <path d="M12.7 16.7L16 20l-3.3 3.3L9.4 20z" />
        <path d="M27.3 16.7l3.3 3.3-3.3 3.3L24 20z" />
        <path d="M20 16.7l3.3 3.3-3.3 3.3-3.3-3.3z" />
        <path d="M14 25l6 6 6-6-3.3-3.3L20 24.4l-2.7-2.7z" />
      </g>
    </svg>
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
  const C = { bg: "#15131E", card: "#201D2B", card2: "#282537", border: "rgba(255,255,255,0.08)", grad: "linear-gradient(90deg, #21D9CC 0%, #BED921 100%)" };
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

  useEffect(() => {
    try {
      const raw = localStorage.getItem("winzo_deposit_orders");
      if (raw) setOrders(JSON.parse(raw));
    } catch {}
  }, []);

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

  const m = DEPOSIT_METHODS.find((x) => x.id === method)!;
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
    if (!valid) return toast(`Amount must be between Rs ${DEPOSIT_MIN} and Rs ${DEPOSIT_MAX.toLocaleString()}`);
    setFromAccount("");
    setStep("loading");
    setTimeout(() => setStep("account"), 10000 + Math.floor(Math.random() * 10000));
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
      setStep("done");
    }, 10000);
  };

  const statusColor = (s: DepositOrder["status"]) => (s === "Completed" ? "#17B15E" : s === "Rejected" ? "#F2554F" : "#FFB300");
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  const TopBar = ({ title, onBack }: { title: string; onBack: () => void }) => (
    <div className="sticky top-0 z-10 h-12 flex items-center justify-center border-b" style={{ backgroundColor: C.card, borderColor: C.border }}>
      <button onClick={onBack} className="absolute left-2 w-9 h-9 flex items-center justify-center text-[#E6EBF0]" aria-label="Back">
        <ChevronRight className="w-5 h-5 rotate-180" />
      </button>
      <h2 className="text-[15px] font-bold text-white">{title}</h2>
    </div>
  );

  const Spinner = ({ text, sub }: { text: string; sub?: string }) => (
    <div className="flex-1 flex flex-col items-center justify-center px-8 text-center py-24">
      <div className="w-14 h-14 rounded-full border-4 border-[#21D9CC]/20 border-t-[#21D9CC] animate-spin" />
      <p className="mt-5 text-[14px] font-bold text-white">{text}</p>
      {sub && <p className="mt-1.5 text-[12px] text-[#9EA2A8]">{sub}</p>}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/80">
      <div className="w-full max-w-md h-full overflow-y-auto flex flex-col" style={{ backgroundColor: C.bg }}>
        {step === "form" && (
          <>
            <TopBar title="Deposit" onBack={onClose} />
            <div className="p-3 space-y-3.5 pb-8">
              {/* Balance */}
              <div className="relative overflow-hidden rounded-2xl p-4 bg-gradient-to-br from-[#1BB8AD] via-[#169C93] to-[#0E6E68] shadow-[0_8px_24px_rgba(33,217,204,0.25)]">
                <div className="pointer-events-none absolute -top-10 -right-8 w-32 h-32 rounded-full bg-white/10" />
                <div className="relative flex items-center gap-1.5 text-white/85 text-[12px]">
                  <Wallet className="w-4 h-4" /> Balance
                </div>
                <div className="relative mt-1.5 flex items-center gap-2">
                  <span className="text-[26px] font-black text-white"><span className="text-base mr-1">Rs</span>{money(balance)}</span>
                  <button onClick={() => toast("Balance refreshed")} className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center" aria-label="Refresh">
                    <RefreshCw className="w-3.5 h-3.5 text-white" />
                  </button>
                </div>
              </div>

              {/* Payment methods */}
              <div className="grid grid-cols-4 gap-2">
                {DEPOSIT_METHODS.map((pm) => {
                  const active = pm.id === method;
                  return (
                    <button
                      key={pm.id}
                      onClick={() => setMethod(pm.id)}
                      className={`relative py-2.5 rounded-xl border flex flex-col items-center gap-1.5 transition active:scale-95 ${active ? "border-[#21D9CC] bg-[#21D9CC]/10 shadow-[0_0_12px_rgba(33,217,204,0.25)]" : ""}`}
                      style={active ? undefined : { backgroundColor: C.card, borderColor: C.border }}
                    >
                      <MethodLogo id={pm.id} />
                      <span className={`text-[10px] font-bold leading-tight ${active ? "text-white" : "text-[#9EA2A8]"}`}>{pm.label}</span>
                      <span className="absolute -top-1.5 -right-1 text-[8px] font-black px-1 rounded bg-[#F2554F] text-white">+3%</span>
                    </button>
                  );
                })}
              </div>

              {/* Channel */}
              <div className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <div className="flex items-center gap-2 mb-2.5">
                  <span className="w-1 h-4 rounded-full" style={{ background: C.grad }} />
                  <h3 className="text-[13px] font-black text-white">Select channel</h3>
                </div>
                <div className="p-3 rounded-xl border border-[#21D9CC] bg-[#21D9CC]/10 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <MethodLogo id={method} size={28} />
                    <div>
                      <div className="text-[13px] font-bold text-white">Smart pick</div>
                      <div className="text-[10.5px] text-[#9EA2A8]">Auto assigned · Balance {DEPOSIT_MIN} - {DEPOSIT_MAX.toLocaleString()}</div>
                    </div>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-[#21D9CC]" />
                </div>
              </div>

              {/* Amount */}
              <div className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <div className="flex items-center gap-2 mb-3">
                  <span className="w-1 h-4 rounded-full" style={{ background: C.grad }} />
                  <h3 className="text-[13px] font-black text-white">Deposit amount</h3>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {DEPOSIT_AMOUNTS.map((a) => {
                    const active = a === amount;
                    return (
                      <button
                        key={a}
                        onClick={() => { setAmount(a); setCustom(String(a)); }}
                        className={`py-2.5 rounded-xl border transition active:scale-95 ${active ? "border-transparent text-[#15131E]" : "text-white"}`}
                        style={active ? { background: C.grad } : { backgroundColor: C.card2, borderColor: C.border }}
                      >
                        <div className="text-[14px] font-black">
                          <span className="text-[10px] mr-0.5">Rs</span>{a >= 1000 ? `${a / 1000}K` : a}
                        </div>
                        <div className={`text-[9.5px] font-semibold ${active ? "text-[#15131E]/75" : "text-[#F2554F]"}`}>+3% Rs {Math.round(a * DEPOSIT_BONUS)}</div>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex items-center gap-2 px-3 h-11 rounded-xl border" style={{ backgroundColor: C.card2, borderColor: valid || !custom ? C.border : "#F2554F" }}>
                  <span className="text-[14px] font-black text-[#21D9CC]">Rs</span>
                  <input
                    inputMode="numeric"
                    value={custom}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                      setCustom(v);
                      setAmount(Number(v) || 0);
                    }}
                    placeholder={`${DEPOSIT_MIN} - ${DEPOSIT_MAX.toLocaleString()}`}
                    className="flex-1 bg-transparent outline-none text-[14px] font-bold text-white placeholder:text-[#6F7380] placeholder:font-normal"
                  />
                  {custom && (
                    <button onClick={() => { setCustom(""); setAmount(0); }} aria-label="Clear">
                      <X className="w-4 h-4 text-[#6F7380]" />
                    </button>
                  )}
                </div>
                <div className="mt-2 flex justify-between text-[11px]">
                  <span className="text-[#9EA2A8]">Range: Rs {DEPOSIT_MIN} - {DEPOSIT_MAX.toLocaleString()}</span>
                  {valid && <span className="font-bold text-[#F2554F]">Bonus +Rs {money(amount * DEPOSIT_BONUS)}</span>}
                </div>
                <button
                  onClick={startDeposit}
                  disabled={!valid}
                  className="mt-3.5 w-full py-3 rounded-full text-[14px] font-black text-[#15131E] shadow-[0_6px_20px_rgba(33,217,204,0.3)] active:scale-[0.98] transition disabled:opacity-40 disabled:shadow-none"
                  style={{ background: C.grad }}
                >
                  Deposit {valid ? `Rs ${amount.toLocaleString()}` : ""}
                </button>
              </div>

              {/* Instructions */}
              <div className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <div className="flex items-center gap-2 mb-2.5">
                  <span className="w-1 h-4 rounded-full" style={{ background: C.grad }} />
                  <h3 className="text-[13px] font-black text-white">Recharge instructions</h3>
                </div>
                <ul className="space-y-2 text-[11.5px] leading-relaxed text-[#9EA2A8]">
                  {[
                    "If the transfer time is up, please fill out the deposit form again.",
                    "The transfer amount must match the order you created, otherwise the money cannot be credited successfully.",
                    "If you transfer the wrong amount, our company will not be responsible for the lost amount.",
                    "Note: do not cancel the deposit order after the money has been transferred.",
                    "Each order number can only be paid once. Do not save the QR code and pay again.",
                  ].map((t) => (
                    <li key={t} className="flex gap-2">
                      <span className="mt-1.5 w-1.5 h-1.5 rotate-45 bg-[#21D9CC] flex-shrink-0" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* History */}
              <div>
                <div className="flex items-center gap-2 mb-2.5 px-0.5">
                  <span className="w-1 h-4 rounded-full" style={{ background: C.grad }} />
                  <h3 className="text-[13px] font-black text-white">Deposit history</h3>
                </div>
                {orders.length === 0 ? (
                  <div className="py-10 rounded-2xl border text-center text-[12px] text-[#6F7380]" style={{ backgroundColor: C.card, borderColor: C.border }}>
                    No data
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {orders.map((o) => (
                      <div key={o.orderNo} className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                        <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
                          <span className="px-3 py-1 rounded-lg text-[12px] font-bold text-[#15131E]" style={{ background: C.grad }}>Deposit</span>
                          <span className="text-[13px] font-bold" style={{ color: statusColor(o.status) }}>{o.status}</span>
                        </div>
                        <div className="pt-2.5 space-y-2 text-[12px]">
                          <div className="flex justify-between"><span className="text-[#9EA2A8]">Order amount</span><span className="font-black text-[#FFB300]">Rs {money(o.amount)}</span></div>
                          <div className="flex justify-between items-center">
                            <span className="text-[#9EA2A8]">Type</span>
                            <span className="flex items-center gap-1.5 text-white font-semibold"><MethodLogo id={o.method} size={16} />{DEPOSIT_METHODS.find((x) => x.id === o.method)?.label}</span>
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
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {step === "loading" && (
          <>
            <TopBar title="Deposit" onBack={() => setStep("form")} />
            <Spinner text="Connecting to payment channel…" sub="Please wait, this can take a few seconds. Do not close this page." />
          </>
        )}

        {step === "account" && (
          <>
            <TopBar title="Payment details" onBack={() => setStep("form")} />
            <div className="p-3 space-y-3.5">
              <div className="p-4 rounded-2xl border text-center" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <MethodLogo id={method} size={44} />
                <div className="mt-2 text-[12px] text-[#9EA2A8]">Deposit amount</div>
                <div className="text-[26px] font-black text-white"><span className="text-base mr-1 text-[#21D9CC]">Rs</span>{money(amount)}</div>
                <div className="text-[11px] font-bold text-[#F2554F]">Bonus +Rs {money(amount * DEPOSIT_BONUS)}</div>
              </div>
              <div className="p-3.5 rounded-2xl border" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <label className="text-[12px] font-bold text-white">{m.accountLabel}</label>
                <p className="text-[11px] text-[#9EA2A8] mt-0.5">Enter the account you will send the payment from.</p>
                <input
                  value={fromAccount}
                  onChange={(e) => setFromAccount(method === "easypaisa" || method === "jazzcash" ? e.target.value.replace(/\D/g, "").slice(0, 11) : e.target.value.trim())}
                  inputMode={method === "easypaisa" || method === "jazzcash" ? "numeric" : "text"}
                  placeholder={method === "easypaisa" || method === "jazzcash" ? "03XXXXXXXXX" : "Wallet address"}
                  className="mt-3 w-full h-11 px-3 rounded-xl border bg-[#282537] text-[14px] text-white outline-none focus:border-[#21D9CC] placeholder:text-[#6F7380]"
                  style={{ borderColor: C.border }}
                />
                <button onClick={submitAccount} className="mt-4 w-full py-3 rounded-full text-[14px] font-black text-[#15131E] active:scale-[0.98] transition" style={{ background: C.grad }}>
                  Submit
                </button>
              </div>
            </div>
          </>
        )}

        {(step === "qr" || step === "proof") && (
          <>
            <TopBar title="Scan to pay" onBack={() => setStep("form")} />
            <div className="p-3 space-y-3.5 pb-8">
              <div className="p-4 rounded-2xl border text-center" style={{ backgroundColor: C.card, borderColor: C.border }}>
                <div className="flex items-center justify-center gap-2">
                  <MethodLogo id={method} size={24} />
                  <span className="text-[13px] font-bold text-white">{m.label}</span>
                </div>
                <div className="mt-3 text-[11px] text-[#9EA2A8]">Send exactly</div>
                <button onClick={() => copy(String(amount), "Amount copied")} className="inline-flex items-center gap-1.5 text-[28px] font-black text-[#FFB300]">
                  Rs {money(amount)} <Copy className="w-4 h-4 text-[#9EA2A8]" />
                </button>
                <div className="mx-auto mt-3 w-52 h-52 p-2.5 rounded-2xl bg-white shadow-[0_0_24px_rgba(33,217,204,0.25)]">
                  {m.qrImage ? <img src={m.qrImage} alt="Payment QR" className="w-full h-full object-contain" /> : <FakeQr seed={orderNo} />}
                </div>
                <div className={`mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-bold ${secondsLeft < 60 ? "bg-[#F2554F]/15 text-[#F2554F]" : "bg-[#21D9CC]/10 text-[#21D9CC]"}`}>
                  <Clock className="w-3.5 h-3.5" /> Expires in {mm}:{ss}
                </div>
                <div className="mt-4 space-y-2 text-[12px] text-left">
                  {([
                    ["Account name", m.receiveName],
                    ["Account", m.receiveAccount],
                    ["Order number", orderNo],
                    ["Your account", fromAccount],
                  ] as [string, string][]).map(([k, v]) => (
                    <div key={k} className="flex justify-between items-center px-3 py-2 rounded-lg bg-[#282537]">
                      <span className="text-[#9EA2A8]">{k}</span>
                      <button onClick={() => copy(v, `${k} copied`)} className="flex items-center gap-1 text-white font-semibold max-w-[60%] truncate">
                        <span className="truncate">{v}</span><Copy className="w-3 h-3 text-[#9EA2A8] flex-shrink-0" />
                      </button>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[11px] text-[#F2554F]">Send the exact amount only. No more, no less. This QR is valid for this order only.</p>
                <button onClick={() => setStep("proof")} className="mt-4 w-full py-3 rounded-full text-[14px] font-black text-[#15131E] active:scale-[0.98] transition" style={{ background: C.grad }}>
                  I paid
                </button>
              </div>
            </div>

            {step === "proof" && (
              <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/70">
                <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-3.5" style={{ backgroundColor: C.card }}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[15px] font-black text-white">Payment proof</h3>
                    <button onClick={() => setStep("qr")} className="w-8 h-8 rounded-full bg-[#282537] flex items-center justify-center" aria-label="Close">
                      <X className="w-4 h-4 text-[#9EA2A8]" />
                    </button>
                  </div>
                  <div>
                    <label className="text-[12px] font-bold text-white">Transaction ID</label>
                    <input
                      value={txId}
                      onChange={(e) => setTxId(e.target.value.trim())}
                      placeholder="Enter transaction ID / TID"
                      className="mt-1.5 w-full h-11 px-3 rounded-xl border bg-[#282537] text-[14px] text-white outline-none focus:border-[#21D9CC] placeholder:text-[#6F7380]"
                      style={{ borderColor: C.border }}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-bold text-white">Payment screenshot</label>
                    <label className="mt-1.5 flex flex-col items-center justify-center h-40 rounded-xl border-2 border-dashed border-[#21D9CC]/40 bg-[#282537] cursor-pointer overflow-hidden">
                      {shot ? (
                        <img src={shot} alt="Payment screenshot" className="w-full h-full object-contain" />
                      ) : (
                        <>
                          <Download className="w-6 h-6 text-[#21D9CC] rotate-180" />
                          <span className="mt-1.5 text-[12px] text-[#9EA2A8]">Tap to upload screenshot</span>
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
                  <button onClick={submitProof} className="w-full py-3 rounded-full text-[14px] font-black text-[#15131E] active:scale-[0.98] transition" style={{ background: C.grad }}>
                    Submit
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {step === "submitting" && (
          <>
            <TopBar title="Deposit" onBack={() => {}} />
            <Spinner text="Submitting your payment…" sub="Please do not close this page." />
          </>
        )}

        {step === "done" && (
          <>
            <TopBar title="Deposit" onBack={() => setStep("form")} />
            <div className="flex-1 flex flex-col items-center justify-center px-8 text-center py-20">
              <div className="w-20 h-20 rounded-full bg-[#17B15E]/15 flex items-center justify-center">
                <CheckCircle2 className="w-11 h-11 text-[#17B15E]" />
              </div>
              <h3 className="mt-5 text-[17px] font-black text-white">Order submitted</h3>
              <p className="mt-2 text-[12.5px] text-[#9EA2A8] leading-relaxed">
                Your order will be confirmed shortly. It can take 5 minutes to 2 hours.
              </p>
              <div className="mt-3 text-[11px] font-mono text-[#6F7380]">Order: {orderNo}</div>
              <button onClick={() => setStep("form")} className="mt-6 w-full py-3 rounded-full text-[14px] font-black text-[#15131E]" style={{ background: C.grad }}>
                Back to deposit
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}


export function WinzoApp() {
  // Navigation Tabs: earn | promo | home | wallet | account
  const [activeTab, setActiveTab] = useState<"earn" | "promo" | "home" | "wallet" | "account">("home");
  const [activeBanner, setActiveBanner] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState("popular");
  const [slotVendor, setSlotVendor] = useState("ALL");

  // User Local Storage Wallet (with pakvip_user key & migration from winzo_play_user)
  const [user, setUser] = useState<{ phone: string; balance: number; vip: number } | null>(null);
  
  // Modals
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [showChestModal, setShowChestModal] = useState(false);
  const [showTurntableModal, setShowTurntableModal] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [chestOpened, setChestOpened] = useState(false);
  const [chestReward, setChestReward] = useState(0);

  // Active Playable Game Modal
  const [activeGame, setActiveGame] = useState<GameItem | null>(null);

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
    const saved = localStorage.getItem("winzo_user") || localStorage.getItem("pakvip_user") || localStorage.getItem("winzo_play_user");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setUser(parsed);
        localStorage.setItem("winzo_user", JSON.stringify(parsed));
      } catch (e) {}
    } else {
      const defaultUser = { phone: "03001234567", balance: 5000, vip: 1 };
      setUser(defaultUser);
      localStorage.setItem("winzo_user", JSON.stringify(defaultUser));
    }
  }, []);

  const saveUser = (updated: { phone: string; balance: number; vip: number }) => {
    setUser(updated);
    localStorage.setItem("winzo_user", JSON.stringify(updated));
  };

  // Carousel timer
  useEffect(() => {
    const t = setInterval(() => setActiveBanner((prev) => (prev + 1) % 2), 4000);
    return () => clearInterval(t);
  }, []);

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
        setAviatorCrashed(true);
        setAviatorRunning(false);
        return;
      }

      if (aviatorAutoCashoutEnabled && next >= aviatorAutoCashoutMultiplier && user) {
        const win = Math.floor(aviatorBetAmount * next);
        saveUser({ ...user, balance: user.balance + win });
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

  return (
    <div className="min-h-screen w-full bg-[#0B0A10]">
    <div
      className="relative mx-auto w-full max-w-md min-h-screen text-[#E6EBF0] font-sans select-none pb-24 antialiased md:border-x md:border-white/10 md:shadow-[0_0_60px_rgba(0,0,0,0.6)]"
      style={{ backgroundColor: THEME.bgL1 }}
      dir="ltr"
    >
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
        className="sticky top-0 z-40 px-3 py-2 flex items-center justify-between backdrop-blur-md border-b"
        style={{ backgroundColor: `${THEME.bgL2}F5`, borderColor: THEME.border }}
      >
        <div className="flex items-center gap-2">
          {/* WinZO Official Gaming Logo */}
          <div className="relative w-8 h-8 rounded-lg flex items-center justify-center p-0.5 bg-gradient-to-br from-[#FFDE30] via-[#21D9CC] to-[#BED921] shadow-[0_0_12px_rgba(255,222,48,0.35)]">
            <div className="w-full h-full rounded-[6px] bg-[#161420] flex items-center justify-center overflow-hidden p-1">
              <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow">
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
                {/* Stylized geometric WinZO 'W' */}
                <path
                  d="M14 26 L28 76 L44 38 L52 56 L62 26"
                  fill="none"
                  stroke="url(#winzoGrad)"
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Integrated dynamic Play triangle in the ZO spark */}
                <polygon
                  points="62,42 86,56 62,70"
                  fill="url(#winzoPlay)"
                />
                {/* Accent jewel */}
                <circle cx="86" cy="30" r="4.5" fill="#BED921" />
              </svg>
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 leading-none">
              <span className="font-black text-sm tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-[#FFDE30] via-[#21D9CC] to-[#BED921]">
                WinZO
              </span>
              <span className="text-[8px] px-1 py-0.2 rounded font-black bg-gradient-to-r from-[#FFDE30] to-[#BED921] text-[#15131E]">
                VIP
              </span>
            </div>
            <span className="text-[9px] text-[#9EA2A8] font-medium">Official Gaming Platform</span>
          </div>
        </div>

        {/* Right Section: Header Controls & Balance & Deposit */}
        <div className="flex items-center gap-1.5">
          {/* Quick CS Icon */}
          <button
            onClick={() => setShowSupportModal(true)}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#21D9CC] border border-white/5 bg-[#282537] hover:bg-[#38374B] transition"
            title="24/7 Customer Support"
          >
            <Headphones className="w-3.5 h-3.5" />
          </button>

          {/* Quick Notice Bell */}
          <button
            onClick={() => setShowNoticeModal(true)}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#BED921] border border-white/5 bg-[#282537] hover:bg-[#38374B] transition"
            title="Official Announcements"
          >
            <Bell className="w-3.5 h-3.5" />
          </button>

          {user ? (
            <>
              <div
                onClick={() => setShowDepositModal(true)}
                className="cursor-pointer px-2 py-1 rounded-lg border flex items-center gap-1.5 hover:border-[#21D9CC]/50 transition"
                style={{ backgroundColor: THEME.bgPill, borderColor: THEME.border }}
              >
                <div className="w-1.5 h-1.5 rounded-full bg-[#17B15E] animate-pulse" />
                <span className="text-xs font-bold text-[#E6EBF0] font-mono">
                  Rs {user.balance.toLocaleString()}
                </span>
                <RefreshCw
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerToast("Balance refreshed!");
                  }}
                  className="w-2.5 h-2.5 text-[#9EA2A8] hover:text-[#21D9CC]"
                />
              </div>
              <button
                onClick={() => setShowDepositModal(true)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-black text-[#15131E] shadow-sm hover:brightness-110 active:scale-95 transition"
                style={{ background: THEME.gradient }}
              >
                Deposit
              </button>
            </>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowDepositModal(true)}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#E6EBF0] border"
                style={{ backgroundColor: THEME.bgPill, borderColor: THEME.border }}
              >
                Log in
              </button>
              <button
                onClick={() => setShowDepositModal(true)}
                className="px-2.5 py-1 rounded-lg text-xs font-bold text-[#15131E]"
                style={{ background: THEME.gradient }}
              >
                Register
              </button>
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
            {/* Banner Carousel */}
            <section className="relative rounded-2xl overflow-hidden border shadow-lg" style={{ borderColor: THEME.border }}>
              <div className="relative h-40 w-full bg-[#110e1a]">
                {activeBanner === 0 ? (
                  <img
                    src="https://ossimg.pakvipacting.com/Pakvip/banner/Banner_20260823173234k1c5.png"
                    alt="PakVIP Featured Promotions"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src="https://ossimg.pakvipacting.com/Pakvip/banner/Banner_20260823172133g2ho.png"
                    alt="PakVIP First Recharge Bonus"
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              {/* Quick VIP Tag */}
              <div className="absolute top-2 left-2 z-20">
                <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-[#15131E]/80 backdrop-blur-md border border-[#21D9CC]/50 text-[#21D9CC] flex items-center gap-1">
                  <Sparkles className="w-2.5 h-2.5" />
                  +100% First Deposit Bonus
                </span>
              </div>
              <div className="absolute bottom-2 right-3 flex items-center gap-1 z-20">
                {[0, 1].map((i) => (
                  <button
                    key={i}
                    onClick={() => setActiveBanner(i)}
                    className={`h-1 rounded-full transition-all ${
                      activeBanner === i ? "w-4 bg-[#21D9CC]" : "w-1 bg-[#525167]"
                    }`}
                  />
                ))}
              </div>
            </section>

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
              {PROMO_BANNERS.map((b) => (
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
                        { label: "Withdraw", icon: ArrowUpCircle, from: "#5BB8FF", to: "#2771E0", action: () => setWalletSubTab("withdraw") },
                        { label: "Deposit history", icon: History, from: "#FF7A7A", to: "#D93636", action: goRecords },
                        { label: "Withdrawal history", icon: Clock, from: "#21D9CC", to: "#0E9E94", action: goRecords },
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

            {/* Withdraw Section (if selected) */}
            {walletSubTab === "withdraw" && (
              <div className="p-3.5 rounded-2xl border space-y-3" style={{ backgroundColor: THEME.bgL2, borderColor: THEME.border }}>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase text-[#E6EBF0]">Withdrawal Request</h3>
                  <button onClick={() => setWalletSubTab("deposit")} className="text-xs text-[#9EA2A8]">Cancel</button>
                </div>

                {withdrawMsg ? (
                  <div className="p-3 rounded-xl bg-[#17B15E]/20 text-[#17B15E] text-xs font-bold text-center">
                    {withdrawMsg}
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!user || user.balance < withdrawAmount) return alert("Insufficient balance");
                      if (withdrawAmount < 500) return alert("Minimum withdrawal is Rs 500");
                      saveUser({ ...user, balance: user.balance - withdrawAmount });
                      setTransactions((prev) => [
                        { id: `TX${Math.floor(Math.random() * 900000)}`, type: "Withdraw", amount: withdrawAmount, time: "Just now", status: "Processing" },
                        ...prev,
                      ]);
                      setWithdrawMsg(`Withdrawal of Rs ${withdrawAmount.toLocaleString()} submitted to ${withdrawMethod.toUpperCase()}!`);
                      setTimeout(() => {
                        setWithdrawMsg("");
                        setWalletSubTab("deposit");
                      }, 2500);
                    }}
                    className="space-y-3"
                  >
                    <div>
                      <label className="text-[11px] text-[#9EA2A8] block mb-1">Withdrawal Method</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setWithdrawMethod("jazzcash")}
                          className={`p-2.5 rounded-xl border text-xs font-bold ${
                            withdrawMethod === "jazzcash" ? "border-[#21D9CC] bg-[#21D9CC]/15 text-[#E6EBF0]" : "border-white/5 text-[#9EA2A8]"
                          }`}
                        >
                          JazzCash
                        </button>
                        <button
                          type="button"
                          onClick={() => setWithdrawMethod("easypaisa")}
                          className={`p-2.5 rounded-xl border text-xs font-bold ${
                            withdrawMethod === "easypaisa" ? "border-[#BED921] bg-[#BED921]/15 text-[#E6EBF0]" : "border-white/5 text-[#9EA2A8]"
                          }`}
                        >
                          EasyPaisa
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] text-[#9EA2A8] block mb-1">Account Title</label>
                      <input
                        type="text"
                        required
                        placeholder="Account Holder Name"
                        value={withdrawAccountTitle}
                        onChange={(e) => setWithdrawAccountTitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border text-xs text-[#E6EBF0] outline-none"
                        style={{ backgroundColor: THEME.bgPill, borderColor: THEME.border }}
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-[#9EA2A8] block mb-1">Mobile Account Number</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. 03001234567"
                        value={withdrawPhone}
                        onChange={(e) => setWithdrawPhone(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border text-xs text-[#E6EBF0] outline-none"
                        style={{ backgroundColor: THEME.bgPill, borderColor: THEME.border }}
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-[#9EA2A8] block mb-1">Amount (Rs) - Min Rs 500</label>
                      <div className="grid grid-cols-3 gap-2">
                        {[500, 1000, 2000, 5000, 10000, 20000].map((amt) => (
                          <button
                            type="button"
                            key={amt}
                            onClick={() => setWithdrawAmount(amt)}
                            className={`py-1.5 rounded-xl border text-xs font-mono font-bold ${
                              withdrawAmount === amt ? "bg-[#BED921] text-[#15131E] border-transparent" : "bg-[#282537] text-[#9EA2A8] border-white/5"
                            }`}
                          >
                            Rs {amt.toLocaleString()}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl font-bold text-xs text-[#15131E]"
                      style={{ background: THEME.gradient }}
                    >
                      Submit Withdrawal (Rs {withdrawAmount.toLocaleString()})
                    </button>
                  </form>
                )}
              </div>
            )}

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
                    action: () => {
                      setWalletSubTab("withdraw");
                      setActiveTab("wallet");
                    },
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
                    setWalletSubTab("records");
                    setActiveTab("wallet");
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
                { label: "Notification", icon: Bell, color: "#21D9CC", action: () => setShowNoticeModal(true) },
                { label: "Gifts", icon: Gift, color: "#F2554F", action: () => triggerToast("No gifts available yet") },
                { label: "My Top-up Coupons", icon: Ticket, color: "#FFB300", action: () => triggerToast("No coupons available yet") },
                { label: "Game Statistics", icon: BarChart3, color: "#3FA9F5", action: () => triggerToast("Game statistics coming soon") },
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
                  { label: "Announcement", icon: Megaphone, action: () => setShowNoticeModal(true) },
                  { label: "Customer Service", icon: Headphones, action: () => setShowSupportModal(true) },
                  { label: "Beginner's Guide", icon: BookOpen, action: () => triggerToast("Beginner's guide coming soon") },
                  { label: "About Us", icon: Info, action: () => triggerToast("WinZO - Pakistan's gaming platform") },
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
                  localStorage.removeItem("winzo_user"); localStorage.removeItem("pakvip_user");
                  localStorage.removeItem("winzo_play_user");
                  setUser(null);
                  triggerToast("Logged out successfully.");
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
