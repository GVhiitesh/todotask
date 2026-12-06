import {
  AlarmClock,
  CalendarArrowUp,
  Check,
  Clock,
  GripVertical,
  MoreVertical,
  Pencil,
  Repeat,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import type { Category, TaskInstance } from '../types';
import { addDays, formatRelativeDay } from '../utils/dateUtils';
import { describeRecurrence } from '../utils/recurrence';

interface TaskRowProps {
  instance: TaskInstance;
  category?: Category;
  showDate?: boolean;
  onEdit: (instance: TaskInstance) => void;
  onDelete: (instance: TaskInstance) => void;
}

export function TaskRow({
  instance,
  category,
  showDate = false,
  onEdit,
  onDelete,
}: TaskRowProps) {
  const {
    todayStr,
    nowMs,
    toggleComplete,
    rescheduleInstance,
    snoozeInstance,
    settings,
  } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div
      className={`group relative flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 transition-colors ${
        instance.isCompleted
          ? 'bg-[#F5F5F7] dark:bg-zinc-900/70'
          : 'hover:bg-[#F8F8FA] dark:hover:bg-zinc-900/40'
      }`}
    >
      {/* Subtle 6-dot grip */}
      <GripVertical className="h-3.5 w-3.5 shrink-0 text-zinc-300 opacity-60 group-hover:opacity-100 dark:text-zinc-700" />

      {/* Rounded square checkbox with #1D6FF2 active fill */}
      <button
        type="button"
        onClick={() => void toggleComplete(instance)}
        aria-label={
          instance.isCompleted
            ? `Mark "${instance.title}" as pending`
            : `Mark "${instance.title}" as completed`
        }
        className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[6px] border transition-colors ${
          instance.isCompleted
            ? 'border-[#1D6FF2] bg-[#1D6FF2] text-white'
            : instance.isOverdue || instance.priority === 'urgent'
              ? 'border-red-400 bg-white hover:border-red-500 dark:bg-transparent'
              : 'border-zinc-300 bg-white hover:border-[#1D6FF2] dark:border-zinc-600 dark:bg-transparent'
        }`}
      >
        {instance.isCompleted && <Check className="h-3 w-3 stroke-[2.75]" />}
      </button>

      {/* Title & subtle metadata */}
      <div
        className="min-w-0 flex-1 cursor-pointer"
        onClick={() => onEdit(instance)}
      >
        <div className="flex items-center gap-2">
          <span
            className={`truncate text-[14px] ${
              instance.isCompleted
                ? 'text-zinc-400 line-through dark:text-zinc-500'
                : 'font-medium text-zinc-800 dark:text-zinc-100'
            }`}
          >
            {instance.title}
          </span>

          {instance.isRecurring && (
            <span
              title={describeRecurrence(instance.recurrence)}
              className="shrink-0 text-zinc-400 dark:text-zinc-500"
            >
              <Repeat className="h-3 w-3" />
            </span>
          )}

          {instance.priority === 'urgent' && !instance.isCompleted && (
            <span
              title="Urgent"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500"
            />
          )}

          {instance.priority === 'important' && !instance.isCompleted && (
            <span
              title="Important"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
            />
          )}

          {instance.snoozedUntil && instance.snoozedUntil > nowMs && (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
              <AlarmClock className="h-3 w-3" />
            </span>
          )}
        </div>

        {(instance.description || showDate || category) && (
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-400 dark:text-zinc-500">
            {showDate && (
              <span
                className={
                  instance.isOverdue && !instance.isCompleted
                    ? 'font-medium text-red-500'
                    : ''
                }
              >
                {formatRelativeDay(instance.effectiveDate, todayStr)}
              </span>
            )}
            {category && (
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: category.color }}
                />
                {category.name}
              </span>
            )}
            {instance.description && (
              <span className="truncate">· {instance.description}</span>
            )}
          </div>
        )}
      </div>

      {/* Right-aligned clock + time + 3-dot menu */}
      <div className="flex shrink-0 items-center gap-2">
        <span
          className={`tabular-nums inline-flex items-center gap-1 text-xs ${
            instance.isOverdue && !instance.isCompleted
              ? 'font-medium text-red-500'
              : 'text-zinc-400 dark:text-zinc-500'
          }`}
        >
          <Clock className="h-3.5 w-3.5 opacity-75" />
          {instance.startTime}
        </span>

        <div className="relative">
          <button
            type="button"
            aria-label="Task actions"
            onClick={() => setMenuOpen((v) => !v)}
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <MoreVertical className="h-3.5 w-3.5" />
          </button>

          {menuOpen && (
            <div
              onMouseLeave={() => setMenuOpen(false)}
              className="absolute right-0 top-full z-30 mt-1 w-44 rounded-xl border border-zinc-200/80 bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900"
            >
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onEdit(instance);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Pencil className="h-3.5 w-3.5 text-zinc-400" />
                Edit task
              </button>
              {!instance.isCompleted && (
                <button
                  type="button"
                  onClick={() => {
                    void snoozeInstance(instance);
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <AlarmClock className="h-3.5 w-3.5 text-zinc-400" />
                  Snooze {settings.snoozeMinutes}m
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  void rescheduleInstance(instance, todayStr);
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <CalendarArrowUp className="h-3.5 w-3.5 text-zinc-400" />
                Move to Today
              </button>
              <button
                type="button"
                onClick={() => {
                  void rescheduleInstance(instance, addDays(todayStr, 1));
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <CalendarArrowUp className="h-3.5 w-3.5 text-zinc-400" />
                Move to Tomorrow
              </button>
              <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete(instance);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
