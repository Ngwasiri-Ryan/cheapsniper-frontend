'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertModal } from '@/components/modal/alert-modal';

/** Asks before an action that matters. Render `dialog`, call `ask`. */
export function useConfirm() {
  const { t } = useTranslation();
  const [question, setQuestion] = useState<{ text: string; yes: () => unknown } | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    await question?.yes();
    setBusy(false);
    setQuestion(null);
  }

  return {
    ask: (text: string, yes: () => unknown) => setQuestion({ text, yes }),
    dialog: (
      <AlertModal
        isOpen={!!question}
        onClose={() => setQuestion(null)}
        onConfirm={() => void confirm()}
        loading={busy}
        title={t('common.confirm')}
        description={question?.text ?? ''}
        confirmLabel={t('common.continue')}
      />
    )
  };
}
