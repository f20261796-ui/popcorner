"use strict";
/* Plain logic with no page and no network, so tests/ can check it. */

/** Joins two copies of a shared list. Each side sends { list, del }; del holds the ids that were removed, so they stay removed. */
function mergeList(local, remote, mergeItem) {
  const del = [...new Set([...(local.del || []), ...(remote.del || [])])];
  const byId = new Map();
  for (const item of [...(local.list || []), ...(remote.list || [])]) {
    if (!item || !item.id || del.includes(item.id)) continue;
    const seen = byId.get(item.id);
    byId.set(item.id, seen ? (mergeItem ? mergeItem(seen, item) : seen) : item);
  }
  return { list: [...byId.values()].sort((a, b) => (a.ts || 0) - (b.ts || 0)), del };
}

/** Same film, two reviews: keep both people's. */
const mergeLogItem = (a, b) => ({ ...a, ...b, reviews: { ...(a.reviews || {}), ...(b.reviews || {}) } });

/**
 * Decides how to follow the other person's player.
 * m: { a: what they did, time, paused, rate }, now: our position, rtt: round trip in seconds.
 * Small drift is fixed by nudging speed up to 6%. Only big jumps seek.
 */
function syncPlan(m, now, rtt) {
  const rate = +m.rate || 1;
  const target = m.time + (m.paused ? 0 : (rtt / 2) * rate);
  const drift = now - target; // above 0: we are ahead
  const off = Math.abs(drift);
  if (m.paused) return { paused: true, rate, seek: off > 0.1 ? m.time : null };
  if (m.a !== 'tick') return { paused: false, rate, seek: off > 0.3 ? target : null };
  if (off > 2) return { paused: false, rate, seek: target };
  if (off <= 0.1) return { paused: false, rate, seek: null };
  return { paused: false, rate: rate * (1 - Math.max(-0.06, Math.min(0.06, drift / 4))), seek: null };
}
