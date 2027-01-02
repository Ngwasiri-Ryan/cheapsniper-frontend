import type { Metadata } from 'next';
import { AttendanceProgrammes } from '@/features/attendance/attendance-programmes';

export const metadata: Metadata = { title: 'Attendance by programme' };

export default function Page() {
  return <AttendanceProgrammes />;
}
