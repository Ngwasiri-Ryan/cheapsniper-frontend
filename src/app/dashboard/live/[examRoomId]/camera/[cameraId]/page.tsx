import type { Metadata } from 'next';
import { CameraFocusScreen } from '@/features/live/live-screen';

export const metadata: Metadata = { title: 'Camera' };

export default function Page() {
  return <CameraFocusScreen />;
}
