import {
  AlarmClock,
  BellRing,
  CheckCircle2,
  ExternalLink,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { TaskInstance } from '../types';
import {
  formatDateHeading,
  formatOffsetLabel,
  formatTimeRange,
} from '../utils/dateUtils';

interface AlarmOverlayProps {
  onOpenTask: (instance: TaskInstance) => void;
}

export function AlarmOverlay({ onOpenTask }: AlarmOverlayProps) {
  const {
    activeAlarms,
    categories,
    settings,
    dismissAlarm,
    completeFromAlarm,
    snoozeFromAlarm,
    updateSettings,
  } = useApp();

  if (activeAlarms.length === 0) return null;

  const alarm = activeAlarms[0];
  const { instance } = alarm;
  const category = categories.find((c) => c.id === instance.categoryId);

  const badgeText = alarm.isSnooze
    ? 'Snoozed Reminder'
    : alarm.isMissed
      ? `Missed · ${formatOffsetLabel(alarm.offsetMinutes)}`
      : formatOffsetLabel(alarm.offsetMinutes);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-[#161618]">
        <div className="flex items-center justify-between border-b border-zinc-200 bg-red-50/70 px-5 py-3 dark:border-zinc-800 dark:bg-red-950/30">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-600" />
            </span>
            <BellRing className="h-4 w-4 text-red-600 dark:text-red-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-red-700 dark:text-red-300">
              {badgeText}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {activeAlarms.length > 1 && (
              <span className="tabular-nums text-[11px] font-medium text-red-700 dark:text-red-300">
                1 of {activeAlarms.length}
              </span>
            )}
            <button
              type="button"
              title={settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
              onClick={() =>
                void updateSettings({ soundEnabled: !settings.soundEnabled })
              }
              className="rounded p-1 text-zinc-500 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
            >
              {settings.soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <div className="p-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
              {formatTimeRange(instance.startTime, instance.endTime)}
            </span>
            <span>·</span>
            <span>{formatDateHeading(instance.effectiveDate)}</span>
          </div>

          <h2 className="mt-2 text-lg font-semibold leading-snug text-zinc-900 dark:text-zinc-50">
            {instance.title}
          </h2>

          {instance.description && (
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              {instance.description}
            </p>
          )}

          <div className="mt-3 flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
            {category && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: category.color }}
                />
                {category.name}
              </span>
            )}
            {instance.priority !== 'normal' && (
              <span
                className={`font-medium capitalize ${
                  instance.priority === 'urgent'
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {instance.priority}
              </span>
            )}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void completeFromAlarm(alarm)}
              className="flex items-center justify-center gap-2 rounded-md bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              <CheckCircle2 className="h-4 w-4" />
              Mark as Done
            </button>

            <button
              type="button"
              onClick={() =>
                void snoozeFromAlarm(alarm, settings.snoozeMinutes)
              }
              className="flex items-center justify-center gap-2 rounded-md border border-zinc-200 bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              <AlarmClock className="h-4 w-4" />
              Snooze {settings.snoozeMinutes}m
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
            <div className="flex items-center gap-1.5">
              <span>Snooze:</span>
              {[5, 10, 15, 30].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => void snoozeFromAlarm(alarm, m)}
                  className="tabular-nums rounded border border-zinc-200 px-1.5 py-0.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  {m}m
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  dismissAlarm(alarm.id);
                  onOpenTask(instance);
                }}
                className="inline-flex items-center gap-1 font-medium text-zinc-800 hover:underline dark:text-zinc-200"
              >
                <ExternalLink className="h-3 w-3" />
                Open
              </button>
              <button
                type="button"
                title="Dismiss alert (task stays pending)"
                onClick={() => dismissAlarm(alarm.id)}
                className="inline-flex items-center gap-0.5 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
                Dismiss
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
