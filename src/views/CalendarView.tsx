import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TaskRow } from '../components/TaskRow';
import { useApp } from '../context/AppContext';
import type { TaskInstance } from '../types';
import {
  formatDateHeading,
  getMonthGridDates,
  parseLocalDate,
} from '../utils/dateUtils';

interface CalendarViewProps {
  onNewTask: (date?: string) => void;
  onEditTask: (instance: TaskInstance) => void;
  onDeleteTask: (instance: TaskInstance) => void;
}

export function CalendarView({
  onNewTask,
  onEditTask,
  onDeleteTask,
}: CalendarViewProps) {
  const { todayStr, categories, getInstancesInRange } = useApp();

  const todayDate = useMemo(() => parseLocalDate(todayStr), [todayStr]);
  const [year, setYear] = useState(todayDate.getFullYear());
  const [month, setMonth] = useState(todayDate.getMonth());
  const [selectedDay, setSelectedDay] = useState(todayStr);

  const gridDates = useMemo(
    () => getMonthGridDates(year, month),
    [year, month],
  );

  const monthInstances = useMemo(
    () => getInstancesInRange(gridDates[0], gridDates[gridDates.length - 1]),
    [getInstancesInRange, gridDates],
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const byDay = useMemo(() => {
    const map = new Map<string, TaskInstance[]>();
    for (const inst of monthInstances) {
      const list = map.get(inst.effectiveDate);
      if (list) list.push(inst);
      else map.set(inst.effectiveDate, [inst]);
    }
    return map;
  }, [monthInstances]);

  const monthLabel = new Date(year, month, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const prevMonth = () => {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const selectedTasks = byDay.get(selectedDay) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Calendar
          </h1>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {monthLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-md border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="p-1.5 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setYear(todayDate.getFullYear());
                setMonth(todayDate.getMonth());
                setSelectedDay(todayStr);
              }}
              className="border-x border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Today
            </button>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="p-1.5 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNewTask(selectedDay)}
            className="inline-flex items-center gap-1 rounded-md bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-lg border border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-[#151517] lg:col-span-7">
          <div className="grid grid-cols-7 border-b border-zinc-200/80 text-center text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {gridDates.map((dateStr) => {
              const dt = parseLocalDate(dateStr);
              const isCurrentMonth = dt.getMonth() === month;
              const isToday = dateStr === todayStr;
              const isSelected = dateStr === selectedDay;
              const dayTasks = byDay.get(dateStr) ?? [];
              const pendingCount = dayTasks.filter((t) => !t.isCompleted).length;

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDay(dateStr)}
                  className={`flex min-h-[68px] flex-col items-start justify-between border-b border-r border-zinc-100 p-2 text-left transition-colors hover:bg-zinc-50 dark:border-zinc-800/70 dark:hover:bg-white/[0.02] ${
                    isSelected
                      ? 'bg-zinc-100/80 dark:bg-white/[0.05]'
                      : ''
                  } ${!isCurrentMonth ? 'opacity-35' : ''}`}
                >
                  <span
                    className={`tabular-nums inline-flex h-5 w-5 items-center justify-center rounded-full text-xs font-medium ${
                      isToday
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                        : 'text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    {dt.getDate()}
                  </span>

                  {dayTasks.length > 0 && (
                    <div className="flex w-full items-center gap-1">
                      <div className="flex flex-wrap gap-0.5">
                        {dayTasks.slice(0, 4).map((t) => {
                          const cat = categoryMap.get(t.categoryId);
                          return (
                            <span
                              key={t.instanceId}
                              className="h-1.5 w-1.5 rounded-full"
                              style={{
                                backgroundColor: t.isCompleted
                                  ? '#a1a1aa'
                                  : cat?.color ?? '#71717a',
                              }}
                            />
                          );
                        })}
                      </div>
                      {pendingCount > 0 && (
                        <span className="tabular-nums ml-auto text-[10px] text-zinc-500">
                          {pendingCount}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="flex items-center justify-between border-b border-zinc-200/80 pb-2 dark:border-zinc-800">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {formatDateHeading(selectedDay)}
              </h2>
              <p className="tabular-nums text-xs text-zinc-500 dark:text-zinc-400">
                {selectedTasks.length} tasks
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNewTask(selectedDay)}
              className="text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              + Add
            </button>
          </div>

          {selectedTasks.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500">
              No tasks scheduled for this date.
            </p>
          ) : (
            <div>
              {selectedTasks.map((inst) => (
                <TaskRow
                  key={inst.instanceId}
                  instance={inst}
                  category={categoryMap.get(inst.categoryId)}
                  onEdit={onEditTask}
                  onDelete={onDeleteTask}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
