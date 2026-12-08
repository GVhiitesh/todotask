import type { Priority, TaskInstance } from '../../types';
import { diffCalendarDays, getMondayOfWeek } from '../../utils/dateUtils';

export type PetAnimationState =
  | 'IDLE'
  | 'GREETING'
  | 'HAPPY'
  | 'RASENGAN'
  | 'SHADOW_CLONE'
  | 'SLEEPING'
  | 'DISAPPOINTED'
  | 'SAGE_MODE';

export interface PetRank {
  level: number;
  title: string;
  minXp: number;
  nextXp: number | null;
}

export const PET_RANKS: PetRank[] = [
  { level: 1, title: 'Academy Student', minXp: 0, nextXp: 100 },
  { level: 2, title: 'Genin', minXp: 100, nextXp: 250 },
  { level: 3, title: 'Chunin', minXp: 250, nextXp: 500 },
  { level: 4, title: 'Jonin', minXp: 500, nextXp: 900 },
  { level: 5, title: 'Sage Mode', minXp: 900, nextXp: 1500 },
  { level: 6, title: 'Hokage', minXp: 1500, nextXp: null },
];

export const WEEKLY_GOAL_TARGET = 5;

export interface PetStateData {
  xp: number;
  streak: number;
  lastProductiveDate: string | null;
  awardedTaskIds: string[];
  dailyBonusDates: string[];
  weeklyBonusKeys: string[];
  sageUnlockedWeeks: string[];
  minimized: boolean;
}

const STORAGE_KEY = 'cadence_naruto_pet_v1';

export function getDefaultPetState(): PetStateData {
  return {
    xp: 0,
    streak: 0,
    lastProductiveDate: null,
    awardedTaskIds: [],
    dailyBonusDates: [],
    weeklyBonusKeys: [],
    sageUnlockedWeeks: [],
    minimized: false,
  };
}

export function loadPetState(): PetStateData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultPetState();
    const parsed = JSON.parse(raw) as Partial<PetStateData>;
    return {
      ...getDefaultPetState(),
      ...parsed,
      awardedTaskIds: Array.isArray(parsed.awardedTaskIds)
        ? parsed.awardedTaskIds
        : [],
      dailyBonusDates: Array.isArray(parsed.dailyBonusDates)
        ? parsed.dailyBonusDates
        : [],
      weeklyBonusKeys: Array.isArray(parsed.weeklyBonusKeys)
        ? parsed.weeklyBonusKeys
        : [],
      sageUnlockedWeeks: Array.isArray(parsed.sageUnlockedWeeks)
        ? parsed.sageUnlockedWeeks
        : [],
    };
  } catch {
    return getDefaultPetState();
  }
}

export function savePetState(state: PetStateData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getRankForXp(xp: number): PetRank {
  let current = PET_RANKS[0];
  for (const rank of PET_RANKS) {
    if (xp >= rank.minXp) current = rank;
  }
  return current;
}

export function getEffectiveStreak(
  state: PetStateData,
  todayStr: string,
): number {
  if (!state.lastProductiveDate || state.streak <= 0) return 0;
  const gap = diffCalendarDays(state.lastProductiveDate, todayStr);
  if (gap > 1) return 0;
  return state.streak;
}

export function xpForPriority(priority: Priority): number {
  if (priority === 'urgent') return 35;
  if (priority === 'important') return 25;
  return 15;
}

export interface ProgressSyncResult {
  nextState: PetStateData;
  newlyAwardedCount: number;
  xpGained: number;
  triggeredDailyClear: boolean;
  triggeredWeeklySage: boolean;
}

/**
 * Reconciles real completed tasks against stored pet state without
 * ever awarding XP twice for the same task instance.
 */
export function syncPetProgress(
  prevState: PetStateData,
  todayStr: string,
  todayTasks: TaskInstance[],
  weekTasks: TaskInstance[],
): ProgressSyncResult {
  const awardedSet = new Set(prevState.awardedTaskIds);
  const dailyBonusSet = new Set(prevState.dailyBonusDates);
  const weeklyBonusSet = new Set(prevState.weeklyBonusKeys);
  const sageSet = new Set(prevState.sageUnlockedWeeks);

  let xp = prevState.xp;
  let streak = prevState.streak;
  let lastProductiveDate = prevState.lastProductiveDate;
  let newlyAwardedCount = 0;
  let xpGained = 0;

  // 1. Award XP for newly completed tasks (today or this week)
  const completedPool = [...todayTasks, ...weekTasks].filter(
    (t) => t.isCompleted,
  );
  const uniqueCompleted = new Map<string, TaskInstance>();
  for (const t of completedPool) {
    uniqueCompleted.set(t.instanceId, t);
  }

  for (const inst of uniqueCompleted.values()) {
    if (!awardedSet.has(inst.instanceId)) {
      awardedSet.add(inst.instanceId);
      const pts = xpForPriority(inst.priority);
      xp += pts;
      xpGained += pts;
      newlyAwardedCount += 1;

      if (inst.effectiveDate === todayStr) {
        if (!lastProductiveDate) {
          streak = 1;
        } else {
          const gap = diffCalendarDays(lastProductiveDate, todayStr);
          if (gap === 1) streak += 1;
          else if (gap > 1) streak = 1;
        }
        lastProductiveDate = todayStr;
      }
    }
  }

  // 2. Daily milestone: all tasks for today completed (min 1 task)
  let triggeredDailyClear = false;
  if (
    todayTasks.length > 0 &&
    todayTasks.every((t) => t.isCompleted) &&
    !dailyBonusSet.has(todayStr)
  ) {
    dailyBonusSet.add(todayStr);
    xp += 50;
    xpGained += 50;
    triggeredDailyClear = true;
  }

  // 3. Weekly productivity goal -> unlock Sage Mode
  const weekKey = getMondayOfWeek(todayStr);
  const weekCompletedCount = weekTasks.filter((t) => t.isCompleted).length;
  const weeklyGoalMet =
    weekCompletedCount >= WEEKLY_GOAL_TARGET ||
    (weekTasks.length >= 3 && weekTasks.every((t) => t.isCompleted));

  let triggeredWeeklySage = false;
  if (weeklyGoalMet && !weeklyBonusSet.has(weekKey)) {
    weeklyBonusSet.add(weekKey);
    sageSet.add(weekKey);
    xp += 100;
    xpGained += 100;
    triggeredWeeklySage = true;
  }

  const nextState: PetStateData = {
    ...prevState,
    xp,
    streak,
    lastProductiveDate,
    awardedTaskIds: Array.from(awardedSet),
    dailyBonusDates: Array.from(dailyBonusSet),
    weeklyBonusKeys: Array.from(weeklyBonusSet),
    sageUnlockedWeeks: Array.from(sageSet),
  };

  return {
    nextState,
    newlyAwardedCount,
    xpGained,
    triggeredDailyClear,
    triggeredWeeklySage,
  };
}
