// Browser-callable server functions for real email codes (bind email, change password).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

type Out = { ok: true; email?: string; masked?: string; wait?: number } | { ok: false; error: string; message: string };

async function run(fn: () => Promise<Omit<Extract<Out, { ok: true }>, "ok">>): Promise<Out> {
  const { EmailError } = await import("./email.server");
  try {
    return { ok: true, ...(await fn()) };
  } catch (e) {
    if (e instanceof EmailError) return { ok: false, error: e.code, message: e.message };
    console.error("[email]", e);
    return { ok: false, error: "SERVER", message: "Something went wrong. Please try again." };
  }
}

const tokenOnly = z.object({ token: z.string().min(1).max(500) });

/** The email bound to the logged-in account ("" when none). */
export const getEmailStatus = createServerFn({ method: "POST" })
  .inputValidator(tokenOnly)
  .handler(({ data }) =>
    run(async () => {
      const s = await import("./email.server");
      const p = await s.playerFromToken(data.token);
      const email = await s.boundEmailOf(p.id);
      return { email, masked: email ? s.maskEmail(email) : "" };
    }),
  );

export const sendBindCode = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token: z.string().min(1).max(500), email: z.string().max(200) }))
  .handler(({ data }) =>
    run(async () => {
      const s = await import("./email.server");
      const p = await s.playerFromToken(data.token);
      const wait = await s.startBind(p.id, data.email);
      return { wait, masked: s.maskEmail(s.normEmail(data.email)) };
    }),
  );

export const confirmBindEmail = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token: z.string().min(1).max(500), email: z.string().max(200), code: z.string().max(10) }))
  .handler(({ data }) =>
    run(async () => {
      const s = await import("./email.server");
      const p = await s.playerFromToken(data.token);
      const email = await s.finishBind(p.id, data.email, data.code);
      return { email, masked: s.maskEmail(email) };
    }),
  );

export const sendPasswordCode = createServerFn({ method: "POST" })
  .inputValidator(tokenOnly)
  .handler(({ data }) =>
    run(async () => {
      const s = await import("./email.server");
      const p = await s.playerFromToken(data.token);
      const email = await s.boundEmailOf(p.id);
      if (!email) throw new s.EmailError("NO_EMAIL", "No email is bound to this account.");
      const wait = await s.issueCode(p.id, email, "password");
      return { wait, masked: s.maskEmail(email) };
    }),
  );

/** Checks the code only (moves the user to the new-password step). The code stays valid until it is used. */
export const checkPasswordCode = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token: z.string().min(1).max(500), code: z.string().max(10) }))
  .handler(({ data }) =>
    run(async () => {
      const s = await import("./email.server");
      const p = await s.playerFromToken(data.token);
      const bound = await s.boundEmailOf(p.id);
      if (!bound) throw new s.EmailError("NO_EMAIL", "No email is bound to this account.");
      const email = await s.peekCode(p.id, "password", data.code);
      return { masked: s.maskEmail(email) };
    }),
  );

export const resetPasswordByEmail = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token: z.string().min(1).max(500), code: z.string().max(10), password: z.string().min(1).max(100) }))
  .handler(({ data }) =>
    run(async () => {
      const s = await import("./email.server");
      const p = await s.playerFromToken(data.token);
      await s.resetPasswordWithCode(data.token, p.id, data.code, data.password);
      return {};
    }),
  );
