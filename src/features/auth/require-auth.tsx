'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { useAuth } from './auth-provider';
import { ForcedPasswordView } from './forced-password-view';

/** Keeps signed-out visitors out of the dashboard. The server enforces the data (UI-10). */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { me, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !me) router.replace('/auth/sign-in');
  }, [loading, me, router]);

  if (!me)
    return (
      <div className='flex min-h-dvh items-center justify-center'>
        <Spinner className='size-6' />
      </div>
    );
  if (me.user.must_change_password) return <ForcedPasswordView />;
  return children;
}
