import type { Metadata } from 'next';
import { AnalyticsScreen } from '@/features/analytics/analytics-screen';

export const metadata: Metadata = { title: 'Exam day' };

export default function Page() {
  return <AnalyticsScreen part='examDay' />;
}
