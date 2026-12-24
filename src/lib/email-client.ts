// Browser helpers for the real email code system (see email.functions.ts).
import { useEffect, useState } from "react";
import { getToken } from "@/lib/server-wallet";
import {
  getEmailStatus, sendBindCode, confirmBindEmail, sendPasswordCode, checkPasswordCode, resetPasswordByEmail,
} from "@/lib/email.functions";

export type EmailResult = { ok: true; email?: string; masked?: string; wait?: number } | { ok: false; error: string; message: string };

async function call(fn: () => Promise<EmailResult>): Promise<EmailResult> {
  try {
    return await fn();
  } catch {
    return { ok: false, error: "NETWORK", message: "Network error. Please check your internet and try again." };
  }
}
const tok = () => getToken() || "";

export const emailStatus = () => call(() => getEmailStatus({ data: { token: tok() } }) as Promise<EmailResult>);
export const requestBindCode = (email: string) => call(() => sendBindCode({ data: { token: tok(), email } }) as Promise<EmailResult>);
export const bindEmailWithCode = (email: string, code: string) => call(() => confirmBindEmail({ data: { token: tok(), email, code } }) as Promise<EmailResult>);
export const requestPasswordCode = () => call(() => sendPasswordCode({ data: { token: tok() } }) as Promise<EmailResult>);
export const verifyPasswordCode = (code: string) => call(() => checkPasswordCode({ data: { token: tok(), code } }) as Promise<EmailResult>);
export const resetPasswordWithCode = (code: string, password: string) => call(() => resetPasswordByEmail({ data: { token: tok(), code, password } }) as Promise<EmailResult>);

/** Resend countdown + busy flag shared by every code form. */
export function useCodeTimer() {
  const [left, setLeft] = useState(0);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  /** Runs a send request; starts the countdown when it worked. Returns the error text or null. */
  const send = async (req: () => Promise<EmailResult>): Promise<{ error: string | null; masked?: string | undefined }> => {
    if (busy || left > 0) return { error: null };
    setBusy(true);
    const r = await req();
    setBusy(false);
    if (!r.ok) {
      const m = /wait (\d+)s/.exec(r.message);
      if (m) setLeft(Number(m[1]));
      return { error: r.message };
    }
    setSent(true);
    setLeft(r.wait ?? 60);
    return { error: null, masked: r.masked };
  };
  const reset = () => { setLeft(0); setSent(false); };
  return { left, sent, busy, setBusy, send, reset };
}

export const CODE_VALID_MINUTES = 10;
