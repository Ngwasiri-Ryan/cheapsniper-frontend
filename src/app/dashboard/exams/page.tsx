import type { Metadata } from 'next';
import { ExamsScreen } from '@/features/exams/exams-screen';

export const metadata: Metadata = { title: 'Exams' };

export default function Page() {
  return <ExamsScreen />;
}
