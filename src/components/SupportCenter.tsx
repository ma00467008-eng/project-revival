import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Home, Headphones, Image as ImageIcon, Send, X, Lock, Upload, MessageCircle, Search } from "lucide-react";
import {
  createTicket, getUserTickets, getChat, sendChat, markChatRead, useSupportData, imageToDataUrl,
  hasOpenDepositTicket, TICKET_LABEL, STATUS_COLOR, type SupportTicket, type TicketStatus,
} from "@/lib/support-store";

// ------------------------------------------------------------------ //
// SELF SERVICE CENTER (Account > Customer Service)                   //
// ------------------------------------------------------------------ //

type DepositRow = { orderNo: string; amount: number; method: string; time: string; status: string; reason?: string };
type WithdrawRow = { orderNo: string; amount: number; method: string; account: string; time: string; status: string; reason?: string };

const C = { bg: "#1A1918", card: "#222121", text: "#1F2430", sub: "#7A8091", line: "#ECEEF5", red: "#FA5A5A" };
const EMAIL_BIND_KEY = "winzo_email_bindings";
const CODE_SECONDS = 60;

const readJSON = <T,>(key: string, fallback: T): T => {
  try { const r = localStorage.getItem(key); return r ? (JSON.parse(r) as T) : fallback; } catch { return fallback; }
};
const money = (n: number) => n.toLocaleString("en-PK");
const maskEmail = (e: string) => { const [u = "", d = ""] = e.split("@"); return `${u.slice(0, 2)}${"*".repeat(Math.max(2, u.length - 2))}@${d}`; };
const statusOf = (s: string): TicketStatus =>
  s === "Completed" || s === "Approved" ? "Completed" : s === "Rejected" ? "Rejected" : s === "Processing" ? "Processing" : "Pending";

function loadDeposits(phone: string): DepositRow[] {
  const player = readJSON<any[]>("winzo_deposit_orders", []);
  const admin = readJSON<any[]>("winzo_admin_deposits", []);
  const byId = new Map(admin.map((a) => [a.id, a]));
  const rows: DepositRow[] = player.map((o) => {
    const a = byId.get(o.orderNo);
    return { orderNo: o.orderNo, amount: o.amount, method: o.method, time: o.time, status: a?.status === "Pending" ? o.status : a?.status || o.status, reason: a?.rejectionReason };
  });
  // orders only the admin list knows about (e.g. made on another page)
  for (const a of admin) {
    if (a.userPhone === phone && !rows.some((r) => r.orderNo === a.id))
      rows.push({ orderNo: a.id, amount: a.amount, method: a.method, time: a.createdAt, status: a.status, reason: a.rejectionReason });
  }
  return rows;
}

function loadWithdrawals(uid: string, phone: string): WithdrawRow[] {
  const player = readJSON<any[]>(`winzo_withdraw_orders_${uid}`, []);
  const admin = readJSON<any[]>("winzo_admin_withdrawals", []);
  const byId = new Map(admin.map((a) => [a.id, a]));
  const rows: WithdrawRow[] = player.map((o) => {
    const a = byId.get(o.orderNo);
    return { orderNo: o.orderNo, amount: o.amount, method: o.method, account: o.account, time: o.time, status: o.status, reason: a?.rejectionReason };
  });
  for (const a of admin) {
    if (a.userPhone === phone && !rows.some((r) => r.orderNo === a.id))
      rows.push({ orderNo: a.id, amount: a.amount, method: a.method, account: a.accountNumber, time: a.createdAt, status: a.status, reason: a.rejectionReason });
  }
  return rows;
}

// ---------- shared UI ----------
function Header({ title, onBack, home }: { title: string; onBack: () => void; home?: boolean }) {
  return (
    <div className="h-12 flex items-center justify-center relative bg-[#222121] border-b flex-shrink-0" style={{ borderColor: C.line }}>
      <button onClick={onBack} className="absolute left-3 w-9 h-9 flex items-center justify-center" aria-label="Back" style={{ color: C.text }}>
        {home ? <Home className="w-5 h-5" /> : <ChevronLeft className="w-6 h-6" />}
      </button>
      <h2 className="text-[17px]" style={{ color: C.text }}>{title}</h2>
    </div>
  );
}

function RedButton({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className="w-full h-11 rounded-full text-[#F5F3F0] text-[16px] active:opacity-80 disabled:opacity-50" style={{ background: C.red }}>
      {children}
    </button>
  );
}

function Pill({ s }: { s: string }) {
  const st = statusOf(s);
  return <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold" style={{ color: STATUS_COLOR[st], background: `${STATUS_COLOR[st]}1A` }}>{s === "Approved" ? "Completed" : s}</span>;
}

function Line({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 text-[13px] py-1">
      <span style={{ color: C.sub }}>{k}</span>
      <span className="text-right break-all" style={{ color: C.text }}>{v}</span>
    </div>
  );
}

function Empty({ text = "No records" }: { text?: string }) {
  return <div className="py-16 text-center text-[13px]" style={{ color: C.sub }}><Search className="w-10 h-10 mx-auto mb-2 opacity-40" />{text}</div>;
}

// ---------- main ----------
type Screen =
  | { s: "home" }
  | { s: "deposit" }
  | { s: "voucher"; order: DepositRow }
  | { s: "withdraw" }
  | { s: "password" }
  | { s: "usdt" }
  | { s: "chat" }
  | { s: "progress" };

export function SupportCenter({
  phone, uid, nickname, setPassword, toast, onClose,
}: {
  phone: string;
  uid: string;
  nickname: string;
  setPassword: (phone: string, pw: string) => void;
  toast: (m: string) => void;
  onClose: () => void;
}) {
  const [stack, setStack] = useState<Screen[]>([{ s: "home" }]);
  const screen: Screen = stack[stack.length - 1] ?? { s: "home" };
  const go = (sc: Screen) => setStack((st) => [...st, sc]);
  const back = () => (stack.length > 1 ? setStack((st) => st.slice(0, -1)) : onClose());
  const replace = (sc: Screen) => setStack((st) => [...st.slice(0, -1), sc]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const chat = useSupportData(() => getChat(phone));
  const unread = chat?.unreadUser || 0;

  const titles: Record<Screen["s"], string> = {
    home: "Self Service Center", deposit: "Deposit not received", voucher: "Submit deposit voucher", withdraw: "Withdrawal problem",
    password: "Change login password", usdt: "Add USDT wallet address", chat: "Online service", progress: "Progress Query",
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/60">
      <div className="relative w-full max-w-md h-full flex flex-col" style={{ background: C.bg }}>
        <Header title={titles[screen.s]} onBack={back} home={screen.s === "home"} />

        {screen.s === "home" && (
          <div className="flex-1 overflow-y-auto">
            {/* Banner */}
            <div className="relative h-[140px] overflow-hidden" style={{ background: "linear-gradient(120deg,#222A3F 0%,#454037 55%,#222B3F 100%)" }}>
              <div className="absolute left-6 top-9">
                <div className="text-[19px] font-black" style={{ color: C.text }}>Hi~, can i help you!</div>
                <div className="mt-1 text-[13px] leading-snug" style={{ color: "#A8A5A1" }}>Intelligent customer service<br />at your service</div>
              </div>
              <div className="absolute right-6 top-1/2 -translate-y-1/2 w-24 h-24 rounded-full flex items-center justify-center" style={{ background: "linear-gradient(135deg,#7FA8FF,#3F6FFF)" }}>
                <Headphones className="w-12 h-12 text-[#F5F3F0]" />
                <span className="absolute -left-3 top-2 text-[10px] font-black text-[#F5F3F0] px-1.5 py-0.5 rounded-full" style={{ background: C.red }}>24h</span>
              </div>
            </div>

            <div className="px-3 pt-4">
              <div className="text-[17px] mb-2" style={{ color: C.text }}>Self Service</div>
              <div className="rounded-xl overflow-hidden" style={{ background: C.card }}>
                {[
                  { k: "deposit", t: "Deposit not received" },
                  { k: "withdraw", t: "Withdrawal problem" },
                  { k: "password", t: "Change login password" },
                  { k: "usdt", t: "Add USDT wallet address" },
                  { k: "chat", t: "Online service" },
                ].map((q, i) => (
                  <button key={q.k} onClick={() => go({ s: q.k } as Screen)} className="w-full flex items-center justify-between px-4 h-[52px] text-left active:bg-black/5" style={{ borderTop: i ? `1px solid ${C.line}` : "none" }}>
                    <span className="text-[15px]" style={{ color: C.text }}>{q.t}</span>
                    <span className="flex items-center gap-2">
                      {q.k === "chat" && unread > 0 && <span className="min-w-[18px] h-[18px] px-1 rounded-full text-[11px] text-[#F5F3F0] flex items-center justify-center" style={{ background: C.red }}>{unread}</span>}
                      <ChevronRight className="w-5 h-5" style={{ color: "#D6D2CC" }} />
                    </span>
                  </button>
                ))}
              </div>

              <div className="text-[17px] mt-6 mb-2" style={{ color: C.text }}>Kind tips</div>
              <div className="text-[13px] leading-snug space-y-1" style={{ color: "#A8A5A1" }}>
                <p>1.Please select the corresponding question and submit it for review. After successful submission, the customer service specialist will handle it for you within 10 minutes. Please wait patiently.</p>
                <p>2.15 minutes after submitting for review, you can use [Progress Query] to view the review results of the work order you submitted.</p>
              </div>
              <div className="px-2 py-8"><RedButton onClick={() => go({ s: "progress" })}>Progress Query</RedButton></div>
            </div>
          </div>
        )}

        {screen.s === "deposit" && <DepositIssue phone={phone} onVoucher={(o) => go({ s: "voucher", order: o })} />}
        {screen.s === "voucher" && (
          <VoucherForm order={screen.order} toast={toast} onSubmit={(note, shot) => {
            createTicket({ type: "deposit", phone, uid, orderNo: screen.order.orderNo, amount: screen.order.amount, screenshot: shot, note });
            toast("Submitted. We will review it within 10 minutes");
            replace({ s: "progress" });
          }} />
        )}
        {screen.s === "withdraw" && <WithdrawIssue phone={phone} uid={uid} onAgent={(o) => {
          sendChat(phone, "user", { text: `Hello, my withdrawal ${o.orderNo} (Rs ${money(o.amount)}) was rejected${o.reason ? `. Reason: ${o.reason}` : ""}. Please help.` }, { uid, nickname });
          go({ s: "chat" });
        }} />}
        {screen.s === "password" && <PasswordFlow phone={phone} uid={uid} setPassword={setPassword} toast={toast} onAgent={() => {
          sendChat(phone, "user", { text: "Hello, I forgot my login password and need help changing it." }, { uid, nickname });
          go({ s: "chat" });
        }} onDone={onClose} />}
        {screen.s === "usdt" && (
          // Intentionally does nothing when Confirm is pressed
          <div className="flex-1 px-6 pt-8"><RedButton onClick={() => {}}>Confirm</RedButton></div>
        )}
        {screen.s === "chat" && <ChatScreen phone={phone} uid={uid} nickname={nickname} toast={toast} />}
        {screen.s === "progress" && <ProgressQuery phone={phone} />}
      </div>
    </div>
  );
}

// ---------- 1. Deposit not received ----------
function DepositIssue({ phone, onVoucher }: { phone: string; onVoucher: (o: DepositRow) => void }) {
  const [rows] = useState(() => loadDeposits(phone));
  const tickets = useSupportData(() => getUserTickets(phone));
  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
      <p className="text-[12px] px-1" style={{ color: C.sub }}>Your recharge history. You can submit a deposit voucher for rejected deposits only.</p>
      {rows.length === 0 ? <Empty text="No recharge records" /> : rows.map((o) => {
        const open = tickets.some((t) => t.type === "deposit" && t.orderNo === o.orderNo && (t.status === "Pending" || t.status === "Processing"));
        return (
          <div key={o.orderNo} className="rounded-xl p-3.5" style={{ background: C.card }}>
            <div className="flex justify-between items-center mb-1">
              <span className="text-[14px] font-semibold" style={{ color: C.text }}>Rs {money(o.amount)}</span>
              <Pill s={o.status} />
            </div>
            <Line k="Order number" v={<span className="font-mono text-[12px]">{o.orderNo}</span>} />
            <Line k="Method" v={o.method} />
            <Line k="Time" v={o.time} />
            {o.reason && <Line k="Reason" v={<span style={{ color: STATUS_COLOR.Rejected }}>{o.reason}</span>} />}
            {statusOf(o.status) === "Rejected" && (
              <button onClick={() => !open && onVoucher(o)} disabled={open} className="mt-2 w-full h-9 rounded-full text-[14px] text-[#F5F3F0] disabled:opacity-50" style={{ background: C.red }}>
                {open ? "Voucher under review" : "Submit deposit voucher"}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function VoucherForm({ order, toast, onSubmit }: { order: DepositRow; toast: (m: string) => void; onSubmit: (note: string, shot: string) => void }) {
  const [shot, setShot] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pick = async (f?: File) => {
    if (!f) return;
    try { setShot(await imageToDataUrl(f)); } catch (e) { toast((e as Error).message); }
  };
  const submit = () => {
    if (!shot) return toast("Please upload the payment screenshot");
    if (hasOpenDepositTicket(order.orderNo)) return toast("A voucher for this order is already under review");
    setBusy(true);
    try { onSubmit(note.trim(), shot); } catch { setBusy(false); }
  };
  const locked = "w-full h-11 rounded-lg px-3 flex items-center justify-between text-[14px]";
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      <div>
        <label className="text-[14px]" style={{ color: C.text }}>Order number</label>
        <div className={locked + " mt-1.5"} style={{ background: "#454037", color: C.sub }}>
          <span className="font-mono">{order.orderNo}</span><Lock className="w-4 h-4" />
        </div>
      </div>
      <div>
        <label className="text-[14px]" style={{ color: C.text }}>Deposit amount</label>
        <div className={locked + " mt-1.5"} style={{ background: "#454037", color: C.sub }}>
          <span>Rs {money(order.amount)}</span><Lock className="w-4 h-4" />
        </div>
      </div>
      <div>
        <label className="text-[14px]" style={{ color: C.text }}><span style={{ color: C.red }}>* </span>Payment screenshot</label>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        <button onClick={() => fileRef.current?.click()} className="mt-1.5 w-28 h-28 rounded-lg border-2 border-dashed flex flex-col items-center justify-center overflow-hidden relative" style={{ borderColor: "#454037", background: C.card }}>
          {shot ? <img src={shot} alt="Payment screenshot" className="w-full h-full object-cover" /> : <><Upload className="w-6 h-6" style={{ color: C.sub }} /><span className="text-[11px] mt-1" style={{ color: C.sub }}>Upload</span></>}
        </button>
      </div>
      <div>
        <label className="text-[14px]" style={{ color: C.text }}>Remarks (optional)</label>
        <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} rows={3} placeholder="Anything we should know" className="mt-1.5 w-full rounded-lg p-3 text-[14px] outline-none" style={{ background: C.card, color: C.text }} />
      </div>
      <RedButton onClick={submit} disabled={busy}>Submit</RedButton>
    </div>
  );
}

// ---------- 2. Withdrawal problem ----------
function WithdrawIssue({ phone, uid, onAgent }: { phone: string; uid: string; onAgent: (o: WithdrawRow) => void }) {
  const [rows] = useState(() => loadWithdrawals(uid, phone));
  const rejected = rows.filter((r) => statusOf(r.status) === "Rejected");
  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
      <p className="text-[12px] px-1" style={{ color: C.sub }}>Your rejected withdrawals and the reason for each. Need more help? Talk to a live agent.</p>
      {rejected.length === 0 ? <Empty text="No rejected withdrawals" /> : rejected.map((o) => (
        <div key={o.orderNo} className="rounded-xl p-3.5" style={{ background: C.card }}>
          <div className="flex justify-between items-center mb-1">
            <span className="text-[14px] font-semibold" style={{ color: C.text }}>Rs {money(o.amount)}</span>
            <Pill s="Rejected" />
          </div>
          <Line k="Order number" v={<span className="font-mono text-[12px]">{o.orderNo}</span>} />
          <Line k="Method" v={o.method} />
          <Line k="Time" v={o.time} />
          <div className="mt-2 rounded-lg p-2.5 text-[13px]" style={{ background: "#402121", color: "#C23B3B" }}>
            <b>Rejection reason: </b>{o.reason || "Please contact customer service for details."}
          </div>
          <button onClick={() => onAgent(o)} className="mt-2.5 w-full h-9 rounded-full text-[14px] text-[#F5F3F0] flex items-center justify-center gap-1.5" style={{ background: C.red }}>
            <MessageCircle className="w-4 h-4" /> Talk to live agent
          </button>
        </div>
      ))}
    </div>
  );
}

// ---------- 3. Change login password (forgot) ----------
function PasswordFlow({ phone, uid, setPassword, toast, onAgent, onDone }: {
  phone: string; uid: string; setPassword: (p: string, pw: string) => void; toast: (m: string) => void; onAgent: () => void; onDone: () => void;
}) {
  const bound = readJSON<Record<string, string>>(EMAIL_BIND_KEY, {})[phone] || "";
  const [step, setStep] = useState<"ask" | "code" | "reset" | "nomail">("ask");
  const [code, setCode] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [left, setLeft] = useState(0);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const send = () => {
    const c = String(Math.floor(100000 + Math.random() * 900000));
    setCode(c); setLeft(CODE_SECONDS);
    // Replace with a real email send from your server
    toast(`Code sent to ${maskEmail(bound)} (demo code: ${c})`);
  };
  const yes = () => { if (!bound) return setStep("nomail"); setStep("code"); send(); };
  const verify = () => {
    if (!code) return toast("Please request a code");
    if (left <= 0) return toast("Code expired. Please tap Resend");
    if (input.trim() !== code) return toast("Incorrect verification code");
    setStep("reset");
  };
  const save = () => {
    if (pw.length < 6) return toast("Password must be at least 6 characters");
    if (pw !== pw2) return toast("Passwords do not match");
    setPassword(phone, pw);
    createTicket({ type: "password", phone, uid, note: "Password changed with email verification" });
    toast("Password updated. Please use your new password");
    onDone();
  };
  const inp = "w-full h-11 rounded-lg px-3 text-[14px] outline-none";

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {step === "ask" && (
        <div className="rounded-xl p-4 space-y-4" style={{ background: C.card }}>
          <p className="text-[15px]" style={{ color: C.text }}>Have you bound an email to this account?</p>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={yes} className="h-11 rounded-full text-[#F5F3F0] text-[15px]" style={{ background: C.red }}>Yes</button>
            <button onClick={() => setStep("nomail")} className="h-11 rounded-full text-[15px] border" style={{ color: C.red, borderColor: C.red }}>No</button>
          </div>
        </div>
      )}
      {step === "code" && (
        <div className="space-y-3">
          <p className="text-[13px]" style={{ color: C.sub }}>Enter the code sent to {maskEmail(bound)} within {CODE_SECONDS} seconds.</p>
          <div className="flex gap-2">
            <input value={input} onChange={(e) => setInput(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" placeholder="Verification code" className={inp} style={{ background: C.card, color: C.text }} />
            <button onClick={send} disabled={left > 0} className="flex-shrink-0 px-4 rounded-lg text-[#F5F3F0] text-[13px] disabled:opacity-50" style={{ background: C.red }}>{left > 0 ? `${left}s` : "Resend"}</button>
          </div>
          <RedButton onClick={verify}>Next</RedButton>
        </div>
      )}
      {step === "reset" && (
        <div className="space-y-3">
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" className={inp} style={{ background: C.card, color: C.text }} />
          <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Confirm new password" className={inp} style={{ background: C.card, color: C.text }} />
          <RedButton onClick={save}>Confirm</RedButton>
        </div>
      )}
      {step === "nomail" && (
        <div className="rounded-xl p-4 space-y-4" style={{ background: C.card }}>
          <p className="text-[14px]" style={{ color: C.text }}>
            {bound ? "" : "No email is bound to this account, so we can't send a verification code. "}Please talk to a live agent and they will help you change your password.
          </p>
          <RedButton onClick={onAgent}>Talk to live agent</RedButton>
        </div>
      )}
    </div>
  );
}

// ---------- 5. Online service (live chat) ----------
function ChatScreen({ phone, uid, nickname, toast }: { phone: string; uid: string; nickname: string; toast: (m: string) => void }) {
  const chat = useSupportData(() => getChat(phone));
  const [text, setText] = useState("");
  const [view, setView] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const msgs = chat?.messages || [];

  useEffect(() => { markChatRead(phone, "user"); endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs.length, phone]);

  const send = () => {
    const t = text.trim();
    if (!t) return;
    try { sendChat(phone, "user", { text: t }, { uid, nickname }); setText(""); } catch {}
  };
  const sendImg = async (f?: File) => {
    if (!f) return;
    try { sendChat(phone, "user", { image: await imageToDataUrl(f) }, { uid, nickname }); } catch (e) { toast((e as Error).message); }
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <>
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <div className="flex gap-2">
          <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: C.red }}><Headphones className="w-4 h-4 text-[#F5F3F0]" /></div>
          <div className="max-w-[75%] rounded-2xl rounded-tl-sm px-3 py-2 text-[14px] bg-[#222121]" style={{ color: C.text }}>
            Hello! Welcome to online service. Please describe your problem and an agent will reply shortly.
          </div>
        </div>
        {msgs.map((m) => (
          <div key={m.id} className={`flex gap-2 ${m.from === "user" ? "justify-end" : ""}`}>
            {m.from === "admin" && <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: C.red }}><Headphones className="w-4 h-4 text-[#F5F3F0]" /></div>}
            <div className="max-w-[75%]">
              <div className={`rounded-2xl px-3 py-2 text-[14px] ${m.from === "user" ? "rounded-tr-sm text-[#F5F3F0]" : "rounded-tl-sm bg-[#222121]"}`} style={m.from === "user" ? { background: C.red } : { color: C.text }}>
                {m.image && <img src={m.image} alt="Sent image" onClick={() => setView(m.image!)} className="rounded-lg max-h-56 cursor-pointer" />}
                {m.text && <div className="whitespace-pre-wrap break-words">{m.text}</div>}
              </div>
              <div className={`text-[10px] mt-0.5 ${m.from === "user" ? "text-right" : ""}`} style={{ color: C.sub }}>{m.time.slice(11, 16)}</div>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <div className="flex items-center gap-2 p-2.5 bg-[#222121] border-t" style={{ borderColor: C.line }}>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => sendImg(e.target.files?.[0])} />
        <button onClick={() => fileRef.current?.click()} className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: C.bg, color: C.sub }} aria-label="Send screenshot"><ImageIcon className="w-5 h-5" /></button>
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Type a message" className="flex-1 h-10 rounded-full px-4 text-[14px] outline-none" style={{ background: C.bg, color: C.text }} />
        <button onClick={send} className="w-10 h-10 rounded-full flex items-center justify-center text-[#F5F3F0]" style={{ background: C.red }} aria-label="Send"><Send className="w-4 h-4" /></button>
      </div>
      {view && (
        <div className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center p-4" onClick={() => setView(null)}>
          <img src={view} alt="Full size" className="max-w-full max-h-full rounded-lg" />
          <button className="absolute top-4 right-4 text-[#F5F3F0]" aria-label="Close"><X className="w-6 h-6" /></button>
        </div>
      )}
    </>
  );
}

// ---------- Progress Query ----------
function ProgressQuery({ phone }: { phone: string }) {
  const tickets = useSupportData(() => getUserTickets(phone));
  const [tab, setTab] = useState<"All" | TicketStatus>("All");
  const [open, setOpen] = useState<SupportTicket | null>(null);
  const list = tickets.filter((t) => tab === "All" || t.status === tab);
  return (
    <>
      <div className="flex bg-[#222121] border-b flex-shrink-0" style={{ borderColor: C.line }}>
        {(["All", "Pending", "Processing", "Completed", "Rejected"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className="flex-1 h-11 text-[13px] relative" style={{ color: tab === t ? C.red : C.sub }}>
            {t}{tab === t && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full" style={{ background: C.red }} />}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {list.length === 0 ? <Empty text="No work orders" /> : list.map((t) => (
          <button key={t.id} onClick={() => setOpen(t)} className="w-full text-left rounded-xl p-3.5" style={{ background: C.card }}>
            <div className="flex justify-between items-center mb-1">
              <span className="text-[14px] font-semibold" style={{ color: C.text }}>{TICKET_LABEL[t.type]}</span>
              <Pill s={t.status} />
            </div>
            <Line k="Work order" v={<span className="font-mono text-[12px]">{t.id}</span>} />
            {t.orderNo && <Line k="Order number" v={<span className="font-mono text-[12px]">{t.orderNo}</span>} />}
            {t.amount != null && <Line k="Amount" v={`Rs ${money(t.amount)}`} />}
            <Line k="Submitted" v={t.createdAt} />
          </button>
        ))}
      </div>
      {open && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-end justify-center" onClick={() => setOpen(null)}>
          <div className="w-full max-w-md bg-[#222121] rounded-t-2xl p-4 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-[16px] font-semibold" style={{ color: C.text }}>Work order details</h3>
              <button onClick={() => setOpen(null)} aria-label="Close"><X className="w-5 h-5" style={{ color: C.sub }} /></button>
            </div>
            <Line k="Question" v={TICKET_LABEL[open.type]} />
            <Line k="Status" v={<Pill s={open.status} />} />
            <Line k="Work order" v={<span className="font-mono text-[12px]">{open.id}</span>} />
            {open.orderNo && <Line k="Order number" v={<span className="font-mono text-[12px]">{open.orderNo}</span>} />}
            {open.amount != null && <Line k="Amount" v={`Rs ${money(open.amount)}`} />}
            <Line k="Submitted" v={open.createdAt} />
            <Line k="Last update" v={open.updatedAt} />
            {open.note && <Line k="Remarks" v={open.note} />}
            {open.screenshot && <img src={open.screenshot} alt="Submitted screenshot" className="mt-2 rounded-lg max-h-64" />}
            <div className="mt-3 rounded-lg p-3 text-[13px]" style={{ background: C.bg, color: C.text }}>
              <b>Customer service reply: </b>{open.adminReply || (open.status === "Pending" ? "Waiting for review" : "-")}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
