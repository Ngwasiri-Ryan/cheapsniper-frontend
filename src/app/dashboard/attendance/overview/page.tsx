import type { Metadata } from 'next';
import { AttendanceOverview } from '@/features/attendance/attendance-overview';

export const metadata: Metadata = { title: 'Attendance overview' };

export default function Page() {
  return <AttendanceOverview />;
}
