import type { Metadata } from 'next';
import { AttendanceStudents } from '@/features/attendance/attendance-students';

export const metadata: Metadata = { title: 'Attendance by student' };

export default function Page() {
  return <AttendanceStudents />;
}
