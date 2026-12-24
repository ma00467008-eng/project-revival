// Server-only email verification: codes are made, stored and checked here,
// and sent as real emails through Resend. Never import this file in browser code.
//
// Needs these secrets in Lovable (Project settings > Secrets):
//   RESEND_API_KEY  - API key from resend.com
//   EMAIL_FROM      - sender, e.g. "WinZo VIP <no-reply@yourdomain.com>" (domain verified in Resend)
//
// Data is kept in public.site_settings (private keys, players cannot read them):
//   email_bind:<player id>        -> { email, bound_at }
//   email_code:<player id>:<why>  -> { email, hash, exp, attempts, sent_at, day, sent_today }
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type Purpose = "bind" | "password";

export const CODE_TTL_SECONDS = 10 * 60; // code works for 10 minutes
export const RESEND_WAIT_SECONDS = 60; // wait between two codes
const MAX_ATTEMPTS = 5; // wrong tries before a new code is needed
const MAX_PER_DAY = 10; // codes per account per day

export class EmailError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

export const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120;
export const normEmail = (e: string) => e.trim().toLowerCase();
export const maskEmail = (e: string) => {
  const [u = "", d = ""] = e.split("@");
  return `${u.slice(0, 2)}${"*".repeat(Math.max(2, u.length - 2))}@${d}`;
};

const db = () => supabaseAdmin as any;

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function sixDigits(): string {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return String(100000 + ((a[0] ?? 0) % 900000));
}

const pkDay = () => new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 10);

async function getSetting<T>(key: string): Promise<T | null> {
  const { data, error } = await db().from("site_settings").select("value").eq("key", key).maybeSingle();
  if (error) throw new EmailError("SERVER", "Server error. Please try again.");
  return (data?.value as T) ?? null;
}

async function setSetting(key: string, value: unknown) {
  const { error } = await db()
    .from("site_settings")
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new EmailError("SERVER", "Server error. Please try again.");
}

async function deleteSetting(key: string) {
  await db().from("site_settings").delete().eq("key", key);
}

/** The logged-in player for a session token, or an error. */
export async function playerFromToken(token: string): Promise<{ id: string; phone: string }> {
  if (!token) throw new EmailError("SESSION_EXPIRED", "Please log in again.");
  const { data, error } = await db().rpc("player_me", { p_token: token });
  const p = data?.player;
  if (error || !data?.ok || !p?.id) throw new EmailError("SESSION_EXPIRED", "Your session has expired. Please log in again.");
  return { id: String(p.id), phone: String(p.phone || "") };
}

export async function boundEmailOf(playerId: string): Promise<string> {
  const row = await getSetting<{ email?: string }>(`email_bind:${playerId}`);
  return row?.email || "";
}

async function emailTakenByOther(email: string, playerId: string): Promise<boolean> {
  const { data, error } = await db()
    .from("site_settings")
    .select("key")
    .like("key", "email_bind:%")
    .eq("value->>email", email)
    .limit(5);
  if (error) throw new EmailError("SERVER", "Server error. Please try again.");
  return (data || []).some((r: { key: string }) => r.key !== `email_bind:${playerId}`);
}

async function sendMail(to: string, subject: string, html: string, text: string) {
  const key = process.env['RESEND_API_KEY'];
  const from = process.env['EMAIL_FROM'];
  if (!key || !from) throw new EmailError("EMAIL_NOT_SET", "Email service is not set up yet. Please contact customer service.");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
  });
  if (!res.ok) {
    console.error("[email] Resend error", res.status, await res.text().catch(() => ""));
    throw new EmailError("EMAIL_FAILED", "We couldn't send the email right now. Please try again in a minute.");
  }
}

function codeEmail(code: string, purpose: Purpose) {
  const what = purpose === "bind" ? "bind this email to your account" : "change your login password";
  const subject = `${code} is your WinZo VIP verification code`;
  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;background:#1A1918;padding:24px">
    <div style="max-width:440px;margin:0 auto;background:#222121;border:1px solid #454037;border-radius:16px;padding:24px;color:#F5F3F0">
      <h2 style="margin:0 0 8px;color:#F5B73B">WinZo VIP</h2>
      <p style="margin:0 0 16px;font-size:14px;color:#D6D2CC">Use this code to ${what}:</p>
      <div style="font-size:34px;letter-spacing:8px;font-weight:bold;text-align:center;background:#1A1918;border-radius:12px;padding:14px;color:#ffffff">${code}</div>
      <p style="margin:16px 0 0;font-size:12px;color:#A8A5A1">The code expires in ${CODE_TTL_SECONDS / 60} minutes. If you didn't ask for it, ignore this email and never share the code with anyone, including customer service.</p>
    </div>
  </div>`;
  const text = `Your WinZo VIP verification code is ${code}. Use it to ${what}. It expires in ${CODE_TTL_SECONDS / 60} minutes. Never share this code.`;
  return { subject, html, text };
}

type CodeRow = { email: string; hash: string; exp: number; attempts: number; sent_at: number; day: string; sent_today: number };

/** Makes a new code, saves its hash and emails it. Returns seconds until a resend is allowed. */
export async function issueCode(playerId: string, email: string, purpose: Purpose): Promise<number> {
  const key = `email_code:${playerId}:${purpose}`;
  const prev = await getSetting<CodeRow>(key);
  const now = Date.now();
  const day = pkDay();
  if (prev && now - prev.sent_at < RESEND_WAIT_SECONDS * 1000) {
    const wait = Math.ceil((RESEND_WAIT_SECONDS * 1000 - (now - prev.sent_at)) / 1000);
    throw new EmailError("TOO_SOON", `Please wait ${wait}s before asking for a new code.`);
  }
  const sentToday = prev && prev.day === day ? prev.sent_today : 0;
  if (sentToday >= MAX_PER_DAY) throw new EmailError("DAILY_LIMIT", "Too many codes today. Please try again tomorrow or contact customer service.");

  const code = sixDigits();
  const row: CodeRow = {
    email,
    hash: await sha256(`${playerId}:${purpose}:${code}`),
    exp: now + CODE_TTL_SECONDS * 1000,
    attempts: 0,
    sent_at: now,
    day,
    sent_today: sentToday + 1,
  };
  const m = codeEmail(code, purpose);
  await sendMail(email, m.subject, m.html, m.text);
  await setSetting(key, row);
  return RESEND_WAIT_SECONDS;
}

/** Checks a code. Used codes are deleted so they work only once. */
export async function checkCode(playerId: string, purpose: Purpose, code: string, email?: string, consume = true): Promise<string> {
  const key = `email_code:${playerId}:${purpose}`;
  const row = await getSetting<CodeRow>(key);
  if (!row || !row.hash) throw new EmailError("NO_CODE", "Please tap Send code first.");
  if (Date.now() > row.exp) throw new EmailError("EXPIRED", "This code has expired. Please tap Resend.");
  if (row.attempts >= MAX_ATTEMPTS) throw new EmailError("LOCKED", "Too many wrong codes. Please ask for a new code.");
  if (email && email !== row.email) throw new EmailError("EMAIL_CHANGED", "The email doesn't match the one the code was sent to.");
  const ok = /^\d{6}$/.test(code) && (await sha256(`${playerId}:${purpose}:${code}`)) === row.hash;
  if (!ok) {
    await setSetting(key, { ...row, attempts: row.attempts + 1 });
    const left = MAX_ATTEMPTS - row.attempts - 1;
    throw new EmailError("WRONG_CODE", left > 0 ? `Incorrect code. ${left} tries left.` : "Too many wrong codes. Please ask for a new code.");
  }
  if (consume) await setSetting(key, { ...row, hash: "", attempts: 0 });
  return row.email;
}

/** Checks a code without using it up (for a "Next" step before the final action). */
export const peekCode = (playerId: string, purpose: Purpose, code: string) => checkCode(playerId, purpose, code.trim(), undefined, false);

export async function startBind(playerId: string, rawEmail: string) {
  const email = normEmail(rawEmail);
  if (!isEmail(email)) throw new EmailError("BAD_EMAIL", "Please enter a valid email address.");
  if (await boundEmailOf(playerId)) throw new EmailError("ALREADY_BOUND", "An email is already bound to this account.");
  if (await emailTakenByOther(email, playerId)) throw new EmailError("EMAIL_TAKEN", "This email is already bound to another account.");
  return issueCode(playerId, email, "bind");
}

export async function finishBind(playerId: string, rawEmail: string, code: string) {
  const email = normEmail(rawEmail);
  if (await boundEmailOf(playerId)) throw new EmailError("ALREADY_BOUND", "An email is already bound to this account.");
  await checkCode(playerId, "bind", code.trim(), email);
  if (await emailTakenByOther(email, playerId)) throw new EmailError("EMAIL_TAKEN", "This email is already bound to another account.");
  await setSetting(`email_bind:${playerId}`, { email, bound_at: new Date().toISOString() });
  await deleteSetting(`email_code:${playerId}:bind`);
  return email;
}

/** Password reset after the emailed code is checked. Uses the player's own session. */
export async function resetPasswordWithCode(token: string, playerId: string, code: string, newPw: string) {
  if (newPw.length < 6) throw new EmailError("WEAK_PASSWORD", "Password must be at least 6 characters.");
  const bound = await boundEmailOf(playerId);
  if (!bound) throw new EmailError("NO_EMAIL", "No email is bound to this account.");
  await checkCode(playerId, "password", code.trim(), bound);
  const { data, error } = await db().rpc("player_reset_password", { p_token: token, p_new: newPw });
  if (error || !data?.ok) throw new EmailError("RESET_FAILED", "Could not update the password. Please try again.");
  await deleteSetting(`email_code:${playerId}:password`);
}
