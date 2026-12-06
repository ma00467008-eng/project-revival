import { useEffect, useRef, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, KeyRound, MessageCircle, Send, Image as ImageIcon, Trash2, X, ArrowLeft, Headphones } from "lucide-react";
import {
  getTickets, updateTicket, deleteTicket, getChats, sendChat, markChatRead, deleteChat, useSupportData, imageToDataUrl,
  STATUS_COLOR, type SupportTicket, type TicketStatus, type TicketType,
} from "@/lib/support-store";

// ------------------------------------------------------------------ //
// ADMIN > LIVE SUPPORT                                               //
// One tab per Self Service question + live chat with players.        //
// ------------------------------------------------------------------ //

type Tab = TicketType | "chat";
const TABS: { id: Tab; label: string; icon: typeof MessageCircle }[] = [
  { id: "deposit", label: "Deposit vouchers", icon: ArrowDownToLine },
  { id: "withdraw", label: "Withdrawal problems", icon: ArrowUpFromLine },
  { id: "password", label: "Password changes", icon: KeyRound },
  { id: "chat", label: "Live chat", icon: MessageCircle },
];

export function useLiveSupportBadge() {
  return useSupportData(() => {
    const open = getTickets().filter((t) => t.status === "Pending").length;
    const unread = getChats().reduce((n, c) => n + (c.unreadAdmin > 0 ? 1 : 0), 0);
    return open + unread;
  });
}

export default function LiveSupportView() {
  const [tab, setTab] = useState<Tab>("chat");
  const tickets = useSupportData(getTickets);
  const chats = useSupportData(getChats);
  const [preview, setPreview] = useState<string | null>(null);

  const count = (id: Tab) =>
    id === "chat" ? chats.filter((c) => c.unreadAdmin > 0).length : tickets.filter((t) => t.type === id && t.status === "Pending").length;

  return (
    <div className="admin-panel p-5 space-y-4">
      <div>
        <h3 className="text-base font-bold text-white flex items-center gap-2"><Headphones className="w-4 h-4 text-[#21d9cc]" /> Live Support</h3>
        <p className="text-xs text-[#8290aa]">Review Self Service work orders and chat with players</p>
      </div>

      <div className="flex flex-wrap gap-1 bg-[#17223b] p-1 rounded-xl border border-[#263047] w-fit">
        {TABS.map((t) => {
          const n = count(t.id);
          return (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${tab === t.id ? "bg-[#21d9cc] text-[#0b1021]" : "text-[#8290aa] hover:text-white"}`}>
              <t.icon className="w-3.5 h-3.5" /> {t.label}
              {n > 0 && <span className="ml-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center">{n}</span>}
            </button>
          );
        })}
      </div>

      {tab === "chat" ? (
        <ChatDesk chats={chats} onPreview={setPreview} />
      ) : (
        <TicketTable type={tab} tickets={tickets.filter((t) => t.type === tab)} onPreview={setPreview} onChat={() => setTab("chat")} />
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

// ---------- work orders ----------
function TicketTable({ type, tickets, onPreview, onChat }: { type: TicketType; tickets: SupportTicket[]; onPreview: (u: string) => void; onChat: () => void }) {
  const [status, setStatus] = useState<TicketStatus>("Pending");
  const [replyFor, setReplyFor] = useState<SupportTicket | null>(null);
  const list = tickets.filter((t) => t.status === status);

  return (
    <div className="space-y-3">
      <div className="flex bg-[#17223b] p-1 rounded-xl border border-[#263047] w-fit">
        {(["Pending", "Processing", "Completed", "Rejected"] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${status === s ? "bg-[#263047] text-white" : "text-[#8290aa] hover:text-white"}`}>
            {s} ({tickets.filter((t) => t.status === s).length})
          </button>
        ))}
      </div>

      {type === "withdraw" && (
        <p className="text-[11px] text-[#8290aa]">Players see their rejected withdrawals and reasons in Self Service, and contact you through <button onClick={onChat} className="text-[#21d9cc] underline">Live chat</button>. Rejection reasons are set in Withdrawals.</p>
      )}
      {type === "password" && (
        <p className="text-[11px] text-[#8290aa]">Players with a bound email change their password themselves (logged here). Players without one are sent to <button onClick={onChat} className="text-[#21d9cc] underline">Live chat</button>.</p>
      )}

      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-xs text-[#edf1fa]">
          <thead>
            <tr className="border-b border-[#263047] text-[#8290aa]">
              <th className="py-2.5 px-3">Work order & time</th>
              <th className="py-2.5 px-3">Player</th>
              {type !== "password" && <th className="py-2.5 px-3">Order number</th>}
              {type !== "password" && <th className="py-2.5 px-3">Amount</th>}
              <th className="py-2.5 px-3">Details</th>
              {type === "deposit" && <th className="py-2.5 px-3">Screenshot</th>}
              <th className="py-2.5 px-3">Reply</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr><td colSpan={8} className="py-8 text-center text-[#8290aa]">No {status.toLowerCase()} work orders.</td></tr>
            ) : list.map((t) => (
              <tr key={t.id} className="border-b border-[#263047]/60 align-top">
                <td className="py-2.5 px-3"><div className="font-mono">{t.id}</div><div className="text-[10px] text-[#8290aa]">{t.createdAt}</div></td>
                <td className="py-2.5 px-3"><div>{t.phone}</div><div className="text-[10px] text-[#8290aa]">UID {t.uid}</div></td>
                {type !== "password" && <td className="py-2.5 px-3 font-mono">{t.orderNo || "-"}</td>}
                {type !== "password" && <td className="py-2.5 px-3 font-bold text-amber-300">{t.amount != null ? `Rs ${t.amount.toLocaleString()}` : "-"}</td>}
                <td className="py-2.5 px-3 max-w-[200px] whitespace-pre-wrap">{t.note || "-"}</td>
                {type === "deposit" && (
                  <td className="py-2.5 px-3">
                    {t.screenshot ? <img src={t.screenshot} alt="Proof" onClick={() => onPreview(t.screenshot!)} className="w-12 h-12 object-cover rounded cursor-pointer border border-[#263047]" /> : "-"}
                  </td>
                )}
                <td className="py-2.5 px-3 max-w-[180px] text-[#8290aa]">{t.adminReply || "-"}</td>
                <td className="py-2.5 px-3">
                  <div className="flex justify-end gap-1.5 flex-wrap">
                    {t.status === "Pending" && <Btn c="#3F8CFF" onClick={() => updateTicket(t.id, { status: "Processing" })}>Processing</Btn>}
                    {(t.status === "Pending" || t.status === "Processing") && (
                      <>
                        <Btn c="#17B15E" onClick={() => setReplyFor({ ...t, status: "Completed" })}>Complete</Btn>
                        <Btn c="#F2554F" onClick={() => setReplyFor({ ...t, status: "Rejected" })}>Reject</Btn>
                      </>
                    )}
                    <button onClick={() => confirm("Delete this work order?") && deleteTicket(t.id)} className="p-1.5 text-[#8290aa] hover:text-rose-400" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {replyFor && (
        <ReplyModal ticket={replyFor} onClose={() => setReplyFor(null)} onSave={(reply) => {
          updateTicket(replyFor.id, { status: replyFor.status, adminReply: reply });
          setReplyFor(null);
        }} />
      )}
    </div>
  );
}

function Btn({ c, onClick, children }: { c: string; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className="px-2.5 py-1 rounded-lg text-[11px] font-bold border" style={{ color: c, borderColor: `${c}55`, background: `${c}14` }}>{children}</button>;
}

function ReplyModal({ ticket, onClose, onSave }: { ticket: SupportTicket; onClose: () => void; onSave: (reply: string) => void }) {
  const done = ticket.status === "Completed";
  const [reply, setReply] = useState(
    done
      ? ticket.type === "deposit" ? "Your deposit has been verified and credited. Thank you." : "Your request has been completed."
      : ticket.type === "deposit" ? "We could not verify this payment. Please check the screenshot and contact online service." : "Your request was rejected.",
  );
  return (
    <div className="fixed inset-0 z-[70] bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-[#111a2e] border border-[#263047] p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <h4 className="text-sm font-bold text-white">Mark {ticket.id} as <span style={{ color: STATUS_COLOR[ticket.status] }}>{ticket.status}</span></h4>
        {done && ticket.type === "deposit" && (
          <p className="text-[11px] text-amber-300">Completing a voucher does not add balance. Approve or credit the deposit in Deposits / Users first.</p>
        )}
        <label className="text-[11px] text-[#8290aa] block">Reply shown to the player in Progress Query</label>
        <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={4} className="w-full rounded-lg bg-[#0b1021] border border-[#263047] p-2.5 text-xs text-white outline-none focus:border-[#21d9cc]" />
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-3 py-1.5 rounded-lg text-xs text-[#8290aa] hover:text-white">Cancel</button>
          <button onClick={() => onSave(reply.trim())} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#21d9cc] text-[#0b1021]">Save</button>
        </div>
      </div>
    </div>
  );
}

// ---------- live chat ----------
function ChatDesk({ chats, onPreview }: { chats: ReturnType<typeof getChats>; onPreview: (u: string) => void }) {
  const [active, setActive] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const thread = chats.find((c) => c.phone === active) || null;
  const list = chats.filter((c) => !q || c.phone.includes(q) || c.uid.includes(q) || (c.nickname || "").toLowerCase().includes(q.toLowerCase()));

  useEffect(() => {
    if (active) markChatRead(active, "admin");
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [active, thread?.messages.length]);

  const send = () => {
    if (!active || !text.trim()) return;
    try { sendChat(active, "admin", { text: text.trim() }); setText(""); } catch {}
  };
  const sendImg = async (f?: File) => {
    if (!active || !f) return;
    try { sendChat(active, "admin", { image: await imageToDataUrl(f) }); } catch (e) { alert((e as Error).message); }
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="grid md:grid-cols-[260px_1fr] gap-3 h-[70vh] min-h-[420px]">
      {/* Conversations */}
      <div className={`rounded-xl border border-[#263047] bg-[#0f1729] flex flex-col overflow-hidden ${active ? "hidden md:flex" : "flex"}`}>
        <div className="p-2 border-b border-[#263047]">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search phone / UID" className="w-full h-8 rounded-lg bg-[#0b1021] border border-[#263047] px-2.5 text-xs text-white outline-none" />
        </div>
        <div className="flex-1 overflow-y-auto">
          {list.length === 0 ? <div className="p-6 text-center text-xs text-[#8290aa]">No conversations yet</div> : list.map((c) => {
            const last = c.messages[c.messages.length - 1];
            return (
              <button key={c.phone} onClick={() => setActive(c.phone)} className={`w-full text-left px-3 py-2.5 border-b border-[#263047]/60 ${active === c.phone ? "bg-[#17223b]" : "hover:bg-white/5"}`}>
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-white">{c.nickname || c.phone}</span>
                  {c.unreadAdmin > 0 && <span className="min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center">{c.unreadAdmin}</span>}
                </div>
                <div className="text-[10px] text-[#8290aa]">{c.phone} · UID {c.uid || "-"}</div>
                <div className="text-[11px] text-[#aab4c8] truncate mt-0.5">{last ? (last.from === "admin" ? "You: " : "") + (last.text || "[Image]") : ""}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Messages */}
      <div className={`rounded-xl border border-[#263047] bg-[#0f1729] flex flex-col overflow-hidden ${active ? "flex" : "hidden md:flex"}`}>
        {!thread ? (
          <div className="flex-1 flex items-center justify-center text-xs text-[#8290aa]">Select a conversation</div>
        ) : (
          <>
            <div className="h-11 px-3 flex items-center gap-2 border-b border-[#263047]">
              <button onClick={() => setActive(null)} className="md:hidden text-[#8290aa]" aria-label="Back"><ArrowLeft className="w-4 h-4" /></button>
              <div className="text-xs"><b className="text-white">{thread.nickname || thread.phone}</b> <span className="text-[#8290aa]">· {thread.phone} · UID {thread.uid || "-"}</span></div>
              <button onClick={() => { if (confirm("Delete this whole conversation?")) { deleteChat(thread.phone); setActive(null); } }} className="ml-auto p-1.5 text-[#8290aa] hover:text-rose-400" title="Delete conversation"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {thread.messages.map((m) => (
                <div key={m.id} className={`flex ${m.from === "admin" ? "justify-end" : ""}`}>
                  <div className="max-w-[75%]">
                    <div className={`rounded-xl px-3 py-2 text-xs ${m.from === "admin" ? "bg-[#21d9cc] text-[#0b1021]" : "bg-[#17223b] text-white"}`}>
                      {m.image && <img src={m.image} alt="Screenshot" onClick={() => onPreview(m.image!)} className="rounded-lg max-h-52 cursor-pointer" />}
                      {m.text && <div className="whitespace-pre-wrap break-words">{m.text}</div>}
                    </div>
                    <div className={`text-[10px] text-[#8290aa] mt-0.5 ${m.from === "admin" ? "text-right" : ""}`}>{m.time}</div>
                  </div>
                </div>
              ))}
              <div ref={endRef} />
            </div>
            <div className="p-2 border-t border-[#263047] flex gap-2">
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => sendImg(e.target.files?.[0])} />
              <button onClick={() => fileRef.current?.click()} className="w-9 h-9 rounded-lg bg-[#17223b] text-[#8290aa] hover:text-white flex items-center justify-center" title="Send screenshot"><ImageIcon className="w-4 h-4" /></button>
              <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Type a reply" className="flex-1 h-9 rounded-lg bg-[#0b1021] border border-[#263047] px-3 text-xs text-white outline-none focus:border-[#21d9cc]" />
              <button onClick={send} className="w-9 h-9 rounded-lg bg-[#21d9cc] text-[#0b1021] flex items-center justify-center" title="Send"><Send className="w-4 h-4" /></button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
