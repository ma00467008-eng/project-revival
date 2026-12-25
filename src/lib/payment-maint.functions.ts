// Browser-callable server functions for admin member notes (nickname + Active/Deposit Base).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

type Out = { ok: true; notes: Record<string, { nick?: string | undefined; base?: "active" | "deposit" | undefined }> } | { ok: false; error: string; message: string };

async function run(fn: () => Promise<Record<string, { nick?: string | undefined; base?: "active" | "deposit" | undefined }>>): Promise<Out> {
  const { NotesError } = await import("./admin-notes.server");
  try {
    return { ok: true, notes: await fn() };
  } catch (e) {
    if (e instanceof NotesError) return { ok: false, error: e.code, message: e.message };
    console.error("[admin-notes]", e);
    return { ok: false, error: "SERVER", message: "Something went wrong. Please try again." };
  }
}

export const getMemberNotes = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token: z.string().min(1).max(500) }))
  .handler(({ data }) =>
    run(async () => {
      const s = await import("./admin-notes.server");
      await s.requireAdmin(data.token);
      return s.readNotes(data.token);
    }),
  );

export const saveMemberNote = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      token: z.string().min(1).max(500),
      uid: z.string().min(1).max(40),
      nick: z.string().max(80).optional(),
      base: z.enum(["active", "deposit", "none"]).optional(),
    }),
  )
  .handler(({ data }) =>
    run(async () => {
      const s = await import("./admin-notes.server");
      await s.requireAdmin(data.token);
      return s.writeNote(data.uid, { nick: data.nick, base: data.base === "none" ? undefined : data.base }, data.token);
    }),
  );
