import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function ScreenLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'admin') redirect('/vote');
  return (
    <div className="relative min-h-dvh overflow-hidden bg-stage-950 text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(60% 50% at 50% 0%, rgba(224,169,46,0.18), transparent 70%), radial-gradient(50% 40% at 85% 100%, rgba(36,48,99,0.9), transparent 70%)' }} />
      <div className="relative">{children}</div>
    </div>
  );
}
