// VIP page (Account > VIP), laid out like pakvip21.com/#/vip with the same rules:
// bet Rs 100 = 1 EXP, one level up per day, monthly level maintenance,
// level up / monthly rewards (balance + EXP), safe and rebate rates.
// All data comes from the server; values are set in Admin > Bonuses & Wager > VIP settings.
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Gift, CalendarDays, Percent, Crown, Lock, CheckCircle2, Coins, Vault, Sparkles } from "lucide-react";
import * as SW from "@/lib/server-wallet";
import { VIP_BADGES } from "@/components/AccountMain";

const C = { bg: "#1A1918", card: "#222121", card2: "#2B2A28", line: "#454037", text: "#F5F3F0", sub: "#A8A5A1", teal: "#F08C1A", grad: "linear-gradient(90deg,#F0960E 0%,#F5B73B 100%)" };

// card colours per level
const LEVEL_BG: string[] = [
  "linear-gradient(135deg,#C9C2BA 0%,#A9B6CB 100%)",
  "linear-gradient(135deg,#7E8DA6 0%,#C3CEDF 100%)",
  "linear-gradient(135deg,#B9672A 0%,#F2B77A 100%)",
  "linear-gradient(135deg,#C24B5B 0%,#F59AA5 100%)",
  "linear-gradient(135deg,#2E6FD8 0%,#7FB5FF 100%)",
  "linear-gradient(135deg,#7A3FD6 0%,#C59BFF 100%)",
  "linear-gradient(135deg,#14966B 0%,#6FE0B4 100%)",
  "linear-gradient(135deg,#C8358F 0%,#FF93D0 100%)",
  "linear-gradient(135deg,#F0960E 0%,#F0960E 100%)",
  "linear-gradient(135deg,#3651C9 0%,#8EA2FF 100%)",
  "linear-gradient(135deg,#C98A0B 0%,#FFD46B 100%)",
];

const rs = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
const when = (iso: string) => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

export default function VipPage({ nickname, avatar, avatarBg, onClose, toast, onRefreshBalance }: {
  nickname: string;
  avatar: React.ReactNode;
  avatarBg?: string | undefined;
  onClose: () => void;
  toast: (m: string) => void;
  onRefreshBalance?: () => void;
}) {
  const [info, setInfo] = useState<SW.VipInfo | null>(null);
  const [error, setError] = useState("");
  const [sel, setSel] = useState(1);
  const [tab, setTab] = useState<"history" | "rules">("history");
  const [busy, setBusy] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const firstLoad = useRef(true);

  const load = async () => {
    const r = await SW.myVip();
    if (typeof r === "string") { setError(SW.errorText(r)); return; }
    setError("");
    setInfo(r);
    if (firstLoad.current) {
      firstLoad.current = false;
      const start = Math.min(Math.max(1, r.level + (r.level < r.levels.length ? 1 : 0)), r.levels.length);
      setSel(start);
      requestAnimationFrame(() => {
        const el = scroller.current?.children[start - 1] as HTMLElement | undefined;
        if (el && scroller.current) scroller.current.scrollLeft = el.offsetLeft - 16;
      });
    }
  };

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    load();
    const stop = SW.poll(() => { load(); }, 15000);
    return () => { document.body.style.overflow = prev; stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // keep the selected level in sync with the card in view
  const onScroll = () => {
    const box = scroller.current;
    if (!box) return;
    const w = (box.children[0] as HTMLElement | undefined)?.offsetWidth || 1;
    const i = Math.round(box.scrollLeft / (w + 12));
    const lvl = Math.min(Math.max(1, i + 1), info?.levels.length || 10);
    if (lvl !== sel) setSel(lvl);
  };
  const goTo = (lvl: number) => {
    setSel(lvl);
    const el = scroller.current?.children[lvl - 1] as HTMLElement | undefined;
    if (el && scroller.current) scroller.current.scrollTo({ left: el.offsetLeft - 16, behavior: "smooth" });
  };

  const claim = async (kind: "levelup" | "monthly" | "rebate", level = 0) => {
    if (busy) return;
    setBusy(kind + level);
    const r = await SW.vipClaim(kind, level);
    setBusy("");
    if (!r.ok) return toast(r.message || "Could not receive");
    toast(`Received${Number(r.amount) > 0 ? ` Rs ${rs(Number(r.amount))}` : ""}${Number((r as any).exp) > 0 ? ` + ${num(Number((r as any).exp))} EXP` : ""}`);
    onRefreshBalance?.();
    load();
  };

  const level = info?.level ?? 0;
  const exp = info?.exp ?? 0;
  const levels = info?.levels ?? SW.DEFAULT_VIP_LEVELS;
  const perExp = info?.betPerExp ?? SW.DEFAULT_BET_PER_EXP;
  const cur = levels[sel - 1] ?? levels[0];
  const mine = levels[level - 1];
  // level up reward to show under "My benefits": the lowest reached level not yet received, else the current one
  const luLevel = levels.find((l) => l.level <= level && !info?.claimedLevelUp.includes(l.level)) ?? mine;
  const luDone = !!luLevel && !!info?.claimedLevelUp.includes(luLevel.level);
  const monthlyDone = level >= 1 && (info?.monthlyAvailable ?? 0) <= 0 && (info?.monthlyReceived ?? 0) > 0;
  const [showAll, setShowAll] = useState(false);
  const history = (info?.history ?? []).slice(0, showAll ? 200 : 5);
  const pct = (a: number, b: number) => (b <= 0 ? 0 : a >= b ? 100 : Math.round((a / b) * 10000) / 100);

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/85">
      <div className="relative w-full max-w-md h-full flex flex-col" style={{ background: C.bg, color: C.text }}>
        {/* header */}
        <div className="h-12 flex items-center justify-center relative flex-shrink-0" style={{ background: C.card }}>
          <button onClick={onClose} className="absolute left-2 p-2" aria-label="Back"><ChevronLeft className="w-6 h-6" /></button>
          <h1 className="text-[17px] font-bold">VIP</h1>
        </div>

        <div className="flex-1 overflow-y-auto pb-8">
          {/* profile */}
          <div className="px-4 pt-5 pb-14" style={{ background: "linear-gradient(180deg,#222121 0%,#1A1918 100%)" }}>
            <div className="flex items-center gap-3">
              <div className="w-[60px] h-[60px] rounded-full overflow-hidden flex items-center justify-center ring-2 ring-[#454037]" style={{ background: avatarBg || C.card2 }}>{avatar}</div>
              <div className="flex flex-col gap-1">
                <img src={VIP_BADGES[Math.min(10, level)]} alt={`VIP ${level}`} className="h-[22px] w-auto self-start" draggable={false} />
                <span className="text-[16px] font-bold tracking-wide">{nickname}</span>
              </div>
            </div>
          </div>

          {/* exp + payout */}
          <div className="px-4 -mt-10 grid grid-cols-2 gap-3">
            <div className="rounded-xl py-3 text-center" style={{ background: C.card }}>
              <div className="text-[18px] font-bold" style={{ color: C.teal }}>{num(exp)} <span className="text-[12px]">EXP</span></div>
              <div className="text-[12px] mt-0.5" style={{ color: C.sub }}>My experience</div>
            </div>
            <div className="rounded-xl py-3 text-center" style={{ background: C.card }}>
              <div className="text-[18px] font-bold"><span style={{ color: "#B07A12" }}>{info?.payoutDays ?? 0}</span> <span className="text-[12px]">Days</span></div>
              <div className="text-[12px] mt-0.5" style={{ color: C.sub }}>Payout time</div>
            </div>
          </div>
          <p className="mx-4 mt-3 rounded-lg px-3 py-2 text-[12px] text-center" style={{ background: C.card, color: C.sub, border: `1px solid ${C.line}` }}>
            VIP level rewards are settled at 2:00 am on the 1st of every month
          </p>

          {error && <p className="mx-4 mt-3 text-center text-[13px] text-rose-400">{error}</p>}

          {/* level cards */}
          <div ref={scroller} onScroll={onScroll} className="mt-4 flex gap-3 overflow-x-auto snap-x snap-mandatory px-4 pb-2" style={{ scrollbarWidth: "none" }}>
            {levels.map((l) => {
              const isCur = l.level === level;
              const reached = l.level < level;
              const bg = LEVEL_BG[Math.min(10, l.level)];
              return (
                <div key={l.level} className="snap-center flex-shrink-0 w-[86%] rounded-2xl p-4 relative overflow-hidden text-[#F5F3F0]" style={{ background: bg }}>
                  <div className="absolute -right-6 -top-6 w-32 h-32 rounded-full bg-[#2B2A28]" />
                  <div className="absolute right-5 top-12 opacity-25"><Crown className="w-16 h-16" /></div>
                  <div className="flex items-center gap-2 relative">
                    <img src={VIP_BADGES[Math.min(10, l.level)]} alt="" className="h-[26px] w-auto" draggable={false} />
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 ${isCur || reached ? "bg-white/90 text-emerald-700" : "bg-black/25"}`}>
                      {isCur || reached ? <><CheckCircle2 className="w-3.5 h-3.5" /> Achieved</> : <><Lock className="w-3.5 h-3.5" /> Not open yet</>}
                    </span>
                  </div>

                  {isCur && (
                    <>
                      <div className="mt-3 inline-block rounded-md border border-white/50 px-2 py-0.5 text-[12px]">Dear <b>VIP{l.level}</b> customer</div>
                      <div className="mt-2 text-[12px] opacity-90">Level maintenance</div>
                      <div className="mt-1 flex justify-between text-[11px]">
                        <span className="font-bold">{num(info?.maintDone ?? 0)}/{num(info?.maintNeed ?? l.maintain)}</span>
                        <span>{pct(info?.maintDone ?? 0, info?.maintNeed ?? l.maintain)}% Completed</span>
                      </div>
                      <Bar value={pct(info?.maintDone ?? 0, info?.maintNeed ?? l.maintain)} />
                      <div className="mt-1 text-[11px] opacity-90">Incomplete will be deducted by the system [{num(info?.maintDeduct ?? l.deduct)}EXP]</div>
                    </>
                  )}
                  {reached && (
                    <>
                      <div className="mt-3 inline-block rounded-md border border-white/50 px-2 py-0.5 text-[12px]">Dear <b>VIP{l.level}</b> customer</div>
                      <div className="mt-6 text-[14px] font-bold">
                        {info?.claimedLevelUp.includes(l.level) ? `Received VIP level up bonus${l.level}` : `VIP${l.level} level up bonus can be received`}
                      </div>
                    </>
                  )}
                  {!isCur && !reached && (
                    <>
                      <div className="mt-3 text-[12px] opacity-90">Upgrading VIP{l.level} requires</div>
                      <div className="text-[14px] font-bold">{num(Math.max(0, l.exp - exp))}EXP</div>
                      <div className="mt-1 inline-block rounded-md border border-white/50 px-2 py-0.5 text-[11px]">Bet Rs{num(perExp)}=1EXP</div>
                      <Bar value={pct(exp, l.exp)} />
                      <div className="mt-1 flex justify-between text-[11px]">
                        <span className="font-bold">{num(Math.min(exp, l.exp))}/{num(l.exp)}</span>
                        <span>{num(l.exp)} EXP can be leveled up</span>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex justify-center gap-1.5 mt-1">
            {levels.map((l) => (
              <button key={l.level} onClick={() => goTo(l.level)} aria-label={`VIP ${l.level}`}
                className="h-1.5 rounded-full transition-all" style={{ width: sel === l.level ? 16 : 6, background: sel === l.level ? C.teal : C.line }} />
            ))}
          </div>

          {/* benefits of the selected level */}
          {cur && (
            <Section title={`VIP${cur.level} Benefits level`}>
              <Benefit icon={<Gift className="w-5 h-5" />} title="Level up rewards" desc="Each account can only receive 1 time" values={[cur.levelUp, cur.levelUpExp]} />
              <Benefit icon={<CalendarDays className="w-5 h-5" />} title="Monthly reward" desc="Each account can only receive 1 time per month" values={[cur.monthly, cur.monthlyExp]} />
              <Benefit icon={<Vault className="w-5 h-5" />} title="Safe" desc="Increase the extra income of the safe" pct={cur.safe} />
              <Benefit icon={<Percent className="w-5 h-5" />} title="Rebate rate" desc="Increase income of rebate" pct={cur.rebate} />
            </Section>
          )}

          {/* my benefits */}
          {mine && (
            <Section title="My benefits">
              <Benefit icon={<Gift className="w-5 h-5" />} title={luLevel && luLevel.level !== level ? `VIP${luLevel.level} level up rewards` : "Level up rewards"} desc="Each account can only receive 1 time"
                values={[luLevel?.levelUp ?? 0, luLevel?.levelUpExp ?? 0]}
                action={<ClaimBtn label={luDone ? "Received" : "Receive"} disabled={luDone} busy={busy === "levelup" + (luLevel?.level ?? 0)} onClick={() => luLevel && claim("levelup", luLevel.level)} />} />
              <Benefit icon={<CalendarDays className="w-5 h-5" />} title="Monthly reward" desc="Each account can only receive 1 time per month"
                values={[(info?.monthlyAvailable ?? 0) > 0 ? info!.monthlyAvailable : mine.monthly, mine.monthlyExp]}
                action={<ClaimBtn label={monthlyDone ? "Received" : "Receive"} disabled={(info?.monthlyAvailable ?? 0) <= 0} busy={busy === "monthly0"} onClick={() => claim("monthly")} />} />
              <Benefit icon={<Vault className="w-5 h-5" />} title="Safe" desc="Increase the extra income of the safe" pct={mine.safe} />
              <Benefit icon={<Percent className="w-5 h-5" />} title="Rebate rate" desc={`Rebate now: Rs ${rs(info?.rebateAmount ?? 0)}`} pct={mine.rebate}
                action={<ClaimBtn label="Receive" disabled={(info?.rebateAmount ?? 0) <= 0} busy={busy === "rebate0"} onClick={() => claim("rebate")} />} />
            </Section>
          )}
          {level < 1 && (
            <p className="mx-4 mt-3 text-center text-[12px]" style={{ color: C.sub }}>
              Bet Rs{num(perExp)} = 1 EXP. Reach {num(levels[0]?.exp ?? 0)} EXP to become VIP1 and unlock your benefits.
            </p>
          )}

          {/* history / rules */}
          <div className="mx-4 mt-4 rounded-xl overflow-hidden" style={{ background: C.card }}>
            <div className="grid grid-cols-2">
              {(["history", "rules"] as const).map((t) => (
                <button key={t} onClick={() => setTab(t)} className="py-3 text-[14px] font-semibold relative" style={{ color: tab === t ? C.teal : C.sub }}>
                  {t === "history" ? "History" : "Rules"}
                  {tab === t && <span className="absolute left-1/2 -translate-x-1/2 bottom-0 h-[3px] w-10 rounded-full" style={{ background: C.grad }} />}
                </button>
              ))}
            </div>
            {tab === "history" ? (
              <div className="px-3 pb-3">
                {history.length === 0 ? (
                  <p className="py-8 text-center text-[13px]" style={{ color: C.sub }}>No data</p>
                ) : history.map((h, i) => <HistoryRow key={i} h={h} />)}
                {(info?.history.length ?? 0) > 5 && (
                  <button onClick={() => setShowAll((v) => !v)} className="mt-2 w-full rounded-full py-2 text-[13px] font-semibold" style={{ border: `1px solid ${C.teal}`, color: C.teal }}>
                    {showAll ? "Show less" : "View All"}
                  </button>
                )}
              </div>
            ) : (
              <div className="px-4 pb-4 space-y-3 text-[12.5px]" style={{ color: C.sub }}>
                <div className="text-center">
                  <div className="text-[16px] font-bold" style={{ color: C.text }}>VIP privileges</div>
                  <div>VIP rule description</div>
                </div>
                <Rule title="Upgrade standard">The VIP member's experience points (valid bet amount) that meet the requirements of the corresponding rank will be promoted to the corresponding VIP level. The member's VIP data statistics period starts from 00:00:00 on the day the VIP system launched. VIP level calculation is refreshed in real time! The corresponding experience level is calculated according to valid odds {num(perExp)}:1!</Rule>
                <Rule title="Upgrade order">The VIP level that meets the corresponding requirements can be promoted by one level every day, but the VIP level cannot be promoted by leapfrogging.</Rule>
                <Rule title="Level maintenance">VIP members need to complete the maintenance requirements of the corresponding level within 30 days after the "VIP level change"; if the promotion is completed during this period, the maintenance requirements will be calculated according to the current level.</Rule>
                <Rule title="Downgrade standard">If a VIP member fails to complete the corresponding level maintenance requirements within 30 days, the system will automatically deduct the experience points corresponding to the level. If the experience points are insufficient, the level will be downgraded, and the corresponding benefits will be adjusted to the downgraded level accordingly.</Rule>
                <Rule title="Upgrade Bonus">The upgrade benefits can be claimed on the VIP page after the member reaches the VIP membership level, and each VIP member can only get the upgrade reward of each level once.</Rule>
                <Rule title="Monthly reward">VIP members can earn the highest level of VIP rewards once a month. Can only be received once a month. Prizes cannot be accumulated, and any unclaimed rewards will be refreshed on the next settlement day. When receiving the highest level of monthly rewards this month, Monthly Rewards earned in this month will be deducted, e.g. when VIP1 earns 500 and upgrades to VIP2 to receive monthly rewards, 500 will be deducted.</Rule>
                <Rule title="Real-time rebate">The higher the VIP level, the higher the return rate, all the games are calculated in real time and can be self-rewarded!</Rule>
                <Rule title="Safe">VIP members who have reached the corresponding level will get additional benefits on safe deposit based on the member's VIP level.</Rule>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Bar({ value }: { value: number }) {
  return (
    <div className="mt-2 h-[7px] rounded-full bg-black/25 overflow-hidden">
      <div className="h-full rounded-full" style={{ width: `${value}%`, background: "linear-gradient(180deg,#403C21 0%,#FFC821 100%)" }} />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-4 mt-4 rounded-xl p-3" style={{ background: C.card }}>
      <div className="flex items-center gap-2 pb-2 border-b" style={{ borderColor: C.line }}>
        <Crown className="w-5 h-5" style={{ color: "#B07A12" }} />
        <span className="font-bold text-[15px]">{title}</span>
      </div>
      {children}
    </div>
  );
}

function HistoryRow({ h }: { h: SW.VipHistory }) {
  const head: Record<SW.VipHistory["type"], string> = {
    exp: "Experience Bonus", levelup: "Successfully received", monthly: "Successfully received", rebate: "Successfully received",
    maint: "Level maintenance", upgrade: "VIP level", downgrade: "VIP level",
  };
  const color = h.type === "maint" || h.type === "downgrade" ? "#D23838" : h.type === "exp" ? "#2F6FD6" : C.teal;
  return (
    <div className="py-2.5 border-b last:border-0" style={{ borderColor: C.line }}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold" style={{ color }}>{head[h.type] ?? "VIP"}</div>
          <div className="text-[12px]" style={{ color: C.text }}>{h.title}</div>
          <div className="text-[11px]" style={{ color: C.sub }}>{when(h.time)}</div>
        </div>
        <div className="flex flex-col items-end gap-0.5 text-[13px] font-bold flex-shrink-0">
          {h.amount > 0 && <span className="flex items-center gap-1" style={{ color: "#B07A12" }}><Coins className="w-3.5 h-3.5" />{rs(h.amount)}</span>}
          {h.exp !== 0 && <span className="flex items-center gap-1" style={{ color: h.exp < 0 ? "#D23838" : "#2F6FD6" }}><Sparkles className="w-3.5 h-3.5" />{h.exp > 0 && h.type !== "exp" ? "+" : ""}{num(h.exp)} EXP</span>}
        </div>
      </div>
    </div>
  );
}

function Benefit({ icon, title, desc, values, pct, action }: { icon: React.ReactNode; title: string; desc: string; values?: [number, number]; pct?: number; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-3 border-b last:border-0" style={{ borderColor: C.line }}>
      <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: C.card2, color: C.teal }}>{icon}</div>
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-semibold">{title}</div>
        <div className="text-[11px]" style={{ color: C.sub }}>{desc}</div>
      </div>
      <div className="flex flex-col items-end gap-1">
        {values && (
          <>
            <div className="flex items-center gap-1 text-[12px] font-bold px-2 py-0.5 rounded-md" style={{ color: "#B07A12", border: "1px solid rgba(245,198,75,.4)" }}><Coins className="w-3.5 h-3.5" /> {num(values[0])}</div>
            <div className="flex items-center gap-1 text-[12px] font-bold px-2 py-0.5 rounded-md" style={{ color: "#2F6FD6", border: "1px solid rgba(94,163,255,.4)" }}><Sparkles className="w-3.5 h-3.5" /> {num(values[1])}</div>
          </>
        )}
        {pct !== undefined && <div className="text-[13px] font-bold px-2 py-0.5 rounded-md" style={{ color: "#B07A12", border: "1px solid rgba(245,198,75,.4)" }}>{pct}%</div>}
        {action}
      </div>
    </div>
  );
}

function ClaimBtn({ label, disabled, busy, onClick }: { label: string; disabled?: boolean; busy?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} disabled={disabled || busy}
      className="min-w-[72px] px-3 py-1 rounded-full text-[12px] font-bold disabled:opacity-50"
      style={disabled ? { background: "#3B3833", color: "#A8A5A1" } : { background: C.grad, color: "#FFFFFF" }}>
      {busy ? "..." : label}
    </button>
  );
}

function Rule({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg p-3" style={{ background: C.card2 }}>
      <div className="mb-1 flex justify-center">
        <span className="px-4 py-0.5 rounded-b-lg text-[13px] font-bold" style={{ background: C.grad, color: "#FFFFFF" }}>{title}</span>
      </div>
      <div>{children}</div>
    </div>
  );
}
