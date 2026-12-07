import { describe, expect, it } from 'vitest';
import { checkBallot, companyPrizes, denseRank, grandPrizes, overallRanking } from '@/lib/results';

const P = (id: number, companyId: number) => ({ id, groupCode: `G${id}`, groupName: `G${id}`, performanceTitle: '', companyId, companyName: `C${companyId}` });
const performers = [P(1, 1), P(2, 1), P(3, 1), P(4, 1), P(5, 2), P(6, 2)];
const V = (performerId: number, score: number, voterId = 99) => ({ voterId, performerId, criterionId: 1, score });
const prizes = [
  { id: 1, name: 'First', scope: 'company', rank: 1, presenter: '' },
  { id: 2, name: 'Second', scope: 'company', rank: 2, presenter: '' },
  { id: 3, name: 'Third', scope: 'company', rank: 3, presenter: '' },
  { id: 4, name: 'Grand Prize', scope: 'grand', rank: 1, presenter: '' },
];
const criteria = [{ id: 1, name: 'A', maxScore: 5 }, { id: 2, name: 'B', maxScore: 10 }];

describe('ranking', () => {
  it('dense rank shares rank on ties and does not skip', () => {
    expect(denseRank([{ total: 9 }, { total: 7 }, { total: 9 }, { total: 5 }, { total: 7 }]).map((r) => r.rank)).toEqual([1, 1, 2, 2, 3]);
  });
  it('sums votes from several voters', () => {
    const r = overallRanking(performers, [V(1, 5, 10), V(1, 4, 11), V(2, 8, 10)]);
    expect(r[0]).toMatchObject({ id: 1, total: 9, voterCount: 2, rank: 1 });
    expect(r[1]).toMatchObject({ id: 2, total: 8, rank: 2 });
  });
  it('company prizes: tie for second shares the prize, third still awarded', () => {
    const votes = [V(1, 10), V(2, 8), V(3, 8), V(4, 6), V(5, 30)];
    const res = companyPrizes(performers, votes, prizes, 1);
    expect(res.map((r) => [r.prize.name, r.winners.map((w) => w.id)])).toEqual([
      ['First', [1]], ['Second', [2, 3]], ['Third', [4]],
    ]);
  });
  it('groups without any vote are unranked and never win', () => {
    expect(companyPrizes(performers, [], prizes, 1).every((r) => r.winners.length === 0)).toBe(true);
    expect(grandPrizes(performers, [], prizes)[0].winners).toEqual([]);
    const r = overallRanking(performers, [V(2, 0)]);
    expect(r[0]).toMatchObject({ id: 2, rank: 1, total: 0 });
    expect(r.slice(1).every((x) => x.rank === 0)).toBe(true);
  });
  it('grand prize winner also keeps company first place', () => {
    const votes = [V(1, 10), V(2, 8), V(5, 30), V(6, 2)];
    expect(grandPrizes(performers, votes, prizes)[0].winners.map((w) => w.id)).toEqual([5]);
    expect(companyPrizes(performers, votes, prizes, 2)[0].winners.map((w) => w.id)).toEqual([5]);
  });
});

describe('ballot rules', () => {
  const open = { id: 1, votingStatus: 'open' };
  const ok = { '1': 5, '2': 10 };
  it('accepts a valid ballot', () => {
    expect(checkBallot({ role: 'csuite', performerId: null }, open, criteria, ok)).toMatchObject({ ok: true });
  });
  it('rejects own group', () => {
    expect(checkBallot({ role: 'performer', performerId: 1 }, open, criteria, ok)).toMatchObject({ ok: false, error: /own group/ });
  });
  it('allows a performer group to vote for another group', () => {
    expect(checkBallot({ role: 'performer', performerId: 2 }, open, criteria, ok).ok).toBe(true);
  });
  it('rejects when not open', () => {
    expect(checkBallot({ role: 'csuite', performerId: null }, { id: 1, votingStatus: 'closed' }, criteria, ok).ok).toBe(false);
    expect(checkBallot({ role: 'csuite', performerId: null }, { id: 1, votingStatus: 'pending' }, criteria, ok).ok).toBe(false);
  });
  it('rejects out of range, non-integer and missing marks', () => {
    const v = { role: 'csuite', performerId: null };
    expect(checkBallot(v, open, criteria, { '1': 6, '2': 10 }).ok).toBe(false);
    expect(checkBallot(v, open, criteria, { '1': -1, '2': 10 }).ok).toBe(false);
    expect(checkBallot(v, open, criteria, { '1': 2.5, '2': 10 }).ok).toBe(false);
    expect(checkBallot(v, open, criteria, { '1': 5 }).ok).toBe(false);
  });
  it('rejects admin voting', () => {
    expect(checkBallot({ role: 'admin', performerId: null }, open, criteria, ok).ok).toBe(false);
  });
});
