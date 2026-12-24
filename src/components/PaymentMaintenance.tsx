import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { getPaymentMaintLive } from "@/lib/payment-maint.functions";

// Deposit / withdrawal maintenance, switched on from Admin > Settings.
// Saved in site_settings under this key. The database also blocks new
// deposits and withdrawals while it is on (see the SQL for this feature).
export const PAYMENT_MAINT_KEY = "winzo_admin_payment_maintenance";

export type PaymentMaint = { deposit: boolean; withdraw: boolean; message: string };

export const DEFAULT_MAINT_MESSAGE =
  "The website is under maintenance. This service is temporarily unavailable. It will be available again after the maintenance is finished. Your balance is safe. Thank you for your patience.";

const DEFAULT: PaymentMaint = { deposit: false, withdraw: false, message: "" };

const norm = (v: any): PaymentMaint => ({
  deposit: !!v?.deposit,
  withdraw: !!v?.withdraw,
  message: typeof v?.message === "string" ? v.message : "",
});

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

/** Full-screen notice shown instead of the Deposit or Withdraw page. */
export function MaintenancePage({ title, message, onClose }: { title: string; message?: string; onClose: () => void }) {
  const text = (message || "").trim() || DEFAULT_MAINT_MESSAGE;
  return (
    <div className="fixed inset-0 z-[300] flex justify-center bg-[#1A1918]">
      <div className="relative w-full max-w-md h-full overflow-y-auto bg-[#1A1918]">
        <div className="sticky top-0 z-10 h-[49px] flex items-center justify-center bg-[#222121]">
          <button onClick={onClose} aria-label="Back" className="absolute left-[13px] top-0 h-[49px] w-8 flex items-center text-[#F5F3F0]">
            <svg viewBox="0 0 24 24" className="w-[19px] h-[19px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <div className="text-[#F5F3F0] text-[19px] leading-none">{title}</div>
        </div>

        <div className="px-[26px] pt-[70px] text-center">
          <div className="mx-auto w-[78px] h-[78px] rounded-full flex items-center justify-center" style={{ background: "rgba(240,150,14,0.12)" }}>
            <svg viewBox="0 0 24 24" className="w-[40px] h-[40px]" fill="none" stroke="#F5B73B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z" />
            </svg>
          </div>
          <div className="mt-[22px] text-[#F5F3F0] text-[18px] font-semibold">{title} is under maintenance</div>
          <p className="mt-[12px] text-[#A8A5A1] text-[14px] leading-[22px] whitespace-pre-line">{text}</p>
          <button
            onClick={onClose}
            className="mt-[34px] mx-auto flex items-center justify-center w-[78.75%] h-[45px] rounded-full text-white text-[15px] font-semibold active:opacity-80"
            style={{ background: "linear-gradient(90deg,#F0960E 0%,#F5B73B 100%)" }}
          >
            Back
          </button>
        </div>
      </div>
    </div>
  );
}

/** Admin > Settings block: deposit and withdrawal maintenance switches with the message players see. */
export function PaymentMaintenanceSettings() {
  const [m, setM] = useState<PaymentMaint>(DEFAULT);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => { fetchPaymentMaint().then(setM); }, []);

  const save = async (next: PaymentMaint) => {
    setM(next);
    setSaving(true);
    setNote("");
    const { error } = await (supabase as any).rpc("update_site_setting", { p_key: PAYMENT_MAINT_KEY, p_value: next, p_pin: "19102010" });
    setSaving(false);
    if (error) { setNote("Not saved: " + error.message); return; }
    localStorage.setItem(PAYMENT_MAINT_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("winzo-payment-maint"));
    setNote("Saved. Players see it within 15 seconds and every time they open Deposit or Withdraw.");
  };

  const row = "flex items-center justify-between p-3.5 bg-[#17223b] rounded-xl border border-[#263047]";
  return (
    <div className="space-y-3">
      <div className={row}>
        <div>
          <div className="text-sm font-semibold text-white">Deposit Maintenance</div>
          <div className="text-xs text-[#8290aa]">Players can't deposit. The Deposit page shows the maintenance notice.</div>
        </div>
        <Switch checked={m.deposit} disabled={saving} onCheckedChange={(v) => save({ ...m, deposit: v })} />
      </div>
      <div className={row}>
        <div>
          <div className="text-sm font-semibold text-white">Withdrawal Maintenance</div>
          <div className="text-xs text-[#8290aa]">Players can't withdraw. The Withdraw page shows the maintenance notice.</div>
        </div>
        <Switch checked={m.withdraw} disabled={saving} onCheckedChange={(v) => save({ ...m, withdraw: v })} />
      </div>
      <div className="p-3.5 bg-[#17223b] rounded-xl border border-[#263047] space-y-2">
        <div className="text-sm font-semibold text-white">Maintenance message</div>
        <textarea
          value={m.message}
          onChange={(e) => setM({ ...m, message: e.target.value })}
          placeholder={DEFAULT_MAINT_MESSAGE}
          rows={4}
          className="w-full rounded-lg bg-[#0f1729] border border-[#263047] p-2.5 text-xs text-white placeholder:text-[#5d6a84] outline-none"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] text-[#8290aa]">{note || "Leave empty to use the default message."}</div>
          <button
            onClick={() => save(m)}
            disabled={saving}
            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save message"}
          </button>
        </div>
      </div>
    </div>
  );
}
