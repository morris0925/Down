// Simple in-memory sliding-window rate limiter (per serverless instance).
// Not bulletproof across instances, but free and good enough to stop casual
// abuse of the AI-backed endpoints.

const buckets = new Map<string, number[]>();

/** Returns true if the request is allowed, false if rate-limited. */
export function rateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (buckets.get(key) ?? []).filter((t) => t > windowStart);
  if (timestamps.length >= maxRequests) {
    buckets.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  buckets.set(key, timestamps);
  // Opportunistic cleanup to avoid unbounded growth.
  if (buckets.size > 5000) {
    for (const [k, ts] of buckets) {
      if (ts.every((t) => t <= windowStart)) buckets.delete(k);
    }
  }
  return true;
}

/** Extract client IP on Vercel / behind proxies. */
export function clientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip') ?? 'unknown';
}
