// Server-only: admin memo notes for players (nickname + base tag).
// Kept in public.site_settings under a private key that only the server reads.
// Never import this file in browser code.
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

/** Throws unless the token belongs to a live admin session. */
export async function requireAdmin(token: string) {
  if (!token) throw new NotesError("SESSION_EXPIRED", "Please log in to the admin panel again.");
  // 1) Same check the Agents list uses: only a live admin session gets ok:true back.
  try {
    const { data, error } = await db().rpc("admin_agents", { p_token: token });
    if (!error && data && data.ok === true) return;
  } catch {}
  // 2) Fallback: the PIN check. An empty PIN is never right, so these answers
  //    only come back for a real admin session.
  try {
    const { data, error } = await db().rpc("admin_check_pin", { p_token: token, p_pin: "" });
    const e = data?.error;
    if (!error && (e === "PIN_REQUIRED" || e === "PIN_LOCKED" || e === "PIN_NOT_SET" || e === "WRONG_PIN")) return;
  } catch {}
  throw new NotesError("NOT_ADMIN", "Admin session expired. Please log out and log in to the admin panel again.");
}

export async function readNotes(): Promise<MemberNotes> {
  const { data, error } = await db().from("site_settings").select("value").eq("key", KEY).maybeSingle();
  if (error) throw new NotesError("SERVER", "Could not load member notes.");
  const v = data?.value;
  return v && typeof v === "object" && !Array.isArray(v) ? (v as MemberNotes) : {};
}

export async function writeNote(uid: string, note: MemberNote): Promise<MemberNotes> {
  const all = await readNotes();
  const nick = (note.nick || "").trim().slice(0, 40);
  const base = note.base === "active" || note.base === "deposit" ? note.base : undefined;
  if (!nick && !base) delete all[uid];
  else all[uid] = { ...(nick ? { nick } : {}), ...(base ? { base } : {}) };
  const { error } = await db()
    .from("site_settings")
    .upsert({ key: KEY, value: all, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new NotesError("SERVER", "Could not save. Please try again.");
  return all;
}
