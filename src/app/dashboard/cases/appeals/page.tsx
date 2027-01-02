import type { Metadata } from 'next';
import { CasesScreen } from '@/features/cases/cases-screen';

export const metadata: Metadata = { title: 'Appeals' };

export default function Page() {
  return <CasesScreen appeals />;
}
