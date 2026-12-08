import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockRpc } = vi.hoisted(() => ({ mockRpc: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: mockRpc },
}));

import { adminAdjustBalance, adminCheckPin, adminDecideDeposit, adminDecideWithdrawal, setAdminToken } from "@/lib/server-wallet";

describe("admin action PIN boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    setAdminToken("verified-admin-session");
    mockRpc.mockResolvedValue({ data: { ok: true }, error: null });
  });

  it("approves and rejects deposits and withdrawals without sending a PIN", async () => {
    await adminDecideDeposit("dep-42", true);
    await adminDecideDeposit("dep-43", false, "Payment not verified");
    await adminDecideWithdrawal("wd-15", true);
    await adminDecideWithdrawal("wd-16", false, "Account mismatch", 250);

    expect(mockRpc).toHaveBeenNthCalledWith(1, "admin_decide_deposit_no_pin", {
      p_token: "verified-admin-session",
      p_id: "dep-42",
      p_approve: true,
      p_reason: "",
    });
    expect(mockRpc).toHaveBeenNthCalledWith(2, "admin_decide_deposit_no_pin", {
      p_token: "verified-admin-session",
      p_id: "dep-43",
      p_approve: false,
      p_reason: "Payment not verified",
    });
    expect(mockRpc).toHaveBeenNthCalledWith(3, "admin_decide_withdrawal_no_pin", {
      p_token: "verified-admin-session",
      p_id: "wd-15",
      p_approve: true,
      p_reason: "",
      p_wager: 0,
    });
    expect(mockRpc).toHaveBeenNthCalledWith(4, "admin_decide_withdrawal_no_pin", {
      p_token: "verified-admin-session",
      p_id: "wd-16",
      p_approve: false,
      p_reason: "Account mismatch",
      p_wager: 250,
    });
  });

  it("continues sending the PIN for balance adjustments and QR edits", async () => {
    await adminAdjustBalance("198420", "03000000000", 500, "Manual credit");
    await adminCheckPin("198420");

    expect(mockRpc).toHaveBeenNthCalledWith(1, "admin_adjust_balance", {
      p_token: "verified-admin-session",
      p_pin: "198420",
      p_phone: "03000000000",
      p_delta: 500,
      p_reason: "Manual credit",
    });
    expect(mockRpc).toHaveBeenNthCalledWith(2, "admin_check_pin", {
      p_token: "verified-admin-session",
      p_pin: "198420",
    });
  });
});