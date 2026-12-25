// Deposit / withdrawal maintenance switch, read on the server.
// The setting lives in a private site_settings row that browsers can't read
// directly, so players get it through this function instead.
import { createServerFn } from "@tanstack/react-start";

const KEY = "winzo_admin_payment_maintenance";

export const getPaymentMaintLive = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as any).from("site_settings").select("value").eq("key", KEY).maybeSingle();
    if (error) return { ok: false as const };
    const v = data?.value || {};
    // One switch now: "enabled". Older saves only had deposit / withdraw.
    const on = typeof v.enabled === "boolean" ? v.enabled : !!(v.deposit || v.withdraw);
    return {
      ok: true as const,
      enabled: on,
      deposit: on,
      withdraw: on,
      message: "",
    };
  } catch {
    return { ok: false as const };
  }
});
