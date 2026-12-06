import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Plus,
  Repeat,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { TaskRow } from '../components/TaskRow';
import { useApp } from '../context/AppContext';
import type { TaskInstance } from '../types';
import {
  addDays,
  formatDateHeading,
  formatShortDate,
  formatTimeDisplay,
  formatWeekdayShort,
  getMondayOfWeek,
  getWeekDates,
} from '../utils/dateUtils';

interface WeeklyPlannerViewProps {
  onNewTask: (date?: string) => void;
  onEditTask: (instance: TaskInstance) => void;
  onDeleteTask: (instance: TaskInstance) => void;
}

export function WeeklyPlannerView({
  onNewTask,
  onEditTask,
  onDeleteTask,
}: WeeklyPlannerViewProps) {
  const {
    todayStr,
    nowMs,
    categories,
    getInstancesInRange,
    rescheduleInstance,
    toggleComplete,
  } = useApp();

  const [weekMonday, setWeekMonday] = useState<string>(() =>
    getMondayOfWeek(todayStr),
  );
  const [selectedDay, setSelectedDay] = useState<string>(todayStr);
  const [draggedInstance, setDraggedInstance] = useState<TaskInstance | null>(
    null,
  );
  const [dragOverDay, setDragOverDay] = useState<string | null>(null);

  const weekDates = useMemo(() => getWeekDates(weekMonday), [weekMonday]);
  const weekEnd = weekDates[6];

  const weekInstances = useMemo(
    () => getInstancesInRange(weekMonday, weekEnd),
    [getInstancesInRange, weekMonday, weekEnd],
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const instancesByDay = useMemo(() => {
    const map = new Map<string, TaskInstance[]>();
    for (const d of weekDates) map.set(d, []);
    for (const inst of weekInstances) {
      const list = map.get(inst.effectiveDate);
      if (list) list.push(inst);
    }
    return map;
  }, [weekDates, weekInstances]);

  const selectedDayTasks = instancesByDay.get(selectedDay) ?? [];

  const handleDropOnDay = async (targetDate: string) => {
    setDragOverDay(null);
    if (!draggedInstance || draggedInstance.effectiveDate === targetDate) {
      setDraggedInstance(null);
      return;
    }
    await rescheduleInstance(draggedInstance, targetDate);
    setDraggedInstance(null);
    setSelectedDay(targetDate);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Weekly
          </h1>
          <span className="tabular-nums text-xs text-zinc-500 dark:text-zinc-400">
            {formatShortDate(weekMonday)} – {formatShortDate(weekEnd)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-md border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setWeekMonday(addDays(weekMonday, -7))}
              aria-label="Previous week"
              className="p-1.5 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setWeekMonday(getMondayOfWeek(todayStr));
                setSelectedDay(todayStr);
              }}
              className="border-x border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              This week
            </button>
            <button
              type="button"
              onClick={() => setWeekMonday(addDays(weekMonday, 7))}
              aria-label="Next week"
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

      {/* Hairline 7-column calendar sheet */}
      <div className="grid grid-cols-1 overflow-hidden rounded-lg border border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-[#151517] md:grid-cols-7">
        {weekDates.map((dateStr, idx) => {
          const dayTasks = instancesByDay.get(dateStr) ?? [];
          const completedCount = dayTasks.filter((t) => t.isCompleted).length;
          const upcomingRemindersCount = dayTasks.reduce((acc, t) => {
            if (t.isCompleted) return acc;
            const futureRems = t.reminders.filter(
              (r) =>
                r.enabled && t.scheduledAt - r.offsetMinutes * 60_000 > nowMs,
            ).length;
            return acc + futureRems;
          }, 0);

          const isToday = dateStr === todayStr;
          const isSelected = dateStr === selectedDay;
          const isDropTarget = dragOverDay === dateStr;

          return (
            <div
              key={dateStr}
              onClick={() => setSelectedDay(dateStr)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverDay(dateStr);
              }}
              onDragLeave={() => {
                if (dragOverDay === dateStr) setDragOverDay(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                void handleDropOnDay(dateStr);
              }}
              className={`flex min-h-[200px] cursor-pointer flex-col p-2.5 transition-colors ${
                idx < 6
                  ? 'border-b border-zinc-200/70 dark:border-zinc-800/70 md:border-b-0 md:border-r'
                  : ''
              } ${
                isDropTarget
                  ? 'bg-zinc-100 dark:bg-zinc-800/70'
                  : isSelected
                    ? 'bg-zinc-50/90 dark:bg-white/[0.03]'
                    : 'hover:bg-zinc-50/60 dark:hover:bg-white/[0.015]'
              }`}
            >
              <div className="flex items-baseline justify-between border-b border-zinc-100 pb-2 dark:border-zinc-800/80">
                <div>
                  <div
                    className={`text-[11px] font-medium uppercase tracking-wider ${
                      isToday
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {formatWeekdayShort(dateStr)}
                  </div>
                  <div className="tabular-nums text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {formatShortDate(dateStr)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="tabular-nums text-[11px] text-zinc-400 dark:text-zinc-500">
                    {completedCount}/{dayTasks.length}
                  </div>
                  {upcomingRemindersCount > 0 && (
                    <div className="inline-flex items-center gap-0.5 text-[10px] text-zinc-400">
                      <Bell className="h-2.5 w-2.5" />
                      <span className="tabular-nums">
                        {upcomingRemindersCount}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-2 flex-1 space-y-1">
                {dayTasks.map((inst) => {
                  const cat = categoryMap.get(inst.categoryId);
                  return (
                    <div
                      key={inst.instanceId}
                      draggable
                      onDragStart={(e) => {
                        e.stopPropagation();
                        setDraggedInstance(inst);
                      }}
                      onDragEnd={() => {
                        setDraggedInstance(null);
                        setDragOverDay(null);
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDay(dateStr);
                      }}
                      style={{
                        borderLeftColor: inst.isCompleted
                          ? '#a1a1aa'
                          : inst.isOverdue || inst.priority === 'urgent'
                            ? '#dc2626'
                            : cat?.color ?? '#71717a',
                      }}
                      className={`rounded-r border-l-2 bg-zinc-50/80 px-2 py-1 text-left dark:bg-zinc-900/70 ${
                        inst.isCompleted ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="tabular-nums text-[10px] text-zinc-500 dark:text-zinc-400">
                          {formatTimeDisplay(inst.startTime)}
                        </span>
                        <div className="flex items-center gap-1">
                          {inst.isRecurring && (
                            <Repeat className="h-2.5 w-2.5 text-zinc-400" />
                          )}
                          <input
                            type="checkbox"
                            checked={inst.isCompleted}
                            onChange={() => void toggleComplete(inst)}
                            aria-label={`Toggle ${inst.title}`}
                            className="h-3 w-3 accent-zinc-900 dark:accent-zinc-200"
                          />
                        </div>
                      </div>
                      <div
                        className={`mt-0.5 line-clamp-2 text-[11px] font-medium leading-tight ${
                          inst.isCompleted
                            ? 'text-zinc-500 line-through'
                            : 'text-zinc-800 dark:text-zinc-100'
                        }`}
                      >
                        {inst.title}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Day Agenda */}
      <div>
        <div className="flex items-center justify-between border-b border-zinc-200/80 pb-2 dark:border-zinc-800/80">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {formatDateHeading(selectedDay)}
            </h2>
            <span className="tabular-nums text-xs text-zinc-500">
              {selectedDayTasks.length} tasks
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNewTask(selectedDay)}
            className="text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            + Add to day
          </button>
        </div>

        {selectedDayTasks.length === 0 ? (
          <p className="py-8 text-center text-xs text-zinc-500">
            No tasks scheduled for {formatShortDate(selectedDay)}.
          </p>
        ) : (
          <div>
            {selectedDayTasks.map((inst) => (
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
  );
}
