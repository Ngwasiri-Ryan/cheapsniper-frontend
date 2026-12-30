import type { Metadata } from 'next';
import { WizardScreen } from '@/features/exams/wizard-screen';

export const metadata: Metadata = { title: 'Edit exam' };

export default function Page() {
  return <WizardScreen />;
}
