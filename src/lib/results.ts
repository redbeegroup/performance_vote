// Pure scoring and ranking logic. No database access here so it can be unit tested.

export type PerformerLite = { id: number; groupCode: string; groupName: string; performanceTitle: string; companyId: number; companyName: string };
export type VoteLite = { voterId: number; performerId: number; criterionId: number; score: number };
export type CriterionLite = { id: number; name: string; maxScore: number };
export type PrizeLite = { id: number; name: string; scope: string; rank: number; presenter: string };

export type Ranked = PerformerLite & { total: number; voterCount: number; rank: number };

/** Dense ranking: equal totals share a rank and the next rank is not skipped (1, 2, 2, 3). */
export function denseRank<T extends { total: number }>(rows: T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.total - a.total);
  let rank = 0;
  let prev: number | null = null;
  return sorted.map((r) => {
    if (prev === null || r.total !== prev) rank += 1;
    prev = r.total;
    return { ...r, rank };
  });
}

export function totals(performers: PerformerLite[], votes: VoteLite[]) {
  const sum = new Map<number, number>();
  const voters = new Map<number, Set<number>>();
  for (const v of votes) {
    sum.set(v.performerId, (sum.get(v.performerId) ?? 0) + v.score);
    if (!voters.has(v.performerId)) voters.set(v.performerId, new Set());
    voters.get(v.performerId)!.add(v.voterId);
  }
  return performers.map((p) => ({ ...p, total: sum.get(p.id) ?? 0, voterCount: voters.get(p.id)?.size ?? 0 }));
}

/** Groups nobody has voted for yet are not ranked (rank 0) and can never win a prize. */
function rankVoted(rows: ReturnType<typeof totals>): Ranked[] {
  return [...denseRank(rows.filter((r) => r.voterCount > 0)), ...rows.filter((r) => r.voterCount === 0).map((r) => ({ ...r, rank: 0 }))];
}

export function overallRanking(performers: PerformerLite[], votes: VoteLite[]): Ranked[] {
  return rankVoted(totals(performers, votes));
}

export function companyRanking(performers: PerformerLite[], votes: VoteLite[], companyId: number): Ranked[] {
  return rankVoted(totals(performers, votes).filter((p) => p.companyId === companyId));
}

export type PrizeResult = { prize: PrizeLite; winners: Ranked[] };

/** Company prizes: prize with rank N goes to every group at dense rank N inside that company. */
export function companyPrizes(performers: PerformerLite[], votes: VoteLite[], prizes: PrizeLite[], companyId: number): PrizeResult[] {
  const ranked = companyRanking(performers, votes, companyId);
  return prizes
    .filter((p) => p.scope === 'company')
    .sort((a, b) => a.rank - b.rank)
    .map((prize) => ({ prize, winners: ranked.filter((r) => r.rank === prize.rank) }));
}

/** Grand prize: top dense rank across all groups. The winner keeps its company placing too. */
export function grandPrizes(performers: PerformerLite[], votes: VoteLite[], prizes: PrizeLite[]): PrizeResult[] {
  const ranked = overallRanking(performers, votes);
  return prizes
    .filter((p) => p.scope === 'grand')
    .sort((a, b) => a.rank - b.rank)
    .map((prize) => ({ prize, winners: ranked.filter((r) => r.rank === prize.rank) }));
}

export type VoteCheck = { ok: true; scores: { criterionId: number; score: number }[] } | { ok: false; error: string };

/** Validates one ballot against the rules. Server-side source of truth. */
export function checkBallot(
  voter: { role: string; performerId: number | null },
  performer: { id: number; votingStatus: string } | null,
  criteria: CriterionLite[],
  input: unknown,
): VoteCheck {
  if (voter.role !== 'csuite' && voter.role !== 'performer') return { ok: false, error: 'This account cannot vote.' };
  if (!performer) return { ok: false, error: 'Group not found.' };
  if (voter.role === 'performer' && voter.performerId === performer.id) return { ok: false, error: 'You cannot vote for your own group.' };
  if (performer.votingStatus !== 'open') return { ok: false, error: 'Voting is not open for this group.' };
  if (!input || typeof input !== 'object') return { ok: false, error: 'Missing scores.' };
  const raw = input as Record<string, unknown>;
  const scores: { criterionId: number; score: number }[] = [];
  for (const c of criteria) {
    const s = raw[String(c.id)];
    if (typeof s !== 'number' || !Number.isInteger(s)) return { ok: false, error: `Please give a mark for "${c.name}".` };
    if (s < 0 || s > c.maxScore) return { ok: false, error: `"${c.name}" must be between 0 and ${c.maxScore}.` };
    scores.push({ criterionId: c.id, score: s });
  }
  return { ok: true, scores };
}
