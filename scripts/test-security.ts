/**
 * Fast, offline checks for API-cost and access-control primitives.
 * It never loads .env.local, calls Anthropic, or writes to Supabase.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

process.env.SUPABASE_SERVICE_KEY = 'test-only-signing-key';

const { createAccessToken, verifyAccessToken } = await import('../lib/access.ts');
const { cachedResult, invalidateResultCache } = await import('../lib/resultCache.ts');
const { rateLimit } = await import('../lib/rateLimit.ts');

async function testAccessTokens() {
  const participantId = randomUUID();
  const sessionId = randomUUID();
  const participantToken = createAccessToken('participant', participantId);
  const ownerToken = createAccessToken('owner', sessionId);

  assert.equal(verifyAccessToken(participantToken, 'participant', participantId), true);
  assert.equal(verifyAccessToken(participantToken, 'owner', participantId), false, 'participant token cannot act as owner');
  assert.equal(verifyAccessToken(participantToken, 'participant', randomUUID()), false, 'token is bound to one participant');
  assert.equal(verifyAccessToken(ownerToken, 'owner', sessionId), true);

  const tampered = `${participantToken.slice(0, -1)}x`;
  assert.equal(verifyAccessToken(tampered, 'participant', participantId), false, 'tampering invalidates a token');
}

async function testRateLimit() {
  const key = `test:${randomUUID()}`;
  assert.equal(rateLimit(key, 2, 60_000), true);
  assert.equal(rateLimit(key, 2, 60_000), true);
  assert.equal(rateLimit(key, 2, 60_000), false, 'third request is rejected');
}

async function testResultCache() {
  const sessionId = randomUUID();
  const key = `${sessionId}:zh`;
  let calls = 0;
  const create = async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 5));
    return { value: calls };
  };

  const [first, second] = await Promise.all([
    cachedResult(key, 60_000, create),
    cachedResult(key, 60_000, create),
  ]);
  assert.deepEqual(first, { value: 1 });
  assert.deepEqual(second, { value: 1 });
  assert.equal(calls, 1, 'concurrent identical analyses are coalesced');

  const cached = await cachedResult(key, 60_000, create);
  assert.deepEqual(cached, { value: 1 });
  assert.equal(calls, 1, 'a cached result avoids another AI call');

  invalidateResultCache(sessionId);
  const refreshed = await cachedResult(key, 60_000, create);
  assert.deepEqual(refreshed, { value: 2 });
  assert.equal(calls, 2, 'a submission invalidates its session result cache');
}

await testAccessTokens();
await testRateLimit();
await testResultCache();
console.log('Security tests passed: token authorization, rate limiting, and result caching.');
