import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import './style.css';

import {
  loadWorkspace,
  parseWorkspaceJson,
  saveWorkspace,
  triggerDownload,
} from './core/store.ts';
import type { ViewId, WorkspaceState } from './core/types.ts';
import { AnalyticsView } from './ui/analytics.ts';
import { ICONS } from './ui/icons.ts';
import { KanbanView } from './ui/kanban.ts';
import { NotesView } from './ui/notes.ts';
import { PomodoroView } from './ui/pomodoro.ts';

function isMac(): boolean {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad/i.test(nav.userAgentData?.platform || navigator.platform || navigator.userAgent);
}

class PulseDeskApp {
  private state: WorkspaceState;
  private activeView: ViewId = 'kanban';
  private toastTimer = 0;

  private readonly liveStatus = document.getElementById('live-status')!;
  private readonly toastEl = document.getElementById('toast')!;
  private readonly taskDialog = document.getElementById('task-dialog') as HTMLDialogElement;
  private readonly cmdDialog = document.getElementById('cmd-dialog') as HTMLDialogElement;

  private kanban!: KanbanView;
  private notes!: NotesView;
  private pomodoro!: PomodoroView;
  private analytics!: AnalyticsView;

  constructor() {
    this.state = loadWorkspace();
    this.applyTheme();
    this.setupNavIcons();
    this.setupDialogFallbacks();
    this.initViews();
    this.bindShellEvents();
    this.switchView('kanban');
  }

  private setupNavIcons(): void {
    const labels: Record<ViewId, string> = {
      kanban: 'Kanban Board',
      notes: 'Markdown Notes',
      focus: 'Pomodoro Focus',
      analytics: 'Habits & Analytics',
    };
    document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((btn) => {
      const id = btn.dataset.view as ViewId;
      btn.innerHTML = `${ICONS[id]}<span>${labels[id]}</span>`;
    });

    document.getElementById('cmd-kbd')!.textContent = isMac() ? '⌘K' : 'Ctrl+K';
    document.getElementById('btn-export-json')!.innerHTML = ICONS.download;
    document.getElementById('btn-import-json')!.innerHTML = ICONS.upload;
  }

  private applyTheme(): void {
    document.documentElement.dataset.theme = this.state.theme;
    const btn = document.getElementById('btn-theme');
    if (btn) {
      btn.innerHTML = this.state.theme === 'dark' ? ICONS.sun : ICONS.moon;
    }
  }

  private toast = (msg: string): void => {
    this.liveStatus.textContent = msg;
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), 2200);
  };

  private persist = (): void => {
    saveWorkspace(this.state);
  };

  private initViews(): void {
    this.kanban = new KanbanView(
      document.getElementById('view-kanban')!,
      this.state,
      this.taskDialog,
      {
        onChange: this.persist,
        onToast: this.toast,
        onFocusTask: (taskId) => {
          this.switchView('focus');
          this.pomodoro.selectTaskAndStart(taskId);
          this.toast('Started linked Pomodoro timer');
        },
      }
    );

    this.notes = new NotesView(document.getElementById('view-notes')!, this.state, {
      onChange: this.persist,
      onToast: this.toast,
    });

    this.pomodoro = new PomodoroView(document.getElementById('view-focus')!, this.state, {
      onChange: this.persist,
      onToast: this.toast,
      onTick: (clock, running) => {
        const pill = document.getElementById('side-timer-pill')!;
        pill.hidden = !running;
        document.getElementById('side-timer-clock')!.textContent = clock;
        document.getElementById('side-timer-toggle')!.textContent = running ? 'Pause' : 'Start';
      },
    });

    this.analytics = new AnalyticsView(document.getElementById('view-analytics')!, this.state, {
      onChange: this.persist,
      onToast: this.toast,
    });
  }

  private switchView(view: ViewId): void {
    this.activeView = view;
    this.pomodoro.unmount();

    (['kanban', 'notes', 'focus', 'analytics'] as ViewId[]).forEach((v) => {
      const pane = document.getElementById(`view-${v}`)!;
      pane.hidden = v !== view;
    });

    document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((btn) => {
      if (btn.dataset.view === view) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    if (view === 'kanban') this.kanban.render();
    else if (view === 'notes') this.notes.render();
    else if (view === 'focus') this.pomodoro.render();
    else if (view === 'analytics') this.analytics.render();
  }

  private setupDialogFallbacks(): void {
    const dialogs = [this.taskDialog, this.cmdDialog];
    for (const dlg of dialogs) {
      dlg.addEventListener('close', () => {
        dlg.returnValue = '';
      });
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        let downOut = false;
        const outside = (e: PointerEvent) => {
          const r = dlg.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        dlg.addEventListener('pointerdown', (e) => (downOut = outside(e)));
        dlg.addEventListener('pointerup', (e) => {
          if (downOut && outside(e)) dlg.close();
        });
      }
    }
    document.getElementById('tf-cancel')?.addEventListener('click', () => this.taskDialog.close());
  }

  private openCommandPalette(): void {
    const input = document.getElementById('cmd-input') as HTMLInputElement;
    input.value = '';
    this.renderCmdResults('');
    this.cmdDialog.showModal();
    input.focus();
  }

  private renderCmdResults(query: string): void {
    const q = query.trim().toLowerCase();
    const actions: Array<{ label: string; hint: string; run: () => void }> = [
      { label: 'Go to Kanban Board', hint: 'View', run: () => this.switchView('kanban') },
      { label: 'Go to Markdown Notes', hint: 'View', run: () => this.switchView('notes') },
      { label: 'Go to Pomodoro Focus', hint: 'View', run: () => this.switchView('focus') },
      { label: 'Go to Habits & Analytics', hint: 'View', run: () => this.switchView('analytics') },
      { label: 'New Task', hint: 'Create', run: () => { this.switchView('kanban'); this.kanban.openNewTaskDialog('todo'); } },
      { label: 'New Markdown Note', hint: 'Create', run: () => { this.switchView('notes'); this.notes.createNewNote(); } },
      { label: 'Start / Pause Pomodoro', hint: 'Timer', run: () => { this.switchView('focus'); this.pomodoro.toggle(); } },
      { label: `Switch to ${this.state.theme === 'dark' ? 'Light' : 'Dark'} Theme`, hint: 'Theme', run: () => this.toggleTheme() },
      ...this.state.notes.map((n) => ({
        label: `Note: ${n.title || 'Untitled'}`,
        hint: 'Open',
        run: () => { this.state.activeNoteId = n.id; this.persist(); this.switchView('notes'); },
      })),
      ...this.state.tasks.map((t) => ({
        label: `Task: ${t.title}`,
        hint: t.column.replace('_', ' '),
        run: () => { this.switchView('kanban'); this.kanban.openEditTaskDialog(t); },
      })),
    ];

    const filtered = q ? actions.filter((a) => a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q)) : actions.slice(0, 12);
    const wrap = document.getElementById('cmd-results')!;
    wrap.innerHTML = '';
    for (const item of filtered) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cmd-item';
      btn.innerHTML = `<span>${item.label}</span><small>${item.hint}</small>`;
      btn.addEventListener('click', () => {
        this.cmdDialog.close();
        item.run();
      });
      wrap.appendChild(btn);
    }
  }

  private toggleTheme(): void {
    this.state.theme = this.state.theme === 'light' ? 'dark' : 'light';
    this.applyTheme();
    this.persist();
    if (this.activeView === 'analytics') this.analytics.render();
  }

  private bindShellEvents(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => this.switchView(btn.dataset.view as ViewId));
    });

    document.getElementById('btn-cmd')?.addEventListener('click', () => this.openCommandPalette());
    document.getElementById('cmd-input')?.addEventListener('input', (e) => {
      this.renderCmdResults((e.target as HTMLInputElement).value);
    });

    document.getElementById('side-timer-toggle')?.addEventListener('click', () => this.pomodoro.toggle());
    document.getElementById('btn-theme')?.addEventListener('click', () => this.toggleTheme());

    document.getElementById('btn-export-json')?.addEventListener('click', () => {
      triggerDownload(JSON.stringify(this.state, null, 2), 'pulsedesk-backup.json');
      this.toast('Exported pulsedesk-backup.json');
    });

    const importInput = document.getElementById('import-file-input') as HTMLInputElement;
    document.getElementById('btn-import-json')?.addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', async () => {
      const file = importInput.files?.[0];
      if (!file) return;
      const parsed = parseWorkspaceJson(await file.text());
      if (parsed) {
        this.state = parsed;
        this.persist();
        this.applyTheme();
        this.initViews();
        this.switchView(this.activeView);
        this.toast(`Imported ${file.name}`);
      } else {
        this.toast('Invalid workspace backup JSON');
      }
      importInput.value = '';
    });

    // Global cross-platform Command Palette shortcut (Cmd+K / Ctrl+K)
    window.addEventListener('keydown', (e) => {
      const mod = isMac() ? e.metaKey : e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (this.cmdDialog.open) this.cmdDialog.close();
        else this.openCommandPalette();
      }
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new PulseDeskApp();
});
