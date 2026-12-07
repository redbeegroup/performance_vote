import { NextResponse } from 'next/server';

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message); }
}
export const bad = (message: string) => new HttpError(400, message);

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function errorResponse(e: unknown) {
  if (e instanceof HttpError) return json({ error: e.message, code: e.code }, e.status);
  const pe = e as { code?: string; meta?: { target?: string[] } };
  if (pe?.code === 'P2002') return json({ error: `That ${pe.meta?.target?.join(', ') ?? 'value'} is already in use.` }, 400);
  if (pe?.code === 'P2025') return json({ error: 'Record not found.' }, 404);
  console.error(e);
  return json({ error: 'Something went wrong on the server.' }, 500);
}

export const str = (v: unknown, name: string, { required = true, max = 200 } = {}) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (required && !s) throw bad(`${name} is required.`);
  if (s.length > max) throw bad(`${name} is too long.`);
  return s;
};
export const int = (v: unknown, name: string, min = 0, max = 100000) => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < min || n > max) throw bad(`${name} must be a whole number between ${min} and ${max}.`);
  return n;
};
export const email = (v: unknown, { required = false } = {}) => {
  const s = typeof v === 'string' ? v.trim().toLowerCase() : '';
  if (!s) { if (required) throw bad('Email is required.'); return null; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) || s.length > 200) throw bad('Email address is not valid.');
  return s;
};
