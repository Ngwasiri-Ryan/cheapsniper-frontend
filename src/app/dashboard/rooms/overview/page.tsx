import type { Metadata } from 'next';
import { RoomsOverview } from '@/features/rooms/rooms-overview';

export const metadata: Metadata = { title: 'Rooms and cameras overview' };

export default function Page() {
  return <RoomsOverview />;
}
