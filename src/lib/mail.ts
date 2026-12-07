import nodemailer from 'nodemailer';
import { bad } from './http';
import { decrypt, getSetting } from './settings';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

async function transport() {
  const s = await getSetting('smtp');
  if (!s.host || !s.fromEmail) throw bad('SMTP is not set up yet. Fill in the SMTP page first.');
  const t = nodemailer.createTransport({
    host: s.host, port: s.port, secure: s.security === 'ssl', requireTLS: s.security === 'starttls', ignoreTLS: s.security === 'none',
    auth: s.username ? { user: s.username, pass: decrypt(s.passwordEnc) } : undefined,
    connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 20000,
  });
  return { t, from: { name: s.fromName, address: s.fromEmail } };
}

function layout(title: string, body: string) {
  return `<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#101833">
  <div style="background:#101833;color:#efc35a;padding:18px 22px;border-radius:12px 12px 0 0;font-size:18px;font-weight:bold">${esc(title)}</div>
  <div style="border:1px solid #d9dce8;border-top:0;padding:22px;border-radius:0 0 12px 12px;line-height:1.55">${body}</div></div>`;
}

export async function sendTest(to: string) {
  const { t, from } = await transport();
  await t.sendMail({ from, to, subject: 'SMTP test - Retreat Performance Voting', text: 'SMTP settings are working.', html: layout('SMTP test', '<p>SMTP settings are working.</p>') });
}

export async function sendInvite(to: string, name: string, link: string) {
  const { t, from } = await transport();
  const text = `Hello ${name},\n\nYou are invited to vote in the Management Retreat Performance Voting.\n\nOpen this link on your phone to create your password:\n${link}\n\nThe link is personal. Your account can be active on one device only.`;
  const html = layout('Management Retreat - Performance Voting', `<p>Hello <b>${esc(name)}</b>,</p>
  <p>You are invited to vote in the Management Retreat Performance Voting.</p>
  <p style="margin:26px 0"><a href="${esc(link)}" style="background:#e0a92e;color:#101833;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:8px;display:inline-block">Create my password</a></p>
  <p style="font-size:13px;color:#555">Open the link on the phone you will vote with. The link is personal, and your account can be active on one device only.</p>
  <p style="font-size:12px;color:#888;word-break:break-all">${esc(link)}</p>`);
  await t.sendMail({ from, to, subject: 'Your invitation - Retreat Performance Voting', text, html });
}
