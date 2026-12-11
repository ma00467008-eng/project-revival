import { useEffect, useRef, useState } from "react";
import { PvPage, PvNav, PvEmpty } from "./PakvipWallet";
import * as SW from "@/lib/server-wallet";

// ============================================================
// Earn > Subordinate data, laid out like PakVIP's page:
// UID search, level and date filters, a 6-figure summary and
// one card per team member. All numbers come live from the
// server (agent_subordinates) and refresh every 15 seconds.
// ============================================================

const RAW = ".pvw .sd{padding:.32rem .32rem 1.2rem}.pvw .sd-search{height:1.06667rem;display:flex;align-items:center;background:var(--bg_color_L2);border-radius:.53333rem;padding:0 .13333rem 0 .4rem;margin-bottom:.32rem}.pvw .sd-search input{flex:1;min-width:0;height:100%;background:none;border:none;outline:none;color:var(--text_color_L1);font-size:16px}.pvw .sd-search input::placeholder{color:var(--text_color_L3);font-size:.34667rem}.pvw .sd-search button{width:1.6rem;height:.8rem;border:none;border-radius:.4rem;background:var(--grad);display:flex;align-items:center;justify-content:center;color:var(--text_color_L4)}.pvw .sd-search button svg{width:.48rem;height:.48rem}.pvw .sd-f{display:flex;gap:.26667rem;margin-bottom:.32rem}.pvw .sd-f>label{flex:1;height:1.06667rem;background:var(--bg_color_L2);border-radius:.13333rem;display:flex;align-items:center;padding:0 .32rem;position:relative}.pvw .sd-f select,.pvw .sd-f input{width:100%;height:100%;background:none;border:none;outline:none;color:var(--text_color_L1);font-size:.37333rem;appearance:none;-webkit-appearance:none;color-scheme:dark}.pvw .sd-f select option{background:#201D2B}.pvw .sd-f label:after{content:\"\";position:absolute;right:.32rem;top:50%;width:.18667rem;height:.18667rem;border-right:.02667rem solid var(--text_color_L2);border-bottom:.02667rem solid var(--text_color_L2);transform:translateY(-70%) rotate(45deg);pointer-events:none}.pvw .sd-f label.dt:after{display:none}.pvw .sd-sum{background:var(--bg_color_L2);border-radius:.26667rem;display:grid;grid-template-columns:1fr 1fr;padding:.26667rem 0;margin-bottom:.32rem;position:relative}.pvw .sd-sum:before{content:\"\";position:absolute;left:50%;top:.4rem;bottom:.4rem;border-left:.01333rem solid var(--line)}.pvw .sd-sum>div{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:.21333rem .13333rem;text-align:center}.pvw .sd-sum b{color:var(--text_color_L1);font-size:.42667rem;font-weight:500;margin-bottom:.08rem}.pvw .sd-sum span{color:var(--text_color_L2);font-size:.29333rem;line-height:.4rem}.pvw .sd-live{display:flex;align-items:center;justify-content:center;gap:.13333rem;font-size:.29333rem;color:var(--text_color_L3);margin:-.13333rem 0 .32rem}.pvw .sd-live i{width:.16rem;height:.16rem;border-radius:50%;background:var(--norm_green-color);box-shadow:0 0 .13333rem var(--norm_green-color);animation:sdp 1.6s infinite}@keyframes sdp{50%{opacity:.35}}.pvw .sd-i{background:var(--bg_color_L2);border-radius:.21333rem;padding:.32rem .32rem .21333rem;margin-bottom:.26667rem}.pvw .sd-ih{display:flex;align-items:center;justify-content:space-between;padding-bottom:.26667rem;margin-bottom:.21333rem;border-bottom:.01333rem solid var(--line)}.pvw .sd-ih .u{display:flex;align-items:center;gap:.16rem;color:var(--text_color_L1);font-size:.37333rem;background:none;border:none;padding:0}.pvw .sd-ih .u svg{width:.42667rem;height:.42667rem;color:var(--text_color_L2)}.pvw .sd-ih .lv{font-size:.29333rem;color:var(--text_color_L4);background:var(--grad);border-radius:.4rem;padding:.05333rem .26667rem}.pvw .sd-r{display:flex;justify-content:space-between;align-items:center;font-size:.32rem;padding:.10667rem 0;color:var(--text_color_L2)}.pvw .sd-r span:last-child{color:var(--text_color_L1)}.pvw .sd-r .o{color:var(--norm_secondary-color)!important}.pvw .sd-r .g{color:var(--norm_green-color)!important}.pvw .sd-msg{padding:.26667rem .32rem;margin-bottom:.26667rem;border-radius:.21333rem;background:rgba(210,56,56,.12);color:#ff8a8a;font-size:.32rem;line-height:.45rem}";
const CSS = RAW.replace(/(-?\d*\.?\d+)rem/g, (_m, n) => `calc(var(--r)*${n})`);

const money = (n: number) => `Rs${(Math.round(n * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pkDay = (offset = 0) => {
  // today's date in Pakistan time (UTC+5), shifted by offset days
  const d = new Date(Date.now() + 5 * 3600_000 + offset * 86400_000);
  return d.toISOString().slice(0, 10);
};
const ERR: Record<string, string> = {
  SERVER_NOT_READY: "Subordinate data is not switched on in the database yet. Run the agent_live SQL once, then reopen this page.",
  SESSION_EXPIRED: "Please log in again to see your subordinate data.",
};
const Search = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
);
const Copy = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
);

export default function SubordinateData({ onClose, onToast }: { onClose: () => void; onToast: (m: string) => void }) {
  const [uid, setUid] = useState("");
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState(0);
  const [day, setDay] = useState(pkDay());
  const [data, setData] = useState<SW.SubordinateData | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);

  useEffect(() => {
    setLoading(true);
    const load = () => {
      const n = ++seq.current;
      SW.agentSubordinates(day, level, query).then((r) => {
        if (n !== seq.current) return;
        setLoading(false);
        if (typeof r === "string") { setErr(ERR[r] || "Couldn't load subordinate data. Check your connection."); return; }
        setErr("");
        setData(r);
      });
    };
    return SW.poll(load, 15000);
  }, [day, level, query]);

  const copy = (t: string) => {
    navigator.clipboard?.writeText(t).then(() => onToast("UID copied!"), () => onToast(t));
  };
  const s = data?.summary;
  const live = day === pkDay();

  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto" style={{ background: "#15131E" }}>
      <div className="mx-auto max-w-md min-h-full">
        <PvPage>
          <style>{CSS}</style>
          <PvNav title="Subordinate data" onBack={onClose} />
          <div className="sd">
            <form className="sd-search" onSubmit={(e) => { e.preventDefault(); setQuery(uid.replace(/\D/g, "")); }}>
              <input value={uid} onChange={(e) => setUid(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="Search subordinate UID" />
              <button type="submit" aria-label="Search"><Search /></button>
            </form>
            <div className="sd-f">
              <label>
                <select value={level} onChange={(e) => setLevel(Number(e.target.value))} aria-label="Level">
                  <option value={0}>All</option>
                  {[1, 2, 3, 4, 5, 6].map((l) => <option key={l} value={l}>Level {l}</option>)}
                </select>
              </label>
              <label className="dt">
                <input type="date" value={day} max={pkDay()} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Date" />
              </label>
            </div>
            {err && <div className="sd-msg">{err}</div>}
            <div className="sd-sum">
              <div><b>{s?.depositors ?? 0}</b><span>Deposit number</span></div>
              <div><b>{money(s?.deposit ?? 0)}</b><span>Deposit amount</span></div>
              <div><b>{s?.bettors ?? 0}</b><span>Number of bettors</span></div>
              <div><b>{money(s?.bet ?? 0)}</b><span>Total bet</span></div>
              <div><b>{s?.first_count ?? 0}</b><span>Number of people making first deposit</span></div>
              <div><b>{money(s?.first_amount ?? 0)}</b><span>First deposit amount</span></div>
            </div>
            <div className="sd-live">
              {live && <i />}
              {live ? "Live · updates every 15 seconds" : `Data for ${day}`}
              {s ? ` · ${s.members} member${s.members === 1 ? "" : "s"}` : ""}
            </div>
            {loading && !data ? (
              <PvEmpty text="Loading…" />
            ) : !data || data.items.length === 0 ? (
              <PvEmpty text={query ? "No subordinate with that UID" : "No subordinates yet"} />
            ) : (
              data.items.map((m) => (
                <div className="sd-i" key={m.uid + m.level}>
                  <div className="sd-ih">
                    <button className="u" onClick={() => copy(m.uid)}>UID:{m.uid}<Copy /></button>
                    <span className="lv">Level {m.level}</span>
                  </div>
                  <div className="sd-r"><span>Deposit amount</span><span className="o">{money(m.deposit)}</span></div>
                  <div className="sd-r"><span>Bet amount</span><span>{money(m.bet)}</span></div>
                  <div className="sd-r"><span>Commission</span><span className="g">{money(m.commission)}</span></div>
                  <div className="sd-r"><span>Total deposits</span><span>{money(m.deposit_total)}</span></div>
                  <div className="sd-r"><span>Registered</span><span>{m.joined}</span></div>
                </div>
              ))
            )}
          </div>
        </PvPage>
      </div>
    </div>
  );
}
