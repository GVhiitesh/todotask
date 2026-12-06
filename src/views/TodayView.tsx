import { BellOff, Plus, Timer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TaskRow } from '../components/TaskRow';
import { useApp } from '../context/AppContext';
import type { NavView, TaskInstance } from '../types';
import {
  addDays,
  formatDateHeading,
  formatRelativeDay,
} from '../utils/dateUtils';

interface TodayViewProps {
  selectedDate: string;
  selectedCategoryId: string;
  searchQuery: string;
  onNewTask: (date?: string) => void;
  onEditTask: (instance: TaskInstance) => void;
  onDeleteTask: (instance: TaskInstance) => void;
  onNavigate: (view: NavView) => void;
}

export function TodayView({
  selectedDate,
  selectedCategoryId,
  searchQuery,
  onNewTask,
  onEditTask,
  onDeleteTask,
  onNavigate,
}: TodayViewProps) {
  const {
    todayStr,
    nowMs,
    categories,
    notificationStatus,
    requestNotifications,
    getInstancesInRange,
    getOverdueInstances,
    rescheduleInstance,
  } = useApp();

  const [focusMode, setFocusMode] = useState(false);

  const dayInstances = useMemo(
    () => getInstancesInRange(selectedDate, selectedDate),
    [getInstancesInRange, selectedDate],
  );

  const overdueInstances = useMemo(
    () => getOverdueInstances().filter((t) => t.effectiveDate < todayStr),
    [getOverdueInstances, todayStr],
  );

  const tomorrowInstances = useMemo(() => {
    const tmrw = addDays(selectedDate, 1);
    return getInstancesInRange(tmrw, tmrw).filter((t) => !t.isCompleted);
  }, [getInstancesInRange, selectedDate]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const filterFn = (list: TaskInstance[]) => {
    const q = searchQuery.trim().toLowerCase();
    return list.filter((t) => {
      if (focusMode && t.isCompleted) return false;
      if (
        selectedCategoryId !== 'all' &&
        t.categoryId !== selectedCategoryId
      ) {
        return false;
      }
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  };

  const visibleDayTasks = filterFn(dayInstances);
  const visibleOverdue = filterFn(overdueInstances);
  const visibleTomorrow = filterFn(tomorrowInstances);

  const pendingCount = dayInstances.filter((t) => !t.isCompleted).length;
  const completedCount = dayInstances.length - pendingCount;

  const greeting = useMemo(() => {
    const hour = new Date(nowMs).getHours();
    if (hour < 12) return 'Good Morning!';
    if (hour < 17) return 'Good Afternoon!';
    return 'Good Evening!';
  }, [nowMs]);

  const isToday = selectedDate === todayStr;

  return (
    <div className="space-y-6">
      {/* Soft Greeting Banner Pill (matching screenshot) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F7F7F9] px-5 py-3.5 dark:bg-zinc-900/70">
        <div>
          <h1 className="text-[16px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            {isToday ? greeting : formatDateHeading(selectedDate)}
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {isToday
              ? 'What do you plan to do today?'
              : `${formatRelativeDay(selectedDate, todayStr)} · ${pendingCount} pending`}
          </p>
        </div>

        <div className="tabular-nums flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <span>{pendingCount} left</span>
          <span>·</span>
          <span>{completedCount} done</span>
          {overdueInstances.length > 0 && (
            <>
              <span>·</span>
              <button
                type="button"
                onClick={() => onNavigate('overdue')}
                className="font-medium text-red-600 hover:underline dark:text-red-400"
              >
                {overdueInstances.length} overdue
              </button>
            </>
          )}
        </div>
      </div>

      {/* Quiet Notification Permission Strip */}
      {notificationStatus !== 'granted' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-[#F8F8FA] px-4 py-2 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
          <span className="inline-flex items-center gap-2">
            <BellOff className="h-3.5 w-3.5 shrink-0" />
            {notificationStatus === 'denied'
              ? 'Browser notifications are blocked in site settings.'
              : notificationStatus === 'unsupported'
                ? 'System notifications unsupported; in-app alarms will still fire.'
                : 'Enable notifications so reminders alert you in the background.'}
          </span>
          {notificationStatus === 'default' && (
            <button
              type="button"
              onClick={() => void requestNotifications()}
              className="font-medium text-[#1D6FF2] hover:underline"
            >
              Enable
            </button>
          )}
        </div>
      )}

      {/* Primary Section: My Tasks */}
      <section>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-zinc-900 dark:text-zinc-100">
            {isToday ? 'My Tasks' : `Tasks · ${formatRelativeDay(selectedDate, todayStr)}`}
          </h2>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFocusMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                focusMode
                  ? 'border-[#1D6FF2] bg-[#1D6FF2]/10 text-[#1D6FF2]'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              Focus mode
            </button>

            <button
              type="button"
              onClick={() => onNewTask(selectedDate)}
              className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>

        {visibleDayTasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-200 py-10 text-center dark:border-zinc-800">
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              {dayInstances.length === 0
                ? 'Nothing scheduled for this day.'
                : 'No tasks match your current filter.'}
            </p>
            <button
              type="button"
              onClick={() => onNewTask(selectedDate)}
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#1D6FF2] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              Schedule a task
            </button>
          </div>
        ) : (
          <div className="space-y-1">
            {visibleDayTasks.map((inst) => (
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
      </section>

      {/* Secondary Section: Overdue (if any) or Upcoming Tomorrow */}
      {visibleOverdue.length > 0 ? (
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-zinc-900 dark:text-zinc-100">
              Overdue
            </h2>
            <button
              type="button"
              onClick={() => {
                void Promise.all(
                  visibleOverdue.map((t) => rescheduleInstance(t, todayStr)),
                );
              }}
              className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
            >
              Move all to today
            </button>
          </div>
          <div className="space-y-1">
            {visibleOverdue.map((inst) => (
              <TaskRow
                key={inst.instanceId}
                instance={inst}
                category={categoryMap.get(inst.categoryId)}
                showDate
                onEdit={onEditTask}
                onDelete={onDeleteTask}
              />
            ))}
          </div>
        </section>
      ) : (
        visibleTomorrow.length > 0 && (
          <section>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-zinc-900 dark:text-zinc-100">
                Tomorrow
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('upcoming')}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                View upcoming →
              </button>
            </div>
            <div className="space-y-1">
              {visibleTomorrow.slice(0, 5).map((inst) => (
                <TaskRow
                  key={inst.instanceId}
                  instance={inst}
                  category={categoryMap.get(inst.categoryId)}
                  onEdit={onEditTask}
                  onDelete={onDeleteTask}
                />
              ))}
            </div>
          </section>
        )
      )}
    </div>
  );
}
