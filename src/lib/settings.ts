import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { db } from './db';

export type Smtp = { host: string; port: number; security: 'none' | 'starttls' | 'ssl'; username: string; passwordEnc: string; fromName: string; fromEmail: string };
export type Projector = { view: 'company' | 'grand'; companyId: number | null; step: number };

const defaults = {
  smtp: { host: '', port: 587, security: 'starttls', username: '', passwordEnc: '', fromName: 'Retreat Performance Voting', fromEmail: '' } as Smtp,
  projector: { view: 'company', companyId: null, step: 0 } as Projector,
  singleOpen: true as boolean,
  showMarks: false as boolean, // marks on the final result screen; hidden unless the admin turns them on
};
type Keys = keyof typeof defaults;

export async function getSetting<K extends Keys>(key: K): Promise<(typeof defaults)[K]> {
  const row = await db.setting.findUnique({ where: { key } });
  const d = defaults[key];
  if (!row) return d;
  return (typeof d === 'object' ? { ...d, ...(row.value as object) } : row.value) as (typeof defaults)[K];
}
export async function setSetting<K extends Keys>(key: K, value: (typeof defaults)[K]) {
  await db.setting.upsert({ where: { key }, create: { key, value: value as never }, update: { value: value as never } });
}

function key() {
  const secret = process.env.APP_SECRET;
  if (!secret) throw new Error('APP_SECRET is not set.');
  return createHash('sha256').update(secret).digest();
}
export function encrypt(plain: string) {
  if (!plain) return '';
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}
export function decrypt(stored: string) {
  if (!stored) return '';
  const [iv, tag, enc] = stored.split('.').map((s) => Buffer.from(s, 'base64'));
  const d = createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}
