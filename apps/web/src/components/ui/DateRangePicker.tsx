import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { DayPicker, type DateRange } from 'react-day-picker';
import {
  formatCompactDay,
  parseYmdToLocalDate,
  toYmdFromDate,
} from '../../lib/datetime';
import { backdropVariants, dialogPanelVariants, popoverVariants } from '../../lib/motion';
import { Button } from './Button';
import { VENUE_CALENDAR_CLASSNAMES } from './CalendarTheme';

export interface DateRangePickerProps {
  label?: string;
  startDate: string;
  endDate: string;
  onApply: (next: { startDate: string; endDate: string }) => void;
  onClear: () => void;
}

export function DateRangePicker({
  label = 'Event dates',
  startDate,
  endDate,
  onApply,
  onClear,
}: DateRangePickerProps) {
  const triggerId = useId();
  const [open, setOpen] = useState(false);
  const [draftRange, setDraftRange] = useState<DateRange | undefined>(() => ({
    from: parseYmdToLocalDate(startDate),
    to: parseYmdToLocalDate(endDate),
  }));

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setDraftRange({
      from: parseYmdToLocalDate(startDate),
      to: parseYmdToLocalDate(endDate),
    });
  }, [startDate, endDate]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open]);

  const appliedFrom = parseYmdToLocalDate(startDate);
  const appliedTo = parseYmdToLocalDate(endDate);

  const summaryText =
    appliedFrom && appliedTo
      ? `${formatCompactDay(appliedFrom)} – ${formatCompactDay(appliedTo)}`
      : appliedFrom
        ? `From ${formatCompactDay(appliedFrom)}`
        : appliedTo
          ? `Until ${formatCompactDay(appliedTo)}`
          : 'Any date';

  const handleApply = () => {
    onApply({
      startDate: draftRange?.from ? toYmdFromDate(draftRange.from) : '',
      endDate: draftRange?.to ? toYmdFromDate(draftRange.to) : '',
    });
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleClear = () => {
    setDraftRange(undefined);
    onClear();
    setOpen(false);
    triggerRef.current?.focus();
  };

  const calendarContent = (
    <div className="space-y-3">
      <DayPicker
        mode="range"
        selected={draftRange}
        onSelect={setDraftRange}
        showOutsideDays
        classNames={VENUE_CALENDAR_CLASSNAMES}
        components={{
          Chevron: ({ orientation }) =>
            orientation === 'left' ? (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ),
        }}
      />

      <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
        <Button type="button" variant="ghost" size="sm" onClick={handleClear}>
          Clear dates
        </Button>
        <Button type="button" size="sm" onClick={handleApply}>
          Apply dates
        </Button>
      </div>
    </div>
  );

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <label htmlFor={triggerId} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-lg border bg-surface px-3 text-left text-sm transition-colors cursor-pointer ${
          open
            ? 'border-primary ring-2 ring-primary/15'
            : 'border-border hover:border-primary/50'
        }`}
      >
        <span className={`truncate ${appliedFrom || appliedTo ? 'text-ink font-medium' : 'text-muted'}`}>
          {summaryText}
        </span>
        <CalendarIcon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      </button>

      <AnimatePresence>
        {open && (
          <>
            {/* Desktop collision-aware popover */}
            <motion.div
              role="dialog"
              aria-label="Choose event date range"
              variants={popoverVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="hidden sm:block absolute left-0 z-40 mt-1.5 w-[312px] rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-popover)]"
            >
              {calendarContent}
            </motion.div>

            {/* Mobile bottom sheet */}
            <motion.div
              variants={backdropVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="sm:hidden fixed inset-0 z-50 flex items-end justify-center bg-ink/45"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setOpen(false);
              }}
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label="Choose event date range"
                variants={dialogPanelVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="w-full max-w-md rounded-t-2xl border border-border bg-surface p-5 shadow-[var(--shadow-dialog)]"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-base font-semibold text-ink">Select event dates</h3>
                  <button
                    type="button"
                    aria-label="Close calendar"
                    onClick={() => setOpen(false)}
                    className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink cursor-pointer"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
                {calendarContent}
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
