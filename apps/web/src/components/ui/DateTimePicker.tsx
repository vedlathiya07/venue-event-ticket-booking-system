import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import {
  formatCompactDay,
  getLocalTimezoneLabel,
  parseYmdToLocalDate,
  toYmdFromDate,
} from '../../lib/datetime';
import { popoverVariants } from '../../lib/motion';
import { VENUE_CALENDAR_CLASSNAMES } from './CalendarTheme';

export interface DateTimePickerProps {
  label: string;
  value: string; // YYYY-MM-DDTHH:mm local format
  onChange: (value: string) => void;
  error?: string;
}

function splitLocalDateTime(localValue: string): { datePart: string; hour: string; minute: string } {
  if (!localValue || !localValue.includes('T')) {
    return { datePart: '', hour: '19', minute: '00' };
  }
  const [datePart, timePart = '19:00'] = localValue.split('T');
  const [hour = '19', minute = '00'] = timePart.split(':');
  return {
    datePart: datePart ?? '',
    hour: hour.padStart(2, '0'),
    minute: minute.padStart(2, '0'),
  };
}

export function DateTimePicker({ label, value, onChange, error }: DateTimePickerProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const [calendarOpen, setCalendarOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { datePart, hour, minute } = splitLocalDateTime(value);
  const selectedDay = parseYmdToLocalDate(datePart);

  useEffect(() => {
    if (!calendarOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setCalendarOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCalendarOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [calendarOpen]);

  const updateDateTime = (nextDate: string, nextHour: string, nextMinute: string) => {
    if (!nextDate) {
      onChange('');
      return;
    }
    onChange(`${nextDate}T${nextHour}:${nextMinute}`);
  };

  return (
    <div ref={containerRef} className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium text-ink">
          {label}
        </label>
        <span className="text-xs text-muted">{getLocalTimezoneLabel()}</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1.2fr_1fr]">
        <div className="relative">
          <button
            id={id}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={calendarOpen}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? errorId : undefined}
            onClick={() => setCalendarOpen((prev) => !prev)}
            className={`flex h-10 w-full items-center justify-between gap-2 rounded-lg border bg-surface px-3 text-left text-sm transition-colors cursor-pointer ${
              error
                ? 'border-[#991B1B]'
                : calendarOpen
                  ? 'border-primary ring-2 ring-primary/15'
                  : 'border-border hover:border-primary/50'
            }`}
          >
            <span className={selectedDay ? 'text-ink' : 'text-muted'}>
              {selectedDay ? formatCompactDay(selectedDay) : 'Choose date'}
            </span>
            <CalendarIcon className="h-4 w-4 text-primary" aria-hidden="true" />
          </button>

          <AnimatePresence>
            {calendarOpen && (
              <motion.div
                role="dialog"
                aria-label="Choose event date"
                variants={popoverVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="absolute left-0 z-40 mt-1.5 w-[300px] rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-popover)]"
              >
                <DayPicker
                  mode="single"
                  selected={selectedDay}
                  onSelect={(day) => {
                    if (day) {
                      updateDateTime(toYmdFromDate(day), hour, minute);
                      setCalendarOpen(false);
                    }
                  }}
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
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          <input
            type="time"
            aria-label="Event time"
            value={datePart ? `${hour}:${minute}` : `${hour}:${minute}`}
            onChange={(e) => {
              const [h = '19', m = '00'] = e.target.value.split(':');
              updateDateTime(datePart || toYmdFromDate(new Date()), h, m);
            }}
            className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-primary"
          />
        </div>
      </div>

      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-danger-ink">
          {error}
        </p>
      )}
    </div>
  );
}
