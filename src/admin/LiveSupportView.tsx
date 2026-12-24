import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine, ArrowUpFromLine, KeyRound, MessageCircle, Send, Image as ImageIcon, Trash2, X, ArrowLeft, Headphones,
  Link2, Plus, RefreshCw, FileText, Copy, Loader2, CheckCircle2, XCircle, Clock,
} from "lucide-react";
import {
  adminTickets, adminMessages, adminSend, adminUpdateTicket, adminDeleteTicket, imageToDataUrl, usePolled, supportError, fmtTime,
  loadAgentLines, saveAgentLines, CATEGORY_LABEL, STATUS_COLOR,
  type AdminTicket, type TicketCategory, type AgentLine, type ChatMessage,
} from "@/lib/support-store";

// ------------------------------------------------------------------ //
// ADMIN > LIVE SUPPORT                                               //
// One section per problem type. Each section holds the player's      //
// work orders (forms) and live chats with that label.                //
// Closing a live chat deletes it for both sides.                     //
// ------------------------------------------------------------------ //

type Section = TicketCategory | "lines";
const SECTIONS: { id: Section; label: string; icon: typeof MessageCircle; color: string }[] = [
  { id: "deposit", label: "Deposit", icon: ArrowDownToLine, color: "#17B15E" },
  { id: "withdraw", label: "Withdrawal", icon: ArrowUpFromLine, color: "#FFA43A" },
  { id: "password", label: "Password change", icon: KeyRound, color: "#3F8CFF" },
  { id: "general", label: "Live chat (other)", icon: MessageCircle, color: "#21d9cc" },
  { id: "lines", label: "Agent line links", icon: Link2, color: "#B58CFF" },
];

const isOpen = (t: AdminTicket) => t.kind === "chat" || t.status === "Pending" || t.status === "Processing";
const needsYou = (t: AdminTicket) => (t.kind === "chat" ? t.unread > 0 : t.status === "Pending");
const money = (n: number) => `Rs ${n.toLocaleString()}`;

export function useLiveSupportBadge() {
  const [list] = usePolled(adminTickets, 15000);
  return (list || []).filter(needsYou).length;
}

export default function LiveSupportView() {
  const [section, setSection] = useState<Section>("deposit");
  const [tickets, refresh] = usePolled(adminTickets, 5000);
  const [preview, setPreview] = useState<string | null>(null);
  const all = tickets || [];

  const stats = (c: TicketCategory) => {
    const list = all.filter((t) => t.category === c && isOpen(t));
    return { open: list.length, attention: list.filter(needsYou).length };
  };

  return (
    <div className="admin-panel p-4 md:p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2"><Headphones className="w-4 h-4 text-[#21d9cc]" /> Customer Support</h3>
          <p className="text-xs text-[#8290aa]">Each problem has its own section. Open a ticket, fix the issue, then close it.</p>
        </div>
        <button onClick={refresh} className="p-2 rounded-lg bg-[#17223b] border border-[#263047] text-[#8290aa] hover:text-white" title="Refresh"><RefreshCw className="w-4 h-4" /></button>
      </div>

      {tickets === null && <p className="text-xs text-rose-400">Could not load tickets. Run support-system.sql once in the SQL editor, then refresh.</p>}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {SECTIONS.map((s) => {
          const st = s.id === "lines" ? null : stats(s.id);
          const on = section === s.id;
          return (
            <button key={s.id} onClick={() => setSection(s.id)}
              className="text-left rounded-xl p-3 border transition"
              style={{ background: on ? `${s.color}1F` : "#0f1729", borderColor: on ? s.color : "#263047" }}>
              <div className="flex items-center justify-between">
                <s.icon className="w-4 h-4" style={{ color: s.color }} />
                {st && st.attention > 0 && <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">{st.attention}</span>}
              </div>
              <div className="text-xs font-bold text-white mt-2">{s.label}</div>
              <div className="text-[11px] text-[#8290aa]">{st ? `${st.open} open` : "Earn page links"}</div>
            </button>
          );
        })}
      </div>

      {section === "lines" ? (
        <AgentLinesEditor />
      ) : (
        <TicketDesk key={section} category={section} tickets={all.filter((t) => t.category === section)} allTickets={all} refresh={refresh} onPreview={setPreview} />
      )}

      {preview && (
        <div className="fixed inset-0 z-[80] bg-black/90 flex items-center justify-center p-4" onClick={() => setPreview(null)}>
          <img src={preview} alt="Preview" className="max-w-full max-h-full rounded-lg" />
          <button className="absolute top-4 right-4 text-white" aria-label="Close"><X className="w-6 h-6" /></button>
        </div>
      )}
    </div>
  );
}

// ---------- tickets of one section ----------
function TicketDesk({ category, tickets, allTickets, refresh, onPreview }: {
  category: TicketCategory; tickets: AdminTicket[]; allTickets: AdminTicket[]; refresh: () => void; onPreview: (u: string) => void;
}) {
  const [view, setView] = useState<"open" | "closed">("open");
  const [q, setQ] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const hasForms = category === "deposit" || category === "withdraw";

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return tickets
      .filter((t) => (view === "open" ? isOpen(t) : !isOpen(t)))
      .filter((t) => !s || t.phone.includes(s) || String(t.uid).includes(s) || t.order_no.toLowerCase().includes(s) || t.id.toLowerCase().includes(s) || t.trx_id.toLowerCase().includes(s))
      .sort((a, b) => Number(needsYou(b)) - Number(needsYou(a)) || b.updated_at.localeCompare(a.updated_at));
  }, [tickets, view, q]);
  const active = allTickets.find((t) => t.id === activeId) || null;
  const closedCount = tickets.filter((t) => !isOpen(t)).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex bg-[#17223b] p-1 rounded-xl border border-[#263047]">
          <button onClick={() => setView("open")} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${view === "open" ? "bg-[#263047] text-white" : "text-[#8290aa]"}`}>Open ({tickets.filter(isOpen).length})</button>
          {hasForms && <button onClick={() => setView("closed")} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${view === "closed" ? "bg-[#263047] text-white" : "text-[#8290aa]"}`}>Closed ({closedCount})</button>}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search phone, UID, order or TID" className="flex-1 min-w-[180px] h-9 rounded-lg bg-[#0b1021] border border-[#263047] px-3 text-xs text-white outline-none focus:border-[#21d9cc]" />
      </div>

      <div className="grid md:grid-cols-[300px_1fr] gap-3 md:h-[70vh] md:min-h-[460px]">
        {/* list */}
        <div className={`rounded-xl border border-[#263047] bg-[#0f1729] overflow-hidden flex-col ${active ? "hidden md:flex" : "flex"}`}>
          <div className="flex-1 overflow-y-auto max-h-[70vh] md:max-h-none">
            {list.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8290aa]">No {view} tickets in {CATEGORY_LABEL[category]}.</div>
            ) : list.map((t) => (
              <button key={t.id} onClick={() => setActiveId(t.id)} className={`w-full text-left px-3 py-2.5 border-b border-[#263047]/60 ${activeId === t.id ? "bg-[#17223b]" : "hover:bg-white/5"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${t.kind === "chat" ? "bg-[#21d9cc]/15 text-[#21d9cc]" : "bg-amber-400/15 text-amber-300"}`}>{t.kind === "chat" ? "CHAT" : "FORM"}</span>
                    <span className="text-xs font-bold text-white">{t.phone}</span>
                  </span>
                  {t.kind === "chat"
                    ? t.unread > 0 && <span className="min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center">{t.unread}</span>
                    : <span className="text-[10px] font-bold" style={{ color: STATUS_COLOR[t.status] }}>{t.status}</span>}
                </div>
                <div className="text-[10px] text-[#8290aa] mt-0.5">UID {t.uid || "-"} · {fmtTime(t.updated_at).slice(5, 16)}</div>
                {t.kind === "form"
                  ? <div className="text-[11px] text-[#aab4c8] mt-0.5 truncate">{t.order_no} · <b className="text-amber-300">{money(t.amount)}</b></div>
                  : <div className="text-[11px] text-[#aab4c8] mt-0.5 truncate">{t.last || "No messages yet"}</div>}
              </button>
            ))}
          </div>
        </div>

        {/* detail */}
        <div className={`rounded-xl border border-[#263047] bg-[#0f1729] overflow-hidden flex-col min-h-[460px] ${active ? "flex" : "hidden md:flex"}`}>
          {!active ? (
            <div className="flex-1 flex items-center justify-center text-xs text-[#8290aa] p-6 text-center">Select a ticket to see the details.</div>
          ) : active.kind === "form" ? (
            <FormDetail t={active} onBack={() => setActiveId(null)} refresh={refresh} onPreview={onPreview}
              chat={allTickets.find((c) => c.kind === "chat" && c.phone === active.phone) || null}
              openChat={(id) => setActiveId(id)} />
          ) : (
            <ChatDetail t={active} onBack={() => setActiveId(null)} refresh={refresh} onPreview={onPreview} onClosed={() => setActiveId(null)} />
          )}
        </div>
      </div>
    </div>
  );
}

function Btn({ c, onClick, children, disabled }: { c: string; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return <button onClick={onClick} disabled={disabled} className="px-3 py-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1.5 disabled:opacity-50" style={{ color: c, borderColor: `${c}55`, background: `${c}14` }}>{children}</button>;
}

function Field({ k, v, copy }: { k: string; v: React.ReactNode; copy?: string }) {
  return (
    <div className="rounded-lg bg-[#0b1021] border border-[#263047] px-3 py-2 min-w-0">
      <div className="text-[10px] text-[#8290aa]">{k}</div>
      <div className="text-xs text-white flex items-center gap-1.5 break-all">
        {v}
        {copy && <button onClick={() => navigator.clipboard?.writeText(copy)} className="text-[#8290aa] hover:text-white flex-shrink-0" title="Copy"><Copy className="w-3 h-3" /></button>}
      </div>
    </div>
  );
}

function DetailHead({ t, onBack, right }: { t: AdminTicket; onBack: () => void; right?: React.ReactNode }) {
  return (
    <div className="min-h-[48px] px-3 py-2 flex items-center gap-2 border-b border-[#263047] flex-shrink-0">
      <button onClick={onBack} className="md:hidden text-[#8290aa]" aria-label="Back"><ArrowLeft className="w-4 h-4" /></button>
      <div className="text-xs min-w-0">
        <div><b className="text-white">{t.phone}</b> <span className="text-[#8290aa]">· UID {t.uid || "-"}</span></div>
        <div className="text-[10px] text-[#8290aa] font-mono">{t.id} · {fmtTime(t.created_at)}</div>
      </div>
      <div className="ml-auto flex items-center gap-1.5">{right}</div>
    </div>
  );
}

// ---------- deposit / withdrawal work order ----------
function FormDetail({ t, onBack, refresh, onPreview, chat, openChat }: {
  t: AdminTicket; onBack: () => void; refresh: () => void; onPreview: (u: string) => void; chat: AdminTicket | null; openChat: (id: string) => void;
}) {
  const [reply, setReply] = useState(t.admin_reply);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { setReply(t.admin_reply); setErr(""); }, [t.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = isOpen(t);

  const act = async (status: "Processing" | "Completed" | "Rejected") => {
    setErr("");
    let text = reply.trim();
    if (status === "Completed" && !text) text = t.category === "deposit" ? "Your deposit has been verified and credited. Thank you." : "Your withdrawal has been checked and resolved.";
    if (status === "Rejected" && !text) return setErr("Write the reason in the reply box first. The player sees it in Progress Query.");
    setBusy(true);
    const r = await adminUpdateTicket(t.id, status, status === "Processing" ? null : text);
    setBusy(false);
    if (!r.ok) return setErr(supportError(r.error));
    refresh();
    if (status !== "Processing") onBack();
  };
  const del = async () => {
    if (!confirm("Delete this work order permanently?")) return;
    const r = await adminDeleteTicket(t.id);
    if (!r.ok) return setErr(supportError(r.error));
    refresh(); onBack();
  };

  return (
    <>
      <DetailHead t={t} onBack={onBack} right={
        <>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ color: STATUS_COLOR[t.status], background: `${STATUS_COLOR[t.status]}1F` }}>{t.status}</span>
          {!open && <button onClick={del} className="p-1.5 text-[#8290aa] hover:text-rose-400" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>}
        </>
      } />
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <div className="text-sm font-bold text-white">{CATEGORY_LABEL[t.category]}</div>
        <div className="grid grid-cols-2 gap-2">
          <Field k={t.category === "deposit" ? "Deposit number" : "Order ID"} v={<span className="font-mono">{t.order_no}</span>} copy={t.order_no} />
          <Field k="Amount" v={<b className="text-amber-300">{money(t.amount)}</b>} />
          {t.category === "deposit" && <Field k="TID (transaction ID)" v={<span className="font-mono">{t.trx_id}</span>} copy={t.trx_id} />}
          <Field k="Submitted" v={fmtTime(t.created_at)} />
        </div>
        {t.category === "deposit" && t.order_no && <p className="text-[11px] text-[#8290aa]">To credit the player, approve deposit <b className="text-white">{t.order_no}</b> in Deposits. Closing this ticket does not add balance.</p>}

        <div className="grid sm:grid-cols-2 gap-3">
          {t.screenshot_url && (
            <div>
              <div className="text-[11px] text-[#8290aa] mb-1">Payment screenshot</div>
              <img src={t.screenshot_url} alt="Payment screenshot" onClick={() => onPreview(t.screenshot_url)} className="w-full max-h-64 object-contain rounded-lg border border-[#263047] bg-black cursor-zoom-in" />
            </div>
          )}
          {t.statement_url && (
            <div>
              <div className="text-[11px] text-[#8290aa] mb-1">PDF bank statement</div>
              <a href={t.statement_url} target="_blank" rel="noreferrer" className="h-24 rounded-lg border border-[#263047] bg-[#0b1021] flex items-center justify-center gap-2 text-xs text-[#21d9cc] hover:underline">
                <FileText className="w-5 h-5" /> Open PDF statement
              </a>
            </div>
          )}
          {t.video_url && (
            <div>
              <div className="text-[11px] text-[#8290aa] mb-1">Transaction history video</div>
              <video src={t.video_url} controls playsInline preload="metadata" className="w-full max-h-64 rounded-lg border border-[#263047] bg-black" />
              <a href={t.video_url} target="_blank" rel="noreferrer" className="text-[10px] text-[#21d9cc] hover:underline">Open video in new tab</a>
            </div>
          )}
        </div>

        {chat && (
          <button onClick={() => openChat(chat.id)} className="text-[11px] text-[#21d9cc] underline">This player also has a live chat open ({CATEGORY_LABEL[chat.category]}). Open it</button>
        )}

        <div>
          <label className="text-[11px] text-[#8290aa] block mb-1">Reply to the player (shown in Progress Query)</label>
          <textarea value={reply} onChange={(e) => setReply(e.target.value.slice(0, 1000))} rows={3} disabled={!open}
            placeholder={open ? "e.g. Credited to your account / Payment not found, please check the TID" : ""}
            className="w-full rounded-lg bg-[#0b1021] border border-[#263047] p-2.5 text-xs text-white outline-none focus:border-[#21d9cc] disabled:opacity-60" />
        </div>
        {err && <p className="text-xs text-rose-400">{err}</p>}
      </div>
      {open && (
        <div className="p-3 border-t border-[#263047] grid grid-cols-3 gap-2 flex-shrink-0">
          <Btn c="#3F8CFF" onClick={() => act("Processing")} disabled={busy || t.status === "Processing"}><Clock className="w-3.5 h-3.5" /> Processing</Btn>
          <Btn c="#17B15E" onClick={() => act("Completed")} disabled={busy}><CheckCircle2 className="w-3.5 h-3.5" /> Solved & close</Btn>
          <Btn c="#F2554F" onClick={() => act("Rejected")} disabled={busy}><XCircle className="w-3.5 h-3.5" /> Reject & close</Btn>
        </div>
      )}
    </>
  );
}

// ---------- live chat ----------
function ChatDetail({ t, onBack, refresh, onPreview, onClosed }: {
  t: AdminTicket; onBack: () => void; refresh: () => void; onPreview: (u: string) => void; onClosed: () => void;
}) {
  const [msgs, reload] = usePolled<ChatMessage[] | null>(() => adminMessages(t.id), 3000, [t.id]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs?.length]);

  const send = async (body: string, image = "") => {
    if (busy) return;
    setBusy(true); setErr("");
    const r = await adminSend(t.id, body, image);
    setBusy(false);
    if (!r.ok) return setErr(supportError(r.error));
    setText(""); reload(); refresh();
  };
  const sendImg = async (f?: File) => {
    if (fileRef.current) fileRef.current.value = "";
    if (!f) return;
    try { await send("", await imageToDataUrl(f)); } catch (e) { setErr((e as Error).message); }
  };
  const relabel = async (c: TicketCategory) => {
    const r = await adminUpdateTicket(t.id, null, null, c);
    if (!r.ok) return setErr(supportError(r.error));
    refresh();
  };
  const close = async () => {
    if (!confirm("Close this ticket? The whole chat is deleted for you and the player, and they start a fresh chat next time.")) return;
    const r = await adminUpdateTicket(t.id, "Completed");
    if (!r.ok) return setErr(supportError(r.error));
    refresh(); onClosed();
  };

  return (
    <>
      <DetailHead t={t} onBack={onBack} right={
        <>
          <select value={t.category} onChange={(e) => relabel(e.target.value as TicketCategory)} title="Label"
            className="h-8 rounded-lg bg-[#0b1021] border border-[#263047] px-2 text-[11px] text-white outline-none">
            {(["deposit", "withdraw", "password", "general"] as const).map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
          </select>
          <button onClick={close} className="h-8 px-2.5 rounded-lg text-[11px] font-bold bg-[#17B15E]/15 text-[#17B15E] border border-[#17B15E]/40 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Close ticket</button>
        </>
      } />
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 max-h-[60vh] md:max-h-none">
        {msgs === undefined ? (
          <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-[#8290aa]" /></div>
        ) : msgs === null ? (
          <div className="text-center text-xs text-[#8290aa] py-10">This chat was closed.</div>
        ) : msgs.map((m) => (
          <div key={m.id} className={`flex ${m.from === "admin" ? "justify-end" : ""}`}>
            <div className="max-w-[78%]">
              <div className={`rounded-xl px-3 py-2 text-xs ${m.from === "admin" ? "bg-[#21d9cc] text-[#0b1021]" : "bg-[#17223b] text-white"}`}>
                {m.image && <img src={m.image} alt="Screenshot" onClick={() => onPreview(m.image)} className="rounded-lg max-h-52 cursor-zoom-in" />}
                {m.text && <div className="whitespace-pre-wrap break-words">{m.text}</div>}
              </div>
              <div className={`text-[10px] text-[#8290aa] mt-0.5 ${m.from === "admin" ? "text-right" : ""}`}>{fmtTime(m.time).slice(5)}</div>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      {err && <p className="px-3 text-xs text-rose-400">{err}</p>}
      <div className="p-2 border-t border-[#263047] flex gap-2 flex-shrink-0">
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => sendImg(e.target.files?.[0])} />
        <button onClick={() => fileRef.current?.click()} className="w-9 h-9 rounded-lg bg-[#17223b] text-[#8290aa] hover:text-white flex items-center justify-center" title="Send screenshot"><ImageIcon className="w-4 h-4" /></button>
        <input value={text} onChange={(e) => setText(e.target.value.slice(0, 2000))} onKeyDown={(e) => e.key === "Enter" && text.trim() && send(text.trim())} placeholder="Type a reply" className="flex-1 h-9 rounded-lg bg-[#0b1021] border border-[#263047] px-3 text-xs text-white outline-none focus:border-[#21d9cc]" />
        <button onClick={() => text.trim() && send(text.trim())} disabled={busy} className="w-9 h-9 rounded-lg bg-[#21d9cc] text-[#0b1021] flex items-center justify-center disabled:opacity-50" title="Send">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>
    </>
  );
}

// ---------- Earn > Agent line customer service ----------
function AgentLinesEditor() {
  const [lines, setLines] = useState<AgentLine[] | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { loadAgentLines().then(setLines); }, []);

  const set = (i: number, k: keyof AgentLine, v: string) => setLines((l) => (l || []).map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const save = async () => {
    setErr(""); setMsg("");
    const clean = (lines || []).map((l) => {
      let link = l.link.trim();
      if (link && !/^(https?:\/\/|tg:\/\/|whatsapp:\/\/)/i.test(link)) link = `https://${link}`;
      return { name: l.name.trim(), sub: l.sub.trim(), link };
    }).filter((l) => l.name || l.link);
    if (clean.some((l) => !l.name || !l.link)) return setErr("Every line needs a name and a link.");
    setBusy(true);
    const r = await saveAgentLines(clean);
    setBusy(false);
    if (!r.ok) return setErr(supportError(r.error));
    setLines(clean);
    setMsg("Saved. Players see these links right away.");
    setTimeout(() => setMsg(""), 4000);
  };
  const inp = "w-full h-9 rounded-lg bg-[#0b1021] border border-[#263047] px-3 text-xs text-white outline-none focus:border-[#21d9cc]";

  return (
    <div className="rounded-xl border border-[#263047] bg-[#0f1729] p-4 space-y-3">
      <div>
        <div className="text-sm font-bold text-white">Agent line customer service</div>
        <p className="text-[11px] text-[#8290aa]">Shown on Earn → Agent line customer service and in the Customer Care popup. Add your Telegram, WhatsApp or any other service.</p>
      </div>
      {!lines ? <Loader2 className="w-5 h-5 animate-spin text-[#8290aa]" /> : (
        <div className="space-y-2">
          {lines.length === 0 && <p className="text-xs text-[#8290aa]">No lines yet.</p>}
          {lines.map((l, i) => (
            <div key={i} className="grid sm:grid-cols-[1fr_1fr_1.4fr_auto] gap-2 items-center p-2 rounded-lg border border-[#263047]">
              <input value={l.name} onChange={(e) => set(i, "name", e.target.value)} placeholder="Name, e.g. Telegram support" className={inp} />
              <input value={l.sub} onChange={(e) => set(i, "sub", e.target.value)} placeholder="Small text, e.g. @star_club" className={inp} />
              <input value={l.link} onChange={(e) => set(i, "link", e.target.value)} placeholder="Link, e.g. https://t.me/star_club" className={inp} />
              <button onClick={() => setLines((x) => (x || []).filter((_, j) => j !== i))} className="p-2 text-[#8290aa] hover:text-rose-400 justify-self-end" title="Remove"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button onClick={() => setLines((x) => [...(x || []), { name: "", sub: "", link: "" }])} disabled={(lines?.length || 0) >= 20} className="h-9 px-3 rounded-lg text-xs font-bold bg-[#17223b] border border-[#263047] text-white flex items-center gap-1.5 disabled:opacity-50"><Plus className="w-3.5 h-3.5" /> Add line</button>
            <button onClick={save} disabled={busy} className="h-9 px-4 rounded-lg text-xs font-bold bg-[#21d9cc] text-[#0b1021] disabled:opacity-50">{busy ? "Saving..." : "Save links"}</button>
            {msg && <span className="text-xs text-emerald-400">{msg}</span>}
            {err && <span className="text-xs text-rose-400">{err}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
