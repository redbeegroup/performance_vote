'use client';
import { useEffect, useState } from 'react';
import { Page } from '@/components/Crud';
import { api } from '@/lib/client';

export default function Settings() {
  const [s, setS] = useState<any>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [testTo, setTestTo] = useState('');
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState('');
  const [pw, setPw] = useState({ current: '', next: '' });
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { api('admin/smtp').then((d) => setS({ ...d, password: '' })); }, []);
  if (!s) return null;
  const f = (k: string) => ({ value: s[k] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setS({ ...s, [k]: e.target.value }) });

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy('save'); setMsg(null);
    try { await api('admin/smtp', 'PUT', { ...s, port: Number(s.port) }); setMsg({ ok: true, text: 'SMTP settings saved.' }); setS({ ...s, password: '', hasPassword: s.hasPassword || !!s.password }); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    setBusy('');
  }
  async function test(e: React.FormEvent) {
    e.preventDefault(); setBusy('test'); setTestMsg(null);
    try { await api('admin/smtp/test', 'POST', { to: testTo }); setTestMsg({ ok: true, text: `Test email sent to ${testTo}. Check the inbox.` }); }
    catch (e) { setTestMsg({ ok: false, text: (e as Error).message }); }
    setBusy('');
  }
  async function changePw(e: React.FormEvent) {
    e.preventDefault(); setPwMsg(null);
    try { await api('admin/password', 'POST', pw); setPwMsg({ ok: true, text: 'Password changed.' }); setPw({ current: '', next: '' }); }
    catch (e) { setPwMsg({ ok: false, text: (e as Error).message }); }
  }
  const Note = ({ m }: { m: { ok: boolean; text: string } | null }) => m && <p className={`mt-3 text-sm ${m.ok ? 'text-emerald-700' : 'text-red-700'}`} role="status">{m.text}</p>;

  return (
    <Page title="SMTP & account" intro={<>Invite emails are sent through this mail server. Invite links point to <b>{s.appUrl}</b> (set by APP_URL in the .env file).</>}>
      <div className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={save} className="card p-5">
          <h2 className="font-bold">Mail server</h2>
          <div className="mt-4 grid grid-cols-6 gap-3">
            <div className="col-span-4"><label className="label" htmlFor="host">SMTP host</label><input id="host" className="input" required placeholder="smtp.example.com" {...f('host')} /></div>
            <div className="col-span-2"><label className="label" htmlFor="port">Port</label><input id="port" className="input" type="number" required {...f('port')} /></div>
            <div className="col-span-6"><label className="label" htmlFor="sec">Security</label>
              <select id="sec" className="input" {...f('security')}><option value="starttls">STARTTLS (usually port 587)</option><option value="ssl">SSL/TLS (usually port 465)</option><option value="none">None (usually port 25)</option></select></div>
            <div className="col-span-3"><label className="label" htmlFor="user">Username</label><input id="user" className="input" autoComplete="off" {...f('username')} /></div>
            <div className="col-span-3"><label className="label" htmlFor="pass">Password</label><input id="pass" className="input" type="password" autoComplete="new-password" placeholder={s.hasPassword ? 'Saved. Type to replace' : ''} {...f('password')} /></div>
            <div className="col-span-3"><label className="label" htmlFor="fn">From name</label><input id="fn" className="input" {...f('fromName')} /></div>
            <div className="col-span-3"><label className="label" htmlFor="fe">From email</label><input id="fe" className="input" type="email" required {...f('fromEmail')} /></div>
          </div>
          <button className="btn-primary mt-4" disabled={busy === 'save'}>{busy === 'save' ? 'Saving...' : 'Save SMTP settings'}</button>
          <Note m={msg} />
        </form>

        <div className="space-y-5">
          <form onSubmit={test} className="card p-5">
            <h2 className="font-bold">Send a test email</h2>
            <p className="mt-1 text-sm text-slate-600">Save the settings first, then send a test to your own address.</p>
            <div className="mt-3 flex gap-2"><input className="input" type="email" required placeholder="you@example.com" aria-label="Test recipient" value={testTo} onChange={(e) => setTestTo(e.target.value)} /><button className="btn-gold shrink-0" disabled={busy === 'test'}>{busy === 'test' ? 'Sending...' : 'Send test'}</button></div>
            <Note m={testMsg} />
          </form>
          <form onSubmit={changePw} className="card p-5">
            <h2 className="font-bold">Admin password</h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="cur">Current</label><input id="cur" className="input" type="password" autoComplete="current-password" required value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></div>
              <div><label className="label" htmlFor="nxt">New</label><input id="nxt" className="input" type="password" autoComplete="new-password" minLength={8} required value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></div>
            </div>
            <button className="btn-ghost mt-4">Change password</button>
            <Note m={pwMsg} />
          </form>
        </div>
      </div>
    </Page>
  );
}
