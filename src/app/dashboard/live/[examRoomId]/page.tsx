import type { Metadata } from 'next';
import { LiveScreen } from '@/features/live/live-screen';

export const metadata: Metadata = { title: 'Live view' };

export default function Page() {
  return <LiveScreen />;
}
