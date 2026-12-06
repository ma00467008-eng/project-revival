import { useMemo, useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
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
  CreditCard,
  ExternalLink,
  Gamepad2,
  Gift,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Ticket,
  TrendingUp,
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
const ACCOUNTS_KEY = "winzo_accounts";

type AdminSection =
  | "Dashboard"
  | "Users"
  | "Games"
  | "Deposits"
  | "Withdrawals"
  | "Payment Methods"
  | "Promotions"
  | "Gift Codes"
  | "Agents"
  | "Earnings"
  | "Settings";

type NavItem = { name: AdminSection; icon: LucideIcon };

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
      { name: "Deposits", icon: ArrowDownToLine },
      { name: "Withdrawals", icon: ArrowUpFromLine },
      { name: "Payment Methods", icon: CreditCard },
    ],
  },
  {
    label: "Growth",
    items: [
      { name: "Promotions", icon: BadgePercent },
      { name: "Gift Codes", icon: Gift },
      { name: "Agents", icon: Users },
      { name: "Earnings", icon: TrendingUp },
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

  // Check if current logged in session on main site is already admin
  useEffect(() => {
    try {
      const u = JSON.parse(localStorage.getItem("winzo_user") || "null");
      if (u?.phone === ADMIN_PHONE) {
        setIsAdminAuth(true);
      }
    } catch {}
  }, []);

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
            <div className="w-11 h-11 bg-[#635bff] rounded-xl flex items-center justify-center font-extrabold text-white text-xl">
              WP
            </div>
            <div>
              <h1 className="text-lg font-bold text-white leading-tight">Operator Console</h1>
              <p className="text-xs text-[#8290aa]">Restricted Administrator Access</p>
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
              Sign In to Console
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

  return (
    <div className="admin-layout">
      {/* Mobile sidebar overlay */}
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
              {group.items.map((item) => (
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
                </button>
              ))}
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

      {/* Main Content Area */}
      <div className="admin-main">
        <header className="admin-topbar">
          <button className="menu-btn" onClick={() => setSidebarOpen(true)}>
            <Menu className="w-5 h-5" />
          </button>
          <div className="topbar-title">
            <span>Admin</span> / <strong>{activeSection}</strong>
          </div>
          <div className="topbar-actions">
            <Link to="/" className="topbar-site-link">
              <ExternalLink className="w-4 h-4" /> Back to site
            </Link>
          </div>
        </header>

        <main className="admin-content">
          {activeSection === "Dashboard" && <DashboardView />}
          {activeSection === "Users" && <UsersView />}
          {activeSection === "Games" && <GamesView />}
          {activeSection === "Deposits" && <TransactionsView type="deposit" />}
          {activeSection === "Withdrawals" && <TransactionsView type="withdrawal" />}
          {activeSection === "Payment Methods" && <PaymentMethodsView />}
          {activeSection === "Promotions" && <PromotionsView />}
          {activeSection === "Gift Codes" && <GiftCodesView />}
          {activeSection === "Agents" && <AgentsView />}
          {activeSection === "Earnings" && <EarningsView />}
          {activeSection === "Settings" && <SettingsView />}
        </main>
      </div>
    </div>
  );
}

function DashboardView() {
  const accounts = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}");
    } catch {
      return {};
    }
  }, []);

  const totalUsers = Object.keys(accounts).length || 1;

  return (
    <div className="space-y-6">
      <div className="stats-grid">
        <div className="metric-card">
          <span className="metric-icon"><Users className="w-5 h-5" /></span>
          <div>
            <span>Registered Accounts</span>
            <strong>{totalUsers}</strong>
            <small>Active in storage</small>
          </div>
        </div>
        <div className="metric-card">
          <span className="metric-icon"><ArrowDownToLine className="w-5 h-5" /></span>
          <div>
            <span>Pending Deposits</span>
            <strong>0</strong>
            <small>All caught up</small>
          </div>
        </div>
        <div className="metric-card">
          <span className="metric-icon"><ArrowUpFromLine className="w-5 h-5" /></span>
          <div>
            <span>Pending Withdrawals</span>
            <strong>0</strong>
            <small>No requests pending</small>
          </div>
        </div>
        <div className="metric-card">
          <span className="metric-icon"><ShieldCheck className="w-5 h-5" /></span>
          <div>
            <span>Admin Account</span>
            <strong>03457795157</strong>
            <small>Role: Super Admin</small>
          </div>
        </div>
      </div>

      <div className="admin-panel p-5">
        <h3 className="text-sm font-bold text-white mb-2">Welcome Super Admin</h3>
        <p className="text-xs text-[#8290aa] leading-relaxed">
          You are logged into the WINZO PLAY management panel. You have authority over accounts, games, deposits, withdrawals, and vouchers.
        </p>
      </div>
    </div>
  );
}

function UsersView() {
  const [accounts, setAccounts] = useState<Record<string, any>>({});
  const [search, setSearch] = useState("");

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}");
      stored["03457795157"] = stored["03457795157"] || {
        password: "1A,shadow",
        role: "admin",
        balance: 50000,
        vip: 10,
        createdAt: "2026-01-01T00:00:00Z",
      };
      setAccounts(stored);
    } catch {}
  }, []);

  const list = Object.entries(accounts).filter(([phone]) => phone.includes(search));

  return (
    <div className="admin-panel table-panel p-5 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base font-bold text-white">Registered Users</h3>
          <p className="text-xs text-[#8290aa]">Showing live accounts stored in system</p>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-[#8290aa] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search phone..."
            className="bg-[#17223b] border border-[#263047] rounded-xl pl-9 pr-3 py-1.5 text-xs text-white focus:outline-none"
          />
        </div>
      </div>

      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-xs text-[#edf1fa]">
          <thead>
            <tr className="border-b border-[#263047] text-[#8290aa]">
              <th className="py-2 px-3">Phone</th>
              <th className="py-2 px-3">Role</th>
              <th className="py-2 px-3">Balance</th>
              <th className="py-2 px-3">VIP</th>
              <th className="py-2 px-3">Created</th>
            </tr>
          </thead>
          <tbody>
            {list.map(([phone, data]) => (
              <tr key={phone} className="border-b border-[#1c263d]">
                <td className="py-3 px-3 font-mono font-semibold text-white">
                  {phone} {phone === "03457795157" && <span className="ml-1 text-[10px] bg-[#635bff] px-1.5 py-0.5 rounded text-white">Admin</span>}
                </td>
                <td className="py-3 px-3">{phone === "03457795157" ? "Super Admin" : "Player"}</td>
                <td className="py-3 px-3 font-semibold text-[#21D9CC]">Rs {(data.balance ?? 0).toLocaleString()}</td>
                <td className="py-3 px-3">VIP{data.vip ?? 0}</td>
                <td className="py-3 px-3 text-[#8290aa]">{data.createdAt ? new Date(data.createdAt).toLocaleDateString() : "Active"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GamesView() {
  const [categories, setCategories] = useState([
    { name: "Popular / Recommended", active: true },
    { name: "Lottery / Win Go", active: true },
    { name: "Crash / Aviator", active: true },
    { name: "Slots (JILI, PG Soft, JDB)", active: true },
    { name: "Fishing Games", active: true },
    { name: "Live Casino Tables", active: true },
  ]);

  return (
    <div className="admin-panel p-5 space-y-4">
      <h3 className="text-base font-bold text-white">Game Section Controls</h3>
      <p className="text-xs text-[#8290aa]">Toggle visibility of platform sections</p>
      <div className="space-y-3 pt-2">
        {categories.map((c, i) => (
          <div key={c.name} className="flex items-center justify-between p-3 bg-[#17223b] rounded-xl border border-[#263047]">
            <span className="text-sm font-semibold text-white">{c.name}</span>
            <Switch
              checked={c.active}
              onCheckedChange={(checked) => {
                const next = [...categories];
                next[i].active = checked;
                setCategories(next);
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function TransactionsView({ type }: { type: "deposit" | "withdrawal" }) {
  return (
    <div className="admin-panel p-5 space-y-3">
      <h3 className="text-base font-bold text-white capitalize">{type} Requests Queue</h3>
      <p className="text-xs text-[#8290aa]">Review and approve incoming player {type} orders</p>
      <div className="py-12 text-center text-xs text-[#8290aa] border border-dashed border-[#263047] rounded-xl">
        No pending {type} requests at this time.
      </div>
    </div>
  );
}

function PaymentMethodsView() {
  return (
    <div className="admin-panel p-5 space-y-4">
      <h3 className="text-base font-bold text-white">Cashier Gateways</h3>
      <div className="space-y-3">
        {["EasyPaisa Gateway", "JazzCash Gateway", "USDT TRC20", "USDT BEP20"].map((method) => (
          <div key={method} className="flex items-center justify-between p-3 bg-[#17223b] rounded-xl border border-[#263047]">
            <span className="text-sm font-semibold text-white">{method}</span>
            <span className="text-xs text-[#21D9CC] font-bold">Enabled</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function PromotionsView() {
  return (
    <div className="admin-panel p-5 space-y-3">
      <h3 className="text-base font-bold text-white">Active Promotions</h3>
      <p className="text-xs text-[#8290aa]">Configured deposit and referral bonus programs</p>
      <div className="p-4 bg-[#17223b] rounded-xl border border-[#263047] text-xs space-y-1">
        <strong className="text-white block text-sm">Welcome Deposit Bonus +3%</strong>
        <p className="text-[#8290aa]">Automatically applied to all player recharges</p>
      </div>
    </div>
  );
}

function GiftCodesView() {
  const [codes, setCodes] = useState<string[]>(["WZ-PROMO-9481", "WZ-VIP-2026"]);

  const generate = () => {
    const code = `WZ-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    setCodes([code, ...codes]);
  };

  return (
    <div className="admin-panel p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-white">Gift Vouchers</h3>
        <Button onClick={generate} size="sm" className="bg-[#635bff] text-white">
          <Plus className="w-4 h-4 mr-1" /> New Voucher Code
        </Button>
      </div>
      <div className="space-y-2">
        {codes.map((c) => (
          <div key={c} className="p-3 bg-[#17223b] rounded-xl border border-[#263047] flex items-center justify-between text-xs">
            <span className="font-mono font-bold text-white">{c}</span>
            <span className="text-[#21D9CC]">Valid</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AgentsView() {
  return (
    <div className="admin-panel p-5 space-y-3">
      <h3 className="text-base font-bold text-white">Agent & Partner Program</h3>
      <p className="text-xs text-[#8290aa]">Multi-tier agent hierarchy and commission monitoring</p>
      <div className="p-4 bg-[#17223b] rounded-xl border border-[#263047] text-xs">
        <span className="text-white font-bold">Standard Tier:</span> 0.6% turnover commission
      </div>
    </div>
  );
}

function EarningsView() {
  return (
    <div className="admin-panel p-5 space-y-3">
      <h3 className="text-base font-bold text-white">Platform Activity & Revenue</h3>
      <p className="text-xs text-[#8290aa]">Live activity metrics and daily turnover statistics</p>
      <div className="grid grid-cols-2 gap-3 pt-2">
        <div className="p-4 bg-[#17223b] rounded-xl border border-[#263047]">
          <span className="text-xs text-[#8290aa]">Today's Bets</span>
          <div className="text-lg font-black text-white mt-1">Rs 0.00</div>
        </div>
        <div className="p-4 bg-[#17223b] rounded-xl border border-[#263047]">
          <span className="text-xs text-[#8290aa]">Today's Payouts</span>
          <div className="text-lg font-black text-white mt-1">Rs 0.00</div>
        </div>
      </div>
    </div>
  );
}

function SettingsView() {
  const [maintenance, setMaintenance] = useState(false);
  return (
    <div className="admin-panel p-5 space-y-4">
      <h3 className="text-base font-bold text-white">System Settings</h3>
      <div className="p-4 bg-[#17223b] rounded-xl border border-[#263047] flex items-center justify-between">
        <div>
          <strong className="text-white block text-sm">Site Maintenance Mode</strong>
          <span className="text-xs text-[#8290aa]">Displays maintenance banner for visitors</span>
        </div>
        <Switch checked={maintenance} onCheckedChange={setMaintenance} />
      </div>
    </div>
  );
}
