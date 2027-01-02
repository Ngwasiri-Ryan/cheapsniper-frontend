import type { Metadata } from 'next';
import { AlertsScreen } from '@/features/alerts/alerts-screen';

export const metadata: Metadata = { title: 'Alert history' };

export default function Page() {
  return <AlertsScreen history />;
}
