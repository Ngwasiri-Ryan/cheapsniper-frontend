import type { Metadata } from 'next';
import { UsersOverview } from '@/features/users/users-overview';

export const metadata: Metadata = { title: 'Users overview' };

export default function Page() {
  return <UsersOverview />;
}
