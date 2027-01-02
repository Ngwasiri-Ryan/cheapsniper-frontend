import type { Metadata } from 'next';
import { CasesOverview } from '@/features/cases/cases-overview';

export const metadata: Metadata = { title: 'Cases overview' };

export default function Page() {
  return <CasesOverview />;
}
