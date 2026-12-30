import { computeNoteStats, escapeHtml, renderMarkdown, toggleMarkdownCheckbox } from '../core/markdown.ts';
import { triggerDownload } from '../core/store.ts';
import { uid, type Note, type WorkspaceState } from '../core/types.ts';
import { ICONS } from './icons.ts';

export interface NotesCallbacks {
  onChange: () => void;
  onToast: (msg: string) => void;
}

export class NotesView {
  private readonly root: HTMLElement;
  private readonly state: WorkspaceState;
  private readonly cb: NotesCallbacks;

  private searchQuery = '';
  private layoutMode: 'split' | 'write' | 'preview' = 'split';

  constructor(root: HTMLElement, state: WorkspaceState, cb: NotesCallbacks) {
    this.root = root;
    this.state = state;
    this.cb = cb;
  }

  public createNewNote(): void {
    const note: Note = {
      id: uid('note'),
      title: 'Untitled Note',
      content: '# Untitled Note\n\nStart writing in **Markdown**…\n\n- [ ] First action item\n',
      tags: ['Draft'],
      pinned: false,
      updatedAt: Date.now(),
    };
    this.state.notes.unshift(note);
    this.state.activeNoteId = note.id;
    this.cb.onChange();
    this.render();
    this.cb.onToast('Created new note');
    setTimeout(() => {
      const titleInput = this.root.querySelector<HTMLInputElement>('#note-title-input');
      titleInput?.focus();
      titleInput?.select();
    }, 20);
  }

  private getActiveNote(): Note | null {
    if (!this.state.activeNoteId && this.state.notes.length > 0) {
      this.state.activeNoteId = this.state.notes[0].id;
    }
    return this.state.notes.find((n) => n.id === this.state.activeNoteId) ?? this.state.notes[0] ?? null;
  }

  public render(): void {
    const q = this.searchQuery.trim().toLowerCase();
    const list = [...this.state.notes]
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);

    const active = this.getActiveNote();
    const stats = active ? computeNoteStats(active.content) : { words: 0, chars: 0, readMin: 1 };

    this.root.innerHTML = `
      <div class="notes-shell">
        <aside class="notes-list-pane" aria-label="Markdown notes list">
          <div class="notes-list-head">
            <div class="search-wrap" style="flex:1;">
              ${ICONS.search}
              <input type="search" id="note-search" placeholder="Search notes…" value="${escapeHtml(this.searchQuery)}" aria-label="Search notes" />
            </div>
            <button type="button" class="btn-primary icon-only" id="note-new" title="New Note" aria-label="New Note">${ICONS.plus}</button>
          </div>
          <div class="notes-items">
            ${list.length === 0 ? '<p class="empty-muted">No matching notes</p>' : list.map((n) => {
              const snippet = n.content
                .replace(/^#\s+.+$/m, '')
                .replace(/[#>*_`~=\[\]]/g, '')
                .replace(/\s+/g, ' ')
                .trim()
                .slice(0, 68);
              const isSelected = active?.id === n.id;
              return `
                <button type="button" class="note-item${isSelected ? ' active' : ''}" data-note-id="${n.id}">
                  <div class="note-item-top">
                    <strong>${escapeHtml(n.title || 'Untitled')}</strong>
                    ${n.pinned ? `<span class="pin-dot" title="Pinned">●</span>` : ''}
                  </div>
                  <p>${escapeHtml(snippet || 'Empty note…')}</p>
                  <div class="note-item-meta">
                    <span>${n.tags.slice(0, 2).map((t) => `#${escapeHtml(t)}`).join(' ')}</span>
                    <span>${new Date(n.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        </aside>

        <section class="notes-editor-pane">
          ${active ? `
            <header class="note-toolbar">
              <div class="note-title-row">
                <input type="text" id="note-title-input" value="${escapeHtml(active.title)}" placeholder="Note title" aria-label="Note title" />
                <div class="note-actions">
                  <div class="seg-control" role="group" aria-label="Editor layout">
                    <button type="button" data-layout="write" class="${this.layoutMode === 'write' ? 'active' : ''}">Write</button>
                    <button type="button" data-layout="split" class="${this.layoutMode === 'split' ? 'active' : ''}">Split</button>
                    <button type="button" data-layout="preview" class="${this.layoutMode === 'preview' ? 'active' : ''}">Preview</button>
                  </div>
                  <button type="button" class="icon-btn${active.pinned ? ' active' : ''}" id="note-pin" title="${active.pinned ? 'Unpin note' : 'Pin note'}" aria-label="Toggle pin">${ICONS.pin}</button>
                  <button type="button" class="icon-btn" id="note-download" title="Download as .md file" aria-label="Download Markdown">${ICONS.download}</button>
                  <button type="button" class="icon-btn danger" id="note-delete" title="Delete note" aria-label="Delete note">${ICONS.trash}</button>
                </div>
              </div>
              <div class="md-fmt-bar">
                <div class="fmt-btns">
                  <button type="button" data-fmt="bold" title="Bold"><strong>B</strong></button>
                  <button type="button" data-fmt="italic" title="Italic"><em>I</em></button>
                  <button type="button" data-fmt="h2" title="Heading">H2</button>
                  <button type="button" data-fmt="check" title="Task checkbox">☑ Task</button>
                  <button type="button" data-fmt="code" title="Code block">&lt;/&gt;</button>
                  <button type="button" data-fmt="quote" title="Quote">“ ”</button>
                  <button type="button" data-fmt="highlight" title="Highlight">==Hi==</button>
                </div>
                <input type="text" id="note-tags-input" value="${escapeHtml(active.tags.join(', '))}" placeholder="Tags (comma separated)" aria-label="Note tags" />
              </div>
            </header>

            <div class="note-workspace mode-${this.layoutMode}">
              <textarea id="note-md-input" class="md-textarea" spellcheck="true" aria-label="Markdown editor">${escapeHtml(active.content)}</textarea>
              <article id="note-md-preview" class="md-preview" aria-label="Rendered Markdown preview">${renderMarkdown(active.content)}</article>
            </div>

            <footer class="note-statusbar">
              <span id="note-stats">${stats.words} words · ${stats.chars} chars · ~${stats.readMin} min read</span>
              <span>Interactive checkboxes save directly to Markdown</span>
            </footer>
          ` : `
            <div class="empty-state">
              <h2>No note selected</h2>
              <p>Create a Markdown note to capture meeting summaries, specs, or daily journals.</p>
              <button type="button" class="btn-primary" id="note-new-empty">${ICONS.plus}<span>Create Note</span></button>
            </div>
          `}
        </section>
      </div>
    `;

    this.wireEvents(active);
  }

  private wireEvents(active: Note | null): void {
    this.root.querySelector('#note-new')?.addEventListener('click', () => this.createNewNote());
    this.root.querySelector('#note-new-empty')?.addEventListener('click', () => this.createNewNote());

    const search = this.root.querySelector<HTMLInputElement>('#note-search');
    search?.addEventListener('input', () => {
      const pos = search.selectionStart ?? search.value.length;
      this.searchQuery = search.value;
      this.render();
      const restored = this.root.querySelector<HTMLInputElement>('#note-search');
      if (restored) {
        restored.focus();
        restored.setSelectionRange(pos, pos);
      }
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-note-id]').forEach((b) => {
      b.addEventListener('click', () => {
        this.state.activeNoteId = b.dataset.noteId!;
        this.cb.onChange();
        this.render();
      });
    });

    if (!active) return;

    const titleIn = this.root.querySelector<HTMLInputElement>('#note-title-input');
    titleIn?.addEventListener('input', () => {
      active.title = titleIn.value;
      active.updatedAt = Date.now();
      const listItem = this.root.querySelector<HTMLElement>(`[data-note-id="${active.id}"] strong`);
      if (listItem) listItem.textContent = active.title || 'Untitled';
      this.cb.onChange();
    });

    const tagsIn = this.root.querySelector<HTMLInputElement>('#note-tags-input');
    tagsIn?.addEventListener('change', () => {
      active.tags = tagsIn.value.split(',').map((t) => t.trim()).filter(Boolean);
      active.updatedAt = Date.now();
      this.cb.onChange();
      this.render();
    });

    const mdIn = this.root.querySelector<HTMLTextAreaElement>('#note-md-input');
    const preview = this.root.querySelector<HTMLElement>('#note-md-preview');
    const statsEl = this.root.querySelector<HTMLElement>('#note-stats');

    const refreshPreview = () => {
      if (preview) preview.innerHTML = renderMarkdown(active.content);
      if (statsEl) {
        const st = computeNoteStats(active.content);
        statsEl.textContent = `${st.words} words · ${st.chars} chars · ~${st.readMin} min read`;
      }
    };

    mdIn?.addEventListener('input', () => {
      active.content = mdIn.value;
      active.updatedAt = Date.now();
      refreshPreview();
      this.cb.onChange();
    });

    // Interactive checkboxes right inside live Markdown preview!
    preview?.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      if (!target.matches('[data-md-check]')) return;
      const idx = parseInt(target.dataset.mdCheck ?? '-1', 10);
      if (idx < 0) return;
      active.content = toggleMarkdownCheckbox(active.content, idx);
      active.updatedAt = Date.now();
      if (mdIn) mdIn.value = active.content;
      refreshPreview();
      this.cb.onChange();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-layout]').forEach((b) => {
      b.addEventListener('click', () => {
        this.layoutMode = b.dataset.layout as 'split' | 'write' | 'preview';
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-fmt]').forEach((b) => {
      b.addEventListener('click', () => {
        if (!mdIn) return;
        const kind = b.dataset.fmt!;
        const start = mdIn.selectionStart;
        const end = mdIn.selectionEnd;
        const sel = mdIn.value.slice(start, end) || 'text';
        const templates: Record<string, string> = {
          bold: `**${sel}**`,
          italic: `*${sel}*`,
          h2: `\n## ${sel}\n`,
          check: `\n- [ ] ${sel}`,
          code: `\n\`\`\`ts\n${sel}\n\`\`\`\n`,
          quote: `\n> ${sel}\n`,
          highlight: `==${sel}==`,
        };
        const snippet = templates[kind] ?? sel;
        mdIn.setRangeText(snippet, start, end, 'end');
        active.content = mdIn.value;
        active.updatedAt = Date.now();
        mdIn.focus();
        refreshPreview();
        this.cb.onChange();
      });
    });

    this.root.querySelector('#note-pin')?.addEventListener('click', () => {
      active.pinned = !active.pinned;
      this.cb.onChange();
      this.render();
    });

    this.root.querySelector('#note-download')?.addEventListener('click', () => {
      const slug = (active.title || 'note').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'note';
      triggerDownload(active.content, `${slug}.md`, 'text/markdown;charset=utf-8');
      this.cb.onToast(`Downloaded ${slug}.md`);
    });

    this.root.querySelector('#note-delete')?.addEventListener('click', () => {
      this.state.notes = this.state.notes.filter((n) => n.id !== active.id);
      this.state.activeNoteId = this.state.notes[0]?.id ?? null;
      this.cb.onChange();
      this.render();
      this.cb.onToast('Note deleted');
    });
  }
}
