/**
 * Retry-After is either delta-seconds or an HTTP-date (RFC 9110).
 * Clamp the wait to one day; malformed/missing values retain a one-minute minimum.
 */
export function retryDelayMs(header, now = Date.now(), minimum = 60_000) {
  if (typeof header !== 'string' || !header.trim()) return minimum;
  const raw = header.trim();
  let delay;
  if (/^\d+$/.test(raw)) delay = Number(raw) * 1000;
  else if (/^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(raw))
    delay = Date.parse(raw) - now;
  else return minimum;
  if (Number.isNaN(delay)) return minimum;
  return Math.min(86_400_000, Math.max(minimum, delay));
}

export function retryUntil(error, startedAt, now = Date.now()) {
  const explicit = Number.isFinite(error?.retryAt) ? error.retryAt : 0;
  return Math.max(startedAt + 60_000, now, Math.min(now + 86_400_000, explicit));
}
