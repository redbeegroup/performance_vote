import { redirect } from 'next/navigation';
import { AdminNav } from '@/components/AdminNav';
import { currentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'admin') redirect('/vote');
  return (
    <div className="md:flex">
      <AdminNav name={user.email ?? user.name} />
      <main className="min-w-0 flex-1 p-5 md:p-8">{children}</main>
    </div>
  );
}
