'use client';

import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FormSheet } from '@/components/form-sheet';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LoadingButton } from '@/components/ui/loading-button';

type Props = {
  title: string;
  /** What will be gone, naming the record (UI-03). */
  message: string;
  /** Has to be typed, for what cannot be rebuilt. */
  typed?: string;
  askReason?: boolean;
  confirmLabel?: string;
  /** Resolves to false if it was refused; the panel then stays open. */
  onDelete: (reason: string) => Promise<boolean>;
  onClose: () => void;
};

function Confirmation({
  message,
  typed,
  askReason,
  confirmLabel,
  onDelete,
  onClose
}: Omit<Props, 'title'>) {
  const { t } = useTranslation();
  const [word, setWord] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const ready = (!typed || word.trim() === typed) && (!askReason || Boolean(reason.trim()));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const done = await onDelete(reason.trim());
    setBusy(false);
    if (done) onClose();
  }

  return (
    <form onSubmit={submit}>
      <FieldGroup>
        <Alert variant='destructive'>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
        {askReason && (
          <Field>
            <FieldLabel htmlFor='delete-reason'>{t('common.reason')}</FieldLabel>
            <Input
              id='delete-reason'
              required
              maxLength={200}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        )}
        {typed && (
          <Field>
            <FieldLabel htmlFor='delete-typed'>{t('common.typeToConfirm', { typed })}</FieldLabel>
            <Input
              id='delete-typed'
              autoComplete='off'
              value={word}
              onChange={(e) => setWord(e.target.value)}
            />
          </Field>
        )}
        <div className='flex justify-end gap-2'>
          <Button type='button' variant='ghost' onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <LoadingButton type='submit' variant='destructive' loading={busy} disabled={!ready}>
            {confirmLabel ?? t('common.delete')}
          </LoadingButton>
        </div>
      </FieldGroup>
    </form>
  );
}

/** Deleting is confirmed in the same side panel that editing happens in. */
export function DeleteSheet({ open, title, onClose, ...rest }: Props & { open: boolean }) {
  return (
    <FormSheet open={open} onClose={onClose} title={title}>
      <Confirmation {...rest} onClose={onClose} />
    </FormSheet>
  );
}
