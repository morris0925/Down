type Entry<T> = { expiresAt: number; value: T };

const cache = new Map<string, Entry<unknown>>();
const pending = new Map<string, Promise<unknown>>();

export async function cachedResult<T>(key: string, ttlMs: number, produce: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const existing = cache.get(key) as Entry<T> | undefined;
  if (existing && existing.expiresAt > now) return existing.value;

  const inFlight = pending.get(key) as Promise<T> | undefined;
  if (inFlight) return inFlight;

  const request = produce()
    .then((value) => {
      cache.set(key, { value, expiresAt: Date.now() + ttlMs });
      return value;
    })
    .finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}

export function invalidateResultCache(sessionId: string): void {
  for (const key of cache.keys()) {
    if (key.startsWith(`${sessionId}:`)) cache.delete(key);
  }
}
