import { useEffect, useState } from "react";
// ------------------------------------------------------------------ //
// CUSTOMER SUPPORT STORE (tickets + live chat)                       //
// Shared by the player Support Center and Admin > Live Support.      //
// ------------------------------------------------------------------ //
// NOTE: like the rest of this app, data is saved in this browser
// (localStorage). The admin only sees tickets/chats created in the same
// browser. To make it work across phones, move these functions to a
// real backend (e.g. Lovable Cloud) - the screens can stay the same.

export type TicketType = "deposit" | "withdraw" | "password";
export type TicketStatus = "Pending" | "Processing" | "Completed" | "Rejected";

export type SupportTicket = {
  id: string; // work order number
  type: TicketType;
  phone: string;
  uid: string;
  orderNo?: string; // deposit / withdrawal order number
  amount?: number;
  screenshot?: string; // data URL
  note?: string; // details from the player
  status: TicketStatus;
  adminReply?: string;
  createdAt: string;
  updatedAt: string;
};

export type ChatMessage = {
  id: string;
  from: "user" | "admin";
  text?: string;
  image?: string; // data URL
  time: string;
};

export type ChatThread = {
  phone: string;
  uid: string;
  nickname?: string;
  messages: ChatMessage[];
  unreadAdmin: number; // messages admin hasn't read
  unreadUser: number; // messages player hasn't read
  updatedAt: string;
};

export const TICKETS_KEY = "winzo_support_tickets";
export const CHATS_KEY = "winzo_support_chats";
export const SUPPORT_EVENT = "winzo-support-change";

export const TICKET_LABEL: Record<TicketType, string> = {
  deposit: "Deposit not received",
  withdraw: "Withdrawal problem",
  password: "Change login password",
};

export const STATUS_COLOR: Record<TicketStatus, string> = {
  Pending: "#FFA43A",
  Processing: "#3F8CFF",
  Completed: "#17B15E",
  Rejected: "#F2554F",
};

export const stamp = (d = new Date()) => {
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    alert("Storage is full. Please delete old chats or tickets in Admin > Live Support.");
    throw new Error("storage full");
  }
  window.dispatchEvent(new Event(SUPPORT_EVENT));
};

// ---------- tickets ----------
export const getTickets = (): SupportTicket[] => read<SupportTicket[]>(TICKETS_KEY, []);
export const getUserTickets = (phone: string) => getTickets().filter((t) => t.phone === phone);

export function createTicket(t: Omit<SupportTicket, "id" | "status" | "createdAt" | "updatedAt">): SupportTicket {
  const now = stamp();
  const ticket: SupportTicket = {
    ...t,
    id: `WO${Date.now().toString().slice(-10)}${Math.floor(Math.random() * 90 + 10)}`,
    status: "Pending",
    createdAt: now,
    updatedAt: now,
  };
  write(TICKETS_KEY, [ticket, ...getTickets()]);
  return ticket;
}

export function updateTicket(id: string, patch: Partial<SupportTicket>) {
  write(TICKETS_KEY, getTickets().map((t) => (t.id === id ? { ...t, ...patch, updatedAt: stamp() } : t)));
}

export function deleteTicket(id: string) {
  write(TICKETS_KEY, getTickets().filter((t) => t.id !== id));
}

// One open voucher per deposit order
export const hasOpenDepositTicket = (orderNo: string) =>
  getTickets().some((t) => t.type === "deposit" && t.orderNo === orderNo && (t.status === "Pending" || t.status === "Processing"));

// ---------- chat ----------
export const getChats = (): ChatThread[] => read<ChatThread[]>(CHATS_KEY, []).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
export const getChat = (phone: string) => getChats().find((c) => c.phone === phone) || null;

export function sendChat(phone: string, from: "user" | "admin", msg: { text?: string; image?: string }, who?: { uid?: string; nickname?: string }) {
  const chats = read<ChatThread[]>(CHATS_KEY, []);
  const now = stamp();
  const m: ChatMessage = { id: `${Date.now()}${Math.random().toString(36).slice(2, 6)}`, from, time: now, ...msg };
  let thread: ChatThread | undefined = chats.find((c) => c.phone === phone);
  if (!thread) {
    const fresh: ChatThread = { phone, uid: who?.uid || "", messages: [], unreadAdmin: 0, unreadUser: 0, updatedAt: now };
    if (who?.nickname) fresh.nickname = who.nickname;
    chats.push(fresh);
    thread = fresh;
  }
  if (who?.uid) thread.uid = who.uid;
  if (who?.nickname) thread.nickname = who.nickname;
  thread.messages.push(m);
  thread.updatedAt = now;
  if (from === "user") thread.unreadAdmin += 1;
  else thread.unreadUser += 1;
  write(CHATS_KEY, chats);
}

export function markChatRead(phone: string, by: "user" | "admin") {
  const chats = read<ChatThread[]>(CHATS_KEY, []);
  const t = chats.find((c) => c.phone === phone);
  if (!t) return;
  if (by === "admin" && t.unreadAdmin === 0) return;
  if (by === "user" && t.unreadUser === 0) return;
  if (by === "admin") t.unreadAdmin = 0;
  else t.unreadUser = 0;
  write(CHATS_KEY, chats);
}

export function deleteChat(phone: string) {
  write(CHATS_KEY, read<ChatThread[]>(CHATS_KEY, []).filter((c) => c.phone !== phone));
}

// Re-render when support data changes (this tab, other tabs, or every 3s)
export function useSupportData<T>(getter: () => T): T {
  const [val, setVal] = useState<T>(getter);
  useEffect(() => {
    const refresh = () => setVal(getter());
    refresh();
    window.addEventListener(SUPPORT_EVENT, refresh);
    window.addEventListener("storage", refresh);
    const t = setInterval(refresh, 3000);
    return () => {
      window.removeEventListener(SUPPORT_EVENT, refresh);
      window.removeEventListener("storage", refresh);
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return val;
}

// Shrinks a photo so it fits in storage
export function imageToDataUrl(file: File, maxW = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("Please choose an image"));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not read image"));
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.7));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
