import { useEffect, useState } from "react";
import { ChevronLeft, Copy, Receipt } from "lucide-react";

// ============================================================== //
// MY TOP-UP COUPONS (PakVIP style)                                //
// Each coupon gives a % gift on a deposit, up to a limit.         //
// ============================================================== //

export type CouponTab = "unused" | "used" | "expired";
export type TopUpCoupon = {
  id: string;
  rate: number; // 0.03 = 3% gift
  limit: number; // max gift in Rs
  code: string;
  firstOnly?: boolean; // only for the first deposit
  expires?: string; // YYYY-MM-DD
  usedAt?: string;
};

const T = {
  bg: "#15131E", card: "#201D2B", card2: "#282537", pill: "#38374B", border: "rgba(177,131,90,0.18)",
  text: "#E6EBF0", text2: "#D8CBBE", text3: "#6F7380",
  gradient: "linear-gradient(90deg, #B1835A 0%, #D9AD82 100%)",
};

const TABS: { key: CouponTab; label: string }[] = [
  { key: "unused", label: "Unused" },
  { key: "used", label: "Used" },
  { key: "expired", label: "Expired" },
];

export function TopUpCouponsPage({ onBack, coupons, stateOf, onUse }: {
  onBack: () => void;
  coupons: TopUpCoupon[];
  stateOf: (c: TopUpCoupon) => CouponTab;
  onUse: (c: TopUpCoupon) => void;
}) {
  const [tab, setTab] = useState<CouponTab>("unused");
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(null), 1500);
    return () => clearTimeout(t);
  }, [copied]);

  const list = coupons.filter((c) => stateOf(c) === tab);
  const count = (k: CouponTab) => coupons.filter((c) => stateOf(c) === k).length;

  const copy = async (code: string) => {
    try { await navigator.clipboard.writeText(code); } catch {}
    setCopied(code);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/85">
      <div className="relative w-full max-w-md h-full flex flex-col" style={{ backgroundColor: T.bg, color: T.text }}>
        {/* Header */}
        <div className="h-12 flex items-center justify-center border-b flex-shrink-0 relative"
          style={{ background: "linear-gradient(90deg, #FFFFFF 0%, #FFFFFF 50%, #FFFFFF 100%)", borderColor: T.border }}>
          <button onClick={onBack} className="absolute left-2 w-9 h-9 flex items-center justify-center text-[#1E2637]" aria-label="Back">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h2 className="text-[15px] font-black text-[#1E2637]">My Top-up Coupons</h2>
        </div>

        {/* Tabs */}
        <div className="px-3 pt-3 grid grid-cols-3 gap-2 flex-shrink-0">
          {TABS.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)} className="h-11 rounded-xl text-[13px] font-black border transition"
              style={tab === t.key ? { background: T.gradient, color: "#FFFFFF", borderColor: "transparent" } : { backgroundColor: T.card, color: "#4A5060", borderColor: T.border }}>
              {t.label} ({count(t.key)})
            </button>
          ))}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
          {list.length === 0 ? (
            <div className="py-14 rounded-2xl border text-center" style={{ backgroundColor: T.card, borderColor: T.border }}>
              <Receipt className="w-10 h-10 mx-auto text-[#A06BFF]/50" />
              <div className="mt-2 text-[12px]" style={{ color: T.text3 }}>No data</div>
            </div>
          ) : list.map((c) => {
            const dim = tab !== "unused";
            const pct = Math.round(c.rate * 1000) / 10;
            return (
              <div key={c.id} className={`flex rounded-2xl overflow-hidden border ${dim ? "opacity-60" : ""}`} style={{ borderColor: T.border }}>
                <div className="w-28 flex-shrink-0 flex flex-col items-center justify-center py-4 relative"
                  style={{ background: dim ? T.pill : "linear-gradient(135deg,#FFC94A,#F08C00)" }}>
                  <span className="text-[30px] leading-none font-black text-[#1E2637]">{pct}<span className="text-[16px]">%</span></span>
                  <span className="text-[11px] font-bold text-[#1E2637]/90 mt-1">Gift</span>
                  <span className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full" style={{ backgroundColor: T.bg }} />
                </div>
                <div className="flex-1 p-3 flex flex-col justify-between" style={{ backgroundColor: T.card }}>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13px] font-black text-[#1E2637]">Top-up coupon</span>
                      {c.firstOnly && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: T.gradient, color: "#FFFFFF" }}>First deposit</span>
                      )}
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: T.text2 }}>
                      Get {pct}% extra on your deposit, up to Rs {c.limit.toLocaleString()}
                    </div>
                    <button onClick={() => copy(c.code)} className="text-[11px] mt-1 flex items-center gap-1" style={{ color: T.text2 }}>
                      Code: <span className="font-bold" style={{ color: T.text }}>{c.code}</span>
                      <Copy className="w-3 h-3" />
                      {copied === c.code && <span className="text-[#A0703F]">Copied</span>}
                    </button>
                    <div className="text-[11px] mt-1" style={{ color: T.text3 }}>
                      {c.usedAt ? `Used: ${c.usedAt}` : c.expires ? `Valid until: ${c.expires}` : "No expiry"}
                    </div>
                  </div>
                  {tab === "unused" ? (
                    <button onClick={() => onUse(c)} className="self-end mt-2 px-5 h-8 rounded-full text-[12px] font-black text-[#FFFFFF]" style={{ background: T.gradient }}>Use</button>
                  ) : (
                    <span className="self-end mt-2 px-3 h-7 rounded-full text-[11px] font-bold border border-[#EADFD3] flex items-center" style={{ color: T.text2 }}>
                      {tab === "used" ? "Used" : "Expired"}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default TopUpCouponsPage;
