import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function VoteLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role === 'admin') redirect('/admin');
  return <div className="min-h-dvh bg-stage-950 text-white">{children}</div>;
}
