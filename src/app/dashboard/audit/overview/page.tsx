import type { Metadata } from 'next';
import { AuditOverview } from '@/features/audit/audit-overview';

export const metadata: Metadata = { title: 'Audit overview' };

export default function Page() {
  return <AuditOverview />;
}
