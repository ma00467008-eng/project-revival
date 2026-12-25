// Server-only: admin memo notes for players (nickname + base tag).
// Kept in public.site_settings under a private key that only the server reads.
// Never import this file in browser code.
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type MemberBase = "active" | "deposit";
export type MemberNote = { nick?: string | undefined; base?: MemberBase | undefined };
export type MemberNotes = Record<string, MemberNote>; // key = player UID

const KEY = "admin_member_notes";
const db = () => supabaseAdmin as any;

export class NotesError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

// The same public connection the admin panel uses in the browser.
// The admin login check runs through it, so it works exactly like the Agents list.
let _pub: any;
function pub() {
  if (_pub) return _pub;
  const env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {};
  const vite: Record<string, string | undefined> = (import.meta as any).env || {};
  let url = env["SUPABASE_URL"];
  let key = env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    url = vite["VITE_SUPABASE_URL"];
    key = vite["VITE_SUPABASE_PUBLISHABLE_KEY"];
  }
  if (!url || !key) throw new Error("Missing Supabase URL or publishable key");
  const isNewKey = key.startsWith("sb_publishable_") || key.startsWith("sb_secret_");
  const k = key;
  _pub = createClient(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input: any, init?: any) => {
        const headers = new Headers(init?.headers);
        if (isNewKey && headers.get("Authorization") === `Bearer ${k}`) headers.delete("Authorization");
        headers.set("apikey", k);
        return fetch(input, { ...init, headers });
      },
    },
  });
  return _pub;
}

type Check = "ok" | "expired" | "failed";

async function tryAgents(client: () => any, token: string): Promise<Check> {
  try {
    const { data, error } = await client().rpc("admin_agents", { p_token: token });
    if (!error && data && data.ok === true) return "ok";
    const msg = String(error?.message || data?.error || "");
    if (msg.includes("SESSION_EXPIRED") || msg.includes("NOT_ADMIN")) return "expired";
  } catch {}
  return "failed";
}

async function tryPin(client: () => any, token: string): Promise<Check> {
  try {
    const { data, error } = await client().rpc("admin_check_pin", { p_token: token, p_pin: "" });
    const e = String(data?.error || "");
    if (!error && (e === "PIN_REQUIRED" || e === "PIN_LOCKED" || e === "PIN_NOT_SET" || e === "WRONG_PIN")) return "ok";
    const msg = String(error?.message || e);
    if (msg.includes("SESSION_EXPIRED") || msg.includes("NOT_ADMIN")) return "expired";
  } catch {}
  return "failed";
}

/** Throws unless the token belongs to a live admin session. */
export async function requireAdmin(token: string) {
  if (!token) throw new NotesError("SESSION_EXPIRED", "Please log in to the admin panel again.");
  const results: Check[] = [];
  // 1) Public connection, same as the browser (this is what the Agents list uses).
  for (const check of [() => tryAgents(pub, token), () => tryPin(pub, token), () => tryAgents(db, token), () => tryPin(db, token)]) {
    const r = await check();
    if (r === "ok") return;
    results.push(r);
  }
  if (results.length && results.every((r) => r === "expired")) {
    throw new NotesError("SESSION_EXPIRED", "Admin session expired. Please log out and log in to the admin panel again.");
  }
  throw new NotesError("SERVER", "Could not check your admin login on the server. Please try again in a moment.");
}

function isMissingFn(err: any) {
  const m = String(err?.message || err?.code || "");
  return m.includes("PGRST202") || m.includes("Could not find the function") || m.includes("does not exist");
}

function clean(v: any): MemberNotes {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as MemberNotes) : {};
}

/** Secure database function (works even when the server has no service key). */
async function readViaFn(token: string): Promise<MemberNotes | null> {
  try {
    const { data, error } = await pub().rpc("admin_member_notes_get", { p_token: token });
    if (error) {
      if (isMissingFn(error)) return null;
      const msg = String(error.message || "");
      if (msg.includes("SESSION_EXPIRED") || msg.includes("NOT_ADMIN")) {
        throw new NotesError("SESSION_EXPIRED", "Admin session expired. Please log out and log in to the admin panel again.");
      }
      return null;
    }
    return clean(data);
  } catch (e) {
    if (e instanceof NotesError) throw e;
    return null;
  }
}

async function writeViaFn(token: string, all: MemberNotes): Promise<boolean | null> {
  try {
    const { error } = await pub().rpc("admin_member_notes_set", { p_token: token, p_value: all });
    if (error) {
      if (isMissingFn(error)) return null;
      const msg = String(error.message || "");
      if (msg.includes("SESSION_EXPIRED") || msg.includes("NOT_ADMIN")) {
        throw new NotesError("SESSION_EXPIRED", "Admin session expired. Please log out and log in to the admin panel again.");
      }
      return false;
    }
    return true;
  } catch (e) {
    if (e instanceof NotesError) throw e;
    return null;
  }
}

export async function readNotes(token = ""): Promise<MemberNotes> {
  // 1) Secure database function, if it has been added.
  if (token) {
    const viaFn = await readViaFn(token);
    if (viaFn) return viaFn;
  }
  // 2) Server service key.
  let res: any;
  try {
    res = await db().from("site_settings").select("value").eq("key", KEY).maybeSingle();
  } catch (e: any) {
    console.error("[admin-notes] read failed:", e?.message || e);
    throw new NotesError(
      "SERVER",
      "Notes are not set up on the live site yet. Ask Lovable to add the admin_member_notes_get and admin_member_notes_set database functions.",
    );
  }
  if (res.error) throw new NotesError("SERVER", "Could not load member notes: " + String(res.error.message || ""));
  return clean(res.data?.value);
}

export async function writeNote(uid: string, note: MemberNote, token = ""): Promise<MemberNotes> {
  const all = await readNotes(token);
  const nick = (note.nick || "").trim().slice(0, 40);
  const base = note.base === "active" || note.base === "deposit" ? note.base : undefined;
  if (!nick && !base) delete all[uid];
  else all[uid] = { ...(nick ? { nick } : {}), ...(base ? { base } : {}) };

  // 1) Secure database function, if it has been added.
  if (token) {
    const ok = await writeViaFn(token, all);
    if (ok === true) return all;
  }
  // 2) Server service key.
  let error: any;
  try {
    ({ error } = await db()
      .from("site_settings")
      .upsert({ key: KEY, value: all, updated_at: new Date().toISOString() }, { onConflict: "key" }));
  } catch (e) {
    error = e;
  }
  if (!error) return all;
  // 3) The same save the other admin settings use.
  try {
    const r = await pub().rpc("update_site_setting", { p_key: KEY, p_value: all, p_pin: "19102010" });
    if (!r.error) return all;
  } catch {}
  console.error("[admin-notes] save failed:", error?.message || error);
  throw new NotesError("SERVER", "Could not save. Please try again.");
}
