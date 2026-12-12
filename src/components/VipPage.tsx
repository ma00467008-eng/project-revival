// VIP page (Account > VIP), laid out like pakvip21.com/#/vip.
// Everything comes from the server: EXP = total amount bet (Rs 1 = 1 EXP),
// levels / rewards / rebate are set by admin (Bonuses & Wager > VIP settings).
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Gift, CalendarDays, Percent, Crown, Lock, CheckCircle2, ShieldCheck, Coins } from "lucide-react";
import * as SW from "@/lib/server-wallet";
import { VIP_BADGES } from "@/components/AccountMain";

const C = { bg: "#15131E", card: "#201D2B", card2: "#2A2738", line: "#38374B", text: "#E6EBF0", sub: "#9EA2A8", teal: "#07DDD1", grad: "linear-gradient(90deg,#21D9CC 0%,#BED921 100%)" };

// card colours per level
const LEVEL_BG: string[] = [
  "linear-gradient(135deg,#6E7B91 0%,#A9B6CB 100%)",
  "linear-gradient(135deg,#7E8DA6 0%,#C3CEDF 100%)",
  "linear-gradient(135deg,#B9672A 0%,#F2B77A 100%)",
  "linear-gradient(135deg,#C24B5B 0%,#F59AA5 100%)",
  "linear-gradient(135deg,#2E6FD8 0%,#7FB5FF 100%)",
  "linear-gradient(135deg,#7A3FD6 0%,#C59BFF 100%)",
  "linear-gradient(135deg,#14966B 0%,#6FE0B4 100%)",
  "linear-gradient(135deg,#C8358F 0%,#FF93D0 100%)",
  "linear-gradient(135deg,#0F8E9A 0%,#5FE3E0 100%)",
  "linear-gradient(135deg,#3651C9 0%,#8EA2FF 100%)",
  "linear-gradient(135deg,#C98A0B 0%,#FFD46B 100%)",
];

const rs = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = (n: number) => Math.floor(n).toLocaleString("en-US");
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
    toast(`Received Rs ${rs(Number(r.amount) || 0)}`);
    onRefreshBalance?.();
    load();
  };

  const level = info?.level ?? 0;
  const exp = info?.exp ?? 0;
  const levels = info?.levels ?? SW.DEFAULT_VIP_LEVELS;
  const cur = levels[sel - 1] ?? levels[0];
  const reached = !!cur && level >= cur.level;
  const levelUpDone = !!cur && !!info?.claimedLevelUp.includes(cur.level);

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
          <div className="px-4 pt-5 pb-14" style={{ background: "linear-gradient(180deg,#201D2B 0%,#15131E 100%)" }}>
            <div className="flex items-center gap-3">
              <div className="w-[60px] h-[60px] rounded-full overflow-hidden flex items-center justify-center ring-2 ring-white/10" style={{ background: avatarBg || C.card2 }}>{avatar}</div>
              <div className="flex flex-col gap-1">
                <img src={VIP_BADGES[Math.min(10, level)]} alt={`VIP ${level}`} className="h-[22px] w-auto self-start" draggable={false} />
                <span className="text-[16px] font-bold tracking-wide">{nickname}</span>
              </div>
            </div>
          </div>

          {/* exp + payout */}
          <div className="px-4 -mt-10 grid grid-cols-2 gap-3">
            <div className="rounded-xl py-3 text-center" style={{ background: C.card }}>
              <div className="text-[18px] font-bold" style={{ color: C.teal }}>{whole(exp)} <span className="text-[12px]">EXP</span></div>
              <div className="text-[12px] mt-0.5" style={{ color: C.sub }}>My experience</div>
            </div>
            <div className="rounded-xl py-3 text-center" style={{ background: C.card }}>
              <div className="text-[18px] font-bold">{info?.payoutDays ?? 0} <span className="text-[12px]">Days</span></div>
              <div className="text-[12px] mt-0.5" style={{ color: C.sub }}>Payout time</div>
            </div>
          </div>
          <p className="mx-4 mt-3 rounded-lg px-3 py-2 text-[12px] text-center" style={{ background: C.card, color: C.sub, border: `1px solid ${C.line}` }}>
            VIP level rewards are paid on the 1st of every month. Bet Rs 1 = 1 EXP.
          </p>

          {error && <p className="mx-4 mt-3 text-center text-[13px] text-rose-400">{error}</p>}

          {/* level cards */}
          <div ref={scroller} onScroll={onScroll} className="mt-4 flex gap-3 overflow-x-auto snap-x snap-mandatory px-4 pb-2" style={{ scrollbarWidth: "none" }}>
            {levels.map((l) => {
              const prevExp = 0;
              const pct = Math.max(0, Math.min(100, ((exp - prevExp) / Math.max(1, l.exp - prevExp)) * 100));
              const ok = level >= l.level;
              return (
                <div key={l.level} className="snap-center flex-shrink-0 w-[86%] rounded-2xl p-4 relative overflow-hidden" style={{ background: LEVEL_BG[Math.min(10, l.level)] }}>
                  <div className="absolute -right-6 -top-6 w-32 h-32 rounded-full bg-white/10" />
                  <div className="absolute right-6 bottom-3 opacity-25"><Crown className="w-16 h-16 text-white" /></div>
                  <div className="flex items-center gap-2">
                    <img src={VIP_BADGES[Math.min(10, l.level)]} alt="" className="h-[26px] w-auto" draggable={false} />
                    <span className={`ml-auto text-[11px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1 ${ok ? "bg-white/90 text-emerald-700" : "bg-black/25 text-white"}`}>
                      {ok ? <><CheckCircle2 className="w-3.5 h-3.5" /> Achieved</> : <><Lock className="w-3.5 h-3.5" /> Not open yet</>}
                    </span>
                  </div>
                  <div className="mt-3 text-[12px] text-white/90">{ok ? `Dear VIP${l.level} customer` : `Upgrading VIP${l.level} requires`}</div>
                  <div className="text-[13px] font-bold text-white">{ok ? "Level reached, enjoy your benefits" : `${whole(l.exp)} EXP`}</div>
                  <div className="mt-3 h-[7px] rounded-full bg-black/25 overflow-hidden">
                    <div className="h-full rounded-full bg-white" style={{ width: `${ok ? 100 : pct}%` }} />
                  </div>
                  <div className="mt-1 flex justify-between text-[11px] text-white/90">
                    <span>{whole(Math.min(exp, l.exp))}/{whole(l.exp)}</span>
                    <span>{ok ? "100%" : `${pct.toFixed(pct < 1 ? 2 : 0)}%`}</span>
                  </div>
                </div>
              );
            })}
          </div>
          {/* level dots */}
          <div className="flex justify-center gap-1.5 mt-1">
            {levels.map((l) => (
              <button key={l.level} onClick={() => goTo(l.level)} aria-label={`VIP ${l.level}`}
                className="h-1.5 rounded-full transition-all" style={{ width: sel === l.level ? 16 : 6, background: sel === l.level ? C.teal : C.line }} />
            ))}
          </div>

          {/* benefits of selected level */}
          {cur && (
            <div className="mx-4 mt-4 rounded-xl p-3" style={{ background: C.card }}>
              <div className="flex items-center gap-2 pb-2 border-b" style={{ borderColor: C.line }}>
                <Crown className="w-5 h-5" style={{ color: "#F5C64B" }} />
                <span className="font-bold text-[15px]">VIP{cur.level} Benefits level</span>
              </div>

              <Benefit icon={<Gift className="w-5 h-5" />} title="Level up rewards" desc="Each account can only receive 1 time"
                value={<><Coins className="w-4 h-4" /> {rs(cur.levelUp)}</>}
                action={
                  <ClaimBtn label={levelUpDone ? "Received" : "Receive"} disabled={!reached || levelUpDone} busy={busy === "levelup" + cur.level}
                    onClick={() => claim("levelup", cur.level)} />
                } />
              <Benefit icon={<CalendarDays className="w-5 h-5" />} title="Monthly reward" desc="Each account can only receive 1 time per month"
                value={<><Coins className="w-4 h-4" /> {rs(cur.monthly)}</>}
                action={
                  <ClaimBtn label={level === cur.level && info?.claimedMonthly ? "Received" : "Receive"}
                    disabled={level !== cur.level || !!info?.claimedMonthly} busy={busy === "monthly0"} onClick={() => claim("monthly")} />
                } />
              <Benefit icon={<Percent className="w-5 h-5" />} title="Rebate rate" desc="Increase income of rebate"
                value={<>{cur.rebate}%</>}
                action={level === cur.level ? (
                  <div className="text-right">
                    <div className="text-[11px]" style={{ color: C.sub }}>Rs {rs(info?.rebateAmount ?? 0)}</div>
                    <ClaimBtn label="Receive" disabled={(info?.rebateAmount ?? 0) <= 0} busy={busy === "rebate0"} onClick={() => claim("rebate")} />
                  </div>
                ) : null} />
              {!reached && <p className="mt-2 text-[12px] text-center" style={{ color: C.sub }}>Reach VIP{cur.level} to receive these rewards. {whole(Math.max(0, cur.exp - exp))} EXP to go.</p>}
              {reached && level !== cur.level && <p className="mt-2 text-[12px] text-center" style={{ color: C.sub }}>Monthly reward and rebate are paid for your current level (VIP{level}).</p>}
            </div>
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
                {(info?.history.length ?? 0) === 0 ? (
                  <p className="py-8 text-center text-[13px]" style={{ color: C.sub }}>No data</p>
                ) : info!.history.map((h, i) => (
                  <div key={i} className="py-2.5 border-b last:border-0 flex items-center justify-between" style={{ borderColor: C.line }}>
                    <div>
                      <div className="text-[13px] font-semibold" style={{ color: h.type === "exp" ? "#5EA3FF" : C.teal }}>{h.type === "exp" ? "Experience Bonus" : h.title}</div>
                      <div className="text-[11px]" style={{ color: C.sub }}>{h.type === "exp" ? h.title + " · " : ""}{when(h.time)}</div>
                    </div>
                    <div className="text-[14px] font-bold" style={{ color: h.type === "exp" ? "#F5C64B" : "#17B15E" }}>
                      {h.type === "exp" ? `${whole(h.amount)} EXP` : `+Rs ${rs(h.amount)}`}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-4 pb-4 space-y-3 text-[12.5px]" style={{ color: C.sub }}>
                <Rule n={1} title="Upgrade standard">Every Rs 1 you bet in any game adds 1 EXP. When your EXP reaches the level requirement you are upgraded to that VIP level automatically.</Rule>
                <Rule n={2} title="Level up rewards">Each VIP level has a one-time level up reward. You can receive the reward of every level you have reached, once per account.</Rule>
                <Rule n={3} title="Monthly reward">Your current VIP level gives a monthly reward. It can be received once every month, from the 1st of the month.</Rule>
                <Rule n={4} title="Rebate">Your current VIP level gives a rebate on the amount you bet since your last rebate. Press Receive any time to collect it.</Rule>
                <Rule n={5} title="Betting requirement">VIP rewards are added to your balance and may carry a betting requirement before withdrawal.</Rule>
                <Rule n={6} title="Fair play">Abnormal betting, cross betting or abuse can lead to rewards being cancelled.</Rule>
                <div className="flex items-center gap-2 pt-1"><ShieldCheck className="w-4 h-4" style={{ color: C.teal }} /> The final interpretation belongs to the platform.</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Benefit({ icon, title, desc, value, action }: { icon: React.ReactNode; title: string; desc: string; value: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-3 border-b last:border-0" style={{ borderColor: C.line }}>
      <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: C.card2, color: C.teal }}>{icon}</div>
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-semibold">{title}</div>
        <div className="text-[11px]" style={{ color: C.sub }}>{desc}</div>
      </div>
      <div className="flex flex-col items-end gap-1">
        <div className="flex items-center gap-1 text-[13px] font-bold px-2 py-0.5 rounded-md" style={{ color: "#F5C64B", border: "1px solid rgba(245,198,75,.4)" }}>{value}</div>
        {action}
      </div>
    </div>
  );
}

function ClaimBtn({ label, disabled, busy, onClick }: { label: string; disabled?: boolean; busy?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} disabled={disabled || busy}
      className="min-w-[72px] px-3 py-1 rounded-full text-[12px] font-bold disabled:opacity-50"
      style={disabled ? { background: "#454456", color: "#9EA2A8" } : { background: C.grad, color: "#15131E" }}>
      {busy ? "..." : label}
    </button>
  );
}

function Rule({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg p-3" style={{ background: C.card2 }}>
      <div className="text-[13px] font-bold mb-1" style={{ color: C.text }}><span style={{ color: C.teal }}>{String(n).padStart(2, "0")}</span> {title}</div>
      <div>{children}</div>
    </div>
  );
}
