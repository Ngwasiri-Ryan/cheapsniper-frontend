import type { Metadata } from 'next';
import { ExamScreen } from '@/features/exams/exam-screen';

export const metadata: Metadata = { title: 'Exam' };

export default function Page() {
  return <ExamScreen />;
}
