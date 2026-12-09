'use client';
import { useState } from 'react';
import { Page, Status } from '@/components/Crud';
import { api, usePoll } from '@/lib/client';

type P = { id: number; groupCode: string; groupName: string; performanceTitle: string; companyName: string; votingStatus: string; expected: number; voted: number; missing: string[] };
type Data = { performers: P[]; singleOpen: boolean; showMarks: boolean; projector: { view: string; companyId: number | null; step: number }; companies: { id: number; name: string }[]; reveal: { title: string; step: number; max: number; prizes: string[] } };

export default function Control() {
  const { data, reload, error } = usePoll<Data>('admin/control', 2000);
  const [show, setShow] = useState<number | null>(null);
  const act = async (body: object) => { try { await api('admin/control', 'POST', body); await reload(); } catch (e) { alert((e as Error).message); } };
  if (!data) return <p className="text-sm text-slate-500">{error || 'Loading...'}</p>;
  const { reveal, projector } = data;
  const next = reveal.step < reveal.max ? reveal.prizes[reveal.step] : null;

  async function resetVotes() {
    const typed = prompt('This deletes ALL votes and sets every group back to "not started". Use it only after a rehearsal.\n\nType RESET to confirm.');
    if (typed === null) return;
    try { await api('admin/reset-votes', 'POST', { confirm: typed }); await reload(); } catch (e) { alert((e as Error).message); }
  }

  return (
    <Page title="Voting control" intro="Open a group when its performance ends and close it after a short voting window. Voters can only mark a group while it is open.">
      <div className="card mb-5 flex flex-wrap items-center justify-between gap-3 p-4">
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-4 w-4" checked={data.singleOpen} onChange={(e) => act({ action: 'singleOpen', value: e.target.checked })} /> Only one group open at a time (opening a group closes the one before)</label>
        <button className="btn-danger" onClick={resetVotes}>Reset all votes</button>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-slate-200 bg-slate-50"><tr><th className="th">Group</th><th className="th">Performance</th><th className="th">Status</th><th className="th w-64">Votes received</th><th className="th" /></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {data.performers.map((p) => (
              <tr key={p.id} className={p.votingStatus === 'open' ? 'bg-emerald-50' : ''}>
                <td className="td"><span className="font-semibold">{p.groupName}</span><span className="block text-xs text-slate-500">{p.companyName}{p.groupCode !== p.groupName && ` · ${p.groupCode}`}</span></td>
                <td className="td">{p.performanceTitle}</td>
                <td className="td"><Status value={p.votingStatus} label={p.votingStatus === 'pending' ? 'not started' : p.votingStatus} /></td>
                <td className="td">
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-emerald-500" style={{ width: `${p.expected ? (p.voted / p.expected) * 100 : 0}%` }} /></div>
                    <span className="w-14 text-right text-sm tabular-nums">{p.voted} / {p.expected}</span>
                  </div>
                  {p.votingStatus !== 'pending' && p.missing.length > 0 && <button className="mt-1 text-xs font-semibold text-sky-700" onClick={() => setShow(show === p.id ? null : p.id)}>{show === p.id ? 'Hide' : `Show ${p.missing.length} not voted`}</button>}
                  {show === p.id && <p className="mt-1 text-xs text-slate-600">{p.missing.join(', ')}</p>}
                </td>
                <td className="td whitespace-nowrap text-right">
                  {p.votingStatus === 'open' ? <button className="btn-primary" onClick={() => act({ action: 'close', performerId: p.id })}>Close voting</button>
                    : <button className="btn-gold" onClick={() => act({ action: 'open', performerId: p.id })}>{p.votingStatus === 'closed' ? 'Reopen' : 'Open voting'}</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mb-2 mt-9 text-lg font-bold">Final result screen (projector)</h2>
      <div className="card p-5">
        <p className="text-sm text-slate-600">Open the <a className="font-semibold text-sky-700 underline" href="/screen/final" target="_blank">final result screen</a> on the projector, choose what to show, then reveal one prize at a time. Nothing is shown until you reveal it.</p>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="What to show">
          {data.companies.map((c) => {
            const on = projector.view === 'company' && projector.companyId === c.id;
            return <button key={c.id} aria-pressed={on} className={on ? 'btn-primary' : 'btn-ghost'} onClick={() => act({ action: 'projector', view: 'company', companyId: c.id })}>{c.name}</button>;
          })}
          <button aria-pressed={projector.view === 'grand'} className={projector.view === 'grand' ? 'btn-gold' : 'btn-ghost'} onClick={() => act({ action: 'projector', view: 'grand' })}>Grand Prize</button>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-4 w-4" checked={data.showMarks} onChange={(e) => act({ action: 'showMarks', value: e.target.checked })} /> Show marks on the final result screen <span className="font-normal text-slate-500">(off: only the winners' names are shown)</span></label>
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 p-4">
          <div className="mr-auto">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Showing</p>
            <p className="text-lg font-bold">{reveal.title || 'Nothing to show'} <span className="text-sm font-normal text-slate-500">{reveal.step} of {reveal.max} revealed</span></p>
          </div>
          <button className="btn-ghost" disabled={reveal.step === 0} onClick={() => act({ action: 'revealBack' })}>Hide last</button>
          <button className="btn-ghost" disabled={reveal.step === 0} onClick={() => act({ action: 'revealReset' })}>Hide all</button>
          <button className="btn-gold !px-5 !py-2.5" disabled={!next} onClick={() => act({ action: 'revealNext' })}>{next ? `Reveal ${next}` : 'All revealed'}</button>
        </div>
      </div>
    </Page>
  );
}
