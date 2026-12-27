import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

// ============================================================
// Admin → Bonuses & Wager → Agency & referral.
// Three settings the server reads from site_settings:
//   winzo_admin_site_url          real site address for invite links
//   winzo_admin_agent_commission  team commission rate + auto pay
//   winzo_admin_partner_rewards   Partner rewards tiers (Earn page)
// Saved here, then sent to every player with the Publish button.
// ============================================================

export const SITE_URL_KEY = "winzo_admin_site_url";
export const AGENT_COMMISSION_KEY = "winzo_admin_agent_commission";
export const PARTNER_REWARDS_KEY = "winzo_admin_partner_rewards";
export const AGENCY_KEYS = [SITE_URL_KEY, AGENT_COMMISSION_KEY, PARTNER_REWARDS_KEY];

type Tier = { type: number; rechargeAmount: number; betAmount: number; rewardAmount: number };
type Partner = { days: number; items: Tier[] };
type Commission = { rate: number; autoPay: boolean };

// same defaults as the partner_rewards SQL
const DEFAULT_PARTNER: Partner = {
  days: 7,
  items: [
    { type: 1, rechargeAmount: 300, betAmount: 300, rewardAmount: 30 },
    { type: 1, rechargeAmount: 500, betAmount: 500, rewardAmount: 58 },
    { type: 1, rechargeAmount: 1000, betAmount: 1000, rewardAmount: 128 },
    { type: 1, rechargeAmount: 5000, betAmount: 5000, rewardAmount: 588 },
    { type: 1, rechargeAmount: 10000, betAmount: 10000, rewardAmount: 1288 },
    { type: 2, rechargeAmount: 500, betAmount: 500, rewardAmount: 38 },
    { type: 2, rechargeAmount: 1000, betAmount: 1000, rewardAmount: 88 },
    { type: 2, rechargeAmount: 5000, betAmount: 5000, rewardAmount: 388 },
    { type: 3, rechargeAmount: 1000, betAmount: 1000, rewardAmount: 68 },
    { type: 3, rechargeAmount: 5000, betAmount: 5000, rewardAmount: 288 },
  ],
};
const DEFAULT_COMMISSION: Commission = { rate: 0.23, autoPay: false };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
const num = (v: string) => Math.max(0, Number(v.replace(/[^\d.]/g, "")) || 0);
const DEP = ["", "1st deposit", "2nd deposit", "3rd deposit"];

export default function AgencySettings({ onSaved }: { onSaved: (key: string, value: unknown) => void }) {
  const [site, setSite] = useState<string>(() => read<string>(SITE_URL_KEY, ""));
  const [comm, setComm] = useState<Commission>(() => ({ ...DEFAULT_COMMISSION, ...read<Partial<Commission>>(AGENT_COMMISSION_KEY, {}) }));
  const [partner, setPartner] = useState<Partner>(() => {
    const p = read<Partial<Partner>>(PARTNER_REWARDS_KEY, {});
    return { days: p.days ?? DEFAULT_PARTNER.days, items: Array.isArray(p.items) && p.items.length ? p.items : DEFAULT_PARTNER.items };
  });
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");

  const setTier = (i: number, k: keyof Tier, v: number) =>
    setPartner((p) => ({ ...p, items: p.items.map((t, j) => (j === i ? { ...t, [k]: v } : t)) }));

  const save = () => {
    setError("");
    let url = site.trim().replace(/\/+$/, "");
    if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
    if (url) {
      try { new URL(url); } catch { setError("The site address isn't a valid web address."); return; }
    }
    const items = partner.items
      .filter((t) => t.rechargeAmount > 0 && t.rewardAmount > 0)
      .sort((a, b) => a.type - b.type || a.rechargeAmount - b.rechargeAmount);
    const p: Partner = { days: Math.max(1, Math.round(partner.days) || 7), items };
    const c: Commission = { rate: Math.min(10, Math.max(0, comm.rate)), autoPay: comm.autoPay };
    try {
      localStorage.setItem(SITE_URL_KEY, JSON.stringify(url));
      localStorage.setItem(AGENT_COMMISSION_KEY, JSON.stringify(c));
      localStorage.setItem(PARTNER_REWARDS_KEY, JSON.stringify(p));
    } catch {}
    setSite(url);
    setComm(c);
    setPartner(p);
    onSaved(SITE_URL_KEY, url);
    onSaved(AGENT_COMMISSION_KEY, c);
    onSaved(PARTNER_REWARDS_KEY, p);
    setSaved("Saved. Press Publish to send it to all players.");
    setTimeout(() => setSaved(""), 4000);
  };

  const box = "p-4 bg-[#222121] rounded-xl border border-[#454037] space-y-3";
  const lbl = "block text-[11px] font-semibold text-[#A8A5A1] mb-1";
  const inp = "bg-[#1A1918] border-[#454037] text-white h-9";

  return (
    <div className="admin-panel p-5 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base font-bold text-[#F5F3F0]">Agency & referral</h3>
          <p className="text-xs text-[#A8A5A1]">Invitation link address, team commission and Partner rewards on the Earn page</p>
        </div>
        <div className="flex items-center gap-2">
          {saved && <span className="text-xs text-emerald-400">{saved}</span>}
          <Button onClick={save} className="bg-[#F0960E] hover:bg-[#F0960E] text-[#FFFFFF] font-bold text-xs h-8">Save agency settings</Button>
        </div>
      </div>
      {error && <p className="text-xs text-rose-400">{error}</p>}

      <div className="grid md:grid-cols-2 gap-3">
        <div className={box}>
          <div>
            <div className="text-sm font-bold text-[#F5F3F0]">Invitation link address</div>
            <div className="text-[11px] text-[#A8A5A1]">Your live site address. Every player's invitation link starts with it, even when the page is opened from a preview. Leave empty to use the address the page is open on.</div>
          </div>
          <label className="block">
            <span className={lbl}>Site address</span>
            <Input value={site} onChange={(e) => setSite(e.target.value)} placeholder="https://yoursite.com" className={inp} />
          </label>
          <p className="text-[11px] text-[#A8A5A1] break-all">Example link: {(site.trim().replace(/\/+$/, "") || "https://92flash11.site")}/register?invitationCode=12345678901</p>
        </div>

        <div className={box}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-[#F5F3F0]">Team commission</div>
              <div className="text-[11px] text-[#A8A5A1]">% of every bet made by the agent's team (levels 1–6). Shown on the Agency page, in Rebate ratio and Invitation rules.</div>
            </div>
          </div>
          <label className="block">
            <span className={lbl}>Commission rate</span>
            <div className="flex items-center gap-1.5">
              <Input defaultValue={String(comm.rate)} key={`rate-${comm.rate}`} onBlur={(e) => setComm((c) => ({ ...c, rate: num(e.target.value) }))} inputMode="decimal" className={inp} />
              <span className="text-xs text-[#A8A5A1] w-6">%</span>
            </div>
          </label>
          <div className="flex items-center justify-between gap-3 pt-1">
            <div>
              <div className="text-[12px] font-semibold text-[#F5F3F0]">Pay automatically into the wallet</div>
              <div className="text-[11px] text-[#A8A5A1]">After 12:00 AM each agent gets yesterday's commission, once per day. Turn on only if commission isn't already paid another way, or it gets paid twice.</div>
            </div>
            <Switch checked={comm.autoPay} onCheckedChange={(v) => setComm((c) => ({ ...c, autoPay: v }))} />
          </div>
          <p className="text-[11px] text-[#A8A5A1]">Example: team bets Rs 100,000 → commission Rs {(100000 * comm.rate / 100).toLocaleString()}</p>
        </div>
      </div>

      <div className={box}>
        <div>
          <div className="text-sm font-bold text-[#F5F3F0]">Partner rewards</div>
          <div className="text-[11px] text-[#A8A5A1]">When an invited player's 1st, 2nd or 3rd deposit is at least the deposit amount and they have bet the turnover, within the days below of registering, the inviter gets the reward. The highest matching row is paid, once per deposit.</div>
        </div>
        <label className="block w-40">
          <span className={lbl}>Days after registering</span>
          <Input defaultValue={String(partner.days)} key={`days-${partner.days}`} onBlur={(e) => setPartner((p) => ({ ...p, days: num(e.target.value) }))} inputMode="numeric" className={inp} />
        </label>
        {[1, 2, 3].map((type) => (
          <div key={type} className="space-y-2">
            <div className="text-[12px] font-bold text-[#F08C1A]">{DEP[type]}</div>
            {partner.items.map((t, i) => t.type !== type ? null : (
              <div key={i} className="flex items-end gap-2">
                <label className="flex-1"><span className={lbl}>Deposit from (Rs)</span>
                  <Input defaultValue={String(t.rechargeAmount)} key={`r${i}-${t.rechargeAmount}`} onBlur={(e) => setTier(i, "rechargeAmount", num(e.target.value))} inputMode="decimal" className={inp} /></label>
                <label className="flex-1"><span className={lbl}>Turnover (Rs)</span>
                  <Input defaultValue={String(t.betAmount)} key={`b${i}-${t.betAmount}`} onBlur={(e) => setTier(i, "betAmount", num(e.target.value))} inputMode="decimal" className={inp} /></label>
                <label className="flex-1"><span className={lbl}>Reward (Rs)</span>
                  <Input defaultValue={String(t.rewardAmount)} key={`w${i}-${t.rewardAmount}`} onBlur={(e) => setTier(i, "rewardAmount", num(e.target.value))} inputMode="decimal" className={inp} /></label>
                <button onClick={() => setPartner((p) => ({ ...p, items: p.items.filter((_, j) => j !== i) }))} className="h-9 w-9 flex items-center justify-center rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/30" aria-label="Remove row"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
            <Button onClick={() => setPartner((p) => ({ ...p, items: [...p.items, { type, rechargeAmount: 0, betAmount: 0, rewardAmount: 0 }] }))} className="bg-[#222121] hover:bg-[#222121] text-[#F5F3F0] text-xs h-8"><Plus className="w-3.5 h-3.5 mr-1" /> Add {DEP[type]} row</Button>
          </div>
        ))}
      </div>
    </div>
  );
}
