'use client';
import { useState } from 'react';
import { Crud, Page, Status } from '@/components/Crud';
import { api, usePoll } from '@/lib/client';

type V = { id: number; role: string; name: string; title: string; email: string; invite: string };

export default function Voters() {
  const { data, reload } = usePoll<V[]>('admin/voters');
  const [busy, setBusy] = useState<number | 'all' | null>(null);
  const [report, setReport] = useState<{ name: string; ok: boolean; error?: string }[] | null>(null);
  const [err, setErr] = useState('');

  async function send(userIds: number[] | 'pending', key: number | 'all') {
    setBusy(key); setErr(''); setReport(null);
    try { const r = await api('admin/invites', 'POST', { userIds }); setReport(r.results); await reload(); }
    catch (e) { setErr((e as Error).message); }
    setBusy(null);
  }
  async function signOut(v: V) {
    if (!confirm(`Sign ${v.name} out of their device?`)) return;
    await api('admin/signout', 'POST', { userId: v.id });
  }
  const pending = data?.filter((v) => v.email && v.invite !== 'active').length ?? 0;

  return (
    <Page title="Voters & invites" intro="C-Suite voters can vote for every group. Performer group accounts are created on the Performers page. An invite email carries a personal link where the voter creates a password. Each account stays active on the latest device only.">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">C-Suite voters</h2>
      <Crud path="admin/voters" addLabel="Add C-Suite voter" filter={(r) => r.role === 'csuite'} onChange={reload} columns={[
        { key: 'name', label: 'Name', required: true },
        { key: 'title', label: 'Title' },
        { key: 'email', label: 'Email', type: 'email' },
        { key: 'sortOrder', label: 'Order', type: 'number', width: '70px' },
      ]} />

      <div className="mb-2 mt-9 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Invitations (all voters)</h2>
        <button className="btn-gold" disabled={busy !== null || pending === 0} onClick={() => send('pending', 'all')}>{busy === 'all' ? 'Sending...' : `Send invite to all not yet active (${pending})`}</button>
      </div>
      {err && <p className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{err}</p>}
      {report && (
        <div className="mb-3 rounded-lg border border-slate-200 bg-white p-3 text-sm" role="status">
          <p className="font-semibold">{report.filter((r) => r.ok).length} sent, {report.filter((r) => !r.ok).length} failed</p>
          {report.filter((r) => !r.ok).map((r) => <p key={r.name} className="text-red-700">{r.name}: {r.error}</p>)}
        </div>
      )}
      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-slate-200 bg-slate-50"><tr><th className="th">Voter</th><th className="th">Type</th><th className="th">Email</th><th className="th">Status</th><th className="th" /></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {data?.map((v) => (
              <tr key={v.id}>
                <td className="td font-medium">{v.name} <span className="text-slate-500">{v.title}</span></td>
                <td className="td">{v.role === 'csuite' ? 'C-Suite' : 'Performer group'}</td>
                <td className="td">{v.email || <span className="text-slate-400">none</span>}</td>
                <td className="td"><Status value={v.invite} /></td>
                <td className="td whitespace-nowrap text-right">
                  <button className="btn-ghost !px-2.5 !py-1" disabled={!v.email || busy !== null} onClick={() => send([v.id], v.id)}>{busy === v.id ? 'Sending...' : v.invite === 'active' ? 'Send password reset' : v.invite === 'invited' ? 'Resend invite' : 'Send invite'}</button>{' '}
                  {v.invite === 'active' && <button className="btn-ghost !px-2.5 !py-1" onClick={() => signOut(v)}>Sign out device</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Page>
  );
}
