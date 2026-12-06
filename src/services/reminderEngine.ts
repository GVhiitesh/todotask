import type { ActiveAlarm, TaskInstance } from '../types';

const MISSED_THRESHOLD_MS = 90_000; // 90 seconds
const MAX_MISSED_LOOKBACK_MS = 12 * 60 * 60 * 1000; // 12 hours

/**
 * Evaluates which reminders should fire at `nowMs` without duplicating
 * any reminder already recorded in `firedIds`.
 */
export function evaluateDueReminders(
  instances: TaskInstance[],
  firedIds: Set<string>,
  nowMs: number,
  lastActiveAt: number,
): ActiveAlarm[] {
  const due: ActiveAlarm[] = [];

  for (const inst of instances) {
    if (inst.isCompleted) continue;

    // 1. Scheduled reminder intervals
    for (const rem of inst.reminders) {
      if (!rem.enabled) continue;
      const reminderKey = `offset_${rem.offsetMinutes}`;
      const recordId = `${inst.instanceId}__${reminderKey}`;
      if (firedIds.has(recordId)) continue;

      const triggerAt = inst.scheduledAt - rem.offsetMinutes * 60_000;
      if (triggerAt > nowMs) continue;

      // Avoid dredging up ancient reminders from weeks ago, while catching
      // anything missed since lastActiveAt or within the last 12 hours.
      const withinLookback =
        triggerAt >= lastActiveAt - 60_000 ||
        triggerAt >= nowMs - MAX_MISSED_LOOKBACK_MS;

      if (!withinLookback) continue;

      due.push({
        id: recordId,
        instance: inst,
        reminderKey,
        offsetMinutes: rem.offsetMinutes,
        isSnooze: false,
        isMissed: triggerAt < nowMs - MISSED_THRESHOLD_MS,
        triggeredAt: nowMs,
      });
    }

    // 2. Snoozed reminder
    if (inst.snoozedUntil && inst.snoozedUntil <= nowMs) {
      const reminderKey = `snooze_${inst.snoozedUntil}`;
      const recordId = `${inst.instanceId}__${reminderKey}`;
      if (!firedIds.has(recordId)) {
        due.push({
          id: recordId,
          instance: inst,
          reminderKey,
          offsetMinutes: 0,
          isSnooze: true,
          isMissed: inst.snoozedUntil < nowMs - MISSED_THRESHOLD_MS,
          triggeredAt: nowMs,
        });
      }
    }
  }

  // Sort most urgent / latest first
  due.sort((a, b) => a.instance.scheduledAt - b.instance.scheduledAt);
  return due;
}
