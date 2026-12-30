import { escapeHtml } from '../core/markdown.ts';
import { COLUMNS, PRIORITY_META, toDateKey, uid, type ColumnId, type Priority, type Task, type WorkspaceState } from '../core/types.ts';
import { ICONS } from './icons.ts';

export interface KanbanCallbacks {
  onChange: () => void;
  onToast: (msg: string) => void;
  onFocusTask: (taskId: string) => void;
}

export class KanbanView {
  private readonly root: HTMLElement;
  private readonly state: WorkspaceState;
  private readonly cb: KanbanCallbacks;

  private searchQuery = '';
  private priorityFilter: Priority | 'all' = 'all';
  private draggedTaskId: string | null = null;
  private editingTaskId: string | null = null;

  private readonly taskDialog: HTMLDialogElement;

  constructor(root: HTMLElement, state: WorkspaceState, taskDialog: HTMLDialogElement, cb: KanbanCallbacks) {
    this.root = root;
    this.state = state;
    this.taskDialog = taskDialog;
    this.cb = cb;
    this.bindDialog();
  }

  private bindDialog(): void {
    const form = this.taskDialog.querySelector<HTMLFormElement>('#task-form');
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = (this.taskDialog.querySelector<HTMLInputElement>('#tf-title')!.value || '').trim();
      if (!title) return;
      const description = this.taskDialog.querySelector<HTMLTextAreaElement>('#tf-desc')!.value.trim();
      const column = this.taskDialog.querySelector<HTMLSelectElement>('#tf-col')!.value as ColumnId;
      const priority = this.taskDialog.querySelector<HTMLSelectElement>('#tf-prio')!.value as Priority;
      const tagsRaw = this.taskDialog.querySelector<HTMLInputElement>('#tf-tags')!.value;
      const dueDate = this.taskDialog.querySelector<HTMLInputElement>('#tf-due')!.value;
      const estimateMin = Math.max(5, parseInt(this.taskDialog.querySelector<HTMLInputElement>('#tf-est')!.value, 10) || 25);
      const tags = tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      if (this.editingTaskId) {
        const existing = this.state.tasks.find((t) => t.id === this.editingTaskId);
        if (existing) {
          const movedToDone = existing.column !== 'done' && column === 'done';
          existing.title = title;
          existing.description = description;
          existing.column = column;
          existing.priority = priority;
          existing.tags = tags;
          existing.dueDate = dueDate;
          existing.estimateMin = estimateMin;
          existing.completedAt = column === 'done' ? (movedToDone ? Date.now() : existing.completedAt ?? Date.now()) : null;
          this.cb.onToast('Task updated');
        }
      } else {
        this.state.tasks.unshift({
          id: uid('tsk'),
          title,
          description,
          column,
          priority,
          tags,
          dueDate,
          estimateMin,
          loggedMin: 0,
          createdAt: Date.now(),
          completedAt: column === 'done' ? Date.now() : null,
        });
        this.cb.onToast('Task added');
      }

      this.taskDialog.close();
      this.editingTaskId = null;
      this.cb.onChange();
      this.render();
    });

    this.taskDialog.querySelector('#tf-delete')?.addEventListener('click', () => {
      if (!this.editingTaskId) return;
      this.state.tasks = this.state.tasks.filter((t) => t.id !== this.editingTaskId);
      if (this.state.activeTaskId === this.editingTaskId) this.state.activeTaskId = null;
      this.editingTaskId = null;
      this.taskDialog.close();
      this.cb.onChange();
      this.render();
      this.cb.onToast('Task deleted');
    });
  }

  public openNewTaskDialog(defaultCol: ColumnId = 'todo'): void {
    this.editingTaskId = null;
    this.taskDialog.querySelector('#task-dialog-title')!.textContent = 'New Task';
    this.taskDialog.querySelector<HTMLInputElement>('#tf-title')!.value = '';
    this.taskDialog.querySelector<HTMLTextAreaElement>('#tf-desc')!.value = '';
    this.taskDialog.querySelector<HTMLSelectElement>('#tf-col')!.value = defaultCol;
    this.taskDialog.querySelector<HTMLSelectElement>('#tf-prio')!.value = 'medium';
    this.taskDialog.querySelector<HTMLInputElement>('#tf-tags')!.value = 'Engineering';
    this.taskDialog.querySelector<HTMLInputElement>('#tf-due')!.value = '';
    this.taskDialog.querySelector<HTMLInputElement>('#tf-est')!.value = '30';
    (this.taskDialog.querySelector('#tf-delete') as HTMLElement).hidden = true;
    this.taskDialog.showModal();
  }

  public openEditTaskDialog(task: Task): void {
    this.editingTaskId = task.id;
    this.taskDialog.querySelector('#task-dialog-title')!.textContent = 'Edit Task';
    this.taskDialog.querySelector<HTMLInputElement>('#tf-title')!.value = task.title;
    this.taskDialog.querySelector<HTMLTextAreaElement>('#tf-desc')!.value = task.description;
    this.taskDialog.querySelector<HTMLSelectElement>('#tf-col')!.value = task.column;
    this.taskDialog.querySelector<HTMLSelectElement>('#tf-prio')!.value = task.priority;
    this.taskDialog.querySelector<HTMLInputElement>('#tf-tags')!.value = task.tags.join(', ');
    this.taskDialog.querySelector<HTMLInputElement>('#tf-due')!.value = task.dueDate;
    this.taskDialog.querySelector<HTMLInputElement>('#tf-est')!.value = String(task.estimateMin);
    (this.taskDialog.querySelector('#tf-delete') as HTMLElement).hidden = false;
    this.taskDialog.showModal();
  }

  public render(): void {
    const today = toDateKey();
    const q = this.searchQuery.trim().toLowerCase();

    const filtered = this.state.tasks.filter((t) => {
      if (this.priorityFilter !== 'all' && t.priority !== this.priorityFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });

    const totalOpen = this.state.tasks.filter((t) => t.column !== 'done').length;
    const doneCount = this.state.tasks.filter((t) => t.column === 'done').length;

    this.root.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="display-title">Kanban Board</h1>
          <p class="view-subtitle">${totalOpen} open · ${doneCount} completed · Drag cards across columns or press Focus to start a Pomodoro.</p>
        </div>
        <div class="header-actions">
          <div class="search-wrap">
            ${ICONS.search}
            <input type="search" id="kb-search" placeholder="Filter tasks or tags…" value="${escapeHtml(this.searchQuery)}" aria-label="Filter tasks" />
          </div>
          <select id="kb-prio" class="select-pill" aria-label="Filter by priority">
            <option value="all"${this.priorityFilter === 'all' ? ' selected' : ''}>All priorities</option>
            <option value="urgent"${this.priorityFilter === 'urgent' ? ' selected' : ''}>Urgent</option>
            <option value="high"${this.priorityFilter === 'high' ? ' selected' : ''}>High</option>
            <option value="medium"${this.priorityFilter === 'medium' ? ' selected' : ''}>Medium</option>
            <option value="low"${this.priorityFilter === 'low' ? ' selected' : ''}>Low</option>
          </select>
          <button type="button" class="btn-primary" id="kb-new">${ICONS.plus}<span>New Task</span></button>
        </div>
      </div>

      <div class="kanban-grid">
        ${COLUMNS.map((col) => {
          const cards = filtered.filter((t) => t.column === col.id);
          return `
            <section class="kb-col" data-col="${col.id}" aria-label="${col.label} column">
              <header class="kb-col-head">
                <div class="kb-col-title">
                  <span class="col-dot" style="background:${col.accent}"></span>
                  <strong>${col.label}</strong>
                  <span class="count-pill">${cards.length}</span>
                </div>
                <button type="button" class="col-add" data-add-col="${col.id}" aria-label="Add task to ${col.label}">${ICONS.plus}</button>
              </header>
              <div class="kb-dropzone" data-drop-col="${col.id}">
                ${cards.length === 0 ? `<div class="kb-empty">Drop tasks here</div>` : cards.map((task) => this.renderCard(task, today)).join('')}
              </div>
            </section>
          `;
        }).join('')}
      </div>
    `;

    this.wireEvents();
  }

  private renderCard(task: Task, today: string): string {
    const prio = PRIORITY_META[task.priority];
    const overdue = task.dueDate && task.dueDate < today && task.column !== 'done';
    const isDueToday = task.dueDate === today && task.column !== 'done';
    const pct = task.estimateMin > 0 ? Math.min(100, Math.round((task.loggedMin / task.estimateMin) * 100)) : 0;

    return `
      <article class="task-card" draggable="true" data-task-id="${task.id}">
        <div class="task-top">
          <span class="prio-badge" style="--prio:${prio.color}">${prio.label}</span>
          <div class="task-actions">
            <button type="button" class="mini-icon" data-focus-task="${task.id}" title="Start Pomodoro on this task" aria-label="Focus on ${escapeHtml(task.title)}">${ICONS.focus}</button>
            <button type="button" class="mini-icon" data-edit-task="${task.id}" title="Edit task" aria-label="Edit ${escapeHtml(task.title)}">${ICONS.edit}</button>
          </div>
        </div>
        <h3 class="task-title">${escapeHtml(task.title)}</h3>
        ${task.description ? `<p class="task-desc">${escapeHtml(task.description)}</p>` : ''}
        ${task.tags.length > 0 ? `<div class="tag-row">${task.tags.map((tag) => `<span class="tag-chip">${escapeHtml(tag)}</span>`).join('')}</div>` : ''}
        <div class="task-foot">
          <span class="task-meta${overdue ? ' overdue' : isDueToday ? ' today' : ''}">
            ${task.dueDate ? (overdue ? `Overdue · ${task.dueDate.slice(5)}` : isDueToday ? 'Due today' : task.dueDate.slice(5)) : 'No due date'}
          </span>
          <span class="task-time">${task.loggedMin}/${task.estimateMin}m</span>
        </div>
        ${task.loggedMin > 0 ? `<div class="task-prog"><div style="width:${pct}%"></div></div>` : ''}
        <div class="task-move-row">
          ${this.renderMoveButtons(task)}
        </div>
      </article>
    `;
  }

  private renderMoveButtons(task: Task): string {
    const idx = COLUMNS.findIndex((c) => c.id === task.column);
    const prev = idx > 0 ? COLUMNS[idx - 1] : null;
    const next = idx < COLUMNS.length - 1 ? COLUMNS[idx + 1] : null;
    return `
      ${prev ? `<button type="button" class="move-btn" data-move-id="${task.id}" data-move-to="${prev.id}" title="Move to ${prev.label}">← ${prev.label}</button>` : '<span></span>'}
      ${next ? `<button type="button" class="move-btn" data-move-id="${task.id}" data-move-to="${next.id}" title="Move to ${next.label}">${next.label} →</button>` : '<span></span>'}
    `;
  }

  private moveTask(id: string, toCol: ColumnId): void {
    const task = this.state.tasks.find((t) => t.id === id);
    if (!task || task.column === toCol) return;
    task.column = toCol;
    task.completedAt = toCol === 'done' ? Date.now() : null;
    const label = COLUMNS.find((c) => c.id === toCol)?.label ?? toCol;
    this.cb.onChange();
    this.render();
    this.cb.onToast(`Moved "${task.title}" to ${label}`);
  }

  private wireEvents(): void {
    this.root.querySelector('#kb-new')?.addEventListener('click', () => this.openNewTaskDialog('todo'));

    const search = this.root.querySelector<HTMLInputElement>('#kb-search');
    search?.addEventListener('input', () => {
      const pos = search.selectionStart ?? search.value.length;
      this.searchQuery = search.value;
      this.render();
      const restored = this.root.querySelector<HTMLInputElement>('#kb-search');
      if (restored) {
        restored.focus();
        restored.setSelectionRange(pos, pos);
      }
    });

    this.root.querySelector<HTMLSelectElement>('#kb-prio')?.addEventListener('change', (e) => {
      this.priorityFilter = (e.target as HTMLSelectElement).value as Priority | 'all';
      this.render();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-add-col]').forEach((b) => {
      b.addEventListener('click', () => this.openNewTaskDialog(b.dataset.addCol as ColumnId));
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-edit-task]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const task = this.state.tasks.find((t) => t.id === b.dataset.editTask);
        if (task) this.openEditTaskDialog(task);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-focus-task]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.cb.onFocusTask(b.dataset.focusTask!);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-move-id]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.moveTask(b.dataset.moveId!, b.dataset.moveTo as ColumnId);
      });
    });

    // Drag & Drop between Kanban columns (works cleanly on Chrome, Edge, Safari, Firefox)
    this.root.querySelectorAll<HTMLElement>('.task-card').forEach((card) => {
      card.addEventListener('dragstart', (e) => {
        this.draggedTaskId = card.dataset.taskId ?? null;
        card.classList.add('dragging');
        if (e.dataTransfer && this.draggedTaskId) {
          e.dataTransfer.setData('text/plain', this.draggedTaskId);
          e.dataTransfer.effectAllowed = 'move';
        }
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        this.draggedTaskId = null;
        this.root.querySelectorAll('.kb-dropzone.over').forEach((z) => z.classList.remove('over'));
      });
    });

    this.root.querySelectorAll<HTMLElement>('.kb-dropzone').forEach((zone) => {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        zone.classList.add('over');
      });
      zone.addEventListener('dragleave', () => zone.classList.remove('over'));
      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('over');
        const id = e.dataTransfer?.getData('text/plain') || this.draggedTaskId;
        const targetCol = zone.dataset.dropCol as ColumnId;
        if (id && targetCol) this.moveTask(id, targetCol);
      });
    });
  }
}
