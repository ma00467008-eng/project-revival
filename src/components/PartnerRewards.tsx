import { useEffect, useState } from "react";
import { PvPage, PvNav, PvEmpty } from "./PakvipWallet";
import * as SW from "@/lib/server-wallet";

// ============================================================
// Earn > Partner rewards, laid out like PakVIP's TeamPartner
// page (sizes from its CSS, rem = 1/10 phone width). Every
// number comes from the server (agent_partner): your real
// invitees, their real deposits and turnover, and the rewards
// actually credited to you. Artwork is drawn here, not copied.
// ============================================================

const RAW = ".pvw .pt-banner{min-height:3.01333rem;margin-bottom:.4rem;position:relative;padding-left:5.6rem;padding-right:.26667rem;padding-top:.53333rem;padding-bottom:.4rem;overflow:hidden;background:radial-gradient(circle at 2.1rem 1.6rem,rgba(255,255,255,.55) 0 .9rem,transparent 1.8rem),linear-gradient(90deg,#FFC98A 0%,#FFD9A6 45%,#FFE9CC 100%)}.pvw .pt-banner .art{position:absolute;left:0;top:0;width:5.4rem;height:100%}.pvw .pt-banner h2{position:relative;color:#1e2637;font-size:.34667rem;font-weight:700;line-height:1.3}.pvw .pt-banner p{position:relative;display:inline-block;min-width:3.21333rem;max-width:100%;height:.66667rem;border-radius:.8rem;background:#feaa57;color:#fff;font-size:.45333rem;margin-top:.26667rem;line-height:.66667rem;text-align:center;padding:0 .26667rem;z-index:2}.pvw .pt-main{padding:0 .32rem 1.2rem}.pvw .pt-item{height:1.17333rem;border-radius:.26667rem;background:var(--bg_color_L2);display:flex;align-items:center;justify-content:space-between;margin-bottom:.2rem;font-size:.37333rem;padding:.26667rem}.pvw .pt-item span{color:var(--text_color_L2)}.pvw .pt-item span.number{color:var(--text_color_L1)}.pvw .pt-item span.count{color:var(--norm_green-color)}.pvw .pt-item span.money{color:var(--norm_red-color);font-size:.45333rem;font-weight:bolder}.pvw .pt-entry{display:flex;align-items:center;justify-content:center;font-size:.37333rem;color:var(--text_color_L1);padding:.4rem}.pvw .pt-entry button{display:flex;align-items:center;background:none;border:none;color:inherit;font-size:inherit;padding:0}.pvw .pt-entry svg{width:.48rem;height:.48rem}.pvw .pt-title{color:var(--text_color_L1);display:flex;align-items:center;font-size:.42667rem;font-weight:700;line-height:.53333rem;margin-bottom:.2rem;height:.53333rem}.pvw .pt-title:before{content:\"\";display:inline-block;width:.08rem;height:.4rem;background:var(--main-color);margin-right:.13333rem}.pvw .pt-code{height:1.17333rem;background:var(--bg_color_L2);border-radius:.66667rem;padding:0 0 0 .53333rem;display:flex;align-items:center;justify-content:space-between;position:relative;margin-bottom:.53333rem;color:var(--text_color_L1);font-size:.37333rem;overflow:hidden}.pvw .pt-code:before{content:\"\";position:absolute;width:2.73333rem;height:1.17333rem;right:0;top:0;background:var(--main-color);border-radius:0 .66667rem .66667rem 0;z-index:0}.pvw .pt-code:after{content:\"\";display:block;width:0;height:0;border-left:.58667rem solid var(--bg_color_L2);border-bottom:1.17333rem solid transparent;position:absolute;right:2.18667rem;top:0;z-index:1}.pvw .pt-code .lk{white-space:normal;word-break:break-all;overflow:hidden;width:5.86667rem;flex:none;font-size:.32rem;line-height:.42667rem;max-height:.85333rem}.pvw .pt-code button{position:relative;z-index:2;width:2.2rem;height:100%;display:flex;align-items:center;justify-content:flex-end;padding-right:.4rem;background:none;border:none;color:var(--text_color_L4)}.pvw .pt-code button svg{width:.64rem;height:.64rem}.pvw .pt-rule{background:var(--bg_color_L2);border-radius:.13333rem;padding:.26667rem}.pvw .pt-rule-title{color:var(--text_color_L1);display:flex;align-items:center;gap:.13333rem;font-size:.42667rem;font-weight:700;line-height:.53333rem;margin-bottom:.2rem;height:.53333rem}.pvw .pt-rule-title svg{width:.64rem;height:.64rem}.pvw .pt-rule .tip{color:var(--text_color_L1);font-size:.37333rem;min-height:.53333rem;line-height:.53333rem;margin-top:.34667rem;margin-bottom:.21333rem}.pvw .pt-rule .tip span{color:var(--norm_red-color)}.pvw .pt-table{border-radius:.21333rem;overflow:hidden;border:.01333rem solid var(--bg_color_L3)}.pvw .pt-table .head{background:#EDE3D8;color:#fff;display:flex;align-items:center;line-height:.37333rem;height:.8rem;text-align:center;font-size:.37333rem;font-weight:500}.pvw .pt-table .head>div{flex:1}.pvw .pt-table .head>div.bouns{flex:none;width:2.8rem;position:relative}.pvw .pt-table .head>div.bouns:before{content:\"\";height:.45333rem;position:absolute;left:0;top:50%;transform:translateY(-50%);border-left:.01333rem solid var(--line)}.pvw .pt-table .item{display:flex}.pvw .pt-table .item+.item{border-top:.01333rem solid var(--bg_color_L3)}.pvw .pt-table .item .left{color:var(--text_color_L1);border-right:.01333rem solid var(--bg_color_L3);width:1.33333rem;flex:none;display:flex;align-items:center;justify-content:center;text-align:center;font-size:.32rem;padding:0 .08rem}.pvw .pt-table .item .right{flex:1}.pvw .pt-table .line{min-height:1.17333rem;font-size:.32rem;display:flex}.pvw .pt-table .line:nth-child(2n){background:var(--bg_color_L3)}.pvw .pt-table .line>div{padding:.13333rem 0}.pvw .pt-table .line>div:first-of-type{flex:1;display:flex;align-items:center;justify-content:center;color:var(--text_color_L2);flex-direction:column;text-align:center}.pvw .pt-table .line>div:first-of-type b{font-weight:400;color:var(--text_color_L1)}.pvw .pt-table .line>div:last-of-type{width:2.8rem;flex:none;display:flex;align-items:center;justify-content:center;border-left:.01333rem solid var(--bg_color_L3);color:var(--norm_red-color)}.pvw .pt-rule .redTip{font-size:.32rem;min-height:.53333rem;line-height:.53333rem;color:var(--norm_red-color);font-weight:600;margin-top:.18667rem;margin-bottom:.32rem}.pvw .pt-rule-text{padding:.4rem .4rem 0}.pvw .pt-rule-text p{color:var(--text_color_L2);font-size:.34667rem;line-height:.45333rem;margin-bottom:.4rem;padding-left:.34667rem;position:relative}.pvw .pt-rule-text p:before{content:\"\";display:block;position:absolute;left:0;top:.13333rem;height:.16rem;width:.16rem;border-radius:.02667rem;background:var(--main-color);transform:rotate(45deg)}.pvw .pt-rule-text p span{color:var(--norm_red-color)}.pvw .pt-msg{padding:.26667rem .32rem;margin:0 .32rem .26667rem;border-radius:.21333rem;background:rgba(210,56,56,.12);color:#ff8a8a;font-size:.32rem;line-height:.45rem}.pvw .pt-inv{padding:0 .16rem 1rem}.pvw .pt-inv ul{margin:.32rem 0;padding:0;list-style:none}.pvw .pt-inv li{padding:.4rem .26667rem;background:var(--bg_color_L2);border-radius:.16rem;color:var(--text_color_L2);font-size:.32rem;margin-bottom:.2rem;line-height:.37333rem}.pvw .pt-inv li p{display:flex;align-items:center;justify-content:space-between;margin-bottom:.45333rem}.pvw .pt-inv li p:last-child{margin-bottom:0}.pvw .pt-inv .name,.pvw .pt-inv .uid{color:var(--text_color_L1);font-size:.4rem}.pvw .pt-inv .uid{color:var(--text_color_L2)}.pvw .pt-inv .money{color:var(--norm_red-color);font-size:.37333rem;font-weight:500}.pvw .pt-inv .money.turnover{color:var(--norm_secondary-color)}.pvw .pt-inv .status{color:var(--norm_red-color);font-size:.37333rem}.pvw .pt-inv .status.ok{color:var(--norm_green-color)}.pvw .pt-load{padding:1rem 0;text-align:center;color:var(--text_color_L3);font-size:.32rem}";
const CSS = RAW.replace(/(-?\d*\.?\d+)rem/g, (_m, n) => `calc(var(--r)*${n})`);

const DEPOSIT = ["", "1st deposit", "2nd deposit", "3rd deposit"];
const money = (n: number) => `Rs${(Math.round(n * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const money0 = (n: number) => `Rs${Math.round(n).toLocaleString("en-US")}`;
const ERR: Record<string, string> = {
  SERVER_NOT_READY: "Partner rewards are not switched on in the database yet. Run the partner_rewards SQL once, then reopen this page.",
  SESSION_EXPIRED: "Please log in again to see your partner rewards.",
};

const Copy = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
);
const Book = () => (
  <svg viewBox="0 0 24 24" fill="none"><rect x="4" y="3" width="16" height="18" rx="3" fill="#B1835A" /><path d="M8 8h8M8 12h8M8 16h5" stroke="#F2F3F5" strokeWidth="1.8" strokeLinecap="round" /></svg>
);
const Chevrons = () => (
  <svg fill="none" viewBox="0 0 37 36"><path d="M11.3 26.5v-2.14l7.71-6.79-7.71-6.93V8.5l8.86 7.97 1.14 1.1-1.14 1.1z" fill="#C9C2BA" /><path d="M17.5 26.5v-2.14l7.71-6.79-7.71-6.93V8.5l8.86 7.97 1.14 1.1-1.14 1.1z" fill="#C9C2BA" /></svg>
);
const STACKS: [number, number, number][] = [[84, 198, 7], [128, 200, 9], [172, 204, 6], [216, 202, 10], [260, 200, 8], [302, 198, 6], [150, 214, 4], [238, 214, 5]];
// trophy with a gem and coin stacks, drawn for this page
const BannerArt = () => (
  <svg className="art" viewBox="0 0 400 228" preserveAspectRatio="xMinYMid slice">
    <defs>
      <linearGradient id="ptg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF1B8" /><stop offset=".45" stopColor="#F2B53A" /><stop offset="1" stopColor="#B9761B" /></linearGradient>
      <linearGradient id="ptc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFE58A" /><stop offset="1" stopColor="#D38F1E" /></linearGradient>
      <linearGradient id="ptj" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F3B6FF" /><stop offset=".5" stopColor="#A63CE0" /><stop offset="1" stopColor="#5B1596" /></linearGradient>
      <radialGradient id="ptr" cx=".5" cy=".5" r=".5"><stop offset=".6" stopColor="#fff" stopOpacity="0" /><stop offset=".8" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#FFB45E" stopOpacity="0" /></radialGradient>
    </defs>
    <circle cx="200" cy="120" r="175" fill="url(#ptr)" />
    <circle cx="200" cy="120" r="135" fill="none" stroke="#FFD18F" strokeWidth="26" opacity=".7" />
    <path d="M118 52c-46 0-46 66 8 74M282 52c46 0 46 66-8 74" fill="none" stroke="url(#ptg)" strokeWidth="14" strokeLinecap="round" />
    <path d="M110 34h180c0 70-30 110-90 116-60-6-90-46-90-116z" fill="url(#ptg)" />
    <path d="M128 40h22c-2 50 10 86 40 104-40-8-62-48-62-104z" fill="#fff" opacity=".35" />
    <rect x="186" y="148" width="28" height="22" fill="#C98A25" />
    <path d="M200 58l30 24-30 44-30-44z" fill="url(#ptj)" stroke="#FCE7FF" strokeWidth="2" />
    <path d="M200 58l-12 24h24z" fill="#fff" opacity=".45" />
    {STACKS.map(([x, y, n], i) => (
      <g key={i}>
        {Array.from({ length: n }, (_, k) => (
          <g key={k} transform={`translate(${x},${y - k * 9})`}>
            <ellipse cx="0" cy="4" rx="19" ry="7" fill="#B8761A" />
            <ellipse cx="0" cy="0" rx="19" ry="7" fill="url(#ptc)" />
          </g>
        ))}
      </g>
    ))}
  </svg>
);

function Tier({ list, type }: { list: SW.PartnerItem[]; type: number }) {
  if (!list.length) return null;
  return (
    <div className="item">
      <div className="left">{DEPOSIT[type]}</div>
      <div className="right">
        {list.map((a, i) => {
          const next = list[i + 1];
          return (
            <div className="line" key={i}>
              <div>
                {next ? (
                  <span><b>{money0(a.rechargeAmount)}</b> ≤ Amount&lt;<b>{money0(next.rechargeAmount)}</b></span>
                ) : (
                  <span>Amount ≥ <b>{money0(a.rechargeAmount)}</b></span>
                )}
                {a.betAmount >= 0 && <span>and Turnover ≥ <b>{money0(a.betAmount)}</b></span>}
              </div>
              <div>{money0(a.rewardAmount)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function PartnerRewards({ inviteLink, onClose, onToast, onRewarded }: {
  inviteLink: string;
  onClose: () => void;
  onToast: (m: string) => void;
  onRewarded?: () => void;
}) {
  const [info, setInfo] = useState<SW.PartnerInfo | null>(null);
  const [err, setErr] = useState("");
  const [page, setPage] = useState<"main" | "record">("main");

  useEffect(() => {
    let last = -1;
    const load = () =>
      SW.agentPartner().then((r) => {
        if (typeof r === "string") { setErr(r); return; }
        setErr("");
        setInfo(r);
        if (last >= 0 && r.totalAmount > last) onRewarded?.();
        if (last < 0 && r.totalAmount > 0) onRewarded?.();
        last = r.totalAmount;
      });
    return SW.poll(load, 30000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copy = async (t: string) => {
    try { await navigator.clipboard.writeText(t); } catch { /* ignore */ }
    onToast("Copy successful");
  };

  const items = info?.items ?? [];
  const byType = (t: number) => items.filter((x) => x.type === t).sort((a, b) => a.rechargeAmount - b.rechargeAmount);
  const first = items.slice().sort((a, b) => a.type - b.type || a.rechargeAmount - b.rechargeAmount)[0];
  const errText = err ? (ERR[err] ?? "Could not load partner rewards. Please try again.") : "";

  const shell = (title: string, back: () => void, body: React.ReactNode) => (
    <div className="fixed inset-0 z-[70] overflow-y-auto" style={{ background: "#F2F3F5" }}>
      <div className="mx-auto max-w-md min-h-full">
        <PvPage>
          <style>{CSS}</style>
          <PvNav title={title} onBack={back} />
          {body}
        </PvPage>
      </div>
    </div>
  );

  if (page === "record") {
    const list = info?.records ?? [];
    return shell("Invitation record", () => setPage("main"), (
      <div className="pt-inv">
        {errText && <div className="pt-msg" style={{ margin: "12px 0 0" }}>{errText}</div>}
        {!info && !err ? <div className="pt-load">Loading…</div> : list.length === 0 ? <PvEmpty text="No invitations yet" /> : (
          <ul>
            {list.map((t) => (
              <li key={t.userId}>
                <p><span className="name">{t.nickName}</span><span className="uid">UID:{t.userId}</span></p>
                <p><span>Registration time</span><span>{t.registerTime}</span></p>
                {t.firstAmount > -1 && <p><span>1st deposit amount</span><span className="money">{money(t.firstAmount)}</span></p>}
                {t.secondAmount > -1 && <p><span>2nd deposit amount</span><span className="money">{money(t.secondAmount)}</span></p>}
                {t.thirdAmount > -1 && <p><span>3rd deposit amount</span><span className="money">{money(t.thirdAmount)}</span></p>}
                {t.status < 2 ? (
                  <p><span>Turnover</span><span className="money turnover">{money(t.turnover)}</span></p>
                ) : (
                  <p><span>Status</span><span className={`status ${t.status === 2 ? "ok" : ""}`}>{t.status === 3 ? "Expired" : "bonus received"}</span></p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    ));
  }

  return shell("Partner rewards", onClose, (
    <>
      <div className="pt-banner">
        <BannerArt />
        <h2>Invite friends to get max rewards</h2>
        <p>{money(info?.configAmount ?? 0)}</p>
      </div>
      {errText && <div className="pt-msg">{errText}</div>}
      <div className="pt-main">
        <div className="pt-item"><span>Invitation count</span><span className="number">{info?.numberOfInvitations ?? 0}</span></div>
        <div className="pt-item"><span>Effective Invitation count</span><span className="count">{info?.effectiveQuantity ?? 0}</span></div>
        <div className="pt-item"><span>Invitation total bonus</span><span className="money">{money(info?.totalAmount ?? 0)}</span></div>
        <div className="pt-entry"><button onClick={() => setPage("record")}>Invitation record <Chevrons /></button></div>
        <div className="pt-title">INVITATION LINK</div>
        <div className="pt-code">
          <span className="lk">{inviteLink}</span>
          <button onClick={() => copy(inviteLink)} aria-label="Copy invitation link"><Copy /></button>
        </div>
        <div className="pt-rule">
          <div className="pt-rule-title"><Book /><span>Invitation rules</span></div>
          <div className="tip">If you invites player A, with in <span>{info?.days ?? 0}</span> Day</div>
          <div className="pt-table">
            <div className="head"><div>When Player A</div><div className="bouns">You get bonus</div></div>
            <Tier list={byType(1)} type={1} />
            <Tier list={byType(2)} type={2} />
            <Tier list={byType(3)} type={3} />
            {!items.length && <div className="pt-load">{info || err ? "No reward table set" : "Loading…"}</div>}
          </div>
          <div className="redTip">Each deposit is eligible for only one bonus.</div>
          <div className="pt-rule-text">
            {first && (
              <p>eg: <br />Player A {DEPOSIT[first.type]} <span>{money(first.rechargeAmount - 1)}</span> and turnover <span>{money(Math.max(0, first.betAmount))}</span>, you can't get bonus</p>
            )}
            <p>the reward has no limitation, the more you invited the more rewards you will get it</p>
            <p>If the conditions are met the rewards will be automatically credited to player's balance</p>
          </div>
        </div>
      </div>
    </>
  ));
}
