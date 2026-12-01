/** "/Old-Post/?x=1" -> "/old-post". Sources are matched on the path only, case-insensitively, without a trailing slash. */
export function normalizeSource(input: string) {
  let s = input.trim();
  try { if (/^https?:\/\//i.test(s)) s = new URL(s).pathname; } catch { /* keep as typed */ }
  s = s.split(/[?#]/)[0].toLowerCase();
  if (!s.startsWith("/")) s = `/${s}`;
  return s.length > 1 ? s.replace(/\/+$/, "") : s;
}

/** Shared with the middleware's 30-second cache, so a change shows up at once when both run in one process. */
const g = globalThis as { __hpRedirectsStamp?: number };
export function redirectsChanged() {
  g.__hpRedirectsStamp = Date.now();
}
export function redirectsStamp() {
  return g.__hpRedirectsStamp ?? 0;
}
