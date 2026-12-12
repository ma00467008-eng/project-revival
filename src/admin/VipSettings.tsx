import { useState } from "react";
import { Crown, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEFAULT_VIP_LEVELS, VIP_CONFIG_KEY, type VipLevel } from "@/lib/server-wallet";

// Admin → Bonuses & Wager → VIP settings.
// The server (player_vip / player_vip_claim) reads this from site_settings,
// so changes reach players after you press Publish.
type VipConfig = { wagerX: number; levels: VipLevel[] };

function readCfg(): VipConfig {
  try {
    const raw = JSON.parse(localStorage.getItem(VIP_CONFIG_KEY) || "null");
    const levels = Array.isArray(raw?.levels) && raw.levels.length ? raw.levels : DEFAULT_VIP_LEVELS;
    return { wagerX: raw?.wagerX ?? 1, levels: [...levels].sort((a: VipLevel, b: VipLevel) => a.level - b.level) };
  } catch {
    return { wagerX: 1, levels: DEFAULT_VIP_LEVELS };
  }
}
const num = (v: string) => Math.max(0, Number(v.replace(/[^\d.]/g, "")) || 0);

export default function VipSettings({ onSaved }: { onSaved: (key: string, value: unknown) => void }) {
  const [cfg, setCfg] = useState<VipConfig>(readCfg);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const setLevel = (i: number, k: keyof VipLevel, v: number) =>
    setCfg((c) => ({ ...c, levels: c.levels.map((l, j) => (j === i ? { ...l, [k]: v } : l)) }));

  const save = () => {
    setErr("");
    for (let i = 1; i < cfg.levels.length; i++) {
      if ((cfg.levels[i]?.exp ?? 0) <= (cfg.levels[i - 1]?.exp ?? 0)) {
        setErr(`VIP${i + 1} needs more EXP than VIP${i}.`);
        return;
      }
    }
    const value: VipConfig = { wagerX: Math.min(50, cfg.wagerX), levels: cfg.levels.map((l, i) => ({ ...l, level: i + 1, rebate: Math.min(10, l.rebate) })) };
    localStorage.setItem(VIP_CONFIG_KEY, JSON.stringify(value));
    onSaved(VIP_CONFIG_KEY, value);
    setMsg("Saved. Press Publish to send it to players.");
    setTimeout(() => setMsg(""), 3000);
  };

  return (
    <div className="admin-panel p-5 space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2"><Crown className="w-5 h-5 text-amber-300" /> VIP settings</h3>
          <p className="text-xs text-[#8290aa]">Players earn 1 EXP for every Rs 1 they bet. Set the EXP needed for each level and its rewards.</p>
        </div>
        <Button onClick={() => setCfg({ wagerX: 1, levels: DEFAULT_VIP_LEVELS })} size="sm" className="bg-[#1e2a44] hover:bg-[#263047] text-white text-xs h-8"><RotateCcw className="w-3.5 h-3.5 mr-1" /> Defaults</Button>
      </div>

      <label className="block max-w-xs">
        <span className="block text-[11px] font-semibold text-[#8290aa] mb-1">Betting requirement on VIP rewards (x reward)</span>
        <Input value={String(cfg.wagerX)} onChange={(e) => setCfg((c) => ({ ...c, wagerX: num(e.target.value) }))} inputMode="decimal" className="bg-[#17223b] border-[#263047] text-white h-9" />
      </label>

      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-xs text-[#edf1fa]">
          <thead>
            <tr className="border-b border-[#263047] text-[#8290aa]">
              <th className="py-2 px-2">Level</th>
              <th className="py-2 px-2">EXP needed</th>
              <th className="py-2 px-2">Level up reward (Rs)</th>
              <th className="py-2 px-2">Monthly reward (Rs)</th>
              <th className="py-2 px-2">Rebate rate (%)</th>
            </tr>
          </thead>
          <tbody>
            {cfg.levels.map((l, i) => (
              <tr key={i} className="border-b border-[#263047]/50">
                <td className="py-1.5 px-2 font-bold text-amber-300">VIP{i + 1}</td>
                {(["exp", "levelUp", "monthly", "rebate"] as const).map((k) => (
                  <td key={k} className="py-1.5 px-2">
                    <Input defaultValue={String(l[k])} key={`${i}-${k}-${l[k]}`} onBlur={(e) => setLevel(i, k, num(e.target.value))} inputMode="decimal"
                      className="bg-[#17223b] border-[#263047] text-white h-8 min-w-[90px]" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {err && <p className="text-xs text-rose-400">{err}</p>}
      <div className="flex items-center gap-3">
        <Button onClick={save} className="bg-[#21d9cc] hover:bg-[#1cc4b8] text-[#0b1020] font-bold text-xs h-9">Save VIP settings</Button>
        {msg && <span className="text-xs text-emerald-400">{msg}</span>}
      </div>
    </div>
  );
}
