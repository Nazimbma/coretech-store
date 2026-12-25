import { createHmac, createHash, timingSafeEqual, randomBytes } from 'node:crypto';
const hash = s => createHash('sha256').update(s).digest();
const sign = data => createHmac('sha256', process.env.ADMIN_PASSWORD).update(data).digest('base64url');
export function passwordMatches(value) {
  return !!process.env.ADMIN_PASSWORD && typeof value === 'string' && value.length < 512 &&
    timingSafeEqual(hash(value), hash(process.env.ADMIN_PASSWORD));
}
export function sessionCookie() {
  const data = (Date.now() + 8 * 60 * 60 * 1000) + '.' + randomBytes(16).toString('hex');
  return 'coretech_admin=' + data + '.' + sign(data) + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800';
}
export function validSession(req) {
  if (!process.env.ADMIN_PASSWORD) return false;
  const cookie = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('coretech_admin='));
  if (!cookie) return false;
  const parts = cookie.slice('coretech_admin='.length).split('.');
  if (parts.length !== 3 || !/^\d+$/.test(parts[0]) || Number(parts[0]) < Date.now()) return false;
  return timingSafeEqual(hash(parts[2]), hash(sign(parts[0] + '.' + parts[1])));
}
export function sameOrigin(req) {
  try {
    const origin = new URL(req.headers.origin);
    return origin.protocol === 'https:' && origin.host === req.headers.host;
  } catch { return false; }
}
export const clearCookie = 'coretech_admin=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0';

