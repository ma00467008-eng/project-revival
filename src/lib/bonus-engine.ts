// ================================================================== //
// BONUS + WAGER ENGINE (shared by the player site and /admin)          //
// Everything is saved in this browser (localStorage). A real-money     //
// site must run these rules on a server so players can't edit them.    //
// ================================================================== //

export type FirstDepositTier = { amount: number; bonus: number };

export type BonusConfig = {
  depositBonusEnabled: boolean;
  depositBonusPct: number; // % of the deposited amount only, on every deposit
  firstDepositEnabled: boolean;
  firstDepositTiers: FirstDepositTier[]; // highest tier <= deposit amount is used
  lossBonusEnabled: boolean;
  lossBonusPct: number; // % of yesterday's net loss, paid after 12:00 AM
  lossBonusWagerX: number; // turnover required on the loss bonus
  wagerFirstX: number; // 1st deposit: required turnover = (deposit + bonuses) x this
  wagerSecondX: number; // 2nd deposit
  wagerNextX: number; // 3rd and every later deposit
  riskFlagThreshold: number; // cross/double bet incidents before withdrawals get a warning
};

export const DEFAULT_BONUS_CONFIG: BonusConfig = {
  depositBonusEnabled: true,
  depositBonusPct: 3,
  firstDepositEnabled: true,
  firstDepositTiers: [
    { amount: 500, bonus: 50 },
    { amount: 1000, bonus: 80 },
    { amount: 3000, bonus: 210 },
    { amount: 5000, bonus: 300 },
    { amount: 10000, bonus: 500 },
    { amount: 30000, bonus: 1200 },
    { amount: 50000, bonus: 1200 },
  ],
  lossBonusEnabled: true,
  lossBonusPct: 3,
  lossBonusWagerX: 1,
  wagerFirstX: 1,
  wagerSecondX: 1,
  wagerNextX: 1,
  riskFlagThreshold: 2,
};

export const BONUS_CONFIG_KEY = "winzo_admin_bonus_config";
const ACCOUNTS_KEY = "winzo_accounts";
const ADMIN_DEPOSITS_KEY = "winzo_admin_deposits";

const ls = typeof window !== "undefined" ? window.localStorage : null;
function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = ls?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJSON(key: string, v: unknown) {
  try { ls?.setItem(key, JSON.stringify(v)); } catch {}
}
const p2 = (n: number) => String(n).padStart(2, "0");
export const stamp = (d = new Date()) =>
  `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
const dayKey = (d = new Date()) => stamp(d).slice(0, 10);
const r2 = (n: number) => Math.round(n * 100) / 100;

// ---------- config ----------
export function getBonusConfig(): BonusConfig {
  const saved = readJSON<Partial<BonusConfig>>(BONUS_CONFIG_KEY, {});
  return { ...DEFAULT_BONUS_CONFIG, ...saved, firstDepositTiers: saved.firstDepositTiers || DEFAULT_BONUS_CONFIG.firstDepositTiers };
}
export function saveBonusConfig(c: BonusConfig) {
  writeJSON(BONUS_CONFIG_KEY, { ...c, firstDepositTiers: [...c.firstDepositTiers].sort((a, b) => a.amount - b.amount) });
}

export function firstDepositBonusFor(amount: number, c = getBonusConfig()): number {
  if (!c.firstDepositEnabled) return 0;
  const tiers = [...c.firstDepositTiers].sort((a, b) => a.amount - b.amount);
  let bonus = 0;
  for (const t of tiers) if (amount >= t.amount) bonus = t.bonus;
  return bonus;
}
export function depositBonusFor(amount: number, c = getBonusConfig()): number {
  return c.depositBonusEnabled ? r2((amount * c.depositBonusPct) / 100) : 0;
}

// ---------- wager ----------
export type WagerEntry = { id: string; source: string; amount: number; reason: string; time: string };
export type WagerState = { required: number; done: number; log: WagerEntry[] };
const wagerKey = (phone: string) => `winzo_wager_${phone}`;

export function getWager(phone: string): WagerState {
  return readJSON<WagerState>(wagerKey(phone), { required: 0, done: 0, log: [] });
}
export function remainingWager(phone: string): number {
  const w = getWager(phone);
  return Math.max(0, r2(w.required - w.done));
}
export function addWager(phone: string, amount: number, source: string, reason: string) {
  if (!phone || !(amount > 0)) return;
  const w = getWager(phone);
  // a finished requirement starts fresh so old turnover doesn't count toward a new one
  if (w.done >= w.required) { w.required = 0; w.done = 0; }
  w.required = r2(w.required + amount);
  w.log = [{ id: `WG${Date.now()}${Math.floor(Math.random() * 1000)}`, source, amount: r2(amount), reason, time: stamp() }, ...w.log].slice(0, 200);
  writeJSON(wagerKey(phone), w);
}
export function clearWager(phone: string, reason: string) {
  const w = getWager(phone);
  w.log = [{ id: `WG${Date.now()}`, source: "Admin", amount: -Math.max(0, w.required - w.done), reason, time: stamp() }, ...w.log];
  w.required = 0; w.done = 0;
  writeJSON(wagerKey(phone), w);
}
function countTurnover(phone: string, amount: number) {
  const w = getWager(phone);
  if (w.required <= 0) return;
  w.done = Math.min(w.required, r2(w.done + amount)); // turnover above the requirement isn't banked
  writeJSON(wagerKey(phone), w);
}

// ---------- bets + cross / double bet detection ----------
export type BetPick = { game: string; round?: string | undefined; pick?: string | undefined };
export type RiskIncident = { type: "Cross bet" | "Double bet"; game: string; round: string; detail: string; time: string };
type RoundBet = { game: string; round: string; pick: string; amount: number; time: string };
const roundBetsKey = (phone: string) => `winzo_round_bets_${phone}`;
const riskKey = (phone: string) => `winzo_risk_${phone}`;
const dayStatsKey = (phone: string) => `winzo_daystats_${phone}`;

const OPPOSITES: Record<string, string> = { red: "green", green: "red", big: "small", small: "big", odd: "even", even: "odd" };

export function getRiskIncidents(phone: string): RiskIncident[] {
  return readJSON<RiskIncident[]>(riskKey(phone), []);
}
export function isRiskFlagged(phone: string): boolean {
  return getRiskIncidents(phone).length >= getBonusConfig().riskFlagThreshold;
}
export function clearRisk(phone: string) {
  writeJSON(riskKey(phone), []);
}

/** Call whenever a player stakes money. Counts wager turnover, daily loss stats and checks cross/double bets. */
export function recordBet(phone: string, amount: number, meta: BetPick) {
  if (!phone || !(amount > 0)) return;
  countTurnover(phone, amount);
  const stats = readJSON<Record<string, { bet: number; win: number }>>(dayStatsKey(phone), {});
  const k = dayKey();
  stats[k] = { bet: r2((stats[k]?.bet || 0) + amount), win: stats[k]?.win || 0 };
  writeJSON(dayStatsKey(phone), stats);

  if (!meta.round || !meta.pick) return;
  const pick = meta.pick.toLowerCase();
  const all = readJSON<RoundBet[]>(roundBetsKey(phone), []);
  const same = all.filter((b) => b.game === meta.game && b.round === meta.round);
  const incidents = getRiskIncidents(phone);
  const has = (t: RiskIncident["type"]) => incidents.some((i) => i.type === t && i.game === meta.game && i.round === meta.round);
  const opp = OPPOSITES[pick];
  if (opp && same.some((b) => b.pick === opp) && !has("Cross bet")) {
    incidents.unshift({ type: "Cross bet", game: meta.game, round: meta.round, detail: `Bet on both ${opp} and ${pick}`, time: stamp() });
  } else if (same.some((b) => b.pick === pick) && !has("Double bet")) {
    incidents.unshift({ type: "Double bet", game: meta.game, round: meta.round, detail: `Bet on ${pick} more than once`, time: stamp() });
  }
  writeJSON(riskKey(phone), incidents.slice(0, 100));
  writeJSON(roundBetsKey(phone), [{ game: meta.game, round: meta.round, pick, amount, time: stamp() }, ...all].slice(0, 300));
}
export function recordWin(phone: string, amount: number) {
  if (!phone || !(amount > 0)) return;
  const stats = readJSON<Record<string, { bet: number; win: number }>>(dayStatsKey(phone), {});
  const k = dayKey();
  stats[k] = { bet: stats[k]?.bet || 0, win: r2((stats[k]?.win || 0) + amount) };
  writeJSON(dayStatsKey(phone), stats);
}

// ---------- player ledger / messages (same keys the player site reads) ----------
function pushLedger(phone: string, type: string, amount: number, detail: string) {
  const key = `winzo_ledger_${phone}`;
  writeJSON(key, [{ id: `TR${Date.now()}${Math.floor(Math.random() * 9000 + 1000)}`, type, amount, time: stamp(), detail }, ...readJSON<unknown[]>(key, [])]);
}
function pushMsg(phone: string, title: string, content: string) {
  const key = `winzo_msgs_${phone}`;
  writeJSON(key, [{ id: `M${Date.now()}${Math.floor(Math.random() * 9000 + 1000)}`, title, content, time: stamp(), read: false }, ...readJSON<unknown[]>(key, [])]);
}

// ---------- deposits ----------
/** How many deposits this player already had approved (not counting `excludeId`). */
export function completedDepositCount(phone: string, excludeId?: string): number {
  const list = readJSON<{ id: string; userPhone: string; status: string }[]>(ADMIN_DEPOSITS_KEY, []);
  return list.filter((d) => d.userPhone === phone && d.status === "Completed" && d.id !== excludeId).length;
}
export function hasDeposited(phone: string): boolean {
  return completedDepositCount(phone) > 0;
}

export type DepositReward = { depositBonus: number; firstBonus: number; totalCredit: number; wagerAdded: number; depositNo: number };

/** Work out bonuses + wager for a deposit being approved. `priorCount` = approved deposits before this one. */
export function computeDepositReward(amount: number, priorCount: number, c = getBonusConfig()): DepositReward {
  const depositBonus = depositBonusFor(amount, c);
  const firstBonus = priorCount === 0 ? firstDepositBonusFor(amount, c) : 0;
  const depositNo = priorCount + 1;
  const x = depositNo === 1 ? c.wagerFirstX : depositNo === 2 ? c.wagerSecondX : c.wagerNextX;
  const totalCredit = r2(amount + depositBonus + firstBonus);
  return { depositBonus, firstBonus, totalCredit, wagerAdded: r2(totalCredit * Math.max(0, x)), depositNo };
}

/** Records ledger, message and wager for an approved deposit. Balance is credited by the caller. */
export function applyDepositReward(phone: string, orderId: string, amount: number, reward: DepositReward) {
  pushLedger(phone, "Deposit", amount, `Deposit ${orderId}`);
  if (reward.depositBonus > 0) pushLedger(phone, "Deposit bonus", reward.depositBonus, `${getBonusConfig().depositBonusPct}% deposit bonus`);
  if (reward.firstBonus > 0) pushLedger(phone, "First deposit bonus", reward.firstBonus, "First deposit bonus");
  const ord = reward.depositNo === 1 ? "1st" : reward.depositNo === 2 ? "2nd" : `${reward.depositNo}th`;
  addWager(phone, reward.wagerAdded, `${ord} deposit`, `Deposit ${orderId}: Rs ${amount} + bonus`);
  pushMsg(
    phone,
    "Deposit successful",
    `Rs ${amount.toLocaleString()} deposited.` +
      (reward.depositBonus > 0 ? ` Deposit bonus +Rs ${reward.depositBonus.toLocaleString()}.` : "") +
      (reward.firstBonus > 0 ? ` First deposit bonus +Rs ${reward.firstBonus.toLocaleString()}.` : "") +
      ` Total credited Rs ${reward.totalCredit.toLocaleString()}. Betting requirement Rs ${reward.wagerAdded.toLocaleString()}.`,
  );
}

// ---------- daily loss bonus (paid the first time the player opens the site after 12:00 AM) ----------
const lossPaidKey = (phone: string) => `winzo_lossbonus_paid_${phone}`;

/** Returns the amount credited (0 if nothing due). Caller adds it to the balance. */
export function settleLossBonus(phone: string): { amount: number; day: string } {
  const c = getBonusConfig();
  if (!phone || !c.lossBonusEnabled || !hasDeposited(phone)) return { amount: 0, day: "" };
  const stats = readJSON<Record<string, { bet: number; win: number }>>(dayStatsKey(phone), {});
  const paid = readJSON<string[]>(lossPaidKey(phone), []);
  const today = dayKey();
  let total = 0;
  let lastDay = "";
  for (const [day, s] of Object.entries(stats)) {
    if (day >= today || paid.includes(day)) continue;
    paid.push(day);
    const loss = r2(s.bet - s.win);
    if (loss <= 0) continue;
    const bonus = r2((loss * c.lossBonusPct) / 100);
    if (bonus <= 0) continue;
    total = r2(total + bonus);
    lastDay = day;
    pushLedger(phone, "Loss bonus", bonus, `${c.lossBonusPct}% of Rs ${loss.toLocaleString()} lost on ${day}`);
    pushMsg(phone, "Daily loss bonus", `You received Rs ${bonus.toLocaleString()} (${c.lossBonusPct}% of your Rs ${loss.toLocaleString()} loss on ${day}).`);
    addWager(phone, r2(bonus * Math.max(0, c.lossBonusWagerX)), "Loss bonus", `Loss bonus for ${day}`);
  }
  writeJSON(lossPaidKey(phone), paid);
  return { amount: total, day: lastDay };
}

// ---------- helpers for admin ----------
export function creditAccountBalance(phone: string, delta: number) {
  const accs = readJSON<Record<string, { balance?: number }>>(ACCOUNTS_KEY, {});
  if (!accs[phone]) return;
  accs[phone].balance = r2((accs[phone].balance || 0) + delta);
  writeJSON(ACCOUNTS_KEY, accs);
  const cur = readJSON<{ phone?: string; balance?: number } | null>("winzo_user", null);
  if (cur?.phone === phone) writeJSON("winzo_user", { ...cur, balance: accs[phone].balance });
}
export function notifyPlayer(phone: string, title: string, content: string) {
  pushMsg(phone, title, content);
}
