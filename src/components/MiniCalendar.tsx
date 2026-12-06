import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { getMonthGridDates, parseLocalDate } from '../utils/dateUtils';

interface MiniCalendarProps {
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
}

export function MiniCalendar({
  selectedDate,
  onSelectDate,
}: MiniCalendarProps) {
  const { todayStr, getInstancesInRange } = useApp();
  const baseDate = useMemo(() => parseLocalDate(selectedDate), [selectedDate]);

  const [viewYear, setViewYear] = useState(baseDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(baseDate.getMonth());

  const gridDates = useMemo(
    () => getMonthGridDates(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const monthInstances = useMemo(
    () => getInstancesInRange(gridDates[0], gridDates[gridDates.length - 1]),
    [getInstancesInRange, gridDates],
  );

  const datesWithTasks = useMemo(() => {
    const set = new Set<string>();
    for (const inst of monthInstances) {
      if (!inst.isCompleted) set.add(inst.effectiveDate);
    }
    return set;
  }, [monthInstances]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    undefined,
    { month: 'short', year: 'numeric' },
  );

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="select-none">
      {/* Month Header */}
      <div className="mb-3 flex items-center justify-between px-1">
        <button
          type="button"
          onClick={prevMonth}
          aria-label="Previous month"
          className="flex h-7 w-7 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-zinc-700/80 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            const t = parseLocalDate(todayStr);
            setViewYear(t.getFullYear());
            setViewMonth(t.getMonth());
            onSelectDate(todayStr);
          }}
          className="text-xs font-semibold text-zinc-800 hover:text-[#1D6FF2] dark:text-zinc-100"
        >
          {monthLabel}
        </button>

        <button
          type="button"
          onClick={nextMonth}
          aria-label="Next month"
          className="flex h-7 w-7 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-zinc-700/80 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Weekday Labels */}
      <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-y-0.5 text-center">
        {gridDates.map((dateStr) => {
          const dt = parseLocalDate(dateStr);
          const inMonth = dt.getMonth() === viewMonth;
          const isSelected = dateStr === selectedDate;
          const isToday = dateStr === todayStr;
          const hasPending = datesWithTasks.has(dateStr);

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDate(dateStr)}
              className={`tabular-nums relative mx-auto flex h-7 w-7 items-center justify-center rounded-lg text-xs transition-colors ${
                isSelected
                  ? 'bg-[#1D6FF2] font-semibold text-white shadow-sm'
                  : isToday
                    ? 'font-semibold text-[#1D6FF2] hover:bg-zinc-200/60 dark:hover:bg-zinc-800'
                    : inMonth
                      ? 'font-medium text-zinc-700 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800'
                      : 'text-zinc-400/70 hover:bg-zinc-200/40 dark:text-zinc-600'
              }`}
            >
              {dt.getDate()}
              {hasPending && !isSelected && (
                <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-[#1D6FF2]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
