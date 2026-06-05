const store = new Map();

const DEFAULT_TTL = 5 * 60 * 1000;

export async function cachedFetch(key, fetcher, ttl = DEFAULT_TTL) {
  const entry = store.get(key);
  const now = Date.now();

  if (entry && now - entry.timestamp < ttl) {
    return entry.data;
  }

  const data = await fetcher();
  store.set(key, { data, timestamp: now });
  return data;
}

export function getCachedData(key) {
  const entry = store.get(key);
  return entry ? entry.data : null;
}

export function isFresh(key, ttl = DEFAULT_TTL) {
  const entry = store.get(key);
  if (!entry) return false;
  return Date.now() - entry.timestamp < ttl;
}

export function invalidate(key) {
  store.delete(key);
}

export function invalidateAll() {
  store.clear();
}
