// shortcut: in-memory fixed window, per server instance only; use a shared store (e.g. Upstash/Redis) when running many instances.
const hits = new Map();

export function rateLimited(request, { limit = 20, windowMs = 60_000 } = {}) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const now = Date.now();
  if (hits.size > 5000) for (const [key, value] of hits) if (value.reset < now) hits.delete(key);
  const entry = hits.get(ip);
  if (!entry || entry.reset < now) {
    hits.set(ip, { count: 1, reset: now + windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

export const tooManyRequests = () =>
  Response.json({ error: "Too many requests. Please wait a minute and try again." }, { status: 429, headers: { "Retry-After": "60" } });
