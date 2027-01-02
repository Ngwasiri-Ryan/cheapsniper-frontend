import type { Metadata } from 'next';
import { StudentsOverview } from '@/features/students/students-overview';

export const metadata: Metadata = { title: 'Students overview' };

export default function Page() {
  return <StudentsOverview />;
}
