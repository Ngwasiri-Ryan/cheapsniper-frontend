import type { Metadata } from 'next';
import { AttendanceRecords } from '@/features/attendance/attendance-records';

export const metadata: Metadata = { title: 'Attendance records' };

export default function Page() {
  return <AttendanceRecords />;
}
