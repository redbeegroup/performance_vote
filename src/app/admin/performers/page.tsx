'use client';
import { Crud, Page, Status } from '@/components/Crud';
import { usePoll } from '@/lib/client';

export default function Performers() {
  const { data: companies } = usePoll<{ id: number; name: string }[]>('admin/companies');
  if (!companies) return null;
  if (!companies.length) return <Page title="Performers"><p className="card p-6 text-sm">Add a company first on the Companies page.</p></Page>;
  return (
    <Page title="Performers" intro="Each group is one performance and also one voter account. The group votes for every other group but never for itself. Enter the email address that will receive the group's invite.">
      <Crud path="admin/performers" addLabel="Add group" columns={[
        { key: 'groupCode', label: 'Group ID', required: true, placeholder: 'e.g. CCI-6' },
        { key: 'groupName', label: 'Group Name', required: true },
        { key: 'performanceTitle', label: 'Performance Title' },
        { key: 'companyId', label: 'Company', type: 'select', options: companies.map((c) => ({ value: c.id, label: c.name })) },
        { key: 'email', label: 'Voter email', type: 'email' },
        { key: 'sortOrder', label: 'Order', type: 'number', width: '70px' },
        { key: 'invite', label: 'Account', readOnly: true, render: (r) => <Status value={r.invite} /> },
      ]} />
    </Page>
  );
}
