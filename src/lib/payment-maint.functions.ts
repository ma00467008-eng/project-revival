// Deposit / withdrawal maintenance switch, read on the server.
// Tries the server service key first, then the public connection
// (works once winzo_admin_payment_maintenance is in the public read list).
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

const KEY = "winzo_admin_payment_maintenance";

function shape(v: any) {
  v = v || {};
  // One switch now: "enabled". Older saves only had deposit / withdraw.
  const on = typeof v.enabled === "boolean" ? v.enabled : !!(v.deposit || v.withdraw);
  return { ok: true as const, enabled: on, deposit: on, withdraw: on, message: "" };
}

async function readPublic(): Promise<any | undefined> {
  const env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {};
  const vite: Record<string, string | undefined> = (import.meta as any).env || {};
  const url = env["SUPABASE_URL"] || vite["VITE_SUPABASE_URL"];
  const key = env["SUPABASE_PUBLISHABLE_KEY"] || vite["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return undefined;
  const isNewKey = key.startsWith("sb_publishable_") || key.startsWith("sb_secret_");
  const client = createClient(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input: any, init?: any) => {
        const headers = new Headers(init?.headers);
        if (isNewKey && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const { data, error } = await (client as any).from("site_settings").select("value").eq("key", KEY).maybeSingle();
  if (error || !data) return undefined;
  return data.value;
}

export const getPaymentMaintLive = createServerFn({ method: "GET" }).handler(async () => {
  // 1) Server service key.
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as any).from("site_settings").select("value").eq("key", KEY).maybeSingle();
    if (!error) return shape(data?.value);
  } catch {}
  // 2) Public connection.
  try {
    const v = await readPublic();
    if (v !== undefined) return shape(v);
  } catch {}
  return { ok: false as const };
});
