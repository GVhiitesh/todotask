import { Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Priority } from '../types';

export type SortOption = 'time' | 'priority' | 'title';

interface FilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  categoryId: string;
  onCategoryChange: (val: string) => void;
  priority: Priority | 'all';
  onPriorityChange: (val: Priority | 'all') => void;
  sortBy: SortOption;
  onSortChange: (val: SortOption) => void;
}

export function FilterBar({
  search,
  onSearchChange,
  categoryId,
  onCategoryChange,
  priority,
  onPriorityChange,
  sortBy,
  onSortChange,
}: FilterBarProps) {
  const { categories } = useApp();

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200/80 pb-2.5 dark:border-zinc-800/80">
      <div className="relative min-w-[160px] flex-1">
        <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Filter…"
          className="w-full rounded-md bg-transparent py-1 pl-7 pr-6 text-xs text-zinc-900 placeholder:text-zinc-400 focus:bg-zinc-100/70 focus:outline-none dark:text-zinc-100 dark:focus:bg-zinc-800/50"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <select
        value={categoryId}
        onChange={(e) => onCategoryChange(e.target.value)}
        aria-label="Filter by category"
        className="rounded-md bg-transparent px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100 focus:outline-none dark:text-zinc-400 dark:hover:bg-zinc-800/60"
      >
        <option value="all" className="dark:bg-zinc-900">
          All categories
        </option>
        {categories.map((cat) => (
          <option key={cat.id} value={cat.id} className="dark:bg-zinc-900">
            {cat.name}
          </option>
        ))}
      </select>

      <select
        value={priority}
        onChange={(e) => onPriorityChange(e.target.value as Priority | 'all')}
        aria-label="Filter by priority"
        className="rounded-md bg-transparent px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100 focus:outline-none dark:text-zinc-400 dark:hover:bg-zinc-800/60"
      >
        <option value="all" className="dark:bg-zinc-900">
          All priorities
        </option>
        <option value="urgent" className="dark:bg-zinc-900">
          Urgent
        </option>
        <option value="important" className="dark:bg-zinc-900">
          Important
        </option>
        <option value="normal" className="dark:bg-zinc-900">
          Normal
        </option>
      </select>

      <select
        value={sortBy}
        onChange={(e) => onSortChange(e.target.value as SortOption)}
        aria-label="Sort tasks"
        className="rounded-md bg-transparent px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100 focus:outline-none dark:text-zinc-400 dark:hover:bg-zinc-800/60"
      >
        <option value="time" className="dark:bg-zinc-900">
          Sort: Time
        </option>
        <option value="priority" className="dark:bg-zinc-900">
          Sort: Priority
        </option>
        <option value="title" className="dark:bg-zinc-900">
          Sort: Title
        </option>
      </select>
    </div>
  );
}
