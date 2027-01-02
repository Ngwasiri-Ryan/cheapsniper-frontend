import type { Metadata } from 'next';
import { ExamsOverview } from '@/features/exams/exams-overview';

export const metadata: Metadata = { title: 'Exams overview' };

export default function Page() {
  return <ExamsOverview />;
}
