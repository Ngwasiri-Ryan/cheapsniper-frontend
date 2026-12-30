import type { Metadata } from 'next';
import { NewExamScreen } from '@/features/exams/wizard-screen';

export const metadata: Metadata = { title: 'New exam' };

export default function Page() {
  return <NewExamScreen />;
}
