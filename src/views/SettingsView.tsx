import {
  Download,
  Monitor,
  Moon,
  Plus,
  Smartphone,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { soundService } from '../services/soundService';
import type { AlarmSoundType, ExportDataPayload, ThemeMode } from '../types';
import { formatOffsetLabel } from '../utils/dateUtils';

const PRESET_OFFSETS = [20, 10, 5, 0];

const CATEGORY_COLORS = [
  '#4F46E5',
  '#D97706',
  '#059669',
  '#0284C7',
  '#9333EA',
  '#E11D48',
  '#0D9488',
  '#EA580C',
  '#64748B',
];

export function SettingsView() {
  const {
    settings,
    categories,
    notificationStatus,
    canInstallPWA,
    installPWA,
    requestNotifications,
    updateSettings,
    addCategory,
    updateCategory,
    deleteCategory,
    exportBackup,
    importBackup,
  } = useApp();

  const [newOffset, setNewOffset] = useState('15');
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(CATEGORY_COLORS[0]);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [backupMessage, setBackupMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleDefaultOffset = (offset: number) => {
    const exists = settings.defaultReminderOffsets.includes(offset);
    const next = exists
      ? settings.defaultReminderOffsets.filter((o) => o !== offset)
      : [...settings.defaultReminderOffsets, offset].sort((a, b) => b - a);
    void updateSettings({ defaultReminderOffsets: next });
  };

  const addCustomDefaultOffset = () => {
    const mins = parseInt(newOffset, 10);
    if (Number.isNaN(mins) || mins < 0 || mins > 10080) return;
    if (!settings.defaultReminderOffsets.includes(mins)) {
      const next = [...settings.defaultReminderOffsets, mins].sort(
        (a, b) => b - a,
      );
      void updateSettings({ defaultReminderOffsets: next });
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    await addCategory(newCatName, newCatColor);
    setNewCatName('');
  };

  const handleExport = async () => {
    const data = await exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadence-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage({ type: 'ok', text: 'Backup exported as JSON.' });
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as ExportDataPayload;
      await importBackup(parsed);
      setBackupMessage({
        type: 'ok',
        text: `Imported ${parsed.tasks.length} task(s) successfully.`,
      });
    } catch {
      setBackupMessage({
        type: 'err',
        text: 'Failed to import: invalid JSON backup file.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const allOffsets = Array.from(
    new Set([...PRESET_OFFSETS, ...settings.defaultReminderOffsets]),
  ).sort((a, b) => b - a);

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Settings
        </h1>
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          Reminders, audio, categories, appearance, and local backups.
        </p>
      </div>

      {/* Notifications & Permissions */}
      <section className="space-y-4 border-t border-zinc-200/80 pt-5 dark:border-zinc-800">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Notifications & Default Reminders
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Permission:{' '}
              <span className="font-medium capitalize text-zinc-800 dark:text-zinc-200">
                {notificationStatus}
              </span>
            </p>
          </div>
          {notificationStatus !== 'granted' &&
            notificationStatus !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void requestNotifications()}
                className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
              >
                Request Permission
              </button>
            )}
        </div>

        <label className="flex items-center justify-between text-xs">
          <span className="text-zinc-700 dark:text-zinc-300">
            Show system notifications when reminders fire
          </span>
          <input
            type="checkbox"
            checked={settings.notificationsEnabled}
            onChange={(e) =>
              void updateSettings({ notificationsEnabled: e.target.checked })
            }
            className="h-4 w-4 accent-zinc-900 dark:accent-zinc-200"
          />
        </label>

        <div>
          <div className="mb-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Default reminder intervals for new tasks
          </div>
          <div className="flex flex-wrap gap-1.5">
            {allOffsets.map((offset) => {
              const active = settings.defaultReminderOffsets.includes(offset);
              return (
                <button
                  key={offset}
                  type="button"
                  onClick={() => toggleDefaultOffset(offset)}
                  className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                    active
                      ? 'border-zinc-900 bg-zinc-900 font-medium text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                      : 'border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800'
                  }`}
                >
                  {formatOffsetLabel(offset)}
                </button>
              );
            })}
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={10080}
              value={newOffset}
              onChange={(e) => setNewOffset(e.target.value)}
              className="tabular-nums w-20 rounded-md border border-zinc-200 bg-transparent px-2 py-1 text-xs dark:border-zinc-800"
            />
            <span className="text-xs text-zinc-500">minutes before</span>
            <button
              type="button"
              onClick={addCustomDefaultOffset}
              className="rounded-md border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Add default
            </button>
          </div>
        </div>
      </section>

      {/* Alarm Sound & Snooze */}
      <section className="space-y-4 border-t border-zinc-200/80 pt-5 dark:border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Alarm Sound & Snooze
        </h2>

        <label className="flex items-center justify-between text-xs">
          <span className="text-zinc-700 dark:text-zinc-300">
            Play alarm sound when reminder triggers
          </span>
          <input
            type="checkbox"
            checked={settings.soundEnabled}
            onChange={(e) =>
              void updateSettings({ soundEnabled: e.target.checked })
            }
            className="h-4 w-4 accent-zinc-900 dark:accent-zinc-200"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Alarm Tone
            </label>
            <div className="flex items-center gap-2">
              <select
                value={settings.alarmSound}
                onChange={(e) =>
                  void updateSettings({
                    alarmSound: e.target.value as AlarmSoundType,
                  })
                }
                className="flex-1 rounded-md border border-zinc-200 bg-transparent px-2.5 py-1.5 text-xs dark:border-zinc-800"
              >
                <option value="chime" className="dark:bg-zinc-900">
                  Chime
                </option>
                <option value="bell" className="dark:bg-zinc-900">
                  Classic Bell
                </option>
                <option value="pulse" className="dark:bg-zinc-900">
                  Urgent Pulse
                </option>
                <option value="gentle" className="dark:bg-zinc-900">
                  Gentle Two-Tone
                </option>
              </select>
              <button
                type="button"
                onClick={() =>
                  soundService.playOnce(
                    settings.alarmSound,
                    settings.alarmVolume,
                  )
                }
                className="rounded-md border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Test
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 flex justify-between text-xs font-medium text-zinc-700 dark:text-zinc-300">
              <span>Volume</span>
              <span className="tabular-nums">
                {Math.round(settings.alarmVolume * 100)}%
              </span>
            </label>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={settings.alarmVolume}
              onChange={(e) =>
                void updateSettings({
                  alarmVolume: parseFloat(e.target.value),
                })
              }
              className="w-full accent-zinc-900 dark:accent-zinc-200"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Default Snooze Interval
          </label>
          <div className="flex flex-wrap gap-1.5">
            {[5, 10, 15, 30].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => void updateSettings({ snoozeMinutes: mins })}
                className={`tabular-nums rounded-md border px-3 py-1 text-xs ${
                  settings.snoozeMinutes === mins
                    ? 'border-zinc-900 bg-zinc-900 font-medium text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                    : 'border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800'
                }`}
              >
                {mins} min
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Theme */}
      <section className="space-y-3 border-t border-zinc-200/80 pt-5 dark:border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Appearance
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { value: 'light', label: 'Light', icon: Sun },
              { value: 'dark', label: 'Dark', icon: Moon },
              { value: 'system', label: 'System', icon: Monitor },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = settings.theme === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() =>
                  void updateSettings({ theme: item.value as ThemeMode })
                }
                className={`flex items-center justify-center gap-2 rounded-md border py-1.5 text-xs transition-colors ${
                  active
                    ? 'border-zinc-900 bg-zinc-900 font-medium text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                    : 'border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Categories */}
      <section className="space-y-3 border-t border-zinc-200/80 pt-5 dark:border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Categories
        </h2>

        <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between gap-2 py-2"
            >
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  value={cat.color}
                  onChange={(e) =>
                    void updateCategory({ ...cat, color: e.target.value })
                  }
                  className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                  title="Change color"
                />
                {editingCatId === cat.id ? (
                  <input
                    type="text"
                    value={editingCatName}
                    onChange={(e) => setEditingCatName(e.target.value)}
                    onBlur={() => {
                      if (editingCatName.trim()) {
                        void updateCategory({
                          ...cat,
                          name: editingCatName.trim(),
                        });
                      }
                      setEditingCatId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (editingCatName.trim()) {
                          void updateCategory({
                            ...cat,
                            name: editingCatName.trim(),
                          });
                        }
                        setEditingCatId(null);
                      }
                    }}
                    autoFocus
                    className="rounded border border-zinc-400 bg-transparent px-2 py-0.5 text-xs"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(cat.id);
                      setEditingCatName(cat.name);
                    }}
                    className="text-xs font-medium text-zinc-800 hover:underline dark:text-zinc-200"
                  >
                    {cat.name}
                  </button>
                )}
              </div>

              {cat.id !== 'cat-other' && (
                <button
                  type="button"
                  onClick={() => void deleteCategory(cat.id)}
                  className="rounded p-1 text-zinc-400 hover:text-red-600"
                  title="Delete category"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleAddCategory} className="flex items-center gap-2 pt-1">
          <input
            type="color"
            value={newCatColor}
            onChange={(e) => setNewCatColor(e.target.value)}
            className="h-7 w-7 cursor-pointer rounded border border-zinc-200 bg-transparent p-0.5 dark:border-zinc-800"
          />
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="New category name…"
            className="flex-1 rounded-md border border-zinc-200 bg-transparent px-2.5 py-1.5 text-xs dark:border-zinc-800"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </form>
      </section>

      {/* Backup & Restore + PWA */}
      <section className="space-y-4 border-t border-zinc-200/80 pt-5 dark:border-zinc-800">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Local Data, Backup & PWA
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Stored locally in IndexedDB. Export a JSON backup anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Upload className="h-3.5 w-3.5" />
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImport}
            className="hidden"
          />

          {canInstallPWA && (
            <button
              type="button"
              onClick={() => void installPWA()}
              className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Install App
            </button>
          )}
        </div>

        {backupMessage && (
          <p
            className={`text-xs ${
              backupMessage.type === 'ok'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {backupMessage.text}
          </p>
        )}

        <div className="rounded-md border border-zinc-200/80 bg-zinc-50/70 p-3.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-400">
          <div className="font-medium text-zinc-800 dark:text-zinc-200">
            Browser & PWA Reliability Notes
          </div>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 leading-relaxed">
            <li>
              Web apps and PWAs cannot run arbitrary background timers when
              completely closed or suspended by Windows or Android.
            </li>
            <li>
              Keep Cadence open in a pinned tab or installed PWA window for
              real-time alarms and audio alerts.
            </li>
            <li>
              Missed reminders while the app was closed are automatically
              surfaced when you reopen it.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
