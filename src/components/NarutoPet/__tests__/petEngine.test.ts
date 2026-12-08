import { describe, expect, it } from 'vitest';
import type { TaskInstance } from '../../../types';
import {
  getDefaultPetState,
  getEffectiveStreak,
  getRankForXp,
  syncPetProgress,
} from '../petEngine';

const makeInst = (
  id: string,
  date: string,
  isCompleted: boolean,
  priority: TaskInstance['priority'] = 'normal',
): TaskInstance => ({
  instanceId: id,
  seriesId: id,
  occurrenceDate: date,
  effectiveDate: date,
  startTime: '10:00',
  title: `Task ${id}`,
  description: '',
  categoryId: 'cat-personal',
  priority,
  reminders: [],
  isRecurring: false,
  recurrence: { type: 'none', interval: 1, enabled: false },
  isCompleted,
  scheduledAt: Date.now(),
  isOverdue: false,
  hasOverride: false,
});

describe('Naruto petEngine', () => {
  it('awards XP once per completed task and never duplicates', () => {
    const t1 = makeInst('t1', '2026-12-08', true, 'urgent');
    const t2 = makeInst('t2', '2026-12-08', false, 'normal');

    const res1 = syncPetProgress(
      getDefaultPetState(),
      '2026-12-08',
      [t1, t2],
      [t1, t2],
    );
    expect(res1.xpGained).toBe(35);
    expect(res1.nextState.xp).toBe(35);
    expect(res1.nextState.streak).toBe(1);

    // Re-syncing same tasks awards 0 additional XP
    const res2 = syncPetProgress(
      res1.nextState,
      '2026-12-08',
      [t1, t2],
      [t1, t2],
    );
    expect(res2.xpGained).toBe(0);
    expect(res2.nextState.xp).toBe(35);
  });

  it('triggers daily bonus & Shadow Clone when all daily tasks are completed', () => {
    const t1 = makeInst('t1', '2026-12-08', true, 'normal');
    const t2 = makeInst('t2', '2026-12-08', true, 'important');

    const res = syncPetProgress(
      getDefaultPetState(),
      '2026-12-08',
      [t1, t2],
      [t1, t2],
    );

    expect(res.triggeredDailyClear).toBe(true);
    // 15 + 25 + 50 daily bonus = 90
    expect(res.nextState.xp).toBe(90);
  });

  it('unlocks Sage Mode and awards weekly bonus at 5 weekly tasks', () => {
    const tasks = [1, 2, 3, 4, 5].map((n) =>
      makeInst(`w${n}`, '2026-12-08', true, 'normal'),
    );

    const res = syncPetProgress(
      getDefaultPetState(),
      '2026-12-08',
      tasks,
      tasks,
    );

    expect(res.triggeredWeeklySage).toBe(true);
    // 5*15 + 50 daily + 100 weekly = 225 (Genin!)
    expect(res.nextState.xp).toBe(225);
    expect(getRankForXp(res.nextState.xp).title).toBe('Genin');
  });

  it('maintains consecutive day streak and resets if a day is missed', () => {
    const s1 = syncPetProgress(
      getDefaultPetState(),
      '2026-12-07',
      [makeInst('a', '2026-12-07', true)],
      [makeInst('a', '2026-12-07', true)],
    ).nextState;

    expect(s1.streak).toBe(1);

    const s2 = syncPetProgress(
      s1,
      '2026-12-08',
      [makeInst('b', '2026-12-08', true)],
      [makeInst('b', '2026-12-08', true)],
    ).nextState;

    expect(s2.streak).toBe(2);
    expect(getEffectiveStreak(s2, '2026-12-08')).toBe(2);
    expect(getEffectiveStreak(s2, '2026-12-10')).toBe(0);
  });
});
