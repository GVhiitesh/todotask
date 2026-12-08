import { Flame, Minimize2, Sparkles, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { addDays, getMondayOfWeek } from '../../utils/dateUtils';
import './NarutoPet.css';
import { NarutoRigSVG } from './NarutoRigSVG';
import {
  getEffectiveStreak,
  getRankForXp,
  loadPetState,
  savePetState,
  syncPetProgress,
  WEEKLY_GOAL_TARGET,
  type PetAnimationState,
  type PetStateData,
} from './petEngine';

const INACTIVITY_SLEEP_MS = 90_000;

export function NarutoPet() {
  const {
    isLoaded,
    todayStr,
    tasks,
    overrides,
    getInstancesInRange,
    getOverdueInstances,
  } = useApp();

  const [petData, setPetData] = useState<PetStateData>(() => loadPetState());
  const [animState, setAnimState] = useState<PetAnimationState>('GREETING');
  const [speechText, setSpeechText] = useState<string | null>(
    "Hey! Ready for today's missions? Dattebayo!",
  );
  const [popupOpen, setPopupOpen] = useState(false);
  const [isSleeping, setIsSleeping] = useState(false);

  const initializedSyncRef = useRef(false);
  const actionTimerRef = useRef<number | null>(null);
  const speechTimerRef = useRef<number | null>(null);
  const sleepTimerRef = useRef<number | null>(null);

  const todayTasks = useMemo(() => {
    if (!isLoaded) return [];
    return getInstancesInRange(todayStr, todayStr);
  }, [isLoaded, getInstancesInRange, todayStr, tasks, overrides]);

  const weekMonday = useMemo(() => getMondayOfWeek(todayStr), [todayStr]);
  const weekTasks = useMemo(() => {
    if (!isLoaded) return [];
    return getInstancesInRange(weekMonday, addDays(weekMonday, 6));
  }, [isLoaded, getInstancesInRange, weekMonday, tasks, overrides]);

  const overduePastCount = useMemo(() => {
    if (!isLoaded) return 0;
    return getOverdueInstances().filter((t) => t.effectiveDate < todayStr)
      .length;
  }, [isLoaded, getOverdueInstances, todayStr]);

  const sageUnlockedThisWeek = petData.sageUnlockedWeeks.includes(weekMonday);

  const showSpeech = useCallback((msg: string, durationMs = 4000) => {
    setSpeechText(msg);
    if (speechTimerRef.current) window.clearTimeout(speechTimerRef.current);
    speechTimerRef.current = window.setTimeout(() => {
      setSpeechText(null);
    }, durationMs);
  }, []);

  const triggerTemporaryState = useCallback(
    (
      next: PetAnimationState,
      durationMs: number,
      followUp?: PetAnimationState,
    ) => {
      if (actionTimerRef.current) window.clearTimeout(actionTimerRef.current);
      setAnimState(next);
      actionTimerRef.current = window.setTimeout(() => {
        if (followUp) {
          setAnimState(followUp);
        } else {
          setAnimState(overduePastCount > 0 ? 'DISAPPOINTED' : 'IDLE');
        }
      }, durationMs);
    },
    [overduePastCount],
  );

  // Initial greeting timer
  useEffect(() => {
    const t = window.setTimeout(() => {
      setSpeechText(null);
      setAnimState((prev) =>
        prev === 'GREETING'
          ? overduePastCount > 0
            ? 'DISAPPOINTED'
            : 'IDLE'
          : prev,
      );
    }, 4200);
    return () => window.clearTimeout(t);
    // Run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Inactivity -> SLEEPING
  useEffect(() => {
    const resetInactivity = () => {
      setIsSleeping(false);
      if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
      sleepTimerRef.current = window.setTimeout(() => {
        setIsSleeping(true);
      }, INACTIVITY_SLEEP_MS);
    };

    resetInactivity();
    const events = ['pointerdown', 'keydown', 'mousemove', 'scroll'] as const;
    events.forEach((ev) =>
      window.addEventListener(ev, resetInactivity, { passive: true }),
    );
    return () => {
      if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetInactivity));
    };
  }, []);

  // Sync real task completions with XP, Streak, and Animations
  useEffect(() => {
    if (!isLoaded) return;

    setPetData((prev) => {
      const res = syncPetProgress(prev, todayStr, todayTasks, weekTasks);
      savePetState(res.nextState);

      if (!initializedSyncRef.current) {
        initializedSyncRef.current = true;
        return res.nextState;
      }

      if (res.newlyAwardedCount > 0) {
        setIsSleeping(false);
        if (res.triggeredWeeklySage) {
          showSpeech(
            `Sage Mode unlocked! +${res.xpGained} XP! Dattebayo!`,
            4800,
          );
          triggerTemporaryState('SAGE_MODE', 4500);
        } else if (res.triggeredDailyClear) {
          showSpeech(
            `All daily missions cleared! Shadow Clone Jutsu! (+${res.xpGained} XP)`,
            4800,
          );
          triggerTemporaryState('SHADOW_CLONE', 4500);
        } else {
          showSpeech(
            `Believe it! One more mission completed! (+${res.xpGained} XP)`,
            3800,
          );
          triggerTemporaryState('RASENGAN', 2400, 'HAPPY');
          window.setTimeout(() => {
            setAnimState((cur) =>
              cur === 'HAPPY'
                ? overduePastCount > 0
                  ? 'DISAPPOINTED'
                  : 'IDLE'
                : cur,
            );
          }, 4200);
        }
      }

      return res.nextState;
    });
  }, [
    isLoaded,
    todayStr,
    todayTasks,
    weekTasks,
    overduePastCount,
    showSpeech,
    triggerTemporaryState,
  ]);

  // Compute effective animation state
  const effectiveAnimState: PetAnimationState = useMemo(() => {
    if (
      animState === 'GREETING' ||
      animState === 'RASENGAN' ||
      animState === 'SHADOW_CLONE' ||
      animState === 'HAPPY' ||
      animState === 'SAGE_MODE'
    ) {
      return animState;
    }
    if (isSleeping) return 'SLEEPING';
    if (overduePastCount > 0) return 'DISAPPOINTED';
    return 'IDLE';
  }, [animState, isSleeping, overduePastCount]);

  const rank = getRankForXp(petData.xp);
  const effectiveStreak = getEffectiveStreak(petData, todayStr);
  const weekCompletedCount = weekTasks.filter((t) => t.isCompleted).length;
  const xpProgressPct = rank.nextXp
    ? Math.min(
        100,
        Math.round(
          ((petData.xp - rank.minXp) / (rank.nextXp - rank.minXp)) * 100,
        ),
      )
    : 100;

  const toggleMinimize = () => {
    setPopupOpen(false);
    setPetData((prev) => {
      const next = { ...prev, minimized: !prev.minimized };
      savePetState(next);
      return next;
    });
  };

  if (!isLoaded) return null;

  if (petData.minimized) {
    return (
      <div className="naruto-pet-anchor">
        <button
          type="button"
          onClick={toggleMinimize}
          title="Restore Naruto companion"
          className="naruto-pet-interactive inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white/95 px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-md backdrop-blur hover:border-orange-400 dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-zinc-200"
        >
          <span className="h-2 w-2 rounded-full bg-orange-500" />
          Naruto · Lv.{rank.level}
        </button>
      </div>
    );
  }

  return (
    <div className="naruto-pet-anchor">
      {/* Compact XP / Rank Popup (hidden by default, shown on click) */}
      {popupOpen && (
        <div className="naruto-pet-interactive naruto-speech-bubble mb-2 w-60 rounded-2xl border border-zinc-200/90 bg-white/95 p-3.5 text-xs shadow-xl backdrop-blur dark:border-zinc-800 dark:bg-[#161618]/95">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
                <span>Naruto</span>
                {sageUnlockedThisWeek && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-orange-600 dark:text-orange-400">
                    <Sparkles className="h-2.5 w-2.5" />
                    Sage
                  </span>
                )}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Lv.{rank.level} · {rank.title}
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleMinimize}
                title="Minimize"
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <Minimize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPopupOpen(false)}
                title="Close"
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* XP Bar */}
          <div className="mt-2.5">
            <div className="tabular-nums mb-1 flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
              <span>{petData.xp} XP</span>
              <span>{rank.nextXp ? `${rank.nextXp} XP` : 'Max Rank'}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-orange-500 transition-all duration-300"
                style={{ width: `${xpProgressPct}%` }}
              />
            </div>
          </div>

          {/* Streak & Weekly Goal */}
          <div className="mt-2.5 flex items-center justify-between border-t border-zinc-100 pt-2 text-[11px] text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
            <span className="tabular-nums inline-flex items-center gap-1">
              <Flame className="h-3.5 w-3.5 text-orange-500" />
              {effectiveStreak}d streak
            </span>
            <span className="tabular-nums">
              Week: {Math.min(weekCompletedCount, WEEKLY_GOAL_TARGET)}/
              {WEEKLY_GOAL_TARGET}
            </span>
          </div>

          {overduePastCount > 0 && (
            <div className="mt-2 rounded-lg bg-red-500/10 px-2 py-1 text-[11px] text-red-600 dark:text-red-400">
              {overduePastCount} unfinished past mission(s) waiting!
            </div>
          )}
        </div>
      )}

      {/* Speech Bubble */}
      {speechText && !popupOpen && (
        <div className="naruto-pet-interactive naruto-speech-bubble mb-1 max-w-[210px] rounded-2xl border border-zinc-200/80 bg-white/95 px-3 py-2 text-[11px] font-medium leading-snug text-zinc-800 shadow-lg backdrop-blur dark:border-zinc-700/80 dark:bg-zinc-900/95 dark:text-zinc-100">
          {speechText}
        </div>
      )}

      {/* 3D Mascot Stage */}
      <div
        className="naruto-pet-interactive group relative"
        onClick={() => {
          setIsSleeping(false);
          setPopupOpen((v) => !v);
        }}
        title="Click Naruto for rank & XP"
      >
        {effectiveAnimState === 'SLEEPING' && (
          <div className="naruto-zzz" aria-hidden="true">
            <span>Z</span>
            <span>z</span>
            <span>z</span>
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleMinimize();
          }}
          title="Minimize Naruto"
          className="absolute right-1 top-1 z-10 rounded-full bg-white/80 p-1 text-zinc-400 opacity-0 shadow-sm transition-opacity hover:text-zinc-700 group-hover:opacity-100 dark:bg-zinc-900/80 dark:hover:text-zinc-200"
        >
          <Minimize2 className="h-3 w-3" />
        </button>

        <NarutoRigSVG
          state={effectiveAnimState}
          sageUnlocked={sageUnlockedThisWeek}
          size={148}
        />
      </div>
    </div>
  );
}
