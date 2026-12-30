import { escapeHtml } from '../core/markdown.ts';
import { toDateKey, uid, type AmbientSound, type PomodoroPhase, type WorkspaceState } from '../core/types.ts';
import { FocusAudioEngine } from './ambientAudio.ts';
import { ICONS } from './icons.ts';

export interface PomodoroCallbacks {
  onChange: () => void;
  onToast: (msg: string) => void;
  onTick?: (label: string, running: boolean) => void;
}

export class PomodoroView {
  private readonly root: HTMLElement;
  private readonly state: WorkspaceState;
  private readonly cb: PomodoroCallbacks;
  private readonly audio = new FocusAudioEngine();

  private phase: PomodoroPhase = 'focus';
  private remainingSec: number;
  private totalSec: number;
  private running = false;
  private completedCycleCount = 0;
  private intervalId = 0;
  private mounted = false;

  constructor(root: HTMLElement, state: WorkspaceState, cb: PomodoroCallbacks) {
    this.root = root;
    this.state = state;
    this.cb = cb;
    this.totalSec = this.durationOf('focus') * 60;
    this.remainingSec = this.totalSec;
  }

  public durationOf(phase: PomodoroPhase): number {
    if (phase === 'focus') return this.state.pomodoro.focusMin;
    if (phase === 'short') return this.state.pomodoro.shortBreakMin;
    return this.state.pomodoro.longBreakMin;
  }

  public selectTaskAndStart(taskId: string): void {
    this.state.activeTaskId = taskId;
    this.setPhase('focus');
    this.cb.onChange();
    this.start();
  }

  public setPhase(phase: PomodoroPhase): void {
    this.pause();
    this.phase = phase;
    this.totalSec = this.durationOf(phase) * 60;
    this.remainingSec = this.totalSec;
    this.updateTitleAndCallbacks();
    if (this.mounted) this.render();
  }

  public toggle(): void {
    if (this.running) this.pause();
    else this.start();
  }

  private start(): void {
    if (this.running) return;
    this.running = true;
    if (this.state.pomodoro.ambient !== 'off') {
      this.audio.setAmbient(this.state.pomodoro.ambient, this.state.pomodoro.ambientVolume);
    }
    this.intervalId = window.setInterval(() => {
      this.remainingSec = Math.max(0, this.remainingSec - 1);
      this.updateTitleAndCallbacks();
      this.updateClockDomOnly();
      if (this.remainingSec <= 0) {
        this.completePhase();
      }
    }, 1000);
    this.updateTitleAndCallbacks();
    if (this.mounted) this.render();
  }

  private pause(): void {
    this.running = false;
    window.clearInterval(this.intervalId);
    this.audio.stopAmbient();
    this.updateTitleAndCallbacks();
    if (this.mounted) this.render();
  }

  private completePhase(): void {
    this.pause();
    if (this.state.pomodoro.soundEnabled) {
      this.audio.playChime(this.phase !== 'focus');
    }

    if (this.phase === 'focus') {
      const mins = this.state.pomodoro.focusMin;
      const activeTask = this.state.tasks.find((t) => t.id === this.state.activeTaskId);
      if (activeTask) activeTask.loggedMin += mins;

      this.state.sessions.push({
        id: uid('ses'),
        date: toDateKey(),
        timestamp: Date.now(),
        durationMin: mins,
        phase: 'focus',
        taskId: activeTask?.id ?? null,
        category: activeTask?.tags[0] ?? 'Deep Work',
      });
      this.completedCycleCount += 1;
      this.cb.onChange();
      this.cb.onToast(`Completed ${mins}m focus block!`);

      const nextPhase: PomodoroPhase =
        this.completedCycleCount % this.state.pomodoro.cyclesBeforeLong === 0 ? 'long' : 'short';
      this.setPhase(nextPhase);
      if (this.state.pomodoro.autoStartBreak) this.start();
    } else {
      this.cb.onToast('Break complete — ready for next focus sprint');
      this.setPhase('focus');
    }
  }

  public formatClock(): string {
    const m = Math.floor(this.remainingSec / 60).toString().padStart(2, '0');
    const s = Math.floor(this.remainingSec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  private updateTitleAndCallbacks(): void {
    const clock = this.formatClock();
    if (this.running) {
      document.title = `${clock} · ${this.phase === 'focus' ? 'Focus' : 'Break'} — PulseDesk`;
    } else {
      document.title = 'PulseDesk — Local-First Workspace';
    }
    this.cb.onTick?.(clock, this.running);
  }

  private updateClockDomOnly(): void {
    const clockEl = this.root.querySelector('#pomo-clock');
    if (clockEl) clockEl.textContent = this.formatClock();
    const ring = this.root.querySelector<SVGCircleElement>('#pomo-progress-ring');
    if (ring) {
      const circ = 2 * Math.PI * 116;
      const frac = this.totalSec > 0 ? this.remainingSec / this.totalSec : 0;
      ring.style.strokeDashoffset = `${circ * (1 - frac)}`;
    }
  }

  public unmount(): void {
    this.mounted = false;
  }

  public render(): void {
    this.mounted = true;
    const today = toDateKey();
    const todaySessions = this.state.sessions.filter((s) => s.phase === 'focus' && s.date === today);
    const todayMin = todaySessions.reduce((acc, s) => acc + s.durationMin, 0);
    const goalPct = Math.min(100, Math.round((todayMin / Math.max(15, this.state.dailyFocusGoalMin)) * 100));

    const circ = 2 * Math.PI * 116;
    const frac = this.totalSec > 0 ? this.remainingSec / this.totalSec : 0;
    const phaseAccent = this.phase === 'focus' ? 'var(--accent)' : this.phase === 'short' ? '#10b981' : '#0ea5e9';
    const openTasks = this.state.tasks.filter((t) => t.column !== 'done');
    const linkedTask = this.state.tasks.find((t) => t.id === this.state.activeTaskId) ?? null;

    this.root.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="display-title">Pomodoro Focus</h1>
          <p class="view-subtitle">Stay locked into a single Kanban task with gentle ambient audio and automatic session logging.</p>
        </div>
        <div class="goal-chip">
          <span>Today: <strong>${todayMin}m</strong> / ${this.state.dailyFocusGoalMin}m</span>
          <div class="mini-bar"><div style="width:${goalPct}%"></div></div>
        </div>
      </div>

      <div class="focus-layout">
        <section class="focus-stage card">
          <div class="seg-control phase-tabs" role="group" aria-label="Timer phase">
            <button type="button" data-phase="focus" class="${this.phase === 'focus' ? 'active' : ''}">Focus (${this.state.pomodoro.focusMin}m)</button>
            <button type="button" data-phase="short" class="${this.phase === 'short' ? 'active' : ''}">Short Break (${this.state.pomodoro.shortBreakMin}m)</button>
            <button type="button" data-phase="long" class="${this.phase === 'long' ? 'active' : ''}">Long Break (${this.state.pomodoro.longBreakMin}m)</button>
          </div>

          <div class="timer-ring-wrap">
            <svg viewBox="0 0 264 264" class="timer-svg" aria-hidden="true">
              <circle cx="132" cy="132" r="116" class="ring-track"></circle>
              <circle
                id="pomo-progress-ring"
                cx="132"
                cy="132"
                r="116"
                class="ring-fill"
                style="stroke:${phaseAccent}; stroke-dasharray:${circ}; stroke-dashoffset:${circ * (1 - frac)};"
              ></circle>
            </svg>
            <div class="timer-center">
              <span class="phase-kicker">${this.phase === 'focus' ? 'DEEP WORK' : this.phase === 'short' ? 'SHORT BREAK' : 'LONG BREAK'}</span>
              <div id="pomo-clock" class="timer-clock">${this.formatClock()}</div>
              <span class="cycle-dots">${Array.from({ length: this.state.pomodoro.cyclesBeforeLong }, (_, i) => i < (this.completedCycleCount % this.state.pomodoro.cyclesBeforeLong) ? '●' : '○').join(' ')}</span>
            </div>
          </div>

          <div class="timer-controls">
            <button type="button" class="btn-ghost icon-only-lg" id="pomo-reset" title="Reset timer" aria-label="Reset timer">${ICONS.reset}</button>
            <button type="button" class="btn-primary btn-lg" id="pomo-toggle">
              ${this.running ? ICONS.pause : ICONS.play}
              <span>${this.running ? 'Pause' : 'Start Focus'}</span>
            </button>
            <button type="button" class="btn-ghost" id="pomo-complete" title="Finish and log session early">Complete</button>
          </div>

          <div class="linked-task-bar">
            <label for="pomo-task-select">Active Task:</label>
            <select id="pomo-task-select" class="select-pill" style="flex:1;">
              <option value="">No task linked (general focus)</option>
              ${openTasks.map((t) => `<option value="${t.id}"${linkedTask?.id === t.id ? ' selected' : ''}>${escapeHtml(t.title)} (${t.loggedMin}/${t.estimateMin}m)</option>`).join('')}
            </select>
          </div>
        </section>

        <aside class="focus-side">
          <section class="card side-card">
            <h3>Ambient Focus Sound</h3>
            <p class="side-sub">Synthesized locally via Web Audio — zero downloads.</p>
            <div class="ambient-grid">
              ${(['off', 'brown', 'rain', 'cafe'] as AmbientSound[]).map((m) => `
                <button type="button" class="ambient-btn${this.state.pomodoro.ambient === m ? ' active' : ''}" data-ambient="${m}">
                  ${m === 'off' ? 'Silent' : m === 'brown' ? 'Brown Noise' : m === 'rain' ? 'Soft Rain' : 'Low Hum'}
                </button>
              `).join('')}
            </div>
            <label class="range-row">
              <span>Volume</span>
              <input type="range" id="pomo-vol" min="0" max="1" step="0.05" value="${this.state.pomodoro.ambientVolume}" />
            </label>
          </section>

          <section class="card side-card">
            <h3>Timer Preferences</h3>
            <div class="pref-grid">
              <label>Focus (m)<input type="number" id="pref-focus" min="5" max="90" value="${this.state.pomodoro.focusMin}" /></label>
              <label>Short (m)<input type="number" id="pref-short" min="1" max="30" value="${this.state.pomodoro.shortBreakMin}" /></label>
              <label>Long (m)<input type="number" id="pref-long" min="5" max="45" value="${this.state.pomodoro.longBreakMin}" /></label>
              <label>Goal (m/day)<input type="number" id="pref-goal" min="25" max="480" step="15" value="${this.state.dailyFocusGoalMin}" /></label>
            </div>
            <label class="check-row">
              <input type="checkbox" id="pref-sound"${this.state.pomodoro.soundEnabled ? ' checked' : ''} />
              <span>Play completion chime</span>
            </label>
          </section>

          <section class="card side-card">
            <h3>Today's Sessions (${todaySessions.length})</h3>
            <div class="session-list">
              ${todaySessions.length === 0 ? '<p class="empty-muted">No sessions logged today yet.</p>' : [...todaySessions].reverse().slice(0, 6).map((s) => {
                const task = this.state.tasks.find((t) => t.id === s.taskId);
                return `<div class="session-row"><span>${escapeHtml(task?.title ?? s.category)}</span><strong>${s.durationMin}m</strong></div>`;
              }).join('')}
            </div>
          </section>
        </aside>
      </div>
    `;

    this.wireEvents();
  }

  private wireEvents(): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-phase]').forEach((b) => {
      b.addEventListener('click', () => this.setPhase(b.dataset.phase as PomodoroPhase));
    });
    this.root.querySelector('#pomo-toggle')?.addEventListener('click', () => this.toggle());
    this.root.querySelector('#pomo-reset')?.addEventListener('click', () => this.setPhase(this.phase));
    this.root.querySelector('#pomo-complete')?.addEventListener('click', () => this.completePhase());

    this.root.querySelector<HTMLSelectElement>('#pomo-task-select')?.addEventListener('change', (e) => {
      this.state.activeTaskId = (e.target as HTMLSelectElement).value || null;
      this.cb.onChange();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-ambient]').forEach((b) => {
      b.addEventListener('click', () => {
        const mode = b.dataset.ambient as AmbientSound;
        this.state.pomodoro.ambient = mode;
        this.audio.setAmbient(mode, this.state.pomodoro.ambientVolume);
        this.cb.onChange();
        this.render();
      });
    });

    this.root.querySelector<HTMLInputElement>('#pomo-vol')?.addEventListener('input', (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      this.state.pomodoro.ambientVolume = v;
      if (this.state.pomodoro.ambient !== 'off') this.audio.setAmbient(this.state.pomodoro.ambient, v);
      this.cb.onChange();
    });

    const syncPref = (id: string, apply: (val: number) => void) => {
      this.root.querySelector<HTMLInputElement>(id)?.addEventListener('change', (e) => {
        const val = parseInt((e.target as HTMLInputElement).value, 10);
        if (!Number.isFinite(val)) return;
        apply(val);
        this.cb.onChange();
        if (!this.running) this.setPhase(this.phase);
      });
    };
    syncPref('#pref-focus', (v) => (this.state.pomodoro.focusMin = Math.max(5, Math.min(90, v))));
    syncPref('#pref-short', (v) => (this.state.pomodoro.shortBreakMin = Math.max(1, Math.min(30, v))));
    syncPref('#pref-long', (v) => (this.state.pomodoro.longBreakMin = Math.max(5, Math.min(45, v))));
    syncPref('#pref-goal', (v) => (this.state.dailyFocusGoalMin = Math.max(25, Math.min(480, v))));

    this.root.querySelector<HTMLInputElement>('#pref-sound')?.addEventListener('change', (e) => {
      this.state.pomodoro.soundEnabled = (e.target as HTMLInputElement).checked;
      this.cb.onChange();
    });
  }
}
