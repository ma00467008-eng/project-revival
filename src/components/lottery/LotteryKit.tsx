import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, Headphones, Music2, VolumeX, RefreshCw, Wallet, Volume2, Flame } from "lucide-react";

// ============================================================== //
// Shared look for the Lottery games (WinGo, TRX WinGo, K3, 5D).   //
// Everything is drawn on a 375px-wide phone layout (the same size  //
// 92coco uses) and then scaled to the exact width of the phone, so //
// the game always fills the screen with nothing cut off.           //
// ============================================================== //

export const LC = {
  bg: "#1A1918", card: "#222121", pill: "#3B3833", line: "#454037",
  text: "#F5F3F0", text2: "#A8A5A1", text3: "#666462",
  gold1: "#F5B73B", gold2: "#F0960E", main: "#F5A623",
  green: "#18B660", red: "#FB5B5B", violet: "#C86EFF", big: "#FEAA57", small: "#6EA8F4",
};
export const GOLD = `linear-gradient(180deg, ${LC.gold1}, ${LC.gold2})`;
export const GOLD_H = `linear-gradient(90deg, ${LC.gold1}, ${LC.gold2})`;

const DESIGN = 375;
const MAX = 448; // same width as the rest of the site on a computer

/** Scale factor so a 375px layout fills the phone width exactly. */
export function useLotteryScale() {
  const calc = () => (typeof window === "undefined" ? 1 : Math.min(window.innerWidth || DESIGN, MAX) / DESIGN);
  const [s, setS] = useState(calc);
  useEffect(() => {
    const f = () => setS(calc());
    f();
    window.addEventListener("resize", f);
    window.addEventListener("orientationchange", f);
    return () => { window.removeEventListener("resize", f); window.removeEventListener("orientationchange", f); };
  }, []);
  return s;
}

/** Full-screen game page. Children are laid out at 375px and scaled to fit. */
export function LotteryFrame({ children, z = 60 }: { children: ReactNode; z?: number }) {
  const fallback = useLotteryScale();
  const outer = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(fallback);
  // Scale to the real visible width of the game area (excludes the scrollbar and any
  // parent container), so nothing is pushed off the right edge on phones or laptops.
  useEffect(() => {
    const el = outer.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth || window.innerWidth || DESIGN;
      setS(Math.min(w, MAX) / DESIGN);
    };
    fit();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    ro?.observe(el);
    window.addEventListener("resize", fit);
    window.addEventListener("orientationchange", fit);
    return () => { ro?.disconnect(); window.removeEventListener("resize", fit); window.removeEventListener("orientationchange", fit); };
  }, []);
  return (
    <div ref={outer} className="lk-frame fixed inset-0 overflow-y-auto overflow-x-hidden select-none" style={{ zIndex: z, backgroundColor: LC.bg, WebkitTapHighlightColor: "transparent", scrollbarWidth: "none" }}>
      <style>{`.lk-frame::-webkit-scrollbar{display:none}`}</style>
      <div className="relative mx-auto min-h-full" style={{ width: DESIGN, zoom: s, color: LC.text, backgroundColor: LC.bg, fontSize: 14, lineHeight: 1.3, fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif" } as CSSProperties}>
        {children}
        <style>{`@keyframes lknotice { 0%, 40% { transform: translateY(0); } 50%, 90% { transform: translateY(-32px); } 100% { transform: translateY(-64px); } }`}</style>
      </div>
    </div>
  );
}

/** 46px gold bar: back, Star Club logo, support and sound. */
export function LotteryHeader({ onBack, soundOn, onSound, onSupport }: { onBack: () => void; soundOn: boolean; onSound: () => void; onSupport?: (() => void) | undefined }) {
  return (
    <div className="sticky top-0 z-30 h-[46px] flex items-center justify-center" style={{ background: GOLD_H }}>
      <button onClick={onBack} aria-label="Back" className="absolute left-[8px] top-0 h-[46px] w-[34px] flex items-center justify-center text-white"><ChevronLeft style={{ width: 24, height: 24 }} /></button>
      <div className="flex items-center gap-[4px] h-[42px]">
        <img src="/logo-92flash.png" alt="" style={{ width: 28, height: 28 }} className="object-contain" />
        <span className="font-black italic text-white" style={{ fontSize: 18, letterSpacing: 0.3, textShadow: "0 1px 2px rgba(110,60,20,.4)" }}>Star Club</span>
      </div>
      <div className="absolute right-[12px] top-0 h-[46px] flex items-center gap-[12px] text-white">
        <button onClick={onSupport} aria-label="Customer service" className="flex items-center"><Headphones style={{ width: 22, height: 22 }} /></button>
        <button onClick={onSound} aria-label="Sound" className="w-[22px] h-[22px] rounded-full border-[1.5px] border-white flex items-center justify-center" style={{ opacity: soundOn ? 1 : 0.55 }}>
          {soundOn ? <Music2 style={{ width: 12, height: 12 }} /> : <VolumeX style={{ width: 12, height: 12 }} />}
        </button>
      </div>
    </div>
  );
}

/** Gold backdrop + wallet card + notice bar (top of every lottery game). */
export function LotteryTop({ balance, onDeposit, onWithdraw, notices, onDetail, onRefresh }: {
  balance: number; onRefresh?: (() => unknown) | undefined; onDeposit?: (() => void) | undefined; onWithdraw?: (() => void) | undefined; notices: string[]; onDetail?: (() => void) | undefined;
}) {
  const [spin, setSpin] = useState(false);
  const list = notices.length ? [...notices, notices[0]!] : [""];
  return (
    <div className="relative">
      <div className="absolute inset-x-0 top-0 pointer-events-none" style={{ height: 196, background: GOLD, borderRadius: "0 0 50% 50% / 0 0 24px 24px" }} />
      <div className="relative pt-[10px] px-[13px]">
        {/* wallet */}
        <div className="rounded-[15px] bg-[#222121] text-center pt-[14px] pb-[14px] px-[20px]" style={{ boxShadow: "0 3px 10px rgba(120,70,30,.10)" }}>
          <div className="flex items-center justify-center gap-[10px]" style={{ height: 24 }}>
            <span className="font-bold" style={{ fontSize: 18, color: LC.text }}>Rs{fmt(balance)}</span>
            <button onClick={() => { setSpin(true); onRefresh?.(); setTimeout(() => setSpin(false), 700); }} aria-label="Refresh">
              <RefreshCw className={spin ? "animate-spin" : ""} style={{ width: 15, height: 15, color: "#A8A5A1" }} />
            </button>
          </div>
          <div className="flex items-center justify-center gap-[5px] mt-[4px]" style={{ fontSize: 13, color: LC.text }}>
            <Wallet style={{ width: 15, height: 15, color: "#C9783B" }} /> Wallet balance
          </div>
          <div className="flex justify-between mt-[14px] px-[6px]">
            <button onClick={onWithdraw} className="h-[35px] w-[118px] rounded-full text-white active:scale-95 transition" style={{ fontSize: 15, backgroundColor: "#F95959" }}>Withdraw</button>
            <button onClick={onDeposit} className="h-[35px] w-[118px] rounded-full text-white active:scale-95 transition" style={{ fontSize: 15, backgroundColor: LC.green }}>Deposit</button>
          </div>
        </div>
        {/* notice */}
        <div className="mt-[10px] h-[37px] rounded-full bg-[#222121] pl-[10px] pr-[6px] flex items-center gap-[6px]">
          <Volume2 style={{ width: 16, height: 16, color: LC.main }} className="shrink-0" />
          <div className="flex-1 overflow-hidden h-[32px]" style={{ fontSize: 12, lineHeight: "16px", color: LC.text }}>
            <div style={{ animation: list.length > 2 ? "lknotice 9s linear infinite" : undefined }}>
              {list.map((n, i) => <div key={i} className="h-[32px] flex items-center"><p style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{n}</p></div>)}
            </div>
          </div>
          <button onClick={onDetail} className="shrink-0 h-[25px] w-[75px] rounded-[20px] flex items-center justify-center gap-[3px]" style={{ fontSize: 12, background: "linear-gradient(97deg,#FFE7A3 9.64%,#F5B73B 84.03%)", color: "#F5F3F0" }}>
            <Flame style={{ width: 12, height: 12 }} /> Detail
          </button>
        </div>
      </div>
    </div>
  );
}

export function ClockIcon({ on, size = 44 }: { on: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 40 40" style={{ width: size, height: size }}>
      <circle cx="20" cy="20" r="19" fill={on ? "#F7DEC5" : "#E6E6E6"} />
      <circle cx="20" cy="20" r="15.5" fill={on ? "#F0960E" : "#A3A3A3"} />
      <circle cx="20" cy="17" r="12" fill="#fff" opacity=".18" />
      <path d="M20 20 L20 31" stroke={on ? "#3B1C0C" : "#2E2E2E"} strokeWidth="2" strokeLinecap="round" />
      <path d="M20 20 L12.5 13" stroke={on ? "#3B1C0C" : "#2E2E2E"} strokeWidth="2" strokeLinecap="round" />
      <path d="M20 20 L27.5 11.5" stroke={on ? "#C4252B" : "#3A3A3A"} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="20" cy="20" r="2.2" fill="#fff" />
    </svg>
  );
}

/** Four 87.5 x 90 timer cards (30s / 1Min / 3Min / 5Min ...). */
export function ModeTabs<K extends string>({ modes, value, onChange }: { modes: { key: K; top: string; bottom: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <div className="mx-[13px] mt-[12px] flex rounded-[10px] bg-[#222121] overflow-hidden" style={{ boxShadow: "0 2px 6px rgba(0,0,0,.04)" }}>
      {modes.map((m) => {
        const on = m.key === value;
        return (
          <button key={m.key} onClick={() => onChange(m.key)} className="flex-1 h-[90px] rounded-[10px] flex flex-col items-center justify-center gap-[2px]"
            style={on ? { background: GOLD, color: "#fff" } : { color: LC.text2 }}>
            <ClockIcon on={on} />
            <span className="text-center" style={{ fontSize: 12, lineHeight: "14px" }}>{m.top}<br />{m.bottom}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Game history / Chart / My history tabs (36px). */
export function RecordTabs<K extends string>({ tabs, value, onChange }: { tabs: readonly (readonly [K, string])[]; value: K; onChange: (k: K) => void }) {
  return (
    <div className="mx-[13px] mt-[14px] flex gap-[9px]">
      {tabs.map(([k, l]) => (
        <button key={k} onClick={() => onChange(k)} className="flex-1 h-[36px] rounded-[8px]"
          style={value === k ? { background: GOLD, color: "#fff", fontWeight: 500, fontSize: 14 } : { backgroundColor: "#222121", color: "#A8A5A1", fontSize: 14 }}>{l}</button>
      ))}
    </div>
  );
}

/** Previous / page / next (35px buttons) */
export function Pager({ page, total, onPage }: { page: number; total: number; onPage: (p: number) => void }) {
  const btn = (on: boolean): CSSProperties => on ? { background: GOLD, color: "#fff" } : { backgroundColor: "#2B2A28", color: LC.text3 };
  return (
    <div className="h-[70px] flex items-center justify-center gap-[24px] bg-[#222121] rounded-b-[10px]" style={{ fontSize: 13, color: LC.text2 }}>
      <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="w-[35px] h-[35px] rounded-[5px] flex items-center justify-center" style={btn(page > 1)}><ChevronLeft style={{ width: 18, height: 18 }} /></button>
      <span>{page}/{total}</span>
      <button disabled={page >= total} onClick={() => onPage(page + 1)} className="w-[35px] h-[35px] rounded-[5px] flex items-center justify-center" style={btn(page < total)}><ChevronLeft style={{ width: 18, height: 18, transform: "rotate(180deg)" }} /></button>
    </div>
  );
}

export const fmt = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ============================================================== //
// My history row (same look in every lottery game):               //
// colour tile · period ▾ / date-time · [Win]/[Lose] box + amount   //
// ============================================================== //
export type MyHistTheme = { text: string; text2: string; green: string; red: string; detailBg: string; line: string };
export const stampTime = (ms: number) => {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};
export function MyHistoryRow({ tileBg, tileText, period, time, status, amount, open, onToggle, details, theme }: {
  tileBg: string; tileText?: ReactNode; period: string; time: string;
  status: "won" | "lost" | "pending"; amount: string; open: boolean; onToggle: () => void;
  details: [string, ReactNode][]; theme: MyHistTheme;
}) {
  const col = status === "won" ? theme.green : theme.red;
  return (
    <div>
      <button className="w-full flex items-center text-left" style={{ padding: "10px 0" }} onClick={onToggle}>
        <span className="shrink-0 flex items-center justify-center text-white font-semibold"
          style={{ width: 44, height: 40, borderRadius: 8, marginRight: 11, background: tileBg, fontSize: 13, lineHeight: "14px", textAlign: "center" }}>{tileText}</span>
        <span className="flex-1 min-w-0">
          <span className="flex items-center font-bold" style={{ fontSize: 14, color: theme.text }}>
            <span className="truncate">{period}</span>
            <span style={{ fontSize: 8, marginLeft: 5, color: theme.text2, transform: open ? "rotate(180deg)" : "none" }}>▼</span>
          </span>
          <span className="block" style={{ fontSize: 12, marginTop: 4, color: theme.text2 }}>{time}</span>
        </span>
        {status !== "pending" && (
          <span className="flex flex-col items-end shrink-0" style={{ marginLeft: 8 }}>
            <span className="flex items-center justify-center" style={{ width: 72, height: 23, borderRadius: 5, border: `1px solid ${col}`, color: col, fontSize: 12 }}>
              {status === "won" ? "Win" : "Lose"}
            </span>
            <span style={{ fontSize: 13, marginTop: 4, color: col }}>{amount}</span>
          </span>
        )}
      </button>
      {open && (
        <div className="flex flex-col gap-[5px]" style={{ paddingBottom: 10 }}>
          {details.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between rounded-[5px]" style={{ height: 28, padding: "0 8px", background: theme.detailBg, fontSize: 12 }}>
              <span style={{ color: theme.text2 }}>{k}</span>
              <span className="flex items-center gap-1 truncate ml-2" style={{ color: theme.text }}>{v}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
