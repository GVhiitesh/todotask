import { useState } from 'react';
import { useApp } from '../context/AppContext';
import type { EditScope, TaskInstance } from '../types';

interface DeleteConfirmModalProps {
  instance: TaskInstance | null;
  onClose: () => void;
}

export function DeleteConfirmModal({
  instance,
  onClose,
}: DeleteConfirmModalProps) {
  const { deleteTask } = useApp();
  const [scope, setScope] = useState<EditScope>('this');

  if (!instance) return null;

  const handleConfirm = async () => {
    await deleteTask(instance, instance.isRecurring ? scope : 'series');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-5 shadow-2xl dark:border-gray-800 dark:bg-[#161920]">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
          Delete "{instance.title}"?
        </h3>
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          {instance.isRecurring
            ? 'This is a recurring task. Choose which occurrences to delete:'
            : 'This action cannot be undone.'}
        </p>

        {instance.isRecurring && (
          <div className="mt-4 space-y-2">
            {(
              [
                { value: 'this', label: 'Only this occurrence' },
                { value: 'future', label: 'This and future occurrences' },
                { value: 'series', label: 'Entire recurring series' },
              ] as const
            ).map((opt) => (
              <label
                key={opt.value}
                className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs ${
                  scope === opt.value
                    ? 'border-red-400 bg-red-50/50 text-red-900 dark:border-red-700 dark:bg-red-950/30 dark:text-red-200'
                    : 'border-gray-200 text-gray-700 dark:border-gray-800 dark:text-gray-300'
                }`}
              >
                <input
                  type="radio"
                  name="deleteScope"
                  checked={scope === opt.value}
                  onChange={() => setScope(opt.value)}
                  className="accent-red-600"
                />
                {opt.label}
              </label>
            ))}
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-200 px-3.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-red-700"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
