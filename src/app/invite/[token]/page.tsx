'use client';
import { use, useEffect, useState } from 'react';
import { AuthShell, darkInput, darkLabel } from '@/components/AuthShell';
import { api } from '@/lib/client';

export default function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [info, setInfo] = useState<{ name: string; email: string } | null>(null);
  const [invalid, setInvalid] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api(`invite/${token}`).then(setInfo).catch((e) => setInvalid(e.message)); }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError('The two passwords do not match.');
    setBusy(true); setError('');
    try { const r = await api(`invite/${token}`, 'POST', { password }); window.location.href = r.redirect; }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }

  if (invalid) return <AuthShell title="Invite link not valid"><p className="text-sm text-slate-300">{invalid}</p><a href="/login" className="btn-gold mt-5 w-full">Go to sign in</a></AuthShell>;
  if (!info) return <AuthShell title="Checking your invite..."><p className="text-sm text-slate-400">One moment.</p></AuthShell>;

  return (
    <AuthShell title={`Welcome, ${info.name}`} subtitle={`Create a password for ${info.email}. You will use it to sign in on your voting device.`}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className={darkLabel} htmlFor="pw">New password</label>
          <input id="pw" className={darkInput} type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
          <p className="mt-1 text-xs text-slate-400">At least 8 characters.</p>
        </div>
        <div>
          <label className={darkLabel} htmlFor="pw2">Repeat password</label>
          <input id="pw2" className={darkInput} type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {error && <p className="text-sm text-red-300" role="alert">{error}</p>}
        <button className="btn-gold w-full !py-3 !text-base" disabled={busy}>{busy ? 'Saving...' : 'Create password and continue'}</button>
      </form>
    </AuthShell>
  );
}
