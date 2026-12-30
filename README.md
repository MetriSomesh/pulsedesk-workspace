# PulseDesk — Local-First Workspace

<p align="center">
  <img src="docs/screenshots/analytics-dark.png" alt="PulseDesk Habits & Analytics dashboard in Dark Theme" width="90%" />
</p>

<p align="center">
  <strong>TypeScript</strong> · <strong>Vite</strong> · <strong>Zero Runtime Dependencies</strong> · <strong>Offline Bundled Fonts</strong> · <strong>macOS &amp; Windows</strong>
</p>

**PulseDesk** is a fast, local-first productivity workspace unifying a **Kanban Board**, **Live Markdown Notes Studio**, **Pomodoro Focus Timer**, and **Habit &amp; Time Analytics** inside one cohesive, distraction-free web app. Everything persists privately in your browser's `localStorage` with one-click JSON backup and zero external CDN or cloud dependencies.

---

## Screenshots

| **Kanban Board (Light Theme)** | **Markdown Notes — Split View &amp; Interactive Checklists** |
| :---: | :---: |
| <img src="docs/screenshots/kanban-light.png" alt="Kanban board with 4 columns, priority pills, progress bars, and task links" width="100%" /> | <img src="docs/screenshots/notes-split.png" alt="Split-pane Markdown editor and live rendered preview with checklist, highlight, callout, and table" width="100%" /> |

| **Pomodoro Focus Studio — Live Ring &amp; Ambient Audio** | **Habits &amp; Analytics (Dark Theme)** |
| :---: | :---: |
| <img src="docs/screenshots/pomodoro-focus.png" alt="Pomodoro timer running at 24:58 with Soft Rain ambient sound and linked task" width="100%" /> | <img src="docs/screenshots/analytics-dark.png" alt="Habits and Analytics dashboard with 14-day bar chart, donut chart, 84-day heatmap, and streak tracker" width="100%" /> |

---

## Features

### 1. Kanban Board (`src/ui/kanban.ts`)
- 4-column workflow: **Backlog**, **To Do**, **In Progress**, and **Done**.
- Smooth drag-and-drop across columns **plus** keyboard-accessible `←` / `→` move buttons on every card.
- Search by title/description/tag, priority filter (`Urgent`, `High`, `Medium`, `Low`), due-date badges (*Due today* / *Overdue*), logged vs. estimated time progress bars, and full create/edit/delete modal.
- One-click **Focus** icon on any card jumps directly to the Pomodoro timer linked to that task.

### 2. Live Markdown Notes Studio (`src/ui/notes.ts`, `src/core/markdown.ts`)
- **Write / Split / Preview** layout modes with live word count, character count, and estimated reading time.
- Safe, zero-dependency, XSS-escaped Markdown parser supporting headings, bold/italic/strikethrough, `==highlights==`, inline code, fenced code blocks, blockquotes, tables, safe links, and **interactive task checkboxes** (clicking a checkbox inside preview updates the raw `- [ ]` / `- [x]` source immediately).
- Formatting toolbar, note pinning, tag management, instant search, and one-click `.md` download.

### 3. Pomodoro Focus Studio (`src/ui/pomodoro.ts`, `src/ui/ambientAudio.ts`)
- Circular SVG progress ring with **Focus**, **Short Break**, and **Long Break** cycles plus customizable durations and daily focus goal.
- Links directly to any open Kanban task and automatically logs completed minutes back to the task and analytics history.
- Live browser `<title>` countdown (`24:58 · Focus — PulseDesk`) and persistent **sidebar mini-timer pill** while you switch to Kanban, Notes, or Analytics.
- **Synthesized Web Audio** completion chimes and offline ambient soundscapes (**Brown Noise**, **Soft Rain**, **Low Hum**) with volume control—zero audio file downloads.

### 4. Habit &amp; Time Analytics (`src/ui/analytics.ts`, `src/core/store.ts`)
- Live KPI cards: **Focus Today**, **Last 7 Days**, **Focus Streak**, and **Tasks Completed**.
- **14-Day Focus Minutes** SVG bar chart, **Time by Category** SVG donut chart, and an **84-day (12-week) Focus Heatmap**.
- Interactive **Daily Habit Tracker** matrix with add/delete habits, custom color accents, and live **current / best streak** computation.
- Pre-seeded with sample tasks, Markdown notes, habits, and 80 days of focus sessions so the workspace feels rich immediately.

### 5. Offline Typography, Command Palette &amp; Portability
- Bundled local Latin WOFF2 fonts via `@fontsource`:
  - **Instrument Serif** — editorial display headings &amp; hero KPIs
  - **Plus Jakarta Sans** — crisp geometric UI &amp; cards
  - **JetBrains Mono** — tabular countdown clock, badges, code blocks &amp; keycaps
- **`⌘K` / `Ctrl+K` Command Palette** to jump to any view, task, or note, create items, toggle the timer, or switch themes.
- **Light &amp; Dark Themes** with warm paper light mode and deep obsidian-slate dark mode.
- Automatic `localStorage` persistence + lossless **Export / Import `.json`** backup.

---

## Architecture

```mermaid
flowchart LR
    Shell["App Shell, Sidebar & ⌘K/Ctrl+K Palette (main.ts)"] --> Store["Local-First Store & Analytics (core/store.ts)"]
    Shell --> Kanban["KanbanView (ui/kanban.ts)"]
    Shell --> Notes["NotesView + XSS-Safe Markdown (ui/notes.ts, core/markdown.ts)"]
    Shell --> Focus["PomodoroView + Web Audio (ui/pomodoro.ts, ui/ambientAudio.ts)"]
    Shell --> Analytics["AnalyticsView + Habit Matrix (ui/analytics.ts)"]
    Store <--> LS["Browser localStorage + .json Backup"]
    Kanban --> Store
    Notes --> Store
    Focus --> Store
    Analytics --> Store
```

```text
src/
├── main.ts                 # Shell navigation, Command Palette, theme, JSON backup/restore
├── style.css               # Paper Light & Obsidian Dark themes, bundled fonts, responsive layout
├── core/
│   ├── types.ts            # Task, Note, Habit, FocusSession, PomodoroSettings, WorkspaceState
│   ├── store.ts            # localStorage persistence, seed data, streak & analytics aggregation
│   └── markdown.ts         # Zero-dep XSS-safe Markdown parser + interactive checkbox toggle
├── ui/
│   ├── icons.ts            # Crisp inline SVG icons (zero runtime icon bloat)
│   ├── kanban.ts           # Drag-and-drop Kanban board + task edit modal
│   ├── notes.ts            # Split-pane Markdown studio + toolbar + .md download
│   ├── pomodoro.ts         # Circular timer ring, linked tasks, session log, preferences
│   ├── ambientAudio.ts     # Web Audio API chimes + brown noise / rain / hum generator
│   └── analytics.ts        # KPIs, 14-day bar chart, category donut, 84-day heatmap, habit tracker
└── tests/
    └── sanity.ts           # Deterministic Node tests for Markdown safety, streaks, analytics & JSON
```

---

## Install &amp; Run

### Prerequisites
- **Node.js 18+** (includes `npm`) — [nodejs.org](https://nodejs.org/)
- **Git** — preinstalled on most Macs (via Xcode Command Line Tools) or from [git-scm.com](https://git-scm.com/)
- Any modern browser: **Safari**, **Chrome**, **Edge**, or **Firefox**

---

### macOS (MacBook Air / MacBook Pro — Apple Silicon &amp; Intel)

1. Open **Terminal** (`⌘ + Space`, type `Terminal`, press Return).
2. Clone the repository and enter the folder:
   ```bash
   git clone https://github.com/MetriSomesh/pulsedesk-workspace.git
   cd pulsedesk-workspace
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the local dev server:
   ```bash
   npm run dev
   ```
5. Open **`http://localhost:5175`** in **Safari** or **Chrome**.

---

### Windows (Windows 10 / 11)

1. Open **PowerShell** or **Windows Terminal**.
2. Clone the repository and enter the folder:
   ```powershell
   git clone https://github.com/MetriSomesh/pulsedesk-workspace.git
   cd pulsedesk-workspace
   ```
3. Install dependencies:
   ```powershell
   npm install
   ```
4. Start the local dev server:
   ```powershell
   npm run dev
   ```
5. Open **`http://localhost:5175`** in **Chrome**, **Edge**, or **Firefox**.

---

### Production Build, Preview &amp; Tests

```bash
# Typecheck + deterministic Markdown/streak/analytics sanity tests
npm run typecheck
npm test

# Build optimized static production bundle into dist/
npm run build

# Serve the production build locally
npm run preview
```

---

## Keyboard Shortcuts &amp; Tips

| Action | macOS | Windows |
| --- | --- | --- |
| Open Command Palette | `⌘K` | `Ctrl+K` |
| Move Kanban card | Drag &amp; drop or `←` / `→` buttons | Drag &amp; drop or `←` / `→` buttons |
| Toggle Markdown checklist | Click checkbox in Preview | Click checkbox in Preview |
| Export / Import workspace backup | Bottom-left sidebar icons (`.json`) | Bottom-left sidebar icons (`.json`) |
| Light / Dark Theme | Bottom-left sidebar toggle | Bottom-left sidebar toggle |

> **Safari / macOS audio note:** Browsers unlock Web Audio on first user interaction—click **Start Focus** or pick an ambient sound chip to enable chimes and focus noise.

---

## License

Built by [@MetriSomesh](https://github.com/MetriSomesh). Open for personal use, exploration, and remixing.
