import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FilterBar, type SortOption } from '../components/FilterBar';
import { TaskRow } from '../components/TaskRow';
import { useApp } from '../context/AppContext';
import type { Priority, TaskInstance } from '../types';
import {
  addDays,
  formatDateHeading,
  formatRelativeDay,
} from '../utils/dateUtils';

interface UpcomingViewProps {
  onNewTask: (date?: string) => void;
  onEditTask: (instance: TaskInstance) => void;
  onDeleteTask: (instance: TaskInstance) => void;
}

export function UpcomingView({
  onNewTask,
  onEditTask,
  onDeleteTask,
}: UpcomingViewProps) {
  const { todayStr, categories, getInstancesInRange } = useApp();

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [priority, setPriority] = useState<Priority | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('time');
  const [horizonDays, setHorizonDays] = useState(30);

  const upcomingInstances = useMemo(() => {
    const start = addDays(todayStr, 1);
    const end = addDays(todayStr, horizonDays);
    return getInstancesInRange(start, end).filter((t) => !t.isCompleted);
  }, [getInstancesInRange, todayStr, horizonDays]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const priorityWeight: Record<Priority, number> = {
      urgent: 0,
      important: 1,
      normal: 2,
    };

    return upcomingInstances
      .filter((t) => {
        if (categoryId !== 'all' && t.categoryId !== categoryId) return false;
        if (priority !== 'all' && t.priority !== priority) return false;
        if (
          q &&
          !t.title.toLowerCase().includes(q) &&
          !t.description.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.effectiveDate !== b.effectiveDate) {
          return a.effectiveDate.localeCompare(b.effectiveDate);
        }
        if (sortBy === 'priority') {
          return priorityWeight[a.priority] - priorityWeight[b.priority];
        }
        if (sortBy === 'title') {
          return a.title.localeCompare(b.title);
        }
        return a.startTime.localeCompare(b.startTime);
      });
  }, [upcomingInstances, search, categoryId, priority, sortBy]);

  const groupedByDate = useMemo(() => {
    const groups: { date: string; items: TaskInstance[] }[] = [];
    for (const item of filtered) {
      const last = groups[groups.length - 1];
      if (last && last.date === item.effectiveDate) {
        last.items.push(item);
      } else {
        groups.push({ date: item.effectiveDate, items: [item] });
      }
    }
    return groups;
  }, [filtered]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Upcoming
          </h1>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Next {horizonDays} days
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={horizonDays}
            onChange={(e) => setHorizonDays(Number(e.target.value))}
            className="rounded-md border border-zinc-200 bg-transparent px-2.5 py-1 text-xs text-zinc-700 dark:border-zinc-800 dark:text-zinc-300"
          >
            <option value={7} className="dark:bg-zinc-900">
              7 days
            </option>
            <option value={14} className="dark:bg-zinc-900">
              14 days
            </option>
            <option value={30} className="dark:bg-zinc-900">
              30 days
            </option>
            <option value={90} className="dark:bg-zinc-900">
              90 days
            </option>
          </select>

          <button
            type="button"
            onClick={() => onNewTask(addDays(todayStr, 1))}
            className="inline-flex items-center gap-1 rounded-md bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </div>

      <div>
        <FilterBar
          search={search}
          onSearchChange={setSearch}
          categoryId={categoryId}
          onCategoryChange={setCategoryId}
          priority={priority}
          onPriorityChange={setPriority}
          sortBy={sortBy}
          onSortChange={setSortBy}
        />

        {groupedByDate.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              No upcoming tasks
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Your upcoming schedule is clear for this window.
            </p>
          </div>
        ) : (
          <div className="mt-2 space-y-5">
            {groupedByDate.map((group) => (
              <div key={group.date}>
                <div className="border-b border-zinc-200/80 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                  {formatRelativeDay(group.date, todayStr)} ·{' '}
                  {formatDateHeading(group.date)}
                </div>
                {group.items.map((inst) => (
                  <TaskRow
                    key={inst.instanceId}
                    instance={inst}
                    category={categoryMap.get(inst.categoryId)}
                    onEdit={onEditTask}
                    onDelete={onDeleteTask}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
