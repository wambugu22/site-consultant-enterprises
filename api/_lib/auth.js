import crypto from 'node:crypto';

const COOKIE_NAME = 'sc_admin';
const TTL_MS = 24 * 60 * 60 * 1000;

function getSecret() {
  return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || '';
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyPassword(input) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || !input) return false;
  return safeEqual(input, expected);
}

export function createSessionToken() {
  const secret = getSecret();
  if (!secret) throw new Error('ADMIN_PASSWORD is not configured on the server.');
  const exp = String(Date.now() + TTL_MS);
  const sig = crypto.createHmac('sha256', secret).update(exp).digest('hex');
  return `${exp}.${sig}`;
}

export function verifySession(req) {
  const secret = getSecret();
  if (!secret) return false;

  const rawCookie = req.headers.cookie || '';
  const match = rawCookie.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`));
  if (!match) return false;

  const [exp, sig] = decodeURIComponent(match[1]).split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;

  const expectedSig = crypto.createHmac('sha256', secret).update(exp).digest('hex');
  return safeEqual(sig, expectedSig);
}

export function setSessionCookie(req, res, token) {
  const isHttps = req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(TTL_MS / 1000)}`,
  ];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}
