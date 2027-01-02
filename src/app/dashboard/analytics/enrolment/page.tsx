import type { Metadata } from 'next';
import { AnalyticsScreen } from '@/features/analytics/analytics-screen';

export const metadata: Metadata = { title: 'Enrolment' };

export default function Page() {
  return <AnalyticsScreen part='enrolment' />;
}
