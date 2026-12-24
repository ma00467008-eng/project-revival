import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Home, Headphones, Image as ImageIcon, Send, X, Lock, Upload, Search, FileText, Video, Loader2, CheckCircle2 } from "lucide-react";
import * as SW from "@/lib/server-wallet";
import { emailStatus, requestPasswordCode, verifyPasswordCode, resetPasswordWithCode, useCodeTimer, CODE_VALID_MINUTES } from "@/lib/email-client";
import {
  submitWorkOrder, myWorkOrders, myChat, myChatUnread, sendMyChat, uploadSupportFile, compressImage, imageToDataUrl, extOf,
  usePolled, supportError, fmtTime, CATEGORY_LABEL, STATUS_COLOR, MAX_UPLOAD_MB,
  type PlayerTicket, type TicketStatus, type TicketCategory,
} from "@/lib/support-store";

// ------------------------------------------------------------------ //
// SELF SERVICE CENTER (Account > Customer Service)                   //
// Work orders and live chat are saved on the server.                 //
// ------------------------------------------------------------------ //

export type SupportDeposit = { orderNo: string; amount: number; method: string; time: string; status: string };
type WithdrawRow = { orderNo: string; amount: number; method: string; account: string; time: string; status: string };
export type SupportStart = { s: "chat" } | { s: "voucher"; order: SupportDeposit };

const C = { bg: "#F7F8FF", card: "#FFFFFF", text: "#1F2430", sub: "#7A8091", line: "#ECEEF5", red: "#FA5A5A" };

const readJSON = <T,>(key: string, fallback: T): T => {
  try { const r = localStorage.getItem(key); return r ? (JSON.parse(r) as T) : fallback; } catch { return fallback; }
};
const money = (n: number) => n.toLocaleString("en-PK");
const maskEmail = (e: string) => { const [u = "", d = ""] = e.split("@"); return `${u.slice(0, 2)}${"*".repeat(Math.max(2, u.length - 2))}@${d}`; };

// deposit: Pending = To be paid, Rejected = Failed. Only these two can get a voucher.
const depLabel = (s: string) => (s === "Completed" ? "Success" : s === "Rejected" ? "Failed" : "To be paid");
const depColor = (s: string) => (s === "Completed" ? STATUS_COLOR.Completed : s === "Rejected" ? STATUS_COLOR.Rejected : STATUS_COLOR.Pending);
export const depositCanVoucher = (s: string) => s !== "Completed";
// withdrawal: Pending = Processing, Approved = Completed (paid but not received)
const wdLabel = (s: string) => (s === "Approved" || s === "Completed" ? "Completed" : s === "Rejected" ? "Rejected" : "Processing");
const wdColor = (s: string) => (s === "Rejected" ? STATUS_COLOR.Rejected : s === "Approved" || s === "Completed" ? STATUS_COLOR.Completed : STATUS_COLOR.Processing);
const wdCanReport = (s: string) => s !== "Rejected";
const isOpen = (t: PlayerTicket) => t.status === "Pending" || t.status === "Processing";

// ---------- shared UI ----------
function Header({ title, onBack, home }: { title: string; onBack: () => void; home?: boolean }) {
  return (
    <div className="h-12 flex items-center justify-center relative bg-white border-b flex-shrink-0" style={{ borderColor: C.line }}>
      <button onClick={onBack} className="absolute left-3 w-9 h-9 flex items-center justify-center" aria-label="Back" style={{ color: C.text }}>
        {home ? <Home className="w-5 h-5" /> : <ChevronLeft className="w-6 h-6" />}
      </button>
      <h2 className="text-[17px]" style={{ color: C.text }}>{title}</h2>
    </div>
  );
}

function RedButton({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className="w-full h-11 rounded-full text-[#1E2637] text-[16px] active:opacity-80 disabled:opacity-50" style={{ background: C.red }}>
      {children}
    </button>
  );
}

function Tag({ text, color }: { text: string; color: string }) {
  return <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold" style={{ color, background: `${color}1A` }}>{text}</span>;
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

function Loading() {
  return <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin" style={{ color: C.sub }} /></div>;
}

function Locked({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <label className="text-[13px]" style={{ color: C.text }}>{label}</label>
      <div className="mt-1.5 h-11 rounded-lg px-3 flex items-center justify-between gap-2 text-[13px]" style={{ background: "#E9EAEE", color: C.sub }}>
        <span className="truncate font-mono">{value}</span><Lock className="w-4 h-4 flex-shrink-0" />
      </div>
    </div>
  );
}

type Uploaded = { url: string; name: string; preview?: string | undefined } | null;

function UploadField({ label, hint, kind, value, onChange, onBusy, toast }: {
  label: string; hint?: string; kind: "image" | "video" | "pdf"; value: Uploaded;
  onChange: (v: Uploaded) => void; onBusy: (b: boolean) => void; toast: (m: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const accept = kind === "image" ? "image/*" : kind === "video" ? "video/*" : "application/pdf,.pdf";
  const pick = async (f?: File) => {
    if (!f) return;
    if (ref.current) ref.current.value = "";
    if (kind === "video" && !f.type.startsWith("video/")) return toast("Please choose a video");
    if (kind === "pdf" && f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) return toast("Please choose a PDF file");
    if (f.size > MAX_UPLOAD_MB * 1024 * 1024) return toast(`File is larger than ${MAX_UPLOAD_MB} MB. Please choose a shorter or smaller file.`);
    setBusy(true); onBusy(true);
    try {
      if (kind === "image") {
        const blob = await compressImage(f);
        const url = await uploadSupportFile(blob, "jpg");
        onChange({ url, name: f.name, preview: URL.createObjectURL(blob) });
      } else {
        const pdf = kind === "pdf" ? new Blob([f], { type: "application/pdf" }) : f;
        const url = await uploadSupportFile(pdf, kind === "pdf" ? "pdf" : extOf(f));
        onChange({ url, name: f.name, preview: kind === "video" ? URL.createObjectURL(f) : undefined });
      }
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false); onBusy(false);
    }
  };
  const Icon = kind === "image" ? Upload : kind === "video" ? Video : FileText;
  return (
    <div>
      <label className="text-[14px]" style={{ color: C.text }}><span style={{ color: C.red }}>* </span>{label}</label>
      {hint && <p className="text-[12px] mt-0.5" style={{ color: C.sub }}>{hint}</p>}
      <input ref={ref} type="file" accept={accept} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      <button type="button" onClick={() => !busy && ref.current?.click()} className="mt-1.5 w-full min-h-[112px] rounded-lg border-2 border-dashed flex flex-col items-center justify-center overflow-hidden relative p-2" style={{ borderColor: value ? "#17B15E" : "#D5D9E5", background: C.card }}>
        {busy ? (
          <><Loader2 className="w-6 h-6 animate-spin" style={{ color: C.sub }} /><span className="text-[12px] mt-1" style={{ color: C.sub }}>Uploading...</span></>
        ) : value ? (
          kind === "image" && value.preview ? <img src={value.preview} alt="Uploaded screenshot" className="max-h-40 rounded" />
          : kind === "video" && value.preview ? <video src={value.preview} className="max-h-40 rounded" muted playsInline />
          : <span className="flex items-center gap-2 text-[13px]" style={{ color: C.text }}><CheckCircle2 className="w-5 h-5 text-[#17B15E]" />{value.name}</span>
        ) : (
          <><Icon className="w-7 h-7" style={{ color: C.sub }} /><span className="text-[12px] mt-1" style={{ color: C.sub }}>Tap to upload</span></>
        )}
        {value && !busy && <span className="absolute bottom-1 right-2 text-[11px]" style={{ color: C.sub }}>Tap to change</span>}
      </button>
    </div>
  );
}

// ---------- main ----------
type Screen =
  | { s: "home" }
  | { s: "deposit" }
  | { s: "voucher"; order: SupportDeposit }
  | { s: "withdraw" }
  | { s: "wform"; order: WithdrawRow }
  | { s: "password" }
  | { s: "usdt" }
  | { s: "chat"; category?: TicketCategory | undefined }
  | { s: "progress" };

export function SupportCenter({
  phone, uid: _uid, nickname: _nickname, setPassword, toast, onClose, start,
}: {
  phone: string;
  uid: string;
  nickname: string;
  setPassword: (phone: string, pw: string) => void;
  toast: (m: string) => void;
  onClose: () => void;
  start?: SupportStart | null;
}) {
  const [stack, setStack] = useState<Screen[]>(() => (start ? [{ s: "home" }, start as Screen] : [{ s: "home" }]));
  const screen: Screen = stack[stack.length - 1] ?? { s: "home" };
  const go = (sc: Screen) => setStack((st) => [...st, sc]);
  const back = () => (stack.length > 1 && !(start && stack.length === 2) ? setStack((st) => st.slice(0, -1)) : onClose());
  const replace = (sc: Screen) => setStack((st) => [...st.slice(0, -1), sc]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const [unread] = usePolled(myChatUnread, 5000);

  const titles: Record<Screen["s"], string> = {
    home: "Self Service Center", deposit: "Deposit not received", voucher: "Submit deposit voucher", withdraw: "Withdrawal not received",
    wform: "Withdrawal not received", password: "Change login password", usdt: "Add USDT wallet address", chat: "Online service", progress: "Progress Query",
  };

  return (
    <div className="fixed inset-0 z-[55] flex justify-center bg-black/60">
      <div className="relative w-full max-w-md h-full flex flex-col" style={{ background: C.bg }}>
        <Header title={titles[screen.s]} onBack={back} home={screen.s === "home"} />

        {screen.s === "home" && (
          <div className="flex-1 overflow-y-auto">
            <div className="relative h-[140px] overflow-hidden" style={{ background: "linear-gradient(120deg,#EAF0FF 0%,#E9EAEE 55%,#E3ECFF 100%)" }}>
              <div className="absolute left-6 top-9">
                <div className="text-[19px] font-black" style={{ color: C.text }}>Hi~, can i help you!</div>
                <div className="mt-1 text-[13px] leading-snug" style={{ color: "#A0A7B6" }}>Intelligent customer service<br />at your service</div>
              </div>
              <div className="absolute right-6 top-1/2 -translate-y-1/2 w-24 h-24 rounded-full flex items-center justify-center" style={{ background: "linear-gradient(135deg,#7FA8FF,#3F6FFF)" }}>
                <Headphones className="w-12 h-12 text-[#1E2637]" />
                <span className="absolute -left-3 top-2 text-[10px] font-black text-[#1E2637] px-1.5 py-0.5 rounded-full" style={{ background: C.red }}>24h</span>
              </div>
            </div>

            <div className="px-3 pt-4">
              <div className="text-[17px] mb-2" style={{ color: C.text }}>Self Service</div>
              <div className="rounded-xl overflow-hidden" style={{ background: C.card }}>
                {([
                  { k: "deposit", t: "Deposit not received" },
                  { k: "withdraw", t: "Withdrawal not received" },
                  { k: "password", t: "Change login password" },
                  { k: "usdt", t: "Add USDT wallet address" },
                  { k: "chat", t: "Online service" },
                ] as const).map((q, i) => (
                  <button key={q.k} onClick={() => go({ s: q.k } as Screen)} className="w-full flex items-center justify-between px-4 h-[52px] text-left active:bg-black/5" style={{ borderTop: i ? `1px solid ${C.line}` : "none" }}>
                    <span className="text-[15px]" style={{ color: C.text }}>{q.t}</span>
                    <span className="flex items-center gap-2">
                      {q.k === "chat" && (unread || 0) > 0 && <span className="min-w-[18px] h-[18px] px-1 rounded-full text-[11px] text-[#1E2637] flex items-center justify-center" style={{ background: C.red }}>{unread}</span>}
                      <ChevronRight className="w-5 h-5" style={{ color: "#4A5060" }} />
                    </span>
                  </button>
                ))}
              </div>

              <div className="text-[17px] mt-6 mb-2" style={{ color: C.text }}>Kind tips</div>
              <div className="text-[13px] leading-snug space-y-1" style={{ color: "#768096" }}>
                <p>1.Please select the corresponding question and submit it for review. After successful submission, the customer service specialist will handle it for you within 10 minutes. Please wait patiently.</p>
                <p>2.15 minutes after submitting for review, you can use [Progress Query] to view the review results of the work order you submitted.</p>
              </div>
              <div className="px-2 py-8"><RedButton onClick={() => go({ s: "progress" })}>Progress Query</RedButton></div>
            </div>
          </div>
        )}

        {screen.s === "deposit" && <DepositIssue onVoucher={(o) => go({ s: "voucher", order: o })} />}
        {screen.s === "voucher" && <VoucherForm order={screen.order} toast={toast} onDone={() => replace({ s: "progress" })} />}
        {screen.s === "withdraw" && <WithdrawIssue onReport={(o) => go({ s: "wform", order: o })} />}
        {screen.s === "wform" && <WithdrawForm order={screen.order} toast={toast} onDone={() => replace({ s: "progress" })} />}
        {screen.s === "password" && <PasswordFlow phone={phone} setPassword={setPassword} toast={toast} onAgent={async () => {
          const r = await sendMyChat("Hello, I can't receive the verification code. Please help me change my login password.", "", "password");
          if (!r.ok) toast(supportError(r.error));
          replace({ s: "chat", category: "password" });
        }} onDone={onClose} />}
        {screen.s === "usdt" && (
          // Intentionally does nothing when Confirm is pressed
          <div className="flex-1 px-6 pt-8"><RedButton onClick={() => {}}>Confirm</RedButton></div>
        )}
        {screen.s === "chat" && <ChatScreen category={screen.category} toast={toast} />}
        {screen.s === "progress" && <ProgressQuery />}
      </div>
    </div>
  );
}

// ---------- 1. Deposit not received ----------
function DepositIssue({ onVoucher }: { onVoucher: (o: SupportDeposit) => void }) {
  const [rows] = usePolled(async () => (await SW.myDeposits()).map((d) => ({ orderNo: d.id, amount: d.amount, method: d.method, time: fmtTime(d.created_at), status: d.status })), 8000);
  const [tickets] = usePolled(myWorkOrders, 8000);
  if (!rows) return <Loading />;
  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
      <p className="text-[12px] px-1" style={{ color: C.sub }}>Your deposit history. Choose a <b>To be paid</b> or <b>Failed</b> deposit to submit a deposit voucher.</p>
      {rows.length === 0 ? <Empty text="No recharge records" /> : rows.map((o) => {
        const can = depositCanVoucher(o.status);
        const open = (tickets || []).some((t) => t.category === "deposit" && t.order_no === o.orderNo && isOpen(t));
        return (
          <div key={o.orderNo} className="rounded-xl p-3.5" style={{ background: C.card, opacity: can ? 1 : 0.55 }}>
            <div className="flex justify-between items-center mb-1">
              <span className="text-[14px] font-semibold" style={{ color: C.text }}>Rs {money(o.amount)}</span>
              <Tag text={depLabel(o.status)} color={depColor(o.status)} />
            </div>
            <Line k="Order number" v={<span className="font-mono text-[12px]">{o.orderNo}</span>} />
            <Line k="Method" v={o.method} />
            <Line k="Time" v={o.time} />
            {can && (
              <button onClick={() => !open && onVoucher(o)} disabled={open} className="mt-2 w-full h-9 rounded-full text-[14px] text-[#1E2637] disabled:opacity-50" style={{ background: C.red }}>
                {open ? "Voucher under review" : "Submit deposit voucher"}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function VoucherForm({ order, toast, onDone }: { order: SupportDeposit; toast: (m: string) => void; onDone: () => void }) {
  const [trx, setTrx] = useState("");
  const [shot, setShot] = useState<Uploaded>(null);
  const [video, setVideo] = useState<Uploaded>(null);
  const [uploading, setUploading] = useState(0);
  const [busy, setBusy] = useState(false);
  const onBusy = (b: boolean) => setUploading((n) => n + (b ? 1 : -1));
  const submit = async () => {
    if (trx.trim().length < 4) return toast("Please enter the transaction ID (TID)");
    if (!shot) return toast("Please upload the payment screenshot");
    if (!video) return toast("Please upload the transaction history video");
    setBusy(true);
    const r = await submitWorkOrder({ category: "deposit", orderNo: order.orderNo, trx: trx.trim(), screenshot: shot.url, video: video.url });
    setBusy(false);
    if (!r.ok) return toast(supportError(r.error));
    toast("Submitted. We will review it within 10 minutes");
    onDone();
  };
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Locked label="Deposit number" value={order.orderNo} />
        <Locked label="Deposit amount" value={`Rs ${money(order.amount)}`} />
      </div>
      <div>
        <label className="text-[14px]" style={{ color: C.text }}><span style={{ color: C.red }}>* </span>TID (Transaction ID)</label>
        <input value={trx} onChange={(e) => setTrx(e.target.value.replace(/\s/g, "").slice(0, 64))} placeholder="Enter the transaction ID from your payment" className="mt-1.5 w-full h-11 rounded-lg px-3 text-[14px] outline-none" style={{ background: C.card, color: C.text }} />
      </div>
      <UploadField label="Payment screenshot" kind="image" value={shot} onChange={setShot} onBusy={onBusy} toast={toast} />
      <UploadField label="Transaction history video" hint={`A clear screen recording of your wallet's transaction history showing this payment. Max ${MAX_UPLOAD_MB} MB.`} kind="video" value={video} onChange={setVideo} onBusy={onBusy} toast={toast} />
      <RedButton onClick={submit} disabled={busy || uploading > 0}>{busy ? "Submitting..." : uploading > 0 ? "Uploading..." : "Submit"}</RedButton>
    </div>
  );
}

// ---------- 2. Withdrawal not received ----------
function WithdrawIssue({ onReport }: { onReport: (o: WithdrawRow) => void }) {
  const [rows] = usePolled(async () => (await SW.myWithdrawals()).map((w) => ({ orderNo: w.id, amount: w.amount, method: w.method, account: w.account, time: fmtTime(w.created_at), status: w.status })), 8000);
  const [tickets] = usePolled(myWorkOrders, 8000);
  if (!rows) return <Loading />;
  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
      <p className="text-[12px] px-1" style={{ color: C.sub }}>Your withdrawal history. Choose the withdrawal you have not received.</p>
      {rows.length === 0 ? <Empty text="No withdrawal records" /> : rows.map((o) => {
        const can = wdCanReport(o.status);
        const open = (tickets || []).some((t) => t.category === "withdraw" && t.order_no === o.orderNo && isOpen(t));
        return (
          <div key={o.orderNo} className="rounded-xl p-3.5" style={{ background: C.card, opacity: can ? 1 : 0.55 }}>
            <div className="flex justify-between items-center mb-1">
              <span className="text-[14px] font-semibold" style={{ color: C.text }}>Rs {money(o.amount)}</span>
              <Tag text={wdLabel(o.status)} color={wdColor(o.status)} />
            </div>
            <Line k="Order number" v={<span className="font-mono text-[12px]">{o.orderNo}</span>} />
            <Line k="Method" v={o.method} />
            <Line k="Time" v={o.time} />
            {can && (
              <button onClick={() => !open && onReport(o)} disabled={open} className="mt-2 w-full h-9 rounded-full text-[14px] text-[#1E2637] disabled:opacity-50" style={{ background: C.red }}>
                {open ? "Under review" : "Withdrawal not received"}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function WithdrawForm({ order, toast, onDone }: { order: WithdrawRow; toast: (m: string) => void; onDone: () => void }) {
  const [pdf, setPdf] = useState<Uploaded>(null);
  const [video, setVideo] = useState<Uploaded>(null);
  const [uploading, setUploading] = useState(0);
  const [busy, setBusy] = useState(false);
  const onBusy = (b: boolean) => setUploading((n) => n + (b ? 1 : -1));
  const submit = async () => {
    if (!pdf) return toast("Please upload the PDF bank statement");
    if (!video) return toast("Please upload the transaction history video");
    setBusy(true);
    const r = await submitWorkOrder({ category: "withdraw", orderNo: order.orderNo, statement: pdf.url, video: video.url });
    setBusy(false);
    if (!r.ok) return toast(supportError(r.error));
    toast("Submitted. We will review it shortly");
    onDone();
  };
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Locked label="Order ID" value={order.orderNo} />
        <Locked label="Amount" value={`Rs ${money(order.amount)}`} />
      </div>
      <div className="rounded-lg p-3 text-[13px] leading-snug" style={{ background: "#FFF6E8", color: "#9A6100" }}>
        More than 3 days not received? Attach your PDF bank statement and a transaction history video. Both are required.
      </div>
      <UploadField label="PDF bank statement" kind="pdf" value={pdf} onChange={setPdf} onBusy={onBusy} toast={toast} />
      <UploadField label="Transaction history video" hint={`A clear screen recording of your account's transaction history. Max ${MAX_UPLOAD_MB} MB.`} kind="video" value={video} onChange={setVideo} onBusy={onBusy} toast={toast} />
      <RedButton onClick={submit} disabled={busy || uploading > 0}>{busy ? "Submitting..." : uploading > 0 ? "Uploading..." : "Submit"}</RedButton>
    </div>
  );
}

// ---------- 3. Change login password (real email code) ----------
function PasswordFlow({ phone: _phone, setPassword: _setPassword, toast, onAgent, onDone }: {
  phone: string; setPassword: (p: string, pw: string) => void; toast: (m: string) => void; onAgent: () => void; onDone: () => void;
}) {
  const [bound, setBound] = useState<string | null>(null); // null = loading
  const [step, setStep] = useState<"ask" | "code" | "reset" | "nomail">("ask");
  const [input, setInput] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const timer = useCodeTimer();

  useEffect(() => {
    let alive = true;
    emailStatus().then((r) => { if (alive) setBound(r.ok ? r.email || "" : ""); });
    return () => { alive = false; };
  }, []);

  const send = async () => {
    const r = await timer.send(requestPasswordCode);
    if (r.error) {
      if (/no email/i.test(r.error)) setStep("nomail");
      toast(r.error);
      return false;
    }
    toast(`Code sent to ${maskEmail(bound || "")}. Check your inbox and spam folder.`);
    return true;
  };
  const yes = async () => {
    if (bound === null) return;
    if (!bound) return setStep("nomail");
    setStep("code");
    if (!timer.sent) await send();
  };
  const no = async () => { if (busy) return; setBusy(true); await onAgent(); setBusy(false); };
  const verify = async () => {
    if (busy) return;
    if (!timer.sent) return toast("Please request a code");
    if (!/^\d{6}$/.test(input)) return toast("Please enter the 6-digit code from the email");
    setBusy(true);
    const r = await verifyPasswordCode(input);
    setBusy(false);
    if (!r.ok) return toast(r.message);
    setStep("reset");
  };
  const save = async () => {
    if (busy) return;
    if (pw.length < 6) return toast("Password must be at least 6 characters");
    if (pw !== pw2) return toast("Passwords do not match");
    setBusy(true);
    const r = await resetPasswordWithCode(input, pw);
    setBusy(false);
    if (!r.ok) return toast(r.message);
    toast("Password updated. Please use your new password");
    onDone();
  };
  const inp = "w-full h-11 rounded-lg px-3 text-[14px] outline-none";

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {step === "ask" && (
        <div className="rounded-xl p-4 space-y-4" style={{ background: C.card }}>
          <p className="text-[15px]" style={{ color: C.text }}>Can you receive a verification code on the email bound to this account?</p>
          {bound && <p className="text-[13px]" style={{ color: C.sub }}>Bound email: {maskEmail(bound)}</p>}
          <div className="grid grid-cols-2 gap-3">
            <button onClick={yes} disabled={bound === null || timer.busy} className="h-11 rounded-full text-[#1E2637] text-[15px] disabled:opacity-50 flex items-center justify-center" style={{ background: C.red }}>
              {bound === null || timer.busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Yes"}
            </button>
            <button onClick={no} disabled={busy} className="h-11 rounded-full text-[15px] border disabled:opacity-50" style={{ color: C.red, borderColor: C.red }}>No</button>
          </div>
          <p className="text-[12px]" style={{ color: C.sub }}>Yes: we email you a code and you set a new password. No: customer service will help you in live chat.</p>
        </div>
      )}
      {step === "code" && (
        <div className="space-y-3">
          <p className="text-[13px]" style={{ color: C.sub }}>Enter the code sent to {maskEmail(bound || "")}. It is valid for {CODE_VALID_MINUTES} minutes.</p>
          <div className="flex gap-2">
            <input value={input} onChange={(e) => setInput(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" placeholder="Verification code" className={inp} style={{ background: C.card, color: C.text }} />
            <button onClick={send} disabled={timer.left > 0 || timer.busy} className="flex-shrink-0 min-w-[84px] px-4 rounded-lg text-[#1E2637] text-[13px] disabled:opacity-50 flex items-center justify-center" style={{ background: C.red }}>
              {timer.busy ? <Loader2 className="w-4 h-4 animate-spin" /> : timer.left > 0 ? `${timer.left}s` : "Resend"}
            </button>
          </div>
          <RedButton onClick={verify} disabled={busy}>{busy ? "Checking..." : "Next"}</RedButton>
          <button onClick={no} className="w-full text-[13px] underline" style={{ color: C.sub }}>Didn't get the code? Talk to customer service</button>
        </div>
      )}
      {step === "reset" && (
        <div className="space-y-3">
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" className={inp} style={{ background: C.card, color: C.text }} />
          <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Confirm new password" className={inp} style={{ background: C.card, color: C.text }} />
          <RedButton onClick={save} disabled={busy}>{busy ? "Saving..." : "Confirm"}</RedButton>
        </div>
      )}
      {step === "nomail" && (
        <div className="rounded-xl p-4 space-y-4" style={{ background: C.card }}>
          <p className="text-[14px]" style={{ color: C.text }}>No email is bound to this account, so we can't send a code. You can bind one in Settings, or customer service will help you change your password in live chat.</p>
          <RedButton onClick={no} disabled={busy}>Talk to customer service</RedButton>
        </div>
      )}
    </div>
  );
}

// ---------- 5. Online service (live chat, saved on the server) ----------
function ChatScreen({ category, toast }: { category?: TicketCategory | undefined; toast: (m: string) => void }) {
  const [chat, refresh] = usePolled(myChat, 3000);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [view, setView] = useState<string | null>(null);
  const [closedNote, setClosedNote] = useState(false);
  const lastTicket = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const msgs = chat?.items || [];

  useEffect(() => {
    const id = chat?.ticket?.id || null;
    if (lastTicket.current && !id) setClosedNote(true);
    if (id) setClosedNote(false);
    if (chat) lastTicket.current = id;
  }, [chat]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs.length]);

  const send = async (body: string, image = "") => {
    if (sending) return;
    setSending(true);
    const r = await sendMyChat(body, image, category || "");
    setSending(false);
    if (!r.ok) return toast(supportError(r.error));
    setText("");
    refresh();
  };
  const sendImg = async (f?: File) => {
    if (fileRef.current) fileRef.current.value = "";
    if (!f) return;
    try { await send("", await imageToDataUrl(f)); } catch (e) { toast((e as Error).message); }
  };

  return (
    <>
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {closedNote && <div className="text-center text-[12px] py-1" style={{ color: C.sub }}>Your previous conversation was closed. Start a new one below.</div>}
        <div className="flex gap-2">
          <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: C.red }}><Headphones className="w-4 h-4 text-[#1E2637]" /></div>
          <div className="max-w-[75%] rounded-2xl rounded-tl-sm px-3 py-2 text-[14px] bg-white" style={{ color: C.text }}>
            Hello! Welcome to online service. Please describe your problem and an agent will reply shortly.
          </div>
        </div>
        {!chat && <Loading />}
        {msgs.map((m) => (
          <div key={m.id} className={`flex gap-2 ${m.from === "user" ? "justify-end" : ""}`}>
            {m.from === "admin" && <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: C.red }}><Headphones className="w-4 h-4 text-[#1E2637]" /></div>}
            <div className="max-w-[75%]">
              <div className={`rounded-2xl px-3 py-2 text-[14px] ${m.from === "user" ? "rounded-tr-sm text-[#1E2637]" : "rounded-tl-sm bg-white"}`} style={m.from === "user" ? { background: C.red } : { color: C.text }}>
                {m.image && <img src={m.image} alt="Sent image" onClick={() => setView(m.image)} className="rounded-lg max-h-56 cursor-pointer" />}
                {m.text && <div className="whitespace-pre-wrap break-words">{m.text}</div>}
              </div>
              <div className={`text-[10px] mt-0.5 ${m.from === "user" ? "text-right" : ""}`} style={{ color: C.sub }}>{fmtTime(m.time).slice(11, 16)}</div>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <div className="flex items-center gap-2 p-2.5 bg-white border-t" style={{ borderColor: C.line }}>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => sendImg(e.target.files?.[0])} />
        <button onClick={() => fileRef.current?.click()} className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: C.bg, color: C.sub }} aria-label="Send screenshot"><ImageIcon className="w-5 h-5" /></button>
        <input value={text} onChange={(e) => setText(e.target.value.slice(0, 1000))} onKeyDown={(e) => e.key === "Enter" && text.trim() && send(text.trim())} placeholder="Type a message" className="flex-1 h-10 rounded-full px-4 text-[14px] outline-none" style={{ background: C.bg, color: C.text }} />
        <button onClick={() => text.trim() && send(text.trim())} disabled={sending} className="w-10 h-10 rounded-full flex items-center justify-center text-[#1E2637] disabled:opacity-50" style={{ background: C.red }} aria-label="Send">
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>
      {view && (
        <div className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center p-4" onClick={() => setView(null)}>
          <img src={view} alt="Full size" className="max-w-full max-h-full rounded-lg" />
          <button className="absolute top-4 right-4 text-white" aria-label="Close"><X className="w-6 h-6" /></button>
        </div>
      )}
    </>
  );
}

// ---------- Progress Query ----------
function ProgressQuery() {
  const [tickets] = usePolled(myWorkOrders, 6000);
  const [tab, setTab] = useState<"All" | TicketStatus>("All");
  const [open, setOpen] = useState<PlayerTicket | null>(null);
  const list = (tickets || []).filter((t) => tab === "All" || t.status === tab);
  return (
    <>
      <div className="flex bg-white border-b flex-shrink-0" style={{ borderColor: C.line }}>
        {(["All", "Pending", "Processing", "Completed", "Rejected"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className="flex-1 h-11 text-[13px] relative" style={{ color: tab === t ? C.red : C.sub }}>
            {t}{tab === t && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full" style={{ background: C.red }} />}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {!tickets ? <Loading /> : list.length === 0 ? <Empty text="No work orders" /> : list.map((t) => (
          <button key={t.id} onClick={() => setOpen(t)} className="w-full text-left rounded-xl p-3.5" style={{ background: C.card }}>
            <div className="flex justify-between items-center mb-1">
              <span className="text-[14px] font-semibold" style={{ color: C.text }}>{CATEGORY_LABEL[t.category]}</span>
              <Tag text={t.status} color={STATUS_COLOR[t.status]} />
            </div>
            <Line k="Work order" v={<span className="font-mono text-[12px]">{t.id}</span>} />
            {t.order_no && <Line k="Order number" v={<span className="font-mono text-[12px]">{t.order_no}</span>} />}
            <Line k="Amount" v={`Rs ${money(t.amount)}`} />
            <Line k="Submitted" v={fmtTime(t.created_at)} />
          </button>
        ))}
      </div>
      {open && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-end justify-center" onClick={() => setOpen(null)}>
          <div className="w-full max-w-md bg-white rounded-t-2xl p-4 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-[16px] font-semibold" style={{ color: C.text }}>Work order details</h3>
              <button onClick={() => setOpen(null)} aria-label="Close"><X className="w-5 h-5" style={{ color: C.sub }} /></button>
            </div>
            <Line k="Question" v={CATEGORY_LABEL[open.category]} />
            <Line k="Status" v={<Tag text={open.status} color={STATUS_COLOR[open.status]} />} />
            <Line k="Work order" v={<span className="font-mono text-[12px]">{open.id}</span>} />
            {open.order_no && <Line k="Order number" v={<span className="font-mono text-[12px]">{open.order_no}</span>} />}
            <Line k="Amount" v={`Rs ${money(open.amount)}`} />
            {open.trx_id && <Line k="TID" v={<span className="font-mono text-[12px]">{open.trx_id}</span>} />}
            <Line k="Submitted" v={fmtTime(open.created_at)} />
            <Line k="Last update" v={fmtTime(open.updated_at)} />
            <div className="mt-3 rounded-lg p-3 text-[13px]" style={{ background: C.bg, color: C.text }}>
              <b>Customer service reply: </b>{open.admin_reply || (isOpen(open) ? "Waiting for review" : "-")}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
