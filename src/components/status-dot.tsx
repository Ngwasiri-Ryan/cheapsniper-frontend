import { cn } from '@/lib/utils';

const TONES = {
  good: 'bg-emerald-500',
  wait: 'bg-amber-500',
  bad: 'bg-destructive',
  info: 'bg-brand',
  off: 'bg-muted-foreground/40'
};

export type Tone = keyof typeof TONES;

/** A state as a small dot and its name. The name carries the meaning, never the colour alone. */
export function StatusDot({
  tone,
  children,
  className
}: {
  tone: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', TONES[tone])} />
      <span>{children}</span>
    </span>
  );
}
