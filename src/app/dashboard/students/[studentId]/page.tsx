import type { Metadata } from 'next';
import { StudentScreen } from '@/features/students/student-screen';

export const metadata: Metadata = { title: 'Student' };

export default function Page() {
  return <StudentScreen />;
}
