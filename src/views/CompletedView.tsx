import { useMemo, useState } from 'react';
import { FilterBar, type SortOption } from '../components/FilterBar';
import { TaskRow } from '../components/TaskRow';
import { useApp } from '../context/AppContext';
import type { Priority, TaskInstance } from '../types';

interface CompletedViewProps {
  onEditTask: (instance: TaskInstance) => void;
  onDeleteTask: (instance: TaskInstance) => void;
}

export function CompletedView({
  onEditTask,
  onDeleteTask,
}: CompletedViewProps) {
  const { categories, getCompletedInstances } = useApp();

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [priority, setPriority] = useState<Priority | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('time');

  const completed = useMemo(
    () => getCompletedInstances(),
    [getCompletedInstances],
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return completed.filter((t) => {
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
    });
  }, [completed, search, categoryId, priority]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Completed
        </h1>
        <span className="tabular-nums text-xs text-zinc-500 dark:text-zinc-400">
          {filtered.length} done
        </span>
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
              No completed tasks
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Completed items appear here and can be unchecked anytime.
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
