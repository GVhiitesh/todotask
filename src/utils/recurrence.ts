import type {
  OccurrenceOverride,
  RecurrenceRule,
  TaskInstance,
  TaskSeries,
} from '../types';
import {
  addDays,
  addMonths,
  diffCalendarDays,
  getMondayOfWeek,
  getWeekday,
  parseLocalDateTime,
} from './dateUtils';

export function isTaskRecurring(recurrence: RecurrenceRule): boolean {
  return recurrence.enabled && recurrence.type !== 'none';
}

/**
 * Generates all original occurrence dates (YYYY-MM-DD) for a TaskSeries
 * that fall within [rangeStart, rangeEnd] inclusive.
 */
export function generateOccurrenceDatesInRange(
  task: TaskSeries,
  rangeStart: string,
  rangeEnd: string,
): string[] {
  if (rangeEnd < task.date) return [];

  const { recurrence } = task;
  const effectiveEnd =
    recurrence.endDate && recurrence.endDate < rangeEnd
      ? recurrence.endDate
      : rangeEnd;

  if (effectiveEnd < task.date) return [];

  if (!isTaskRecurring(recurrence)) {
    if (task.date >= rangeStart && task.date <= effectiveEnd) {
      return [task.date];
    }
    return [];
  }

  const interval = Math.max(1, recurrence.interval || 1);
  const results: string[] = [];

  if (
    recurrence.type === 'daily' ||
    (recurrence.type === 'custom' && recurrence.customUnit === 'days')
  ) {
    const startOffset = Math.max(0, diffCalendarDays(task.date, rangeStart));
    const firstStep = Math.ceil(startOffset / interval) * interval;
    let cursor = addDays(task.date, firstStep);
    while (cursor <= effectiveEnd) {
      if (cursor >= rangeStart) {
        results.push(cursor);
      }
      cursor = addDays(cursor, interval);
    }
    return results;
  }

  if (
    recurrence.type === 'weekly' ||
    (recurrence.type === 'custom' && recurrence.customUnit === 'weeks')
  ) {
    const weekdays =
      recurrence.weekdays && recurrence.weekdays.length > 0
        ? [...new Set(recurrence.weekdays)]
        : [getWeekday(task.date)];

    const seriesMonday = getMondayOfWeek(task.date);
    const rangeMonday = getMondayOfWeek(
      rangeStart > task.date ? rangeStart : task.date,
    );
    const weeksFromStart = Math.max(
      0,
      Math.round(diffCalendarDays(seriesMonday, rangeMonday) / 7),
    );
    const firstWeekStep = Math.ceil(weeksFromStart / interval) * interval;
    let weekMonday = addDays(seriesMonday, firstWeekStep * 7);

    while (weekMonday <= effectiveEnd) {
      for (let offset = 0; offset < 7; offset++) {
        const candidate = addDays(weekMonday, offset);
        if (candidate < task.date) continue;
        if (candidate > effectiveEnd) break;
        if (candidate >= rangeStart && weekdays.includes(getWeekday(candidate))) {
          results.push(candidate);
        }
      }
      weekMonday = addDays(weekMonday, interval * 7);
    }
    return results;
  }

  if (
    recurrence.type === 'monthly' ||
    (recurrence.type === 'custom' && recurrence.customUnit === 'months')
  ) {
    const [sy, sm] = task.date.split('-').map(Number);
    const [ry, rm] = (rangeStart > task.date ? rangeStart : task.date)
      .split('-')
      .map(Number);
    const monthsDiff = Math.max(0, (ry - sy) * 12 + (rm - sm));
    let step = Math.floor(monthsDiff / interval) * interval;

    while (true) {
      const candidate = addMonths(task.date, step);
      if (candidate > effectiveEnd) break;
      if (candidate >= rangeStart && candidate >= task.date) {
        results.push(candidate);
      }
      step += interval;
    }
    return results;
  }

  return results;
}

export function buildTaskInstance(
  task: TaskSeries,
  occurrenceDate: string,
  override: OccurrenceOverride | undefined,
  nowMs: number,
): TaskInstance {
  const recurring = isTaskRecurring(task.recurrence);
  const instanceId = recurring
    ? `${task.id}__${occurrenceDate}`
    : task.id;

  const effectiveDate = override?.rescheduledDate ?? occurrenceDate;
  const startTime = override?.rescheduledStartTime ?? task.startTime;
  const endTime =
    override?.rescheduledEndTime !== undefined
      ? override.rescheduledEndTime
      : task.endTime;

  const isCompleted = recurring
    ? override?.status === 'completed'
    : Boolean(task.completedAt) || override?.status === 'completed';

  const completedAt = recurring
    ? override?.completedAt
    : task.completedAt ?? override?.completedAt;

  const scheduledAt = parseLocalDateTime(effectiveDate, startTime).getTime();

  return {
    instanceId,
    seriesId: task.id,
    occurrenceDate,
    effectiveDate,
    startTime,
    endTime,
    title: override?.titleOverride ?? task.title,
    description: override?.descriptionOverride ?? task.description,
    categoryId: override?.categoryIdOverride ?? task.categoryId,
    priority: override?.priorityOverride ?? task.priority,
    reminders: override?.remindersOverride ?? task.reminders,
    isRecurring: recurring,
    recurrence: task.recurrence,
    isCompleted,
    completedAt,
    snoozedUntil: recurring ? override?.snoozedUntil : task.snoozedUntil ?? override?.snoozedUntil,
    scheduledAt,
    isOverdue: !isCompleted && scheduledAt < nowMs,
    hasOverride: Boolean(override),
  };
}

/**
 * Expands all TaskSeries + OccurrenceOverrides into concrete TaskInstances
 * whose effectiveDate falls within [rangeStart, rangeEnd].
 * Guarantees no duplicate instanceIds.
 */
export function expandTasksInRange(
  tasks: TaskSeries[],
  overrides: OccurrenceOverride[],
  rangeStart: string,
  rangeEnd: string,
  nowMs: number = Date.now(),
): TaskInstance[] {
  const overrideMap = new Map<string, OccurrenceOverride>();
  const overridesBySeries = new Map<string, OccurrenceOverride[]>();

  for (const ov of overrides) {
    overrideMap.set(ov.id, ov);
    const list = overridesBySeries.get(ov.seriesId);
    if (list) {
      list.push(ov);
    } else {
      overridesBySeries.set(ov.seriesId, [ov]);
    }
  }

  const seenIds = new Set<string>();
  const instances: TaskInstance[] = [];

  for (const task of tasks) {
    const recurring = isTaskRecurring(task.recurrence);
    const occDates = generateOccurrenceDatesInRange(task, rangeStart, rangeEnd);

    for (const occDate of occDates) {
      const ovId = `${task.id}__${occDate}`;
      const ov = overrideMap.get(ovId);
      if (ov?.status === 'skipped') continue;
      if (
        ov?.rescheduledDate &&
        (ov.rescheduledDate < rangeStart || ov.rescheduledDate > rangeEnd)
      ) {
        continue;
      }

      const inst = buildTaskInstance(task, occDate, ov, nowMs);
      if (!seenIds.has(inst.instanceId)) {
        seenIds.add(inst.instanceId);
        instances.push(inst);
      }
    }

    // Include occurrences rescheduled INTO [rangeStart, rangeEnd] from outside
    const seriesOverrides = overridesBySeries.get(task.id) ?? [];
    for (const ov of seriesOverrides) {
      if (ov.status === 'skipped') continue;
      if (!ov.rescheduledDate) continue;
      if (ov.rescheduledDate < rangeStart || ov.rescheduledDate > rangeEnd) {
        continue;
      }
      if (!recurring && ov.occurrenceDate !== task.date) continue;

      const inst = buildTaskInstance(task, ov.occurrenceDate, ov, nowMs);
      if (!seenIds.has(inst.instanceId)) {
        seenIds.add(inst.instanceId);
        instances.push(inst);
      }
    }
  }

  return sortTaskInstances(instances);
}

export function sortTaskInstances(instances: TaskInstance[]): TaskInstance[] {
  const priorityWeight: Record<TaskInstance['priority'], number> = {
    urgent: 0,
    important: 1,
    normal: 2,
  };

  return [...instances].sort((a, b) => {
    if (a.effectiveDate !== b.effectiveDate) {
      return a.effectiveDate.localeCompare(b.effectiveDate);
    }
    if (a.startTime !== b.startTime) {
      return a.startTime.localeCompare(b.startTime);
    }
    if (priorityWeight[a.priority] !== priorityWeight[b.priority]) {
      return priorityWeight[a.priority] - priorityWeight[b.priority];
    }
    return a.title.localeCompare(b.title);
  });
}

export function describeRecurrence(rule: RecurrenceRule): string {
  if (!isTaskRecurring(rule)) return 'Does not repeat';
  const interval = Math.max(1, rule.interval || 1);

  if (rule.type === 'daily') {
    return interval === 1 ? 'Every day' : `Every ${interval} days`;
  }
  if (rule.type === 'weekly') {
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const days = (rule.weekdays ?? [])
      .slice()
      .sort((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b))
      .map((d) => dayNames[d]);
    const prefix = interval === 1 ? 'Every week' : `Every ${interval} weeks`;
    return days.length > 0 ? `${prefix} on ${days.join(', ')}` : prefix;
  }
  if (rule.type === 'monthly') {
    return interval === 1 ? 'Every month' : `Every ${interval} months`;
  }
  if (rule.type === 'custom') {
    const unit = rule.customUnit ?? 'days';
    const singular = unit.slice(0, -1);
    const label = interval === 1 ? singular : `${interval} ${unit}`;
    if (unit === 'weeks' && rule.weekdays && rule.weekdays.length > 0) {
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const days = rule.weekdays.map((d) => dayNames[d]).join(', ');
      return `Every ${label} on ${days}`;
    }
    return `Every ${label}`;
  }
  return 'Does not repeat';
}
