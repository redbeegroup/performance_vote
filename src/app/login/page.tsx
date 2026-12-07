'use client';
import { useEffect, useState } from 'react';
import { AuthShell, darkInput, darkLabel } from '@/components/AuthShell';
import { api } from '@/lib/client';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get('reason');
    if (reason === 'other-device') setNotice('You were signed out because this account signed in on another device. Only the latest device stays active.');
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try { const r = await api('auth/login', 'POST', { email, password }); window.location.href = r.redirect; }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }

  return (
    <AuthShell title="Sign in">
      {notice && <p className="mb-4 rounded-lg border border-gold-500/40 bg-gold-500/10 p-3 text-sm text-gold-300" role="status">{notice}</p>}
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className={darkLabel} htmlFor="email">Email</label>
          <input id="email" className={darkInput} type="email" autoComplete="username" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className={darkLabel} htmlFor="password">Password</label>
          <input id="password" className={darkInput} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p className="text-sm text-red-300" role="alert">{error}</p>}
        <button className="btn-gold w-full !py-3 !text-base" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
      </form>
      <p className="mt-5 text-xs text-slate-400">Signing in here signs this account out of any other device.</p>
    </AuthShell>
  );
}
