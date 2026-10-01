import { createHmac, timingSafeEqual } from 'crypto';

type TokenScope = 'owner' | 'participant';

const TOKEN_TTL_MS = 60 * 24 * 60 * 60 * 1000;

function signingKey(): string {
  // This key is server-only and already required by the application. Keeping
  // the capability signature derived from it avoids adding a new deployment
  // secret while still making tokens impossible to forge from the browser.
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!key) throw new Error('伺服器權限設定缺失');
  return key;
}

function signature(scope: TokenScope, id: string, expiresAt: string): string {
  return createHmac('sha256', signingKey())
    .update(`down-access-v1:${scope}:${id}:${expiresAt}`)
    .digest('base64url');
}

export function createAccessToken(scope: TokenScope, id: string): string {
  const expiresAt = String(Date.now() + TOKEN_TTL_MS);
  return `v1.${scope}.${id}.${expiresAt}.${signature(scope, id, expiresAt)}`;
}

export function verifyAccessToken(token: string | null, scope: TokenScope, id: string): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 5) return false;
  const [version, tokenScope, tokenId, expiresAt, suppliedSignature] = parts;
  if (version !== 'v1' || tokenScope !== scope || tokenId !== id) return false;
  if (!/^\d{13}$/.test(expiresAt) || Number(expiresAt) < Date.now()) return false;

  const expected = signature(scope, id, expiresAt);
  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(suppliedSignature);
  return expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes);
}
