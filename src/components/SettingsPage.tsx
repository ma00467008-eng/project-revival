import { useEffect, useState } from "react";
import { ChevronRight, Copy, Pencil, Lock, Mail, KeyRound, X, Headphones, Eye, EyeOff, ShieldCheck } from "lucide-react";

// ------------------------------------------------------------------ //
// SETTINGS PAGE: avatar, nickname, UID, change password,             //
// forgot password (email code), bind email (1 email per account)     //
// ------------------------------------------------------------------ //
// NOTE: this app has no backend, so data is saved in this browser and
// the "email code" is simulated (shown in a toast). To send real emails,
// the codes must be generated and emailed by a server.

type Profile = { nickname: string; uid: string; avatar: number; lastLogin: string };
type Avatar = { bg: string; emoji: string; img?: string };

const EMAIL_BIND_KEY = "winzo_email_bindings"; // { "03001234567": "me@mail.com" }
const CODE_SECONDS = 60;

const readBindings = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(EMAIL_BIND_KEY) || "{}"); } catch { return {}; }
};
const writeBindings = (b: Record<string, string>) => localStorage.setItem(EMAIL_BIND_KEY, JSON.stringify(b));
const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const maskEmail = (e: string) => {
  const [u = "", d = ""] = e.split("@");
  return `${u.slice(0, 2)}${"*".repeat(Math.max(2, u.length - 2))}@${d}`;
};
const normPhone = (raw: string) => {
  const d = raw.replace(/\D/g, "");
  if (/^3\d{9}$/.test(d)) return "0" + d;
  if (/^03\d{9}$/.test(d)) return d;
  if (/^923\d{9}$/.test(d)) return "0" + d.slice(2);
  return null;
};

// Code sender with a 60 second window + resend
function useEmailCode(toast: (m: string) => void) {
  const [code, setCode] = useState<string | null>(null);
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const send = (email: string) => {
    const c = String(Math.floor(100000 + Math.random() * 900000));
    setCode(c);
    setLeft(CODE_SECONDS);
    // Replace this toast with a real email send from your server
    toast(`Code sent to ${maskEmail(email)} (demo code: ${c})`);
  };
  const check = (input: string): string | null => {
    if (!code) return "Please request a verification code first";
    if (left <= 0) return "Code expired. Please tap Resend";
    if (input.trim() !== code) return "Incorrect verification code";
    return null;
  };
  const reset = () => { setCode(null); setLeft(0); };
  return { send, check, reset, left, sent: code !== null };
}

const card = "rounded-2xl border p-4 bg-[#FFFFFF] border-[#EADFD3]";
const inputCls = "w-full h-11 rounded-xl bg-[#F2F3F5] border border-[#EADFD3] px-3 text-[14px] text-white placeholder:text-[#A0A7B6] outline-none focus:border-[#B1835A]";
const btnCls = "w-full py-3 rounded-full text-[15px] font-black text-[#FFFFFF] active:scale-[0.98] transition disabled:opacity-50";
const btnBg = { background: "linear-gradient(90deg,#B1835A,#D9AD82)" };

function PwInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={inputCls + " pr-10"} />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#768096]" aria-label="Show password">
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

function CodeRow({ value, onChange, left, sent, onSend, disabled }: { value: string; onChange: (v: string) => void; left: number; sent: boolean; onSend: () => void; disabled?: boolean }) {
  return (
    <div className="flex gap-2">
      <input value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" placeholder="6-digit code" className={inputCls} />
      <button onClick={onSend} disabled={left > 0 || disabled} className="flex-shrink-0 px-4 rounded-xl text-[13px] font-black text-[#FFFFFF] disabled:opacity-50" style={btnBg}>
        {left > 0 ? `${left}s` : sent ? "Resend" : "Send code"}
      </button>
    </div>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[60] bg-black/80 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-black text-[#1E2637]">{title}</h3>
          <button onClick={onClose} aria-label="Close"><X className="w-5 h-5 text-[#768096]" /></button>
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

  // bind email
  const [email, setEmail] = useState("");
  const [bindCode, setBindCode] = useState("");
  const bindSender = useEmailCode(toast);

  // forgot password
  const [fStep, setFStep] = useState<"form" | "code" | "reset" | "nomail">("form");
  const [fPhone, setFPhone] = useState("");
  const [fEmail, setFEmail] = useState("");
  const [fCode, setFCode] = useState("");
  const [fPw, setFPw] = useState("");
  const [fPw2, setFPw2] = useState("");
  const [fError, setFError] = useState("");
  const forgotSender = useEmailCode(toast);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setBoundEmail(readBindings()[phone] || "");
    return () => { document.body.style.overflow = prev; };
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

  const sendBindCode = () => {
    const e = email.trim().toLowerCase();
    if (!isEmail(e)) return toast("Please enter a valid email address");
    const b = readBindings();
    if (Object.entries(b).some(([p, m]) => m === e && p !== phone)) return toast("This email is already bound to another account");
    bindSender.send(e);
  };

  const bindEmail = () => {
    const e = email.trim().toLowerCase();
    const err = bindSender.check(bindCode);
    if (err) return toast(err);
    const b = readBindings();
    if (b[phone]) return toast("An email is already bound to this account");
    if (Object.entries(b).some(([p, m]) => m === e && p !== phone)) return toast("This email is already bound to another account");
    b[phone] = e;
    writeBindings(b);
    setBoundEmail(e);
    setEmail(""); setBindCode(""); bindSender.reset();
    toast("Email bound successfully");
  };

  const openForgot = () => {
    setFStep("form"); setFPhone(""); setFEmail(""); setFCode(""); setFPw(""); setFPw2(""); setFError("");
    forgotSender.reset();
    setSheet("forgot");
  };

  const forgotSubmit = () => {
    setFError("");
    const p = normPhone(fPhone);
    if (!p || getPassword(p) === null) return setFError("No account found for this phone number");
    const bound = readBindings()[p];
    if (!bound) return setFStep("nomail");
    if (bound !== fEmail.trim().toLowerCase()) return setFError("This email is not bound to this account");
    forgotSender.send(bound);
    setFStep("code");
  };

  const forgotVerify = () => {
    const err = forgotSender.check(fCode);
    if (err) return setFError(err);
    setFError("");
    setFStep("reset");
  };

  const forgotReset = () => {
    const err = validNewPw(fPw, fPw2);
    if (err) return setFError(err);
    setPassword(normPhone(fPhone)!, fPw);
    setSheet(null);
    toast("Password updated. Please use your new password");
  };

  const av = avatars[profile.avatar] || avatars[0];

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/85">
      <div className="relative w-full max-w-md h-full flex flex-col bg-[#F2F3F5] text-[#1E2637]">
        <div className="h-12 flex items-center justify-center border-b border-[#EADFD3] flex-shrink-0" style={{ background: "linear-gradient(90deg,#FFFFFF 0%,#FFFFFF 50%,#FFFFFF 100%)" }}>
          <button onClick={onClose} className="absolute left-2 w-9 h-9 flex items-center justify-center text-[#1E2637]" aria-label="Back">
            <ChevronRight className="w-5 h-5 rotate-180" />
          </button>
          <h2 className="text-[15px] font-black text-[#1E2637]">Settings center</h2>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* Profile */}
          <div className={card + " space-y-1"}>
            <button onClick={() => setSheet("avatar")} className="w-full flex items-center justify-between py-2">
              <span className="text-[14px] font-bold">Avatar</span>
              <span className="flex items-center gap-2">
                <span className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center text-xl" style={{ background: av?.bg }}>{av?.img ? <img src={av.img} alt="Avatar" className="w-full h-full object-cover" draggable={false} /> : av?.emoji}</span>
                <ChevronRight className="w-4 h-4 text-[#768096]" />
              </span>
            </button>
            <div className="h-px bg-[#F7F3EE]" />
            <button onClick={() => { setNick(profile.nickname); setSheet("nickname"); }} className="w-full flex items-center justify-between py-3">
              <span className="text-[14px] font-bold">Nickname</span>
              <span className="flex items-center gap-2 text-[13px] text-[#4A5060]">{profile.nickname}<Pencil className="w-3.5 h-3.5 text-[#A0703F]" /></span>
            </button>
            <div className="h-px bg-[#F7F3EE]" />
            <button onClick={() => { navigator.clipboard?.writeText(profile.uid); toast("UID copied"); }} className="w-full flex items-center justify-between py-3">
              <span className="text-[14px] font-bold">UID</span>
              <span className="flex items-center gap-2 text-[13px] font-mono text-[#4A5060]">{profile.uid}<Copy className="w-3.5 h-3.5 text-[#A0703F]" /></span>
            </button>
          </div>

          {/* Change password */}
          <div className={card + " space-y-2.5"}>
            <div className="flex items-center gap-2"><KeyRound className="w-4 h-4 text-[#A0703F]" /><h3 className="text-[14px] font-black">Change login password</h3></div>
            <PwInput value={curPw} onChange={setCurPw} placeholder="Current password" />
            <PwInput value={newPw} onChange={setNewPw} placeholder="New password" />
            <PwInput value={newPw2} onChange={setNewPw2} placeholder="Confirm new password" />
            <button onClick={changePassword} className={btnCls} style={btnBg}>Save changes</button>
            <button onClick={openForgot} className="w-full text-center text-[12px] font-bold text-[#A0703F]">Forgot password?</button>
          </div>

          {/* Bind email */}
          <div className={card + " space-y-2.5"}>
            <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-[#A0703F]" /><h3 className="text-[14px] font-black">Bind email</h3></div>
            {boundEmail ? (
              <div className="flex items-center justify-between h-11 rounded-xl bg-[#F2F3F5] border border-[#EADFD3] px-3">
                <span className="text-[14px] text-[#1E2637]">{maskEmail(boundEmail)}</span>
                <span className="flex items-center gap-1 text-[12px] font-bold text-[#17B15E]"><Lock className="w-3.5 h-3.5" /> Locked</span>
              </div>
            ) : (
              <>
                <input value={email} onChange={(e) => setEmail(e.target.value)} disabled={bindSender.left > 0} type="email" placeholder="Enter your email" className={inputCls} />
                <CodeRow value={bindCode} onChange={setBindCode} left={bindSender.left} sent={bindSender.sent} onSend={sendBindCode} />
                <button onClick={bindEmail} className={btnCls} style={btnBg}>Bind email</button>
              </>
            )}
            <ul className="text-[11px] text-[#768096] space-y-1 list-disc pl-4">
              <li>One email can only be bound to one account.</li>
              <li>Once bound, the email is locked. Contact customer service to change it.</li>
              <li>The verification code is valid for {CODE_SECONDS} seconds.</li>
            </ul>
          </div>
        </div>

        {/* Avatar picker */}
        {sheet === "avatar" && (
          <Sheet title="Choose avatar" onClose={() => setSheet(null)}>
            <div className="grid grid-cols-4 gap-3 max-h-[60vh] overflow-y-auto pr-1">
              {avatars.map((a, i) => (
                <button key={i} onClick={() => { onUpdateProfile({ avatar: i }); setSheet(null); toast("Avatar updated"); }}
                  className={`aspect-square rounded-full overflow-hidden flex items-center justify-center text-2xl border-[3px] ${profile.avatar === i ? "border-[#B1835A]" : "border-transparent"}`}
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
                <p className="text-[12px] text-[#768096]">Enter your phone number and the email bound to your account.</p>
                <input value={fPhone} onChange={(e) => setFPhone(e.target.value.replace(/\D/g, "").slice(0, 12))} inputMode="numeric" placeholder="Phone number (03XXXXXXXXX)" className={inputCls} />
                <input value={fEmail} onChange={(e) => setFEmail(e.target.value)} type="email" placeholder="Bound email" className={inputCls} />
                <button onClick={forgotSubmit} className={btnCls} style={btnBg}>Send verification code</button>
              </>
            )}
            {fStep === "code" && (
              <>
                <p className="text-[12px] text-[#768096]">Enter the code sent to {maskEmail(fEmail.trim().toLowerCase())} within {CODE_SECONDS} seconds.</p>
                <CodeRow value={fCode} onChange={setFCode} left={forgotSender.left} sent={forgotSender.sent} onSend={() => forgotSender.send(fEmail.trim().toLowerCase())} />
                <button onClick={forgotVerify} className={btnCls} style={btnBg}>Verify</button>
              </>
            )}
            {fStep === "reset" && (
              <>
                <div className="flex items-center gap-2 text-[12px] text-[#17B15E]"><ShieldCheck className="w-4 h-4" /> Verified. Set your new password.</div>
                <PwInput value={fPw} onChange={setFPw} placeholder="New password" />
                <PwInput value={fPw2} onChange={setFPw2} placeholder="Confirm new password" />
                <button onClick={forgotReset} className={btnCls} style={btnBg}>Update password</button>
              </>
            )}
            {fStep === "nomail" && (
              <>
                <p className="text-[13px] text-[#4A5060]">No email is bound to this account, so we can't send a verification code. Please contact customer service for help resetting your password.</p>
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
