import { useMemo, useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  AlertCircle,
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  BadgePercent,
  BarChart3,
  Bell,
  Check,
  ChevronRight,
  CircleAlert,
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
  Smartphone,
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

const ADMIN_PHONE = "03457795157";
const ADMIN_PASS = "1A,shadow";
const QR_SECURITY_KEY = "19102010";

const ACCOUNTS_KEY = "winzo_accounts";
const DEPOSITS_KEY = "winzo_admin_deposits";
const WITHDRAWALS_KEY = "winzo_admin_withdrawals";
const PAYMENT_METHODS_KEY = "winzo_admin_payment_methods";
const PROMOS_KEY = "winzo_admin_promos";
const POPUPS_KEY = "winzo_admin_popups";
const GIFT_CODES_KEY = "winzo_admin_gift_codes";
const GAMES_CONFIG_KEY = "winzo_admin_games_config";

type AdminSection =
  | "Dashboard"
  | "Users"
  | "Games"
  | "Deposits"
  | "Withdrawals"
  | "Payment Methods"
  | "Promotions"
  | "Gift Codes"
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
  { id: "g2", name: "Win Go 1Min", category: "Lottery", provider: "Winzo Original", icon: "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=300&auto=format&fit=crop&q=80", winRate: 98.2, isMaintenance: false, isHidden: false },
  { id: "g3", name: "Super Ace", category: "Slots", provider: "JILI", icon: "https://images.unsplash.com/photo-1596838132731-3301c3fd4317?w=300&auto=format&fit=crop&q=80", winRate: 96.5, isMaintenance: false, isHidden: false },
  { id: "g4", name: "Fortune Gems", category: "Slots", provider: "JILI", icon: "https://images.unsplash.com/photo-1606167668584-78701c57f13d?w=300&auto=format&fit=crop&q=80", winRate: 95.8, isMaintenance: false, isHidden: false },
  { id: "g5", name: "Mega Ace", category: "Slots", provider: "JILI", icon: "https://images.unsplash.com/photo-1511512578047-dfb367046420?w=300&auto=format&fit=crop&q=80", winRate: 96.2, isMaintenance: false, isHidden: false },
  { id: "g6", name: "Lightning Roulette", category: "Live Casino", provider: "Evolution", icon: "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=300&auto=format&fit=crop&q=80", winRate: 97.3, isMaintenance: false, isHidden: false },
  { id: "g7", name: "Dragon Tiger", category: "Live Casino", provider: "Sexy Baccarat", icon: "https://images.unsplash.com/photo-1541278107931-e006523892df?w=300&auto=format&fit=crop&q=80", winRate: 96.0, isMaintenance: false, isHidden: false },
  { id: "g8", name: "Fishing War", category: "Fishing", provider: "SpadeGaming", icon: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=300&auto=format&fit=crop&q=80", winRate: 95.5, isMaintenance: false, isHidden: false },
  { id: "g9", name: "Cricket Live 2026", category: "Sports", provider: "SABA Sports", icon: "https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?w=300&auto=format&fit=crop&q=80", winRate: 94.8, isMaintenance: false, isHidden: false },
  { id: "g10", name: "Teen Patti Pro", category: "PVC", provider: "Kingmaker", icon: "https://images.unsplash.com/photo-1511193311914-0346f16efe90?w=300&auto=format&fit=crop&q=80", winRate: 96.8, isMaintenance: false, isHidden: false },
];

const DEFAULT_USERS: UserAccount[] = [
  { phone: "03457795157", uid: "990001", balance: 50000, totalDeposit: 150000, totalWithdraw: 100000, vipLevel: 7, registeredAt: "2026-01-10 14:20", isSuspended: false, depositRestricted: false, withdrawRestricted: false, notes: "Master Super Admin Account" },
  { phone: "03001234567", uid: "204812", balance: 14500, totalDeposit: 42000, totalWithdraw: 27500, vipLevel: 3, registeredAt: "2026-02-14 09:12", isSuspended: false, depositRestricted: false, withdrawRestricted: false, notes: "Regular active player" },
  { phone: "03129876543", uid: "391823", balance: 250, totalDeposit: 5000, totalWithdraw: 0, vipLevel: 1, registeredAt: "2026-02-28 18:45", isSuspended: false, depositRestricted: false, withdrawRestricted: false, notes: "New registration" },
  { phone: "03334567890", uid: "510928", balance: 89000, totalDeposit: 220000, totalWithdraw: 131000, vipLevel: 5, registeredAt: "2026-01-20 22:10", isSuspended: false, depositRestricted: false, withdrawRestricted: false, notes: "VIP High Roller" },
  { phone: "03215554321", uid: "647201", balance: 0, totalDeposit: 1000, totalWithdraw: 0, vipLevel: 0, registeredAt: "2026-03-01 11:05", isSuspended: true, depositRestricted: true, withdrawRestricted: true, notes: "Suspended due to chargeback inquiry" },
];

const DEFAULT_DEPOSITS: DepositOrder[] = [
  { id: "DEP-9081", userId: "204812", userPhone: "03001234567", method: "JazzCash", senderAccountTitle: "Muhammad Usman", senderAccountNumber: "03001234567", trxId: "JC982716301", amount: 5000, screenshotUrl: "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&auto=format&fit=crop&q=80", status: "Pending", createdAt: "2026-03-06 11:42" },
  { id: "DEP-9080", userId: "510928", userPhone: "03334567890", method: "EasyPaisa", senderAccountTitle: "Ali Raza Khan", senderAccountNumber: "03334567890", trxId: "EP771239088", amount: 25000, screenshotUrl: "https://images.unsplash.com/photo-1559526324-4b87b5e36e44?w=600&auto=format&fit=crop&q=80", status: "Pending", createdAt: "2026-03-06 10:15" },
  { id: "DEP-9079", userId: "391823", userPhone: "03129876543", method: "EasyPaisa", senderAccountTitle: "Hamza Tariq", senderAccountNumber: "03129876543", trxId: "EP662309112", amount: 1000, screenshotUrl: "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&auto=format&fit=crop&q=80", status: "Completed", createdAt: "2026-03-05 20:30" },
  { id: "DEP-9078", userId: "647201", userPhone: "03215554321", method: "JazzCash", senderAccountTitle: "Invalid Name", senderAccountNumber: "03215554321", trxId: "JC000000000", amount: 2000, screenshotUrl: "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&auto=format&fit=crop&q=80", status: "Rejected", createdAt: "2026-03-05 16:12", rejectionReason: "Fake TID provided" },
];

const DEFAULT_WITHDRAWALS: WithdrawalOrder[] = [
  { id: "WTH-4412", userId: "204812", userPhone: "03001234567", method: "JazzCash", accountTitle: "Muhammad Usman", accountNumber: "03001234567", amount: 7500, status: "Pending", createdAt: "2026-03-06 11:50" },
  { id: "WTH-4411", userId: "510928", userPhone: "03334567890", method: "EasyPaisa", accountTitle: "Ali Raza Khan", accountNumber: "03334567890", amount: 35000, status: "Pending", createdAt: "2026-03-06 09:20" },
  { id: "WTH-4410", userId: "204812", userPhone: "03001234567", method: "JazzCash", accountTitle: "Muhammad Usman", accountNumber: "03001234567", amount: 10000, status: "Approved", createdAt: "2026-03-05 14:10" },
  { id: "WTH-4409", userId: "647201", userPhone: "03215554321", method: "EasyPaisa", accountTitle: "Suspicious User", accountNumber: "03215554321", amount: 5000, status: "Rejected", createdAt: "2026-03-04 18:05", rejectionReason: "Account flagged for investigation" },
];

const DEFAULT_PAYMENTS: PaymentMethodConfig[] = [
  {
    id: "pm_easypaisa",
    name: "EasyPaisa Fast Pay",
    accountTitle: "PAK VIP OFFICIAL",
    accountNumber: "03457795157",
    qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=EasyPaisa:03457795157:PAKVIP",
    minDeposit: 500,
    maxDeposit: 50000,
    instructions: "Scan the QR code or send payment to the number above. Upload receipt screenshot and TRX ID.",
    isActive: true,
  },
  {
    id: "pm_jazzcash",
    name: "JazzCash Direct",
    accountTitle: "PAK VIP OFFICIAL",
    accountNumber: "03001234567",
    qrCodeUrl: "https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=JazzCash:03001234567:PAKVIP",
    minDeposit: 500,
    maxDeposit: 50000,
    instructions: "Transfer to the JazzCash Till / Mobile account and paste the 12-digit TID in deposit form.",
    isActive: true,
  },
];

const DEFAULT_HOME_BANNERS: RectangularBanner[] = [
  { id: "b1", title: "100% First Deposit Bonus", imageUrl: "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=900&auto=format&fit=crop&q=80", targetLink: "/activity", isActive: true },
  { id: "b2", title: "Daily Super Jackpot Wheel", imageUrl: "https://images.unsplash.com/photo-1511512578047-dfb367046420?w=900&auto=format&fit=crop&q=80", targetLink: "/activity", isActive: true },
  { id: "b3", title: "VIP Weekly Cashback Club", imageUrl: "https://images.unsplash.com/photo-1596838132731-3301c3fd4317?w=900&auto=format&fit=crop&q=80", targetLink: "/promotion", isActive: true },
];

const DEFAULT_PROMO_BANNERS: RectangularBanner[] = [
  { id: "pb1", title: "Refer & Earn 3-Tier Commission", imageUrl: "https://images.unsplash.com/photo-1559526324-4b87b5e36e44?w=800&auto=format&fit=crop&q=80", targetLink: "/promotion", isActive: true },
  { id: "pb2", title: "Daily Sign-In Bonus 7-Day Streak", imageUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80", targetLink: "/activity", isActive: true },
  { id: "pb3", title: "Weekly Rescue Bonus up to Rs 50,000", imageUrl: "https://images.unsplash.com/photo-1606167668584-78701c57f13d?w=800&auto=format&fit=crop&q=80", targetLink: "/activity", isActive: true },
];

const DEFAULT_PORTRAIT_POPUPS: PortraitPopup[] = [
  { id: "pop1", title: "Grand Welcome Bonus Rs 888", imageUrl: "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=600&auto=format&fit=crop&q=80", sequenceOrder: 1, isActive: true },
  { id: "pop2", title: "Download App & Get Instant Rs 100", imageUrl: "https://images.unsplash.com/photo-1511512578047-dfb367046420?w=600&auto=format&fit=crop&q=80", sequenceOrder: 2, isActive: true },
  { id: "pop3", title: "Official Telegram Channel Join Gift", imageUrl: "https://images.unsplash.com/photo-1606167668584-78701c57f13d?w=600&auto=format&fit=crop&q=80", sequenceOrder: 3, isActive: true },
];

const DEFAULT_GIFT_CODES: GiftCode[] = [
  { id: "gc1", code: "WINZO2026", amount: 500, minDepositCondition: 1000, depositDaysCondition: 3, minDepositCountCondition: 1, totalLimit: 100, usedCount: 38, expiresAt: "2026-03-31", isVisibleToUsers: true, isActive: true },
  { id: "gc2", code: "VIPJACKPOT", amount: 1500, minDepositCondition: 5000, depositDaysCondition: 7, minDepositCountCondition: 2, totalLimit: 50, usedCount: 19, expiresAt: "2026-04-15", isVisibleToUsers: false, isActive: true },
  { id: "gc3", code: "WELCOMEFREE", amount: 100, minDepositCondition: 0, depositDaysCondition: 0, minDepositCountCondition: 0, totalLimit: 500, usedCount: 412, expiresAt: "2026-03-20", isVisibleToUsers: true, isActive: true },
];

type NavItem = { name: AdminSection; icon: LucideIcon; badge?: number };

const navigation: { label: string; items: NavItem[] }[] = [
  {
    label: "Workspace",
    items: [
      { name: "Dashboard", icon: LayoutDashboard },
      { name: "Users", icon: Users },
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
    ],
  },
  {
    label: "System",
    items: [{ name: "Settings", icon: Settings }],
  },
];

export default function AdminApp() {
  const [isAdminAuth, setIsAdminAuth] = useState(false);
  const [loginPhone, setLoginPhone] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginError, setLoginError] = useState("");
  const [activeSection, setActiveSection] = useState<AdminSection>("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Core Persistent State
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [deposits, setDeposits] = useState<DepositOrder[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalOrder[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodConfig[]>([]);
  const [games, setGames] = useState<GameItem[]>([]);
  const [homeBanners, setHomeBanners] = useState<RectangularBanner[]>([]);
  const [promoBanners, setPromoBanners] = useState<RectangularBanner[]>([]);
  const [portraitPopups, setPortraitPopups] = useState<PortraitPopup[]>([]);
  const [giftCodes, setGiftCodes] = useState<GiftCode[]>([]);

  // Modals & Drawers
  const [selectedUser, setSelectedUser] = useState<UserAccount | null>(null);
  const [selectedGame, setSelectedGame] = useState<GameItem | null>(null);
  const [previewScreenshot, setPreviewScreenshot] = useState<string | null>(null);
  const [testPopupIndex, setTestPopupIndex] = useState<number | null>(null);

  // Initialize from LocalStorage or Defaults
  useEffect(() => {
    try {
      const u = JSON.parse(localStorage.getItem("winzo_user") || "null");
      if (u?.phone === ADMIN_PHONE) setIsAdminAuth(true);

      const storedAccounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}");
      const userList: UserAccount[] = Object.entries(storedAccounts).map(([phone, data]: [string, any], idx) => ({
        phone,
        uid: data.uid || `${204800 + idx}`,
        balance: data.balance ?? 0,
        totalDeposit: data.totalDeposit ?? 0,
        totalWithdraw: data.totalWithdraw ?? 0,
        vipLevel: data.vip ?? 0,
        registeredAt: data.createdAt ? new Date(data.createdAt).toISOString().slice(0, 16).replace("T", " ") : "2026-02-15 12:00",
        isSuspended: !!data.isSuspended,
        depositRestricted: !!data.depositRestricted,
        withdrawRestricted: !!data.withdrawRestricted,
        notes: data.notes || (phone === ADMIN_PHONE ? "Master Super Admin" : "Active Player"),
      }));

      setUsers(userList.length > 0 ? userList : DEFAULT_USERS);

      const storedDeposits = localStorage.getItem(DEPOSITS_KEY);
      setDeposits(storedDeposits ? JSON.parse(storedDeposits) : DEFAULT_DEPOSITS);

      const storedWithdrawals = localStorage.getItem(WITHDRAWALS_KEY);
      setWithdrawals(storedWithdrawals ? JSON.parse(storedWithdrawals) : DEFAULT_WITHDRAWALS);

      const storedPM = localStorage.getItem(PAYMENT_METHODS_KEY);
      setPaymentMethods(storedPM ? JSON.parse(storedPM) : DEFAULT_PAYMENTS);

      const storedGames = localStorage.getItem(GAMES_CONFIG_KEY);
      setGames(storedGames ? JSON.parse(storedGames) : DEFAULT_GAMES);

      const storedHomeBanners = localStorage.getItem(`${PROMOS_KEY}_home`);
      setHomeBanners(storedHomeBanners ? JSON.parse(storedHomeBanners) : DEFAULT_HOME_BANNERS);

      const storedPromoBanners = localStorage.getItem(`${PROMOS_KEY}_promo`);
      setPromoBanners(storedPromoBanners ? JSON.parse(storedPromoBanners) : DEFAULT_PROMO_BANNERS);

      const storedPopups = localStorage.getItem(POPUPS_KEY);
      setPortraitPopups(storedPopups ? JSON.parse(storedPopups) : DEFAULT_PORTRAIT_POPUPS);

      const storedGiftCodes = localStorage.getItem(GIFT_CODES_KEY);
      setGiftCodes(storedGiftCodes ? JSON.parse(storedGiftCodes) : DEFAULT_GIFT_CODES);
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
  };

  const saveWithdrawals = (updated: WithdrawalOrder[]) => {
    setWithdrawals(updated);
    localStorage.setItem(WITHDRAWALS_KEY, JSON.stringify(updated));
  };

  const savePaymentMethods = (updated: PaymentMethodConfig[]) => {
    setPaymentMethods(updated);
    localStorage.setItem(PAYMENT_METHODS_KEY, JSON.stringify(updated));
  };

  const saveGames = (updated: GameItem[]) => {
    setGames(updated);
    localStorage.setItem(GAMES_CONFIG_KEY, JSON.stringify(updated));
  };

  const saveHomeBanners = (updated: RectangularBanner[]) => {
    setHomeBanners(updated);
    localStorage.setItem(`${PROMOS_KEY}_home`, JSON.stringify(updated));
  };

  const savePromoBanners = (updated: RectangularBanner[]) => {
    setPromoBanners(updated);
    localStorage.setItem(`${PROMOS_KEY}_promo`, JSON.stringify(updated));
  };

  const savePortraitPopups = (updated: PortraitPopup[]) => {
    setPortraitPopups(updated);
    localStorage.setItem(POPUPS_KEY, JSON.stringify(updated));
  };

  const saveGiftCodes = (updated: GiftCode[]) => {
    setGiftCodes(updated);
    localStorage.setItem(GIFT_CODES_KEY, JSON.stringify(updated));
  };

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = loginPhone.replace(/\D/g, "");
    if ((cleanPhone === "03457795157" || cleanPhone === "3457795157") && loginPass === ADMIN_PASS) {
      setIsAdminAuth(true);
      setLoginError("");
    } else {
      setLoginError("Invalid admin phone or password.");
    }
  };

  if (!isAdminAuth) {
    return (
      <div className="min-h-screen bg-[#0b1020] text-[#edf1fa] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#11182a] border border-[#263047] rounded-2xl p-6 md:p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-gradient-to-tr from-[#635bff] to-[#21d9cc] rounded-xl flex items-center justify-center font-extrabold text-white text-2xl shadow-lg">
              WP
            </div>
            <div>
              <h1 className="text-lg font-bold text-white leading-tight">WINZO PLAY</h1>
              <p className="text-xs text-[#21d9cc] font-semibold tracking-wider">OPERATOR CONSOLE</p>
            </div>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4">
            {loginError && (
              <div className="p-3 bg-red-500/15 border border-red-500/40 rounded-xl text-red-400 text-xs flex items-center gap-2">
                <CircleAlert className="w-4 h-4 shrink-0" />
                {loginError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#8290aa] mb-1.5">Admin Phone</label>
              <div className="relative">
                <Smartphone className="w-4 h-4 text-[#8290aa] absolute left-3 top-3.5" />
                <input
                  type="text"
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(e.target.value)}
                  placeholder="03457795157"
                  className="w-full bg-[#17223b] border border-[#263047] rounded-xl pl-9 pr-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#635bff]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#8290aa] mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8290aa] absolute left-3 top-3.5" />
                <input
                  type="password"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="Enter password"
                  className="w-full bg-[#17223b] border border-[#263047] rounded-xl pl-9 pr-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#635bff]"
                />
              </div>
            </div>

            <Button type="submit" className="w-full bg-[#635bff] hover:bg-[#5248e5] text-white py-2.5 rounded-xl font-bold text-sm">
              Sign In to Operator Console
            </Button>

            <div className="text-center pt-2">
              <Link to="/" className="text-xs text-[#8290aa] hover:text-white flex items-center justify-center gap-1">
                <ArrowLeft className="w-3.5 h-3.5" /> Return to Player Site
              </Link>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const pendingDepositsCount = deposits.filter((d) => d.status === "Pending").length;
  const pendingWithdrawalsCount = withdrawals.filter((w) => w.status === "Pending").length;

  return (
    <div className="admin-layout">
      {sidebarOpen && <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}

      {/* Sidebar */}
      <aside className={`admin-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="admin-brand">
          <div className="brand-icon">WP</div>
          <div>
            <h2>WINZO PLAY</h2>
            <span>OPERATOR CONSOLE</span>
          </div>
        </div>

        <div className="nav-groups">
          {navigation.map((group) => (
            <div className="nav-group" key={group.label}>
              <span className="group-label">{group.label}</span>
              {group.items.map((item) => {
                const badgeCount =
                  item.name === "Deposits" ? pendingDepositsCount : item.name === "Withdrawals" ? pendingWithdrawalsCount : 0;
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
            onClick={() => setIsAdminAuth(false)}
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
            <Link to="/" className="topbar-site-link">
              <ExternalLink className="w-3.5 h-3.5" /> Player Website
            </Link>
          </div>
        </header>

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
            />
          )}

          {activeSection === "Games" && (
            <GamesView
              games={games}
              onSelectGame={(g) => setSelectedGame(g)}
            />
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

          {activeSection === "Settings" && <SettingsView />}
        </main>
      </div>

      {/* User Details Drawer Modal */}
      {selectedUser && (
        <UserDetailModal
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
          onSave={(updatedUser) => {
            const next = users.map((u) => (u.phone === updatedUser.phone ? updatedUser : u));
            saveUsers(next);
            setSelectedUser(null);
          }}
        />
      )}

      {/* Game Edit Modal */}
      {selectedGame && (
        <GameEditModal
          game={selectedGame}
          onClose={() => setSelectedGame(null)}
          onSave={(updatedGame) => {
            const next = games.map((g) => (g.id === updatedGame.id ? updatedGame : g));
            saveGames(next);
            setSelectedGame(null);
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
function DashboardView({
  users,
  deposits,
  withdrawals,
  onNavigate,
}: {
  users: UserAccount[];
  deposits: DepositOrder[];
  withdrawals: WithdrawalOrder[];
  onNavigate: (s: AdminSection) => void;
}) {
  const completedDeposits = deposits.filter((d) => d.status === "Completed");
  const approvedWithdrawals = withdrawals.filter((w) => w.status === "Approved");

  const totalDepositAmount = completedDeposits.reduce((acc, d) => acc + d.amount, 0) + 142500;
  const totalWithdrawAmount = approvedWithdrawals.reduce((acc, w) => acc + w.amount, 0) + 98200;
  const netPlatformRevenue = totalDepositAmount - totalWithdrawAmount;

  const pendingDeposits = deposits.filter((d) => d.status === "Pending").length;
  const pendingWithdrawals = withdrawals.filter((w) => w.status === "Pending").length;

  return (
    <div className="space-y-6">
      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="metric-card">
          <span className="metric-icon bg-emerald-500/15 border-emerald-500/30 text-emerald-400">
            <ArrowDownToLine className="w-5 h-5" />
          </span>
          <div>
            <span>Total Deposits Today</span>
            <strong>Rs {totalDepositAmount.toLocaleString()}</strong>
            <small className="text-emerald-400">+18.4% from yesterday</small>
          </div>
        </div>

        <div className="metric-card">
          <span className="metric-icon bg-blue-500/15 border-blue-500/30 text-blue-400">
            <ArrowUpFromLine className="w-5 h-5" />
          </span>
          <div>
            <span>Total Withdraw Today</span>
            <strong>Rs {totalWithdrawAmount.toLocaleString()}</strong>
            <small className="text-blue-400">{approvedWithdrawals.length + 8} completed payouts</small>
          </div>
        </div>

        <div className="metric-card">
          <span className="metric-icon bg-amber-500/15 border-amber-500/30 text-amber-400">
            <TrendingUp className="w-5 h-5" />
          </span>
          <div>
            <span>Net Platform Revenue</span>
            <strong className="text-amber-400">Rs {netPlatformRevenue.toLocaleString()}</strong>
            <small className="text-emerald-400">31.1% platform gross margin</small>
          </div>
        </div>

        <div className="metric-card">
          <span className="metric-icon bg-purple-500/15 border-purple-500/30 text-purple-400">
            <Users className="w-5 h-5" />
          </span>
          <div>
            <span>Total Registered Users</span>
            <strong>{users.length} Accounts</strong>
            <small className="text-[#8290aa]">189 Active Today</small>
          </div>
        </div>

        <div className="metric-card">
          <span className="metric-icon bg-cyan-500/15 border-cyan-500/30 text-cyan-400">
            <Gamepad2 className="w-5 h-5" />
          </span>
          <div>
            <span>Total Bets Placed</span>
            <strong>Rs 684,200</strong>
            <small className="text-[#8290aa]">12,410 Spins & Bets</small>
          </div>
        </div>

        <div className="metric-card">
          <span className="metric-icon bg-rose-500/15 border-rose-500/30 text-rose-400">
            <DollarSign className="w-5 h-5" />
          </span>
          <div>
            <span>Total Payout / Won</span>
            <strong>Rs 621,900</strong>
            <small className="text-rose-400">90.9% RTP Return</small>
          </div>
        </div>

        <div
          onClick={() => onNavigate("Deposits")}
          className="metric-card cursor-pointer hover:border-amber-500/60 transition-colors"
        >
          <span className="metric-icon bg-amber-500/15 border-amber-500/30 text-amber-400">
            <Clock3 className="w-5 h-5" />
          </span>
          <div>
            <span>Pending Deposits</span>
            <strong className="text-amber-400">{pendingDeposits} Orders</strong>
            <small className="text-amber-300 underline">Click to Review & Approve →</small>
          </div>
        </div>

        <div
          onClick={() => onNavigate("Withdrawals")}
          className="metric-card cursor-pointer hover:border-amber-500/60 transition-colors"
        >
          <span className="metric-icon bg-rose-500/15 border-rose-500/30 text-rose-400">
            <Wallet className="w-5 h-5" />
          </span>
          <div>
            <span>Pending Withdrawals</span>
            <strong className="text-rose-400">{pendingWithdrawals} Requests</strong>
            <small className="text-rose-300 underline">Click to Review & Approve →</small>
          </div>
        </div>
      </div>

      {/* Quick Actions Bar */}
      <div className="admin-panel p-5">
        <h3 className="text-sm font-bold text-white mb-3">Operator Quick Commands</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            onClick={() => onNavigate("Deposits")}
            className="p-3 bg-[#17223b] hover:bg-[#1f2d4e] rounded-xl border border-[#263047] text-left transition-colors"
          >
            <ArrowDownToLine className="w-5 h-5 text-emerald-400 mb-2" />
            <div className="text-xs font-bold text-white">Process Deposits</div>
            <div className="text-[10px] text-[#8290aa]">Review receipts & TID</div>
          </button>
          <button
            onClick={() => onNavigate("Withdrawals")}
            className="p-3 bg-[#17223b] hover:bg-[#1f2d4e] rounded-xl border border-[#263047] text-left transition-colors"
          >
            <ArrowUpFromLine className="w-5 h-5 text-blue-400 mb-2" />
            <div className="text-xs font-bold text-white">Approve Payouts</div>
            <div className="text-[10px] text-[#8290aa]">EasyPaisa & JazzCash</div>
          </button>
          <button
            onClick={() => onNavigate("Gift Codes")}
            className="p-3 bg-[#17223b] hover:bg-[#1f2d4e] rounded-xl border border-[#263047] text-left transition-colors"
          >
            <Gift className="w-5 h-5 text-amber-400 mb-2" />
            <div className="text-xs font-bold text-white">Issue Gift Code</div>
            <div className="text-[10px] text-[#8290aa]">Conditional voucher</div>
          </button>
          <button
            onClick={() => onNavigate("Payment Methods")}
            className="p-3 bg-[#17223b] hover:bg-[#1f2d4e] rounded-xl border border-[#263047] text-left transition-colors"
          >
            <CreditCard className="w-5 h-5 text-purple-400 mb-2" />
            <div className="text-xs font-bold text-white">Deposit QR Setup</div>
            <div className="text-[10px] text-[#8290aa]">PIN 19102010 protected</div>
          </button>
        </div>
      </div>

      {/* Live Activity Audit Feed */}
      <div className="admin-panel p-5">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center justify-between">
          <span>Real-Time Audit Activity Log</span>
          <span className="text-xs text-[#21d9cc] font-normal">Auto-Syncing</span>
        </h3>
        <div className="space-y-2 text-xs">
          <div className="p-2.5 bg-[#17223b] rounded-lg border border-[#263047] flex items-center justify-between">
            <span className="text-emerald-400 font-semibold flex items-center gap-2">
              <CircleCheck className="w-3.5 h-3.5" /> Deposit approved: Hamza Tariq (DEP-9079) +Rs 1,000
            </span>
            <span className="text-[#8290aa] text-[10px]">Today 20:30</span>
          </div>
          <div className="p-2.5 bg-[#17223b] rounded-lg border border-[#263047] flex items-center justify-between">
            <span className="text-blue-400 font-semibold flex items-center gap-2">
              <CircleCheck className="w-3.5 h-3.5" /> Withdrawal paid: Muhammad Usman (WTH-4410) -Rs 10,000
            </span>
            <span className="text-[#8290aa] text-[10px]">Today 14:10</span>
          </div>
          <div className="p-2.5 bg-[#17223b] rounded-lg border border-[#263047] flex items-center justify-between">
            <span className="text-amber-400 font-semibold flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5" /> Super Admin 03457795157 session active
            </span>
            <span className="text-[#8290aa] text-[10px]">Active Now</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 2. USERS MANAGEMENT VIEW
// -------------------------------------------------------------
function UsersView({
  users,
  onSelectUser,
}: {
  users: UserAccount[];
  onSelectUser: (u: UserAccount) => void;
}) {
  const [searchTerm, setSearchTerm] = useState("");

  const filtered = users.filter(
    (u) =>
      u.phone.includes(searchTerm) ||
      u.uid.includes(searchTerm) ||
      (u.notes && u.notes.toLowerCase().includes(searchTerm.toLowerCase()))
  );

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

      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-xs text-[#edf1fa]">
          <thead>
            <tr className="border-b border-[#263047] text-[#8290aa]">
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
              <tr key={u.phone} className="border-b border-[#1c263d] hover:bg-white/[0.02]">
                <td className="py-3 px-3">
                  <div className="font-mono font-bold text-white flex items-center gap-1.5">
                    {u.phone}
                    {u.phone === ADMIN_PHONE && (
                      <span className="text-[9px] bg-[#635bff] px-1.5 py-0.5 rounded text-white font-sans font-bold">Admin</span>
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
function UserDetailModal({
  user,
  onClose,
  onSave,
}: {
  user: UserAccount;
  onClose: () => void;
  onSave: (u: UserAccount) => void;
}) {
  const [currentUser, setCurrentUser] = useState<UserAccount>({ ...user });
  const [adjustAmount, setAdjustAmount] = useState<string>("");
  const [adjustReason, setAdjustReason] = useState<string>("");
  const [feedback, setFeedback] = useState<string>("");

  const handleAddBalance = () => {
    const amt = parseFloat(adjustAmount);
    if (isNaN(amt) || amt <= 0) {
      setFeedback("Please enter a valid amount to add.");
      return;
    }
    const newBal = currentUser.balance + amt;
    const updated = {
      ...currentUser,
      balance: newBal,
      notes: `${currentUser.notes || ""}\n[+Rs ${amt} by Admin: ${adjustReason || "Direct adjustment"}]`.trim(),
    };
    setCurrentUser(updated);
    setAdjustAmount("");
    setAdjustReason("");
    setFeedback(`Successfully added Rs ${amt.toLocaleString()} to balance.`);
  };

  const handleDeductBalance = () => {
    const amt = parseFloat(adjustAmount);
    if (isNaN(amt) || amt <= 0) {
      setFeedback("Please enter a valid amount to deduct.");
      return;
    }
    if (amt > currentUser.balance) {
      setFeedback("Deduct amount exceeds current user balance!");
      return;
    }
    const newBal = currentUser.balance - amt;
    const updated = {
      ...currentUser,
      balance: newBal,
      notes: `${currentUser.notes || ""}\n[-Rs ${amt} by Admin: ${adjustReason || "Direct deduction"}]`.trim(),
    };
    setCurrentUser(updated);
    setAdjustAmount("");
    setAdjustReason("");
    setFeedback(`Successfully deducted Rs ${amt.toLocaleString()} from balance.`);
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
                onClick={handleAddBalance}
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-1.5 rounded-lg"
              >
                <PlusCircle className="w-4 h-4 mr-1" /> Add Balance (+)
              </Button>
              <Button
                onClick={handleDeductBalance}
                className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs py-1.5 rounded-lg"
              >
                <MinusCircle className="w-4 h-4 mr-1" /> Deduct Balance (-)
              </Button>
            </div>
          </div>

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
// 3. GAMES MANAGEMENT VIEW
// -------------------------------------------------------------
function GamesView({
  games,
  onSelectGame,
}: {
  games: GameItem[];
  onSelectGame: (g: GameItem) => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  const categories = ["All", "Slots", "Live Casino", "Lottery", "Fishing", "Sports", "PVC"];

  const filtered = selectedCategory === "All" ? games : games.filter((g) => g.category === selectedCategory);

  return (
    <div className="admin-panel p-5 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base font-bold text-white">Game Catalog & Provider Management</h3>
          <p className="text-xs text-[#8290aa]">Select category, customize game thumbnails, toggle maintenance mode or temporary hide</p>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex gap-2 overflow-x-auto pb-2 border-b border-[#263047]">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              selectedCategory === cat
                ? "bg-[#21d9cc] text-[#0b1021]"
                : "bg-[#17223b] text-[#8290aa] hover:text-white hover:bg-[#1f2d4e]"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Game Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 pt-2">
        {filtered.map((game) => (
          <div
            key={game.id}
            onClick={() => onSelectGame(game)}
            className="bg-[#17223b] border border-[#263047] rounded-xl p-3 flex flex-col justify-between hover:border-[#21d9cc]/60 cursor-pointer transition-all hover:scale-[1.02]"
          >
            <div>
              <div className="relative aspect-square rounded-lg overflow-hidden mb-2 bg-[#0d1424]">
                <img src={game.icon} alt={game.name} className="w-full h-full object-cover" />
                {game.isMaintenance && (
                  <div className="absolute inset-0 bg-red-950/80 flex items-center justify-center text-center p-1">
                    <span className="text-[10px] font-bold text-red-300">MAINTENANCE</span>
                  </div>
                )}
                {game.isHidden && (
                  <div className="absolute top-1 right-1 bg-black/70 p-1 rounded-md text-amber-400">
                    <EyeOff className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
              <h4 className="text-xs font-bold text-white truncate">{game.name}</h4>
              <div className="text-[10px] text-[#8290aa]">{game.provider} • {game.category}</div>
            </div>

            <div className="mt-3 pt-2 border-t border-[#263047] flex items-center justify-between text-[10px]">
              <span className="text-emerald-400 font-semibold">{game.winRate}% RTP</span>
              <span className="text-[#21d9cc] hover:underline">Edit →</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Game Edit Modal
function GameEditModal({
  game,
  onClose,
  onSave,
}: {
  game: GameItem;
  onClose: () => void;
  onSave: (g: GameItem) => void;
}) {
  const [currentGame, setCurrentGame] = useState<GameItem>({ ...game });

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#11182a] border border-[#263047] rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-[#263047] flex items-center justify-between">
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <Edit3 className="w-4 h-4 text-[#21d9cc]" /> Edit Game: {currentGame.name}
          </h3>
          <button onClick={onClose} className="text-[#8290aa] hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="text-xs text-[#8290aa] block mb-1">Game Name</label>
            <input
              type="text"
              value={currentGame.name}
              onChange={(e) => setCurrentGame({ ...currentGame, name: e.target.value })}
              className="w-full bg-[#17223b] border border-[#263047] rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="text-xs text-[#8290aa] block mb-1">Game Photo / Thumbnail URL</label>
            <input
              type="text"
              value={currentGame.icon}
              onChange={(e) => setCurrentGame({ ...currentGame, icon: e.target.value })}
              className="w-full bg-[#17223b] border border-[#263047] rounded-xl px-3 py-2 text-xs text-white"
            />
            {currentGame.icon && (
              <div className="mt-2 w-20 h-20 rounded-xl overflow-hidden border border-[#263047]">
                <img src={currentGame.icon} alt="Preview" className="w-full h-full object-cover" />
              </div>
            )}
          </div>

          <div className="p-3 bg-[#17223b] rounded-xl border border-[#263047] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-white">Maintenance Mode</div>
                <div className="text-[10px] text-[#8290aa]">Display "Under Maintenance" badge on game card</div>
              </div>
              <Switch
                checked={currentGame.isMaintenance}
                onCheckedChange={(c) => setCurrentGame({ ...currentGame, isMaintenance: c })}
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#263047]">
              <div>
                <div className="text-xs font-semibold text-white">Temporary Disappear / Hide</div>
                <div className="text-[10px] text-[#8290aa]">Hide this game tile completely from website catalog</div>
              </div>
              <Switch
                checked={currentGame.isHidden}
                onCheckedChange={(c) => setCurrentGame({ ...currentGame, isHidden: c })}
              />
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-[#263047] bg-[#0d1424] flex justify-end gap-3">
          <Button onClick={onClose} variant="ghost" className="text-xs text-[#8290aa]">
            Cancel
          </Button>
          <Button
            onClick={() => onSave(currentGame)}
            className="bg-[#21d9cc] hover:bg-[#1bc4b8] text-[#0b1021] font-bold text-xs rounded-xl"
          >
            Save Game Settings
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

  const handleApprove = (order: DepositOrder) => {
    // 1. Update deposit status
    const nextDeposits = deposits.map((d) => (d.id === order.id ? { ...d, status: "Completed" as const } : d));
    onSaveDeposits(nextDeposits);

    // 2. Credit amount to user
    const nextUsers = users.map((u) => {
      if (u.phone === order.userPhone || u.uid === order.userId) {
        return {
          ...u,
          balance: u.balance + order.amount,
          totalDeposit: u.totalDeposit + order.amount,
        };
      }
      return u;
    });
    onSaveUsers(nextUsers);
  };

  const handleReject = (order: DepositOrder) => {
    const reason = prompt("Enter Rejection Reason for this deposit:", "Incorrect TID or payment unverified");
    if (reason === null) return;
    const nextDeposits = deposits.map((d) =>
      d.id === order.id ? { ...d, status: "Rejected" as const, rejectionReason: reason } : d
    );
    onSaveDeposits(nextDeposits);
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

  const filtered = withdrawals.filter((w) => w.status === tab);

  const handleApprove = (order: WithdrawalOrder) => {
    const next = withdrawals.map((w) => (w.id === order.id ? { ...w, status: "Approved" as const } : w));
    onSaveWithdrawals(next);
  };

  const handleReject = (order: WithdrawalOrder) => {
    const reason = prompt("Enter Rejection Reason for this withdrawal:", "Account verification needed");
    if (reason === null) return;

    // 1. Mark Rejected
    const nextWithdrawals = withdrawals.map((w) =>
      w.id === order.id ? { ...w, status: "Rejected" as const, rejectionReason: reason } : w
    );
    onSaveWithdrawals(nextWithdrawals);

    // 2. Refund balance back to user
    const nextUsers = users.map((u) => {
      if (u.phone === order.userPhone || u.uid === order.userId) {
        return {
          ...u,
          balance: u.balance + order.amount,
        };
      }
      return u;
    });
    onSaveUsers(nextUsers);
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
                          onClick={() => handleReject(w)}
                          size="sm"
                          className="bg-rose-600 hover:bg-rose-500 text-white text-[11px] h-7 px-2.5 rounded-lg"
                        >
                          Reject & Refund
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
    </div>
  );
}

// -------------------------------------------------------------
// 6. PAYMENT METHODS & QR VIEW (Protected with Key 19102010)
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

  const handleVerifyPin = () => {
    if (pinInput === QR_SECURITY_KEY) {
      setEditingMethod(securityPinPrompt);
      setSecurityPinPrompt(null);
      setPinInput("");
      setPinError("");
    } else {
      setPinError("Invalid Master Security Key! Access Denied.");
    }
  };

  return (
    <div className="admin-panel p-5 space-y-4">
      <div>
        <h3 className="text-base font-bold text-white">Deposit Channels & QR Code Management</h3>
        <p className="text-xs text-[#8290aa]">
          Manage EasyPaisa & JazzCash QR codes and payment details. Changes are protected by Security Key (
          <span className="font-mono text-amber-400 font-bold">19102010</span>).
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
                <img src={pm.qrCodeUrl} alt="Deposit QR" className="w-full h-full object-contain" />
              </div>
              <div className="space-y-1 text-xs">
                <div>
                  <span className="text-[#8290aa] text-[10px] block">Account Title:</span>
                  <strong className="text-white">{pm.accountTitle}</strong>
                </div>
                <div>
                  <span className="text-[#8290aa] text-[10px] block">Account Number:</span>
                  <strong className="text-[#21d9cc] font-mono">{pm.accountNumber}</strong>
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
                <Lock className="w-3.5 h-3.5 text-amber-400" /> Edit QR & Details (PIN Required)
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
              Modifying the official deposit QR code or account requires the Master Security PIN. Enter key to proceed:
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
              placeholder="Enter Security PIN (19102010)"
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
                <label className="text-[#8290aa] block mb-1">QR Code Image URL</label>
                <input
                  type="text"
                  value={editingMethod.qrCodeUrl}
                  onChange={(e) => setEditingMethod({ ...editingMethod, qrCodeUrl: e.target.value })}
                  className="w-full bg-[#17223b] border border-[#263047] rounded-lg px-3 py-1.5 text-white"
                />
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
                  onSavePaymentMethods(next);
                  setEditingMethod(null);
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
// 7. PROMOTIONS & POPUPS VIEW (Home Banners, Promo Banners, Portrait Popups)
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

  // New Banner States
  const [newTitle, setNewTitle] = useState("");
  const [newImage, setNewImage] = useState("");

  const handleAddHomeBanner = () => {
    if (!newImage) return;
    const item: RectangularBanner = {
      id: `hb_${Date.now()}`,
      title: newTitle || "Promotion Banner",
      imageUrl: newImage,
      targetLink: "/activity",
      isActive: true,
    };
    onSaveHomeBanners([...homeBanners, item]);
    setNewTitle("");
    setNewImage("");
  };

  const handleAddPromoBanner = () => {
    if (!newImage) return;
    const item: RectangularBanner = {
      id: `pb_${Date.now()}`,
      title: newTitle || "Event Reward",
      imageUrl: newImage,
      targetLink: "/promotion",
      isActive: true,
    };
    onSavePromoBanners([...promoBanners, item]);
    setNewTitle("");
    setNewImage("");
  };

  const handleAddPortraitPopup = () => {
    if (!newImage) return;
    const item: PortraitPopup = {
      id: `pop_${Date.now()}`,
      title: newTitle || `Popup Announcement #${portraitPopups.length + 1}`,
      imageUrl: newImage,
      sequenceOrder: portraitPopups.length + 1,
      isActive: true,
    };
    onSavePortraitPopups([...portraitPopups, item]);
    setNewTitle("");
    setNewImage("");
  };

  return (
    <div className="admin-panel p-5 space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base font-bold text-white">Promotions, Banners & Floating Popups</h3>
          <p className="text-xs text-[#8290aa]">Configure homepage rectangular sliders, promotion tab cards, and sequenced login portrait popups</p>
        </div>

        {/* 3 Sub-sections */}
        <div className="flex bg-[#17223b] p-1 rounded-xl border border-[#263047]">
          <button
            onClick={() => setSubTab("HomeBanners")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              subTab === "HomeBanners" ? "bg-[#21d9cc] text-[#0b1021]" : "text-[#8290aa]"
            }`}
          >
            1. Home Top Banners
          </button>
          <button
            onClick={() => setSubTab("PromoBanners")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              subTab === "PromoBanners" ? "bg-[#21d9cc] text-[#0b1021]" : "text-[#8290aa]"
            }`}
          >
            2. Promotion Banners
          </button>
          <button
            onClick={() => setSubTab("PortraitPopups")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              subTab === "PortraitPopups" ? "bg-[#21d9cc] text-[#0b1021]" : "text-[#8290aa]"
            }`}
          >
            3. Floating Popups (Portrait)
          </button>
        </div>
      </div>

      {/* Add New Item Bar */}
      <div className="p-4 bg-[#17223b] rounded-xl border border-[#263047] space-y-3">
        <h4 className="text-xs font-bold text-white">
          Add New {subTab === "PortraitPopups" ? "Portrait Popup (Vertical 3:4)" : "Rectangular Banner"}
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Title / Campaign Name"
            className="bg-[#11182a] border border-[#263047] rounded-lg px-3 py-1.5 text-xs text-white"
          />
          <input
            type="text"
            value={newImage}
            onChange={(e) => setNewImage(e.target.value)}
            placeholder="Image URL (https://...)"
            className="bg-[#11182a] border border-[#263047] rounded-lg px-3 py-1.5 text-xs text-white"
          />
        </div>
        <div className="flex justify-between items-center pt-1">
          {subTab === "PortraitPopups" && (
            <Button
              onClick={onTestPopups}
              size="sm"
              className="bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 text-xs rounded-lg"
            >
              Test Floating Popups Flow (Player View) →
            </Button>
          )}
          <Button
            onClick={() => {
              if (subTab === "HomeBanners") handleAddHomeBanner();
              if (subTab === "PromoBanners") handleAddPromoBanner();
              if (subTab === "PortraitPopups") handleAddPortraitPopup();
            }}
            size="sm"
            className="bg-[#635bff] hover:bg-[#5248e5] text-white font-bold text-xs rounded-lg ml-auto"
          >
            <Plus className="w-4 h-4 mr-1" /> Add Image
          </Button>
        </div>
      </div>

      {/* 1. Home Top Banners List */}
      {subTab === "HomeBanners" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {homeBanners.map((b) => (
            <div key={b.id} className="p-3 bg-[#17223b] rounded-xl border border-[#263047] space-y-2">
              <div className="aspect-[3/1] rounded-lg overflow-hidden bg-black/40">
                <img src={b.imageUrl} alt={b.title} className="w-full h-full object-cover" />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">{b.title}</span>
                <button
                  onClick={() => onSaveHomeBanners(homeBanners.filter((x) => x.id !== b.id))}
                  className="text-red-400 hover:text-red-300 text-xs flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. Promotion Tab Banners List */}
      {subTab === "PromoBanners" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {promoBanners.map((b) => (
            <div key={b.id} className="p-3 bg-[#17223b] rounded-xl border border-[#263047] space-y-2">
              <div className="aspect-[16/9] rounded-lg overflow-hidden bg-black/40">
                <img src={b.imageUrl} alt={b.title} className="w-full h-full object-cover" />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">{b.title}</span>
                <button
                  onClick={() => onSavePromoBanners(promoBanners.filter((x) => x.id !== b.id))}
                  className="text-red-400 hover:text-red-300 text-xs flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3. Portrait Popups (Sequenced 1..4) */}
      {subTab === "PortraitPopups" && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {portraitPopups.map((p, idx) => (
            <div key={p.id} className="p-3 bg-[#17223b] rounded-xl border border-[#263047] flex flex-col justify-between">
              <div>
                <div className="aspect-[3/4] rounded-lg overflow-hidden bg-black/40 mb-2">
                  <img src={p.imageUrl} alt={p.title} className="w-full h-full object-cover" />
                </div>
                <div className="text-[11px] font-bold text-amber-300">Popup #{idx + 1}</div>
                <div className="text-xs font-semibold text-white truncate">{p.title}</div>
              </div>
              <div className="pt-2 border-t border-[#263047] flex justify-end">
                <button
                  onClick={() => onSavePortraitPopups(portraitPopups.filter((x) => x.id !== p.id))}
                  className="text-red-400 hover:text-red-300 text-[11px] flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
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
        <div className="flex items-center justify-between p-3.5 bg-[#17223b] rounded-xl border border-[#263047]">
          <div>
            <div className="text-sm font-semibold text-white">Site Maintenance Mode</div>
            <div className="text-xs text-[#8290aa]">Show maintenance notice page to players</div>
          </div>
          <Switch />
        </div>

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
