import { NextResponse } from 'next/server';
import { COOKIE, createSession, currentUser, hashPassword, requireUser, setSessionCookie, sha256, verifyPassword } from '@/lib/auth';
import { db } from '@/lib/db';
import { bad, email, HttpError, json, str } from '@/lib/http';
import { checkBallot } from '@/lib/results';
import { cookies } from 'next/headers';
import { loadCriteria, loadPerformers } from './data';

const homeFor = (role: string) => (role === 'admin' ? '/admin' : '/vote');

// Small in-memory brake on password guessing: 10 failed attempts per email per 10 minutes.
const fails = new Map<string, { n: number; until: number }>();
function throttle(key: string) {
  const f = fails.get(key);
  if (f && f.until > Date.now() && f.n >= 10) throw new HttpError(429, 'Too many attempts. Please wait a few minutes and try again.');
}
function failed(key: string) {
  const f = fails.get(key);
  if (!f || f.until < Date.now()) fails.set(key, { n: 1, until: Date.now() + 10 * 60_000 });
  else f.n += 1;
}

async function findInvite(token: string) {
  const user = await db.user.findUnique({ where: { inviteTokenHash: sha256(token) } });
  if (!user || !user.inviteExpiresAt || user.inviteExpiresAt < new Date()) throw new HttpError(404, 'This invite link is not valid any more. Please ask the admin to send a new one.');
  return user;
}

export async function publicApi(method: string, path: string[], req: Request) {
  const route = `${method} ${path.join('/')}`;
  const body = method === 'GET' ? {} : await req.json().catch(() => ({}));
  const ua = req.headers.get('user-agent') ?? '';

  if (route === 'POST auth/login') {
    const em = email(body.email, { required: true })!;
    const password = typeof body.password === 'string' ? body.password : '';
    throttle(em);
    const user = await db.user.findUnique({ where: { email: em } });
    if (!user || !verifyPassword(password, user.passwordHash)) { failed(em); throw new HttpError(401, 'Email or password is not correct.'); }
    fails.delete(em);
    const token = await createSession(user, ua);
    return setSessionCookie(json({ ok: true, redirect: homeFor(user.role) }), req, token);
  }

  if (route === 'POST auth/logout') {
    const token = (await cookies()).get(COOKIE)?.value;
    if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
    return setSessionCookie(json({ ok: true }), req, null);
  }

  if (route === 'GET auth/me') {
    const u = await currentUser();
    return json({ user: u ? { name: u.name, role: u.role } : null });
  }

  if (path[0] === 'invite' && path[1]) {
    const user = await findInvite(path[1]);
    if (method === 'GET') return json({ name: user.name, email: user.email });
    if (method === 'POST') {
      const password = typeof body.password === 'string' ? body.password : '';
      if (password.length < 8) throw bad('Password must be at least 8 characters.');
      if (password.length > 200) throw bad('Password is too long.');
      await db.user.update({ where: { id: user.id }, data: { passwordHash: hashPassword(password), inviteTokenHash: null, inviteExpiresAt: null, activatedAt: new Date() } });
      const token = await createSession(user, ua);
      return setSessionCookie(json({ ok: true, redirect: homeFor(user.role) }), req, token);
    }
  }

  if (route === 'GET voter/state') {
    const user = await requireUser(['csuite', 'performer']);
    const [performers, criteria, mine] = await Promise.all([
      loadPerformers(), loadCriteria(), db.vote.findMany({ where: { voterId: user.id }, select: { performerId: true, criterionId: true, score: true } }),
    ]);
    const byPerformer = new Map<number, Record<number, number>>();
    for (const v of mine) { if (!byPerformer.has(v.performerId)) byPerformer.set(v.performerId, {}); byPerformer.get(v.performerId)![v.criterionId] = v.score; }
    return json({
      user: { name: user.name, title: user.title, role: user.role },
      criteria,
      performers: performers.map((p) => {
        const scores = byPerformer.get(p.id) ?? null;
        return {
          id: p.id, groupCode: p.groupCode, groupName: p.groupName, performanceTitle: p.performanceTitle, companyName: p.companyName,
          status: p.votingStatus, own: user.performerId === p.id, scores, myTotal: scores ? Object.values(scores).reduce((a, b) => a + b, 0) : null,
        };
      }),
    });
  }

  if (route === 'POST voter/vote') {
    const user = await requireUser(['csuite', 'performer']);
    const performerId = Number(body.performerId);
    const criteria = await loadCriteria();
    // Checked and written in one transaction with a row lock, so a ballot cannot slip in while the admin closes the group.
    await db.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: number; votingStatus: string }[]>`SELECT "id", "votingStatus" FROM "Performer" WHERE "id" = ${Number.isInteger(performerId) ? performerId : -1} FOR SHARE`;
      const check = checkBallot(user, rows[0] ?? null, criteria, body.scores);
      if (!check.ok) throw bad(check.error);
      for (const s of check.scores) {
        await tx.vote.upsert({
          where: { voterId_performerId_criterionId: { voterId: user.id, performerId, criterionId: s.criterionId } },
          create: { voterId: user.id, performerId, criterionId: s.criterionId, score: s.score },
          update: { score: s.score },
        });
      }
    });
    return json({ ok: true });
  }

  return null as unknown as NextResponse;
}
