'use client';
import Link from 'next/link';
import { api, usePoll } from '@/lib/client';

type P = { id: number; groupCode: string; groupName: string; performanceTitle: string; companyName: string; status: string; own: boolean; myTotal: number | null };
type State = { user: { name: string; title: string; role: string }; criteria: { maxScore: number }[]; performers: P[] };

export default function VoteHome() {
  const { data, error } = usePoll<State>('voter/state', 3000);
  if (!data) return <p className="p-8 text-center text-slate-400">{error || 'Loading...'}</p>;
  const max = data.criteria.reduce((a, c) => a + c.maxScore, 0);
  const open = data.performers.filter((p) => p.status === 'open' && !p.own);
  const rest = data.performers.filter((p) => !(p.status === 'open' && !p.own));
  const companies = [...new Set(rest.map((p) => p.companyName))];
  const logout = async () => { await api('auth/logout', 'POST'); window.location.href = '/login'; };

  return (
    <main className="mx-auto max-w-md px-4 pb-16 pt-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-gold-400">Performance Voting</p>
          <h1 className="mt-1 text-xl font-bold leading-tight">{data.user.name}</h1>
          {data.user.title && <p className="text-sm text-slate-400">{data.user.title}</p>}
        </div>
        <button onClick={logout} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-300">Sign out</button>
      </header>

      <section className="mt-6" aria-live="polite">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Open for voting now</h2>
        {open.length === 0 ? (
          <div className="mt-2 rounded-2xl border border-dashed border-white/15 p-6 text-center">
            <p className="font-semibold">No group is open right now</p>
            <p className="mt-1 text-sm text-slate-400">This page updates by itself when the next performance opens.</p>
          </div>
        ) : open.map((p) => (
          <Link key={p.id} href={`/vote/${p.id}`} className="mt-2 block rounded-2xl border-2 border-gold-500 bg-stage-800 p-4 active:bg-stage-700">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gold-400">{p.companyName} · {p.groupCode}</p>
                <p className="truncate text-lg font-bold">{p.groupName}</p>
                {p.performanceTitle && <p className="text-sm text-slate-300">{p.performanceTitle}</p>}
              </div>
              <span className="shrink-0 rounded-xl bg-gold-500 px-4 py-2.5 text-sm font-bold text-stage-950">{p.myTotal === null ? 'Vote' : 'Edit'}</span>
            </div>
            {p.myTotal !== null && <p className="mt-2 text-sm text-emerald-300">Your marks: {p.myTotal} / {max}. You can change them until voting closes.</p>}
          </Link>
        ))}
      </section>

      {companies.map((c) => (
        <section key={c} className="mt-7">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">{c}</h2>
          <ul className="mt-2 divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-stage-900">
            {rest.filter((p) => p.companyName === c).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{p.groupName} <span className="text-xs font-normal text-slate-500">{p.groupCode !== p.groupName && p.groupCode}</span></p>
                  {p.performanceTitle && <p className="truncate text-xs text-slate-400">{p.performanceTitle}</p>}
                </div>
                <Badge p={p} max={max} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

function Badge({ p, max }: { p: P; max: number }) {
  if (p.own) return <span className="pill shrink-0 bg-white/10 text-slate-300">Your group</span>;
  if (p.myTotal !== null) return <span className="pill shrink-0 bg-emerald-500/15 text-emerald-300">Voted {p.myTotal}/{max}</span>;
  if (p.status === 'closed') return <span className="pill shrink-0 bg-red-500/15 text-red-300">Closed, not voted</span>;
  return <span className="pill shrink-0 bg-white/5 text-slate-400">Waiting</span>;
}
