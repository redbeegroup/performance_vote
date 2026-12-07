'use client';
import { FullscreenButton } from '@/components/FullscreenButton';
import { usePoll } from '@/lib/client';

type P = { id: number; groupCode: string; groupName: string; performanceTitle: string; companyName: string; expected: number; voted: number };

export default function Live() {
  const { data } = usePoll<{ open: P[]; closed: number; total: number }>('admin/screen/live', 2000);
  return (
    <main className="flex min-h-dvh flex-col px-[5vw] py-[4vh]">
      <header className="flex items-baseline justify-between">
        <p className="text-[1.4vw] font-semibold uppercase tracking-[0.35em] text-gold-400">Management Retreat · Performance Voting</p>
        {data && <p className="text-[1.4vw] text-slate-400">{data.closed} of {data.total} performances completed</p>}
      </header>
      <div className="flex flex-1 flex-col items-center justify-center gap-[4vh] text-center">
        {!data ? null : data.open.length === 0 ? (
          <>
            <p className="text-[5vw] font-bold leading-tight">Voting is closed</p>
            <p className="shimmer text-[2vw] text-slate-300">Please wait for the next performance</p>
          </>
        ) : data.open.map((p) => (
          <section key={p.id} className="rise w-full">
            <p className="inline-block rounded-full bg-emerald-500 px-[2vw] py-[0.6vh] text-[1.6vw] font-bold uppercase tracking-widest text-stage-950">Voting open now</p>
            <p className="mt-[3vh] text-[2.2vw] font-semibold text-gold-400">{p.companyName} · {p.groupCode}</p>
            <h1 className="text-[7vw] font-bold leading-[1.05]">{p.groupName}</h1>
            {p.performanceTitle && <p className="mt-[1.5vh] text-[3vw] text-slate-200">{p.performanceTitle}</p>}
            <div className="mx-auto mt-[5vh] w-[60vw]">
              <div className="h-[2.2vh] overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gold-500 transition-all duration-700" style={{ width: `${p.expected ? (p.voted / p.expected) * 100 : 0}%` }} /></div>
              <p className="mt-[1.5vh] text-[2.4vw] tabular-nums"><b>{p.voted}</b> <span className="text-slate-400">of {p.expected} voters have voted</span></p>
            </div>
          </section>
        ))}
      </div>
      <FullscreenButton />
    </main>
  );
}
