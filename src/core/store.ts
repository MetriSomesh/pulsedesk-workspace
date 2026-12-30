import { addDays, HABIT_COLORS, toDateKey, uid, type FocusSession, type Habit, type Note, type Task, type WorkspaceState } from './types.ts';

const STORAGE_KEY = 'pulsedesk_workspace_v1';

export const DEFAULT_POMODORO = {
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  cyclesBeforeLong: 4,
  autoStartBreak: false,
  soundEnabled: true,
  ambient: 'off' as const,
  ambientVolume: 0.35,
};

function createSeedWorkspace(): WorkspaceState {
  const today = toDateKey();
  const now = Date.now();

  const tasks: Task[] = [
    {
      id: 't_arch',
      title: 'Design local-first sync schema',
      description: 'Outline conflict-free JSON snapshot format and version migration path.',
      column: 'in_progress',
      priority: 'high',
      tags: ['Engineering', 'Architecture'],
      dueDate: addDays(today, 1),
      estimateMin: 90,
      loggedMin: 50,
      createdAt: now - 86400000 * 3,
      completedAt: null,
    },
    {
      id: 't_ui',
      title: 'Refine dark theme contrast tokens',
      description: 'Verify WCAG AA contrast on badges, sidebar tabs, and Markdown code blocks.',
      column: 'todo',
      priority: 'medium',
      tags: ['Design'],
      dueDate: addDays(today, 2),
      estimateMin: 45,
      loggedMin: 0,
      createdAt: now - 86400000 * 2,
      completedAt: null,
    },
    {
      id: 't_readme',
      title: 'Write cross-platform setup guide',
      description: 'Document macOS Apple Silicon & Windows setup commands with keyboard shortcuts.',
      column: 'todo',
      priority: 'high',
      tags: ['Docs'],
      dueDate: today,
      estimateMin: 30,
      loggedMin: 15,
      createdAt: now - 86400000 * 2,
      completedAt: null,
    },
    {
      id: 't_keys',
      title: 'Add command palette quick actions',
      description: 'Jump between Kanban, Notes, Focus, and Analytics via Cmd/Ctrl+K.',
      column: 'backlog',
      priority: 'medium',
      tags: ['Engineering'],
      dueDate: addDays(today, 5),
      estimateMin: 60,
      loggedMin: 0,
      createdAt: now - 86400000 * 4,
      completedAt: null,
    },
    {
      id: 't_review',
      title: 'Weekly deep-work retrospective',
      description: 'Review Pomodoro completion rate and prune backlog clutter.',
      column: 'backlog',
      priority: 'low',
      tags: ['Planning'],
      dueDate: addDays(today, 4),
      estimateMin: 25,
      loggedMin: 0,
      createdAt: now - 86400000 * 5,
      completedAt: null,
    },
    {
      id: 't_ship',
      title: 'Ship zero-dependency Markdown parser',
      description: 'Support headings, tables, interactive checklists, and XSS-safe code blocks.',
      column: 'done',
      priority: 'high',
      tags: ['Engineering'],
      dueDate: addDays(today, -1),
      estimateMin: 75,
      loggedMin: 75,
      createdAt: now - 86400000 * 6,
      completedAt: now - 86400000,
    },
    {
      id: 't_habits',
      title: 'Build 84-day habit & focus heatmap',
      description: 'Visualize daily deep-work intensity and streaks in SVG.',
      column: 'done',
      priority: 'medium',
      tags: ['Design', 'Analytics'],
      dueDate: addDays(today, -1),
      estimateMin: 50,
      loggedMin: 50,
      createdAt: now - 86400000 * 5,
      completedAt: now - 43200000,
    },
  ];

  const notes: Note[] = [
    {
      id: 'n_welcome',
      title: 'Weekly Operating Manual',
      tags: ['Planning', 'System'],
      pinned: true,
      updatedAt: now - 3600000,
      content: `# Weekly Operating Manual

Welcome to **PulseDesk** — a local-first workspace combining Kanban, Markdown notes, Pomodoro deep work, and habit/time analytics. Everything stays private in your browser's \`localStorage\`, with one-click JSON backup.

> **Tip:** Press \`Cmd+K\` (Mac) or \`Ctrl+K\` (Windows) anytime to jump across views or create tasks/notes instantly.

## Today's Priorities
- [x] Finalize local-first Markdown renderer
- [ ] Complete two uninterrupted 25m focus blocks on ==sync schema==
- [ ] Audit dark-mode contrast on analytics charts
- [ ] Write quick-start guide for macOS & Windows

## Focus Cadence
| Block | Duration | Goal |
| --- | --- | --- |
| Deep Work | 25–50 min | Single-tasking on active Kanban card |
| Short Break | 5 min | Eyes off screen, stretch & hydrate |
| Long Break | 15 min | Reset after 4 completed focus cycles |

\`\`\`ts
// Zero cloud latency — instant local snapshots
const backup = exportWorkspaceJson(state);
\`\`\``,
    },
    {
      id: 'n_arch',
      title: 'Sync & Data Format Notes',
      tags: ['Engineering', 'Architecture'],
      pinned: false,
      updatedAt: now - 86400000,
      content: `# Sync & Data Format Notes

All entities share compact, JSON-serializable records with stable IDs:

- **Tasks:** column, priority, tags, estimate vs logged focus minutes
- **Notes:** title, tags, pinned flag, raw Markdown source
- **Habits:** weekly target + sorted array of \`YYYY-MM-DD\` keys
- **Sessions:** completed Pomodoro blocks linked to task & category

### Open Questions
- [ ] Add optional end-to-end encrypted WebDAV backup?
- [ ] Support \`Ctrl+Shift+M\` quick note capture from anywhere?`,
    },
    {
      id: 'n_reading',
      title: 'Reading & Ideas Inbox',
      tags: ['Personal', 'Ideas'],
      pinned: false,
      updatedAt: now - 172800000,
      content: `# Reading & Ideas Inbox

- *Slow Productivity* — Cal Newport (do fewer things, work at a natural pace)
- Build **local-first tools** that open in < 100ms on any laptop
- ~~Replace simple notes app~~ — use PulseDesk's interactive checklists!`,
    },
  ];

  // Deterministic pseudo-random helper for clean realistic seed data
  let seed = 202612;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const makeHabitDates = (probability: number, streakDays: number): string[] => {
    const out: string[] = [];
    for (let d = 80; d >= 0; d--) {
      if (d < streakDays || (d >= streakDays + 1 && rand() < probability)) {
        out.push(addDays(today, -d));
      }
    }
    return out;
  };

  const habits: Habit[] = [
    {
      id: 'h_deep',
      name: 'Deep Work (2+ Pomodoros)',
      color: HABIT_COLORS[0],
      goalPerWeek: 5,
      completedDates: makeHabitDates(0.76, 6),
      createdAt: now - 86400000 * 80,
    },
    {
      id: 'h_read',
      name: 'Read 20 pages',
      color: HABIT_COLORS[1],
      goalPerWeek: 6,
      completedDates: makeHabitDates(0.68, 4),
      createdAt: now - 86400000 * 80,
    },
    {
      id: 'h_move',
      name: 'Exercise / Walk 30m',
      color: HABIT_COLORS[2],
      goalPerWeek: 5,
      completedDates: makeHabitDates(0.72, 3),
      createdAt: now - 86400000 * 80,
    },
    {
      id: 'h_journal',
      name: 'Evening Plan & Journal',
      color: HABIT_COLORS[3],
      goalPerWeek: 7,
      completedDates: makeHabitDates(0.8, 8),
      createdAt: now - 86400000 * 80,
    },
  ];

  // Seed realistic 80-day focus session history across categories
  const categories = ['Engineering', 'Design', 'Docs', 'Planning'];
  const sessions: FocusSession[] = [];
  for (let d = 78; d >= 0; d--) {
    const key = addDays(today, -d);
    const isWeekend = [0, 6].includes(new Date(`${key}T12:00:00`).getDay());
    const count = isWeekend ? (rand() < 0.45 ? 1 : 0) : Math.floor(rand() * 4) + (d < 7 ? 2 : 0);
    for (let s = 0; s < count; s++) {
      const cat = categories[Math.floor(rand() * categories.length)];
      sessions.push({
        id: uid('ses'),
        date: key,
        timestamp: now - d * 86400000 - s * 1800000,
        durationMin: rand() < 0.2 ? 50 : 25,
        phase: 'focus',
        taskId: d < 4 ? 't_arch' : null,
        category: cat,
      });
    }
  }

  return {
    version: 1,
    theme: 'light',
    dailyFocusGoalMin: 120,
    tasks,
    notes,
    habits,
    sessions,
    pomodoro: { ...DEFAULT_POMODORO },
    activeNoteId: notes[0].id,
    activeTaskId: tasks[0].id,
  };
}

export function loadWorkspace(): WorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedWorkspace();
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.notes)) {
      return createSeedWorkspace();
    }
    return {
      version: 1,
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      dailyFocusGoalMin: Number(parsed.dailyFocusGoalMin) || 120,
      tasks: parsed.tasks,
      notes: parsed.notes,
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      pomodoro: { ...DEFAULT_POMODORO, ...(parsed.pomodoro ?? {}) },
      activeNoteId: parsed.activeNoteId ?? parsed.notes[0]?.id ?? null,
      activeTaskId: parsed.activeTaskId ?? null,
    };
  } catch {
    return createSeedWorkspace();
  }
}

export function saveWorkspace(state: WorkspaceState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function parseWorkspaceJson(raw: string): WorkspaceState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.notes)) return null;
    return {
      version: 1,
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      dailyFocusGoalMin: Number(parsed.dailyFocusGoalMin) || 120,
      tasks: parsed.tasks,
      notes: parsed.notes,
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      pomodoro: { ...DEFAULT_POMODORO, ...(parsed.pomodoro ?? {}) },
      activeNoteId: parsed.activeNoteId ?? parsed.notes[0]?.id ?? null,
      activeTaskId: parsed.activeTaskId ?? null,
    };
  } catch {
    return null;
  }
}

/** Computes current consecutive streak ending today or yesterday, plus best historical streak. */
export function computeHabitStreak(dates: string[], today = toDateKey()): { current: number; best: number } {
  if (dates.length === 0) return { current: 0, best: 0 };
  const unique = Array.from(new Set(dates)).sort();
  const set = new Set(unique);

  // Current streak counts backwards from today (or yesterday if today isn't logged yet)
  let cursor = set.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }

  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const key of unique) {
    if (prev && addDays(prev, 1) === key) {
      run++;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prev = key;
  }
  return { current, best };
}

export interface FocusAnalyticsSummary {
  todayMin: number;
  weekMin: number;
  totalMin: number;
  totalSessions: number;
  focusStreak: number;
  dailySeries: Array<{ date: string; label: string; minutes: number }>;
  heatmap: Array<{ date: string; minutes: number; level: 0 | 1 | 2 | 3 | 4 }>;
  byCategory: Array<{ category: string; minutes: number; share: number }>;
}

export function computeFocusAnalytics(sessions: FocusSession[], today = toDateKey()): FocusAnalyticsSummary {
  const focusOnly = sessions.filter((s) => s.phase === 'focus');
  const perDay = new Map<string, number>();
  const perCat = new Map<string, number>();
  let totalMin = 0;

  for (const s of focusOnly) {
    totalMin += s.durationMin;
    perDay.set(s.date, (perDay.get(s.date) ?? 0) + s.durationMin);
    const cat = s.category || 'General';
    perCat.set(cat, (perCat.get(cat) ?? 0) + s.durationMin);
  }

  const todayMin = perDay.get(today) ?? 0;
  let weekMin = 0;
  for (let d = 6; d >= 0; d--) {
    weekMin += perDay.get(addDays(today, -d)) ?? 0;
  }

  // Current consecutive day focus streak
  let focusStreak = 0;
  let cursor = (perDay.get(today) ?? 0) > 0 ? today : addDays(today, -1);
  while ((perDay.get(cursor) ?? 0) > 0) {
    focusStreak++;
    cursor = addDays(cursor, -1);
  }

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dailySeries = Array.from({ length: 14 }, (_, idx) => {
    const key = addDays(today, idx - 13);
    const dt = new Date(`${key}T12:00:00`);
    return {
      date: key,
      label: `${dayNames[dt.getDay()]} ${dt.getDate()}`,
      minutes: perDay.get(key) ?? 0,
    };
  });

  const heatmap = Array.from({ length: 84 }, (_, idx) => {
    const key = addDays(today, idx - 83);
    const minutes = perDay.get(key) ?? 0;
    const level: 0 | 1 | 2 | 3 | 4 =
      minutes === 0 ? 0 : minutes < 30 ? 1 : minutes < 60 ? 2 : minutes < 100 ? 3 : 4;
    return { date: key, minutes, level };
  });

  const byCategory = Array.from(perCat.entries())
    .map(([category, minutes]) => ({
      category,
      minutes,
      share: totalMin > 0 ? minutes / totalMin : 0,
    }))
    .sort((a, b) => b.minutes - a.minutes);

  return {
    todayMin,
    weekMin,
    totalMin,
    totalSessions: focusOnly.length,
    focusStreak,
    dailySeries,
    heatmap,
    byCategory,
  };
}

export function triggerDownload(content: string, filename: string, mime = 'application/json'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
