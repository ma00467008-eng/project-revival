import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { rpc, getToken, getAdminToken, poll, errorText } from "@/lib/server-wallet";

// ------------------------------------------------------------------ //
// CUSTOMER SUPPORT (server)                                          //
// Work orders and live chat live in the database (support-system.sql) //
// so the admin sees every player's tickets on any device, and a       //
// player's open chat is still there after closing the app.            //
// ------------------------------------------------------------------ //

export type TicketCategory = "deposit" | "withdraw" | "password" | "general";
export type TicketStatus = "Pending" | "Processing" | "Completed" | "Rejected";

export type PlayerTicket = {
  id: string; category: TicketCategory; order_no: string; amount: number; trx_id: string;
  status: TicketStatus; admin_reply: string; created_at: string; updated_at: string;
};

export type AdminTicket = PlayerTicket & {
  kind: "form" | "chat"; phone: string; uid: string;
  screenshot_url: string; video_url: string; statement_url: string; note: string;
  unread: number; messages: number; last: string | null;
};

export type ChatMessage = { id: number; from: "user" | "admin"; text: string; image: string; time: string };
export type PlayerChat = { ticket: { id: string; category: TicketCategory; status: TicketStatus } | null; items: ChatMessage[] };
export type AgentLine = { name: string; sub: string; link: string };

export const CATEGORY_LABEL: Record<TicketCategory, string> = {
  deposit: "Deposit not received",
  withdraw: "Withdrawal not received",
  password: "Password change",
  general: "General",
};

export const STATUS_COLOR: Record<TicketStatus, string> = {
  Pending: "#FFA43A",
  Processing: "#3F8CFF",
  Completed: "#17B15E",
  Rejected: "#F2554F",
};

const EXTRA: Record<string, string> = {
  TICKET_OPEN: "A work order for this order is already being reviewed",
  ORDER_NOT_ELIGIBLE: "This order can't be submitted",
  SCREENSHOT_REQUIRED: "Please upload the payment screenshot",
  VIDEO_REQUIRED: "Please upload the transaction history video",
  STATEMENT_REQUIRED: "Please upload the PDF bank statement",
  BAD_CATEGORY: "Invalid question type",
  EMPTY_MESSAGE: "Please type a message",
  MESSAGE_TOO_LONG: "Message is too long",
  CHAT_FULL: "This chat is full. Please wait for customer service to close it.",
  TICKET_NOT_FOUND: "This ticket was already closed",
  BAD_LINES: "Each line needs a name and a link starting with https://",
};
export const supportError = (code?: string) => (code && EXTRA[code]) || errorText(code);

export const fmtTime = (iso: string) => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

const num = (v: any) => Number(v ?? 0) || 0;

// ---------- uploads (screenshots, videos, PDFs) ----------
export const MAX_UPLOAD_MB = 50;
const BUCKET = "support-uploads";

export async function uploadSupportFile(file: Blob, ext: string): Promise<string> {
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) throw new Error(`File is larger than ${MAX_UPLOAD_MB} MB. Please choose a shorter or smaller file.`);
  const rand = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
  const path = `${new Date().toISOString().slice(0, 10)}/${Date.now()}_${rand}.${ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin"}`;
  const { error } = await (supabase as any).storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (error) throw new Error(/bucket|not found/i.test(String(error.message)) ? "Upload storage isn't set up yet. Please try again later." : "Upload failed. Please check your connection and try again.");
  const { data } = (supabase as any).storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl as string;
}

export const extOf = (f: File) => (f.name.split(".").pop() || "").toLowerCase() || (f.type.split("/")[1] || "bin");

// Shrinks a photo to a JPEG blob
export function compressImage(file: File, maxSide = 1600, quality = 0.8): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("Please choose an image"));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read image"))), "image/jpeg", quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read image")); };
    img.src = url;
  });
}

// Small photo as text, for chat messages (deleted with the chat)
export function imageToDataUrl(file: File, maxSide = 1000, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("Please choose an image"));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read image")); };
    img.src = url;
  });
}

// ---------- player ----------
export async function submitWorkOrder(o: {
  category: "deposit" | "withdraw"; orderNo: string; trx?: string; screenshot?: string; video: string; statement?: string; note?: string;
}) {
  return rpc("player_support_submit", {
    p_token: getToken(), p_category: o.category, p_order_no: o.orderNo, p_trx: o.trx || "",
    p_screenshot: o.screenshot || "", p_video: o.video, p_statement: o.statement || "", p_note: o.note || "",
  });
}

export async function myWorkOrders(): Promise<PlayerTicket[]> {
  const r = await rpc("player_support_list", { p_token: getToken() });
  return r.ok ? ((r.items as PlayerTicket[]) || []).map((t) => ({ ...t, amount: num(t.amount) })) : [];
}

export async function myChat(): Promise<PlayerChat | null> {
  const r = await rpc("player_chat_get", { p_token: getToken() });
  return r.ok ? { ticket: (r['ticket'] as PlayerChat["ticket"]) || null, items: (r.items as ChatMessage[]) || [] } : null;
}

export async function myChatUnread(): Promise<number> {
  const r = await rpc("player_chat_unread", { p_token: getToken() }, true);
  return r.ok ? num(r['unread']) : 0;
}

export const sendMyChat = (text: string, image = "", category: TicketCategory | "" = "") =>
  rpc("player_chat_send", { p_token: getToken(), p_text: text, p_image: image, p_category: category });

// ---------- admin ----------
export async function adminTickets(): Promise<AdminTicket[] | null> {
  const r = await rpc("admin_support_list", { p_token: getAdminToken() });
  return r.ok ? ((r.items as AdminTicket[]) || []).map((t) => ({ ...t, amount: num(t.amount), unread: num(t.unread), messages: num(t.messages) })) : null;
}
export async function adminMessages(id: string): Promise<ChatMessage[] | null> {
  const r = await rpc("admin_support_messages", { p_token: getAdminToken(), p_id: id });
  return r.ok ? (r.items as ChatMessage[]) || [] : null;
}
export const adminSend = (id: string, text: string, image = "") =>
  rpc("admin_support_send", { p_token: getAdminToken(), p_id: id, p_text: text, p_image: image });
export const adminUpdateTicket = (id: string, status: TicketStatus | null, reply: string | null = null, category: TicketCategory | null = null) =>
  rpc("admin_support_update", { p_token: getAdminToken(), p_id: id, p_status: status, p_reply: reply, p_category: category });
export const adminDeleteTicket = (id: string) => rpc("admin_support_delete", { p_token: getAdminToken(), p_id: id });

// ---------- Agent line customer service links ----------
export const DEFAULT_AGENT_LINES: AgentLine[] = [
  { name: "Official Telegram Channel", sub: "@prediction_officials", link: "https://t.me/prediction_officials" },
  { name: "WhatsApp VIP Support", sub: "+92 300 1234567", link: "https://wa.me/923001234567" },
];
export async function loadAgentLines(): Promise<AgentLine[]> {
  try {
    const { data, error } = await (supabase as any).rpc("public_agent_lines");
    if (error || !Array.isArray(data)) return DEFAULT_AGENT_LINES;
    return data as AgentLine[];
  } catch {
    return DEFAULT_AGENT_LINES;
  }
}
export const saveAgentLines = (lines: AgentLine[]) => rpc("admin_set_agent_lines", { p_token: getAdminToken(), p_lines: lines });

export function useAgentLines() {
  const [lines, setLines] = useState<AgentLine[] | null>(null);
  useEffect(() => { let on = true; loadAgentLines().then((l) => on && setLines(l)); return () => { on = false; }; }, []);
  return lines;
}

// Polls fn every ms while mounted (and visible); returns the latest value
export function usePolled<T>(fn: () => Promise<T>, ms: number, deps: unknown[] = []): [T | undefined, () => void] {
  const [val, setVal] = useState<T>();
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let on = true;
    const stop = poll(() => { fnRef.current().then((v) => on && setVal(v)); }, ms);
    return () => { on = false; stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ms, tick, ...deps]);
  return [val, () => setTick((t) => t + 1)];
}
