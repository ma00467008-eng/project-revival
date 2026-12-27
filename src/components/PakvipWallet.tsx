import { useRef, useState, type ReactNode } from "react";
import { PV_IMG } from "./pakvip-assets";
import { InvitationRulesPage, RebateRatioPage, AgentLinePage, CommissionDetailsPage } from "./EarnPages";

// ============================================================
// PakVIP-style Wallet / Deposit / Withdraw / Agency (Earn) UI.
// Sizes come from PakVIP's own CSS (rem on a 10-column phone
// width), colours from its dark theme, icons from its sprite.
// ============================================================

const RAW_CSS = ".pvw{--r:min(10vw,44.8px);--main-color:rgb(240,150,14);--grad:linear-gradient(90deg,#F0960E 0%,#F5B73B 100%);--bg_color_L1:#1A1918;--bg_color_L2:#222121;--bg_color_L3:#2B2A28;--text_color_L1:#F5F3F0;--text_color_L2:#A8A5A1;--text_color_L3:#A8A5A1;--text_color_L4:#221F2E;--norm_red-color:#D23838;--norm_green-color:#0F9150;--norm_secondary-color:#B8732E;--line:#454037;--btn_dis:#454456;font-family:Inter,-apple-system,BlinkMacSystemFont,\"Helvetica Neue\",Helvetica,\"Segoe UI\",Arial,Roboto,sans-serif;color:var(--text_color_L2);font-size:.32rem;line-height:1.35;background:var(--bg_color_L1)}.pvw *{box-sizing:border-box}.pvw h1,.pvw h2,.pvw h3,.pvw p{margin:0}.pvw button{font-family:inherit;cursor:pointer}.pvw.bleed{margin:-8px -10px 0}.pvw .nav{position:sticky;top:0;z-index:30;height:1.22667rem;background:var(--bg_color_L2);color:var(--text_color_L1);display:flex;align-items:center;justify-content:center}.pvw.bleed .nav{position:relative}.pvw .nav .l{position:absolute;left:.32rem;top:0;height:100%;display:flex;align-items:center;background:none;border:none;color:var(--text_color_L1);padding:0}.pvw .nav .l svg{width:.48rem;height:.48rem}.pvw .nav .c{font-size:.48rem;line-height:.48rem;color:var(--text_color_L1)}.pvw .nav .r{position:absolute;right:.32rem;background:none;border:none;padding:0;color:var(--text_color_L1);font-size:.37333rem;display:flex;align-items:center}.pvw .nav .r svg{width:.64rem;height:.64rem}.pvw .ico{display:inline-block;flex:none}/* ---------- balance card (deposit / withdraw) ---------- */.pvw .bal{width:100%;height:3.46667rem;border-radius:.26667rem;color:var(--text_color_L4);padding:.38667rem .33333rem 0;position:relative;overflow:hidden;background:radial-gradient(circle at 12% -30%,rgba(240,150,14,0.18) 0 2.6rem,transparent 2.62rem),radial-gradient(circle at 62% -60%,rgba(240,150,14,0.18) 0 5.4rem,transparent 5.42rem),radial-gradient(circle at 92% -80%,rgba(240,150,14,0.18) 0 6.6rem,transparent 6.62rem),linear-gradient(90deg,#F0960E 0%,#F5B73B 100%)}.pvw .bal-h{display:flex;align-items:center;height:.53333rem;font-size:.34667rem;font-weight:400}.pvw .bal-h img{width:.4rem;height:.4rem;margin-right:.21333rem}.pvw .bal-m{height:.73333rem;display:flex;align-items:center;margin:.21333rem .37333rem .37333rem 0;font-weight:700;font-size:.64rem}.pvw .bal-m p{margin-left:.26667rem}.pvw .bal-m img{width:.58667rem;height:.37333rem;margin-left:.24rem;cursor:pointer}.pvw .bal-m img.spin{animation:pvwspin .8s linear}@keyframes pvwspin{to{transform:rotate(360deg)}}.pvw .bal-chip{position:absolute;bottom:.34667rem;left:.38667rem;width:.66667rem;height:.42667rem;border-radius:.08rem;background:linear-gradient(135deg,#FFE7A3,#E0B04A);box-shadow:inset 0 0 0 .02667rem rgba(0,0,0,.15)}.pvw .bal-stars{position:absolute;right:.4rem;bottom:.26667rem;font-size:.42667rem;font-weight:700;letter-spacing:.08rem;color:#FFFFFF}/* ---------- agency (Earn) ---------- */.pvw .ag-hero{position:relative;display:flex;flex-direction:column;align-items:center;padding-top:.6rem;background:radial-gradient(ellipse 4rem 3.2rem at 60% 0%,rgba(255,250,248,.16),transparent 70%),var(--grad);overflow:hidden;touch-action:pan-y}.pvw .ag-hero:after{content:\"\";display:block;width:100%;height:1.86667rem;position:absolute;background:var(--bg_color_L1);bottom:-.02667rem;z-index:1}.pvw .ag-slides{width:100%;overflow:hidden;position:relative;z-index:2}.pvw .ag-track{display:flex;transition:transform .45s ease}.pvw .ag-slide{width:100%;flex:none;display:flex;flex-direction:column;align-items:center;min-height:2.6rem}.pvw .ag-amount{font-weight:500;font-size:.64rem;line-height:.64rem;color:var(--text_color_L4);margin-bottom:.21333rem}.pvw .ag-pill{height:.64rem;min-width:3.41333rem;background:var(--bg_color_L2);color:var(--main-color);border-radius:.66667rem;line-height:.64rem;text-align:center;font-size:.34667rem;margin-bottom:.13333rem;white-space:nowrap;padding:0 .33333rem}.pvw .ag-tip{font-size:.29333rem;margin-bottom:.26667rem;color:var(--text_color_L4);text-align:center;padding:0 .4rem}.pvw .ag-two{display:flex;width:100%;padding:0 .4rem}.pvw .ag-two>div{flex:1;display:flex;flex-direction:column;align-items:center}.pvw .ag-two>div+div{border-left:.02667rem solid rgba(30,38,55,.25)}.pvw .ag-dots{display:flex;gap:.13333rem;justify-content:center;margin:0 0 .26667rem;position:relative;z-index:2}.pvw .ag-dots button{height:.13333rem;width:.13333rem;border-radius:.13333rem;border:none;padding:0;background:rgba(30,38,55,.35);transition:width .3s}.pvw .ag-dots button.on{width:.42667rem;background:var(--text_color_L4)}.pvw .ag-info{display:flex;width:9.33333rem;min-height:5.06667rem;background:var(--bg_color_L2);border-radius:.26667rem;overflow:hidden;justify-content:space-between;position:relative;z-index:10}.pvw .ag-info .info{flex:1;padding-bottom:.2rem}.pvw .ag-info .head{height:1.06667rem;line-height:1.06667rem;background:#2B2A28;color:var(--text_color_L1);font-size:.34667rem;text-align:center;margin-bottom:.2rem;display:flex;align-items:center;justify-content:center;gap:.13333rem}.pvw .ag-info .head svg{width:.53333rem;height:.53333rem}.pvw .ag-info .info+.info .head{border-left:.02667rem solid var(--bg_color_L2)}.pvw .ag-info .ln{color:var(--text_color_L1);font-size:.29333rem;text-align:center;padding-top:.2rem}.pvw .ag-info .ln>div{font-size:.37333rem}.pvw .ag-info .ln.g>div{color:var(--norm_green-color)}.pvw .ag-info .ln.o>div{color:var(--norm_secondary-color)}.pvw .ag-day{font-size:.29333rem;color:var(--text_color_L3);text-align:center;margin-top:.21333rem}.pvw .ag-view{display:flex;justify-content:center;gap:.21333rem;margin-top:.26667rem}.pvw .ag-view button{height:.64rem;padding:0 .4rem;border-radius:.4rem;border:.01333rem solid var(--line);background:var(--bg_color_L2);color:var(--text_color_L2);font-size:.32rem}.pvw .ag-view button.on{background:var(--grad);border-color:transparent;color:var(--text_color_L4);font-weight:600}.pvw .ag-dot{display:inline-block;width:.16rem;height:.16rem;border-radius:50%;background:var(--norm_green-color);margin-right:.13333rem;vertical-align:middle;animation:agp 1.6s infinite}@keyframes agp{50%{opacity:.35}}.pvw .ag-content{padding:0 .32rem}.pvw .ag-share{margin:.48rem 0 .34667rem;width:100%;height:.93333rem;text-align:center}.pvw .ag-share button{width:8.8rem;max-width:100%;height:100%;color:var(--text_color_L4);font-size:.4rem;font-weight:700;letter-spacing:.01333rem;border:none;border-radius:99rem;background:var(--grad)}.pvw .cell{background:var(--bg_color_L2);border-radius:.26667rem;margin-bottom:.26667rem;overflow:hidden}.pvw .cell-i{width:100%;padding:.37333rem .26667rem .37333rem .37333rem;display:flex;justify-content:space-between;align-items:center;background:none;border:none;text-align:left}.pvw .cell-i .lb{display:flex;align-items:center}.pvw .cell-i .lb svg{width:.8rem;height:.8rem;margin-right:.13333rem}.pvw .cell-i .lb span{font-weight:300;font-size:.37333rem;line-height:.45rem;color:var(--text_color_L1)}.pvw .cell-i .ar{display:flex;align-items:center;gap:.13333rem;color:var(--text_color_L1)}.pvw .cell-i .ar span{font-size:.32rem;color:var(--text_color_L2);display:flex;align-items:center;gap:.13333rem}.pvw .cell-i .ar span svg{width:.48rem;height:.48rem}.pvw .cell-i .ar>svg{width:.42667rem;height:.42667rem;transition:transform .2s}.pvw .cell-i .ar>svg.dn{transform:rotate(90deg)}.pvw .cell-x{padding:0 .37333rem .37333rem;font-size:.32rem;color:var(--text_color_L2);line-height:.48rem}.pvw .cell-x p{position:relative;padding-left:.4rem;margin:.13333rem 0}.pvw .cell-x p:after{content:\"\";position:absolute;width:.13333rem;height:.13333rem;transform:rotate(45deg);background:var(--main-color);left:.08rem;top:.17333rem}.pvw .tbl{width:100%;border-radius:.13333rem;overflow:hidden}.pvw .tbl>div{display:grid;grid-template-columns:1fr 1fr 1fr;padding:.18667rem .21333rem;font-size:.32rem}.pvw .tbl>div>span:nth-child(2){text-align:center}.pvw .tbl>div>span:nth-child(3){text-align:right}.pvw .tbl .th{background:#2B2A28;color:var(--text_color_L1)}.pvw .tbl .tr:nth-child(odd){background:var(--bg_color_L3)}.pvw .tbl .tr{color:var(--text_color_L1)}.pvw .tbl .tr .gr{color:var(--norm_green-color)}.pvw .tbl .em{padding:.4rem 0;text-align:center;display:block;color:var(--text_color_L3)}.pvw .sal{display:flex;align-items:center;justify-content:space-between;padding:.32rem .37333rem}.pvw .sal .t{font-size:.32rem;color:var(--text_color_L2)}.pvw .sal .v{font-size:.48rem;font-weight:700;color:var(--norm_secondary-color);margin:.05333rem 0}.pvw .sal .s{font-size:.26667rem;color:var(--text_color_L3)}.pvw .sal button{height:.8rem;padding:0 .45333rem;border:none;border-radius:99rem;background:var(--grad);color:var(--text_color_L4);font-weight:700;font-size:.34667rem}.pvw .comm{display:flex;flex-direction:column;min-height:2.93333rem;padding:.25333rem .18667rem;border-radius:.13333rem;background:var(--bg_color_L2);margin-bottom:.8rem}.pvw .comm-t{display:flex;align-items:center;margin-bottom:.22667rem;font-size:.37333rem;font-weight:600;color:var(--text_color_L1)}.pvw .comm-t svg{margin-right:.10667rem;width:.64rem;height:.64rem}.pvw .comm-b{display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:.26667rem}.pvw .comm-b>div{flex:1;display:flex;flex-direction:column;align-items:center}.pvw .comm-b>div span{letter-spacing:.01333rem;text-align:center}.pvw .comm-b>div span:first-of-type{color:var(--text_color_L1);font-size:.4rem;font-weight:500}.pvw .comm-b>div span:last-of-type{color:var(--text_color_L2);font-size:.32rem;line-height:.53333rem}.pvw .comm-b>i{width:.01333rem;height:.93333rem;background:var(--line)}/* ---------- wallet ---------- */.pvw .wl-h{background:var(--bg_color_L2);width:100%;color:var(--text_color_L1);padding-bottom:.32rem}.pvw .wl-belly{margin-top:.13333rem;display:flex;flex-direction:column;align-items:center}.pvw .wl-belly svg{width:1.06667rem;height:1.06667rem;color:#F0960E;fill:#F0960E}.pvw .wl-belly .amt{margin:.10667rem 0;font-size:.64rem;line-height:.64rem;color:var(--text_color_L1)}.pvw .wl-belly>span{font-size:.34667rem}.pvw .wl-tot{width:70%;display:flex;justify-content:space-around;margin-top:.26667rem;text-align:center}.pvw .wl-tot p{margin-bottom:.13333rem;font-size:.32rem}.pvw .wl-tot p.n{font-size:.4rem;font-weight:500}.pvw .wl-c{display:flex;flex-direction:column;gap:.32rem;padding-inline:.4rem;padding-bottom:.8rem;align-items:center}.pvw .wl-box{display:flex;flex-direction:column;align-items:flex-start;padding:.62667rem .18667rem .26667rem;border-radius:.26667rem;background:var(--bg_color_L2);width:100%;margin-top:.32rem}.pvw .wl-pb{display:flex;justify-content:space-between;width:100%;text-align:center;margin-bottom:.4rem}.pvw .wl-pb>div{width:50%;display:flex;flex-direction:column;align-items:center}.pvw .wl-pb h3{margin-top:.16rem;font-weight:400;line-height:.46667rem;letter-spacing:.04em;font-size:.4rem;color:var(--text_color_L1)}.pvw .wl-pb span{line-height:.46667rem;letter-spacing:.04em;font-size:.32rem;color:var(--text_color_L1)}.pvw .circ{position:relative;width:100px;height:100px}.pvw .circ svg{position:absolute;inset:0;width:100%;height:100%}.pvw .circ .tx{position:absolute;top:50%;left:0;width:100%;transform:translateY(-50%);color:var(--text_color_L1);font-weight:700;font-size:14px;line-height:20px;text-align:center}.pvw .wl-rb{width:100%;text-align:center;margin-bottom:.4rem}.pvw .wl-rb button{width:100%;height:.93333rem;color:var(--text_color_L4);font-size:.4rem;font-weight:600;letter-spacing:.016rem;border:none;border-radius:1.06667rem;background:var(--grad)}.pvw .wl-rb button.dis{color:var(--bg_color_L2);background:var(--btn_dis);cursor:no-drop}.pvw .wl-ud{display:grid;grid-template-columns:repeat(4,1fr);gap:.28rem;width:100%;margin-top:.26667rem}.pvw .wl-ud>button{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:.13333rem;background:none;border:none;padding:0}.pvw .wl-ud .img{width:1.30667rem;height:1.30667rem;border-radius:.4rem;display:flex;align-items:center;justify-content:center;margin-bottom:.13333rem}.pvw .wl-ud .img img{width:100%;height:auto}.pvw .wl-ud span{font-size:.32rem;line-height:.46667rem;letter-spacing:.04em;text-align:center;color:var(--text_color_L2)}.pvw .wl-gl{display:flex;gap:.26667rem;width:100%;margin-bottom:.66667rem;flex-wrap:wrap;text-align:center}.pvw .wl-gl>div{width:31%;min-height:2.13333rem;background:var(--bg_color_L2);border-radius:.13333rem;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.13333rem;padding:0 .17333rem;position:relative;overflow:hidden}.pvw .wl-gl>div svg{position:absolute;inset:0;width:100%;height:100%;color:#d9d9d91a}.pvw .wl-gl h3{position:relative;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%;font-size:.32rem;font-weight:700;text-align:center;color:var(--text_color_L2)}.pvw .wl-gl span{position:relative;color:var(--text_color_L3);font-size:.32rem}.pvw .wl-gl .sel{background:var(--grad)}.pvw .wl-gl .sel h3,.pvw .wl-gl .sel span{color:var(--text_color_L4)}/* ---------- deposit ---------- */.pvw .rc{padding:0 .32rem 2.4rem}.pvw .rc .bal{margin-top:.26667rem}.pvw .tab{margin-top:.4rem;margin-bottom:.26667rem;display:grid;grid-template-columns:repeat(4,1fr);grid-gap:.21333rem}.pvw .tab>button{width:100%;height:2.4rem;background:var(--bg_color_L2);color:var(--text_color_L2);border-radius:.13333rem;display:flex;flex-direction:column;align-items:center;position:relative;border:none;padding:0}.pvw .tab>button.on{background:var(--grad);color:var(--text_color_L4)}.pvw .tab .gift{position:absolute;right:0;top:0;display:flex;justify-content:center;background-repeat:no-repeat;background-position:center;background-size:100% 100%;padding:0 .08rem;height:1.06667rem;min-width:.94667rem}.pvw .tab .gift span{display:block;color:#fff;font-size:.26667rem;text-align:center;padding-top:.24rem;white-space:nowrap}.pvw .tab .top{width:.93333rem;height:.93333rem;margin:.30667rem auto .13333rem;display:flex;align-items:center;justify-content:center}.pvw .tab .bot{font-size:.32rem;text-align:center;line-height:1.2;padding:0 .05rem}.pvw .box{background:var(--bg_color_L2);border-radius:.26667rem;margin-top:.26667rem;padding:.4rem .29333rem .42667rem .26667rem;margin-bottom:.4rem}.pvw .smart{position:relative;display:flex;align-items:center;gap:.26667rem;padding:.32rem;user-select:none}.pvw .smart>*{position:relative;z-index:1}.pvw .smart:before{content:\"\";position:absolute;inset:0;border-radius:inherit;background:var(--grad);opacity:.1}.pvw .smart:after{content:\"\";position:absolute;inset:0;border-radius:inherit;border:.01333rem solid var(--main-color);opacity:.35}.pvw .smart .ic{flex:none;width:1.06667rem;height:1.06667rem;border-radius:.32rem;background:var(--grad);display:flex;align-items:center;justify-content:center;overflow:hidden}.pvw .smart .tx{min-width:0;max-width:50%;display:flex;flex-direction:column;gap:.05333rem}.pvw .smart .tx p{font-size:.32rem;line-height:1.2;color:var(--text_color_L3)}.pvw .smart .tx h3{font-size:.42667rem;font-weight:600;line-height:1.2;color:var(--text_color_L1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pvw .smart .tag{position:relative;margin-left:auto;height:.74667rem;padding:0 .26667rem;border-radius:13.32rem;display:inline-flex;align-items:center;gap:.10667rem;color:var(--main-color);font-size:.32rem;font-weight:600;white-space:nowrap;overflow:hidden}.pvw .smart .tag:before{content:\"\";position:absolute;inset:0;border-radius:inherit;background:var(--main-color);opacity:.14}.pvw .smart .tag>*{position:relative}.pvw .smart .tag svg{width:.37333rem;height:.37333rem}.pvw .pm-t{display:flex;align-items:center;font-weight:600;font-size:.48rem;margin-bottom:.34667rem;color:var(--text_color_L1)}.pvw .pm-t svg{width:.64rem;height:.64rem;margin-right:.30667rem}.pvw .pm-l{display:flex;flex-wrap:wrap;margin-bottom:.26667rem}.pvw .pm-l>button{margin-bottom:.26667rem;margin-right:.4rem;width:calc((100% - .8rem)/3);border:.01333rem solid var(--line);padding:.16rem 0;border-radius:.13333rem;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.13333rem;color:var(--main-color);background:var(--bg_color_L2)}.pvw .pm-l>button:nth-child(3n){margin-right:0}.pvw .pm-l .amount{width:100%;display:flex;align-items:center;justify-content:center;position:relative;font-size:.42667rem;gap:.13333rem}.pvw .pm-l .amount>span{position:absolute;left:.10667rem;color:var(--text_color_L3);font-size:.42667rem}.pvw .pm-l .gift{font-size:.26667rem;color:var(--text_color_L2)}.pvw .pm-l .gift b{color:#ff5a58;font-weight:400}.pvw .pm-l>button.on{background:var(--grad);color:var(--text_color_L4);border-color:transparent}.pvw .pm-l>button.on .amount>span,.pvw .pm-l>button.on .gift,.pvw .pm-l>button.on .gift b{color:#fff}.pvw .pm-in{position:relative;height:1.17333rem;width:100%;display:flex;align-items:center;background:var(--bg_color_L1);border-radius:.58667rem}.pvw .pm-in .pl{flex:none;height:1.17333rem;width:1.2rem;display:flex;align-items:center;justify-content:center;color:var(--main-color);font-weight:900;font-size:.56rem;position:relative}.pvw .pm-in .pl:after{content:\"\";position:absolute;height:.53333rem;border-right:.02667rem solid var(--text_color_L3);top:50%;transform:translateY(-50%);right:0}.pvw .pm-in input{flex:1;min-width:0;height:100%;background:none;border:none;outline:none;color:var(--main-color);letter-spacing:.04em;font-weight:700;font-size:16px;padding-left:.32rem}.pvw .pm-in input::placeholder{font-weight:400;color:var(--text_color_L3)}.pvw .pm-in .x{flex:none;margin-right:.32rem;width:.53333rem;height:.53333rem;border-radius:50%;background:var(--text_color_L3);color:var(--bg_color_L1);border:none;display:flex;align-items:center;justify-content:center;font-size:.32rem;font-weight:700;padding:0}.pvw .pm-in .u{flex:none;margin-right:.32rem;font-size:.37333rem;color:var(--text_color_L2)}.pvw .pm-err{margin-top:.13333rem;color:var(--norm_red-color);font-size:.29333rem}.pvw .rd{background:var(--bg_color_L2);border-radius:.26667rem;margin:.26667rem 0 0}.pvw .rd-h{display:flex;align-items:center;justify-content:space-between;height:.90667rem;background:var(--bg_color_L1);border-radius:.45333rem;overflow:hidden;padding-right:.32rem}.pvw .rd-h .tg{height:100%;display:flex;align-items:center;padding:0 .64rem 0 .4rem;background:var(--grad);color:#fff;font-weight:600;font-size:.37333rem;clip-path:polygon(0 0,100% 0,calc(100% - .37333rem) 100%,0 100%)}.pvw .rd-h .v{color:var(--norm_green-color);font-weight:700;font-size:.4rem}.pvw .rd-b{padding-top:.10667rem}.pvw .rd-r{display:flex;align-items:center;gap:.26667rem;padding:.18667rem 0}.pvw .rd-r .lb{flex:none;min-width:3.06667rem;padding:.16rem .29333rem;border-radius:.70667rem;font-size:.32rem;text-align:left;background:var(--bg_color_L1);color:var(--text_color_L2)}.pvw .rd-r .lb.rw{background:var(--bg_color_L3);color:var(--main-color)}.pvw .rd-r .tk{flex:1;height:.02667rem;background:var(--bg_color_L3);position:relative}.pvw .rd-r .tk:after{content:\"\";position:absolute;right:0;top:50%;transform:translateY(-50%);width:.18667rem;height:.18667rem;border-radius:50%;background:var(--bg_color_L3)}.pvw .rd-r .v{flex:none;color:var(--text_color_L2);font-size:.34667rem}.pvw .rd-r .v.rw{color:var(--norm_green-color);font-weight:600}.pvw .intro{background:var(--bg_color_L2);border-radius:.26667rem;padding:.33333rem .26667rem}.pvw .intro-t{font-weight:600;font-size:.4rem;margin-bottom:.33333rem;display:flex;align-items:center;color:var(--text_color_L1)}.pvw .intro-t svg{width:.64rem;height:.64rem;margin-right:.16rem}.pvw .intro-l{border:.01333rem solid var(--line);border-radius:.26667rem;padding:.18667rem .22667rem .48rem .4rem}.pvw .intro-l p{text-align:left;position:relative;padding-left:.33333rem;font-weight:400;font-size:.32rem;color:var(--text_color_L2);line-height:.53333rem;margin:.2rem 0}.pvw .intro-l p:after{position:absolute;content:\"\";width:.13333rem;height:.13333rem;transform:rotate(45deg);background:var(--main-color);left:-.06667rem;top:.18667rem}.pvw .intro-l p span{color:var(--norm_red-color)}.pvw .rec{margin:.53333rem 0 .26667rem}.pvw .rec-t{display:flex;align-items:center;height:.66667rem;margin-bottom:.50667rem}.pvw .rec-t svg{width:.64rem;height:.64rem;margin-right:.18667rem}.pvw .rec-t span{font-weight:600;font-size:.42667rem;color:var(--text_color_L1)}.pvw .rec-i{padding:.32rem .26667rem .4rem;background:var(--bg_color_L2);border-radius:.13333rem;margin-bottom:.26667rem}.pvw .rec-h{display:flex;justify-content:space-between;align-items:center;padding-bottom:.32rem;border-bottom:.01333rem solid var(--line);margin-bottom:.26667rem;color:var(--text_color_L1);font-size:.34667rem}.pvw .rec-h .tg{width:2rem;height:.66667rem;line-height:.66667rem;text-align:center;color:#fff;background:var(--norm_green-color);border-radius:.13333rem;font-size:.37333rem}.pvw .rec-h .ok{color:var(--norm_green-color)}.pvw .rec-h .pd{color:var(--norm_secondary-color)}.pvw .rec-h .no{color:var(--norm_red-color)}.pvw .rec-r{display:flex;justify-content:space-between;align-items:center;margin-bottom:.32rem}.pvw .rec-r:last-child{margin-bottom:0}.pvw .rec-r>span:first-child{font-size:.34667rem;color:var(--text_color_L2)}.pvw .rec-r>span:last-child,.pvw .rec-r>button{font-size:.32rem;color:#A8A5A1;display:flex;align-items:center;gap:.16rem;background:none;border:none;padding:0}.pvw .rec-r.money>span:last-child{font-size:.4rem;color:var(--norm_secondary-color)}.pvw .rec-r svg{width:.42667rem;height:.42667rem;color:#A8A5A1}.pvw .empty{padding:.8rem 0;text-align:center;color:var(--text_color_L3);font-size:.32rem}.pvw .empty svg{width:2.4rem;height:2.4rem;opacity:.5;display:block;margin:0 auto .2rem}.pvw .fx{position:fixed;bottom:0;left:0;right:0;z-index:60}.pvw .fx-b{max-width:10rem;margin:0 auto;background:var(--bg_color_L2);padding:.26667rem;display:flex;justify-content:space-between;align-items:center;color:var(--text_color_L1);box-shadow:0 -.05rem .3rem rgba(0,0,0,.08)}.pvw .fx-i{flex:1;min-width:0;margin-right:.26667rem}.pvw .fx-i p{font-size:.32rem;margin-bottom:.08rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pvw .fx-i h2{font-size:.34667rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--main-color)}.pvw .fx-btn{font-size:.4rem;background:var(--btn_dis);min-width:2.08rem;height:1.17333rem;line-height:1.17333rem;color:var(--text_color_L2);text-align:center;border-radius:.13333rem;padding:0 .26667rem;border:none;white-space:nowrap}.pvw .fx-btn.on{background:var(--main-color);color:var(--text_color_L4)}/* ---------- withdraw ---------- */.pvw .wd{padding:.4rem .4rem .8rem;text-align:center;letter-spacing:.04em}.pvw .way{display:flex;flex-wrap:wrap;gap:.26667rem;justify-content:flex-start;margin:.33333rem 0}.pvw .way>button{border-radius:.13333rem;background:var(--bg_color_L2);width:31%;height:2.13333rem;padding:.26667rem;flex-direction:column;display:flex;justify-content:space-between;align-items:center;border:none;color:var(--text_color_L2);font-size:.32rem;position:relative}.pvw .way>button.on{background:var(--grad);color:var(--text_color_L4)}.pvw .way>button.lock{opacity:.45}.pvw .way>button>div{height:.93333rem;display:flex;align-items:center;justify-content:center}.pvw .acc{height:2.13333rem;background:var(--bg_color_L2);border-radius:.26667rem;padding:.48rem .26667rem;text-align:left;position:relative;margin-bottom:.33333rem;width:100%;border:none;display:block}.pvw .acc .t{height:.53333rem;line-height:.53333rem;padding-left:.69333rem;font-size:.37333rem;color:var(--text_color_L1);background-size:.53333rem;background-repeat:no-repeat;background-position:left center}.pvw .acc .n{height:.48rem;line-height:.48rem;color:var(--text_color_L2);font-size:.34667rem;margin-top:.21333rem}.pvw .acc .ra{position:absolute;right:.48rem;top:50%;transform:translateY(-50%);width:.32rem;height:.32rem;color:var(--text_color_L2)}.pvw .acc.add{background-size:1.17333rem;background-repeat:no-repeat;background-position:center .24rem;color:var(--text_color_L3);text-align:center;padding:1.46667rem 0 0;font-size:.32rem}.pvw .wc{background:var(--bg_color_L2);border-radius:.26667rem;padding:.48rem .26667rem}.pvw .wc-in{height:1.17333rem;background:var(--bg_color_L1);border-radius:.8rem;padding:0 .53333rem;display:flex;align-items:center}.pvw .wc-in .pl{color:var(--main-color);font-weight:900;font-size:.56rem;padding-right:.29333rem;border-right:.01333rem solid #D8CBBE;flex:none;line-height:.6rem}.pvw .wc-in input{flex:1;min-width:0;background:none;border:none;outline:none;color:var(--main-color);font-weight:700;font-size:16px;padding-left:.29333rem}.pvw .wc-in input::placeholder{font-weight:400;color:var(--text_color_L3)}.pvw .wc-cw{height:.53333rem;margin-top:.13333rem;display:flex;color:var(--main-color);justify-content:space-between;align-items:center;padding-left:.53333rem;font-size:.32rem}.pvw .wc-cw button{border:.01333rem solid var(--main-color);border-radius:.13333rem;height:.45333rem;line-height:.4rem;font-size:.29333rem;padding:0 .66667rem;background:none;color:var(--main-color)}.pvw .wc-am{display:flex;justify-content:space-between;padding-left:.53333rem;font-size:.32rem;margin-top:.13333rem;color:var(--text_color_L2)}.pvw .wc-am .num{color:var(--main-color)}.pvw .wc-btn{width:100%;text-align:center;padding:.4rem 0}.pvw .wc-btn button{width:95%;background:var(--btn_dis);border-radius:.66667rem;border:none;color:var(--text_color_L2);padding:.26667rem 0;font-size:.37333rem}.pvw .wc-btn button.on{background:var(--grad);color:var(--text_color_L4)}.pvw .wc .intro{margin-top:.13333rem;padding:.33333rem 0 0}.pvw .wc .intro-l{padding:.26667rem}.pvw .wc .intro-l p{padding-left:.53333rem}.pvw .wc .intro-l p:after{left:.2rem}.pvw .wh{margin-top:.8rem;text-align:left}.pvw .wh-h{display:flex;align-items:center}.pvw .wh-h svg{width:.64rem;height:.64rem;margin-right:.2rem}.pvw .wh-h h1{color:var(--text_color_L1);font-weight:600;font-size:.42667rem}.pvw .wh-c{display:flex;flex-direction:column;gap:.26667rem;margin-top:.26667rem;margin-bottom:.4rem}.pvw .wh-i{display:flex;flex-direction:column;gap:.21333rem;padding:.32rem .13333rem;border-radius:.13333rem;background:var(--bg_color_L2)}.pvw .wh-ih{display:flex;align-items:center;gap:.13333rem;padding-bottom:.13333rem;border-bottom:.01333rem solid var(--line)}.pvw .wh-ih span{min-width:2rem;height:.66667rem;font-size:.37333rem;text-align:center;line-height:.66667rem;color:var(--text_color_L2)}.pvw .wh-ih span:first-of-type{margin-left:.13333rem;color:#fff;background:var(--norm_red-color);border-radius:.13333rem}.pvw .wh-ih span:last-of-type{margin-left:auto;text-align:right;padding-right:.13333rem}.pvw .wh-ih span.r{color:var(--norm_red-color)}.pvw .wh-ih span.g{color:var(--norm_green-color)}.pvw .wh-ib{display:flex;flex-direction:column;gap:.13333rem;font-size:.32rem;color:var(--text_color_L2)}.pvw .wh-ib>div{display:flex;align-items:center}.pvw .wh-ib>div span{padding:0 .26667rem;margin:.06667rem 0}.pvw .wh-ib>div span:nth-of-type(2){margin-left:auto;text-align:right;max-width:70%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pvw .wh-ib>div:first-of-type span:nth-of-type(2){color:var(--norm_secondary-color)}.pvw .wh-ib>div:last-of-type span:nth-of-type(2){color:#A8A5A1;padding-right:.1rem}.pvw .wh-ib svg{width:.4rem;height:.4rem;margin-right:.26667rem;color:var(--text_color_L2);cursor:pointer}";
// Layout fixes for the Deposit page (no overlapping badges, labels or amounts)
const RAW_CSS_FIX = ".pvw .tab .gift{top:0;right:0;width:.82667rem;min-width:0;height:.74667rem;padding:0;z-index:2}.pvw .tab .gift span{padding-top:.33rem;font-size:.22667rem;line-height:.26667rem;font-weight:700;letter-spacing:-.01em;text-shadow:0 .01333rem .02667rem rgba(0,0,0,.35)}.pvw .tab .top{margin:.77333rem auto .10667rem;width:.8rem;height:.8rem}.pvw .tab .bot{width:100%;font-size:.28rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-.01em;padding:0 .08rem}.pvw .smart .tx{flex:1;max-width:none}.pvw .smart .tx h3{font-size:.4rem}.pvw .smart .tag{flex:none}.pvw .smart .tag svg{flex:none;display:block}.pvw .pm-l>button{padding:.16rem .08rem;min-width:0}.pvw .pm-l .amount{gap:.08rem}.pvw .pm-l .amount>span{position:static;font-size:.32rem}.pvw .pm-l .gift{white-space:nowrap;font-size:.25rem;max-width:100%;overflow:hidden;text-overflow:ellipsis}.pvw .rd-r .lb{min-width:0;max-width:55%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pvw .rd-r .v{white-space:nowrap}.pvw .rd-h .tg{flex:none;white-space:nowrap}.pvw .rd-h .v{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pvw .fx-b{gap:.26667rem}.pvw .fx-i{margin-right:0}";

// PakVIP measures everything in rem where 1rem = 1/10 of the phone width
const RAW_CSS_XW = ".pvw .xw{width:100%;background:var(--bg_color_L3);border-radius:.21333rem;padding:0 .26667rem;margin:0 0 .4rem}.pvw .xw.xw-cell{background:var(--bg_color_L2);border-radius:.26667rem;margin-bottom:.26667rem;padding:0 .32rem}.pvw .xw-r{display:flex;align-items:center;gap:.24rem;padding:.29333rem 0;text-align:left}.pvw .xw-r+.xw-r{border-top:.01333rem solid var(--line)}.pvw .xw-r>i{flex:none;width:.8rem;height:.8rem;border-radius:50%;display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:800;font-size:.29333rem;color:#fff}.pvw .xw-r>i.g{background:linear-gradient(135deg,#3ED28A,#17B15E)}.pvw .xw-r>i.o{background:linear-gradient(135deg,#F2B868,#DD9138)}.pvw .xw-l{flex:1;min-width:0;display:flex;flex-direction:column;gap:.04rem}.pvw .xw-l b{font-size:.37333rem;font-weight:600;color:var(--text_color_L1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pvw .xw-l span{font-size:.28rem;color:var(--text_color_L2);line-height:1.25}.pvw .xw-e{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:.10667rem}.pvw .xw-v{font-size:.4rem;font-weight:700;white-space:nowrap}.pvw .xw-v.g{color:var(--norm_green-color)}.pvw .xw-v.o{color:#C9782A}.pvw .xw-e button{height:.58667rem;padding:0 .32rem;border:none;border-radius:99rem;background:var(--grad);color:#fff;font-size:.29333rem;font-weight:700}";
export const PV_CSS = (RAW_CSS + RAW_CSS_FIX + RAW_CSS_XW).replace(/(-?\d*\.?\d+)rem/g, (_m, n) => `calc(var(--r)*${n})`);

const SPRITE = "<symbol viewBox=\"0 0 48 48\" id=\"pw-saveWallet\"  fill=\"none\" ><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M29.7 15.4996V7.89961C29.7 5.71961 27.9 4.09961 25.9 4.09961C25.46 4.09961 25 4.17961 24.56 4.33961L8.68004 10.3396C6.46004 11.1796 5.00004 13.2996 5.00004 15.6796V23.0196C5.00004 20.5596 6.18004 18.3796 8.00004 17.0196V15.6796C8.00004 14.5396 8.68004 13.5396 9.74004 13.1396L25.6 7.15961C25.7 7.11961 25.8 7.09961 25.9 7.09961C26.22 7.09961 26.7 7.35961 26.7 7.89961V15.4996H29.7ZM43 30.9996V28.9996C43 28.4596 42.58 28.0196 42 27.9996H38.98C38.7194 27.9951 38.4606 28.0442 38.2197 28.144C37.9789 28.2438 37.7611 28.3921 37.58 28.5796C37.18 28.9796 36.94 29.5596 37 30.1796C37.08 31.2196 38.04 31.9996 39.1 31.9996H42.02C42.2818 31.9944 42.531 31.8867 42.7142 31.6997C42.8975 31.5128 43.0001 31.2614 43 30.9996ZM5.00004 31.7596C6.38004 30.6596 8.12004 29.9996 10 29.9996C14.42 29.9996 18 33.5796 18 37.9996C18 39.4996 17.58 40.9196 16.84 42.1196C16.42 42.8396 15.88 43.4796 15.26 43.9996C13.86 45.2596 12.02 45.9996 10 45.9996C8.62116 46.0025 7.26531 45.6462 6.06596 44.9659C4.86661 44.2855 3.8651 43.3046 3.16004 42.1196C2.42004 40.9196 2.00004 39.4996 2.00004 37.9996C1.99643 36.8005 2.26448 35.6161 2.78406 34.5354C3.30363 33.4547 4.06125 32.5057 5.00004 31.7596ZM7.62669 34.2867C7.24931 33.8621 6.59918 33.8238 6.17459 34.2012C5.75 34.5786 5.71173 35.2287 6.08911 35.6533L8.22438 38.0557L6.08892 40.4581C5.71152 40.8826 5.74976 41.5328 6.17434 41.9102C6.59892 42.2876 7.24905 42.2493 7.62645 41.8248L10.3693 38.739C10.7157 38.3493 10.7157 37.7621 10.3693 37.3724L7.62669 34.2867ZM11.741 34.2867C11.3636 33.8621 10.7135 33.8238 10.2889 34.2012C9.86428 34.5786 9.82601 35.2287 10.2034 35.6533L12.3387 38.0557L10.2032 40.4581C9.8258 40.8826 9.86405 41.5328 10.2886 41.9102C10.7132 42.2876 11.3633 42.2493 11.7407 41.8248L14.4836 38.739C14.83 38.3493 14.83 37.7621 14.4836 37.3724L11.741 34.2867Z\" fill=\"var(--main-color)\"/><path d=\"M38.96 25.9H41C42.1 25.9 43 25 43 23.9V23.02C43 18.88 39.62 15.5 35.48 15.5H12.52C10.82 15.5 9.26 16.06 8 17.02C6.18 18.38 5 20.56 5 23.02V26.58C5 27.34 5.8 27.82 6.52 27.58C7.64 27.2 8.82 27 10 27C16.06 27 21 31.94 21 38C21 39.44 20.62 41.02 20.02 42.42C19.7 43.14 20.2 44 20.98 44H35.48C39.62 44 43 40.62 43 36.48V36.1C43 35 42.1 34.1 41 34.1H39.26C37.34 34.1 35.5 32.92 35 31.06C34.6 29.54 35.08 28.06 36.08 27.1C36.82 26.34 37.84 25.9 38.96 25.9V25.9ZM28 25.5H18C17.18 25.5 16.5 24.82 16.5 24C16.5 23.18 17.18 22.5 18 22.5H28C28.82 22.5 29.5 23.18 29.5 24C29.5 24.82 28.82 25.5 28 25.5Z\" fill=\"var(--main-color)\"/></symbol><symbol viewBox=\"0 0 48 48\" id=\"pw-quickpay2\"  fill=\"none\" ><path d=\"M42.5 44H5.5C4.68 44 4 43.32 4 42.5C4 41.68 4.68 41 5.5 41H42.5C43.32 41 44 41.68 44 42.5C44 43.32 43.32 44 42.5 44Z\" fill=\"var(--main-color)\"/><path opacity=\"0.4\" d=\"M41.1778 27.3975L26.7178 41.8575C26.0471 42.5318 25.25 43.0672 24.3722 43.4331C23.4944 43.7991 22.553 43.9884 21.602 43.9903C20.6509 43.9921 19.7088 43.8065 18.8296 43.4439C17.9503 43.0814 17.1512 42.5491 16.4778 41.8775L7.25781 32.6575L31.9778 7.9375L41.1978 17.1575C41.8694 17.8309 42.4017 18.63 42.7643 19.5093C43.1268 20.3885 43.3124 21.3306 43.3106 22.2816C43.3087 23.2327 43.1194 24.174 42.7534 25.0519C42.3875 25.9297 41.8521 26.7268 41.1778 27.3975Z\" fill=\"var(--main-color)\"/><path d=\"M31.9775 7.94059L7.23746 32.6606L5.41746 30.8406C4.74583 30.1672 4.21354 29.3681 3.85101 28.4888C3.48849 27.6096 3.30284 26.6675 3.3047 25.7164C3.30656 24.7654 3.49588 23.824 3.86184 22.9462C4.22779 22.0684 4.76321 21.2713 5.43746 20.6006L19.8975 6.14058C20.5682 5.46633 21.3653 4.93092 22.2431 4.56496C23.1209 4.19901 24.0623 4.00968 25.0133 4.00783C25.9644 4.00597 26.9065 4.19161 27.7857 4.55414C28.6649 4.91666 29.4641 5.44896 30.1375 6.12058L31.9775 7.94059ZM25.7795 35.1986L23.0795 37.8986C22.5195 38.4586 21.6195 38.4586 21.0595 37.8986C20.9263 37.7662 20.8206 37.6089 20.7485 37.4355C20.6764 37.2622 20.6393 37.0763 20.6393 36.8886C20.6393 36.7008 20.6764 36.515 20.7485 36.3416C20.8206 36.1683 20.9263 36.0109 21.0595 35.8786L23.7595 33.1786C24.3195 32.6186 25.2195 32.6186 25.7795 33.1786C26.3395 33.7386 26.3395 34.6386 25.7795 35.1986ZM34.5395 26.4406L29.1595 31.8206C28.5995 32.3806 27.6995 32.3806 27.1395 31.8206C27.0063 31.6882 26.9006 31.5309 26.8285 31.3575C26.7564 31.1842 26.7193 30.9983 26.7193 30.8106C26.7193 30.6228 26.7564 30.437 26.8285 30.2636C26.9006 30.0903 27.0063 29.9329 27.1395 29.8006L32.5195 24.4206C33.0795 23.8606 33.9795 23.8606 34.5395 24.4206C35.0795 24.9806 35.0795 25.8806 34.5395 26.4406Z\" fill=\"var(--main-color)\"/></symbol><symbol viewBox=\"0 0 48 48\" id=\"pw-historyHead\"  fill=\"none\" ><path d=\"M41 10H13V44H41V10Z\" fill=\"var(--main-color)\" stroke=\"var(--main-color)\" stroke-width=\"2\" stroke-linejoin=\"round\"/><path d=\"M35 10V4H8C7.44772 4 7 4.44772 7 5V38H13\" stroke=\"var(--main-color)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M21 22H33\" stroke=\"var(--bg_color_L2)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M21 30H33\" stroke=\"var(--bg_color_L2)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></symbol><symbol viewBox=\"0 0 48 48\" id=\"pw-shuoming\"  fill=\"none\" ><path d=\"M7 37C7 29.2967 7 11 7 11C7 7.68629 9.68629 5 13 5H35V31C35 31 18.2326 31 13 31C9.7 31 7 33.6842 7 37Z\" fill=\"var(--main-color)\" stroke=\"var(--main-color)\" stroke-width=\"2\" stroke-linejoin=\"round\"/><path d=\"M35 31C35 31 14.1537 31 13 31C9.68629 31 7 33.6863 7 37C7 40.3137 9.68629 43 13 43C15.2091 43 25.8758 43 41 43V7\" stroke=\"var(--main-color)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M14 37H34\" stroke=\"var(--main-color)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></symbol><symbol viewBox=\"0 0 48 48\" id=\"pw-copy\"  fill=\"none\" > <path d=\"M13 12.4316V7.8125C13 6.2592 14.2592 5 15.8125 5H40.1875C41.7408 5 43 6.2592 43 7.8125V32.1875C43 33.7408 41.7408 35 40.1875 35H35.5163\" stroke=\"currentColor\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/> <path d=\"M32.1875 13H7.8125C6.2592 13 5 14.2592 5 15.8125V40.1875C5 41.7408 6.2592 43 7.8125 43H32.1875C33.7408 43 35 41.7408 35 40.1875V15.8125C35 14.2592 33.7408 13 32.1875 13Z\" stroke=\"currentColor\" stroke-width=\"4\" stroke-linejoin=\"round\"/></symbol><symbol viewBox=\"0 0 60 60\" id=\"pw-team_partner\"   fill=\"none\"> <path d=\"M14.5566 14.5753C14.5566 21.6326 20.007 27.3352 26.7177 27.3352C33.4285 27.3352 38.8789 21.6326 38.8789 14.5753C38.8789 7.51804 33.4288 1.81543 26.718 1.81543C20.0073 1.81543 14.5566 7.51804 14.5566 14.5753ZM47.5079 59.0613L47.5022 59.0154C39.6097 58.7121 33.3027 52.2203 33.3027 44.2537C33.3027 38.8662 36.1699 34.1403 40.486 31.5567C37.556 29.7609 35.2561 29.2883 35.2561 29.2883L28.3249 41.2919V37.5741C31.066 33.5098 27.5686 31.6825 26.8441 31.3675C26.8127 31.3675 26.7812 31.336 26.7495 31.336H26.718C25.9935 31.6511 22.4962 33.4469 25.2373 37.5741V41.3234L18.18 29.2568C18.18 29.2568 0.347656 32.88 0.347656 59.0299H26.718V59.0613H47.5079Z\" fill=\"var(--main-color)\"/> <path d=\"M47.5081 32.0449C40.6555 32.0449 35.0488 37.6516 35.0488 44.5042C35.0488 51.3568 40.6555 56.9635 47.5081 56.9635C54.3607 56.9635 59.9674 51.3568 59.9674 44.5042C59.9674 37.6516 54.3607 32.0449 47.5081 32.0449ZM47.5081 54.4716C42.026 54.4716 37.5407 49.9863 37.5407 44.5042C37.5407 39.0221 42.026 34.5368 47.5081 34.5368C52.9902 34.5368 57.4756 39.0221 57.4756 44.5042C57.4756 49.9863 52.9902 54.4716 47.5081 54.4716Z\" fill=\"var(--main-color)\"/> <path opacity=\"0.36\" d=\"M50.0009 43.258H45.0172C44.6434 43.258 44.3942 43.0088 44.3942 42.635C44.3942 42.2612 44.6434 42.012 45.0172 42.012H51.8698V39.5202H48.755V37.0283H46.2631V39.5202H45.0172C43.2729 39.5202 41.9023 40.8907 41.9023 42.635C41.9023 44.3793 43.2729 45.7498 45.0172 45.7498H50.0009C50.3747 45.7498 50.6238 45.999 50.6238 46.3728C50.6238 46.7466 50.3747 46.9958 50.0009 46.9958H43.1483V49.4876H46.2631V51.9795H48.755V49.4876H50.0009C51.7452 49.4876 53.1157 48.1171 53.1157 46.3728C53.1157 44.6285 51.7452 43.258 50.0009 43.258Z\" fill=\"var(--main-color)\"/></symbol><symbol viewBox=\"0 0 60 60\" id=\"pw-copy_Code\"   fill=\"none\"> <path opacity=\"0.4\" d=\"M40.475 5H19.525C10.425 5 5 10.425 5 19.525V40.45C5 49.575 10.425 55 19.525 55H40.45C49.55 55 54.975 49.575 54.975 40.475V19.525C55 10.425 49.575 5 40.475 5Z\" fill=\"var(--main-color)\"/> <path d=\"M53.25 30.5751H44.55C42.1 30.5751 39.925 31.9251 38.825 34.1251L36.725 38.2751C36.225 39.2751 35.225 39.9001 34.125 39.9001H25.925C25.15 39.9001 24.05 39.7251 23.325 38.2751L21.225 34.1501C20.6935 33.0859 19.8767 32.1904 18.8657 31.5636C17.8548 30.9367 16.6895 30.6031 15.5 30.6001H6.75C5.775 30.6001 5 31.3751 5 32.3501V40.5001C5 49.5751 10.45 55.0001 19.55 55.0001H40.5C49.075 55.0001 54.35 50.3001 55 41.9501V32.3251C55 31.3751 54.225 30.5751 53.25 30.5751ZM33.875 19.4951H26.125C25.15 19.4951 24.375 18.7201 24.375 17.7451C24.375 16.7701 25.15 15.9951 26.125 15.9951H33.875C34.85 15.9951 35.625 16.7701 35.625 17.7451C35.625 18.7201 34.825 19.4951 33.875 19.4951ZM35.8225 26.4776H24.1725C23.1975 26.4776 22.4225 25.7026 22.4225 24.7276C22.4225 23.7526 23.1975 22.9776 24.1725 22.9776H35.7975C36.7725 22.9776 37.5475 23.7526 37.5475 24.7276C37.5475 25.7026 36.7725 26.4776 35.8225 26.4776Z\" fill=\"var(--main-color)\"/></symbol><symbol viewBox=\"0 0 60 60\" id=\"pw-team_port\"   fill=\"none\"> <path opacity=\"0.4\" d=\"M54.9744 15.0504C55.0244 15.6504 54.9744 16.2754 54.8244 16.9004L46.3994 50.7254C46.1074 51.9488 45.4098 53.0373 44.4201 53.8136C43.4305 54.5899 42.2071 55.0082 40.9494 55.0004H8.09939C4.32439 55.0004 1.64939 51.3004 2.74939 47.6754L13.2744 13.8504C13.9994 11.5004 16.1744 9.90039 18.6244 9.90039H49.3744C51.7744 9.90039 53.7244 11.3254 54.5494 13.3254C54.7929 13.8704 54.9368 14.4546 54.9744 15.0504Z\" fill=\"var(--main-color)\"/> <path d=\"M57.475 49.0503C57.5337 49.8108 57.4342 50.5752 57.183 51.2954C56.9317 52.0156 56.5341 52.6759 56.0151 53.2348C55.496 53.7938 54.8669 54.2392 54.1673 54.543C53.4677 54.8469 52.7127 55.0026 51.95 55.0003H40.95C43.55 55.0003 45.8 53.2503 46.4 50.7253L54.825 16.9003C54.975 16.2753 55.025 15.6503 54.975 15.0503L55 15.0003L57.475 49.0503ZM24.2 17.8278C24.05 17.8278 23.9 17.8028 23.75 17.7778C23.51 17.7193 23.284 17.6139 23.0849 17.4677C22.8857 17.3216 22.7174 17.1375 22.5897 16.9261C22.4619 16.7147 22.3772 16.4801 22.3403 16.2359C22.3035 15.9916 22.3153 15.7425 22.375 15.5028L24.975 4.70282C25.225 3.70282 26.225 3.10282 27.25 3.32782C28.25 3.57782 28.875 4.57782 28.625 5.60282L26.025 16.4028C25.825 17.2528 25.05 17.8278 24.2 17.8278ZM40.95 17.8553C40.825 17.8553 40.675 17.8553 40.55 17.8053C40.0672 17.6944 39.6463 17.4006 39.3758 16.9855C39.1054 16.5705 39.0065 16.0668 39.1 15.5803L41.45 4.73032C41.675 3.70532 42.675 3.08032 43.675 3.28032C44.675 3.50532 45.325 4.50532 45.125 5.50532L42.775 16.3553C42.6 17.2553 41.825 17.8553 40.95 17.8553ZM39.25 31.8753H19.25C18.225 31.8753 17.375 31.0253 17.375 30.0003C17.375 28.9753 18.225 28.1253 19.25 28.1253H39.25C40.275 28.1253 41.125 28.9753 41.125 30.0003C41.125 31.0253 40.275 31.8753 39.25 31.8753ZM36.75 41.8753H16.75C15.725 41.8753 14.875 41.0253 14.875 40.0003C14.875 38.9753 15.725 38.1253 16.75 38.1253H36.75C37.775 38.1253 38.625 38.9753 38.625 40.0003C38.625 41.0253 37.775 41.8753 36.75 41.8753Z\" fill=\"var(--main-color)\"/> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M17.1855 30.0003C17.1855 28.8168 18.1449 27.8574 19.3284 27.8574H39.0427C40.2261 27.8574 41.1855 28.8168 41.1855 30.0003C41.1855 31.1837 40.2261 32.1431 39.0427 32.1431H19.3284C18.1449 32.1431 17.1855 31.1837 17.1855 30.0003Z\" fill=\"var(--main-color)\"/> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M14.5713 39.8567C14.5713 38.6733 15.5306 37.7139 16.7141 37.7139H36.4284C37.6119 37.7139 38.5713 38.6733 38.5713 39.8567C38.5713 41.0402 37.6119 41.9996 36.4284 41.9996H16.7141C15.5306 41.9996 14.5713 41.0402 14.5713 39.8567Z\" fill=\"var(--main-color)\"/></symbol><symbol viewBox=\"0 0 60 60\" id=\"pw-commission\"   fill=\"none\"> <path opacity=\"0.4\" d=\"M40.475 5H19.525C10.425 5 5 10.425 5 19.525V40.45C5 49.575 10.425 55 19.525 55H40.45C49.55 55 54.975 49.575 54.975 40.475V19.525C55 10.425 49.575 5 40.475 5Z\" fill=\"var(--main-color)\"/> <path d=\"M35.6504 30L31.8754 28.675V20.2H32.7754C34.8004 20.2 36.4504 21.975 36.4504 24.15C36.4504 25.175 37.3004 26.025 38.3254 26.025C39.3504 26.025 40.2004 25.175 40.2004 24.15C40.2004 19.9 36.8754 16.45 32.7754 16.45H31.8754V15C31.8754 13.975 31.0254 13.125 30.0004 13.125C28.9754 13.125 28.1254 13.975 28.1254 15V16.45H26.5004C22.8004 16.45 19.7754 19.575 19.7754 23.4C19.7754 27.875 22.3754 29.3 24.3504 30L28.1254 31.325V39.775H27.2254C25.2004 39.775 23.5504 38 23.5504 35.825C23.5504 34.8 22.7004 33.95 21.6754 33.95C20.6504 33.95 19.8004 34.8 19.8004 35.825C19.8004 40.075 23.1254 43.525 27.2254 43.525H28.1254V45C28.1254 46.025 28.9754 46.875 30.0004 46.875C31.0254 46.875 31.8754 46.025 31.8754 45V43.55H33.5004C37.2004 43.55 40.2254 40.425 40.2254 36.6C40.2004 32.1 37.6004 30.675 35.6504 30ZM25.6004 26.475C24.3254 26.025 23.5504 25.6 23.5504 23.425C23.5504 21.65 24.8754 20.225 26.5254 20.225H28.1504V27.375L25.6004 26.475ZM33.5004 39.8H31.8754V32.65L34.4004 33.525C35.6754 33.975 36.4504 34.4 36.4504 36.575C36.4504 38.35 35.1254 39.8 33.5004 39.8Z\" fill=\"var(--main-color)\"/></symbol><symbol viewBox=\"0 0 60 60\" id=\"pw-invite_reg\"   fill=\"none\"> <path opacity=\"0.4\" d=\"M52.5 17.5V42.5C52.5 50 48.75 55 40 55H20C11.25 55 7.5 50 7.5 42.5V17.5C7.5 10 11.25 5 20 5H40C48.75 5 52.5 10 52.5 17.5Z\" fill=\"var(--main-color)\"/> <path d=\"M38.75 5V24.65C38.75 25.75 37.45 26.3 36.65 25.575L30.85 20.225C30.62 20.0084 30.3159 19.8878 30 19.8878C29.6841 19.8878 29.38 20.0084 29.15 20.225L23.35 25.575C23.1711 25.7409 22.9476 25.8508 22.7071 25.8912C22.4665 25.9317 22.2193 25.9008 21.9961 25.8025C21.7728 25.7041 21.5832 25.5426 21.4507 25.3378C21.3181 25.133 21.2483 24.8939 21.25 24.65V5H38.75ZM43.75 36.875H33.125C32.1 36.875 31.25 36.025 31.25 35C31.25 33.975 32.1 33.125 33.125 33.125H43.75C44.775 33.125 45.625 33.975 45.625 35C45.625 36.025 44.775 36.875 43.75 36.875ZM43.75 46.875H22.5C21.475 46.875 20.625 46.025 20.625 45C20.625 43.975 21.475 43.125 22.5 43.125H43.75C44.775 43.125 45.625 43.975 45.625 45C45.625 46.025 44.775 46.875 43.75 46.875Z\" fill=\"var(--main-color)\"/></symbol><symbol viewBox=\"0 0 52 41\" id=\"pw-server\"  fill=\"none\" ><g clip-path=\"url(#pwclip0_6898_146497)\"><path d=\"M25.0919 7.00157C16.3486 7.21429 9.22057 14.3574 9.00499 23.1268C8.79282 31.8893 15.3768 39.156 23.8497 40V39.2726C23.8497 38.7409 24.1748 38.3051 24.5786 38.3051H31.8674C32.6271 38.3051 33.3731 38.0993 34.0233 37.7047C38.8038 34.809 42 29.5495 42 23.542C42 14.2682 34.3895 6.77856 25.0919 7.005V7.00157ZM17.7106 21.6275C17.7106 20.8144 18.4497 20.1557 19.3634 20.1557C19.822 20.1557 20.2326 20.3203 20.5337 20.5879C20.8315 20.8521 21.0162 21.2227 21.0162 21.6275V23.3567C21.0162 24.1698 20.2771 24.8285 19.3634 24.8285C18.4497 24.8285 17.7106 24.1698 17.7106 23.3567V21.6275ZM18.0733 28.6815C23.1721 31.0625 27.8466 31.2306 32.9317 28.6815C29.0716 32.9015 21.9881 32.7677 18.0733 28.6815ZM33.291 23.3567C33.291 24.1698 32.5484 24.8285 31.6382 24.8285C30.7279 24.8285 29.9853 24.1698 29.9853 23.3567V21.6275C29.9853 20.8144 30.7245 20.1557 31.6382 20.1557C32.0933 20.1557 32.5073 20.3203 32.8051 20.5879C33.1062 20.8521 33.291 21.2227 33.291 21.6275V23.3567Z\" fill=\"var(--main-color)\"/><path d=\"M46 30C46 30 45.1738 39.6453 33.1194 40C33.0531 40 33 39.9468 33 39.8758V39.5317C33 39.4608 33.0531 39.404 33.1194 39.4076C33.5209 39.4253 34.8979 39.4537 36.5768 39.0351C36.5768 39.0351 36.5779 39.0351 36.5801 39.0351C38.6904 38.5101 41.305 37.2827 43.1531 34.4697C43.1565 34.4661 43.1598 34.4626 43.1598 34.4555C43.9262 33.2849 44.5567 31.8446 44.9648 30.0674L46 30.0035V30Z\" fill=\"var(--main-color)\"/><path d=\"M34 39.5433V40.4567C34 40.7552 33.7269 41 33.3938 41H25.6095C25.2731 41 25 40.7552 25 40.4567V39.5433C25 39.2448 25.2731 39 25.6095 39H33.3938C33.7269 39 34 39.2448 34 39.5433Z\" fill=\"var(--main-color)\"/><path d=\"M3 28.9864C2.91903 28.9966 2.84211 29 2.75709 29C1.23482 29 0 27.4339 0 25.5C0 23.5661 1.23077 22 2.75709 22C2.82996 22 2.90283 22.0034 2.97571 22.0136C2.95951 22.1158 2.95142 22.2145 2.95142 22.32V28.5642C2.95142 28.7106 2.96761 28.8536 3 28.9898V28.9864Z\" fill=\"var(--main-color)\"/><path d=\"M9 21.1303V29.8697C9 30.1972 8.84645 30.4965 8.60077 30.7007C8.38196 30.8873 8.08637 31 7.76392 31H6.42418C6.40499 30.9542 6.38964 30.9085 6.37812 30.8627C6.38964 30.9085 6.40115 30.9542 6.41267 31H5.47601C4.27447 31 3.26871 30.2148 3.04607 29.169C3.01536 29.0246 3 28.8803 3 28.7289V22.2711C3 22.162 3.00768 22.0599 3.02303 21.9542C3.1881 20.8592 4.20921 20.0106 5.44914 20H7.76392C8.44722 20 9 20.507 9 21.1303Z\" fill=\"var(--main-color)\"/><path d=\"M49 28.9864C49.081 28.9966 49.1579 29 49.2429 29C50.7652 29 52 27.4339 52 25.5C52 23.5661 50.7692 22 49.2429 22C49.17 22 49.0972 22.0034 49.0243 22.0136C49.0405 22.1158 49.0486 22.2145 49.0486 22.32V28.5642C49.0486 28.7106 49.0324 28.8536 49 28.9898V28.9864Z\" fill=\"var(--main-color)\"/><path d=\"M43 21.1303V29.8697C43 30.1972 43.1536 30.4965 43.3992 30.7007C43.618 30.8873 43.9136 31 44.2361 31H45.5758C45.595 30.9542 45.6104 30.9085 45.6219 30.8627C45.6104 30.9085 45.5988 30.9542 45.5873 31H46.524C47.7255 31 48.7313 30.2148 48.9539 29.169C48.9846 29.0246 49 28.8803 49 28.7289V22.2711C49 22.162 48.9923 22.0599 48.977 21.9542C48.8119 20.8592 47.7908 20.0106 46.5509 20H44.2361C43.5528 20 43 20.507 43 21.1303Z\" fill=\"var(--main-color)\"/><path d=\"M46 18.9695H44.2684C43.7335 16.0488 42.3927 13.3751 40.4657 11.1447C38.8849 9.31714 36.9098 7.78399 34.6536 6.65698C31.9379 5.29644 28.8175 4.52479 25.5017 4.52479C22.1859 4.52479 19.0621 5.29644 16.3464 6.65698C13.8844 7.88553 11.755 9.59805 10.1091 11.6524C8.40838 13.7778 7.22539 16.2654 6.72819 18.9695H5.36347C5.24003 18.9695 5.11658 18.9831 5 19C5.70636 14.2956 8.13064 10.1226 11.6487 7.09019C11.8202 6.94127 11.9951 6.79574 12.1734 6.65698C15.7772 3.74975 20.4269 2 25.5017 2C30.5766 2 35.2262 3.74975 38.8266 6.65359H38.8301C38.8301 6.65359 38.8403 6.66713 38.8472 6.67052C42.3687 9.51344 44.8822 13.4597 45.8148 17.9474C45.8868 18.2859 45.9486 18.6277 46 18.9695Z\" fill=\"var(--main-color)\"/><path d=\"M39 7H38.9861C35.3407 3.86986 30.633 1.98594 25.4948 1.98594C20.3566 1.98594 15.6488 3.86986 12 7C12.4999 5.91046 12.92 4.97397 13.3714 3.93545C16.7598 1.45757 20.8877 0 25.3386 0C29.7894 0 33.9173 1.45757 37.3058 3.93545C37.9654 5.10515 38.4029 5.8886 39 7Z\" fill=\"var(--main-color)\"/></g><defs><clipPath id=\"pwclip0_6898_146497\"><rect width=\"52\" height=\"41\" fill=\"white\"/></clipPath></defs></symbol><symbol viewBox=\"0 0 60 60\" id=\"pw-rebateRatio\"   fill=\"none\"> <path opacity=\"0.36\" d=\"M18.75 17.9814C23.9068 20.0007 30.0104 20.0007 30.0104 20.0007C30.0104 20.0007 36.1 20.0007 41.25 17.9814C46.8773 24.5487 50.8205 33.2062 53.4121 40.4976C56.0359 47.8791 50.2508 55.0007 42.4168 55.0007H17.5246C9.71023 55.0007 3.93235 47.9117 6.54287 40.5462C9.12242 33.2679 13.0685 24.6074 18.75 17.9814Z\" fill=\"var(--main-color)\" stroke=\"var(--main-color)\" stroke-width=\"2\" stroke-linejoin=\"round\"/> <path d=\"M30 25V47\" stroke=\"var(--main-color)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/> <path d=\"M35.5 27C35.5 27 30.4853 27 28 27C25.5147 27 23.5 29.0147 23.5 31.5C23.5 33.9853 25.5147 36 28 36\" stroke=\"var(--main-color)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/> <path d=\"M24.5 45C24.5 45 29.5147 45 32 45C34.4853 45 36.5 42.9853 36.5 40.5C36.5 38.0147 34.4853 36 32 36H28\" stroke=\"var(--main-color)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M30 20C38.9746 20 46.25 16.6421 46.25 12.5C46.25 8.35786 38.9746 5 30 5C21.0254 5 13.75 8.35786 13.75 12.5C13.75 16.6421 21.0254 20 30 20Z\" fill=\"var(--main-color)\" stroke=\"var(--main-color)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></symbol><symbol viewBox=\"0 0 48 48\" id=\"pw-promotionData\"   fill=\"none\"><path opacity=\"0.4\" d=\"M38.5999 15.84V26.14C38.5999 32.3 35.0799 34.94 29.7999 34.94H12.2199C11.3199 34.94 10.4599 34.86 9.65992 34.68C9.15992 34.6 8.67992 34.46 8.23992 34.3C5.23992 33.18 3.41992 30.58 3.41992 26.14V15.84C3.41992 9.68004 6.93992 7.04004 12.2199 7.04004H29.7999C34.2799 7.04004 37.4999 8.94004 38.3599 13.28C38.4999 14.08 38.5999 14.9 38.5999 15.84Z\" fill=\"var(--main-color)\"/><path d=\"M44.5963 21.8403V32.1403C44.5963 38.3003 41.0763 40.9403 35.7963 40.9403H18.2162C16.7362 40.9403 15.3962 40.7403 14.2362 40.3003C11.8562 39.4203 10.2362 37.6003 9.65625 34.6803C10.4563 34.8603 11.3162 34.9403 12.2162 34.9403H29.7962C35.0763 34.9403 38.5963 32.3003 38.5963 26.1403V15.8403C38.5963 14.9003 38.5162 14.0603 38.3562 13.2803C42.1562 14.0803 44.5963 16.7603 44.5963 21.8403Z\" fill=\"var(--main-color)\"/><path d=\"M20.9995 26.2797C22.3999 26.2797 23.7429 25.7234 24.733 24.7333C25.7232 23.7431 26.2795 22.4001 26.2795 20.9997C26.2795 19.5994 25.7232 18.2564 24.733 17.2662C23.7429 16.276 22.3999 15.7197 20.9995 15.7197C19.5992 15.7197 18.2562 16.276 17.266 17.2662C16.2758 18.2564 15.7195 19.5994 15.7195 20.9997C15.7195 22.4001 16.2758 23.7431 17.266 24.7333C18.2562 25.7234 19.5992 26.2797 20.9995 26.2797ZM9.56152 16.4997C8.74152 16.4997 8.06152 17.1797 8.06152 17.9997V23.9997C8.06152 24.8197 8.74152 25.4997 9.56152 25.4997C10.3815 25.4997 11.0615 24.8197 11.0615 23.9997V17.9997C11.0615 17.1797 10.4015 16.4997 9.56152 16.4997ZM32.4195 16.4997C31.5995 16.4997 30.9195 17.1797 30.9195 17.9997V23.9997C30.9195 24.8197 31.5995 25.4997 32.4195 25.4997C33.2395 25.4997 33.9195 24.8197 33.9195 23.9997V17.9997C33.9195 17.1797 33.2595 16.4997 32.4195 16.4997Z\" fill=\"var(--main-color)\"/></symbol><symbol viewBox=\"0 0 49 48\" id=\"pw-subordinate\"   fill=\"none\"> <path d=\"M7.04203 2H23.302C24.662 2 25.762 3.12 25.762 4.5V7.24C25.762 8.24 25.142 9.48 24.522 10.1L19.222 14.84C18.482 15.46 17.982 16.72 17.982 17.7V23.06C17.982 23.8 17.482 24.8 16.882 25.18L15.162 26.3C13.562 27.3 11.342 26.18 11.342 24.18V17.56C11.342 16.68 10.842 15.56 10.362 14.94L5.68203 9.94C5.06203 9.32 4.58203 8.2 4.58203 7.44V4.58C4.58203 3.12 5.68203 2 7.04203 2Z\" fill=\"var(--main-color)\"/> <path opacity=\"0.4\" d=\"M34.582 4H29.782C29.222 4 28.782 4.44 28.782 5V7.24C28.782 9.22 27.722 11.16 26.682 12.22L21.242 17.08C21.182 17.22 21.082 17.42 21.022 17.58V23.08C21.022 24.9 19.942 26.88 18.462 27.78L16.822 28.84C15.902 29.42 14.882 29.7 13.862 29.7C12.942 29.7 12.022 29.46 11.182 29C9.88203 28.28 8.98203 27.1 8.58203 25.74V20.42C8.58363 20.2888 8.55776 20.1588 8.5061 20.0383C8.45443 19.9177 8.37811 19.8093 8.28203 19.72L6.28203 17.72C5.64203 17.1 4.58203 17.54 4.58203 18.42V34C4.58203 39.52 9.06203 44 14.582 44H34.582C40.102 44 44.582 39.52 44.582 34V14C44.582 8.48 40.102 4 34.582 4Z\" fill=\"var(--main-color)\"/> <path d=\"M36.582 27.5H26.582C25.762 27.5 25.082 26.82 25.082 26C25.082 25.18 25.762 24.5 26.582 24.5H36.582C37.402 24.5 38.082 25.18 38.082 26C38.082 26.82 37.402 27.5 36.582 27.5ZM36.582 35.5H22.582C21.762 35.5 21.082 34.82 21.082 34C21.082 33.18 21.762 32.5 22.582 32.5H36.582C37.402 32.5 38.082 33.18 38.082 34C38.082 34.82 37.402 35.5 36.582 35.5Z\" fill=\"var(--main-color)\"/></symbol><symbol viewBox=\"0 0 80 80\" id=\"pw-wallet1\"   fill=\"none\"> <path opacity=\"0.4\" d=\"M60.134 45.1654C58.734 46.532 57.934 48.4987 58.134 50.5987C58.434 54.1987 61.734 56.832 65.334 56.832H71.6673V60.7987C71.6673 67.6987 66.034 73.332 59.134 73.332H20.8673C13.9673 73.332 8.33398 67.6987 8.33398 60.7987V38.3654C8.33398 31.4654 13.9673 25.832 20.8673 25.832H59.134C66.034 25.832 71.6673 31.4654 71.6673 38.3654V43.1654H64.934C63.0673 43.1654 61.3673 43.8987 60.134 45.1654Z\" fill=\"var(--main-color)\"/> <path d=\"M49.5007 13.1719V25.8385H20.8673C13.9673 25.8385 8.33398 31.4719 8.33398 38.3719V26.1385C8.33398 22.1719 10.7673 18.6385 14.4673 17.2385L40.934 7.23854C45.0673 5.7052 49.5007 8.73854 49.5007 13.1719ZM75.1973 46.5652V53.4319C75.1973 55.2652 73.7307 56.7652 71.864 56.8319H65.3307C61.7307 56.8319 58.4306 54.1985 58.1306 50.5985C57.9306 48.4985 58.7307 46.5319 60.1307 45.1652C61.364 43.8985 63.064 43.1652 64.9307 43.1652H71.864C73.7307 43.2319 75.1973 44.7319 75.1973 46.5652ZM46.6673 42.4985H23.334C21.9673 42.4985 20.834 41.3652 20.834 39.9985C20.834 38.6319 21.9673 37.4985 23.334 37.4985H46.6673C48.034 37.4985 49.1673 38.6319 49.1673 39.9985C49.1673 41.3652 48.034 42.4985 46.6673 42.4985Z\" fill=\"var(--main-color)\"/></symbol><symbol viewBox=\"0 0 220 160\" id=\"pw-Lottery\"   fill=\"none\"><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M110 130.476C137.877 130.476 160.476 107.877 160.476 80C160.476 52.1228 137.877 29.5238 110 29.5238C82.1228 29.5238 59.5238 52.1228 59.5238 80C59.5238 107.877 82.1228 130.476 110 130.476ZM110 133C139.271 133 163 109.271 163 80C163 50.7289 139.271 27 110 27C80.7289 27 57 50.7289 57 80C57 109.271 80.7289 133 110 133Z\" fill=\"currentColor\"/><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M76.6496 121.194C83.9231 111.56 96.1469 107.762 110 107.762C123.853 107.762 136.077 111.56 143.35 121.194C154.933 111.806 162.477 97.6313 162.974 81.6808C162.192 82.2271 161.351 82.5241 160.476 82.5241C156.295 82.5241 152.905 75.7443 152.905 67.3811C152.905 61.9503 154.334 57.1872 156.482 54.5147C147.471 38.1151 130.033 27 110 27C89.9666 27 72.5292 38.1151 63.5184 54.5147C65.6658 57.1872 67.0953 61.9503 67.0953 67.3811C67.0953 75.7443 63.7054 82.5241 59.5239 82.5241C58.6487 82.5241 57.8082 82.2271 57.0262 81.6808C57.523 97.6313 65.0675 111.806 76.6496 121.194ZM150.381 66.1192C150.381 86.3303 132.302 102.715 110 102.715C87.6982 102.715 69.6191 86.3303 69.6191 66.1192C69.6191 45.9081 87.6982 29.5238 110 29.5238C132.302 29.5238 150.381 45.9081 150.381 66.1192Z\" fill=\"currentColor\"/><path d=\"M109.986 92.619C105.583 92.619 101.666 91.9593 98.2355 90.6398C94.8238 89.3027 92.1459 87.4819 90.2018 85.1772C88.2578 82.8725 87.2857 80.2599 87.2857 77.3394C87.2857 75.0875 87.8384 73.0203 88.9439 71.1379C90.0684 69.2378 91.5932 67.6632 93.5182 66.4141C95.4432 65.1474 97.597 64.3381 99.9794 63.9863V63.6168C96.8536 63.0363 94.3187 61.6376 92.3746 59.4209C90.4305 57.1866 89.4585 54.5916 89.4585 51.6359C89.4585 48.8386 90.3448 46.3492 92.1173 44.1677C93.8899 41.9685 96.32 40.2444 99.4076 38.9953C102.514 37.7286 106.04 37.0952 109.986 37.0952C113.931 37.0952 117.448 37.7286 120.535 38.9953C123.642 40.262 126.082 41.9949 127.854 44.1941C129.627 46.3756 130.522 48.8562 130.541 51.6359C130.522 54.6092 129.531 57.2041 127.568 59.4209C125.605 61.6376 123.089 63.0363 120.021 63.6168V63.9863C122.365 64.3381 124.49 65.1474 126.396 66.4141C128.321 67.6632 129.846 69.2378 130.97 71.1379C132.114 73.0203 132.695 75.0875 132.714 77.3394C132.695 80.2599 131.714 82.8725 129.77 85.1772C127.825 87.4819 125.138 89.3027 121.707 90.6398C118.296 91.9593 114.388 92.619 109.986 92.619ZM109.986 84.2271C111.949 84.2271 113.664 83.9017 115.132 83.2507C116.599 82.5822 117.743 81.6673 118.563 80.5062C119.401 79.3275 119.82 77.9728 119.82 76.4422C119.82 74.8764 119.392 73.4953 118.534 72.299C117.676 71.0851 116.514 70.1351 115.046 69.4489C113.578 68.7452 111.892 68.3934 109.986 68.3934C108.099 68.3934 106.412 68.7452 104.925 69.4489C103.439 70.1351 102.267 71.0851 101.409 72.299C100.57 73.4953 100.151 74.8764 100.151 76.4422C100.151 77.9728 100.561 79.3275 101.38 80.5062C102.2 81.6673 103.353 82.5822 104.84 83.2507C106.326 83.9017 108.042 84.2271 109.986 84.2271ZM109.986 60.0806C111.625 60.0806 113.083 59.7727 114.36 59.157C115.637 58.5412 116.638 57.688 117.362 56.5972C118.086 55.5064 118.448 54.2485 118.448 52.8235C118.448 51.416 118.086 50.1845 117.362 49.1289C116.638 48.0557 115.646 47.2201 114.388 46.6219C113.131 46.0061 111.663 45.6983 109.986 45.6983C108.328 45.6983 106.86 46.0061 105.583 46.6219C104.306 47.2201 103.305 48.0557 102.581 49.1289C101.876 50.1845 101.523 51.416 101.523 52.8235C101.523 54.2485 101.885 55.5064 102.61 56.5972C103.334 57.688 104.335 58.5412 105.612 59.157C106.889 59.7727 108.347 60.0806 109.986 60.0806Z\" fill=\"currentColor\"/></symbol><symbol viewBox=\"0 0 100 50\" id=\"pw-JILI\"  fill=\"none\" ><path d=\"M25.2238 34.1448V15.0757C25.2238 14.5836 24.7361 14.4605 24.2974 14.4605C23.7827 14.4605 22.7534 14.4605 22.7534 13.5378C22.7534 12.3076 23.371 12.3076 23.6798 12.3076H34.7968C35.1056 12.3076 35.4145 12.6151 35.4145 13.5378C35.4144 14.153 34.7968 14.4605 34.488 14.4605C33.5616 14.4605 33.5616 15.0757 33.5616 15.0757V32.2994C33.5616 34.1448 32.3264 35.3751 30.4735 36.6053C28.1299 38.1615 25.3268 38.1432 23.9886 37.8356V35.3751C23.9886 35.3751 25.2238 34.7599 25.2238 34.1448Z\" fill=\"currentColor\"/><path d=\"M16.8861 35.0675C18.1213 36.9129 21.2093 37.8356 22.4446 37.8356V35.6826C21.3123 35.7852 21.0089 35.1341 21.2093 35.0675C23.9886 34.1448 24.2974 31.9918 23.9886 30.7616C23.7639 29.8664 22.1358 26.7632 18.7389 27.9935C15.6132 29.1255 15.4126 32.866 16.8861 35.0675Z\" fill=\"currentColor\"/><path d=\"M37.2673 13.2303C37.2673 12.5508 37.8203 12 38.5025 12H49.0019C49.6841 12 50.2372 12.5508 50.2372 13.2303V13.3926C50.2372 13.8586 49.9728 14.2846 49.5544 14.493L48.3843 15.0757V34.7599L49.3926 35.0947C49.897 35.2621 50.2372 35.7323 50.2372 36.2618V36.6053C50.2372 37.2848 49.6841 37.8356 49.0019 37.8356H38.5025C37.8203 37.8356 37.2673 37.2848 37.2673 36.6053V36.2618C37.2673 35.7323 37.6075 35.2621 38.1119 35.0947L39.1201 34.7599V15.0757L37.9501 14.493C37.5316 14.2846 37.2673 13.8586 37.2673 13.3926V13.2303Z\" fill=\"currentColor\"/><path d=\"M71.8536 13.2303C71.8536 12.5508 72.4067 12 73.0889 12H83.5883C84.2705 12 84.8235 12.5508 84.8235 13.2303V13.3926C84.8235 13.8586 84.5592 14.2846 84.1407 14.493L82.9707 15.0757V34.7599L83.9789 35.0947C84.4833 35.2621 84.8235 35.7323 84.8235 36.2618V36.6053C84.8235 37.2848 84.2705 37.8356 83.5883 37.8356H73.0889C72.4067 37.8356 71.8536 37.2848 71.8536 36.6053V36.2618C71.8536 35.7323 72.1939 35.2621 72.6983 35.0947L73.7065 34.7599V15.0757L72.5365 14.493C72.118 14.2846 71.8536 13.8586 71.8536 13.3926V13.2303Z\" fill=\"currentColor\"/><path d=\"M52.09 13.2303C52.09 12.5508 52.643 12 53.3252 12H63.8247C64.5069 12 65.0599 12.5508 65.0599 13.2303V13.3926C65.0599 13.8586 64.7956 14.2846 64.3771 14.493L63.2071 15.0757V37.8356H53.3252C52.643 37.8356 52.09 37.2848 52.09 36.6053V36.2618C52.09 35.7323 52.4302 35.2621 52.9346 35.0947L53.9429 34.7599V15.0757L52.7728 14.493C52.3544 14.2846 52.09 13.8586 52.09 13.3926V13.2303Z\" fill=\"currentColor\"/><path d=\"M67.2215 32.607C68.2297 31.2013 68.8428 29.6645 69.1471 28.767C69.2998 28.3165 69.7181 27.9935 70.1956 27.9935C70.7702 27.9935 71.236 28.4574 71.236 29.0298V37.8356H63.8247V35.3751C63.8247 35.3751 65.6775 34.7599 67.2215 32.607Z\" fill=\"currentColor\"/></symbol><symbol viewBox=\"0 0 100 50\" id=\"pw-PG\"  fill=\"none\" ><path d=\"M71.4286 11H57.9592V13.3636H55.5102V16.9091H51.8367V32.2727H55.5102V34.6364H57.9592V37H75.102V34.6364H77.551V32.2727H80V21.6364H66.5306V26.3636H75.102V28.7273H73.8776V29.9091H71.4286V32.2727H61.6327V29.9091H60.4082V28.7273H57.9592V19.2727H60.4082V15.7273H72.6531V19.2727H77.551V14.5455H76.3265V13.3636H71.4286V11Z\" fill=\"currentColor\"/><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M20 13.3636H22.449V11H45.7143V14.5455H44.4898V16.9091H48.1633V26.3636H44.4898V29.9091H39.5918V32.2727H26.1224V37H20V13.3636ZM24.898 15.7273H39.5918V19.2727H42.0408V24H39.5918V27.5455H24.898V15.7273Z\" fill=\"currentColor\"/></symbol><symbol viewBox=\"0 0 100 50\" id=\"pw-SPRIBE\"  fill=\"none\" ><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M29.0777 11.3055C36.8551 10.5866 39.289 10.7395 39.415 16.2593C39.541 21.7791 39.2413 25.6941 32.5309 25.9013V29.9225V34.2044H29.0776C29.0777 26.6692 29.0777 19.071 29.0777 11.3055ZM32.6153 22.2102C35.4513 22.3654 35.8156 22.0272 35.8575 19.3824C35.8677 18.742 35.8669 18.101 35.8582 17.4605C35.8195 14.6403 35.4441 14.3347 32.6153 14.8919V22.2102ZM61.3405 11.0975C61.6053 11.0975 61.9395 11.0832 62.3244 11.0667C64.7917 10.9611 69.3413 10.7665 71.0119 13.6818C72.5615 16.386 71.9707 19.5961 69.817 22.2078C72.8746 24.775 72.5169 28.2863 71.5553 31.5055C71.1702 32.7945 69.1831 34.0206 67.7218 34.3851C65.7535 34.8761 61.3404 34.5069 61.3404 34.5069C61.3405 26.8356 61.3405 19.2014 61.3405 11.0975ZM64.8514 23.7742V31.5093C64.8868 31.5093 64.9271 31.5095 64.9717 31.5098C65.7213 31.5144 67.6819 31.5265 68.0151 30.4901C68.3682 29.392 68.752 26.7925 68.0015 25.1674C67.2511 23.5424 66.3541 23.3047 64.8514 23.7742ZM64.8048 21.137C65.2642 21.137 67.2014 20.9214 67.7587 19.6062C68.316 18.291 68.752 16.9831 67.7073 15.4577C66.6627 13.9324 64.8048 14.5048 64.8048 14.5048V21.137ZM84.4481 35.9482V39H16V35.9482H84.4481ZM45.3352 11.0984C43.9021 11.0984 42.9631 11.0667 41.7225 11.0984V34.1661H45.2984V25.2222C47.8101 24.7687 48.7427 25.7993 48.6796 28.0601C48.6402 29.4718 48.6497 30.8849 48.6592 32.3077L48.6592 32.3085C48.6634 32.9386 48.6676 33.5705 48.6676 34.2051H52.6219C52.3648 32.9226 52.4005 31.6022 52.4359 30.296C52.5065 27.6838 52.5757 25.1287 50.2975 23.0486C52.4583 20.7805 53.1759 16.7441 51.731 13.9452C50.2009 10.9815 47.8084 11.0984 45.3352 11.0984ZM48.6717 16.8885C48.6939 20.8126 48.5951 21.5931 45.2304 21.6571C45.2304 19.3881 45.2304 16.7306 45.2304 14.5048C47.0252 14.5048 48.6592 14.6866 48.6717 16.8885ZM23.8476 17.4073H26.8794C26.6814 13.7142 25.3735 11.5708 22.8953 11.2123C20.631 10.8848 18.5387 11.186 17.1024 13.1453C15.6698 15.0996 15.7605 18.7214 17.3857 20.8592C18.0493 21.7321 18.8059 22.5349 19.5624 23.3376C20.343 24.1658 21.1235 24.9939 21.8016 25.8989C22.5156 26.8519 23.0091 28.1447 23.0961 29.3214C23.142 29.9437 22.7576 31.3712 21.5552 31.3121C20.5777 31.1532 20.1418 30.9353 19.7058 29.8453C19.537 29.3388 19.5854 28.44 19.6159 27.8756C19.6248 27.7113 19.6321 27.5753 19.6321 27.4856H16.1138C16.0995 27.7324 16.079 27.9658 16.0594 28.1898C16.0191 28.6485 15.9823 29.0679 16.0092 29.4832C16.2182 32.6968 18.6357 34.753 22.0229 34.6363C24.9777 34.5346 26.8794 31.3121 26.8329 28.9659C26.7865 26.6196 25.5915 24.8316 24.2512 22.999C23.6338 22.1549 23.0247 21.534 22.4598 20.9583C21.7983 20.2841 21.1974 19.6716 20.7152 18.835C20.1361 17.8301 19.4878 16.5481 19.9238 15.4581C20.3598 14.3682 21.5611 14.0802 22.5473 14.5125C23.5023 14.9312 23.8476 15.7583 23.8476 16.7178C23.8476 16.9871 23.8066 17.2957 23.8476 17.4073ZM74.4219 11.534H84.3986V14.7742H78.193V21.0397H83.0441V24.0929H82.7052H78.3285V31.0495H84.4491V34.2047H74.4217C74.4219 26.7314 74.4219 19.2518 74.4219 11.534ZM54.8039 34.2047H58.2917V11.0984H54.8039V34.2047Z\" fill=\"currentColor\"/></symbol><symbol viewBox=\"0 0 100 48\" id=\"pw-INOUT\"  fill=\"none\" ><path d=\"M34.627 12.4102H34.7295C35.1149 12.4102 35.4586 12.4114 35.7832 12.4219L35.7578 12.417H36.458C36.6353 12.417 36.8131 12.436 36.9863 12.4736L38.4219 12.7852C39.1535 12.9442 39.7981 13.3763 40.2227 13.9932C40.5604 14.484 40.7411 15.0662 40.7412 15.6621V16.0889C40.7412 16.4661 40.6914 16.8426 40.5938 17.207L36.9766 30.71C36.682 31.8092 36.0131 32.7719 35.0859 33.4316C34.6148 33.7668 34.0873 34.0156 33.5293 34.167L33.1377 34.2734C32.2344 34.5184 31.3087 34.6738 30.375 34.7383L29.8721 34.7725L25.3359 37.6094L24.127 37.6084L19.7822 34.8398H10.6689C9.32 34.8398 8.48744 34.8393 7.16113 34.4219C6.3929 34.18 5.90176 33.8501 5.51953 33.3887C5.04584 32.8166 5.00129 32.2056 5.00098 32.2012C5.00098 32.1773 5.0031 30.313 5.15918 29.6514C6.00803 26.054 6.21672 25.738 7.16113 22.2646C7.7122 20.238 8.06093 19.0994 8.64551 17.1211C9.17605 15.3257 9.4554 15.0391 10.5117 14.1533C10.9941 13.7489 11.309 13.5629 11.8828 13.2959C12.4632 13.0259 13.4441 12.7931 13.457 12.79L13.8613 12.7119C14.0914 12.6695 14.3782 12.6198 14.6035 12.5918C15.0492 12.5366 15.751 12.498 15.751 12.498L24.2988 12.458L28.8535 9.55859H30.0635L34.627 12.4102ZM95.002 15.0547C94.7154 16.1447 93.8728 19.4512 93.8477 19.5283H88.5811L86.9141 25.7217C86.0068 29.1119 85.195 32.1523 85.1709 32.249H79.6777C79.7015 32.1774 80.5616 29.248 81.4531 25.9209C82.3432 22.5978 83.0989 19.7978 83.1328 19.6875L83.1885 19.5127H77.8867C77.9109 19.4411 78.2368 18.3344 78.5234 17.2441C78.8094 16.1482 79.0641 15.1149 79.0811 15.0547H95.002ZM51.4824 15.0947C55.3109 15.1027 55.9644 15.1269 56.4023 15.2383C58.2012 15.716 58.7659 16.7665 58.3359 18.8359C58.1603 19.682 56.0038 27.7675 55.7646 28.46C55.2951 29.8528 54.4435 30.9761 53.4961 31.4775C52.1432 32.1857 51.2745 32.2733 45.9102 32.2256C42.4564 32.2017 41.636 32.1698 41.2061 32.0664C40.2191 31.8356 39.6693 31.4528 39.335 30.7764C39.0486 30.1794 39.0486 29.2717 39.335 28.0781C39.6055 26.9404 41.6573 19.2973 41.8184 18.8125C42.3517 17.2126 43.3075 16.0974 44.5811 15.5879C45.0613 15.399 46.7238 15.1406 46.7617 15.1348C46.7617 15.1348 49.0548 15.0868 51.4824 15.0947ZM66.4834 15.0547C66.4801 15.1228 65.7336 18.0153 64.8203 21.3828L63.1396 27.5527H68.9111C68.9428 27.505 69.7477 24.6145 70.6631 21.2236L72.3262 15.0547H77.707C77.7009 15.1018 76.9156 18.1017 75.9482 21.6855C74.9055 25.5778 74.0696 28.5233 73.8945 28.9453C73.1304 30.8077 72.1036 31.6763 70.1855 32.0664C69.5407 32.1937 69.0065 32.209 64.8125 32.209C59.7895 32.209 59.6057 32.1934 58.6104 31.7715C57.584 31.3257 57.2339 30.3461 57.5283 28.7227C57.6079 28.269 60.9176 15.6335 61.1104 15.0547H66.4834ZM8.49805 32.2012H13.5928L16.4277 21.6494H11.29L8.49805 32.2012ZM16.3682 32.2012H20.8779L23.7764 23.4521L23.7861 23.4863L26.6338 32.2012H32.6924C32.7019 32.1727 32.707 32.1572 32.707 32.1572L34.6855 24.793L37.3721 15.0547H32.6572L29.668 23.7598H29.667L26.5664 15.0547H20.875L16.3682 32.2012ZM46.834 19.9268C46.6264 20.6613 44.7959 27.505 44.7959 27.5527H50.6709L50.7578 27.29C50.8374 27.0513 52.6837 20.2008 52.7959 19.7275L52.8516 19.5127H46.9531L46.834 19.9268ZM11.9053 19.4951H17.0059L18.1992 15.0547H13.0049L11.9053 19.4951Z\" fill=\"currentColor\"/></symbol><symbol viewBox=\"0 0 100 50\" id=\"pw-TB_Chess\"  fill=\"none\" ><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M68.0002 24.4287C68.0002 34.0544 59.9413 41.8575 50.0001 41.8575C49.0978 41.8575 48.211 41.7932 47.3444 41.6691V38.4839C48.2059 38.6355 49.0935 38.7147 50.0002 38.7147C58.1487 38.7147 64.7544 32.3187 64.7544 24.4289C64.7544 16.539 58.1487 10.143 50.0002 10.143C47.2482 10.143 44.6722 10.8726 42.4672 12.1428H37.2329C40.4934 8.96647 45.0096 7 50.0001 7C59.9413 7 68.0002 14.8031 68.0002 24.4287ZM42.0329 36.4548V40.0615C36.0882 37.2157 32 31.2845 32 24.4287C32 21.8834 32.5635 19.4656 33.5763 17.2857H37.22C35.9645 19.387 35.246 21.8267 35.246 24.4289C35.246 29.4771 37.9504 33.9138 42.0329 36.4548ZM55.6063 12.9997H34.8029L32.7374 16.1426C35.5353 16.1426 39.049 16.1305 42.6227 16.1132V41.8571L46.4588 43V16.0931C53.768 16.0518 60.3277 15.9998 60.3277 15.9998C60.3277 15.9998 59.8851 15.0632 58.8523 14.2855C57.8195 13.5077 56.7867 12.9997 55.6063 12.9997ZM51.4752 17.2855H47.6391V33.7142H56.3441C59.4565 33.7142 61.6556 30.7142 61.9506 28.857V26.2856C61.9506 23.5713 59.4424 22.5712 59.4424 22.5712C59.4424 22.5712 60.9179 21.7141 60.9179 19.4284V17.2855H57.2293V19.4284C57.2293 20.6855 55.9014 21.2855 55.1637 21.2855H51.4752V17.2855ZM55.9014 24.7141H51.4752V30.4285H55.7539C57.5244 30.4285 58.2621 28.857 58.2621 28.1427V26.9999C58.2621 25.7427 56.7867 24.7141 55.9014 24.7141Z\" fill=\"currentColor\"/></symbol>";

export function PvSprite() {
  return <svg aria-hidden="true" style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }} dangerouslySetInnerHTML={{ __html: SPRITE }} />;
}

export function PvIcon({ name, className, style }: { name: string; className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={`ico ${className ?? ""}`} style={style} aria-hidden="true">
      <use href={`#pw-${name}`} />
    </svg>
  );
}

const Back = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 4l-8 8 8 8" /></svg>
);
export const Arrow = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 4l8 8-8 8" /></svg>
);
const Check = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5l5 5L20 6.5" /></svg>
);

/** Wrapper that loads the styles and the icon sprite. */
export function PvPage({ children, bleed, className, style }: { children: ReactNode; bleed?: boolean; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`pvw ${bleed ? "bleed" : ""} ${className ?? ""}`} style={style}>
      <style>{PV_CSS}</style>
      <PvSprite />
      {children}
    </div>
  );
}

export function PvNav({ title, onBack, right, onRight }: { title: string; onBack?: (() => void) | undefined; right?: ReactNode; onRight?: (() => void) | undefined }) {
  return (
    <div className="nav">
      {onBack && (
        <button className="l" onClick={onBack} aria-label="Back">
          <Back />
        </button>
      )}
      <div className="c">{title}</div>
      {right && (
        <button className="r" onClick={onRight}>
          {right}
        </button>
      )}
    </div>
  );
}

/** Green-to-lime balance card used on the Deposit and Withdraw pages. */
export function PvBalance({ label, amount, onRefresh }: { label: string; amount: string; onRefresh?: () => void }) {
  const [spin, setSpin] = useState(false);
  return (
    <div className="bal">
      <div className="bal-h">
        <img src={PV_IMG.balance} alt="" />
        {label}
      </div>
      <div className="bal-m">
        <p>{amount}</p>
        <img
          src={PV_IMG.refresh}
          alt="Refresh"
          className={spin ? "spin" : ""}
          onClick={() => {
            setSpin(true);
            setTimeout(() => setSpin(false), 800);
            onRefresh?.();
          }}
        />
      </div>
      <span className="bal-chip" />
      <span className="bal-stars">****&nbsp;&nbsp;&nbsp;****</span>
    </div>
  );
}

export function PvEmpty({ text = "No data" }: { text?: string }) {
  return (
    <div className="empty">
      <svg viewBox="0 0 64 64" fill="none">
        <rect x="10" y="14" width="44" height="38" rx="6" fill="#3B3833" />
        <rect x="18" y="24" width="28" height="4" rx="2" fill="#3B3833" />
        <rect x="18" y="33" width="20" height="4" rx="2" fill="#3B3833" />
        <circle cx="46" cy="46" r="9" fill="#3B3833" />
        <path d="M43 46h6" stroke="#3B3833" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      {text}
    </div>
  );
}

export function PvSmartPick({ icon }: { icon?: ReactNode; channel?: string }) {
  return (
    <div className="box smart">
      <div className="ic">
        {icon ?? (
          // Sparkle stars logo
          <svg viewBox="0 0 24 24" width="66%" height="66%" fill="#1A1918">
            <path d="M10 2.5l1.75 5.25L17 9.5l-5.25 1.75L10 16.5l-1.75-5.25L3 9.5l5.25-1.75L10 2.5z" />
            <path d="M18.5 13l.95 2.55L22 16.5l-2.55.95L18.5 20l-.95-2.55L15 16.5l2.55-.95L18.5 13z" />
            <path d="M18 2l.6 1.4L20 4l-1.4.6L18 6l-.6-1.4L16 4l1.4-.6L18 2z" />
          </svg>
        )}
      </div>
      <div className="tx">
        <p>Deposit channel</p>
        <h3>Smart pick</h3>
      </div>
      <div className="tag">
        <Check />
        <span>Auto-assigned</span>
      </div>
    </div>
  );
}

// ------------------------------------------------------------
// Wallet page  (pakvip21.com/#/wallet)
// ------------------------------------------------------------
function Circle({ pct }: { pct: number }) {
  const r = 500;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, pct));
  return (
    <div className="circ">
      <svg viewBox="0 0 1100 1100">
        <circle cx="550" cy="550" r={r} fill="none" stroke="#3B3833" strokeWidth="100" />
        <circle
          cx="550" cy="550" r={r} fill="none" stroke="rgb(240,150,14)" strokeWidth="100" strokeLinecap="butt"
          strokeDasharray={`${(c * p) / 100} ${c}`} transform="rotate(-90 550 550)" style={{ transition: "stroke-dasharray .6s ease" }}
        />
      </svg>
      <div className="tx">{`${Math.round(p * 100) / 100}%`}</div>
    </div>
  );
}

const VENDORS = [
  { code: "Lottery", title: "Lottery" },
  { code: "JILI", title: "JILI" },
  { code: "SPRIBE", title: "SPRIBE" },
  { code: "INOUT", title: "INOUT" },
  { code: "PG", title: "PG Soft" },
  { code: "TB_Chess", title: "TB Chess" },
];

export type WalletMainProps = {
  mainBalance: number;
  thirdParty?: number;
  /** salary wallet: withdraw only, can't be used in games */
  salaryBalance?: number | undefined;
  /** advance: locked until the admin releases it */
  advanceBalance?: number | undefined;
  /** show salary / advance only to people who have received them at least once */
  showSalary?: boolean | undefined;
  showAdvance?: boolean | undefined;
  onSalaryWithdraw?: (() => void) | undefined;
  totalDeposit: number;
  totalWithdraw: number;
  money: (n: number) => string;
  onBack?: (() => void) | undefined;
  onTransfer: () => Promise<void> | void;
  onDeposit: () => void;
  onWithdraw: () => void;
  onDepositHistory: () => void;
  onWithdrawHistory: () => void;
};

export function WalletMain(p: WalletMainProps) {
  const third = p.thirdParty ?? 0;
  const salary = p.salaryBalance || 0;
  const advance = p.advanceBalance || 0;
  const showSalary = !!p.showSalary || salary > 0;
  const showAdvance = !!p.showAdvance || advance > 0;
  const total = p.mainBalance + third + salary + advance;
  const mainPct = total > 0 ? Math.round((p.mainBalance / total) * 10000) / 100 : 0;
  const thirdPct = total > 0 ? Math.round((third / total) * 10000) / 100 : 0;
  const [delay, setDelay] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const transfer = async () => {
    if (delay > 0) return;
    setDelay(5);
    await p.onTransfer();
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => {
      setDelay((d) => {
        if (d <= 1) {
          if (timer.current) clearInterval(timer.current);
          return 0;
        }
        return d - 1;
      });
    }, 1000);
  };
  const shortcuts = [
    { title: "Deposit", img: PV_IMG.depositIcon, go: p.onDeposit },
    { title: "Withdraw", img: PV_IMG.withdrawIcon, go: p.onWithdraw },
    { title: "Deposit history", img: PV_IMG.depositHistory, go: p.onDepositHistory },
    { title: "Withdrawal history", img: PV_IMG.withdrawHistory, go: p.onWithdrawHistory },
  ];
  return (
    <PvPage bleed>
      <div className="wl-h">
        <PvNav title="Wallet" onBack={p.onBack} />
        <div className="wl-belly">
          <PvIcon name="wallet1" />
          <div className="amt">{p.money(total)}</div>
          <span>Total balance</span>
          <div className="wl-tot">
            <div>
              <p className="n">{p.money(p.totalWithdraw)}</p>
              <p>Total Withdrawal Amount</p>
            </div>
            <div>
              <p className="n">{p.money(p.totalDeposit)}</p>
              <p>Total deposit amount</p>
            </div>
          </div>
        </div>
      </div>
      <div className="wl-c">
        <div className="wl-box">
          <div className="wl-pb">
            <div>
              <Circle pct={mainPct} />
              <h3>{p.money(p.mainBalance)}</h3>
              <span>Main wallet</span>
            </div>
            <div>
              <Circle pct={thirdPct} />
              <h3>{p.money(third)}</h3>
              <span>3rd party wallet</span>
            </div>
          </div>
          {(showSalary || showAdvance) && (
            <div className="xw">
              {showSalary && (
                <div className="xw-r">
                  <i className="g">Rs</i>
                  <div className="xw-l"><b>Agent reward</b><span>Withdraw only · can't be used in games</span></div>
                  <div className="xw-e">
                    <div className="xw-v g">{p.money(salary)}</div>
                    {p.onSalaryWithdraw && salary > 0 && <button onClick={p.onSalaryWithdraw}>Withdraw</button>}
                  </div>
                </div>
              )}
              {showAdvance && (
                <div className="xw-r">
                  <i className="o">Rs</i>
                  <div className="xw-l"><b>Advance</b><span>Locked · withdrawable after release</span></div>
                  <div className="xw-e"><div className="xw-v o">{p.money(advance)}</div></div>
                </div>
              )}
            </div>
          )}
          <div className="wl-rb">
            {delay === 0 ? <button onClick={transfer}>Main wallet transfer</button> : <button className="dis">Recalling {delay}</button>}
          </div>
          <div className="wl-ud">
            {shortcuts.map((s) => (
              <button key={s.title} onClick={s.go}>
                <div className="img"><img src={s.img} alt="" /></div>
                <span>{s.title}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="wl-gl">
          {VENDORS.map((v) => {
            const bal = v.code === "Lottery" ? p.mainBalance : 0;
            return (
              <div key={v.code} className={bal > 0 ? "sel" : ""}>
                <PvIcon name={v.code} />
                <h3>{p.money(bal).replace(/^Rs\s?/, "")}</h3>
                <span>{v.title}</span>
              </div>
            );
          })}
        </div>
      </div>
    </PvPage>
  );
}

// ------------------------------------------------------------
// Agency page (Earn)  (pakvip21.com/#/promotion)
// ------------------------------------------------------------
export type AgentSide = { register: number; depositors: number; deposit: number; first: number };

export type EarnMainProps = {
  money: (n: number) => string;
  yesterdayCommission: number;
  totalCommission: number;
  weekCommission: number;
  teamBetYesterday: number;
  direct: AgentSide;
  team: AgentSide;
  directMembers: number;
  teamMembers: number;
  day?: string | undefined;
  slide: number;
  setSlide: (n: number) => void;
  inviteCode: string;
  onInviteLink: () => void;
  onCopyCode: () => void;
  onPartner: () => void;
  onSubordinate: () => void;
  onAgentService: () => void;
  open: string | null;
  setOpen: (k: string | null) => void;
  history: { day: string; team_bet: number; commission: number }[];
  salaryBalance: number;
  advanceBalance?: number | undefined;
  showSalary?: boolean | undefined;
  showAdvance?: boolean | undefined;
  headAgent: boolean;
  onSalaryWithdraw: () => void;
  // live numbers for today (agent_live); null until the server answers
  live?: { direct: AgentSide; team: AgentSide; team_bet: number; commission: number; rate: number } | null | undefined;
};

// The server's "team" numbers include the user's own direct invitees (level 1).
// Team subordinates must show only level 2 and below (people invited by your invitees),
// so the direct numbers are taken out here.
function teamOnly(team: AgentSide, direct: AgentSide): AgentSide {
  const sub = (a: number, b: number) => Math.max(0, Math.round(((a || 0) - (b || 0)) * 100) / 100);
  return {
    register: sub(team.register, direct.register),
    depositors: sub(team.depositors, direct.depositors),
    deposit: sub(team.deposit, direct.deposit),
    first: sub(team.first, direct.first),
  };
}

export function EarnMain(p: EarnMainProps) {
  const touchX = useRef<number | null>(null);
  const [view, setView] = useState<"today" | "yesterday">("today");
  // Earn sub-pages copied from PakVIP (Invitation rules, Rebate ratio, Agent line, Commission details)
  const [page, setPage] = useState<null | "rules" | "rebate" | "agent" | "commission">(null);
  const showToday = view === "today" && !!p.live;
  const side = (title: string, icon: string, s: AgentSide) => (
    <div className="info">
      <div className="head">
        <PvIcon name={icon} />
        {title}
      </div>
      <div className="ln"><div>{s.register}</div>Number of register</div>
      <div className="ln g"><div>{s.depositors}</div>Deposit number</div>
      <div className="ln o"><div>{p.money(s.deposit)}</div>Deposit amount</div>
      <div className="ln"><div>{s.first}</div>Number of people making first deposit</div>
    </div>
  );
  const cells: { key: string; title: string; icon: string; go: () => void; expand?: boolean }[] = [
    { key: "partner", title: "Partner rewards", icon: "team_partner", go: p.onPartner },
    { key: "code", title: "Copy invitation code", icon: "copy_Code", go: p.onCopyCode },
    { key: "subdata", title: "Subordinate data", icon: "team_port", go: p.onSubordinate },
    { key: "commission", title: "Commission detail", icon: "commission", go: () => setPage("commission") },
    { key: "rules", title: "Invitation rules", icon: "invite_reg", go: () => setPage("rules") },
    { key: "agent", title: "Agent line customer service", icon: "server", go: () => setPage("agent") },
    { key: "rebate", title: "Rebate ratio", icon: "rebateRatio", go: () => setPage("rebate") },
  ];
  return (
    <PvPage bleed>
      <PvNav title="Agency" right={<PvIcon name="subordinate" />} onRight={p.onSubordinate} />
      <div
        className="ag-hero"
        onTouchStart={(e) => { touchX.current = e.touches[0]?.clientX ?? null; }}
        onTouchEnd={(e) => {
          const x0 = touchX.current;
          touchX.current = null;
          const x1 = e.changedTouches[0]?.clientX;
          if (x0 == null || x1 == null || Math.abs(x1 - x0) < 30) return;
          p.setSlide(x1 < x0 ? 1 : 0);
        }}
      >
        <div className="ag-slides">
          <div className="ag-track" style={{ transform: `translateX(-${p.slide * 100}%)` }}>
            <div className="ag-slide">
              <div className="ag-amount">{p.money(p.yesterdayCommission)}</div>
              <div className="ag-pill">Yesterday's total commission</div>
              <div className="ag-tip">Upgrade the level to increase commission income</div>
            </div>
            <div className="ag-slide">
              <div className="ag-two">
                <div>
                  <div className="ag-amount">{p.money(p.totalCommission)}</div>
                  <div className="ag-pill">Total commission</div>
                </div>
                <div>
                  <div className="ag-amount">{p.money(p.weekCommission)}</div>
                  <div className="ag-pill">This week</div>
                </div>
              </div>
              <div className="ag-tip">Yesterday your team bet {p.money(p.teamBetYesterday)}</div>
            </div>
          </div>
        </div>
        <div className="ag-dots">
          {[0, 1].map((k) => (
            <button key={k} className={p.slide === k ? "on" : ""} onClick={() => p.setSlide(k)} aria-label={`Slide ${k + 1}`} />
          ))}
        </div>
        <div className="ag-info">
          {side("Direct subordinates", "team_partner", showToday && p.live ? p.live.direct : p.direct)}
          {side("Team subordinates", "team_port", teamOnly(showToday && p.live ? p.live.team : p.team, showToday && p.live ? p.live.direct : p.direct))}
        </div>
      </div>
      {p.live && (
        <div className="ag-view">
          <button className={view === "today" ? "on" : ""} onClick={() => setView("today")}>Today (live)</button>
          <button className={view === "yesterday" ? "on" : ""} onClick={() => setView("yesterday")}>Yesterday</button>
        </div>
      )}
      {showToday && p.live ? (
        <div className="ag-day"><i className="ag-dot" />Live · today your team bet {p.money(p.live.team_bet)} · commission so far {p.money(p.live.commission)}</div>
      ) : (
        <div className="ag-day">Yesterday's data{p.day ? ` (${p.day})` : ""} · updates every night at 12:00 AM</div>
      )}
      <div className="ag-content">
        <div className="ag-share">
          <button onClick={p.onInviteLink}>INVITATION LINK</button>
        </div>

        {(p.showSalary || p.showAdvance || p.salaryBalance > 0 || (p.advanceBalance ?? 0) > 0) && (
          <div className="cell xw xw-cell">
            {(p.showSalary || p.salaryBalance > 0) && (
              <div className="xw-r">
                <i className="g">Rs</i>
                <div className="xw-l"><b>Agent reward{p.headAgent ? " · Head agent" : ""}</b><span>Withdraw only · can't be used in games</span></div>
                <div className="xw-e">
                  <div className="xw-v g">{p.money(p.salaryBalance)}</div>
                  <button onClick={p.onSalaryWithdraw}>Withdraw</button>
                </div>
              </div>
            )}
            {(p.showAdvance || (p.advanceBalance ?? 0) > 0) && (
              <div className="xw-r">
                <i className="o">Rs</i>
                <div className="xw-l"><b>Advance</b><span>Locked · withdrawable after release</span></div>
                <div className="xw-e"><div className="xw-v o">{p.money(p.advanceBalance ?? 0)}</div></div>
              </div>
            )}
          </div>
        )}

        {cells.map((c) => (
          <div className="cell" key={c.key}>
            <button className="cell-i" onClick={c.go}>
              <div className="lb">
                <PvIcon name={c.icon} />
                <span>{c.title}</span>
              </div>
              <div className="ar">
                {c.key === "code" && (
                  <span>
                    {p.inviteCode}
                    <PvIcon name="copy" />
                  </span>
                )}
                {c.key !== "code" && <Arrow className={c.expand && p.open === c.key ? "dn" : ""} />}
              </div>
            </button>
          </div>
        ))}

        <div className="comm">
          <div className="comm-t">
            <PvIcon name="promotionData" />
            <span>Promotion data</span>
          </div>
          <div className="comm-b">
            <div><span>{p.money(p.weekCommission)}</span><span>This Week</span></div>
            <i />
            <div><span>{p.money(p.totalCommission)}</span><span>Total commission</span></div>
          </div>
          <div className="comm-b">
            <div><span>{p.directMembers}</span><span>Direct Subordinate</span></div>
            <i />
            <div><span>{p.teamMembers}</span><span>Total number of subordinates in the team</span></div>
          </div>
        </div>
      </div>
      {page === "rules" && <InvitationRulesPage onBack={() => setPage(null)} onRebate={() => setPage("rebate")} rate={p.live?.rate} />}
      {page === "rebate" && <RebateRatioPage onBack={() => setPage(null)} rate={p.live?.rate} />}
      {page === "agent" && <AgentLinePage onBack={() => setPage(null)} />}
      {page === "commission" && <CommissionDetailsPage onBack={() => setPage(null)} history={p.history} money={p.money} />}
    </PvPage>
  );
}
