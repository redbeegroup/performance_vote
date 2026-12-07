import { db } from '@/lib/db';
import type { CriterionLite, PerformerLite, PrizeLite, VoteLite } from '@/lib/results';

export async function loadPerformers() {
  const rows = await db.performer.findMany({ include: { company: true }, orderBy: [{ company: { sortOrder: 'asc' } }, { sortOrder: 'asc' }, { id: 'asc' }] });
  return rows.map((p) => ({
    id: p.id, groupCode: p.groupCode, groupName: p.groupName, performanceTitle: p.performanceTitle,
    companyId: p.companyId, companyName: p.company.name, votingStatus: p.votingStatus, sortOrder: p.sortOrder,
  }));
}
export type PerformerRow = Awaited<ReturnType<typeof loadPerformers>>[number] & PerformerLite;

export const loadCriteria = (): Promise<CriterionLite[]> =>
  db.criterion.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], select: { id: true, name: true, maxScore: true } });
export const loadVotes = (): Promise<VoteLite[]> =>
  db.vote.findMany({ select: { voterId: true, performerId: true, criterionId: true, score: true } });
export const loadPrizes = (): Promise<PrizeLite[]> => db.prize.findMany({ orderBy: [{ scope: 'asc' }, { rank: 'asc' }] });
export const loadVoters = () =>
  db.user.findMany({ where: { role: { in: ['csuite', 'performer'] } }, orderBy: [{ role: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }] });
