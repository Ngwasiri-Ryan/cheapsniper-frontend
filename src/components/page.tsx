'use client';

import PageContainer from '@/components/layout/page-container';
import { useAuth } from '@/features/auth/auth-provider';
import type { Role } from '@/lib/api-types';

/** A screen of the dashboard. `roles` hides it from others; the API enforces it (UI-10). */
export function Page({
  roles,
  title,
  description,
  action,
  children
}: {
  roles?: Role[];
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const auth = useAuth();
  return (
    <PageContainer
      access={!roles || roles.some((role) => auth.roles.includes(role))}
      pageTitle={title}
      pageDescription={description}
      pageHeaderAction={action}
    >
      {children}
    </PageContainer>
  );
}
