export type Priority = 'urgent' | 'important' | 'normal';

export type RecurrenceType = 'none' | 'daily' | 'weekly' | 'monthly' | 'custom';

export type CustomRecurrenceUnit = 'days' | 'weeks' | 'months';

export type EditScope = 'this' | 'future' | 'series';

export type AlarmSoundType = 'chime' | 'bell' | 'pulse' | 'gentle';

export type ThemeMode = 'light' | 'dark' | 'system';

export type NavView =
  | 'today'
  | 'weekly'
  | 'upcoming'
  | 'overdue'
  | 'calendar'
  | 'completed'
  | 'settings';

export interface ReminderConfig {
  id: string;
  /** Minutes before scheduled start time. 0 = at scheduled time. */
  offsetMinutes: number;
  enabled: boolean;
}

export interface RecurrenceRule {
  type: RecurrenceType;
  /** Interval in days/weeks/months (e.g., 1 = every week, 2 = every 2 weeks). */
  interval: number;
  /** 0 (Sun) through 6 (Sat) for weekly / custom-weeks recurrence. */
  weekdays?: number[];
  /** Unit when type === 'custom'. */
  customUnit?: CustomRecurrenceUnit;
  /** Optional inclusive end date (YYYY-MM-DD). */
  endDate?: string;
  /** Whether recurrence is active. */
  enabled: boolean;
}

export interface TaskSeries {
  id: string;
  title: string;
  description: string;
  /** Local date YYYY-MM-DD */
  date: string;
  /** Local 24h time HH:mm */
  startTime: string;
  /** Optional local 24h time HH:mm */
  endTime?: string;
  categoryId: string;
  priority: Priority;
  reminders: ReminderConfig[];
  recurrence: RecurrenceRule;
  /** For non-recurring tasks, ISO timestamp when completed. */
  completedAt?: string;
  /** For non-recurring tasks, epoch ms if snoozed. */
  snoozedUntil?: number;
  createdAt: string;
  updatedAt: string;
}

export interface OccurrenceOverride {
  /** Composite key: `${seriesId}__${occurrenceDate}` */
  id: string;
  seriesId: string;
  /** Original scheduled YYYY-MM-DD in the series */
  occurrenceDate: string;
  status: 'pending' | 'completed' | 'skipped';
  completedAt?: string;
  rescheduledDate?: string;
  rescheduledStartTime?: string;
  rescheduledEndTime?: string;
  titleOverride?: string;
  descriptionOverride?: string;
  categoryIdOverride?: string;
  priorityOverride?: Priority;
  remindersOverride?: ReminderConfig[];
  snoozedUntil?: number;
}

export interface TaskInstance {
  /** Composite key: `${seriesId}__${occurrenceDate}` (or seriesId for non-recurring) */
  instanceId: string;
  seriesId: string;
  /** Original occurrence date (YYYY-MM-DD) */
  occurrenceDate: string;
  /** Actual displayed/scheduled date (YYYY-MM-DD), accounting for rescheduling */
  effectiveDate: string;
  startTime: string;
  endTime?: string;
  title: string;
  description: string;
  categoryId: string;
  priority: Priority;
  reminders: ReminderConfig[];
  isRecurring: boolean;
  recurrence: RecurrenceRule;
  isCompleted: boolean;
  completedAt?: string;
  snoozedUntil?: number;
  /** Epoch ms of scheduled start */
  scheduledAt: number;
  isOverdue: boolean;
  hasOverride: boolean;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  isDefault?: boolean;
}

export interface FiredReminderRecord {
  /** `${instanceId}__${reminderKey}` */
  id: string;
  instanceId: string;
  seriesId: string;
  reminderKey: string;
  firedAt: number;
  dismissedAt?: number;
  action?: 'snoozed' | 'completed' | 'dismissed';
}

export interface ActiveAlarm {
  id: string;
  instance: TaskInstance;
  reminderKey: string;
  offsetMinutes: number;
  isSnooze: boolean;
  isMissed: boolean;
  triggeredAt: number;
}

export interface AppSettings {
  id: 'app-settings';
  theme: ThemeMode;
  /** Default reminder offsets in minutes before task start */
  defaultReminderOffsets: number[];
  soundEnabled: boolean;
  alarmSound: AlarmSoundType;
  alarmVolume: number;
  snoozeMinutes: number;
  notificationsEnabled: boolean;
  lastActiveAt: number;
}

export interface ExportDataPayload {
  version: 1;
  exportedAt: string;
  tasks: TaskSeries[];
  overrides: OccurrenceOverride[];
  categories: Category[];
  settings: AppSettings;
}
