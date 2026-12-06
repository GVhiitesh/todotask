import { useMemo, useState } from 'react';
import { FilterBar, type SortOption } from '../components/FilterBar';
import { TaskRow } from '../components/TaskRow';
import { useApp } from '../context/AppContext';
import type { Priority, TaskInstance } from '../types';

interface OverdueViewProps {
  onEditTask: (instance: TaskInstance) => void;
  onDeleteTask: (instance: TaskInstance) => void;
}

export function OverdueView({ onEditTask, onDeleteTask }: OverdueViewProps) {
  const {
    todayStr,
    categories,
    getOverdueInstances,
    rescheduleInstance,
  } = useApp();

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [priority, setPriority] = useState<Priority | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('time');

  const overdue = useMemo(() => getOverdueInstances(), [getOverdueInstances]);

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

    return overdue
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
        if (sortBy === 'priority') {
          return priorityWeight[a.priority] - priorityWeight[b.priority];
        }
        if (sortBy === 'title') {
          return a.title.localeCompare(b.title);
        }
        return a.scheduledAt - b.scheduledAt;
      });
  }, [overdue, search, categoryId, priority, sortBy]);

  const handleMoveAllToToday = async () => {
    for (const inst of filtered) {
      if (inst.effectiveDate < todayStr) {
        await rescheduleInstance(inst, todayStr);
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Overdue
          </h1>
          <span className="tabular-nums text-xs text-zinc-500 dark:text-zinc-400">
            {filtered.length} unfinished
          </span>
        </div>

        {filtered.some((t) => t.effectiveDate < todayStr) && (
          <button
            type="button"
            onClick={() => void handleMoveAllToToday()}
            className="rounded-md border border-zinc-300 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Reschedule past days to Today
          </button>
        )}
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

        {filtered.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              No overdue tasks
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              All past scheduled tasks are up to date.
            </p>
          </div>
        ) : (
          <div>
            {filtered.map((inst) => (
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
        )}
      </div>
    </div>
  );
}
