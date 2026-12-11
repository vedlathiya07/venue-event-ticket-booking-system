import type { ClassNames } from 'react-day-picker';

export const VENUE_CALENDAR_CLASSNAMES: Partial<ClassNames> = {
  root: 'text-ink select-none',
  months: 'relative flex flex-col gap-4',
  month: 'space-y-3',
  month_caption: 'flex h-8 items-center justify-between px-1',
  caption_label: 'text-sm font-semibold text-ink',
  nav: 'flex items-center gap-1',
  button_previous:
    'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-ink hover:bg-canvas transition-colors cursor-pointer',
  button_next:
    'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-ink hover:bg-canvas transition-colors cursor-pointer',
  month_grid: 'w-full border-collapse',
  weekdays: 'grid grid-cols-7 mb-1',
  weekday: 'text-center text-xs font-medium text-muted py-1',
  week: 'grid grid-cols-7',
  day: 'flex items-center justify-center p-0.5 text-sm',
  day_button:
    'inline-flex h-9 w-9 items-center justify-center rounded-lg text-sm font-medium transition-colors hover:bg-accent/60 hover:text-primary cursor-pointer',
  selected:
    '[&>button]:bg-primary [&>button]:text-white [&>button]:hover:bg-primary-hover [&>button]:hover:text-white',
  range_start:
    '[&>button]:bg-primary [&>button]:text-white [&>button]:rounded-l-lg',
  range_end:
    '[&>button]:bg-primary [&>button]:text-white [&>button]:rounded-r-lg',
  range_middle:
    '[&>button]:bg-accent [&>button]:text-primary [&>button]:rounded-none',
  today: '[&>button]:ring-1 [&>button]:ring-primary [&>button]:font-semibold',
  outside: 'text-muted/45',
  disabled: 'opacity-40 pointer-events-none',
};
