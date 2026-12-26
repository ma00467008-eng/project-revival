// Wager display rules.
// The server always counts the real requirement (for example 2x the deposit).
// Players are shown a smaller figure, and each bet lowers it by the matching share:
//   real 2x -> shown 1x (a Rs 100 bet lowers the shown wager by Rs 50)
//   real 3x -> shown 2x (a Rs 100 bet lowers the shown wager by about Rs 67)
// The shown total is kept in the player's notes as a hidden tag that admin writes.

export type WagerTag = { r: number; s: number; d: number }; // real total, shown total, bet-so-far when tagged

const NOTE_TAG_RE = /\u27E6nb:(\{[^\u27E7]*\})\u27E7\s*$/;
const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : NaN);
const r2 = (n: number) => Math.round(n * 100) / 100;

/** The multiple the player is shown for a real multiple: 2x shows 1x, 3x shows 2x, 1x stays 1x. */
export const shownX = (x: number) => (x >= 2 ? x - 1 : Math.min(Math.max(0, x), 1));
/** Shown amount for a real wager added at multiple `x`. */
export const shownFor = (real: number, x: number) => (x > 0 ? r2((real * shownX(x)) / x) : real);

export function parseWagerTag(raw: unknown): WagerTag | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const r = num(o["r"]), s = num(o["s"]), d = num(o["d"]);
  if (!(r > 0) || !(s >= 0) || !(d >= 0)) return null;
  return { r, s, d };
}
export function readWagerTag(notes?: string | null): WagerTag | null {
  const m = String(notes || "").match(NOTE_TAG_RE);
  if (!m) return null;
  try { return parseWagerTag(JSON.parse(m[1] || "{}").w); } catch { return null; }
}

/** Shown total for the current requirement. Falls back to the real total when the tag belongs to an older requirement. */
export function shownRequired(required: number, done: number, tag: WagerTag | null, fallbackX = 1): number {
  if (required <= 0) return 0;
  if (tag && required >= tag.r - 0.01 && done >= tag.d - 0.01) return Math.max(0, Math.min(required, tag.s + (required - tag.r)));
  return shownFor(required, fallbackX);
}

/** What the player sees: required, bet so far, left, and the share of each bet that counts (1 = full). */
export function wagerView(required: number, done: number, tag: WagerTag | null, fallbackX = 1) {
  const S = shownRequired(required, done, tag, fallbackX);
  const rate = required > 0 ? S / required : 1;
  const left = r2(Math.max(0, required - done) * rate);
  return { required: r2(S), done: r2(Math.max(0, S - left)), left, rate };
}
