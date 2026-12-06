import { describe, expect, it } from 'vitest';
import type { OccurrenceOverride, TaskSeries } from '../../types';
import { evaluateDueReminders } from '../../services/reminderEngine';
import {
  addMonths,
  diffCalendarDays,
  parseLocalDateTime,
} from '../dateUtils';
import {
  expandTasksInRange,
  generateOccurrenceDatesInRange,
} from '../recurrence';

const makeTask = (overrides: Partial<TaskSeries> = {}): TaskSeries => ({
  id: 'task-1',
  title: 'DSA Practice',
  description: '',
  date: '2026-12-03', // Thursday
  startTime: '10:00',
  categoryId: 'cat-dsa',
  priority: 'important',
  reminders: [
    { id: 'r20', offsetMinutes: 20, enabled: true },
    { id: 'r10', offsetMinutes: 10, enabled: true },
    { id: 'r5', offsetMinutes: 5, enabled: true },
    { id: 'r0', offsetMinutes: 0, enabled: true },
  ],
  recurrence: {
    type: 'none',
    interval: 1,
    enabled: false,
  },
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
});

describe('recurrence & occurrence expansion', () => {
  it('repeats weekly on Thursday across multiple weeks without duplicates', () => {
    const task = makeTask({
      date: '2026-12-03', // Thursday
      recurrence: {
        type: 'weekly',
        interval: 1,
        weekdays: [4], // Thursday
        enabled: true,
      },
    });

    const dates = generateOccurrenceDatesInRange(
      task,
      '2026-12-01',
      '2026-12-31',
    );

    expect(dates).toEqual([
      '2026-12-03',
      '2026-12-10',
      '2026-12-17',
      '2026-12-24',
      '2026-12-31',
    ]);
  });

  it('respects recurrence endDate and custom multi-weekday selection', () => {
    const task = makeTask({
      date: '2026-12-07', // Monday
      recurrence: {
        type: 'weekly',
        interval: 1,
        weekdays: [1, 3, 5], // Mon, Wed, Fri
        endDate: '2026-12-14',
        enabled: true,
      },
    });

    const dates = generateOccurrenceDatesInRange(
      task,
      '2026-12-01',
      '2026-12-31',
    );

    expect(dates).toEqual([
      '2026-12-07',
      '2026-12-09',
      '2026-12-11',
      '2026-12-14',
    ]);
  });

  it('clamps monthly recurrence on the 31st cleanly', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29'); // leap year
  });

  it('computes calendar day diff accurately across DST boundaries', () => {
    // US Spring forward 2026-03-08
    expect(diffCalendarDays('2026-03-07', '2026-03-09')).toBe(2);
    // US Fall back 2026-11-01
    expect(diffCalendarDays('2026-10-31', '2026-11-02')).toBe(2);
  });

  it('completing one occurrence does not complete other occurrences', () => {
    const task = makeTask({
      date: '2026-12-03',
      recurrence: {
        type: 'weekly',
        interval: 1,
        weekdays: [4],
        enabled: true,
      },
    });

    const overrides: OccurrenceOverride[] = [
      {
        id: 'task-1__2026-12-03',
        seriesId: 'task-1',
        occurrenceDate: '2026-12-03',
        status: 'completed',
        completedAt: '2026-12-03T10:05:00.000Z',
      },
    ];

    const instances = expandTasksInRange(
      [task],
      overrides,
      '2026-12-01',
      '2026-12-17',
      parseLocalDateTime('2026-12-04', '09:00').getTime(),
    );

    expect(instances).toHaveLength(3);
    expect(instances[0].isCompleted).toBe(true);
    expect(instances[1].isCompleted).toBe(false);
    expect(instances[2].isCompleted).toBe(false);
  });

  it('handles single-occurrence rescheduling into another date', () => {
    const task = makeTask({
      date: '2026-12-03',
      recurrence: {
        type: 'weekly',
        interval: 1,
        weekdays: [4],
        enabled: true,
      },
    });

    const overrides: OccurrenceOverride[] = [
      {
        id: 'task-1__2026-12-10',
        seriesId: 'task-1',
        occurrenceDate: '2026-12-10',
        status: 'pending',
        rescheduledDate: '2026-12-11',
        rescheduledStartTime: '14:30',
      },
    ];

    const instances = expandTasksInRange(
      [task],
      overrides,
      '2026-12-10',
      '2026-12-12',
      parseLocalDateTime('2026-12-09', '09:00').getTime(),
    );

    expect(instances).toHaveLength(1);
    expect(instances[0].effectiveDate).toBe('2026-12-11');
    expect(instances[0].startTime).toBe('14:30');
  });
});

describe('reminderEngine', () => {
  it('triggers 20m, 10m, 5m, and 0m reminders at 9:40, 9:50, 9:55, 10:00 without duplicates', () => {
    const task = makeTask({
      date: '2026-12-06',
      startTime: '10:00',
    });

    const instances = expandTasksInRange(
      [task],
      [],
      '2026-12-06',
      '2026-12-06',
      parseLocalDateTime('2026-12-06', '09:00').getTime(),
    );

    const fired = new Set<string>();
    const lastActive = parseLocalDateTime('2026-12-06', '09:00').getTime();

    // 9:39 -> none
    expect(
      evaluateDueReminders(
        instances,
        fired,
        parseLocalDateTime('2026-12-06', '09:39').getTime(),
        lastActive,
      ),
    ).toHaveLength(0);

    // 9:40 -> 20m reminder
    const at940 = evaluateDueReminders(
      instances,
      fired,
      parseLocalDateTime('2026-12-06', '09:40').getTime(),
      lastActive,
    );
    expect(at940.map((a) => a.offsetMinutes)).toEqual([20]);
    at940.forEach((a) => fired.add(a.id));

    // 9:41 -> no duplicate
    expect(
      evaluateDueReminders(
        instances,
        fired,
        parseLocalDateTime('2026-12-06', '09:41').getTime(),
        lastActive,
      ),
    ).toHaveLength(0);

    // 9:50 -> 10m reminder
    const at950 = evaluateDueReminders(
      instances,
      fired,
      parseLocalDateTime('2026-12-06', '09:50').getTime(),
      lastActive,
    );
    expect(at950.map((a) => a.offsetMinutes)).toEqual([10]);
    at950.forEach((a) => fired.add(a.id));

    // 9:55 -> 5m reminder
    const at955 = evaluateDueReminders(
      instances,
      fired,
      parseLocalDateTime('2026-12-06', '09:55').getTime(),
      lastActive,
    );
    expect(at955.map((a) => a.offsetMinutes)).toEqual([5]);
    at955.forEach((a) => fired.add(a.id));

    // 10:00 -> 0m reminder
    const at1000 = evaluateDueReminders(
      instances,
      fired,
      parseLocalDateTime('2026-12-06', '10:00').getTime(),
      lastActive,
    );
    expect(at1000.map((a) => a.offsetMinutes)).toEqual([0]);
  });

  it('catches missed reminders when app reopens', () => {
    const task = makeTask({
      date: '2026-12-06',
      startTime: '10:00',
      reminders: [{ id: 'r0', offsetMinutes: 0, enabled: true }],
    });

    const instances = expandTasksInRange(
      [task],
      [],
      '2026-12-06',
      '2026-12-06',
      parseLocalDateTime('2026-12-06', '10:15').getTime(),
    );

    const due = evaluateDueReminders(
      instances,
      new Set(),
      parseLocalDateTime('2026-12-06', '10:15').getTime(),
      parseLocalDateTime('2026-12-06', '09:00').getTime(),
    );

    expect(due).toHaveLength(1);
    expect(due[0].isMissed).toBe(true);
  });
});
