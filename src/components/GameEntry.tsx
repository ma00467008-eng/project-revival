import { useEffect, useState } from "react";
import type { GameItem } from "@/lib/game-catalog";

// Step 1: "Tip" confirm popup shown before entering any non-lottery game
export function EnterGameConfirm({ game, onConfirm, onCancel }: { game: GameItem; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center px-8" onClick={onCancel}>
      <div
        className="w-full max-w-[300px] rounded-2xl overflow-hidden shadow-2xl"
        style={{ background: "#2B2340", border: "1px solid #3A3152" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-5 pb-2 text-center text-[17px] font-black tracking-wide text-[#E6EBF0]">Tip</div>
        <div className="px-6 pb-6 text-center">
          <img src={game.img} alt={game.title} className="w-16 h-16 mx-auto rounded-xl object-cover mb-3 border border-white/10" />
          <p className="text-[14px] text-[#C9C3D9] leading-relaxed">
            Are you sure you want to enter <span className="font-bold text-white">{game.title}</span>?
          </p>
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
