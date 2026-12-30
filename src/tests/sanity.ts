import { computeNoteStats, renderMarkdown, toggleMarkdownCheckbox } from '../core/markdown.ts';
import { computeFocusAnalytics, computeHabitStreak, parseWorkspaceJson } from '../core/store.ts';
import { addDays, toDateKey } from '../core/types.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

// 1. Markdown renderer safety (XSS escaped) & rich blocks
const md = `# Hello\n\n**Bold** and \`<script>alert(1)</script>\`\n\n- [ ] Task one\n- [x] Task two\n\n<img src=x onerror=alert(1)>`;
const html = renderMarkdown(md);
assert(html.includes('<h1>Hello</h1>'), 'Heading should render');
assert(html.includes('<strong>Bold</strong>'), 'Bold should render');
assert(!html.includes('<script>'), 'Script tag must be escaped');
assert(!html.includes('<img'), 'Raw HTML img must be escaped');
assert(html.includes('data-md-check="0"') && html.includes('checked'), 'Checkboxes must render');

// 2. Toggle interactive checkbox in raw Markdown
const toggled = toggleMarkdownCheckbox(md, 0);
assert(toggled.includes('- [x] Task one'), 'First checkbox should toggle to checked');

// 3. Note stats
const stats = computeNoteStats('one two three four five');
assert(stats.words === 5 && stats.readMin === 1, 'Word count should match');

// 4. Habit streak calculator
const today = toDateKey();
const dates = [addDays(today, -4), addDays(today, -3), addDays(today, -1), today];
const streak = computeHabitStreak(dates, today);
assert(streak.current === 2 && streak.best === 2, `Expected streak 2/2, got ${streak.current}/${streak.best}`);

// 5. Focus analytics summary
const summary = computeFocusAnalytics(
  [
    { id: '1', date: today, timestamp: 1, durationMin: 25, phase: 'focus', taskId: null, category: 'Engineering' },
    { id: '2', date: addDays(today, -1), timestamp: 2, durationMin: 50, phase: 'focus', taskId: null, category: 'Design' },
    { id: '3', date: today, timestamp: 3, durationMin: 5, phase: 'short', taskId: null, category: 'Break' },
  ],
  today
);
assert(summary.todayMin === 25, 'Today focus should exclude short break');
assert(summary.weekMin === 75 && summary.focusStreak === 2, 'Week focus & streak should match');
assert(summary.heatmap.length === 84, 'Heatmap should cover 84 days');

// 6. Workspace JSON backup parsing validation
assert(parseWorkspaceJson('invalid json') === null, 'Invalid JSON must return null');
const valid = parseWorkspaceJson(JSON.stringify({ version: 1, tasks: [], notes: [] }));
assert(valid !== null && valid.theme === 'light', 'Valid JSON must parse cleanly');

console.log(
  `PASS — markdown(xss-safe + interactive checklists), streak=${streak.current}d, ` +
  `analytics(today=${summary.todayMin}m, week=${summary.weekMin}m, heatmap=${summary.heatmap.length}d)`
);
