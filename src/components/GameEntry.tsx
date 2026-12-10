import { useEffect, useState } from "react";
import type { GameItem } from "@/lib/game-catalog";

// Step 1: "Tip" confirm popup shown before entering any non-lottery game
export function EnterGameConfirm({ onConfirm, onCancel }: { game?: GameItem; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center px-8" onClick={onCancel}>
      <div
        className="w-full max-w-[300px] rounded-2xl overflow-hidden shadow-2xl"
        style={{ background: "#2B2340", border: "1px solid #3A3152" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-5 pb-2 text-center text-[17px] font-black tracking-wide text-[#E6EBF0]">Tip</div>
        <div className="px-6 pb-6 text-center">
          <p className="text-[14px] text-[#C9C3D9] leading-relaxed">Are you sure you want to join the game?</p>
        </div>
        <div className="flex border-t" style={{ borderColor: "#3A3152" }}>
          <button onClick={onCancel} className="flex-1 py-3.5 text-[15px] font-semibold text-[#9EA2A8] active:bg-white/5">
            Cancel
          </button>
          <div className="w-px" style={{ background: "#3A3152" }} />
          <button
            onClick={onConfirm}
            className="flex-1 py-3.5 text-[15px] font-black text-[#0b1021] active:opacity-80"
            style={{ background: "linear-gradient(90deg,#21D9CC,#B4F25A)" }}
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}

// Step 2: full-screen INOUT loading screen (4-7 seconds) before the game opens
export function InoutLoader({ game, durationMs }: { game: GameItem; durationMs: number }) {
  // Aviator games get the Spribe loading screen instead of INOUT
  if (game.id.startsWith("aviator")) return <SpribeLoader game={game} durationMs={durationMs} />;
  return <InoutScreen game={game} durationMs={durationMs} />;
}

function useProgress(durationMs: number) {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => {
      const p = Math.min(100, Math.round(((Date.now() - start) / durationMs) * 100));
      setPct(p);
      if (p >= 100) clearInterval(t);
    }, 60);
    return () => clearInterval(t);
  }, [durationMs]);
  return pct;
}

// Spribe-style loading screen: Aviator logo, plane, red progress bar, "Powered by SPRIBE"
function SpribeLoader({ durationMs }: { game: GameItem; durationMs: number }) {
  const pct = useProgress(durationMs);
  return (
    <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center select-none" style={{ background: "#0e0e0e" }}>
      <style>{`
        @keyframes spPlane { 0%,100% { transform: translate(0,0) rotate(-8deg); } 50% { transform: translate(6px,-8px) rotate(-12deg); } }
        @keyframes spGlow { 0%,100% { opacity: .55; } 50% { opacity: 1; } }
      `}</style>

      <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(circle at 50% 42%, rgba(229,9,20,.22) 0%, rgba(14,14,14,0) 55%)", animation: "spGlow 2s ease-in-out infinite" }} />

      <svg width="96" height="60" viewBox="0 0 96 60" style={{ animation: "spPlane 1.8s ease-in-out infinite" }} className="relative mb-2">
        <path d="M6 34 L58 26 L80 12 L88 14 L74 30 L92 30 L94 34 L74 38 L84 52 L76 54 L58 42 L8 40 Z" fill="#E50914" />
        <circle cx="90" cy="32" r="3" fill="#fff" opacity=".85" />
      </svg>

      <div
        className="relative font-black italic leading-none"
        style={{ fontSize: 54, color: "#E50914", fontFamily: "'Brush Script MT','Segoe Script',cursive", textShadow: "0 0 18px rgba(229,9,20,.55)" }}
      >
        Aviator
      </div>

      <div className="relative mt-8 w-60 h-[6px] rounded-full overflow-hidden" style={{ background: "#2a2a2a" }}>
        <div className="h-full rounded-full transition-[width] duration-100" style={{ width: `${pct}%`, background: "linear-gradient(90deg,#9b0a12,#E50914,#ff4d55)" }} />
      </div>
      <div className="relative mt-2 text-[12px] font-mono text-[#9a9a9a]">Loading... {pct}%</div>

      <div className="absolute bottom-10 flex flex-col items-center">
        <span className="text-[11px] tracking-[0.25em] uppercase text-[#7a7a7a]">Powered by</span>
        <div className="mt-1 flex items-center gap-1.5">
          <svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 2 L21 7 V17 L12 22 L3 17 V7 Z" fill="#E50914" /><path d="M8.5 9.5 Q12 6.5 15.5 9.5 Q12 12 8.5 14.5 Q12 17.5 15.5 14.5" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" /></svg>
          <span className="text-[22px] font-black tracking-[0.12em] text-white">SPRIBE</span>
        </div>
      </div>
    </div>
  );
}

function InoutScreen({ game, durationMs }: { game: GameItem; durationMs: number }) {
  const pct = useProgress(durationMs);

  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center select-none"
      style={{ background: "radial-gradient(circle at 50% 40%, #1d1630 0%, #0c0914 70%)" }}
    >
      <style>{`
        @keyframes inoutPulse { 0%,100% { transform: scale(1); filter: drop-shadow(0 0 10px rgba(255,184,0,.35)); } 50% { transform: scale(1.06); filter: drop-shadow(0 0 22px rgba(255,184,0,.7)); } }
        @keyframes inoutSpin { to { transform: rotate(360deg); } }
        @keyframes inoutShine { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
      `}</style>

      <div className="relative w-40 h-40 flex items-center justify-center">
        <div
          className="absolute inset-0 rounded-full"
          style={{ border: "3px solid rgba(255,255,255,.08)", borderTopColor: "#FFB800", borderRightColor: "#FF6A00", animation: "inoutSpin 1.1s linear infinite" }}
        />
        <div style={{ animation: "inoutPulse 1.6s ease-in-out infinite" }} className="flex flex-col items-center">
          <div className="flex items-baseline font-black italic leading-none" style={{ fontSize: 44, letterSpacing: "-1px" }}>
            <span className="text-white">IN</span>
            <span
              style={{
                background: "linear-gradient(180deg,#FFE066 0%,#FFB800 45%,#FF6A00 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              OUT
            </span>
          </div>
          <div className="text-[11px] font-bold tracking-[0.5em] text-[#C9C3D9] mt-1 pl-[0.5em]">GAMES</div>
        </div>
      </div>

      <div className="mt-8 text-[15px] font-bold text-white">{game.title}</div>
      <div className="mt-4 w-56 h-2 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,.1)" }}>
        <div
          className="h-full rounded-full transition-[width] duration-100"
          style={{
            width: `${pct}%`,
            background: "linear-gradient(90deg,#FF6A00,#FFB800,#FFE066,#FFB800,#FF6A00)",
            backgroundSize: "200% 100%",
            animation: "inoutShine 1.5s linear infinite",
          }}
        />
      </div>
      <div className="mt-2 text-[12px] font-mono text-[#9EA2A8]">Loading... {pct}%</div>
    </div>
  );
}
