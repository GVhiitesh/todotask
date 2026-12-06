import { Bell, Plus, Repeat, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useApp, type TaskFormInput } from '../context/AppContext';
import type {
  CustomRecurrenceUnit,
  EditScope,
  Priority,
  RecurrenceType,
  ReminderConfig,
  TaskInstance,
} from '../types';
import {
  formatOffsetLabel,
  formatTimeDisplay,
  getWeekday,
  parseLocalDateTime,
  toLocalDateString,
  WEEKDAY_LABELS_MON_FIRST,
} from '../utils/dateUtils';
import { describeRecurrence } from '../utils/recurrence';

interface TaskModalProps {
  isOpen: boolean;
  initialDate?: string;
  editingInstance?: TaskInstance | null;
  onClose: () => void;
}

export function TaskModal({
  isOpen,
  initialDate,
  editingInstance,
  onClose,
}: TaskModalProps) {
  const { categories, settings, todayStr, createTask, updateTask } = useApp();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(initialDate ?? todayStr);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('');
  const [categoryId, setCategoryId] = useState(
    categories[0]?.id ?? 'cat-personal',
  );
  const [priority, setPriority] = useState<Priority>('normal');

  const [recType, setRecType] = useState<RecurrenceType>('none');
  const [recInterval, setRecInterval] = useState(1);
  const [recWeekdays, setRecWeekdays] = useState<number[]>([]);
  const [recCustomUnit, setRecCustomUnit] =
    useState<CustomRecurrenceUnit>('days');
  const [recEndDate, setRecEndDate] = useState('');
  const [recEnabled, setRecEnabled] = useState(true);

  const [reminders, setReminders] = useState<ReminderConfig[]>([]);
  const [customOffset, setCustomOffset] = useState('15');

  const [showScopeStep, setShowScopeStep] = useState(false);
  const [editScope, setEditScope] = useState<EditScope>('this');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setShowScopeStep(false);
    setEditScope('this');

    if (editingInstance) {
      setTitle(editingInstance.title);
      setDescription(editingInstance.description);
      setDate(editingInstance.effectiveDate);
      setStartTime(editingInstance.startTime);
      setEndTime(editingInstance.endTime ?? '');
      setCategoryId(editingInstance.categoryId);
      setPriority(editingInstance.priority);
      setReminders(editingInstance.reminders.map((r) => ({ ...r })));
      setRecType(editingInstance.recurrence.type);
      setRecInterval(editingInstance.recurrence.interval || 1);
      setRecWeekdays(
        editingInstance.recurrence.weekdays ?? [
          getWeekday(editingInstance.effectiveDate),
        ],
      );
      setRecCustomUnit(editingInstance.recurrence.customUnit ?? 'days');
      setRecEndDate(editingInstance.recurrence.endDate ?? '');
      setRecEnabled(editingInstance.recurrence.enabled);
    } else {
      const targetDate = initialDate ?? todayStr;
      setTitle('');
      setDescription('');
      setDate(targetDate);
      setStartTime('10:00');
      setEndTime('');
      setCategoryId(categories[0]?.id ?? 'cat-personal');
      setPriority('normal');
      setReminders(
        settings.defaultReminderOffsets.map((offset) => ({
          id: `rem-${offset}-${crypto.randomUUID().slice(0, 6)}`,
          offsetMinutes: offset,
          enabled: true,
        })),
      );
      setRecType('none');
      setRecInterval(1);
      setRecWeekdays([getWeekday(targetDate)]);
      setRecCustomUnit('days');
      setRecEndDate('');
      setRecEnabled(true);
    }
  }, [
    isOpen,
    editingInstance,
    initialDate,
    todayStr,
    categories,
    settings.defaultReminderOffsets,
  ]);

  const handleRecTypeChange = (nextType: RecurrenceType) => {
    setRecType(nextType);
    if (nextType !== 'none') {
      setRecEnabled(true);
      if (nextType === 'weekly' && recWeekdays.length === 0) {
        setRecWeekdays([getWeekday(date)]);
      }
    }
  };

  const toggleWeekday = (day: number) => {
    setRecWeekdays((prev) => {
      if (prev.includes(day)) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev;
      }
      return [...prev, day];
    });
  };

  const toggleReminder = (id: string) => {
    setReminders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
    );
  };

  const removeReminder = (id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
  };

  const addCustomReminder = () => {
    const mins = parseInt(customOffset, 10);
    if (Number.isNaN(mins) || mins < 0 || mins > 10080) return;
    if (reminders.some((r) => r.offsetMinutes === mins)) {
      setReminders((prev) =>
        prev.map((r) =>
          r.offsetMinutes === mins ? { ...r, enabled: true } : r,
        ),
      );
      return;
    }
    setReminders((prev) =>
      [
        ...prev,
        {
          id: `rem-${mins}-${crypto.randomUUID().slice(0, 6)}`,
          offsetMinutes: mins,
          enabled: true,
        },
      ].sort((a, b) => b.offsetMinutes - a.offsetMinutes),
    );
  };

  const reminderPreviewTimes = useMemo(() => {
    if (!date || !startTime) return [];
    const base = parseLocalDateTime(date, startTime).getTime();
    return reminders
      .filter((r) => r.enabled)
      .slice()
      .sort((a, b) => b.offsetMinutes - a.offsetMinutes)
      .map((r) => {
        const trigger = new Date(base - r.offsetMinutes * 60_000);
        const hh = String(trigger.getHours()).padStart(2, '0');
        const mm = String(trigger.getMinutes()).padStart(2, '0');
        const triggerDate = toLocalDateString(trigger);
        return {
          id: r.id,
          label: formatTimeDisplay(`${hh}:${mm}`),
          dayNote: triggerDate !== date ? ` (${triggerDate})` : '',
        };
      });
  }, [date, startTime, reminders]);

  if (!isOpen) return null;

  const buildInput = (): TaskFormInput => ({
    title: title.trim(),
    description: description.trim(),
    date,
    startTime,
    endTime: endTime || undefined,
    categoryId,
    priority,
    reminders,
    recurrence: {
      type: recType,
      interval: Math.max(1, recInterval),
      weekdays:
        recType === 'weekly' ||
        (recType === 'custom' && recCustomUnit === 'weeks')
          ? recWeekdays
          : undefined,
      customUnit: recType === 'custom' ? recCustomUnit : undefined,
      endDate: recEndDate || undefined,
      enabled: recType !== 'none' && recEnabled,
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a task title.');
      return;
    }
    if (endTime && endTime < startTime) {
      setError('End time cannot be earlier than start time.');
      return;
    }

    if (editingInstance && editingInstance.isRecurring && !showScopeStep) {
      setShowScopeStep(true);
      return;
    }

    const input = buildInput();
    if (editingInstance) {
      await updateTask(editingInstance, input, editScope);
    } else {
      await createTask(input);
    }
    onClose();
  };

  const recurrenceSummary = describeRecurrence({
    type: recType,
    interval: recInterval,
    weekdays: recWeekdays,
    customUnit: recCustomUnit,
    endDate: recEndDate || undefined,
    enabled: recType !== 'none' && recEnabled,
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-lg border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-[#161618]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200/80 bg-white/95 px-5 py-3 backdrop-blur dark:border-zinc-800 dark:bg-[#161618]/95">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {editingInstance ? 'Edit task' : 'New task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          {showScopeStep && editingInstance?.isRecurring ? (
            <div className="space-y-4">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Apply changes to recurring task:
              </p>
              <div className="space-y-2">
                {(
                  [
                    {
                      value: 'this',
                      title: 'Only this occurrence',
                      desc: 'Changes apply only to this scheduled date.',
                    },
                    {
                      value: 'future',
                      title: 'This and future occurrences',
                      desc: 'Updates this date and all following occurrences.',
                    },
                    {
                      value: 'series',
                      title: 'Entire recurring series',
                      desc: 'Updates the whole series from its start date.',
                    },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ${
                      editScope === opt.value
                        ? 'border-zinc-900 bg-zinc-50 dark:border-zinc-200 dark:bg-zinc-900'
                        : 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-white/[0.02]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="editScope"
                      checked={editScope === opt.value}
                      onChange={() => setEditScope(opt.value)}
                      className="mt-0.5 accent-zinc-900 dark:accent-zinc-200"
                    />
                    <div>
                      <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                        {opt.title}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {opt.desc}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowScopeStep(false)}
                  className="rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                >
                  Save changes
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-2.5">
                <input
                  type="text"
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Task title"
                  className="w-full rounded-md border border-zinc-200 bg-transparent px-3 py-2 text-sm font-medium text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:text-zinc-100"
                />
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Notes (optional)"
                  className="w-full resize-none rounded-md border border-zinc-200 bg-transparent px-3 py-2 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:text-zinc-200"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="tabular-nums w-full rounded-md border border-zinc-200 bg-transparent px-2.5 py-1.5 text-xs text-zinc-900 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    Start time
                  </label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="tabular-nums w-full rounded-md border border-zinc-200 bg-transparent px-2.5 py-1.5 text-xs text-zinc-900 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    End time
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="tabular-nums w-full rounded-md border border-zinc-200 bg-transparent px-2.5 py-1.5 text-xs text-zinc-900 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    Category
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-[#161618] dark:text-zinc-100"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    Priority
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['urgent', 'important', 'normal'] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        className={`rounded-md border px-2 py-1.5 text-xs capitalize transition-colors ${
                          priority === p
                            ? p === 'urgent'
                              ? 'border-red-500 bg-red-50 font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300'
                              : p === 'important'
                                ? 'border-amber-500 bg-amber-50 font-medium text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                                : 'border-zinc-900 bg-zinc-900 font-medium text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                            : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Recurrence */}
              <div className="rounded-md border border-zinc-200/80 p-3 dark:border-zinc-800">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Repeat className="h-3.5 w-3.5 text-zinc-400" />
                    <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                      Repeat this task?
                    </span>
                  </div>
                  {recType !== 'none' && (
                    <label className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                      <input
                        type="checkbox"
                        checked={recEnabled}
                        onChange={(e) => setRecEnabled(e.target.checked)}
                        className="accent-zinc-900 dark:accent-zinc-200"
                      />
                      Active
                    </label>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {(
                    [
                      { value: 'none', label: 'Does not repeat' },
                      { value: 'daily', label: 'Every day' },
                      { value: 'weekly', label: 'Every week' },
                      { value: 'monthly', label: 'Every month' },
                      { value: 'custom', label: 'Custom' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleRecTypeChange(opt.value)}
                      className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                        recType === opt.value
                          ? 'border-zinc-900 bg-zinc-900 font-medium text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                          : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {recType !== 'none' && (
                  <div className="mt-3 space-y-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    {recType === 'custom' && (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-zinc-500">Every</span>
                        <input
                          type="number"
                          min={1}
                          max={365}
                          value={recInterval}
                          onChange={(e) =>
                            setRecInterval(
                              Math.max(1, parseInt(e.target.value, 10) || 1),
                            )
                          }
                          className="tabular-nums w-16 rounded-md border border-zinc-200 bg-transparent px-2 py-1 text-xs dark:border-zinc-800"
                        />
                        <select
                          value={recCustomUnit}
                          onChange={(e) =>
                            setRecCustomUnit(
                              e.target.value as CustomRecurrenceUnit,
                            )
                          }
                          className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-800 dark:bg-[#161618]"
                        >
                          <option value="days">day(s)</option>
                          <option value="weeks">week(s)</option>
                          <option value="months">month(s)</option>
                        </select>
                      </div>
                    )}

                    {(recType === 'weekly' ||
                      (recType === 'custom' && recCustomUnit === 'weeks')) && (
                      <div>
                        <div className="mb-1.5 text-[11px] text-zinc-500">
                          Repeat on weekdays
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {WEEKDAY_LABELS_MON_FIRST.map((wd) => {
                            const active = recWeekdays.includes(wd.day);
                            return (
                              <button
                                key={wd.day}
                                type="button"
                                onClick={() => toggleWeekday(wd.day)}
                                className={`flex h-7 w-9 items-center justify-center rounded-md border text-xs font-medium transition-colors ${
                                  active
                                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                                    : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800'
                                }`}
                              >
                                {wd.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-zinc-500">End date:</span>
                        <input
                          type="date"
                          value={recEndDate}
                          min={date}
                          onChange={(e) => setRecEndDate(e.target.value)}
                          className="tabular-nums rounded-md border border-zinc-200 bg-transparent px-2 py-1 text-xs dark:border-zinc-800"
                        />
                        {recEndDate && (
                          <button
                            type="button"
                            onClick={() => setRecEndDate('')}
                            className="text-[11px] text-zinc-400 hover:text-zinc-700"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                        {recurrenceSummary}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Reminders */}
              <div className="rounded-md border border-zinc-200/80 p-3 dark:border-zinc-800">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bell className="h-3.5 w-3.5 text-zinc-400" />
                    <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                      Reminders
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-400">
                    {reminders.filter((r) => r.enabled).length} active
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {reminders.map((rem) => (
                    <div
                      key={rem.id}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs ${
                        rem.enabled
                          ? 'border-zinc-300 bg-zinc-100 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100'
                          : 'border-zinc-200 text-zinc-400 line-through dark:border-zinc-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleReminder(rem.id)}
                        className="font-medium"
                      >
                        {formatOffsetLabel(rem.offsetMinutes)}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeReminder(rem.id)}
                        aria-label="Remove reminder"
                        className="text-zinc-400 hover:text-red-500"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={10080}
                    value={customOffset}
                    onChange={(e) => setCustomOffset(e.target.value)}
                    className="tabular-nums w-20 rounded-md border border-zinc-200 bg-transparent px-2 py-1 text-xs dark:border-zinc-800"
                  />
                  <span className="text-xs text-zinc-500">min before</span>
                  <button
                    type="button"
                    onClick={addCustomReminder}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <Plus className="h-3 w-3" />
                    Add
                  </button>
                </div>

                {reminderPreviewTimes.length > 0 && (
                  <p className="mt-2 text-[11px] text-zinc-500">
                    Triggers at:{' '}
                    <span className="tabular-nums font-medium text-zinc-700 dark:text-zinc-300">
                      {reminderPreviewTimes
                        .map((p) => `${p.label}${p.dayNote}`)
                        .join(', ')}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  {editingInstance ? 'Save' : 'Create'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
