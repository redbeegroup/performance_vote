'use client';
import { Crud, Page } from '@/components/Crud';

export default function Prizes() {
  return (
    <Page title="Prizes" intro="Company prizes are awarded inside each company by rank (1 = highest marks). The Grand Prize goes to the highest marks across all groups, and that group keeps its company prize too. Groups with equal marks share the same prize and the next prize is still awarded.">
      <Crud path="admin/prizes" addLabel="Add prize" defaults={{ rank: 1 }} columns={[
        { key: 'name', label: 'Prize name', required: true },
        { key: 'scope', label: 'Awarded', type: 'select', options: [{ value: 'company', label: 'In each company' }, { value: 'grand', label: 'Across all groups' }] },
        { key: 'rank', label: 'Rank', type: 'number', width: '80px' },
        { key: 'presenter', label: 'Presented by (optional)' },
      ]} />
    </Page>
  );
}
