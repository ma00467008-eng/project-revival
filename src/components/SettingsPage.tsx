import { useEffect, useState } from "react";
import { emailStatus, requestBindCode, bindEmailWithCode, requestPasswordCode, verifyPasswordCode, resetPasswordWithCode, useCodeTimer, CODE_VALID_MINUTES } from "@/lib/email-client";
import { Loader2, ChevronRight, Copy, Pencil, Lock, Mail, KeyRound, X, Headphones, Eye, EyeOff, ShieldCheck } from "lucide-react";

// ------------------------------------------------------------------ //
// SETTINGS PAGE: avatar, nickname, UID, change password,             //
// forgot password (email code), bind email (1 email per account)     //
// ------------------------------------------------------------------ //
// Email codes are real: they are made on the server and sent by email
// (src/lib/email.server.ts). Bound emails are saved on the server too.

type Profile = { nickname: string; uid: string; avatar: number; lastLogin: string };
type Avatar = { bg: string; emoji: string; img?: string };

const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const maskEmail = (e: string) => {
  const [u = "", d = ""] = e.split("@");
  return `${u.slice(0, 2)}${"*".repeat(Math.max(2, u.length - 2))}@${d}`;
};

const card = "rounded-2xl border p-4 bg-[#222121] border-[#454037]";
const inputCls = "w-full h-11 rounded-xl bg-[#1A1918] border border-[#454037] px-3 text-[14px] text-white placeholder:text-[#A8A5A1] outline-none focus:border-[#F0960E]";
const btnCls = "w-full py-3 rounded-full text-[15px] font-black text-[#FFFFFF] active:scale-[0.98] transition disabled:opacity-50";
const btnBg = { background: "linear-gradient(90deg,#F0960E,#F5B73B)" };

function PwInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={inputCls + " pr-10"} />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A8A5A1]" aria-label="Show password">
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

function CodeRow({ value, onChange, left, sent, onSend, disabled, busy }: { value: string; onChange: (v: string) => void; left: number; sent: boolean; onSend: () => void; disabled?: boolean; busy?: boolean }) {
  return (
    <div className="flex gap-2">
      <input value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" placeholder="6-digit code" className={inputCls} />
      <button onClick={onSend} disabled={left > 0 || disabled || busy} className="flex-shrink-0 min-w-[92px] px-4 rounded-xl text-[13px] font-black text-[#FFFFFF] disabled:opacity-50 flex items-center justify-center" style={btnBg}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : left > 0 ? `${left}s` : sent ? "Resend" : "Send code"}
      </button>
    </div>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[60] bg-black/80 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#222121] p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-black text-[#F5F3F0]">{title}</h3>
          <button onClick={onClose} aria-label="Close"><X className="w-5 h-5 text-[#A8A5A1]" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function SettingsPage({
  phone, profile, avatars, onUpdateProfile, getPassword, setPassword, changePassword: changePasswordOnServer, onContactSupport, toast, onClose,
}: {
  phone: string;
  profile: Profile;
  avatars: Avatar[];
  onUpdateProfile: (p: Partial<Profile>) => void;
  getPassword: (phone: string) => string | null; // null = no such account
  setPassword: (phone: string, pw: string) => void;
  changePassword?: (current: string, next: string) => Promise<string | null>; // returns an error message or null
  onContactSupport: () => void;
  toast: (m: string) => void;
  onClose: () => void;
}) {
  const [sheet, setSheet] = useState<null | "avatar" | "nickname" | "forgot">(null);
  const [nick, setNick] = useState(profile.nickname);
  const [boundEmail, setBoundEmail] = useState<string>("");

  // change password
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [newPw2, setNewPw2] = useState("");

  // bind email (saved on the server)
  const [emailLoading, setEmailLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [bindCode, setBindCode] = useState("");
  const [bindBusy, setBindBusy] = useState(false);
  const bindSender = useCodeTimer();

  // forgot password (code sent to the bound email)
  const [fStep, setFStep] = useState<"form" | "code" | "reset" | "nomail">("form");
  const [fCode, setFCode] = useState("");
  const [fPw, setFPw] = useState("");
  const [fPw2, setFPw2] = useState("");
  const [fError, setFError] = useState("");
  const [fBusy, setFBusy] = useState(false);
  const forgotSender = useCodeTimer();

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);
  useEffect(() => {
    let alive = true;
    setEmailLoading(true);
    emailStatus().then((r) => {
      if (!alive) return;
      setEmailLoading(false);
      if (r.ok) setBoundEmail(r.email || "");
    });
    return () => { alive = false; };
  }, [phone]);

  const validNewPw = (a: string, b: string): string | null => {
    if (a.length < 6) return "New password must be at least 6 characters";
    if (a !== b) return "New passwords do not match";
    return null;
  };

  const saveNickname = () => {
    const n = nick.trim();
    if (n.length < 3 || n.length > 16) return toast("Nickname must be 3-16 characters");
    onUpdateProfile({ nickname: n });
    setSheet(null);
    toast("Nickname updated");
  };

  const changePassword = async () => {
    if (!curPw) return toast("Please enter your current password");
    if (!changePasswordOnServer && getPassword(phone) !== curPw) return toast("Current password is incorrect");
    const err = validNewPw(newPw, newPw2);
    if (err) return toast(err);
    if (newPw === curPw) return toast("New password must be different");
    if (changePasswordOnServer) {
      const e = await changePasswordOnServer(curPw, newPw);
      if (e) return toast(e);
    } else setPassword(phone, newPw);
    setCurPw(""); setNewPw(""); setNewPw2("");
    toast("Password updated");
  };

  const sendBindCode = async () => {
    const e = email.trim().toLowerCase();
    if (!isEmail(e)) return toast("Please enter a valid email address");
    const r = await bindSender.send(() => requestBindCode(e));
    toast(r.error || `Verification code sent to ${maskEmail(e)}. Check your inbox and spam folder.`);
  };

  const bindEmail = async () => {
    if (bindBusy) return;
    const e = email.trim().toLowerCase();
    if (!isEmail(e)) return toast("Please enter a valid email address");
    if (!bindSender.sent) return toast("Please tap Send code first");
    if (!/^\d{6}$/.test(bindCode)) return toast("Please enter the 6-digit code from the email");
    setBindBusy(true);
    const r = await bindEmailWithCode(e, bindCode);
    setBindBusy(false);
    if (!r.ok) return toast(r.message);
    setBoundEmail(r.email || e);
    setEmail(""); setBindCode(""); bindSender.reset();
    toast("Email bound successfully");
  };

  const openForgot = () => {
    setFStep(boundEmail ? "form" : "nomail"); setFCode(""); setFPw(""); setFPw2(""); setFError("");
    forgotSender.reset();
    setSheet("forgot");
  };

  const forgotSend = async () => {
    setFError("");
    const r = await forgotSender.send(requestPasswordCode);
    if (r.error) {
      if (/no email/i.test(r.error)) return setFStep("nomail");
      return setFError(r.error);
    }
    toast(`Verification code sent to ${maskEmail(boundEmail)}`);
    setFStep("code");
  };

  const forgotVerify = async () => {
    if (fBusy) return;
    if (!/^\d{6}$/.test(fCode)) return setFError("Please enter the 6-digit code from the email");
    setFBusy(true);
    const r = await verifyPasswordCode(fCode);
    setFBusy(false);
    if (!r.ok) return setFError(r.message);
    setFError("");
    setFStep("reset");
  };

  const forgotReset = async () => {
    if (fBusy) return;
    const err = validNewPw(fPw, fPw2);
    if (err) return setFError(err);
    setFBusy(true);
    const r = await resetPasswordWithCode(fCode, fPw);
    setFBusy(false);
    if (!r.ok) return setFError(r.message);
    setSheet(null);
    toast("Password updated. Please use your new password");
  };

  const av = avatars[profile.avatar] || avatars[0];

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/85">
      <div className="relative w-full max-w-md h-full flex flex-col bg-[#1A1918] text-[#F5F3F0]">
        <div className="h-12 flex items-center justify-center border-b border-[#454037] flex-shrink-0" style={{ background: "linear-gradient(90deg,#222121 0%,#222121 50%,#222121 100%)" }}>
          <button onClick={onClose} className="absolute left-2 w-9 h-9 flex items-center justify-center text-[#F5F3F0]" aria-label="Back">
            <ChevronRight className="w-5 h-5 rotate-180" />
          </button>
          <h2 className="text-[15px] font-black text-[#F5F3F0]">Settings center</h2>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* Profile */}
          <div className={card + " space-y-1"}>
            <button onClick={() => setSheet("avatar")} className="w-full flex items-center justify-between py-2">
              <span className="text-[14px] font-bold">Avatar</span>
              <span className="flex items-center gap-2">
                <span className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center text-xl" style={{ background: av?.bg }}>{av?.img ? <img src={av.img} alt="Avatar" className="w-full h-full object-cover" draggable={false} /> : av?.emoji}</span>
                <ChevronRight className="w-4 h-4 text-[#A8A5A1]" />
              </span>
            </button>
            <div className="h-px bg-[#2B2A28]" />
            <button onClick={() => { setNick(profile.nickname); setSheet("nickname"); }} className="w-full flex items-center justify-between py-3">
              <span className="text-[14px] font-bold">Nickname</span>
              <span className="flex items-center gap-2 text-[13px] text-[#D6D2CC]">{profile.nickname}<Pencil className="w-3.5 h-3.5 text-[#F08C1A]" /></span>
            </button>
            <div className="h-px bg-[#2B2A28]" />
            <button onClick={() => { navigator.clipboard?.writeText(profile.uid); toast("UID copied"); }} className="w-full flex items-center justify-between py-3">
              <span className="text-[14px] font-bold">UID</span>
              <span className="flex items-center gap-2 text-[13px] font-mono text-[#D6D2CC]">{profile.uid}<Copy className="w-3.5 h-3.5 text-[#F08C1A]" /></span>
            </button>
          </div>

          {/* Change password */}
          <div className={card + " space-y-2.5"}>
            <div className="flex items-center gap-2"><KeyRound className="w-4 h-4 text-[#F08C1A]" /><h3 className="text-[14px] font-black">Change login password</h3></div>
            <PwInput value={curPw} onChange={setCurPw} placeholder="Current password" />
            <PwInput value={newPw} onChange={setNewPw} placeholder="New password" />
            <PwInput value={newPw2} onChange={setNewPw2} placeholder="Confirm new password" />
            <button onClick={changePassword} className={btnCls} style={btnBg}>Save changes</button>
            <button onClick={openForgot} className="w-full text-center text-[12px] font-bold text-[#F08C1A]">Forgot password?</button>
          </div>

          {/* Bind email */}
          <div className={card + " space-y-2.5"}>
            <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-[#F08C1A]" /><h3 className="text-[14px] font-black">Bind email</h3></div>
            {emailLoading ? (
              <div className="h-11 flex items-center justify-center text-[#A8A5A1]"><Loader2 className="w-5 h-5 animate-spin" /></div>
            ) : boundEmail ? (
              <div className="flex items-center justify-between h-11 rounded-xl bg-[#1A1918] border border-[#454037] px-3">
                <span className="text-[14px] text-[#F5F3F0]">{maskEmail(boundEmail)}</span>
                <span className="flex items-center gap-1 text-[12px] font-bold text-[#17B15E]"><Lock className="w-3.5 h-3.5" /> Locked</span>
              </div>
            ) : (
              <>
                <input value={email} onChange={(e) => setEmail(e.target.value)} disabled={bindSender.left > 0} type="email" placeholder="Enter your email" className={inputCls} />
                <CodeRow value={bindCode} onChange={setBindCode} left={bindSender.left} sent={bindSender.sent} busy={bindSender.busy} onSend={sendBindCode} />
                <button onClick={bindEmail} disabled={bindBusy} className={btnCls} style={btnBg}>{bindBusy ? "Binding..." : "Bind email"}</button>
              </>
            )}
            <ul className="text-[11px] text-[#A8A5A1] space-y-1 list-disc pl-4">
              <li>One email can only be bound to one account.</li>
              <li>Once bound, the email is locked. Contact customer service to change it.</li>
              <li>The code is sent to your email and is valid for {CODE_VALID_MINUTES} minutes. Check your spam folder if you can't find it.</li>
            </ul>
          </div>
        </div>

        {/* Avatar picker */}
        {sheet === "avatar" && (
          <Sheet title="Choose avatar" onClose={() => setSheet(null)}>
            <div className="grid grid-cols-4 gap-3 max-h-[60vh] overflow-y-auto pr-1">
              {avatars.map((a, i) => (
                <button key={i} onClick={() => { onUpdateProfile({ avatar: i }); setSheet(null); toast("Avatar updated"); }}
                  className={`aspect-square rounded-full overflow-hidden flex items-center justify-center text-2xl border-[3px] ${profile.avatar === i ? "border-[#F0960E]" : "border-transparent"}`}
                  style={{ background: a.bg }}>{a.img ? <img src={a.img} alt={`Avatar ${i + 1}`} className="w-full h-full object-cover" loading="lazy" draggable={false} /> : a.emoji}</button>
              ))}
            </div>
          </Sheet>
        )}

        {/* Nickname */}
        {sheet === "nickname" && (
          <Sheet title="Change nickname" onClose={() => setSheet(null)}>
            <input value={nick} onChange={(e) => setNick(e.target.value.slice(0, 16))} placeholder="3-16 characters" className={inputCls} />
            <button onClick={saveNickname} className={btnCls} style={btnBg}>Save</button>
          </Sheet>
        )}

        {/* Forgot password */}
        {sheet === "forgot" && (
          <Sheet title="Forgot password" onClose={() => setSheet(null)}>
            {fStep === "form" && (
              <>
                <p className="text-[13px] text-[#D6D2CC]">We will send a 6-digit code to the email bound to your account:</p>
                <div className="h-11 rounded-xl bg-[#1A1918] border border-[#454037] px-3 flex items-center text-[14px]">{maskEmail(boundEmail)}</div>
                <button onClick={forgotSend} disabled={forgotSender.busy || forgotSender.left > 0} className={btnCls} style={btnBg}>
                  {forgotSender.busy ? "Sending..." : forgotSender.left > 0 ? `Wait ${forgotSender.left}s` : "Send verification code"}
                </button>
              </>
            )}
            {fStep === "code" && (
              <>
                <p className="text-[12px] text-[#A8A5A1]">Enter the code sent to {maskEmail(boundEmail)}. It is valid for {CODE_VALID_MINUTES} minutes.</p>
                <CodeRow value={fCode} onChange={setFCode} left={forgotSender.left} sent={forgotSender.sent} busy={forgotSender.busy} onSend={forgotSend} />
                <button onClick={forgotVerify} disabled={fBusy} className={btnCls} style={btnBg}>{fBusy ? "Checking..." : "Verify"}</button>
              </>
            )}
            {fStep === "reset" && (
              <>
                <div className="flex items-center gap-2 text-[12px] text-[#17B15E]"><ShieldCheck className="w-4 h-4" /> Verified. Set your new password.</div>
                <PwInput value={fPw} onChange={setFPw} placeholder="New password" />
                <PwInput value={fPw2} onChange={setFPw2} placeholder="Confirm new password" />
                <button onClick={forgotReset} disabled={fBusy} className={btnCls} style={btnBg}>{fBusy ? "Updating..." : "Update password"}</button>
              </>
            )}
            {fStep === "nomail" && (
              <>
                <p className="text-[13px] text-[#D6D2CC]">No email is bound to this account, so we can't send a verification code. Please contact customer service for help resetting your password.</p>
                <button onClick={() => { setSheet(null); onContactSupport(); }} className={btnCls + " flex items-center justify-center gap-2"} style={btnBg}>
                  <Headphones className="w-4 h-4" /> Contact customer service
                </button>
              </>
            )}
            {fError && <p className="text-[12px] font-bold text-[#F2554F]">{fError}</p>}
          </Sheet>
        )}
      </div>
    </div>
  );
}
