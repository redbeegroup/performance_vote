'use client';
import { useState } from 'react';
import { Page } from '@/components/Crud';
import { usePoll } from '@/lib/client';

type R = { id: number; rank: number; groupCode: string; groupName: string; performanceTitle: string; companyName: string; total: number; voterCount: number; csuiteTotal: number; performerTotal: number; criteria: number[] };
type PrizeRes = { prize: { id: number; name: string; presenter: string }; winners: R[] };
type Data = {
  criteria: { id: number; name: string; maxScore: number }[]; overall: R[]; grand: PrizeRes[];
  companies: { id: number; name: string; ranking: R[]; prizes: PrizeRes[] }[];
  performers: { id: number; groupCode: string; companyName: string }[]; voters: { id: number; name: string; title: string; role: string; performerId: number | null }[]; cells: Record<string, number>; voteCount: number;
};

export default function Results() {
  const { data, error } = usePoll<Data>('admin/results', 5000);
  const [tab, setTab] = useState('prizes');
  if (!data) return <p className="text-sm text-slate-500">{error || 'Loading...'}</p>;
  const tabs = [['prizes', 'Prize winners'], ['overall', 'Overall ranking'], ...data.companies.map((c) => [`c${c.id}`, c.name]), ['matrix', 'Voters x groups']];
  const company = data.companies.find((c) => `c${c.id}` === tab);

  return (
    <Page title="Results" intro="Visible to the admin only. Totals are the sum of all marks a group received. Equal totals share a rank." actions={<a className="btn-primary" href="/api/admin/export">Download Excel</a>}>
      <div className="mb-4 flex flex-wrap gap-1" role="tablist">
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={tab === k ? 'btn-primary' : 'btn-ghost'}>{l}</button>)}
      </div>

      {tab === 'prizes' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <PrizeCard title="Grand Prize (all groups)" prizes={data.grand} gold />
          {data.companies.map((c) => <PrizeCard key={c.id} title={c.name} prizes={c.prizes} />)}
        </div>
      )}
      {tab === 'overall' && <Ranking rows={data.overall} criteria={data.criteria} showCompany />}
      {company && <Ranking rows={company.ranking} criteria={data.criteria} />}
      {tab === 'matrix' && (
        <div className="card overflow-x-auto">
          <table className="w-full text-center">
            <thead className="border-b border-slate-200 bg-slate-50"><tr><th className="th sticky left-0 bg-slate-50">Voter</th>{data.performers.map((p) => <th key={p.id} className="th whitespace-nowrap text-center">{p.groupCode}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.voters.map((u) => (
                <tr key={u.id}>
                  <td className="td sticky left-0 whitespace-nowrap bg-white text-left font-medium">{u.name} <span className="text-xs text-slate-500">{u.title}</span></td>
                  {data.performers.map((p) => <td key={p.id} className={`td tabular-nums ${u.performerId === p.id ? 'bg-slate-100 text-slate-400' : ''}`}>{u.performerId === p.id ? 'x' : data.cells[`${u.id}:${p.id}`] ?? ''}</td>)}
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold"><td className="td sticky left-0 bg-slate-50 text-left">Total marks</td>{data.performers.map((p) => <td key={p.id} className="td tabular-nums">{data.overall.find((o) => o.id === p.id)?.total ?? 0}</td>)}</tr>
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}

function PrizeCard({ title, prizes, gold }: { title: string; prizes: PrizeRes[]; gold?: boolean }) {
  return (
    <div className={`card p-5 ${gold ? 'border-gold-500 bg-amber-50 lg:col-span-2' : ''}`}>
      <h2 className="font-bold">{title}</h2>
      <dl className="mt-3 space-y-2">
        {prizes.map((p) => (
          <div key={p.prize.id} className="flex gap-3 text-sm">
            <dt className="w-28 shrink-0 font-semibold text-slate-500">{p.prize.name}</dt>
            <dd className="min-w-0">{p.winners.length === 0 ? <span className="text-slate-400">No winner yet</span> : p.winners.map((w) => <p key={w.id}><b>{w.groupName}</b> <span className="text-slate-500">({w.groupCode}{w.performanceTitle && `, ${w.performanceTitle}`})</span> <span className="tabular-nums">{w.total} marks</span></p>)}</dd>
          </div>
        ))}
        {prizes.length === 0 && <p className="text-sm text-slate-400">No prizes set up.</p>}
      </dl>
    </div>
  );
}

function Ranking({ rows, criteria, showCompany }: { rows: R[]; criteria: Data['criteria']; showCompany?: boolean }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full">
        <thead className="border-b border-slate-200 bg-slate-50">
          <tr><th className="th">Rank</th><th className="th">Group</th>{showCompany && <th className="th">Company</th>}{criteria.map((c) => <th key={c.id} className="th text-right" title={c.name}>{c.name}</th>)}<th className="th text-right">C-Suite</th><th className="th text-right">Groups</th><th className="th text-right">Total</th><th className="th text-right">Voters</th></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="td text-lg font-bold tabular-nums">{r.rank || <span className="text-sm font-normal text-slate-400">no votes</span>}</td>
              <td className="td"><span className="font-semibold">{r.groupName}</span><span className="block text-xs text-slate-500">{r.groupCode}{r.performanceTitle && ` · ${r.performanceTitle}`}</span></td>
              {showCompany && <td className="td">{r.companyName}</td>}
              {r.criteria.map((v, i) => <td key={i} className="td text-right tabular-nums">{v}</td>)}
              <td className="td text-right tabular-nums">{r.csuiteTotal}</td><td className="td text-right tabular-nums">{r.performerTotal}</td>
              <td className="td text-right text-lg font-bold tabular-nums">{r.total}</td><td className="td text-right tabular-nums text-slate-500">{r.voterCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
