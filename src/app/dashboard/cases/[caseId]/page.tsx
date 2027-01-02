import type { Metadata } from 'next';
import { CaseScreen } from '@/features/cases/case-screen';

export const metadata: Metadata = { title: 'Case' };

export default function Page() {
  return <CaseScreen />;
}
