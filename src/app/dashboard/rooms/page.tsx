import type { Metadata } from 'next';
import { RoomsScreen } from '@/features/rooms/rooms-screen';

export const metadata: Metadata = { title: 'Rooms and cameras' };

export default function Page() {
  return <RoomsScreen show='rooms' />;
}
