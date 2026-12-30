import type { Metadata } from 'next';
import { CamerasScreen } from '@/features/rooms/cameras-screen';

export const metadata: Metadata = { title: 'Cameras' };

export default function Page() {
  return <CamerasScreen />;
}
