'use client';
import { Crud, Page } from '@/components/Crud';
import { usePoll } from '@/lib/client';

export default function Criteria() {
  const { data } = usePoll<{ rows: { maxScore: number }[]; locked: boolean }>('admin/criteria');
  const total = data?.rows.reduce((a, r) => a + r.maxScore, 0) ?? 0;
  return (
    <Page title="Marking rules" intro={`Voters give a mark from 0 up to the maximum for each rule. Total per ballot: ${total} marks.`}>
      {data && <Crud path="admin/criteria" select={(d) => d.rows} addLabel="Add rule" locked={data.locked ? 'Rules are locked because voting has started. Reset all votes on the Voting control page to change them.' : undefined} columns={[
        { key: 'name', label: 'Rule', required: true },
        { key: 'maxScore', label: 'Maximum marks', type: 'number', width: '140px' },
        { key: 'sortOrder', label: 'Order', type: 'number', width: '90px' },
      ]} defaults={{ maxScore: 5 }} />}
    </Page>
  );
}
