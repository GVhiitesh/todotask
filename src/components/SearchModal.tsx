import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import type { TaskInstance } from '../types';
import { addDays, formatRelativeDay, formatTimeRange } from '../utils/dateUtils';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectInstance: (instance: TaskInstance) => void;
}

export function SearchModal({
  isOpen,
  onClose,
  onSelectInstance,
}: SearchModalProps) {
  const { todayStr, categories, getInstancesInRange } = useApp();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (isOpen) setQuery('');
  }, [isOpen]);

  const allInstances = useMemo(() => {
    if (!isOpen) return [];
    const start = addDays(todayStr, -90);
    const end = addDays(todayStr, 90);
    return getInstancesInRange(start, end);
  }, [isOpen, todayStr, getInstancesInRange]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allInstances.slice(0, 12);
    return allInstances
      .filter((t) => {
        const catName = categoryMap.get(t.categoryId)?.name.toLowerCase() ?? '';
        return (
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          catName.includes(q)
        );
      })
      .slice(0, 25);
  }, [query, allInstances, categoryMap]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-4 pt-16 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-[#161920]">
        <div className="flex items-center gap-2.5 border-b border-gray-200 px-3.5 py-2.5 dark:border-gray-800">
          <Search className="h-4 w-4 text-gray-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search across all tasks, notes, or categories…"
            className="flex-1 bg-transparent text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none dark:text-gray-100"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800/80">
          {results.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-gray-500 dark:text-gray-400">
              No matching tasks found.
            </div>
          ) : (
            results.map((inst) => {
              const cat = categoryMap.get(inst.categoryId);
              return (
                <button
                  key={inst.instanceId}
                  type="button"
                  onClick={() => {
                    onSelectInstance(inst);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-gray-50 dark:hover:bg-white/[0.03]"
                >
                  <div className="min-w-0 flex-1">
                    <div
                      className={`truncate text-xs font-medium ${
                        inst.isCompleted
                          ? 'text-gray-400 line-through'
                          : 'text-gray-900 dark:text-gray-100'
                      }`}
                    >
                      {inst.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-gray-500 dark:text-gray-400">
                      <span className="tabular-nums">
                        {formatRelativeDay(inst.effectiveDate, todayStr)} ·{' '}
                        {formatTimeRange(inst.startTime, inst.endTime)}
                      </span>
                      {cat && (
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: cat.color }}
                          />
                          {cat.name}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
