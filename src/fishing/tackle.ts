// The Tackle Shop's bait and lures, shared between this player's devices (2026-12-12, Hasuko: a lure bought in the
// Windows app was not on the phone). xiforever.com keeps one tackle box per character (the kit's dev/armory/tackle_hub.py).
// A device sends only what changed here since it last heard from the hub (bought: +n, used: -n), and takes the hub's
// answer as the stock. Until the hub answers, everything works from the stock on this device as before.
//
//   now  = the stock on this device
//   base = the hub's stock when this device last heard from it (nothing yet: empty)
//   out  = a change that was sent and not answered yet (it is sent again, with the same id, until it is)

export type Stock = Record<string, number>;

const clean = (s: Stock): Stock => {
  const o: Stock = {};
  for (const [id, n] of Object.entries(s)) if (n) o[id] = n;
  return o;
};

/** What changed here and has not been sent: now - base - out. */
export function unsent(now: Stock, base: Stock, out: Stock | null): Stock {
  const d: Stock = {};
  for (const id of new Set([...Object.keys(now), ...Object.keys(base), ...Object.keys(out || {})])) {
    d[id] = (now[id] || 0) - (base[id] || 0) - ((out || {})[id] || 0);
  }
  return clean(d);
}

/** The stock after the hub answered `hub` (with `out` counted in, when one was sent): the hub's stock plus whatever
 *  changed here in the meantime. Never below zero. */
export function afterAnswer(now: Stock, base: Stock, out: Stock | null, hub: Stock): Stock {
  const rest = unsent(now, base, out);
  const s: Stock = {};
  for (const id of new Set([...Object.keys(hub), ...Object.keys(rest)])) {
    s[id] = Math.max(0, (hub[id] || 0) + (rest[id] || 0));
  }
  return clean(s);
}
