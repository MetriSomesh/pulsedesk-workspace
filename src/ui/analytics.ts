import { escapeHtml } from '../core/markdown.ts';
import { computeFocusAnalytics, computeHabitStreak } from '../core/store.ts';
import { addDays, HABIT_COLORS, toDateKey, uid, type WorkspaceState } from '../core/types.ts';
import { ICONS } from './icons.ts';

export interface AnalyticsCallbacks {
  onChange: () => void;
  onToast: (msg: string) => void;
}

const CAT_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#64748b'];

export class AnalyticsView {
  private readonly root: HTMLElement;
  private readonly state: WorkspaceState;
  private readonly cb: AnalyticsCallbacks;

  constructor(root: HTMLElement, state: WorkspaceState, cb: AnalyticsCallbacks) {
    this.root = root;
    this.state = state;
    this.cb = cb;
  }

  public render(): void {
    const today = toDateKey();
    const summary = computeFocusAnalytics(this.state.sessions, today);
    const doneTasks = this.state.tasks.filter((t) => t.column === 'done').length;
    const totalTasks = this.state.tasks.length;
    const completionPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

    // Last 7 days header for Habit matrix
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const key = addDays(today, i - 6);
      const dt = new Date(`${key}T12:00:00`);
      return {
        key,
        short: ['S', 'M', 'T', 'W', 'T', 'F', 'S'][dt.getDay()],
        num: dt.getDate(),
        isToday: key === today,
      };
    });

    const maxDaily = Math.max(60, ...summary.dailySeries.map((d) => d.minutes));

    this.root.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="display-title">Habits &amp; Analytics</h1>
          <p class="view-subtitle">Track daily deep-work minutes, streaks, category focus balance, and recurring habits offline.</p>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="card kpi-card">
          <span class="kpi-label">Focus Today</span>
          <strong class="kpi-val">${summary.todayMin}<small>min</small></strong>
          <span class="kpi-sub">Goal ${this.state.dailyFocusGoalMin}m (${Math.min(100, Math.round((summary.todayMin / Math.max(15, this.state.dailyFocusGoalMin)) * 100))}%)</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Last 7 Days</span>
          <strong class="kpi-val">${(summary.weekMin / 60).toFixed(1)}<small>hrs</small></strong>
          <span class="kpi-sub">${summary.totalSessions} total sessions</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Focus Streak</span>
          <strong class="kpi-val">${summary.focusStreak}<small>days</small></strong>
          <span class="kpi-sub">Consecutive deep-work days</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Tasks Completed</span>
          <strong class="kpi-val">${doneTasks}/${totalTasks}</strong>
          <span class="kpi-sub">${completionPct}% board completion</span>
        </div>
      </div>

      <div class="analytics-row">
        <section class="card chart-card">
          <div class="card-head">
            <h3>14-Day Focus Minutes</h3>
            <span class="mono-dim">${summary.dailySeries.reduce((a, b) => a + b.minutes, 0)} min</span>
          </div>
          ${this.renderBarChart(summary.dailySeries, maxDaily)}
        </section>

        <section class="card chart-card">
          <div class="card-head">
            <h3>Time by Category</h3>
            <span class="mono-dim">${(summary.totalMin / 60).toFixed(1)}h</span>
          </div>
          ${this.renderDonut(summary.byCategory)}
        </section>
      </div>

      <section class="card chart-card" style="margin-top:16px;">
        <div class="card-head">
          <h3>84-Day Focus Heatmap</h3>
          <div class="heat-legend">
            <span>Less</span>
            <i class="hm hm-0"></i><i class="hm hm-1"></i><i class="hm hm-2"></i><i class="hm hm-3"></i><i class="hm hm-4"></i>
            <span>More</span>
          </div>
        </div>
        <div class="heatmap-grid" role="img" aria-label="12-week daily focus intensity heatmap">
          ${summary.heatmap.map((cell) => `<div class="hm hm-${cell.level}" title="${cell.date}: ${cell.minutes} min"></div>`).join('')}
        </div>
      </section>

      <section class="card habit-card" style="margin-top:16px;">
        <div class="card-head">
          <h3>Daily Habit Tracker</h3>
          <form id="habit-add-form" class="habit-add">
            <input type="text" id="habit-name-input" placeholder="New habit (e.g. Sketch 15m)…" required aria-label="New habit name" />
            <button type="submit" class="btn-primary">${ICONS.plus}<span>Add</span></button>
          </form>
        </div>

        <div class="habit-table-wrap">
          <table class="habit-table">
            <thead>
              <tr>
                <th>Habit</th>
                ${weekDays.map((d) => `<th class="${d.isToday ? 'today-col' : ''}"><span>${d.short}</span><small>${d.num}</small></th>`).join('')}
                <th>Streak</th>
                <th>Best</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${this.state.habits.length === 0 ? `<tr><td colspan="11" class="empty-muted">Add a habit above to start tracking daily streaks.</td></tr>` : this.state.habits.map((h) => {
                const set = new Set(h.completedDates);
                const st = computeHabitStreak(h.completedDates, today);
                return `
                  <tr>
                    <td>
                      <div class="habit-name-cell">
                        <span class="col-dot" style="background:${h.color}"></span>
                        <strong>${escapeHtml(h.name)}</strong>
                      </div>
                    </td>
                    ${weekDays.map((d) => {
                      const done = set.has(d.key);
                      return `<td><button type="button" class="habit-check${done ? ' done' : ''}" style="--hc:${h.color}" data-habit-id="${h.id}" data-habit-date="${d.key}" aria-pressed="${done}" aria-label="${escapeHtml(h.name)} on ${d.key}">${done ? ICONS.check : ''}</button></td>`;
                    }).join('')}
                    <td class="mono-num">${st.current > 0 ? `<span class="streak-pill">🔥 ${st.current}d</span>` : '0d'}</td>
                    <td class="mono-num">${st.best}d</td>
                    <td><button type="button" class="mini-icon danger" data-del-habit="${h.id}" aria-label="Delete ${escapeHtml(h.name)}" title="Delete habit">${ICONS.trash}</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;

    this.wireEvents();
  }

  private renderBarChart(series: Array<{ label: string; minutes: number }>, maxVal: number): string {
    const w = 560;
    const h = 180;
    const padB = 26;
    const padT = 12;
    const barW = (w - 24) / series.length;
    const innerH = h - padB - padT;

    const bars = series.map((d, i) => {
      const bh = d.minutes > 0 ? Math.max(4, (d.minutes / maxVal) * innerH) : 2;
      const x = 12 + i * barW + barW * 0.16;
      const y = h - padB - bh;
      const bw = barW * 0.68;
      const showLabel = i % 2 === 1 || i === series.length - 1;
      return `
        <g>
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" fill="${d.minutes > 0 ? 'var(--accent)' : 'var(--border)'}">
            <title>${d.label}: ${d.minutes} min</title>
          </rect>
          ${showLabel ? `<text x="${(x + bw * 0.5).toFixed(1)}" y="${h - 8}" text-anchor="middle" class="chart-axis">${d.label.split(' ')[1]}</text>` : ''}
        </g>
      `;
    });

    return `<svg viewBox="0 0 ${w} ${h}" class="bar-svg" role="img" aria-label="14-day focus minutes bar chart">${bars.join('')}</svg>`;
  }

  private renderDonut(byCat: Array<{ category: string; minutes: number; share: number }>): string {
    if (byCat.length === 0) return '<p class="empty-muted">Complete a Pomodoro session to see your category breakdown.</p>';

    const r = 56;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    const slices = byCat.slice(0, 6).map((c, idx) => {
      const len = c.share * circ;
      const col = CAT_COLORS[idx % CAT_COLORS.length];
      const svg = `<circle cx="72" cy="72" r="${r}" fill="none" stroke="${col}" stroke-width="20" stroke-dasharray="${len.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 72 72)"><title>${escapeHtml(c.category)}: ${c.minutes}m</title></circle>`;
      offset += len;
      return { svg, col, ...c };
    });

    return `
      <div class="donut-wrap">
        <svg viewBox="0 0 144 144" class="donut-svg" aria-hidden="true">
          ${slices.map((s) => s.svg).join('')}
        </svg>
        <ul class="donut-legend">
          ${slices.map((s) => `<li><span class="col-dot" style="background:${s.col}"></span><span>${escapeHtml(s.category)}</span><strong>${Math.round(s.share * 100)}%</strong></li>`).join('')}
        </ul>
      </div>
    `;
  }

  private wireEvents(): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-habit-id]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.habitId!;
        const dateKey = b.dataset.habitDate!;
        const habit = this.state.habits.find((h) => h.id === id);
        if (!habit) return;
        const idx = habit.completedDates.indexOf(dateKey);
        if (idx >= 0) habit.completedDates.splice(idx, 1);
        else habit.completedDates.push(dateKey);
        this.cb.onChange();
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-del-habit]').forEach((b) => {
      b.addEventListener('click', () => {
        this.state.habits = this.state.habits.filter((h) => h.id !== b.dataset.delHabit);
        this.cb.onChange();
        this.render();
        this.cb.onToast('Habit removed');
      });
    });

    this.root.querySelector<HTMLFormElement>('#habit-add-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = this.root.querySelector<HTMLInputElement>('#habit-name-input')!;
      const name = input.value.trim();
      if (!name) return;
      this.state.habits.push({
        id: uid('hab'),
        name,
        color: HABIT_COLORS[this.state.habits.length % HABIT_COLORS.length],
        goalPerWeek: 5,
        completedDates: [],
        createdAt: Date.now(),
      });
      input.value = '';
      this.cb.onChange();
      this.render();
      this.cb.onToast(`Added habit "${name}"`);
    });
  }
}
