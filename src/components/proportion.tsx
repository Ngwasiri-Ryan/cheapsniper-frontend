/** "12/30" with a thin bar showing the share. */
export function Proportion({ value, total }: { value: number; total: number }) {
  const share = total > 0 ? Math.min(value / total, 1) : 0;
  return (
    <span className='flex items-center gap-2 tabular-nums'>
      <span aria-hidden className='bg-brand/10 h-1.5 w-16 overflow-hidden rounded-full'>
        <span className='bg-brand block h-full' style={{ width: `${share * 100}%` }} />
      </span>
      {value}/{total}
    </span>
  );
}
