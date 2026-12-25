import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { getPaymentMaintLive } from "@/lib/payment-maint.functions";

// One maintenance switch, turned on from Admin > Settings.
// When it is on, Deposit, Withdraw, Deposit history and Withdrawal history
// all show only "SERVICE WILL BE AVAILABLE SOON".
// Saved in site_settings under this key. deposit / withdraw are saved too
// (same value) so the database keeps blocking new deposits and withdrawals.
export const PAYMENT_MAINT_KEY = "winzo_admin_payment_maintenance";

export const MAINT_TEXT = "SERVICE WILL BE AVAILABLE SOON";

export type PaymentMaint = { enabled: boolean; deposit: boolean; withdraw: boolean; message: string };

const DEFAULT: PaymentMaint = { enabled: false, deposit: false, withdraw: false, message: "" };

const norm = (v: any): PaymentMaint => {
  const on = typeof v?.enabled === "boolean" ? v.enabled : !!(v?.deposit || v?.withdraw);
  return { enabled: on, deposit: on, withdraw: on, message: "" };
};

export function readPaymentMaint(): PaymentMaint {
  try {
    return norm(JSON.parse(localStorage.getItem(PAYMENT_MAINT_KEY) || "null"));
  } catch {
    return DEFAULT;
  }
}

/** Reads the latest switch from the server and caches it. */
export async function fetchPaymentMaint(): Promise<PaymentMaint> {
  try {
    // players can't read this setting directly (it is private), so ask the server
    const r = await getPaymentMaintLive();
    if (r.ok) {
      const v = norm(r);
      localStorage.setItem(PAYMENT_MAINT_KEY, JSON.stringify(v));
      window.dispatchEvent(new Event("winzo-payment-maint"));
      return v;
    }
  } catch {}
  return readPaymentMaint();
}

/** Current maintenance state. Checks the server on start, every 15 s, when the tab is shown again, and each time `recheck` changes (e.g. when a page opens). */
export function usePaymentMaint(recheck?: unknown): PaymentMaint {
  const [m, setM] = useState<PaymentMaint>(DEFAULT);
  useEffect(() => {
    const sync = () => setM(readPaymentMaint());
    sync();
    const t = setInterval(fetchPaymentMaint, 15000);
    const onShow = () => { if (document.visibilityState === "visible") fetchPaymentMaint(); };
    window.addEventListener("winzo-payment-maint", sync);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(t);
      window.removeEventListener("winzo-payment-maint", sync);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, []);
  useEffect(() => { fetchPaymentMaint(); }, [recheck]);
  return m;
}

/** Full-screen notice shown instead of Deposit, Withdraw and both history pages: only the text, plus a small back arrow. */
export function MaintenancePage({ onClose }: { title?: string; message?: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[300] flex justify-center bg-[#1A1918]">
      <div className="relative w-full max-w-md h-full flex items-center justify-center bg-[#1A1918] px-6">
        <button onClick={onClose} aria-label="Back" className="absolute left-[13px] top-0 h-[49px] w-8 flex items-center text-[#F5F3F0]">
          <svg viewBox="0 0 24 24" className="w-[19px] h-[19px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div className="text-center text-[#F5F3F0] text-[20px] font-bold tracking-wide leading-snug">{MAINT_TEXT}</div>
      </div>
    </div>
  );
}

/** Admin > Settings block: one maintenance switch for deposit, withdrawal and both history pages. */
export function PaymentMaintenanceSettings() {
  const [m, setM] = useState<PaymentMaint>(DEFAULT);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => { fetchPaymentMaint().then(setM); }, []);

  const save = async (on: boolean) => {
    const prev = m;
    const next: PaymentMaint = { enabled: on, deposit: on, withdraw: on, message: "" };
    setM(next);
    setSaving(true);
    setNote("");
    const { error } = await (supabase as any).rpc("update_site_setting", { p_key: PAYMENT_MAINT_KEY, p_value: next, p_pin: "19102010" });
    setSaving(false);
    if (error) { setM(prev); setNote("Not saved: " + error.message); return; }
    localStorage.setItem(PAYMENT_MAINT_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("winzo-payment-maint"));
    setNote(on ? "Maintenance is ON. Players see it within 15 seconds." : "Maintenance is OFF.");
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between p-3.5 bg-[#17223b] rounded-xl border border-[#263047]">
        <div>
          <div className="text-sm font-semibold text-white">Maintenance</div>
          <div className="text-xs text-[#8290aa]">Deposit, Withdraw, Deposit history and Withdrawal history show only "{MAINT_TEXT}".</div>
        </div>
        <Switch checked={m.enabled} disabled={saving} onCheckedChange={(v) => save(v)} />
      </div>
      {note && <div className="text-[11px] text-[#8290aa] px-1">{note}</div>}
    </div>
  );
}
