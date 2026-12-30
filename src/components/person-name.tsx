import { Avatar, AvatarFallback } from '@/components/ui/avatar';

/** A person in a table row: initials in a 24px circle, then the name. */
export function PersonName({ name, children }: { name: string; children?: React.ReactNode }) {
  const parts = name.trim().split(/\s+/);
  const initials = `${parts[0]?.[0] ?? ''}${parts.length > 1 ? parts.at(-1)![0] : ''}`;
  return (
    <span className='flex items-center gap-2'>
      <Avatar aria-hidden className='size-6'>
        <AvatarFallback className='text-xs'>{initials.toUpperCase()}</AvatarFallback>
      </Avatar>
      {children ?? <span>{name}</span>}
    </span>
  );
}
