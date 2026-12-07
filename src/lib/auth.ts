import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { db } from './db';
import { HttpError } from './http';
import { hashPassword, verifyPassword } from '../../prisma/password.mjs';

export { hashPassword, verifyPassword };
export const COOKIE = 'rv_session';
const MAX_AGE = 60 * 60 * 24 * 14;

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const newToken = () => randomBytes(32).toString('hex');

/**
 * Starts a session. Voter accounts (C-Suite and performer groups) may be active on one device only,
 * so every older session of that account is removed: the last login wins.
 * Admin accounts may stay signed in on several devices (control laptop + projector).
 */
export async function createSession(user: { id: number; role: string }, userAgent: string) {
  const token = newToken();
  await db.$transaction([
    ...(user.role === 'admin' ? [] : [db.session.deleteMany({ where: { userId: user.id } })]),
    db.session.create({ data: { userId: user.id, tokenHash: sha256(token), userAgent: userAgent.slice(0, 300) } }),
  ]);
  return token;
}

export function setSessionCookie(res: NextResponse, req: Request, token: string | null) {
  const secure = req.headers.get('x-forwarded-proto') === 'https' || new URL(req.url).protocol === 'https:';
  res.cookies.set(COOKIE, token ?? '', { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: token ? MAX_AGE : 0 });
  return res;
}

export async function currentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  return s?.user ?? null;
}

export async function requireUser(roles: string[]) {
  const hadCookie = !!(await cookies()).get(COOKIE)?.value;
  const user = await currentUser();
  if (!user) throw new HttpError(401, hadCookie ? 'You were signed out because this account signed in on another device.' : 'Please sign in.', hadCookie ? 'session_ended' : 'signed_out');
  if (!roles.includes(user.role)) throw new HttpError(403, 'You do not have access to this.');
  return user;
}
