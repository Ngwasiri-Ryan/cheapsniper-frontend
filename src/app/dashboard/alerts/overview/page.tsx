import type { Metadata } from 'next';
import { AlertsOverview } from '@/features/alerts/alerts-overview';

export const metadata: Metadata = { title: 'Alerts overview' };

export default function Page() {
  return <AlertsOverview />;
}
