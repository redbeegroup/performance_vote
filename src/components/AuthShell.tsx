export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-stage-950 px-5 py-10 text-white">
      <div className="w-full max-w-sm">
        <p className="text-center text-xs font-semibold uppercase tracking-[0.3em] text-gold-400">Management Retreat</p>
        <h1 className="mt-2 text-center text-2xl font-bold">Performance Voting</h1>
        <div className="mt-8 rounded-2xl border border-white/10 bg-stage-900 p-6 shadow-2xl">
          <h2 className="text-lg font-semibold">{title}</h2>
          {subtitle && <p className="mt-1 text-sm text-slate-300">{subtitle}</p>}
          <div className="mt-5">{children}</div>
        </div>
      </div>
    </main>
  );
}
export const darkInput = 'w-full rounded-xl border border-white/15 bg-stage-950 px-4 py-3 text-base text-white outline-none placeholder:text-slate-500 focus:border-gold-400';
export const darkLabel = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400';
