import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AppSettings,
  Category,
  ExportDataPayload,
  FiredReminderRecord,
  OccurrenceOverride,
  TaskSeries,
} from '../types';

interface CadenceDBSchema extends DBSchema {
  tasks: {
    key: string;
    value: TaskSeries;
  };
  overrides: {
    key: string;
    value: OccurrenceOverride;
    indexes: { 'by-series': string };
  };
  categories: {
    key: string;
    value: Category;
  };
  firedReminders: {
    key: string;
    value: FiredReminderRecord;
    indexes: { 'by-instance': string };
  };
  settings: {
    key: string;
    value: AppSettings;
  };
}

const DB_NAME = 'cadence-tasks-db';
const DB_VERSION = 1;

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-college', name: 'College', color: '#4F46E5', isDefault: true },
  { id: 'cat-assignments', name: 'Assignments', color: '#D97706', isDefault: true },
  { id: 'cat-dsa', name: 'Coding / DSA', color: '#059669', isDefault: true },
  { id: 'cat-projects', name: 'Projects', color: '#0284C7', isDefault: true },
  { id: 'cat-hackathons', name: 'Hackathons', color: '#9333EA', isDefault: true },
  { id: 'cat-internships', name: 'Internships', color: '#E11D48', isDefault: true },
  { id: 'cat-personal', name: 'Personal', color: '#0D9488', isDefault: true },
  { id: 'cat-events', name: 'Events', color: '#EA580C', isDefault: true },
  { id: 'cat-other', name: 'Other', color: '#64748B', isDefault: true },
];

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app-settings',
  theme: 'system',
  defaultReminderOffsets: [20, 10, 5, 0],
  soundEnabled: true,
  alarmSound: 'chime',
  alarmVolume: 0.8,
  snoozeMinutes: 5,
  notificationsEnabled: true,
  lastActiveAt: Date.now(),
};

let dbPromise: Promise<IDBPDatabase<CadenceDBSchema>> | null = null;

export function getDB(): Promise<IDBPDatabase<CadenceDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<CadenceDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('tasks')) {
          db.createObjectStore('tasks', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('overrides')) {
          const overrideStore = db.createObjectStore('overrides', { keyPath: 'id' });
          overrideStore.createIndex('by-series', 'seriesId');
        }
        if (!db.objectStoreNames.contains('categories')) {
          db.createObjectStore('categories', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('firedReminders')) {
          const firedStore = db.createObjectStore('firedReminders', { keyPath: 'id' });
          firedStore.createIndex('by-instance', 'instanceId');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function initializeStore(): Promise<{
  tasks: TaskSeries[];
  overrides: OccurrenceOverride[];
  categories: Category[];
  firedReminders: FiredReminderRecord[];
  settings: AppSettings;
}> {
  const db = await getDB();

  let categories = await db.getAll('categories');
  if (categories.length === 0) {
    const tx = db.transaction('categories', 'readwrite');
    for (const cat of DEFAULT_CATEGORIES) {
      await tx.store.put(cat);
    }
    await tx.done;
    categories = [...DEFAULT_CATEGORIES];
  }

  let settings = await db.get('settings', 'app-settings');
  if (!settings) {
    settings = { ...DEFAULT_SETTINGS, lastActiveAt: Date.now() };
    await db.put('settings', settings);
  }

  const [tasks, overrides, firedReminders] = await Promise.all([
    db.getAll('tasks'),
    db.getAll('overrides'),
    db.getAll('firedReminders'),
  ]);

  return { tasks, overrides, categories, firedReminders, settings };
}

export async function saveTaskSeries(task: TaskSeries): Promise<void> {
  const db = await getDB();
  await db.put('tasks', task);
}

export async function deleteTaskSeries(seriesId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['tasks', 'overrides'], 'readwrite');
  await tx.objectStore('tasks').delete(seriesId);
  const index = tx.objectStore('overrides').index('by-series');
  let cursor = await index.openCursor(seriesId);
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
}

export async function saveOverride(override: OccurrenceOverride): Promise<void> {
  const db = await getDB();
  await db.put('overrides', override);
}

export async function deleteOverridesForSeriesFromDate(
  seriesId: string,
  fromDate: string,
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('overrides', 'readwrite');
  const index = tx.store.index('by-series');
  let cursor = await index.openCursor(seriesId);
  while (cursor) {
    if (cursor.value.occurrenceDate >= fromDate) {
      await cursor.delete();
    }
    cursor = await cursor.continue();
  }
  await tx.done;
}

export async function saveCategory(category: Category): Promise<void> {
  const db = await getDB();
  await db.put('categories', category);
}

export async function deleteCategoryFromDB(categoryId: string): Promise<void> {
  const db = await getDB();
  await db.delete('categories', categoryId);
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDB();
  await db.put('settings', settings);
}

export async function saveFiredReminder(record: FiredReminderRecord): Promise<void> {
  const db = await getDB();
  await db.put('firedReminders', record);
}

export async function exportAllData(): Promise<ExportDataPayload> {
  const db = await getDB();
  const [tasks, overrides, categories, settings] = await Promise.all([
    db.getAll('tasks'),
    db.getAll('overrides'),
    db.getAll('categories'),
    db.get('settings', 'app-settings'),
  ]);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    tasks,
    overrides,
    categories,
    settings: settings ?? DEFAULT_SETTINGS,
  };
}

export async function importAllData(payload: ExportDataPayload): Promise<void> {
  if (!payload || payload.version !== 1 || !Array.isArray(payload.tasks)) {
    throw new Error('Invalid backup file format.');
  }

  const db = await getDB();
  const tx = db.transaction(
    ['tasks', 'overrides', 'categories', 'settings', 'firedReminders'],
    'readwrite',
  );

  await tx.objectStore('tasks').clear();
  await tx.objectStore('overrides').clear();
  await tx.objectStore('categories').clear();
  await tx.objectStore('firedReminders').clear();

  for (const task of payload.tasks) {
    await tx.objectStore('tasks').put(task);
  }
  for (const ov of payload.overrides ?? []) {
    await tx.objectStore('overrides').put(ov);
  }
  const cats =
    payload.categories && payload.categories.length > 0
      ? payload.categories
      : DEFAULT_CATEGORIES;
  for (const cat of cats) {
    await tx.objectStore('categories').put(cat);
  }
  await tx.objectStore('settings').put({
    ...DEFAULT_SETTINGS,
    ...(payload.settings ?? {}),
    id: 'app-settings',
  });

  await tx.done;
}
