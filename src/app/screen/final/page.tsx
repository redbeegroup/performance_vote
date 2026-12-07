'use client';
import { FullscreenButton } from '@/components/FullscreenButton';
import { usePoll } from '@/lib/client';

type W = { groupCode: string; groupName: string; performanceTitle: string; companyName: string; total: number };
type Slot = { prize: string; presenter: string; revealed: boolean; winners: W[] };
type Data = { view: string; title: string; step: number; max: number; slots: Slot[] };

export default function Final() {
  const { data } = usePoll<Data>('admin/screen/final', 1500);
  if (!data) return null;
  const grand = data.view === 'grand';
  // Slots arrive in reveal order (lowest prize first); show them with the top prize first.
  const slots = [...data.slots].reverse();

  return (
    <main className="flex min-h-dvh flex-col px-[5vw] py-[4vh]">
      <header className="text-center">
        <p className="text-[1.4vw] font-semibold uppercase tracking-[0.35em] text-gold-400">Management Retreat · Performance Awards</p>
        <h1 className="mt-[1vh] text-[4.6vw] font-bold leading-tight">{grand ? 'Grand Prize' : data.title}</h1>
        {!grand && <p className="text-[1.6vw] text-slate-400">Company prizes</p>}
      </header>

      <div className={`flex flex-1 justify-center gap-[2vw] py-[5vh] ${grand ? 'flex-col items-center' : 'items-stretch'}`}>
        {slots.length === 0 && <p className="text-[2vw] text-slate-400">No prizes to show.</p>}
        {slots.map((s, i) => {
          const top = i === 0;
          return (
            <section key={s.prize} className={`flex min-h-[46vh] flex-1 flex-col items-center justify-center rounded-[1.5vw] border p-[2vw] text-center ${grand ? 'w-[70vw] flex-none' : ''} ${s.revealed ? (top ? 'border-gold-400 bg-gold-500/10 shadow-[0_0_6vw_rgba(224,169,46,0.25)]' : 'border-white/20 bg-white/5') : 'border-dashed border-white/15'}`}>
              <p className={`font-bold uppercase tracking-[0.2em] ${top ? 'text-[2.2vw] text-gold-400' : 'text-[1.8vw] text-slate-300'}`}>{s.prize}</p>
              {!s.revealed ? (
                <p className="shimmer mt-[3vh] text-[6vw] font-bold text-white/30">?</p>
              ) : s.winners.length === 0 ? (
                <p className="mt-[3vh] text-[1.6vw] text-slate-400">Not awarded</p>
              ) : (
                <div className="rise mt-[2vh] space-y-[3vh]">
                  {s.winners.map((w) => (
                    <div key={w.groupCode}>
                      <p className={`font-bold leading-[1.1] ${grand ? 'text-[7vw]' : s.winners.length > 1 ? 'text-[2.6vw]' : 'text-[3.6vw]'}`}>{w.groupName}</p>
                      <p className={`text-gold-300 ${grand ? 'text-[2vw]' : 'text-[1.3vw]'}`}>{[grand ? w.companyName : '', w.groupCode !== w.groupName ? w.groupCode : ''].filter(Boolean).join(' · ')}</p>
                      {w.performanceTitle && <p className={`mt-[0.5vh] text-slate-200 ${grand ? 'text-[2.6vw]' : 'text-[1.5vw]'}`}>{w.performanceTitle}</p>}
                      <p className={`mt-[1vh] tabular-nums ${grand ? 'text-[2.6vw]' : 'text-[1.7vw]'}`}><b>{w.total}</b> <span className="text-slate-400">marks</span></p>
                    </div>
                  ))}
                  {s.winners.length > 1 && <p className="text-[1.2vw] uppercase tracking-widest text-slate-400">Shared prize, equal marks</p>}
                  {s.presenter && <p className="text-[1.3vw] text-slate-400">Presented by {s.presenter}</p>}
                </div>
              )}
            </section>
          );
        })}
      </div>
      <FullscreenButton />
    </main>
  );
}
