import { useMemo, useState, type ReactNode } from "react";
import { PvPage, PvNav, PvEmpty } from "./PakvipWallet";
import { useAgentLines } from "@/lib/support-store";
import { ER_SPRITE, ER_LV, ER_SERVER_BG, ER_SERVICE_ICON } from "./earnAssets";

// ============================================================
// Earn sub-pages copied from pakvip21.com:
//   Invitation rules  (#/promotion/PromotionRule)
//   Rebate ratio      (#/promotion/rebateratio)
//   Agent line customer service (#/promotion/Server)
//   Commission details (#/promotion/MyCommission)
// Sizes and colours were read from PakVIP's live CSS
// (rem = 1/10 of the phone width, same as the rest of the site).
// ============================================================

export const REBATE_RATIO: { key: string; name: string; icon: string; levels: string[][] }[] = [
  { key: "lottery", name: "Lottery", icon: "er-lottery", levels: [["0.55%", "0.165%", "0.0495%", "0.01485%", "0.004455%", "0.001337%"], ["0.65%", "0.2275%", "0.079625%", "0.027869%", "0.009755%", "0.003414%"], ["0.7%", "0.245%", "0.08575%", "0.030013%", "0.0105%", "0.003677%"], ["0.75%", "0.3%", "0.12%", "0.048%", "0.0192%", "0.00768%"], ["0.8%", "0.32%", "0.128%", "0.0512%", "0.02048%", "0.008192%"], ["0.85%", "0.34%", "0.136%", "0.0544%", "0.02176%", "0.008704%"], ["0.9%", "0.405%", "0.18225%", "0.082013%", "0.036906%", "0.016608%"], ["0.95%", "0.4275%", "0.192375%", "0.086569%", "0.038956%", "0.01753%"], ["1%", "0.5%", "0.25%", "0.125%", "0.0625%", "0.03125%"], ["1.4%", "0.98%", "0.686%", "0.4802%", "0.33614%", "0.235298%"]] },
  { key: "casino", name: "Casino", icon: "er-casino", levels: [["0.3%", "0.09%", "0.027%", "0.0081%", "0.00243%", "0.000729%"], ["0.35%", "0.1225%", "0.042875%", "0.015006%", "0.005252%", "0.001838%"], ["0.375%", "0.140625%", "0.052734%", "0.019775%", "0.007416%", "0.002781%"], ["0.4%", "0.16%", "0.064%", "0.0256%", "0.01024%", "0.004096%"], ["0.425%", "0.180625%", "0.076766%", "0.032625%", "0.013866%", "0.005893%"], ["0.45%", "0.2025%", "0.091125%", "0.041006%", "0.018453%", "0.008304%"], ["0.5%", "0.25%", "0.125%", "0.0625%", "0.03125%", "0.015625%"], ["0.6%", "0.33%", "0.1815%", "0.099825%", "0.054904%", "0.030198%"], ["0.7%", "0.42%", "0.252%", "0.1512%", "0.09072%", "0.054432%"], ["0.7%", "0.49%", "0.343%", "0.2401%", "0.16807%", "0.117649%"]] },
  { key: "sports", name: "Sports", icon: "er-sport", levels: [["0.3%", "0.09%", "0.027%", "0.0081%", "0.00243%", "0.000729%"], ["0.35%", "0.1225%", "0.042875%", "0.015006%", "0.005252%", "0.001838%"], ["0.375%", "0.140625%", "0.052734%", "0.019775%", "0.007416%", "0.002781%"], ["0.4%", "0.16%", "0.064%", "0.0256%", "0.01024%", "0.004096%"], ["0.425%", "0.180625%", "0.076766%", "0.032625%", "0.013866%", "0.005893%"], ["0.45%", "0.2025%", "0.091125%", "0.041006%", "0.018453%", "0.008304%"], ["0.5%", "0.25%", "0.125%", "0.0625%", "0.03125%", "0.015625%"], ["0%", "0.33%", "0.1815%", "0.099825%", "0.054904%", "0.030198%"], ["0.7%", "0.42%", "0.252%", "0.1512%", "0.09072%", "0.054432%"], ["0.7%", "0.49%", "0.343%", "0.2401%", "0.16807%", "0.117649%"]] },
  { key: "rummy", name: "Rummy", icon: "er-rummy", levels: [["0.6%", "0.18%", "0.054%", "0.0162%", "0.00486%", "0.001458%"], ["0.7%", "0.245%", "0.08575%", "0.030012%", "0.010504%", "0.003677%"], ["0.75%", "0.28125%", "0.105469%", "0.039551%", "0.014832%", "0.005562%"], ["0.8%", "0.32%", "0.128%", "0.0512%", "0.02048%", "0.008192%"], ["0.85%", "0.36125%", "0.153531%", "0.065251%", "0.027732%", "0.011786%"], ["0.9%", "0.405%", "0.18225%", "0.082013%", "0.036906%", "0.016608%"], ["1%", "0.5%", "0.25%", "0.125%", "0.0625%", "0.03125%"], ["0.95%", "0.4275%", "0.192375%", "0.086569%", "0.038956%", "0.01753%"], ["1%", "0.5%", "0.25%", "0.125%", "0.0625%", "0.03125%"], ["1.4%", "0.98%", "0.686%", "0.4802%", "0.33614%", "0.235298%"]] },
  { key: "slots", name: "Slots", icon: "er-slot", levels: [["0.3%", "0.09%", "0.027%", "0.0081%", "0.00243%", "0.000729%"], ["0.35%", "0.1225%", "0.042875%", "0.015006%", "0.005252%", "0.001838%"], ["0.375%", "0.140625%", "0.052734%", "0.019775%", "0.007416%", "0.002781%"], ["0.4%", "0.16%", "0.064%", "0.0256%", "0.01024%", "0.004096%"], ["0.425%", "0.180625%", "0.076766%", "0.032625%", "0.013866%", "0.005893%"], ["0.45%", "0.2025%", "0.091125%", "0.041006%", "0.018453%", "0.008304%"], ["0.5%", "0.25%", "0.125%", "0.0625%", "0.03125%", "0.015625%"], ["0.6%", "0.33%", "0.1815%", "0.099825%", "0.054904%", "0.030198%"], ["0.7%", "0.42%", "0.252%", "0.1512%", "0.09072%", "0.054432%"], ["0.7%", "0.49%", "0.343%", "0.2401%", "0.16807%", "0.117649%"]] },
];

// Agency levels from PakVIP's Invitation rules (rule 05)
export const AGENCY_LEVELS: { lv: number; teamNumber: string; teamBetting: string; teamDeposit: string }[] = [
  { lv: 0, teamNumber: "0", teamBetting: "0", teamDeposit: "0" },
  { lv: 1, teamNumber: "6", teamBetting: "700K", teamDeposit: "100K" },
  { lv: 2, teamNumber: "15", teamBetting: "1.50M", teamDeposit: "200K" },
  { lv: 3, teamNumber: "30", teamBetting: "3.50M", teamDeposit: "500K" },
  { lv: 4, teamNumber: "50", teamBetting: "7M", teamDeposit: "1,000K" },
  { lv: 5, teamNumber: "100", teamBetting: "30M", teamDeposit: "3M" },
  { lv: 6, teamNumber: "200", teamBetting: "70M", teamDeposit: "7M" },
  { lv: 7, teamNumber: "500", teamBetting: "150M", teamDeposit: "15M" },
  { lv: 8, teamNumber: "1000", teamBetting: "300M", teamDeposit: "30M" },
  { lv: 9, teamNumber: "5000", teamBetting: "1,500M", teamDeposit: "150M" },
];

const RAW =
  ".pvw .er{font-family:bahnschrift,Inter,-apple-system,BlinkMacSystemFont,\"Helvetica Neue\",Arial,sans-serif}" +
  // ---------- Invitation rules ----------
  ".pvw .er-rule{padding:.4rem .32rem .8rem}" +
  ".pvw .er-head{text-align:center;margin-bottom:.66667rem}" +
  ".pvw .er-head h1{color:#F08C1A;font-size:.48rem;font-weight:600;margin:0 0 .2rem}" +
  ".pvw .er-head p{color:#A8A5A1;font-size:.37333rem}" +
  ".pvw .er-box{position:relative;background:#222121;border-radius:.21333rem;padding:.57333rem .24rem .33333rem;margin-bottom:.66667rem}" +
  ".pvw .er-box>svg{position:absolute;top:-.02667rem;left:50%;transform:translateX(-50%);width:6.58667rem;height:.8rem;color:#A8A5A1;--bg_color_L3:#A8A5A1}" +
  ".pvw .er-box .no{position:absolute;top:.13333rem;left:50%;transform:translateX(-50%);width:2.13333rem;height:.53333rem;line-height:.53333rem;text-align:center;color:#F5F3F0;font-size:.32rem;font-weight:600}" +
  ".pvw .er-box .tx{padding-top:.33333rem;color:#A8A5A1;font-size:.32rem;line-height:.49rem;letter-spacing:.01333rem;font-weight:500}" +
  ".pvw .er-box .tx p{margin:0}" +
  ".pvw .er-box .tx .lk{display:inline-block;color:#D23838;background:none;border:none;padding:0;font:inherit;cursor:pointer}" +
  ".pvw .er-grade{margin:.66667rem -.24rem -.33333rem;border-radius:0 0 .21333rem .21333rem;overflow:hidden}" +
  ".pvw .er-grade .th{display:flex;background:#3B3833;border-radius:.21333rem .21333rem 0 0;height:1.30667rem;align-items:center}" +
  ".pvw .er-grade .tr{display:flex;align-items:center;min-height:.89333rem}" +
  ".pvw .er-grade .tr:nth-child(even){background:#222121}.pvw .er-grade .tr:nth-child(odd){background:#2B2A28}" +
  ".pvw .er-grade .th>div,.pvw .er-grade .tr>div{flex:1;display:flex;justify-content:center;align-items:center;text-align:center;font-size:.34667rem;padding:.06667rem 0}" +
  ".pvw .er-grade .th>div{color:#fff;font-weight:600}.pvw .er-grade .tr>div{color:#A8A5A1}" +
  ".pvw .er-lv{position:relative;width:1.33333rem;height:.61333rem;background-size:cover;background-position:center}" +
  ".pvw .er-lv span{position:absolute;left:.66rem;top:.21rem;font-size:.29333rem;line-height:.37333rem;font-weight:700;color:#FFF6D0;text-shadow:0 .02667rem .02667rem rgba(140,60,0,.55)}" +
  // ---------- Rebate ratio ----------
  ".pvw .er-rb{padding:.13333rem .32rem .8rem}" +
  ".pvw .er-tabs{display:flex;gap:.26667rem;overflow-x:auto;scrollbar-width:none;padding:.13333rem 0 .4rem;margin:0 -.32rem;padding-left:.32rem;padding-right:.32rem;position:sticky;top:1.22667rem;z-index:5;background:#1A1918}" +
  ".pvw .er-tabs::-webkit-scrollbar{display:none}" +
  ".pvw .er-tabs button{flex:none;width:2.53333rem;height:1.33333rem;border-radius:.21333rem;background:#222121;color:#A8A5A1;border:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.05333rem;font-size:.32rem;padding:0}" +
  ".pvw .er-tabs button svg{width:.66667rem;height:.66667rem}" +
  ".pvw .er-tabs button.on{background:linear-gradient(90deg,#F0960E 0%,#F5B73B 100%);color:#FFFFFF}" +
  ".pvw .er-card{background:#222121;border-radius:.26667rem;padding:.26667rem;margin-bottom:.29333rem}" +
  ".pvw .er-card .title{display:flex;align-items:center;height:.8rem;color:#F5F3F0;font-size:.37333rem}" +
  ".pvw .er-card .title b{color:#F08C1A;font-size:.53333rem;font-weight:800;font-style:italic;margin-left:.13333rem}" +
  ".pvw .er-card .li{position:relative;padding:.09333rem 0 .09333rem .53333rem}" +
  ".pvw .er-card .li>svg{position:absolute;left:0;top:50%;transform:translateY(-50%);width:.26667rem;height:.26667rem;z-index:1}" +
  ".pvw .er-card .li:not(:last-child):after{content:\"\";position:absolute;left:.12rem;top:calc(50% + .13333rem);height:calc(100% - .26667rem);border-left:.02667rem dashed #F0960E;opacity:.7}" +
  ".pvw .er-card .li>div{display:flex;justify-content:space-between;align-items:center;gap:.26667rem}" +
  ".pvw .er-card .sum{color:#A8A5A1;font-size:.34667rem;line-height:.48rem}" +
  ".pvw .er-card .num{color:#F5F3F0;font-size:.34667rem;line-height:.48rem;white-space:nowrap}" +
  // ---------- Agent line customer service ----------
  ".pvw .er-belly{height:4rem;display:flex;justify-content:center;background:linear-gradient(180deg,#F0960E 0%,#F5B73B 100%);overflow:hidden}" +
  ".pvw .er-belly img{height:100%;width:auto;display:block}" +
  ".pvw .er-sv{background:#1A1918;border-radius:.53333rem .53333rem 0 0;position:relative;padding:.53333rem .32rem .8rem;min-height:.69333rem}" +
  ".pvw .er-sv a{display:flex;align-items:center;gap:.26667rem;background:#222121;border-radius:.26667rem;padding:.32rem;margin-bottom:.26667rem;text-decoration:none}" +
  ".pvw .er-sv a img{width:1.17333rem;height:1.17333rem;border-radius:50%;flex:none}" +
  ".pvw .er-sv a .t{flex:1;min-width:0}" +
  ".pvw .er-sv a .t h3{color:#F5F3F0;font-size:.37333rem;font-weight:500;margin:0 0 .08rem}" +
  ".pvw .er-sv a .t p{color:#A8A5A1;font-size:.32rem;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  ".pvw .er-sv a .go{flex:none;height:.69333rem;line-height:.69333rem;padding:0 .32rem;border-radius:99rem;background:linear-gradient(90deg,#F0960E 0%,#F5B73B 100%);color:#FFFFFF;font-size:.32rem;font-weight:600}" +
  ".pvw .er-sv .ft{text-align:center;color:#A8A5A1;font-size:.29333rem;margin-top:.4rem}" +
  // ---------- Commission details ----------
  ".pvw .er-cm{padding:0 .32rem .8rem}" +
  ".pvw .er-sel{position:sticky;top:1.22667rem;z-index:5;background:#1A1918;padding:.26667rem 0 .26667rem}" +
  ".pvw .er-sel label{position:relative;display:flex;align-items:center;justify-content:space-between;height:1.06667rem;padding:0 .26667rem;border-radius:.13333rem;background:#222121;color:#A8A5A1;font-size:.37333rem;cursor:pointer}" +
  ".pvw .er-sel label svg{width:.37333rem;height:.37333rem}" +
  ".pvw .er-sel input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;color-scheme:dark}" +
  ".pvw .er-ci{background:#222121;border-radius:.26667rem;padding:.32rem .26667rem;margin-top:.13333rem}" +
  ".pvw .er-ci .h{display:flex;justify-content:space-between;align-items:center;padding-bottom:.26667rem;margin-bottom:.21333rem;border-bottom:.01333rem solid #454037;color:#F5F3F0;font-size:.37333rem}" +
  ".pvw .er-ci .h span:last-child{color:#0F9150;font-size:.32rem}" +
  ".pvw .er-ci .r{display:flex;justify-content:space-between;align-items:center;padding:.13333rem 0;font-size:.34667rem;color:#A8A5A1}" +
  ".pvw .er-ci .r span:last-child{color:#F5F3F0}" +
  ".pvw .er-ci .r.m span:last-child{color:#B8732E;font-weight:600}";
const CSS = RAW.replace(/(-?\d*\.?\d+)rem/g, (_m, n) => `calc(var(--r)*${n})`);

const Down = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
);

function Shell({ title, onBack, children, bleedTop }: { title: string; onBack: () => void; children: ReactNode; bleedTop?: boolean }) {
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto" style={{ background: "#1A1918" }}>
      <div className="mx-auto max-w-md min-h-full">
        <PvPage className="er">
          <style>{CSS}</style>
          <div style={{ display: "none" }} dangerouslySetInnerHTML={{ __html: ER_SPRITE }} />
          <PvNav title={title} onBack={onBack} />
          <div style={bleedTop ? undefined : { minHeight: "calc(100vh - 50px)" }}>{children}</div>
        </PvPage>
      </div>
    </div>
  );
}

const Use = ({ id, className }: { id: string; className?: string }) => (
  <svg className={className}><use href={`#${id}`} /></svg>
);

// ------------------------------------------------------------
// Invitation rules
// ------------------------------------------------------------
export function InvitationRulesPage({ onBack, onRebate }: { onBack: () => void; onRebate: () => void }) {
  const Box = ({ no, children }: { no: string; children: ReactNode }) => (
    <div className="er-box">
      <Use id="er-rulehead" />
      <div className="no">{no}</div>
      <div className="tx">{children}</div>
    </div>
  );
  return (
    <Shell title="Rules" onBack={onBack}>
      <div className="er-rule">
        <div className="er-head">
          <h1>【Promotion partner】program</h1>
          <p>This activity is valid for a long time</p>
        </div>
        <Box no="01"><p>There are 6 subordinate levels in inviting friends, if A invites B, then B is a level 1 subordinate of A. If B invites C, then C is a level 1 subordinate of B and also a level 2 subordinate of A. If C invites D, then D is a level 1 subordinate of C, at the same time a level 2 subordinate of B and also a level 3 subordinate of A.</p></Box>
        <Box no="02"><p>When inviting friends to register, you must send the invitation link provided or enter the invitation code manually so that your friends become your level 1 subordinates.</p></Box>
        <Box no="03"><p>The invitee registers via the inviter's invitation code and completes the deposit, shortly after that the commission will be received immediately</p></Box>
        <Box no="04"><p>The calculation of yesterday's commission starts every morning at 01:00. After the commission calculation is completed, the commission is rewarded to the wallet and can be viewed through the commission collection record.</p></Box>
        <Box no="05">
          <p>Commission rates vary depending on your agency level on that day<br />Number of Teams: How many downline deposits you have to date.<br />Team Deposits: The total number of deposits made by your downline in one day.<br />Team Deposit: Your downline deposits within one day.</p>
          <div className="er-grade">
            <div className="th"><div>Rebate level</div><div>Team Number</div><div>Team Betting</div><div>Team Deposit</div></div>
            {AGENCY_LEVELS.map((l) => (
              <div className="tr" key={l.lv}>
                <div><div className="er-lv" style={{ backgroundImage: `url(${ER_LV})` }}><span>L{l.lv}</span></div></div>
                <div>{l.teamNumber}</div>
                <div>{l.teamBetting}</div>
                <div>{l.teamDeposit}</div>
              </div>
            ))}
          </div>
        </Box>
        <Box no="06">
          <p>The commission percentage depends on the membership level. The higher the membership level, the higher the bonus percentage. Different game types also have different payout percentages.<br />The commission rate is specifically explained as follows</p>
          <button className="lk" onClick={onRebate}>View rebate ratio &gt;&gt;</button>
        </Box>
        <Box no="07"><p>TOP20 commission rankings will be randomly awarded with a separate bonus</p></Box>
        <Box no="08"><p>The final interpretation of this activity belongs to Star Club</p></Box>
      </div>
    </Shell>
  );
}

// ------------------------------------------------------------
// Rebate ratio
// ------------------------------------------------------------
export function RebateRatioPage({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState(0);
  const cur = REBATE_RATIO[tab]!;
  return (
    <Shell title="Rebate ratio" onBack={onBack}>
      <div className="er-rb">
        <div className="er-tabs">
          {REBATE_RATIO.map((t, i) => (
            <button key={t.key} className={i === tab ? "on" : ""} onClick={() => setTab(i)}>
              <Use id={t.icon} />
              <span>{t.name}</span>
            </button>
          ))}
        </div>
        {cur.levels.map((row, lv) => (
          <div className="er-card" key={`${cur.key}-${lv}`}>
            <div className="title">Rebate level<b>L{lv}</b></div>
            {row.map((v, k) => (
              <div className="li" key={k}>
                <Use id="er-round" />
                <div><span className="sum">{k + 1} level lower level commission rebate</span><span className="num">{v}</span></div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Shell>
  );
}

// ------------------------------------------------------------
// Agent line customer service
// ------------------------------------------------------------
export function AgentLinePage({ onBack }: { onBack: () => void }) {
  // Names and links are set in Admin > Live Support > Agent line links
  const lines = useAgentLines();
  return (
    <Shell title="Agent line customer service" onBack={onBack}>
      <div className="er-belly"><img src={ER_SERVER_BG} alt="" /></div>
      <div className="er-sv">
        {lines && lines.length === 0 && <PvEmpty text="No data" />}
        {(lines || []).map((l, i) => (
          <a key={`${l.link}-${i}`} href={l.link} target="_blank" rel="noreferrer">
            <img src={ER_SERVICE_ICON} alt="" />
            <div className="t"><h3>{l.name}</h3><p>{l.sub}</p></div>
            <span className="go">Contact</span>
          </a>
        ))}
        <div className="ft">Withdraw fast, safe and stable</div>
      </div>
    </Shell>
  );
}

// ------------------------------------------------------------
// Commission details
// ------------------------------------------------------------
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function CommissionDetailsPage({ onBack, history, money }: {
  onBack: () => void;
  history: { day: string; team_bet: number; commission: number }[];
  money: (n: number) => string;
}) {
  const yesterday = useMemo(() => { const d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); }, []);
  const [day, setDay] = useState(yesterday);
  const rows = history.filter((h) => String(h.day).slice(0, 10) === day);
  return (
    <Shell title="Commission Details" onBack={onBack}>
      <div className="er-cm">
        <div className="er-sel">
          <label>
            <span>{day}</span>
            <Down />
            <input type="date" value={day} max={ymd(new Date())} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Choose date" />
          </label>
        </div>
        {rows.length === 0 ? <PvEmpty text="No data" /> : rows.map((h, i) => (
          <div className="er-ci" key={i}>
            <div className="h"><span>{String(h.day).slice(0, 10)}</span><span>Settled</span></div>
            <div className="r"><span>Bet amount</span><span>{money(h.team_bet)}</span></div>
            <div className="r m"><span>Commission payout</span><span>{money(h.commission)}</span></div>
            <div className="r"><span>Settlement date</span><span>{String(h.day).slice(0, 10)}</span></div>
          </div>
        ))}
      </div>
    </Shell>
  );
}
