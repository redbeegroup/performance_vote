'use client';
import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { api, usePoll } from '@/lib/client';

type C = { id: number; name: string; maxScore: number };
type P = { id: number; groupCode: string; groupName: string; performanceTitle: string; companyName: string; status: string; own: boolean; scores: Record<number, number> | null };

export default function Ballot({ params }: { params: Promise<{ id: string }> }) {
  const id = Number(use(params).id);
  const { data } = usePoll<{ criteria: C[]; performers: P[] }>('voter/state', 3000);
  const [scores, setScores] = useState<Record<number, number>>({});
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const p = data?.performers.find((x) => x.id === id);
  useEffect(() => { if (p && !loaded) { setScores(p.scores ?? {}); setLoaded(true); } }, [p, loaded]);

  if (!data) return <p className="p-8 text-center text-slate-400">Loading...</p>;
  const back = <Link href="/vote" className="btn-gold mt-6 w-full !py-3">Back to list</Link>;
  if (!p || p.own) return <Msg title={p?.own ? 'You cannot vote for your own group' : 'Group not found'}>{back}</Msg>;

  const criteria = data.criteria;
  const max = criteria.reduce((a, c) => a + c.maxScore, 0);
  const total = criteria.reduce((a, c) => a + (scores[c.id] ?? 0), 0);
  const missing = criteria.filter((c) => scores[c.id] === undefined);

  if (saved) return <Msg title="Marks saved" tone="ok"><p className="mt-2 text-slate-300">You gave <b className="text-white">{p.groupName}</b> {total} out of {max}.</p>{back}</Msg>;
  if (p.status !== 'open') return <Msg title={p.status === 'closed' ? 'Voting has closed for this group' : 'Voting is not open yet for this group'}>{back}</Msg>;

  async function submit() {
    setBusy(true); setError('');
    try { await api('voter/vote', 'POST', { performerId: id, scores }); setSaved(true); }
    catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-40 pt-4">
      <Link href="/vote" className="text-sm font-semibold text-slate-400">&larr; All groups</Link>
      <header className="mt-3 rounded-2xl bg-stage-800 p-4">
        <p className="text-xs font-semibold text-gold-400">{p.companyName} · {p.groupCode}</p>
        <h1 className="text-2xl font-bold leading-tight">{p.groupName}</h1>
        {p.performanceTitle && <p className="mt-1 text-slate-300">{p.performanceTitle}</p>}
      </header>

      <div className="mt-4 space-y-4">
        {criteria.map((c, i) => {
          const v = scores[c.id];
          const set = (n: number) => setScores((s) => ({ ...s, [c.id]: n }));
          return (
            <fieldset key={c.id} className={`rounded-2xl border p-4 ${v === undefined ? 'border-white/10 bg-stage-900' : 'border-gold-500/50 bg-stage-900'}`}>
              <legend className="sr-only">{c.name}</legend>
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold leading-snug"><span className="text-slate-500">{i + 1}.</span> {c.name}</p>
                <p className="shrink-0 tabular-nums"><span className="text-3xl font-bold text-gold-400">{v ?? '–'}</span><span className="text-sm text-slate-400"> / {c.maxScore}</span></p>
              </div>
              <input type="range" className="mark mt-1" min={0} max={c.maxScore} step={1} value={v ?? 0} aria-label={`${c.name}, 0 to ${c.maxScore}`}
                style={{ ['--fill' as string]: `${((v ?? 0) / c.maxScore) * 100}%` }}
                onChange={(e) => set(Number(e.target.value))} onPointerDown={() => v === undefined && set(0)} />
              <div className="mt-1 grid gap-1" style={{ gridTemplateColumns: `repeat(${c.maxScore + 1}, minmax(0, 1fr))` }}>
                {Array.from({ length: c.maxScore + 1 }, (_, n) => (
                  <button key={n} type="button" onClick={() => set(n)} aria-pressed={v === n}
                    className={`h-11 rounded-lg text-sm font-bold tabular-nums ${v === n ? 'bg-gold-500 text-stage-950' : v !== undefined && n < v ? 'bg-gold-500/25 text-gold-300' : 'bg-white/5 text-slate-300'}`}>{n}</button>
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-white/10 bg-stage-950/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <div className="mx-auto max-w-md">
          {error && <p className="mb-2 text-sm text-red-300" role="alert">{error}</p>}
          <div className="flex items-center gap-4">
            <p className="tabular-nums"><span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">Total</span><span className="text-3xl font-bold">{total}</span><span className="text-slate-400"> / {max}</span></p>
            <button onClick={submit} disabled={busy || missing.length > 0} className="btn-gold flex-1 !py-3.5 !text-base">
              {busy ? 'Saving...' : missing.length ? `${missing.length} more to mark` : p.scores ? 'Update marks' : 'Submit marks'}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

function Msg({ title, tone, children }: { title: string; tone?: 'ok'; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 text-center">
      {tone === 'ok' && <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-3xl text-emerald-300">&#10003;</div>}
      <h1 className="text-2xl font-bold">{title}</h1>
      {children}
    </main>
  );
}
