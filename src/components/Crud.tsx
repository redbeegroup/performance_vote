'use client';
import { useState } from 'react';
import { api, usePoll } from '@/lib/client';

export type Col = { key: string; label: string; type?: 'text' | 'number' | 'email' | 'select'; options?: { value: string | number; label: string }[]; required?: boolean; placeholder?: string; render?: (row: any) => React.ReactNode; readOnly?: boolean; width?: string };

export function Crud({ path, columns, select, filter, addLabel = 'Add', locked, defaults = {}, onChange, empty = 'Nothing here yet.' }: {
  path: string; columns: Col[]; select?: (d: any) => any[]; filter?: (row: any) => boolean; addLabel?: string; locked?: string; defaults?: Record<string, unknown>; onChange?: () => void; empty?: string;
}) {
  const { data, error, reload } = usePoll<any>(path);
  const [editing, setEditing] = useState<any | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const rows: any[] = data ? (select ? select(data) : data).filter(filter ?? (() => true)) : [];
  const editable = columns.filter((c) => !c.readOnly);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const body: Record<string, unknown> = {};
      for (const c of editable) body[c.key] = c.type === 'number' || (c.type === 'select' && typeof c.options?.[0]?.value === 'number') ? Number(editing[c.key]) : editing[c.key] ?? '';
      await api(editing.id ? `${path}/${editing.id}` : path, editing.id ? 'PUT' : 'POST', body);
      setEditing(null); await reload(); onChange?.();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  async function remove(row: any) {
    if (!confirm(`Delete "${row[columns[0].key]}"? This cannot be undone.`)) return;
    try { await api(`${path}/${row.id}`, 'DELETE'); await reload(); onChange?.(); } catch (e) { alert((e as Error).message); }
  }
  const blank = () => Object.fromEntries(editable.map((c) => [c.key, defaults[c.key] ?? (c.type === 'select' ? c.options?.[0]?.value ?? '' : c.type === 'number' ? 0 : '')]));

  return (
    <div>
      {locked && <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{locked}</p>}
      {error && <p className="mb-3 text-sm text-red-700">{error}</p>}
      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>{columns.map((c) => <th key={c.key} className="th" style={{ width: c.width }}>{c.label}</th>)}<th className="th w-36 text-right">{!locked && <button className="btn-primary !py-1.5" onClick={() => { setErr(''); setEditing(blank()); }}>+ {addLabel}</button>}</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                {columns.map((c) => <td key={c.key} className="td">{c.render ? c.render(r) : c.type === 'select' ? c.options?.find((o) => o.value === r[c.key])?.label ?? r[c.key] : String(r[c.key] ?? '')}</td>)}
                <td className="td whitespace-nowrap text-right">{!locked && <><button className="btn-ghost !px-2.5 !py-1" onClick={() => { setErr(''); setEditing({ ...r }); }}>Edit</button> <button className="btn-danger !px-2.5 !py-1" onClick={() => remove(r)}>Delete</button></>}</td>
              </tr>
            ))}
            {data && rows.length === 0 && <tr><td className="td py-8 text-center text-slate-500" colSpan={columns.length + 1}>{empty}</td></tr>}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <form onSubmit={save} className="card w-full max-w-md p-5">
            <h3 className="text-lg font-bold">{editing.id ? 'Edit' : addLabel}</h3>
            <div className="mt-4 space-y-3">
              {editable.map((c, i) => (
                <div key={c.key}>
                  <label className="label" htmlFor={`f-${c.key}`}>{c.label}</label>
                  {c.type === 'select' ? (
                    <select id={`f-${c.key}`} className="input" value={editing[c.key] ?? ''} onChange={(e) => setEditing({ ...editing, [c.key]: e.target.value })}>
                      {c.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  ) : (
                    <input id={`f-${c.key}`} autoFocus={i === 0} className="input" type={c.type ?? 'text'} required={c.required} placeholder={c.placeholder} value={editing[c.key] ?? ''} onChange={(e) => setEditing({ ...editing, [c.key]: e.target.value })} />
                  )}
                </div>
              ))}
            </div>
            {err && <p className="mt-3 text-sm text-red-700" role="alert">{err}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function Page({ title, intro, actions, children }: { title: string; intro?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{title}</h1>{intro && <p className="mt-1 max-w-3xl text-sm text-slate-600">{intro}</p>}</div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

const tone: Record<string, string> = { active: 'bg-emerald-100 text-emerald-800', invited: 'bg-sky-100 text-sky-800', 'not invited': 'bg-amber-100 text-amber-800', 'no email': 'bg-slate-100 text-slate-600', open: 'bg-emerald-100 text-emerald-800', closed: 'bg-slate-200 text-slate-700', pending: 'bg-amber-100 text-amber-800' };
export const Status = ({ value, label }: { value: string; label?: string }) => <span className={`pill ${tone[value] ?? 'bg-slate-100 text-slate-600'}`}>{label ?? value}</span>;
