'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/client';

const groups: [string, [string, string][]][] = [
  ['Event day', [['/admin/control', 'Voting control'], ['/admin/results', 'Results']]],
  ['Setup', [['/admin/companies', 'Companies'], ['/admin/performers', 'Performers'], ['/admin/voters', 'Voters & invites'], ['/admin/criteria', 'Marking rules'], ['/admin/prizes', 'Prizes'], ['/admin/settings', 'SMTP & account']]],
];

export function AdminNav({ name }: { name: string }) {
  const path = usePathname();
  const logout = async () => { await api('auth/logout', 'POST'); window.location.href = '/login'; };
  return (
    <aside className="flex shrink-0 flex-col bg-stage-950 text-white md:min-h-dvh md:w-60">
      <div className="px-5 pb-3 pt-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-gold-400">Retreat Voting</p>
        <p className="mt-0.5 text-lg font-bold">Admin Portal</p>
      </div>
      <nav className="flex-1 px-3 pb-3">
        {groups.map(([g, items]) => (
          <div key={g} className="mt-3">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{g}</p>
            <div className="mt-1 flex flex-wrap gap-1 md:flex-col md:gap-0.5">
              {items.map(([href, label]) => <Link key={href} href={href} aria-current={path.startsWith(href) ? 'page' : undefined} className={`rounded-lg px-3 py-2 text-sm font-medium ${path.startsWith(href) ? 'bg-gold-500 text-stage-950' : 'text-slate-200 hover:bg-white/10'}`}>{label}</Link>)}
            </div>
          </div>
        ))}
        <div className="mt-3">
          <p className="px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Projector</p>
          <div className="mt-1 flex flex-wrap gap-1 md:flex-col md:gap-0.5">
            <a href="/screen/live" target="_blank" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/10">Live voting screen &#8599;</a>
            <a href="/screen/final" target="_blank" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/10">Final result screen &#8599;</a>
          </div>
        </div>
      </nav>
      <div className="border-t border-white/10 px-5 py-3 text-sm">
        <p className="truncate text-slate-400">{name}</p>
        <button onClick={logout} className="mt-1 font-semibold text-gold-400">Sign out</button>
      </div>
    </aside>
  );
}
