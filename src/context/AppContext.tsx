import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_SETTINGS,
  deleteCategoryFromDB,
  deleteOverridesForSeriesFromDate,
  deleteTaskSeries,
  exportAllData,
  importAllData,
  initializeStore,
  saveCategory,
  saveFiredReminder,
  saveOverride,
  saveSettings,
  saveTaskSeries,
} from '../db/database';
import {
  dispatchSystemNotification,
  getNotificationStatus,
  requestNotificationPermission,
  type NotificationSupportStatus,
} from '../services/notificationService';
import { evaluateDueReminders } from '../services/reminderEngine';
import { soundService } from '../services/soundService';
import type {
  ActiveAlarm,
  AppSettings,
  Category,
  EditScope,
  ExportDataPayload,
  FiredReminderRecord,
  OccurrenceOverride,
  Priority,
  RecurrenceRule,
  ReminderConfig,
  TaskInstance,
  TaskSeries,
} from '../types';
import { addDays, getTodayDateString, toLocalDateString } from '../utils/dateUtils';
import { expandTasksInRange, isTaskRecurring } from '../utils/recurrence';

export interface TaskFormInput {
  title: string;
  description: string;
  date: string;
  startTime: string;
  endTime?: string;
  categoryId: string;
  priority: Priority;
  reminders: ReminderConfig[];
  recurrence: RecurrenceRule;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface AppContextValue {
  isLoaded: boolean;
  tasks: TaskSeries[];
  overrides: OccurrenceOverride[];
  categories: Category[];
  settings: AppSettings;
  nowMs: number;
  todayStr: string;
  activeAlarms: ActiveAlarm[];
  notificationStatus: NotificationSupportStatus;
  canInstallPWA: boolean;
  installPWA: () => Promise<void>;
  requestNotifications: () => Promise<NotificationSupportStatus>;
  getInstancesInRange: (start: string, end: string) => TaskInstance[];
  getOverdueInstances: () => TaskInstance[];
  getCompletedInstances: () => TaskInstance[];
  createTask: (input: TaskFormInput) => Promise<TaskSeries>;
  updateTask: (
    instance: TaskInstance,
    input: TaskFormInput,
    scope: EditScope,
  ) => Promise<void>;
  deleteTask: (instance: TaskInstance, scope: EditScope) => Promise<void>;
  toggleComplete: (instance: TaskInstance) => Promise<void>;
  rescheduleInstance: (
    instance: TaskInstance,
    newDate: string,
    newStartTime?: string,
    newEndTime?: string,
  ) => Promise<void>;
  snoozeInstance: (instance: TaskInstance, minutes?: number) => Promise<void>;
  dismissAlarm: (alarmId: string) => void;
  completeFromAlarm: (alarm: ActiveAlarm) => Promise<void>;
  snoozeFromAlarm: (alarm: ActiveAlarm, minutes?: number) => Promise<void>;
  addCategory: (name: string, color: string) => Promise<Category>;
  updateCategory: (category: Category) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  exportBackup: () => Promise<ExportDataPayload>;
  importBackup: (payload: ExportDataPayload) => Promise<void>;
  openTaskRequestId: string | null;
  clearOpenTaskRequest: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [tasks, setTasks] = useState<TaskSeries[]>([]);
  const [overrides, setOverrides] = useState<OccurrenceOverride[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [firedReminders, setFiredReminders] = useState<FiredReminderRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeAlarms, setActiveAlarms] = useState<ActiveAlarm[]>([]);
  const [notificationStatus, setNotificationStatus] =
    useState<NotificationSupportStatus>(() => getNotificationStatus());
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [openTaskRequestId, setOpenTaskRequestId] = useState<string | null>(null);

  const firedIdsRef = useRef<Set<string>>(new Set());
  const settingsRef = useRef<AppSettings>(settings);
  settingsRef.current = settings;

  // Apply theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    const apply = (mode: AppSettings['theme']) => {
      if (mode === 'dark') {
        root.classList.add('dark');
      } else if (mode === 'light') {
        root.classList.remove('dark');
      } else {
        const prefersDark = window.matchMedia(
          '(prefers-color-scheme: dark)',
        ).matches;
        root.classList.toggle('dark', prefersDark);
      }
    };
    apply(settings.theme);

    if (settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => apply('system');
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    }
  }, [settings.theme]);

  // Capture PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Listen for Service Worker OPEN_TASK messages or URL ?openTask=
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const openTask = params.get('openTask');
    if (openTask) {
      setOpenTaskRequestId(openTask);
      window.history.replaceState({}, '', window.location.pathname);
    }

    if ('serviceWorker' in navigator) {
      const onMsg = (event: MessageEvent) => {
        if (event.data?.type === 'OPEN_TASK' && event.data.instanceId) {
          setOpenTaskRequestId(event.data.instanceId);
        }
      };
      navigator.serviceWorker.addEventListener('message', onMsg);
      return () => navigator.serviceWorker.removeEventListener('message', onMsg);
    }
  }, []);

  // Load initial data from IndexedDB
  useEffect(() => {
    let mounted = true;
    initializeStore().then((data) => {
      if (!mounted) return;
      setTasks(data.tasks);
      setOverrides(data.overrides);
      setCategories(data.categories);
      setFiredReminders(data.firedReminders);
      firedIdsRef.current = new Set(data.firedReminders.map((r) => r.id));
      setSettings(data.settings);
      setIsLoaded(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Clock tick every 10s + visibility wakeup
  useEffect(() => {
    const tick = () => {
      setNowMs(Date.now());
      setNotificationStatus(getNotificationStatus());
    };
    const interval = window.setInterval(tick, 10_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', tick);
    };
  }, []);

  // Reminder evaluation loop
  useEffect(() => {
    if (!isLoaded) return;

    const today = toLocalDateString(new Date(nowMs));
    const yesterday = addDays(today, -1);
    const tomorrow = addDays(today, 1);

    const candidateInstances = expandTasksInRange(
      tasks,
      overrides,
      yesterday,
      tomorrow,
      nowMs,
    );

    const due = evaluateDueReminders(
      candidateInstances,
      firedIdsRef.current,
      nowMs,
      settingsRef.current.lastActiveAt,
    );

    if (due.length > 0) {
      const newRecords: FiredReminderRecord[] = [];
      for (const alarm of due) {
        firedIdsRef.current.add(alarm.id);
        const rec: FiredReminderRecord = {
          id: alarm.id,
          instanceId: alarm.instance.instanceId,
          seriesId: alarm.instance.seriesId,
          reminderKey: alarm.reminderKey,
          firedAt: nowMs,
        };
        newRecords.push(rec);
        void saveFiredReminder(rec);

        if (settingsRef.current.notificationsEnabled) {
          void dispatchSystemNotification(alarm, (instId) =>
            setOpenTaskRequestId(instId),
          );
        }
      }
      setFiredReminders((prev) => [...prev, ...newRecords]);
      setActiveAlarms((prev) => {
        const existingIds = new Set(prev.map((a) => a.id));
        const uniqueNew = due.filter((a) => !existingIds.has(a.id));
        return [...prev, ...uniqueNew];
      });
    }

    // Persist lastActiveAt heartbeat
    const updatedSettings: AppSettings = {
      ...settingsRef.current,
      lastActiveAt: nowMs,
    };
    void saveSettings(updatedSettings);
  }, [isLoaded, nowMs, tasks, overrides]);

  // Manage alarm sound loop whenever activeAlarms changes
  useEffect(() => {
    if (activeAlarms.length > 0 && settings.soundEnabled) {
      soundService.startAlarmLoop(settings.alarmSound, settings.alarmVolume);
    } else {
      soundService.stopAlarmLoop();
    }
    return () => {
      soundService.stopAlarmLoop();
    };
  }, [
    activeAlarms.length,
    settings.soundEnabled,
    settings.alarmSound,
    settings.alarmVolume,
  ]);

  const todayStr = useMemo(
    () => getTodayDateString(new Date(nowMs)),
    [nowMs],
  );

  const getInstancesInRange = useCallback(
    (start: string, end: string) =>
      expandTasksInRange(tasks, overrides, start, end, nowMs),
    [tasks, overrides, nowMs],
  );

  const getOverdueInstances = useCallback(() => {
    if (tasks.length === 0) return [];
    let earliest = todayStr;
    for (const t of tasks) {
      if (t.date < earliest) earliest = t.date;
    }
    // Cap lookback to 180 days for performance safety
    const minDate = addDays(todayStr, -180);
    const start = earliest < minDate ? minDate : earliest;
    const all = expandTasksInRange(tasks, overrides, start, todayStr, nowMs);
    return all.filter((inst) => inst.isOverdue);
  }, [tasks, overrides, todayStr, nowMs]);

  const getCompletedInstances = useCallback(() => {
    const start = addDays(todayStr, -180);
    const end = addDays(todayStr, 30);
    const all = expandTasksInRange(tasks, overrides, start, end, nowMs);
    return all
      .filter((inst) => inst.isCompleted)
      .sort((a, b) =>
        (b.completedAt ?? b.effectiveDate).localeCompare(
          a.completedAt ?? a.effectiveDate,
        ),
      );
  }, [tasks, overrides, todayStr, nowMs]);

  const createTask = useCallback(async (input: TaskFormInput) => {
    const nowIso = new Date().toISOString();
    const newTask: TaskSeries = {
      id: `task-${crypto.randomUUID()}`,
      title: input.title.trim(),
      description: input.description.trim(),
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime || undefined,
      categoryId: input.categoryId,
      priority: input.priority,
      reminders: input.reminders,
      recurrence: input.recurrence,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await saveTaskSeries(newTask);
    setTasks((prev) => [...prev, newTask]);
    return newTask;
  }, []);

  const updateTask = useCallback(
    async (instance: TaskInstance, input: TaskFormInput, scope: EditScope) => {
      const series = tasks.find((t) => t.id === instance.seriesId);
      if (!series) return;
      const nowIso = new Date().toISOString();

      if (!instance.isRecurring || scope === 'series') {
        const updated: TaskSeries = {
          ...series,
          title: input.title.trim(),
          description: input.description.trim(),
          date: input.date,
          startTime: input.startTime,
          endTime: input.endTime || undefined,
          categoryId: input.categoryId,
          priority: input.priority,
          reminders: input.reminders,
          recurrence: input.recurrence,
          updatedAt: nowIso,
        };
        await saveTaskSeries(updated);
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
        return;
      }

      if (scope === 'this') {
        const ovId = `${series.id}__${instance.occurrenceDate}`;
        const existing = overrides.find((o) => o.id === ovId);
        const nextOv: OccurrenceOverride = {
          ...(existing ?? {
            id: ovId,
            seriesId: series.id,
            occurrenceDate: instance.occurrenceDate,
            status: 'pending',
          }),
          titleOverride: input.title.trim(),
          descriptionOverride: input.description.trim(),
          rescheduledDate: input.date,
          rescheduledStartTime: input.startTime,
          rescheduledEndTime: input.endTime || undefined,
          categoryIdOverride: input.categoryId,
          priorityOverride: input.priority,
          remindersOverride: input.reminders,
        };
        await saveOverride(nextOv);
        setOverrides((prev) => {
          const exists = prev.some((o) => o.id === ovId);
          return exists
            ? prev.map((o) => (o.id === ovId ? nextOv : o))
            : [...prev, nextOv];
        });
        return;
      }

      // scope === 'future'
      if (instance.occurrenceDate <= series.date) {
        // Editing from the very first occurrence is equivalent to editing the series
        const updated: TaskSeries = {
          ...series,
          title: input.title.trim(),
          description: input.description.trim(),
          date: input.date,
          startTime: input.startTime,
          endTime: input.endTime || undefined,
          categoryId: input.categoryId,
          priority: input.priority,
          reminders: input.reminders,
          recurrence: input.recurrence,
          updatedAt: nowIso,
        };
        await saveTaskSeries(updated);
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      } else {
        // Cap old series the day before this occurrence, create new series from here
        const cappedOld: TaskSeries = {
          ...series,
          recurrence: {
            ...series.recurrence,
            endDate: addDays(instance.occurrenceDate, -1),
          },
          updatedAt: nowIso,
        };
        const newSeries: TaskSeries = {
          id: `task-${crypto.randomUUID()}`,
          title: input.title.trim(),
          description: input.description.trim(),
          date: input.date,
          startTime: input.startTime,
          endTime: input.endTime || undefined,
          categoryId: input.categoryId,
          priority: input.priority,
          reminders: input.reminders,
          recurrence: input.recurrence,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await Promise.all([
          saveTaskSeries(cappedOld),
          saveTaskSeries(newSeries),
          deleteOverridesForSeriesFromDate(series.id, instance.occurrenceDate),
        ]);
        setTasks((prev) => [
          ...prev.map((t) => (t.id === cappedOld.id ? cappedOld : t)),
          newSeries,
        ]);
        setOverrides((prev) =>
          prev.filter(
            (o) =>
              !(
                o.seriesId === series.id &&
                o.occurrenceDate >= instance.occurrenceDate
              ),
          ),
        );
      }
    },
    [tasks, overrides],
  );

  const deleteTask = useCallback(
    async (instance: TaskInstance, scope: EditScope) => {
      const series = tasks.find((t) => t.id === instance.seriesId);
      if (!series) return;

      if (!instance.isRecurring || scope === 'series') {
        await deleteTaskSeries(series.id);
        setTasks((prev) => prev.filter((t) => t.id !== series.id));
        setOverrides((prev) => prev.filter((o) => o.seriesId !== series.id));
        return;
      }

      if (scope === 'this') {
        const ovId = `${series.id}__${instance.occurrenceDate}`;
        const existing = overrides.find((o) => o.id === ovId);
        const skippedOv: OccurrenceOverride = {
          ...(existing ?? {
            id: ovId,
            seriesId: series.id,
            occurrenceDate: instance.occurrenceDate,
          }),
          status: 'skipped',
        };
        await saveOverride(skippedOv);
        setOverrides((prev) => {
          const exists = prev.some((o) => o.id === ovId);
          return exists
            ? prev.map((o) => (o.id === ovId ? skippedOv : o))
            : [...prev, skippedOv];
        });
        return;
      }

      // scope === 'future'
      if (instance.occurrenceDate <= series.date) {
        await deleteTaskSeries(series.id);
        setTasks((prev) => prev.filter((t) => t.id !== series.id));
        setOverrides((prev) => prev.filter((o) => o.seriesId !== series.id));
      } else {
        const capped: TaskSeries = {
          ...series,
          recurrence: {
            ...series.recurrence,
            endDate: addDays(instance.occurrenceDate, -1),
          },
          updatedAt: new Date().toISOString(),
        };
        await Promise.all([
          saveTaskSeries(capped),
          deleteOverridesForSeriesFromDate(series.id, instance.occurrenceDate),
        ]);
        setTasks((prev) => prev.map((t) => (t.id === capped.id ? capped : t)));
        setOverrides((prev) =>
          prev.filter(
            (o) =>
              !(
                o.seriesId === series.id &&
                o.occurrenceDate >= instance.occurrenceDate
              ),
          ),
        );
      }
    },
    [tasks, overrides],
  );

  const toggleComplete = useCallback(
    async (instance: TaskInstance) => {
      const series = tasks.find((t) => t.id === instance.seriesId);
      if (!series) return;
      const nextCompleted = !instance.isCompleted;
      const nowIso = new Date().toISOString();

      if (!isTaskRecurring(series.recurrence)) {
        const updated: TaskSeries = {
          ...series,
          completedAt: nextCompleted ? nowIso : undefined,
          snoozedUntil: undefined,
          updatedAt: nowIso,
        };
        await saveTaskSeries(updated);
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      } else {
        const ovId = `${series.id}__${instance.occurrenceDate}`;
        const existing = overrides.find((o) => o.id === ovId);
        const nextOv: OccurrenceOverride = {
          ...(existing ?? {
            id: ovId,
            seriesId: series.id,
            occurrenceDate: instance.occurrenceDate,
          }),
          status: nextCompleted ? 'completed' : 'pending',
          completedAt: nextCompleted ? nowIso : undefined,
          snoozedUntil: undefined,
        };
        await saveOverride(nextOv);
        setOverrides((prev) => {
          const exists = prev.some((o) => o.id === ovId);
          return exists
            ? prev.map((o) => (o.id === ovId ? nextOv : o))
            : [...prev, nextOv];
        });
      }
    },
    [tasks, overrides],
  );

  const rescheduleInstance = useCallback(
    async (
      instance: TaskInstance,
      newDate: string,
      newStartTime?: string,
      newEndTime?: string,
    ) => {
      const series = tasks.find((t) => t.id === instance.seriesId);
      if (!series) return;
      const nowIso = new Date().toISOString();

      if (!isTaskRecurring(series.recurrence)) {
        const updated: TaskSeries = {
          ...series,
          date: newDate,
          startTime: newStartTime ?? series.startTime,
          endTime: newEndTime !== undefined ? newEndTime : series.endTime,
          snoozedUntil: undefined,
          updatedAt: nowIso,
        };
        await saveTaskSeries(updated);
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      } else {
        const ovId = `${series.id}__${instance.occurrenceDate}`;
        const existing = overrides.find((o) => o.id === ovId);
        const nextOv: OccurrenceOverride = {
          ...(existing ?? {
            id: ovId,
            seriesId: series.id,
            occurrenceDate: instance.occurrenceDate,
            status: 'pending',
          }),
          rescheduledDate: newDate,
          rescheduledStartTime: newStartTime ?? existing?.rescheduledStartTime,
          rescheduledEndTime:
            newEndTime !== undefined ? newEndTime : existing?.rescheduledEndTime,
          snoozedUntil: undefined,
        };
        await saveOverride(nextOv);
        setOverrides((prev) => {
          const exists = prev.some((o) => o.id === ovId);
          return exists
            ? prev.map((o) => (o.id === ovId ? nextOv : o))
            : [...prev, nextOv];
        });
      }
    },
    [tasks, overrides],
  );

  const snoozeInstance = useCallback(
    async (instance: TaskInstance, minutes?: number) => {
      const series = tasks.find((t) => t.id === instance.seriesId);
      if (!series) return;
      const snoozeMin = minutes ?? settings.snoozeMinutes;
      const snoozeUntil = Date.now() + snoozeMin * 60_000;

      if (!isTaskRecurring(series.recurrence)) {
        const updated: TaskSeries = {
          ...series,
          snoozedUntil: snoozeUntil,
          updatedAt: new Date().toISOString(),
        };
        await saveTaskSeries(updated);
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      } else {
        const ovId = `${series.id}__${instance.occurrenceDate}`;
        const existing = overrides.find((o) => o.id === ovId);
        const nextOv: OccurrenceOverride = {
          ...(existing ?? {
            id: ovId,
            seriesId: series.id,
            occurrenceDate: instance.occurrenceDate,
            status: 'pending',
          }),
          snoozedUntil: snoozeUntil,
        };
        await saveOverride(nextOv);
        setOverrides((prev) => {
          const exists = prev.some((o) => o.id === ovId);
          return exists
            ? prev.map((o) => (o.id === ovId ? nextOv : o))
            : [...prev, nextOv];
        });
      }
    },
    [tasks, overrides, settings.snoozeMinutes],
  );

  const dismissAlarm = useCallback((alarmId: string) => {
    setActiveAlarms((prev) => prev.filter((a) => a.id !== alarmId));
  }, []);

  const completeFromAlarm = useCallback(
    async (alarm: ActiveAlarm) => {
      if (!alarm.instance.isCompleted) {
        await toggleComplete(alarm.instance);
      }
      setActiveAlarms((prev) => prev.filter((a) => a.id !== alarm.id));
    },
    [toggleComplete],
  );

  const snoozeFromAlarm = useCallback(
    async (alarm: ActiveAlarm, minutes?: number) => {
      await snoozeInstance(alarm.instance, minutes);
      setActiveAlarms((prev) => prev.filter((a) => a.id !== alarm.id));
    },
    [snoozeInstance],
  );

  const addCategory = useCallback(async (name: string, color: string) => {
    const newCat: Category = {
      id: `cat-${crypto.randomUUID()}`,
      name: name.trim(),
      color,
      isDefault: false,
    };
    await saveCategory(newCat);
    setCategories((prev) => [...prev, newCat]);
    return newCat;
  }, []);

  const updateCategory = useCallback(async (category: Category) => {
    await saveCategory(category);
    setCategories((prev) =>
      prev.map((c) => (c.id === category.id ? category : c)),
    );
  }, []);

  const deleteCategory = useCallback(
    async (categoryId: string) => {
      if (categoryId === 'cat-other') return;
      await deleteCategoryFromDB(categoryId);
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
      // Reassign orphaned tasks to 'cat-other'
      const affected = tasks.filter((t) => t.categoryId === categoryId);
      if (affected.length > 0) {
        const updatedList = affected.map((t) => ({
          ...t,
          categoryId: 'cat-other',
          updatedAt: new Date().toISOString(),
        }));
        await Promise.all(updatedList.map(saveTaskSeries));
        setTasks((prev) =>
          prev.map((t) =>
            t.categoryId === categoryId ? { ...t, categoryId: 'cat-other' } : t,
          ),
        );
      }
    },
    [tasks],
  );

  const updateSettings = useCallback(async (partial: Partial<AppSettings>) => {
    const next: AppSettings = {
      ...settingsRef.current,
      ...partial,
      id: 'app-settings',
    };
    settingsRef.current = next;
    setSettings(next);
    await saveSettings(next);
  }, []);

  const requestNotifications = useCallback(async () => {
    const status = await requestNotificationPermission();
    setNotificationStatus(status);
    return status;
  }, []);

  const installPWA = useCallback(async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  }, [installPrompt]);

  const exportBackup = useCallback(async () => {
    return exportAllData();
  }, []);

  const importBackup = useCallback(async (payload: ExportDataPayload) => {
    await importAllData(payload);
    const data = await initializeStore();
    setTasks(data.tasks);
    setOverrides(data.overrides);
    setCategories(data.categories);
    setFiredReminders(data.firedReminders);
    firedIdsRef.current = new Set(data.firedReminders.map((r) => r.id));
    setSettings(data.settings);
  }, []);

  const clearOpenTaskRequest = useCallback(() => {
    setOpenTaskRequestId(null);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      isLoaded,
      tasks,
      overrides,
      categories,
      settings,
      nowMs,
      todayStr,
      activeAlarms,
      notificationStatus,
      canInstallPWA: Boolean(installPrompt),
      installPWA,
      requestNotifications,
      getInstancesInRange,
      getOverdueInstances,
      getCompletedInstances,
      createTask,
      updateTask,
      deleteTask,
      toggleComplete,
      rescheduleInstance,
      snoozeInstance,
      dismissAlarm,
      completeFromAlarm,
      snoozeFromAlarm,
      addCategory,
      updateCategory,
      deleteCategory,
      updateSettings,
      exportBackup,
      importBackup,
      openTaskRequestId,
      clearOpenTaskRequest,
    }),
    [
      isLoaded,
      tasks,
      overrides,
      categories,
      settings,
      nowMs,
      todayStr,
      activeAlarms,
      notificationStatus,
      installPrompt,
      installPWA,
      requestNotifications,
      getInstancesInRange,
      getOverdueInstances,
      getCompletedInstances,
      createTask,
      updateTask,
      deleteTask,
      toggleComplete,
      rescheduleInstance,
      snoozeInstance,
      dismissAlarm,
      completeFromAlarm,
      snoozeFromAlarm,
      addCategory,
      updateCategory,
      deleteCategory,
      updateSettings,
      exportBackup,
      importBackup,
      openTaskRequestId,
      clearOpenTaskRequest,
    ],
  );

  // Keep firedReminders referenced so TS doesn't flag unused
  void firedReminders;

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within AppProvider');
  }
  return ctx;
}
