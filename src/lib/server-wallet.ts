// Server wallet: every balance, bet, deposit, withdrawal and wager lives in
// the Supabase database. This file is the only bridge the website uses.
import { supabase } from "@/integrations/supabase/client";

export type ServerPlayer = {
  id: string;
  phone: string;
  uid: string;
  is_admin: boolean;
  balance: number;
  total_deposit: number;
  total_withdraw: number;
  deposit_count: number;
  wager_required: number;
  wager_done: number;
  wager_left: number;
  vip: number;
  suspended: boolean;
  deposit_restricted: boolean;
  withdraw_restricted: boolean;
  notes: string;
  created_at: string;
  last_login: string | null;
  risk_count: number;
  risks?: Array<{ type: string; game: string; round: string; detail: string; time: string }>;
  wager_log?: Array<{ source: string; amount: number; reason: string; time: string }>;
};

export type RpcResult<_T = unknown> = {
  ok: boolean;
  error?: string;
  message?: string;
  player?: any;
  token?: string;
  items?: any[];
  amount?: number | string;
  left?: number | string;
  [key: string]: any;
};

const TOKEN_KEY = "winzo_token";
const ADMIN_TOKEN_KEY = "winzo_admin_token";

const MESSAGES: Record<string, string> = {
  BAD_PHONE: "Phone number must be 10 digits and start with 3",
  BAD_PASSWORD: "Password must be 6 to 16 characters",
  PHONE_TAKEN: "This phone number is already registered. Please log in.",
  BAD_LOGIN: "Wrong phone number or password",
  ACCOUNT_SUSPENDED: "This account is suspended. Please contact customer service.",
  SESSION_EXPIRED: "Your session has expired. Please log in again.",
  NOT_ADMIN: "This account does not have admin access",
  INSUFFICIENT: "Insufficient balance",
  BAD_AMOUNT: "Invalid amount",
  DUPLICATE_BET: "This bet was already placed",
  BET_NOT_FOUND: "Bet not found",
  ALREADY_SETTLED: "Bet already settled",
  DEPOSIT_RESTRICTED: "Deposits are restricted on this account. Contact customer service.",
  WITHDRAW_RESTRICTED: "Withdrawals are restricted on this account. Contact customer service.",
  DEPOSIT_MAINTENANCE: "Deposits are under maintenance. Please try again later.",
  WITHDRAW_MAINTENANCE: "Withdrawals are under maintenance. Please try again later.",
  RECHARGE_REQUIRED: "This game requires a recharge to enter. Please recharge first.",
  BAD_TRX: "Please enter a valid transaction ID",
  TRX_USED: "This transaction ID has already been submitted",
  PROOF_TOO_BIG: "Screenshot is too large. Please choose a smaller image.",
  TOO_MANY_PENDING: "You already have 5 deposits processing. Please wait for them first.",
  DUPLICATE_ORDER: "This order was already submitted",
  BAD_METHOD: "Invalid payment method",
  BAD_ACCOUNT: "Account number must be 11 digits and start with 03",
  BAD_NAME: "Please enter the full account name",
  METHOD_BOUND: "You already bound an account for this method",
  ACCOUNT_BOUND_OTHER: "This account is already bound with a different game account",
  NOT_BOUND: "Please bind an account first",
  WAGER_LEFT: "Complete your remaining wager before withdrawing",
  DAILY_LIMIT: "Daily withdrawal limit reached",
  GIFT_INVALID: "Invalid or expired gift code",
  GIFT_EXPIRED: "This gift code has expired",
  GIFT_USED: "You have already claimed this gift code",
  GIFT_CONDITION: "You don't meet the deposit requirement for this gift code",
  GIFT_LIMIT: "This gift code has been fully claimed",
  WRONG_PIN: "Wrong PIN",
  PIN_REQUIRED: "Please enter the PIN",
  PIN_LOCKED: "Too many wrong PINs. Try again in 10 minutes.",
  PIN_NOT_SET: "Security PIN is not set up on the server yet",
  PLAYER_NOT_FOUND: "Player not found",
  ORDER_NOT_FOUND: "Order not found",
  ALREADY_DECIDED: "This order was already processed",
  REASON_REQUIRED: "Please enter a reason",
  LOW_SALARY: "Not enough agent reward balance",
  SALARY_PAID: "Agent reward for this day was already added",
  NOTHING_TO_PAY: "Team deposits for this day are 0, nothing to pay",
  BAD_RATE: "Agent reward rate must be 7% or 12%",
  BAD_RANK: "Invalid agent rank",
  VIP_NOT_REACHED: "You have not reached this VIP level yet",
  VIP_CLAIMED: "You have already received this reward",
  VIP_NOTHING: "Nothing to receive yet. Keep playing to earn more.",
  NETWORK: "Network error. Please check your connection and try again.",
  SERVER_NOT_READY: "Server is not set up yet. Run the wallet SQL in Supabase.",
};

export const errorText = (code?: string) => (code && MESSAGES[code]) || code || "Something went wrong";

export const getToken = () => {
  try { return localStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; }
};
export const setToken = (t: string) => {
  try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch {}
};

export const getAdminToken = () => {
  try { return localStorage.getItem(ADMIN_TOKEN_KEY) || ""; } catch { return ""; }
};
export const setAdminToken = (t: string) => {
  try { t ? localStorage.setItem(ADMIN_TOKEN_KEY, t) : localStorage.removeItem(ADMIN_TOKEN_KEY); } catch {}
};

// ---------------------------------------------------------------- //
// live player state shared across the app                           //
// ---------------------------------------------------------------- //
let me: ServerPlayer | null = null;
const listeners = new Set<(p: ServerPlayer | null) => void>();
export const getMe = () => me;
export function setMe(p: ServerPlayer | null) {
  me = p ? normalize(p) : null;
  listeners.forEach((l) => l(me));
}
export function onMe(fn: (p: ServerPlayer | null) => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
function normalize(p: any): ServerPlayer {
  const n = (v: any) => Number(v ?? 0) || 0;
  return {
    ...p,
    balance: n(p.balance), total_deposit: n(p.total_deposit), total_withdraw: n(p.total_withdraw),
    deposit_count: n(p.deposit_count), wager_required: n(p.wager_required), wager_done: n(p.wager_done),
    wager_left: n(p.wager_left), vip: n(p.vip), risk_count: n(p.risk_count),
  };
}

export async function rpc<T = Record<string, any>>(fn: string, args: Record<string, unknown>, quiet = false): Promise<RpcResult<T>> {
  try {
    const { data, error } = await (supabase as any).rpc(fn, args);
    if (error) {
      const raw = String(error.message || "");
      const code = Object.keys(MESSAGES).find((k) => raw.includes(k))
        || (/could not find the function|does not exist/i.test(raw) ? "SERVER_NOT_READY" : "");
      if ((code === "SESSION_EXPIRED" || code === "ACCOUNT_SUSPENDED") && fn.startsWith("player_") && !quiet) sessionLost(code);
      return { ok: false, error: code || raw, message: errorText(code || raw) } as RpcResult<T>;
    }
    const out = (data || { ok: false, error: "NETWORK" }) as RpcResult<T>;
    if (!out.ok) out.message = errorText(out.error);
    if (out.player && fn.startsWith("player_") && !quiet) setMe(out.player as any);
    return out;
  } catch {
    return { ok: false, error: "NETWORK", message: errorText("NETWORK") } as RpcResult<T>;
  }
}

const lostListeners = new Set<(code: string) => void>();
export function onSessionLost(fn: (code: string) => void) {
  lostListeners.add(fn);
  return () => { lostListeners.delete(fn); };
}
function sessionLost(code: string) {
  if (!getToken()) return;
  setToken("");
  setMe(null);
  lostListeners.forEach((l) => l(code));
}

// ---------------------------------------------------------------- //
// player                                                            //
// ---------------------------------------------------------------- //
// The invitation code (11 digits) is separate from the UID (6 digits).
// The server still links teams by UID, so turn the code into the inviter's UID first.
export async function inviteToUid(code: string): Promise<string> {
  const c = (code || "").replace(/\D/g, "");
  if (!c) return "";
  try {
    const { data, error } = await (supabase as any).rpc("invite_to_uid", { p_code: c });
    if (!error && typeof data === "string" && data) return data;
  } catch {}
  return c;
}
const inviteCodeCache: Record<string, string> = {};
export async function inviteCodeFor(uid: string): Promise<string> {
  const u = (uid || "").replace(/\D/g, "");
  if (!u) return "";
  if (inviteCodeCache[u]) return inviteCodeCache[u];
  try {
    const { data, error } = await (supabase as any).rpc("invite_code_for_uid", { p_uid: u });
    if (!error && typeof data === "string" && data) { inviteCodeCache[u] = data; return data; }
  } catch {}
  return "";
}

export async function register(phone: string, password: string, invite: string) {
  const inviterUid = await inviteToUid(invite);
  const r = await rpc("player_register", { p_phone: phone, p_password: password, p_invite: inviterUid });
  if (r.ok && r.token) setToken(r.token);
  return r;
}
export async function login(phone: string, password: string) {
  const r = await rpc("player_login", { p_phone: phone, p_password: password });
  if (r.ok && r.token) setToken(r.token);
  return r;
}
export async function logout() {
  const t = getToken();
  setToken("");
  setMe(null);
  if (t) await rpc("player_logout", { p_token: t });
}
export const refreshMe = () => (getToken() ? rpc("player_me", { p_token: getToken() }) : Promise.resolve({ ok: false, error: "SESSION_EXPIRED" } as RpcResult));
export const changePassword = (oldPw: string, newPw: string) =>
  rpc("player_change_password", { p_token: getToken(), p_old: oldPw, p_new: newPw });
export const resetPassword = (newPw: string) => rpc("player_reset_password", { p_token: getToken(), p_new: newPw });
export type LedgerRow = { id: number; type: string; amount: number; detail: string; balance_after: number; created_at: string };
export async function myLedger(): Promise<LedgerRow[]> {
  const r = await rpc("player_ledger", { p_token: getToken() });
  return r.ok ? ((r.items as LedgerRow[]) || []).map((x) => ({ ...x, amount: Number(x.amount), balance_after: Number(x.balance_after) })) : [];
}
export const claimLossBonus = () => rpc("player_claim_loss_bonus", { p_token: getToken() });
export const redeemGift = (code: string) => rpc("player_redeem_gift", { p_token: getToken(), p_code: code });

// Game calls run one after another so a win never reaches the server before its bet.
let chain: Promise<unknown> = Promise.resolve();
let pending = 0;
export const gameCallsPending = () => pending > 0;
function queue<T>(fn: () => Promise<T>): Promise<T> {
  pending++;
  const next = chain.then(fn, fn).finally(() => { pending--; });
  chain = next.catch(() => undefined);
  return next;
}
export const placeBet = (betId: string, game: string, amount: number, round = "", pick = "") =>
  queue(() => rpc("player_bet", { p_token: getToken(), p_bet_id: betId, p_game: game, p_amount: amount, p_round: round, p_pick: pick }));
export const settleBet = (betId: string, win: number) =>
  queue(() => rpc("player_settle", { p_token: getToken(), p_bet_id: betId, p_win: win }));

export type ServerDeposit = { id: string; method: string; amount: number; sender: string; trx: string; status: "Pending" | "Completed" | "Rejected"; reason: string; bonus: number; created_at: string };
export type ServerWithdrawal = { id: string; method: string; amount: number; account: string; status: "Pending" | "Approved" | "Rejected"; reason: string; created_at: string };
export type ServerBound = { method: string; name: string; account: string; created_at: string };

export const createDeposit = (o: { id: string; method: string; amount: number; sender: string; trx: string; proof: string }) =>
  rpc("player_create_deposit", { p_token: getToken(), p_id: o.id, p_method: o.method, p_amount: o.amount, p_sender: o.sender, p_trx: o.trx, p_proof: o.proof });
export async function myDeposits(): Promise<ServerDeposit[]> {
  const r = await rpc("player_deposits", { p_token: getToken() });
  return r.ok ? ((r.items as ServerDeposit[]) || []).map((d) => ({ ...d, amount: Number(d.amount) })) : [];
}
export async function myWithdrawals(): Promise<ServerWithdrawal[]> {
  const r = await rpc("player_withdrawals", { p_token: getToken() });
  return r.ok ? ((r.items as ServerWithdrawal[]) || []).map((d) => ({ ...d, amount: Number(d.amount) })) : [];
}
export async function myAccounts(): Promise<ServerBound[]> {
  const r = await rpc("player_accounts", { p_token: getToken() });
  return r.ok ? (r.items as ServerBound[]) || [] : [];
}
export const bindAccount = (method: string, name: string, account: string) =>
  rpc("player_bind_account", { p_token: getToken(), p_method: method, p_name: name, p_account: account });
export const createWithdrawal = (id: string, method: string, amount: number) =>
  rpc("player_create_withdrawal", { p_token: getToken(), p_id: id, p_method: method, p_amount: amount });

// Shrinks a screenshot so it can be stored with the order and opened on any device.
export function imageToDataUrl(file: File, maxSide = 1280, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("bad image")); };
    img.src = url;
  });
}

// Calls fn now and then every `ms` while the tab is visible.
export function poll(fn: () => void, ms: number) {
  fn();
  const id = window.setInterval(() => { if (document.visibilityState === "visible") fn(); }, ms);
  const vis = () => { if (document.visibilityState === "visible") fn(); };
  document.addEventListener("visibilitychange", vis);
  return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", vis); };
}

// ---------------------------------------------------------------- //
// admin                                                             //
// ---------------------------------------------------------------- //
export async function adminLogin(phone: string, password: string) {
  const r = await rpc("player_login", { p_phone: phone, p_password: password }, true);
  if (!r.ok) return r;
  if (!r.player?.is_admin) return { ok: false, error: "NOT_ADMIN", message: errorText("NOT_ADMIN") } as RpcResult;
  setAdminToken(r.token || "");
  return r;
}
export async function adminSession(): Promise<boolean> {
  if (!getAdminToken()) return false;
  const r = await rpc("admin_check_pin", { p_token: getAdminToken(), p_pin: "" });
  // an empty PIN is never right; we only want to know the token is a live admin session
  return r.error === "PIN_REQUIRED" || r.error === "PIN_LOCKED" || r.error === "PIN_NOT_SET";
}
export const adminLogout = () => setAdminToken("");
export const adminCheckPin = (pin: string) => rpc("admin_check_pin", { p_token: getAdminToken(), p_pin: pin });
export async function adminPlayers(): Promise<ServerPlayer[] | null> {
  const r = await rpc("admin_players", { p_token: getAdminToken() });
  return r.ok ? ((r.items as any[]) || []).map(normalize) : null;
}
export async function adminDeposits(): Promise<any[] | null> {
  const r = await rpc("admin_deposits", { p_token: getAdminToken() });
  return r.ok ? (r.items as any[]) || [] : null;
}
export async function adminWithdrawals(): Promise<any[] | null> {
  const r = await rpc("admin_withdrawals", { p_token: getAdminToken() });
  return r.ok ? (r.items as any[]) || [] : null;
}
export const adminDepositProof = (id: string) => rpc("admin_deposit_proof", { p_token: getAdminToken(), p_id: id });
export const adminAdjustBalance = (pin: string, phone: string, delta: number, reason: string) =>
  rpc("admin_adjust_balance", { p_token: getAdminToken(), p_pin: pin, p_phone: phone, p_delta: delta, p_reason: reason });
export const adminUpdatePlayer = (phone: string, f: { suspended?: boolean; depositRestricted?: boolean; withdrawRestricted?: boolean; notes?: string }) =>
  rpc("admin_update_player", { p_token: getAdminToken(), p_phone: phone, p_suspended: f.suspended ?? null, p_deposit_restricted: f.depositRestricted ?? null, p_withdraw_restricted: f.withdrawRestricted ?? null, p_notes: f.notes ?? null });
export const adminDecideDeposit = (id: string, approve: boolean, reason = "") =>
  rpc("admin_decide_deposit_no_pin", { p_token: getAdminToken(), p_id: id, p_approve: approve, p_reason: reason });
export const adminDecideWithdrawal = (id: string, approve: boolean, reason = "", wager = 0) =>
  rpc("admin_decide_withdrawal_no_pin", { p_token: getAdminToken(), p_id: id, p_approve: approve, p_reason: reason, p_wager: wager });
export const adminAddWager = (phone: string, amount: number, reason: string) =>
  rpc("admin_add_wager", { p_token: getAdminToken(), p_phone: phone, p_amount: amount, p_reason: reason });
export const adminClearWager = (phone: string, reason: string) =>
  rpc("admin_clear_wager", { p_token: getAdminToken(), p_phone: phone, p_reason: reason });
export const adminClearRisk = (phone: string) => rpc("admin_clear_risk", { p_token: getAdminToken(), p_phone: phone });

// tells open admin screens to reload right away
export const ADMIN_REFRESH_EVENT = "winzo-admin-refresh";
export const adminRefreshNow = () => window.dispatchEvent(new Event(ADMIN_REFRESH_EVENT));

// ---------------------------------------------------------------- //
// agents: daily team stats, commission and salary                   //
// ---------------------------------------------------------------- //
export type AgentSide = { register: number; depositors: number; deposit: number; first: number; members: number };
export type AgentStats = { direct: AgentSide; team: AgentSide; team_bet: number; commission: number };
const emptySide: AgentSide = { register: 0, depositors: 0, deposit: 0, first: 0, members: 0 };
export const emptyAgentStats: AgentStats = { direct: emptySide, team: emptySide, team_bet: 0, commission: 0 };
const side = (x: any): AgentSide => ({
  register: Number(x?.register) || 0, depositors: Number(x?.depositors) || 0, deposit: Number(x?.deposit) || 0,
  first: Number(x?.first) || 0, members: Number(x?.members) || 0,
});
export const normAgentStats = (x: any): AgentStats => ({
  direct: side(x?.direct), team: side(x?.team), team_bet: Number(x?.team_bet) || 0, commission: Number(x?.commission) || 0,
});
export type AgentMe = {
  day: string;
  yesterday: AgentStats;
  yesterday_commission: number;
  week_commission: number;
  total_commission: number;
  salary_balance: number;
  rank: "agent" | "head";
  history: { day: string; team_bet: number; commission: number }[];
  salaries: { day: string; rate: number; base: number; amount: number; created_at: string }[];
};
export async function agentMe(): Promise<AgentMe | null> {
  if (!getToken()) return null;
  const r: any = await rpc("agent_me", { p_token: getToken() }, true);
  if (!r.ok) return null;
  return {
    day: String(r.day || ""),
    yesterday: normAgentStats(r.yesterday),
    yesterday_commission: Number(r.yesterday_commission) || 0,
    week_commission: Number(r.week_commission) || 0,
    total_commission: Number(r.total_commission) || 0,
    salary_balance: Number(r.salary_balance) || 0,
    rank: r.rank === "head" ? "head" : "agent",
    history: ((r.history as any[]) || []).map((h) => ({ day: String(h.day), team_bet: Number(h.team_bet) || 0, commission: Number(h.commission) || 0 })),
    salaries: ((r.salaries as any[]) || []).map((h) => ({ ...h, rate: Number(h.rate) || 0, base: Number(h.base) || 0, amount: Number(h.amount) || 0 })),
  };
}
export const withdrawSalary = (id: string, method: string, amount: number) =>
  rpc("agent_withdraw_salary", { p_token: getToken(), p_id: id, p_method: method, p_amount: amount });

export type AdminAgent = {
  id: string; phone: string; uid: string; rank: "agent" | "head"; balance: number; salary_balance: number; is_admin: boolean; created_at: string;
  direct_count: number; team_count: number; yesterday: AgentStats; yesterday_commission: number; total_commission: number; today: AgentStats; salary_paid_yesterday: boolean;
};
export async function adminAgents(): Promise<{ day: string; items: AdminAgent[] } | null> {
  const r: any = await rpc("admin_agents", { p_token: getAdminToken() });
  if (!r.ok) return null;
  return {
    day: String(r.day || ""),
    items: ((r.items as any[]) || []).map((a) => ({
      ...a,
      rank: a.rank === "head" ? "head" : "agent",
      balance: Number(a.balance) || 0, salary_balance: Number(a.salary_balance) || 0,
      direct_count: Number(a.direct_count) || 0, team_count: Number(a.team_count) || 0,
      yesterday: normAgentStats(a.yesterday), today: normAgentStats(a.today),
      yesterday_commission: Number(a.yesterday_commission) || 0, total_commission: Number(a.total_commission) || 0,
    })),
  };
}
export type AdminAgentDetail = {
  history: { day: string; stats: AgentStats; team_bet: number; team_deposit: number; commission: number }[];
  salaries: { day: string; rank: string; rate: number; base: number; amount: number; created_at: string }[];
  members: { phone: string; uid: string; level: number; deposit: number; joined: string }[];
};
export async function adminAgentDetail(phone: string): Promise<AdminAgentDetail | null> {
  const r: any = await rpc("admin_agent_detail", { p_token: getAdminToken(), p_phone: phone });
  if (!r.ok) return null;
  return {
    history: ((r.history as any[]) || []).map((h) => ({ day: String(h.day), stats: normAgentStats(h.stats), team_bet: Number(h.team_bet) || 0, team_deposit: Number(h.team_deposit) || 0, commission: Number(h.commission) || 0 })),
    salaries: ((r.salaries as any[]) || []).map((h) => ({ ...h, rate: Number(h.rate) || 0, base: Number(h.base) || 0, amount: Number(h.amount) || 0 })),
    members: ((r.members as any[]) || []).map((m) => ({ ...m, level: Number(m.level) || 0, deposit: Number(m.deposit) || 0 })),
  };
}
export const adminAgentSetRank = (phone: string, rank: "agent" | "head") =>
  rpc("admin_agent_set_rank", { p_token: getAdminToken(), p_phone: phone, p_rank: rank });
export const adminAgentPaySalary = (pin: string, phone: string, day: string, rate: 7 | 12, amount = 0) =>
  rpc("admin_agent_pay_salary", { p_token: getAdminToken(), p_pin: pin, p_phone: phone, p_day: day, p_rate: rate, p_amount: amount });

// ---------------------------------------------------------------- //
// partner rewards (Earn > Partner rewards)                          //
// ---------------------------------------------------------------- //
export type PartnerItem = { type: number; rechargeAmount: number; betAmount: number; rewardAmount: number };
export type PartnerRecord = {
  nickName: string; userId: string; registerTime: string;
  firstAmount: number; secondAmount: number; thirdAmount: number;
  turnover: number; status: number; // 1 waiting, 2 bonus received, 3 expired
};
export type PartnerInfo = {
  configAmount: number; numberOfInvitations: number; effectiveQuantity: number; totalAmount: number;
  days: number; invitationCode: string; items: PartnerItem[]; records: PartnerRecord[];
};
// returns the page data, or an error code string
export async function agentPartner(): Promise<PartnerInfo | string> {
  if (!getToken()) return "SESSION_EXPIRED";
  const r: any = await rpc("agent_partner", { p_token: getToken() }, true);
  if (!r.ok) return String(r.error || "NETWORK");
  const c = r.config || {};
  return {
    configAmount: Number(c.configAmount) || 0,
    numberOfInvitations: Number(c.numberOfInvitations) || 0,
    effectiveQuantity: Number(c.effectiveQuantity) || 0,
    totalAmount: Number(c.totalAmount) || 0,
    days: Number(c.days) || 0,
    invitationCode: String(c.invitationCode || ""),
    items: ((c.items as any[]) || []).map((i) => ({
      type: Number(i.type) || 1, rechargeAmount: Number(i.rechargeAmount) || 0,
      betAmount: i.betAmount == null ? -1 : Number(i.betAmount), rewardAmount: Number(i.rewardAmount) || 0,
    })),
    records: ((r.records as any[]) || []).map((x) => ({
      nickName: String(x.nickName || ""), userId: String(x.userId || ""), registerTime: String(x.registerTime || ""),
      firstAmount: Number(x.firstAmount ?? -1), secondAmount: Number(x.secondAmount ?? -1), thirdAmount: Number(x.thirdAmount ?? -1),
      turnover: Number(x.turnover) || 0, status: Number(x.status) || 1,
    })),
  };
}

// ---------------------------------------------------------------- //
// agency live data (today) and Subordinate data                     //
// ---------------------------------------------------------------- //
export type AgentLive = {
  day: string; rate: number; autoPay: boolean; paidNow: number; paidTotal: number;
  direct: AgentSide; team: AgentSide; team_bet: number; commission: number;
  payouts: { day: string; team_bet: number; amount: number }[];
};
export async function agentLive(): Promise<AgentLive | null> {
  if (!getToken()) return null;
  const r: any = await rpc("agent_live", { p_token: getToken() }, true);
  if (!r.ok) return null;
  return {
    day: String(r.day || ""), rate: Number(r.rate) || 0, autoPay: !!r.auto_pay,
    paidNow: Number(r.paid_now) || 0, paidTotal: Number(r.paid_total) || 0,
    direct: side(r.direct), team: side(r.team), team_bet: Number(r.team_bet) || 0, commission: Number(r.commission) || 0,
    payouts: ((r.payouts as any[]) || []).map((p) => ({ day: String(p.day), team_bet: Number(p.team_bet) || 0, amount: Number(p.amount) || 0 })),
  };
}
export type SubordinateItem = { uid: string; level: number; joined: string; deposit: number; bet: number; deposit_total: number; commission: number };
export type SubordinateData = {
  day: string; rate: number;
  summary: { depositors: number; deposit: number; bettors: number; bet: number; first_count: number; first_amount: number; members: number };
  items: SubordinateItem[];
};
// day = "YYYY-MM-DD" (Pakistan time), level 0 = all
export async function agentSubordinates(day: string, level: number, uid: string): Promise<SubordinateData | string> {
  if (!getToken()) return "SESSION_EXPIRED";
  const r: any = await rpc("agent_subordinates", { p_token: getToken(), p_day: day || null, p_level: level, p_uid: uid.trim() }, true);
  if (!r.ok) return String(r.error || "NETWORK");
  const s = r.summary || {};
  return {
    day: String(r.day || ""), rate: Number(r.rate) || 0,
    summary: {
      depositors: Number(s.depositors) || 0, deposit: Number(s.deposit) || 0, bettors: Number(s.bettors) || 0, bet: Number(s.bet) || 0,
      first_count: Number(s.first_count) || 0, first_amount: Number(s.first_amount) || 0, members: Number(s.members) || 0,
    },
    items: ((r.items as any[]) || []).map((i) => ({
      uid: String(i.uid || ""), level: Number(i.level) || 0, joined: String(i.joined || ""),
      deposit: Number(i.deposit) || 0, bet: Number(i.bet) || 0, deposit_total: Number(i.deposit_total) || 0, commission: Number(i.commission) || 0,
    })),
  };
}

// ---------------------------------------------------------------- //
// VIP (Account > VIP)                                               //
// ---------------------------------------------------------------- //
export type VipLevel = {
  level: number; exp: number; levelUp: number; levelUpExp: number; monthly: number; monthlyExp: number;
  safe: number; rebate: number; maintain: number; deduct: number;
};
export type VipHistory = { type: "exp" | "levelup" | "monthly" | "rebate" | "maint" | "upgrade" | "downgrade"; title: string; amount: number; exp: number; time: string };
export type VipInfo = {
  exp: number; level: number; levels: VipLevel[]; betPerExp: number; payoutDays: number;
  maintNeed: number; maintDone: number; maintDeduct: number;
  claimedLevelUp: number[]; monthlyReceived: number; monthlyAvailable: number;
  rebateRate: number; rebateBase: number; rebateAmount: number; history: VipHistory[];
};
export const VIP_CONFIG_KEY = "winzo_admin_vip_config";
// Safe rates and VIP2-VIP10 maintenance are starting points; change them in Admin > Bonuses & Wager > VIP settings.
export const DEFAULT_BET_PER_EXP = 100;
// EXP needed, level up / monthly rewards and rebate rates copied from 92dadu's VIP page (bet Rs100 = 1 EXP)
export const VIP_CONFIG_VERSION = 2;
export const DEFAULT_VIP_LEVELS: VipLevel[] = [
  { level: 1, exp: 50, levelUp: 60, levelUpExp: 0, monthly: 30, monthlyExp: 0, safe: 0.2, rebate: 0.1, maintain: 30, deduct: 10 },
  { level: 2, exp: 500, levelUp: 200, levelUpExp: 0, monthly: 100, monthlyExp: 0, safe: 0.2, rebate: 0.15, maintain: 100, deduct: 50 },
  { level: 3, exp: 5000, levelUp: 700, levelUpExp: 0, monthly: 300, monthlyExp: 0, safe: 0.25, rebate: 0.15, maintain: 1000, deduct: 500 },
  { level: 4, exp: 50000, levelUp: 1900, levelUpExp: 0, monthly: 900, monthlyExp: 0, safe: 0.25, rebate: 0.2, maintain: 10000, deduct: 5000 },
  { level: 5, exp: 200000, levelUp: 7000, levelUpExp: 0, monthly: 2500, monthlyExp: 0, safe: 0.3, rebate: 0.2, maintain: 40000, deduct: 20000 },
  { level: 6, exp: 800000, levelUp: 16900, levelUpExp: 0, monthly: 7000, monthlyExp: 0, safe: 0.3, rebate: 0.25, maintain: 160000, deduct: 80000 },
  { level: 7, exp: 5000000, levelUp: 70000, levelUpExp: 0, monthly: 29600, monthlyExp: 0, safe: 0.35, rebate: 0.25, maintain: 600000, deduct: 300000 },
  { level: 8, exp: 10000000, levelUp: 169000, levelUpExp: 0, monthly: 70000, monthlyExp: 0, safe: 0.35, rebate: 0.3, maintain: 2000000, deduct: 1000000 },
  { level: 9, exp: 50000000, levelUp: 880000, levelUpExp: 0, monthly: 369000, monthlyExp: 0, safe: 0.4, rebate: 0.35, maintain: 6000000, deduct: 3000000 },
  { level: 10, exp: 99999999, levelUp: 1890000, levelUpExp: 0, monthly: 890000, monthlyExp: 0, safe: 0.4, rebate: 0.4, maintain: 20000000, deduct: 10000000 },
];
// returns the VIP page data, or an error code string
export async function myVip(): Promise<VipInfo | string> {
  if (!getToken()) return "SESSION_EXPIRED";
  const r: any = await rpc("player_vip", { p_token: getToken() });
  if (!r.ok) return String(r.error || "NETWORK");
  const N = (x: unknown) => Number(x) || 0;
  const levels: VipLevel[] = ((r.levels as any[]) || []).map((l) => ({
    level: N(l.level), exp: N(l.exp), levelUp: N(l.levelUp), levelUpExp: N(l.levelUpExp), monthly: N(l.monthly), monthlyExp: N(l.monthlyExp),
    safe: N(l.safe), rebate: N(l.rebate), maintain: N(l.maintain), deduct: N(l.deduct),
  })).filter((l) => l.level > 0).sort((a, b) => a.level - b.level);
  return {
    exp: N(r.exp), level: N(r.level), levels: levels.length ? levels : DEFAULT_VIP_LEVELS,
    betPerExp: N(r.bet_per_exp) || DEFAULT_BET_PER_EXP, payoutDays: N(r.payout_days),
    maintNeed: N(r.maint_need), maintDone: N(r.maint_done), maintDeduct: N(r.maint_deduct),
    claimedLevelUp: ((r.claimed_levelup as any[]) || []).map(Number),
    monthlyReceived: N(r.monthly_received), monthlyAvailable: N(r.monthly_available),
    rebateRate: N(r.rebate_rate), rebateBase: N(r.rebate_base), rebateAmount: N(r.rebate_amount),
    history: ((r.history as any[]) || []).map((h) => ({ type: h.type, title: String(h.title || ""), amount: N(h.amount), exp: N(h.exp), time: String(h.time || "") })),
  };
}
export const vipClaim = (kind: "levelup" | "monthly" | "rebate", level = 0) =>
  rpc("player_vip_claim", { p_token: getToken(), p_kind: kind, p_level: level });
