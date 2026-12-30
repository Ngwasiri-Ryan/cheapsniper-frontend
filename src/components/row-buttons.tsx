'use client';

import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { RowActions, type RowAction } from '@/components/row-actions';
import { Button } from '@/components/ui/button';

type Action = {
  onClick: () => void;
  /** Why it cannot be done for this row. The button stays, greyed, and says so on hover. */
  blocked?: string;
};

/** The edit and delete icons at the end of a row, with any other actions in a menu. */
export function RowButtons({
  name,
  edit,
  remove,
  more = []
}: {
  name: string;
  edit?: Action;
  remove?: Action;
  more?: RowAction[];
}) {
  const { t } = useTranslation();
  const button = (action: Action | undefined, label: string, Icon: typeof Icons.edit) =>
    action && (
      // The reason sits on a wrapper: a disabled button shows no tooltip of its own.
      <span title={action.blocked ?? label}>
        <Button
          variant='ghost'
          size='icon-sm'
          aria-label={`${label} ${name}`}
          disabled={Boolean(action.blocked)}
          onClick={action.onClick}
        >
          <Icon />
        </Button>
      </span>
    );
  return (
    <div className='flex items-center justify-end gap-0.5'>
      {button(edit, t('common.edit'), Icons.edit)}
      {button(remove, t('common.delete'), Icons.trash)}
      <RowActions name={name} actions={more} />
    </div>
  );
}
