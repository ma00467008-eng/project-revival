import { useMemo, useState } from "react";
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
  Menu,
  Plus,
  Search,
  Settings,
  ShieldCheck,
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
      { name: "Gift Codes", icon: Ticket },
      { name: "Agents", icon: Users },
      { name: "Earnings", icon: TrendingUp },
    ],
  },
  {
    label: "System",
    items: [{ name: "Settings", icon: Settings }],
  },
];

type PlayerStatus = "Active" | "Review" | "Suspended";
type DemoPlayer = {
  id: string;
  name: string;
  joined: string;
  balance: string;
  status: PlayerStatus;
};

type RequestStatus = "Pending" | "Approved" | "Declined";
type DemoRequest = {
  id: string;
  player: string;
  amount: string;
  method: string;
  submitted: string;
  status: RequestStatus;
};

const initialPlayers: DemoPlayer[] = [
  { id: "P-20481", name: "Player 20481", joined: "Today, 10:12", balance: "Rs 1,250", status: "Active" },
  { id: "P-20480", name: "Player 20480", joined: "Today, 09:44", balance: "Rs 840", status: "Review" },
  { id: "P-20479", name: "Player 20479", joined: "Yesterday", balance: "Rs 3,600", status: "Active" },
  { id: "P-20478", name: "Player 20478", joined: "Yesterday", balance: "Rs 0", status: "Suspended" },
  { id: "P-20477", name: "Player 20477", joined: "04 Dec, 18:26", balance: "Rs 975", status: "Active" },
];

const initialRequests: DemoRequest[] = [
  { id: "TX-83041", player: "Player 20481", amount: "Rs 2,000", method: "Mobile wallet", submitted: "10:18", status: "Pending" },
  { id: "TX-83040", player: "Player 20480", amount: "Rs 1,500", method: "Bank transfer", submitted: "09:57", status: "Pending" },
  { id: "TX-83039", player: "Player 20479", amount: "Rs 5,000", method: "Mobile wallet", submitted: "09:10", status: "Approved" },
  { id: "TX-83038", player: "Player 20477", amount: "Rs 800", method: "Bank transfer", submitted: "Yesterday", status: "Declined" },
];

const initialCategories = [
  { name: "Recommended", detail: "Home page feature row", enabled: true },
  { name: "Lottery · Win Go", detail: "Existing lottery section", enabled: true },
  { name: "Originals", detail: "Existing originals section", enabled: true },
  { name: "Slots", detail: "Existing slots section", enabled: true },
  { name: "Fishing", detail: "Existing fishing section", enabled: true },
  { name: "Live Casino", detail: "Existing live casino section", enabled: true },
];

const initialMethods = [
  { name: "Mobile wallet", detail: "Manual review · Preview only", enabled: true },
  { name: "Bank transfer", detail: "Manual review · Preview only", enabled: true },
];

const samplePromotions = [
  { id: "PR-101", name: "Welcome offer", detail: "New player campaign", state: "Draft", enabled: false },
  { id: "PR-102", name: "Weekend rewards", detail: "Returning player campaign", state: "Preview", enabled: true },
  { id: "PR-103", name: "Daily check-in", detail: "Activity campaign", state: "Preview", enabled: true },
];

const sampleAgents = [
  { id: "AG-301", name: "Agent 301", players: 18, state: "Active" },
  { id: "AG-302", name: "Agent 302", players: 11, state: "Active" },
  { id: "AG-303", name: "Agent 303", players: 7, state: "Review" },
];

const chartPoints = [
  { day: "Mon", height: 34 },
  { day: "Tue", height: 58 },
  { day: "Wed", height: 43 },
  { day: "Thu", height: 76 },
  { day: "Fri", height: 52 },
  { day: "Sat", height: 88 },
  { day: "Sun", height: 66 },
];

export default function AdminApp() {
  const [active, setActive] = useState<AdminSection>("Dashboard");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [players, setPlayers] = useState(initialPlayers);
  const [requests, setRequests] = useState(initialRequests);
  const [categories, setCategories] = useState(initialCategories);
  const [methods, setMethods] = useState(initialMethods);
  const [promotions, setPromotions] = useState(samplePromotions);
  const [giftCodes, setGiftCodes] = useState(["WZ-DEMO-101", "WZ-DEMO-102", "WZ-DEMO-103"]);
  const [nextGift, setNextGift] = useState(104);
  const [maintenance, setMaintenance] = useState(false);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [settingsSaved, setSettingsSaved] = useState(false);

  const activeItem = navigation.flatMap((group) => group.items).find((item) => item.name === active);
  const ActiveIcon = activeItem?.icon ?? LayoutDashboard;

  const updateRequest = (id: string, status: RequestStatus) => {
    setRequests((current) => current.map((request) => (request.id === id ? { ...request, status } : request)));
  };

  const content = (() => {
    switch (active) {
      case "Users":
        return <UsersPage players={players} onPlayersChange={setPlayers} />;
      case "Games":
        return <GamesPage categories={categories} onCategoriesChange={setCategories} />;
      case "Deposits":
      case "Withdrawals":
        return <RequestsPage type={active} requests={requests} onUpdate={updateRequest} />;
      case "Payment Methods":
        return <PaymentMethodsPage methods={methods} onMethodsChange={setMethods} />;
      case "Promotions":
        return <PromotionsPage promotions={promotions} onPromotionsChange={setPromotions} />;
      case "Gift Codes":
        return (
          <GiftCodesPage
            giftCodes={giftCodes}
            onGenerate={() => {
              setGiftCodes((current) => [`WZ-DEMO-${String(nextGift).padStart(3, "0")}`, ...current]);
              setNextGift((current) => current + 1);
            }}
          />
        );
      case "Agents":
        return <AgentsPage />;
      case "Earnings":
        return <EarningsPage />;
      case "Settings":
        return (
          <SettingsPage
            maintenance={maintenance}
            emailAlerts={emailAlerts}
            onMaintenanceChange={setMaintenance}
            onEmailAlertsChange={setEmailAlerts}
            saved={settingsSaved}
            onSave={() => setSettingsSaved(true)}
          />
        );
      case "Dashboard":
      default:
        return <DashboardPage onNavigate={setActive} />;
    }
  })();

  return (
    <div className="admin-layout">
      <aside className={`admin-sidebar ${mobileMenu ? "show" : ""}`} aria-label="Admin navigation">
        <div className="admin-brand">
          <div className="brand-icon" aria-hidden="true">WP</div>
          <div className="brand-copy">
            <strong>WINZO PLAY</strong>
            <span>OPERATOR CONSOLE</span>
          </div>
          <Button className="sidebar-close" variant="ghost" size="icon" aria-label="Close navigation" onClick={() => setMobileMenu(false)}>
            <X />
          </Button>
        </div>

        <div className="nav-scroll">
          {navigation.map((group) => (
            <div className="nav-group" key={group.label}>
              <p className="nav-label">{group.label}</p>
              {group.items.map(({ name, icon: Icon }) => (
                <Button
                  key={name}
                  variant="ghost"
                  className={`menu-item ${active === name ? "active" : ""}`}
                  aria-current={active === name ? "page" : undefined}
                  onClick={() => {
                    setActive(name);
                    setMobileMenu(false);
                  }}
                >
                  <Icon aria-hidden="true" />
                  <span>{name}</span>
                  {name === "Deposits" && <span className="nav-count">2</span>}
                </Button>
              ))}
            </div>
          ))}
        </div>

        <div className="sidebar-foot">
          <div className="admin-avatar">OP</div>
          <div className="sidebar-user">
            <strong>Operator preview</strong>
            <span>Demo access</span>
          </div>
          <ShieldCheck className="sidebar-shield" aria-label="Preview access" />
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-header">
          <div className="header-leading">
            <Button className="mobile-toggle" variant="ghost" size="icon" aria-label={mobileMenu ? "Close navigation" : "Open navigation"} onClick={() => setMobileMenu((open) => !open)}>
              {mobileMenu ? <X /> : <Menu />}
            </Button>
            <div className="header-title">
              <div className="breadcrumbs"><span>Winzo Play</span><ChevronRight aria-hidden="true" /><span>Admin</span></div>
              <h1><ActiveIcon aria-hidden="true" />{active}</h1>
            </div>
          </div>
          <div className="header-tools">
            <span className="preview-state"><span className="preview-dot" /> Preview only</span>
            <Button className="home-link" variant="outline" size="sm" asChild>
              <Link to="/"><ArrowLeft aria-hidden="true" /> Main site</Link>
            </Button>
          </div>
        </header>

        <div className="admin-content">
          <div className="demo-notice" role="status">
            <CircleAlert aria-hidden="true" />
            <p><strong>Sample data only.</strong> Changes stay in this preview; no real players, payments, or games are connected.</p>
          </div>
          {content}
          <footer className="admin-footer">
            <span>Winzo Play · Admin preview</span>
            <span>Live controls require secure staff access and connected records.</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

function DashboardPage({ onNavigate }: { onNavigate: (section: AdminSection) => void }) {
  const summary = [
    { title: "Sample players", value: "1,284", note: "+ 32 this week", icon: Users, tone: "teal" },
    { title: "Deposit requests", value: "12", note: "2 awaiting review", icon: ArrowDownToLine, tone: "blue" },
    { title: "Withdrawal requests", value: "4", note: "1 awaiting review", icon: ArrowUpFromLine, tone: "violet" },
    { title: "Listed categories", value: "6", note: "Existing site sections", icon: Gamepad2, tone: "green" },
  ];

  return (
    <>
      <section className="page-intro">
        <div>
          <p className="eyebrow">Overview · Sample workspace</p>
          <h2>Good day, Operator</h2>
          <p className="intro-copy">A preview of the controls planned for your Winzo Play site.</p>
        </div>
        <span className="sample-tag"><Activity aria-hidden="true" /> Demo overview</span>
      </section>

      <section className="stats-grid" aria-label="Sample site totals">
        {summary.map(({ title, value, note, icon: Icon, tone }) => (
          <article className="stat-card" key={title}>
            <div className="stat-top"><span>{title}</span><span className={`stat-icon ${tone}`}><Icon aria-hidden="true" /></span></div>
            <strong className="stat-value">{value}</strong>
            <span className="stat-note">{note}</span>
          </article>
        ))}
      </section>

      <div className="dashboard-grid">
        <section className="admin-panel activity-panel">
          <PanelHeading title="Platform activity" detail="Illustrative activity · not connected to live records" trailing="Last 7 days" />
          <div className="chart-summary"><strong>Preview activity</strong><span><TrendingUp aria-hidden="true" /> Sample data</span></div>
          <div className="bar-chart" role="img" aria-label="Illustrative platform activity chart for the last seven days">
            {chartPoints.map((point) => (
              <div className="bar-column" key={point.day}>
                <div className="bar-track"><div className="bar-fill" style={{ height: `${point.height}%` }} /></div>
                <span>{point.day}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="admin-panel queue-panel">
          <PanelHeading title="Review queue" detail="Sample requests awaiting review" />
          <div className="queue-metric"><span className="queue-icon"><Clock3 aria-hidden="true" /></span><div><strong>3</strong><span>items to review</span></div></div>
          <div className="queue-actions">
            <QuickLink title="Deposits" count="2 pending" icon={ArrowDownToLine} onClick={() => onNavigate("Deposits")} />
            <QuickLink title="Withdrawals" count="1 pending" icon={ArrowUpFromLine} onClick={() => onNavigate("Withdrawals")} />
          </div>
          <p className="muted-note">Review actions here only change the sample preview.</p>
        </section>
      </div>

      <section className="admin-panel quick-panel">
        <PanelHeading title="Quick access" detail="Open a section in this preview" />
        <div className="quick-grid">
          {([
            ["Users", Users],
            ["Games", Gamepad2],
            ["Payment Methods", CreditCard],
            ["Promotions", Gift],
          ] as const).map(([name, Icon]) => (
            <Button key={name} variant="outline" className="quick-tile" onClick={() => onNavigate(name)}>
              <Icon aria-hidden="true" /><span>{name}</span><ChevronRight aria-hidden="true" />
            </Button>
          ))}
        </div>
      </section>
    </>
  );
}

function PanelHeading({ title, detail, trailing }: { title: string; detail: string; trailing?: string }) {
  return (
    <div className="panel-heading">
      <div><h3>{title}</h3><p>{detail}</p></div>
      {trailing && <span className="panel-trailing">{trailing}</span>}
    </div>
  );
}

function QuickLink({ title, count, icon: Icon, onClick }: { title: string; count: string; icon: LucideIcon; onClick: () => void }) {
  return (
    <Button className="queue-link" variant="ghost" onClick={onClick}>
      <span className="queue-link-icon"><Icon aria-hidden="true" /></span><span className="queue-link-copy"><strong>{title}</strong><small>{count}</small></span><ChevronRight aria-hidden="true" />
    </Button>
  );
}

function PageIntro({ eyebrow, title, detail, action }: { eyebrow: string; title: string; detail: string; action?: React.ReactNode }) {
  return (
    <div className="page-intro compact-intro">
      <div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2><p className="intro-copy">{detail}</p></div>
      {action}
    </div>
  );
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="search-box">
      <Search aria-hidden="true" />
      <Input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
  );
}

function StatusPill({ children }: { children: string }) {
  return <span className={`status-pill status-${children.toLowerCase().replaceAll(" ", "-")}`}>{children}</span>;
}

function UsersPage({ players, onPlayersChange }: { players: DemoPlayer[]; onPlayersChange: (players: DemoPlayer[]) => void }) {
  const [query, setQuery] = useState("");
  const filteredPlayers = useMemo(() => players.filter((player) => `${player.id} ${player.name}`.toLowerCase().includes(query.toLowerCase())), [players, query]);

  return (
    <>
      <PageIntro eyebrow="Workspace · Players" title="Users" detail="Browse the sample player list and preview account controls." />
      <section className="admin-panel table-panel">
        <div className="table-toolbar"><div><h3>Player list</h3><p>{filteredPlayers.length} sample profiles</p></div><SearchBox value={query} onChange={setQuery} placeholder="Search players" /></div>
        <div className="table-scroll"><table><thead><tr><th>Player</th><th>Joined</th><th>Wallet</th><th>Status</th><th>Preview action</th></tr></thead>
          <tbody>{filteredPlayers.map((player) => (
            <tr key={player.id}>
              <td><div className="identity-cell"><span className="identity-avatar">{player.name.slice(-2)}</span><span><strong>{player.name}</strong><small>{player.id}</small></span></div></td>
              <td>{player.joined}</td><td>{player.balance}</td><td><StatusPill>{player.status}</StatusPill></td>
              <td><Button size="sm" variant="outline" onClick={() => onPlayersChange(players.map((item) => item.id === player.id ? { ...item, status: item.status === "Suspended" ? "Active" : "Suspended" } : item))}>{player.status === "Suspended" ? "Restore" : "Suspend"}</Button></td>
            </tr>
          ))}</tbody>
        </table></div>
        <div className="table-footnote"><CircleAlert aria-hidden="true" /> These are fictional profiles; account changes are not saved.</div>
      </section>
    </>
  );
}

function GamesPage({ categories, onCategoriesChange }: { categories: typeof initialCategories; onCategoriesChange: (categories: typeof initialCategories) => void }) {
  return (
    <>
      <PageIntro eyebrow="Workspace · Existing catalogue" title="Games" detail="Preview visibility settings for categories already shown on the site. No games are added here." />
      <section className="admin-panel table-panel">
        <PanelHeading title="Site categories" detail="These switches only change their appearance in this preview." />
        <div className="settings-list">
          {categories.map((category) => (
            <div className="setting-row" key={category.name}>
              <div className="setting-icon"><Gamepad2 aria-hidden="true" /></div>
              <div className="setting-copy"><strong>{category.name}</strong><span>{category.detail}</span></div>
              <StatusPill>{category.enabled ? "Visible" : "Hidden"}</StatusPill>
              <Switch checked={category.enabled} aria-label={`Preview visibility for ${category.name}`} onCheckedChange={(checked) => onCategoriesChange(categories.map((item) => item.name === category.name ? { ...item, enabled: checked } : item))} />
            </div>
          ))}
        </div>
        <div className="table-footnote"><CircleAlert aria-hidden="true" /> Game provider connections and live availability are not connected.</div>
      </section>
    </>
  );
}

function RequestsPage({ type, requests, onUpdate }: { type: "Deposits" | "Withdrawals"; requests: DemoRequest[]; onUpdate: (id: string, status: RequestStatus) => void }) {
  const [filter, setFilter] = useState<RequestStatus | "All">("All");
  const visibleRequests = requests.filter((request) => filter === "All" || request.status === filter);
  const noun = type === "Deposits" ? "deposit" : "withdrawal";

  return (
    <>
      <PageIntro eyebrow={`Cashier · ${type}`} title={type} detail={`Preview ${noun} requests and sample review controls.`} />
      <section className="admin-panel table-panel">
        <div className="table-toolbar"><div><h3>{type} queue</h3><p>All amounts and request details below are sample values.</p></div>
          <div className="filter-tabs" aria-label="Filter request status">{(["All", "Pending", "Approved", "Declined"] as const).map((item) => <Button key={item} size="sm" variant={filter === item ? "secondary" : "ghost"} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</Button>)}</div>
        </div>
        <RequestTable requests={visibleRequests} onUpdate={onUpdate} />
        <div className="table-footnote"><CircleAlert aria-hidden="true" /> Preview review buttons do not move money or update real account balances.</div>
      </section>
    </>
  );
}

function RequestTable({ requests, onUpdate }: { requests: DemoRequest[]; onUpdate: (id: string, status: RequestStatus) => void }) {
  return (
    <div className="table-scroll"><table><thead><tr><th>Request</th><th>Player</th><th>Amount</th><th>Method</th><th>Submitted</th><th>Status</th><th>Preview action</th></tr></thead>
      <tbody>{requests.map((request) => (
        <tr key={request.id}>
          <td><strong>{request.id}</strong></td><td>{request.player}</td><td className="amount-cell">{request.amount}</td><td>{request.method}</td><td>{request.submitted}</td><td><StatusPill>{request.status}</StatusPill></td>
          <td>{request.status === "Pending" ? <div className="row-actions"><Button size="sm" variant="outline" className="approve-action" onClick={() => onUpdate(request.id, "Approved")}><Check aria-hidden="true" /> Approve</Button><Button size="sm" variant="ghost" className="decline-action" onClick={() => onUpdate(request.id, "Declined")}>Decline</Button></div> : <span className="muted-note">Reviewed in preview</span>}</td>
        </tr>
      ))}</tbody>
    </table>{requests.length === 0 && <div className="empty-state">No sample requests in this status.</div>}</div>
  );
}

function PaymentMethodsPage({ methods, onMethodsChange }: { methods: typeof initialMethods; onMethodsChange: (methods: typeof initialMethods) => void }) {
  return (
    <>
      <PageIntro eyebrow="Cashier · Configuration" title="Payment methods" detail="Sample method settings for the future cashier area." />
      <section className="admin-panel table-panel">
        <PanelHeading title="Available methods" detail="Preview visibility only · no payment provider is connected" />
        <div className="settings-list">
          {methods.map((method) => (
            <div className="setting-row" key={method.name}>
              <div className="setting-icon"><Wallet aria-hidden="true" /></div>
              <div className="setting-copy"><strong>{method.name}</strong><span>{method.detail}</span></div>
              <StatusPill>{method.enabled ? "Visible" : "Hidden"}</StatusPill>
              <Switch checked={method.enabled} aria-label={`Preview visibility for ${method.name}`} onCheckedChange={(checked) => onMethodsChange(methods.map((item) => item.name === method.name ? { ...item, enabled: checked } : item))} />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function PromotionsPage({ promotions, onPromotionsChange }: { promotions: typeof samplePromotions; onPromotionsChange: (promotions: typeof samplePromotions) => void }) {
  return (
    <>
      <PageIntro eyebrow="Growth · Campaigns" title="Promotions" detail="Preview sample campaign visibility without changing the public website." action={<Button variant="outline" disabled title="Live campaign setup needs connected storage"><Plus aria-hidden="true" /> New campaign</Button>} />
      <section className="admin-panel table-panel">
        <div className="table-toolbar"><div><h3>Campaigns</h3><p>Sample promotion records</p></div><span className="sample-tag"><BadgePercent aria-hidden="true" /> Preview</span></div>
        <div className="table-scroll"><table><thead><tr><th>Campaign</th><th>Purpose</th><th>State</th><th>Visible in preview</th><th>Action</th></tr></thead>
          <tbody>{promotions.map((promo) => <tr key={promo.id}><td><div className="identity-cell"><span className="setting-icon"><Gift aria-hidden="true" /></span><span><strong>{promo.name}</strong><small>{promo.id}</small></span></div></td><td>{promo.detail}</td><td><StatusPill>{promo.state}</StatusPill></td><td>{promo.enabled ? "Shown" : "Hidden"}</td><td><Button size="sm" variant="outline" onClick={() => onPromotionsChange(promotions.map((item) => item.id === promo.id ? { ...item, enabled: !item.enabled, state: item.enabled ? "Draft" : "Preview" } : item))}>{promo.enabled ? "Hide" : "Show"}</Button></td></tr>)}</tbody>
        </table></div>
        <div className="table-footnote"><CircleAlert aria-hidden="true" /> Bonuses and campaign rules are examples only, not active offers.</div>
      </section>
    </>
  );
}

function GiftCodesPage({ giftCodes, onGenerate }: { giftCodes: string[]; onGenerate: () => void }) {
  return (
    <>
      <PageIntro eyebrow="Growth · Rewards" title="Gift codes" detail="Generate temporary example codes for layout review." action={<Button onClick={onGenerate}><Plus aria-hidden="true" /> Generate sample code</Button>} />
      <section className="admin-panel table-panel">
        <PanelHeading title="Sample codes" detail="Generated codes exist only in this page session." />
        <div className="gift-code-list">{giftCodes.map((code, index) => <div className="gift-code-row" key={code}><span className="gift-code-icon"><Ticket aria-hidden="true" /></span><strong>{code}</strong><span className="gift-code-state"><StatusPill>{index === 0 ? "New sample" : "Unused sample"}</StatusPill></span><span className="gift-code-value">No value attached</span></div>)}</div>
        <div className="table-footnote"><CircleAlert aria-hidden="true" /> These codes cannot be redeemed or used on the live site.</div>
      </section>
    </>
  );
}

function AgentsPage() {
  const [query, setQuery] = useState("");
  const agents = sampleAgents.filter((agent) => `${agent.id} ${agent.name}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <PageIntro eyebrow="Growth · Partners" title="Agents" detail="Preview the agent list with fictional profiles." action={<Button variant="outline" disabled title="Live agent setup needs connected storage"><Plus aria-hidden="true" /> Add agent</Button>} />
      <section className="admin-panel table-panel">
        <div className="table-toolbar"><div><h3>Agent accounts</h3><p>{agents.length} sample profiles</p></div><SearchBox value={query} onChange={setQuery} placeholder="Search agents" /></div>
        <div className="table-scroll"><table><thead><tr><th>Agent</th><th>Sample referrals</th><th>Status</th><th>Account action</th></tr></thead><tbody>
          {agents.map((agent) => <tr key={agent.id}><td><div className="identity-cell"><span className="identity-avatar agent-avatar">AG</span><span><strong>{agent.name}</strong><small>{agent.id}</small></span></div></td><td>{agent.players} sample players</td><td><StatusPill>{agent.state}</StatusPill></td><td><Button size="sm" variant="outline" disabled title="Live agent changes need secure staff access">Manage</Button></td></tr>)}
        </tbody></table>{agents.length === 0 && <div className="empty-state">No sample agents match that search.</div>}</div>
      </section>
    </>
  );
}

function EarningsPage() {
  const [period, setPeriod] = useState("7 days");
  const values = period === "30 days" ? [48, 37, 64, 51, 79, 58, 88] : period === "90 days" ? [61, 43, 76, 52, 69, 84, 55] : chartPoints.map((point) => point.height);
  return (
    <>
      <PageIntro eyebrow="Growth · Reports" title="Earnings" detail="Illustrative report layout; no earnings are calculated or connected." />
      <div className="earnings-metrics">
        <MetricCard title="Gross activity" value="Rs 0" note="No live records" icon={BarChart3} />
        <MetricCard title="Player payouts" value="Rs 0" note="No live records" icon={Wallet} />
        <MetricCard title="Platform earnings" value="Not available" note="Requires verified records" icon={TrendingUp} />
      </div>
      <section className="admin-panel activity-panel earnings-panel">
        <div className="table-toolbar"><PanelHeading title="Activity trend" detail="Illustrative index · not financial reporting" /><div className="filter-tabs" aria-label="Chart period">{["7 days", "30 days", "90 days"].map((item) => <Button key={item} size="sm" variant={period === item ? "secondary" : "ghost"} aria-pressed={period === item} onClick={() => setPeriod(item)}>{item}</Button>)}</div></div>
        <div className="bar-chart earnings-chart" role="img" aria-label={`Illustrative activity trend for ${period}`}>
          {values.map((height, index) => <div className="bar-column" key={`${period}-${index}`}><div className="bar-track"><div className="bar-fill" style={{ height: `${height}%` }} /></div><span>{period === "7 days" ? chartPoints[index]?.day ?? "Day" : `Week ${index + 1}`}</span></div>)}
        </div>
        <div className="table-footnote"><CircleAlert aria-hidden="true" /> Do not use this preview for financial, tax, or settlement decisions.</div>
      </section>
    </>
  );
}

function MetricCard({ title, value, note, icon: Icon }: { title: string; value: string; note: string; icon: LucideIcon }) {
  return <article className="metric-card"><span className="metric-icon"><Icon aria-hidden="true" /></span><div><span>{title}</span><strong>{value}</strong><small>{note}</small></div></article>;
}

function SettingsPage({ maintenance, emailAlerts, onMaintenanceChange, onEmailAlertsChange, saved, onSave }: { maintenance: boolean; emailAlerts: boolean; onMaintenanceChange: (value: boolean) => void; onEmailAlertsChange: (value: boolean) => void; saved: boolean; onSave: () => void }) {
  return (
    <>
      <PageIntro eyebrow="System · Preview configuration" title="Settings" detail="Temporary interface settings for previewing the admin panel." />
      <section className="admin-panel settings-panel">
        <PanelHeading title="Site controls" detail="Changes below are held only in this browser session." />
        <div className="settings-list">
          <div className="setting-row"><div className="setting-icon"><CircleAlert aria-hidden="true" /></div><div className="setting-copy"><strong>Maintenance screen</strong><span>Preview a maintenance state control; this does not affect the public site.</span></div><Switch checked={maintenance} aria-label="Preview maintenance mode" onCheckedChange={onMaintenanceChange} /></div>
          <div className="setting-row"><div className="setting-icon"><Bell aria-hidden="true" /></div><div className="setting-copy"><strong>Admin notifications</strong><span>Sample alert preference for this preview.</span></div><Switch checked={emailAlerts} aria-label="Preview admin notifications" onCheckedChange={onEmailAlertsChange} /></div>
        </div>
        <div className="settings-actions"><span className="muted-note">{saved ? <><CircleCheck aria-hidden="true" /> Preview settings saved for this session.</> : "No changes are sent to a server."}</span><Button onClick={onSave}><Check aria-hidden="true" /> Save preview settings</Button></div>
      </section>
      <section className="admin-panel security-panel"><div className="security-icon"><ShieldCheck aria-hidden="true" /></div><div><h3>Live administrator access is not set up</h3><p>Before connecting player accounts or money controls, add secure staff sign-in and protected storage. This preview does not protect or update real accounts.</p></div></section>
    </>
  );
}