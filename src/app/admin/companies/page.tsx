'use client';
import { Crud, Page } from '@/components/Crud';

export default function Companies() {
  return (
    <Page title="Companies" intro="Each performer group belongs to one company. First, Second and Third prizes are awarded inside each company. Add as many companies as you need.">
      <Crud path="admin/companies" addLabel="Add company" columns={[
        { key: 'name', label: 'Company name', required: true },
        { key: 'sortOrder', label: 'Order', type: 'number', width: '90px' },
        { key: 'groups', label: 'Groups', readOnly: true, width: '90px', render: (r) => r._count?.performers ?? 0 },
      ]} />
    </Page>
  );
}
