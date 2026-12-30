export type ViewId = 'kanban' | 'notes' | 'focus' | 'analytics';
export type ColumnId = 'backlog' | 'todo' | 'in_progress' | 'done';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type ThemeMode = 'light' | 'dark';
export type PomodoroPhase = 'focus' | 'short' | 'long';
export type AmbientSound = 'off' | 'rain' | 'brown' | 'cafe';

export interface Task {
  id: string;
  title: string;
  description: string;
  column: ColumnId;
  priority: Priority;
  tags: string[];
  dueDate: string; // YYYY-MM-DD or ''
  estimateMin: number;
  loggedMin: number;
  createdAt: number;
  completedAt: number | null;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  updatedAt: number;
}

export interface Habit {
  id: string;
  name: string;
  color: string;
  goalPerWeek: number;
  completedDates: string[]; // YYYY-MM-DD[]
  createdAt: number;
}

export interface FocusSession {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: number;
  durationMin: number;
  phase: PomodoroPhase;
  taskId: string | null;
  category: string;
}

export interface PomodoroSettings {
  focusMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  cyclesBeforeLong: number;
  autoStartBreak: boolean;
  soundEnabled: boolean;
  ambient: AmbientSound;
  ambientVolume: number; // 0..1
}

export interface WorkspaceState {
  version: number;
  theme: ThemeMode;
  dailyFocusGoalMin: number;
  tasks: Task[];
  notes: Note[];
  habits: Habit[];
  sessions: FocusSession[];
  pomodoro: PomodoroSettings;
  activeNoteId: string | null;
  activeTaskId: string | null;
}

export const COLUMNS: Array<{ id: ColumnId; label: string; accent: string }> = [
  { id: 'backlog', label: 'Backlog', accent: '#64748b' },
  { id: 'todo', label: 'To Do', accent: '#0ea5e9' },
  { id: 'in_progress', label: 'In Progress', accent: '#f59e0b' },
  { id: 'done', label: 'Done', accent: '#10b981' },
];

export const PRIORITY_META: Record<Priority, { label: string; color: string }> = {
  low: { label: 'Low', color: '#64748b' },
  medium: { label: 'Medium', color: '#0ea5e9' },
  high: { label: 'High', color: '#f97316' },
  urgent: { label: 'Urgent', color: '#ef4444' },
};

export const HABIT_COLORS = ['#10b981', '#0ea5e9', '#6366f1', '#f59e0b', '#ec4899', '#14b8a6'];

export function toDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + delta);
  return toDateKey(dt);
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}
