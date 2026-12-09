import ExcelJS from 'exceljs';
import { hashPassword, newToken, requireUser, sha256, verifyPassword } from '@/lib/auth';
import { db } from '@/lib/db';
import { bad, email, HttpError, int, json, str } from '@/lib/http';
import { sendInvite, sendTest } from '@/lib/mail';
import { companyPrizes, companyRanking, grandPrizes, overallRanking, type PrizeResult } from '@/lib/results';
import { encrypt, getSetting, setSetting } from '@/lib/settings';
import { loadCriteria, loadPerformers, loadPrizes, loadVoters, loadVotes } from './data';

const INVITE_DAYS = 14;
const appUrl = () => (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
const inviteState = (u: { activatedAt: Date | null; invitedAt: Date | null; email: string | null }) =>
  u.activatedAt ? 'active' : u.invitedAt ? 'invited' : u.email ? 'not invited' : 'no email';

async function assertNoVotes(what: string) {
  if ((await db.vote.count()) > 0) throw bad(`${what} cannot be changed after voting has started. Reset all votes first if this is a rehearsal.`);
}

async function progress() {
  const [performers, voters, votes] = await Promise.all([loadPerformers(), loadVoters(), db.vote.findMany({ distinct: ['voterId', 'performerId'], select: { voterId: true, performerId: true } })]);
  const voted = new Map<number, Set<number>>();
  for (const v of votes) { if (!voted.has(v.performerId)) voted.set(v.performerId, new Set()); voted.get(v.performerId)!.add(v.voterId); }
  return performers.map((p) => {
    const eligible = voters.filter((u) => u.performerId !== p.id);
    const done = voted.get(p.id) ?? new Set<number>();
    return { ...p, expected: eligible.length, voted: eligible.filter((u) => done.has(u.id)).length, missing: eligible.filter((u) => !done.has(u.id)).map((u) => u.name) };
  });
}

/** Prizes in the order they are revealed on the projector for the chosen view. */
async function revealSlots(): Promise<{ title: string; view: string; step: number; slots: PrizeResult[] }> {
  const [proj, performers, votes, prizes, companies] = await Promise.all([getSetting('projector'), loadPerformers(), loadVotes(), loadPrizes(), db.company.findMany({ orderBy: { sortOrder: 'asc' } })]);
  if (proj.view === 'grand') return { title: 'Grand Prize', view: 'grand', step: proj.step, slots: grandPrizes(performers, votes, prizes).reverse() };
  const company = companies.find((c) => c.id === proj.companyId) ?? companies[0];
  if (!company) return { title: '', view: 'company', step: 0, slots: [] };
  return { title: company.name, view: 'company', step: proj.step, slots: companyPrizes(performers, votes, prizes, company.id).reverse() };
}

async function results() {
  const [performers, votes, prizes, criteria, voters, companies] = await Promise.all([loadPerformers(), loadVotes(), loadPrizes(), loadCriteria(), loadVoters(), db.company.findMany({ orderBy: { sortOrder: 'asc' } })]);
  const roleOf = new Map(voters.map((u) => [u.id, u.role]));
  const byCriterion = new Map<string, number>();
  const cells: Record<string, number> = {};
  const sub = new Map<number, { csuite: number; performer: number }>();
  for (const v of votes) {
    byCriterion.set(`${v.performerId}:${v.criterionId}`, (byCriterion.get(`${v.performerId}:${v.criterionId}`) ?? 0) + v.score);
    cells[`${v.voterId}:${v.performerId}`] = (cells[`${v.voterId}:${v.performerId}`] ?? 0) + v.score;
    const s = sub.get(v.performerId) ?? { csuite: 0, performer: 0 };
    if (roleOf.get(v.voterId) === 'csuite') s.csuite += v.score; else s.performer += v.score;
    sub.set(v.performerId, s);
  }
  const enrich = <T extends { id: number }>(r: T) => ({
    ...r, csuiteTotal: sub.get(r.id)?.csuite ?? 0, performerTotal: sub.get(r.id)?.performer ?? 0,
    criteria: criteria.map((c) => byCriterion.get(`${r.id}:${c.id}`) ?? 0),
  });
  return {
    criteria,
    overall: overallRanking(performers, votes).map(enrich),
    grand: grandPrizes(performers, votes, prizes),
    companies: companies.map((c) => ({ id: c.id, name: c.name, ranking: companyRanking(performers, votes, c.id).map(enrich), prizes: companyPrizes(performers, votes, prizes, c.id) })),
    performers: performers.map((p) => ({ id: p.id, groupCode: p.groupCode, companyName: p.companyName })),
    voters: voters.map((u) => ({ id: u.id, name: u.name, title: u.title, role: u.role, performerId: u.performerId })),
    cells,
    voteCount: votes.length,
  };
}

async function exportXlsx() {
  const r = await results();
  const [votes, criteria] = await Promise.all([loadVotes(), loadCriteria()]);
  const wb = new ExcelJS.Workbook();
  const bold = (ws: ExcelJS.Worksheet) => { ws.getRow(1).font = { bold: true }; ws.views = [{ state: 'frozen', ySplit: 1, xSplit: 1 }]; };

  const rank = wb.addWorksheet('Ranking');
  rank.addRow(['Overall Rank', 'Company', 'Company Rank', 'Group ID', 'Group Name', 'Performance Title', ...criteria.map((c) => `${c.name} (${c.maxScore})`), 'C-Suite Marks', 'Group Marks', 'Total Marks', 'Voters']);
  const companyRank = new Map(r.companies.flatMap((c) => c.ranking.map((x) => [x.id, x.rank] as const)));
  for (const p of r.overall) rank.addRow([p.rank || '', p.companyName, companyRank.get(p.id) || '', p.groupCode, p.groupName, p.performanceTitle, ...p.criteria, p.csuiteTotal, p.performerTotal, p.total, p.voterCount]);
  rank.columns.forEach((c, i) => (c.width = i === 5 ? 34 : i === 4 ? 20 : 15));
  bold(rank);

  const prizes = wb.addWorksheet('Prizes');
  prizes.addRow(['Scope', 'Prize', 'Group ID', 'Group Name', 'Performance Title', 'Total Marks', 'Presenter']);
  for (const g of r.grand) for (const w of g.winners) prizes.addRow(['All groups', g.prize.name, w.groupCode, w.groupName, w.performanceTitle, w.total, g.prize.presenter]);
  for (const c of r.companies) for (const pr of c.prizes) for (const w of pr.winners) prizes.addRow([c.name, pr.prize.name, w.groupCode, w.groupName, w.performanceTitle, w.total, pr.prize.presenter]);
  prizes.columns.forEach((c) => (c.width = 20));
  bold(prizes);

  const m = wb.addWorksheet('Voters x Groups');
  m.addRow(['Voter', 'Title', ...r.performers.map((p) => p.groupCode)]);
  for (const u of r.voters) m.addRow([u.name, u.title, ...r.performers.map((p) => (u.performerId === p.id ? 'x' : r.cells[`${u.id}:${p.id}`] ?? ''))]);
  m.addRow(['Total Marks', '', ...r.performers.map((p) => r.overall.find((o) => o.id === p.id)?.total ?? 0)]).font = { bold: true };
  m.getColumn(1).width = 26;
  bold(m);

  const d = wb.addWorksheet('All Marks');
  d.addRow(['Voter', 'Group ID', 'Criterion', 'Max', 'Mark']);
  const vName = new Map(r.voters.map((u) => [u.id, u.name])), pCode = new Map(r.performers.map((p) => [p.id, p.groupCode])), cById = new Map(criteria.map((c) => [c.id, c]));
  for (const v of votes) d.addRow([vName.get(v.voterId), pCode.get(v.performerId), cById.get(v.criterionId)?.name, cById.get(v.criterionId)?.maxScore, v.score]);
  d.columns.forEach((c) => (c.width = 24));
  bold(d);

  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, {
    headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': 'attachment; filename="retreat-performance-results.xlsx"', 'Cache-Control': 'no-store' },
  });
}

async function invite(userIds: number[]) {
  const users = await db.user.findMany({ where: { id: { in: userIds }, role: { in: ['csuite', 'performer'] } } });
  const out: { id: number; name: string; ok: boolean; error?: string }[] = [];
  for (const u of users) {
    if (!u.email) { out.push({ id: u.id, name: u.name, ok: false, error: 'No email address' }); continue; }
    const token = newToken();
    try {
      await sendInvite(u.email, u.name, `${appUrl()}/invite/${token}`);
      await db.user.update({ where: { id: u.id }, data: { inviteTokenHash: sha256(token), inviteExpiresAt: new Date(Date.now() + INVITE_DAYS * 86400_000), invitedAt: new Date() } });
      out.push({ id: u.id, name: u.name, ok: true });
    } catch (e) {
      if (e instanceof HttpError) throw e; // SMTP not configured: stop at once
      out.push({ id: u.id, name: u.name, ok: false, error: (e as Error).message });
    }
  }
  return out;
}

export async function adminApi(method: string, path: string[], req: Request) {
  const me = await requireUser(['admin']);
  const [res, idRaw] = path;
  const id = idRaw !== undefined && /^\d+$/.test(idRaw) ? Number(idRaw) : undefined;
  const b = method === 'GET' || method === 'DELETE' ? {} : await req.json().catch(() => ({}));
  const route = `${method} ${res}${idRaw !== undefined ? (id !== undefined ? '/:id' : `/${idRaw}`) : ''}`;

  switch (route) {
    // ---- Companies
    case 'GET companies':
      return json(await db.company.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], include: { _count: { select: { performers: true } } } }));
    case 'POST companies':
      return json(await db.company.create({ data: { name: str(b.name, 'Company name', { max: 60 }), sortOrder: int(b.sortOrder ?? 0, 'Order') } }));
    case 'PUT companies/:id':
      return json(await db.company.update({ where: { id }, data: { name: str(b.name, 'Company name', { max: 60 }), sortOrder: int(b.sortOrder ?? 0, 'Order') } }));
    case 'DELETE companies/:id':
      if ((await db.performer.count({ where: { companyId: id } })) > 0) throw bad('This company still has performer groups. Move or delete them first.');
      await db.company.delete({ where: { id } });
      return json({ ok: true });

    // ---- Performers (each group also gets one voter account)
    case 'GET performers': {
      const rows = await db.performer.findMany({ include: { company: true, user: true }, orderBy: [{ company: { sortOrder: 'asc' } }, { sortOrder: 'asc' }, { id: 'asc' }] });
      return json(rows.map((p) => ({ id: p.id, groupCode: p.groupCode, groupName: p.groupName, performanceTitle: p.performanceTitle, companyId: p.companyId, companyName: p.company.name, sortOrder: p.sortOrder, votingStatus: p.votingStatus, email: p.user?.email ?? '', userId: p.user?.id, invite: p.user ? inviteState(p.user) : 'no email' })));
    }
    case 'POST performers':
    case 'PUT performers/:id': {
      const data = { groupCode: str(b.groupCode, 'Group ID', { max: 30 }), groupName: str(b.groupName, 'Group Name', { max: 80 }), performanceTitle: str(b.performanceTitle, 'Performance Title', { required: false, max: 200 }), companyId: int(b.companyId, 'Company', 1), sortOrder: int(b.sortOrder ?? 0, 'Order') };
      const em = email(b.email);
      if (!(await db.company.findUnique({ where: { id: data.companyId } }))) throw bad('Choose a company.');
      const p = await db.$transaction(async (tx) => {
        const p = id ? await tx.performer.update({ where: { id }, data }) : await tx.performer.create({ data });
        await tx.user.upsert({ where: { performerId: p.id }, create: { role: 'performer', name: p.groupCode, email: em, performerId: p.id, sortOrder: p.sortOrder }, update: { name: p.groupCode, email: em, sortOrder: p.sortOrder } });
        return p;
      });
      return json(p);
    }
    case 'DELETE performers/:id':
      await db.performer.delete({ where: { id } });
      return json({ ok: true });

    // ---- Voters
    case 'GET voters':
      return json((await loadVoters()).map((u) => ({ id: u.id, role: u.role, name: u.name, title: u.title, email: u.email ?? '', sortOrder: u.sortOrder, invite: inviteState(u), invitedAt: u.invitedAt, activatedAt: u.activatedAt })));
    case 'POST voters':
      return json(await db.user.create({ data: { role: 'csuite', name: str(b.name, 'Name', { max: 80 }), title: str(b.title, 'Title', { required: false, max: 60 }), email: email(b.email), sortOrder: int(b.sortOrder ?? 0, 'Order') }, select: { id: true } }));
    case 'PUT voters/:id': {
      const u = await db.user.findUnique({ where: { id } });
      if (!u || u.role !== 'csuite') throw bad('Only C-Suite voters are edited here. Edit a group\'s email on the Performers page.');
      await db.user.update({ where: { id }, data: { name: str(b.name, 'Name', { max: 80 }), title: str(b.title, 'Title', { required: false, max: 60 }), email: email(b.email), sortOrder: int(b.sortOrder ?? 0, 'Order') } });
      return json({ ok: true });
    }
    case 'DELETE voters/:id': {
      const u = await db.user.findUnique({ where: { id } });
      if (!u || u.role !== 'csuite') throw bad('Only C-Suite voters can be deleted here. Delete a group on the Performers page.');
      await db.user.delete({ where: { id } });
      return json({ ok: true });
    }
    case 'POST invites': {
      let ids: number[] = Array.isArray(b.userIds) ? b.userIds.filter((n: unknown) => Number.isInteger(n)) : [];
      if (b.userIds === 'pending') ids = (await loadVoters()).filter((u) => u.email && !u.activatedAt).map((u) => u.id);
      if (!ids.length) throw bad('There is nobody to invite. Add email addresses first.');
      return json({ results: await invite(ids) });
    }
    case 'POST signout': { // force a voter off their device (e.g. lost phone)
      await db.session.deleteMany({ where: { userId: int(b.userId, 'Voter', 1), user: { role: { not: 'admin' } } } });
      return json({ ok: true });
    }

    // ---- Criteria (rules)
    case 'GET criteria':
      return json({ rows: await db.criterion.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] }), locked: (await db.vote.count()) > 0 });
    case 'POST criteria':
    case 'PUT criteria/:id': {
      await assertNoVotes('Rules');
      const data = { name: str(b.name, 'Criterion', { max: 100 }), maxScore: int(b.maxScore, 'Maximum marks', 1, 100), sortOrder: int(b.sortOrder ?? 0, 'Order') };
      return json(id ? await db.criterion.update({ where: { id }, data }) : await db.criterion.create({ data }));
    }
    case 'DELETE criteria/:id':
      await assertNoVotes('Rules');
      await db.criterion.delete({ where: { id } });
      return json({ ok: true });

    // ---- Prizes
    case 'GET prizes':
      return json(await loadPrizes());
    case 'POST prizes':
    case 'PUT prizes/:id': {
      const scope = b.scope === 'grand' ? 'grand' : 'company';
      const data = { name: str(b.name, 'Prize name', { max: 60 }), scope, rank: int(b.rank, 'Rank', 1, 20), presenter: str(b.presenter, 'Presenter', { required: false, max: 80 }) };
      return json(id ? await db.prize.update({ where: { id }, data }) : await db.prize.create({ data }));
    }
    case 'DELETE prizes/:id':
      await db.prize.delete({ where: { id } });
      return json({ ok: true });

    // ---- SMTP
    case 'GET smtp': {
      const { passwordEnc, ...s } = await getSetting('smtp');
      return json({ ...s, hasPassword: !!passwordEnc, appUrl: appUrl() });
    }
    case 'PUT smtp': {
      const cur = await getSetting('smtp');
      const security = ['none', 'starttls', 'ssl'].includes(b.security) ? b.security : 'starttls';
      await setSetting('smtp', {
        host: str(b.host, 'SMTP host'), port: int(b.port, 'Port', 1, 65535), security, username: str(b.username, 'Username', { required: false }),
        passwordEnc: typeof b.password === 'string' && b.password !== '' ? encrypt(b.password) : b.clearPassword ? '' : cur.passwordEnc,
        fromName: str(b.fromName, 'From name', { required: false, max: 80 }), fromEmail: email(b.fromEmail, { required: true })!,
      });
      return json({ ok: true });
    }
    case 'POST smtp/test': {
      const to = email(b.to, { required: true })!;
      try { await sendTest(to); } catch (e) { if (e instanceof HttpError) throw e; throw bad(`Sending failed: ${(e as Error).message}`); }
      return json({ ok: true });
    }

    // ---- Voting control and projector
    case 'GET control': {
      const [rows, singleOpen, showMarks, projector, companies, reveal] = await Promise.all([progress(), getSetting('singleOpen'), getSetting('showMarks'), getSetting('projector'), db.company.findMany({ orderBy: { sortOrder: 'asc' } }), revealSlots()]);
      return json({ performers: rows, singleOpen, showMarks, projector: { ...projector, companyId: projector.companyId ?? companies[0]?.id ?? null }, companies, reveal: { title: reveal.title, step: Math.min(reveal.step, reveal.slots.length), max: reveal.slots.length, prizes: reveal.slots.map((s) => s.prize.name) } });
    }
    case 'POST control': {
      const action = b.action;
      if (action === 'open' || action === 'close' || action === 'pending') {
        const pid = int(b.performerId, 'Group', 1);
        if (action === 'open') {
          const ops = [db.performer.update({ where: { id: pid }, data: { votingStatus: 'open', openedAt: new Date(), closedAt: null } })];
          if (await getSetting('singleOpen')) ops.unshift(db.performer.updateMany({ where: { votingStatus: 'open', id: { not: pid } }, data: { votingStatus: 'closed', closedAt: new Date() } }) as never);
          await db.$transaction(ops);
        } else if (action === 'close') await db.performer.update({ where: { id: pid }, data: { votingStatus: 'closed', closedAt: new Date() } });
        else await db.performer.update({ where: { id: pid }, data: { votingStatus: 'pending', openedAt: null, closedAt: null } });
      } else if (action === 'singleOpen') await setSetting('singleOpen', !!b.value);
      else if (action === 'showMarks') await setSetting('showMarks', !!b.value);
      else if (action === 'projector') {
        const view = b.view === 'grand' ? 'grand' : 'company';
        await setSetting('projector', { view, companyId: view === 'company' ? int(b.companyId, 'Company', 1) : null, step: 0 });
      } else if (action === 'revealNext' || action === 'revealBack' || action === 'revealReset') {
        const [proj, r] = await Promise.all([getSetting('projector'), revealSlots()]);
        const step = action === 'revealReset' ? 0 : Math.max(0, Math.min(r.slots.length, proj.step + (action === 'revealNext' ? 1 : -1)));
        await setSetting('projector', { ...proj, step });
      } else throw bad('Unknown action.');
      return json({ ok: true });
    }
    case 'GET screen/live': {
      const rows = await progress();
      return json({ open: rows.filter((p) => p.votingStatus === 'open').map(({ missing, ...p }) => p), closed: rows.filter((p) => p.votingStatus === 'closed').length, total: rows.length });
    }
    case 'GET screen/final': {
      const [r, showMarks] = await Promise.all([revealSlots(), getSetting('showMarks')]);
      const step = Math.min(r.step, r.slots.length);
      // Winners are only sent for prizes that have been revealed, so nothing leaks through the browser.
      return json({ view: r.view, title: r.title, step, max: r.slots.length, showMarks, slots: r.slots.map((s, i) => ({ prize: s.prize.name, presenter: s.prize.presenter, revealed: i < step, winners: i < step ? s.winners.map((w) => ({ groupCode: w.groupCode, groupName: w.groupName, performanceTitle: w.performanceTitle, companyName: w.companyName, total: showMarks ? w.total : null })) : [] })) });
    }

    // ---- Results
    case 'GET results':
      return json(await results());
    case 'GET export':
      return exportXlsx();
    case 'POST reset-votes':
      if (b.confirm !== 'RESET') throw bad('Type RESET to confirm.');
      await db.$transaction([db.vote.deleteMany({}), db.performer.updateMany({ data: { votingStatus: 'pending', openedAt: null, closedAt: null } })]);
      await setSetting('projector', { ...(await getSetting('projector')), step: 0 });
      return json({ ok: true });

    // ---- Admin account
    case 'POST password': {
      if (!verifyPassword(String(b.current ?? ''), me.passwordHash)) throw bad('Current password is not correct.');
      const pw = String(b.next ?? '');
      if (pw.length < 8 || pw.length > 200) throw bad('New password must be at least 8 characters.');
      await db.user.update({ where: { id: me.id }, data: { passwordHash: hashPassword(pw) } });
      return json({ ok: true });
    }
  }
  return null;
}
