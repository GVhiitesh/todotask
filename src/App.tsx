import {
  Bell,
  ChevronDown,
  ChevronUp,
  Menu,
  Moon,
  MoreHorizontal,
  PanelLeft,
  Plus,
  Search,
  Settings,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AlarmOverlay } from './components/AlarmOverlay';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { MiniCalendar } from './components/MiniCalendar';
import { NarutoPet } from './components/NarutoPet/NarutoPet';
import { SearchModal } from './components/SearchModal';
import { TaskModal } from './components/TaskModal';
import { AppProvider, useApp } from './context/AppContext';
import type { NavView, TaskInstance } from './types';
import { addDays } from './utils/dateUtils';
import { CalendarView } from './views/CalendarView';
import { CompletedView } from './views/CompletedView';
import { OverdueView } from './views/OverdueView';
import { SettingsView } from './views/SettingsView';
import { TodayView } from './views/TodayView';
import { UpcomingView } from './views/UpcomingView';
import { WeeklyPlannerView } from './views/WeeklyPlannerView';

function AppShell() {
  const {
    isLoaded,
    nowMs,
    todayStr,
    categories,
    settings,
    notificationStatus,
    canInstallPWA,
    installPWA,
    updateSettings,
    getInstancesInRange,
    getOverdueInstances,
    openTaskRequestId,
    clearOpenTaskRequest,
  } = useApp();

  const [view, setView] = useState<NavView>('today');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [categoriesExpanded, setCategoriesExpanded] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskModalDate, setTaskModalDate] = useState<string | undefined>(
    undefined,
  );
  const [editingInstance, setEditingInstance] = useState<TaskInstance | null>(
    null,
  );
  const [deletingInstance, setDeletingInstance] = useState<TaskInstance | null>(
    null,
  );
  const [searchOpen, setSearchOpen] = useState(false);

  const todayPendingCount = useMemo(() => {
    if (!isLoaded) return 0;
    return getInstancesInRange(todayStr, todayStr).filter((t) => !t.isCompleted)
      .length;
  }, [isLoaded, getInstancesInRange, todayStr]);

  const overdueCount = useMemo(() => {
    if (!isLoaded) return 0;
    return getOverdueInstances().length;
  }, [isLoaded, getOverdueInstances]);

  const categoryCounts = useMemo(() => {
    if (!isLoaded) return new Map<string, number>();
    const upcoming = getInstancesInRange(todayStr, addDays(todayStr, 30));
    const map = new Map<string, number>();
    for (const inst of upcoming) {
      if (!inst.isCompleted) {
        map.set(inst.categoryId, (map.get(inst.categoryId) ?? 0) + 1);
      }
    }
    return map;
  }, [isLoaded, getInstancesInRange, todayStr]);

  useEffect(() => {
    if (!isLoaded || !openTaskRequestId) return;
    const candidates = getInstancesInRange(
      addDays(todayStr, -30),
      addDays(todayStr, 30),
    );
    const match = candidates.find((c) => c.instanceId === openTaskRequestId);
    if (match) {
      setEditingInstance(match);
      setTaskModalOpen(true);
    }
    clearOpenTaskRequest();
  }, [
    isLoaded,
    openTaskRequestId,
    getInstancesInRange,
    todayStr,
    clearOpenTaskRequest,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        (e.target as HTMLElement | null)?.isContentEditable
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'n' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setEditingInstance(null);
        setTaskModalDate(selectedDate);
        setTaskModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedDate]);

  const openNewTask = (date?: string) => {
    setEditingInstance(null);
    setTaskModalDate(date ?? selectedDate);
    setTaskModalOpen(true);
  };

  const openEditTask = (instance: TaskInstance) => {
    setEditingInstance(instance);
    setTaskModalDate(instance.effectiveDate);
    setTaskModalOpen(true);
  };

  const isDarkActive =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const liveClock = useMemo(() => {
    const dt = new Date(nowMs);
    return `${String(dt.getHours()).padStart(2, '0')}:${String(
      dt.getMinutes(),
    ).padStart(2, '0')}`;
  }, [nowMs]);

  const handleMiniCalendarSelect = (dateStr: string) => {
    setSelectedDate(dateStr);
    setView('today');
  };

  const navLinks: {
    id: NavView;
    label: string;
    count?: number;
    isDanger?: boolean;
  }[] = [
    { id: 'today', label: 'Today', count: todayPendingCount || undefined },
    { id: 'weekly', label: 'Weekly Planner' },
    { id: 'upcoming', label: 'Upcoming' },
    {
      id: 'overdue',
      label: 'Overdue',
      count: overdueCount || undefined,
      isDanger: true,
    },
    { id: 'calendar', label: 'Calendar' },
    { id: 'completed', label: 'Completed' },
  ];

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-xs text-zinc-400 dark:bg-[#101012]">
        Loading…
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setSidebarCollapsed(true)}
          title="Collapse sidebar"
          className="hidden h-8 w-8 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700/80 dark:bg-zinc-800 dark:text-zinc-300 md:inline-flex"
        >
          <PanelLeft className="h-3.5 w-3.5" />
        </button>
        <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 md:hidden">
          Cadence
        </span>
        <button
          type="button"
          onClick={() => {
            setView('settings');
            setMobileMenuOpen(false);
          }}
          title="Settings"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700/80 dark:bg-zinc-800 dark:text-zinc-300"
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Workspace Card Pill */}
      <div className="mt-3.5 flex items-center gap-2.5 rounded-2xl border border-zinc-200/70 bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] dark:border-zinc-800 dark:bg-zinc-900">
        <img src="/cadence-mark.svg" alt="Cadence" className="h-7 w-7 rounded-lg" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            Cadence
          </div>
          <div className="truncate text-[11px] text-zinc-400">
            Personal Weekly Planner
          </div>
        </div>
      </div>

      {/* Embedded Mini Calendar */}
      <div className="mt-5">
        <MiniCalendar
          selectedDate={selectedDate}
          onSelectDate={(d) => {
            handleMiniCalendarSelect(d);
            setMobileMenuOpen(false);
          }}
        />
      </div>

      {/* Navigation & Categories */}
      <div className="mt-5 flex-1 space-y-4 overflow-y-auto pr-0.5">
        <div className="space-y-0.5">
          {navLinks.map((item) => {
            const active =
              view === item.id &&
              (item.id !== 'today' || selectedCategoryId === 'all');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  if (item.id === 'today') {
                    setSelectedDate(todayStr);
                    setSelectedCategoryId('all');
                  }
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-[13px] transition-colors ${
                  active
                    ? 'bg-[#EBEBEF] font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50'
                    : 'font-medium text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/50 dark:hover:text-zinc-200'
                }`}
              >
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span
                    className={`tabular-nums text-xs ${
                      item.isDanger
                        ? 'font-semibold text-red-500'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Collapsible Categories */}
        <div>
          <button
            type="button"
            onClick={() => setCategoriesExpanded((v) => !v)}
            className="flex w-full items-center justify-between px-2 py-1 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400"
          >
            <span>Categories</span>
            {categoriesExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {categoriesExpanded && (
            <div className="mt-1 space-y-0.5">
              {categories.map((cat) => {
                const active =
                  view === 'today' && selectedCategoryId === cat.id;
                const count = categoryCounts.get(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setView('today');
                      setSelectedCategoryId((prev) =>
                        prev === cat.id ? 'all' : cat.id,
                      );
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-[12px] transition-colors ${
                      active
                        ? 'bg-[#EBEBEF] font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50'
                        : 'font-medium text-zinc-600 hover:bg-zinc-200/50 dark:text-zinc-400 dark:hover:bg-zinc-800/50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate">{cat.name}</span>
                    </span>
                    {count !== undefined && count > 0 && (
                      <span className="tabular-nums text-[11px] text-zinc-400">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Search Pill */}
      <div className="mt-3 pt-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={sidebarSearch}
            onChange={(e) => setSidebarSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setSearchOpen(true);
            }}
            placeholder="Search"
            className="w-full rounded-full border border-zinc-200/80 bg-white py-2 pl-8 pr-7 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-[#1D6FF2] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          />
          {sidebarSearch && (
            <button
              type="button"
              onClick={() => setSidebarSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {canInstallPWA && (
          <button
            type="button"
            onClick={() => void installPWA()}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full border border-zinc-200 bg-white py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
          >
            <Smartphone className="h-3 w-3" />
            Install PWA
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-white text-zinc-900 dark:bg-[#101012] dark:text-zinc-100">
      {/* Left Panel (Desktop) */}
      {!sidebarCollapsed && (
        <aside className="hidden w-72 shrink-0 border-r border-zinc-200/70 bg-[#F8F8FA] p-4 dark:border-zinc-800/80 dark:bg-[#141416] md:block">
          {sidebarContent}
        </aside>
      )}

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="h-full w-72 bg-[#F8F8FA] p-4 dark:bg-[#141416]"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Center Main Canvas */}
      <div className="flex min-w-0 flex-1 flex-col bg-white dark:bg-[#101012]">
        {/* Mobile Header */}
        <header className="flex items-center justify-between border-b border-zinc-200/70 px-4 py-2.5 dark:border-zinc-800 md:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="rounded-lg p-1 text-zinc-600 dark:text-zinc-300"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold">Cadence</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="rounded-full bg-[#F5F5F7] p-2 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => openNewTask(selectedDate)}
              className="rounded-full bg-[#1D6FF2] p-2 text-white"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-6 sm:px-8">
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className="mb-4 hidden items-center gap-1.5 rounded-full border border-zinc-200 px-3 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 md:inline-flex"
            >
              <PanelLeft className="h-3.5 w-3.5" />
              Show sidebar
            </button>
          )}

          {view === 'today' && (
            <TodayView
              selectedDate={selectedDate}
              selectedCategoryId={selectedCategoryId}
              searchQuery={sidebarSearch}
              onNewTask={openNewTask}
              onEditTask={openEditTask}
              onDeleteTask={setDeletingInstance}
              onNavigate={setView}
            />
          )}
          {view === 'weekly' && (
            <WeeklyPlannerView
              onNewTask={openNewTask}
              onEditTask={openEditTask}
              onDeleteTask={setDeletingInstance}
            />
          )}
          {view === 'upcoming' && (
            <UpcomingView
              onNewTask={openNewTask}
              onEditTask={openEditTask}
              onDeleteTask={setDeletingInstance}
            />
          )}
          {view === 'overdue' && (
            <OverdueView
              onEditTask={openEditTask}
              onDeleteTask={setDeletingInstance}
            />
          )}
          {view === 'calendar' && (
            <CalendarView
              onNewTask={openNewTask}
              onEditTask={openEditTask}
              onDeleteTask={setDeletingInstance}
            />
          )}
          {view === 'completed' && (
            <CompletedView
              onEditTask={openEditTask}
              onDeleteTask={setDeletingInstance}
            />
          )}
          {view === 'settings' && <SettingsView />}
        </main>
      </div>

      {/* Right Utility Rail (matching screenshot) */}
      <aside className="hidden w-16 shrink-0 flex-col items-center justify-between border-l border-zinc-200/70 bg-white py-5 dark:border-zinc-800/80 dark:bg-[#101012] md:flex">
        <div className="flex flex-col items-center gap-4">
          <div className="flex flex-col items-center gap-1.5">
            <span className="tabular-nums text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              {liveClock}
            </span>
            <span
              title={`Notifications: ${notificationStatus}`}
              className={`flex h-6 w-6 items-center justify-center rounded-full ${
                notificationStatus === 'granted'
                  ? 'text-zinc-700 dark:text-zinc-300'
                  : 'text-amber-500'
              }`}
            >
              <Bell className="h-4 w-4" />
            </span>
          </div>

          <button
            type="button"
            onClick={() => openNewTask(selectedDate)}
            title="New Task (N)"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F4F4F6] text-zinc-700 transition-colors hover:bg-[#1D6FF2] hover:text-white dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-[#1D6FF2]"
          >
            <Plus className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            title="Search (Ctrl+K)"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F4F4F6] text-zinc-700 transition-colors hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setView('settings')}
            title="Settings"
            className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
              view === 'settings'
                ? 'bg-[#1D6FF2] text-white'
                : 'bg-[#F4F4F6] text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>

        {/* Bottom Vertical Theme Pill */}
        <div className="flex flex-col items-center gap-1 rounded-full bg-[#F4F4F6] p-1 dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => void updateSettings({ theme: 'dark' })}
            aria-label="Dark mode"
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
              isDarkActive
                ? 'bg-zinc-800 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void updateSettings({ theme: 'light' })}
            aria-label="Light mode"
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
              !isDarkActive
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
          </button>
        </div>
      </aside>

      <TaskModal
        isOpen={taskModalOpen}
        initialDate={taskModalDate}
        editingInstance={editingInstance}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingInstance(null);
        }}
      />

      <DeleteConfirmModal
        instance={deletingInstance}
        onClose={() => setDeletingInstance(null)}
      />

      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectInstance={openEditTask}
      />

      <AlarmOverlay onOpenTask={openEditTask} />

      <NarutoPet />
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

export default App;
