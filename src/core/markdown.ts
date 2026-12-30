/**
 * Safe, zero-dependency Markdown renderer with XSS escaping, task checkboxes,
 * fenced code blocks, tables, blockquotes, links, headings, and inline formatting.
 */

export function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function safeUrl(url: string): string {
  const trimmed = url.trim();
  if (/^(https?:|mailto:|#)/i.test(trimmed)) return escapeHtml(trimmed);
  return '#';
}

function renderInline(raw: string): string {
  // Stash inline code spans first so markers inside backticks stay literal
  const codeSlots: string[] = [];
  let text = raw.replace(/`([^`\n]+)`/g, (_m, code: string) => {
    const idx = codeSlots.length;
    codeSlots.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  text = escapeHtml(text);

  // Links: [label](url)
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, url: string) => {
    return `<a href="${safeUrl(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });

  // Bold, italic, strikethrough, highlight
  text = text.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
  text = text.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
  text = text.replace(/==([^=\n]+)==/g, '<mark>$1</mark>');
  text = text.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  text = text.replace(/(^|\s)_([^_\n]+)_/g, '$1<em>$2</em>');

  // Restore inline code spans
  text = text.replace(/\u0000CODE(\d+)\u0000/g, (_m, idxStr: string) => codeSlots[Number(idxStr)] ?? '');
  return text;
}

export function renderMarkdown(source: string): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];

  let inCode = false;
  let codeLang = '';
  let codeLines: string[] = [];
  let listType: 'ul' | 'ol' | null = null;
  let inQuote = false;
  let checkboxIndex = 0;

  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };
  const closeQuote = () => {
    if (inQuote) {
      out.push('</blockquote>');
      inQuote = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Fenced code blocks
    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      if (!inCode) {
        closeList();
        closeQuote();
        inCode = true;
        codeLang = fence[1] || 'text';
        codeLines = [];
      } else {
        out.push(
          `<pre class="md-pre" data-lang="${escapeHtml(codeLang)}"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`
        );
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }

    // Blank line
    if (line.trim() === '') {
      closeList();
      closeQuote();
      continue;
    }

    // Horizontal rule
    if (/^(\s*[-*_]\s*){3,}$/.test(line)) {
      closeList();
      closeQuote();
      out.push('<hr />');
      continue;
    }

    // Headings
    const hMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (hMatch) {
      closeList();
      closeQuote();
      const level = hMatch[1].length;
      out.push(`<h${level}>${renderInline(hMatch[2])}</h${level}>`);
      continue;
    }

    // Table detection (header | sep)
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
      closeList();
      closeQuote();
      const splitRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = splitRow(line);
      i += 1; // skip separator
      const rows: string[][] = [];
      while (i + 1 < lines.length && lines[i + 1].includes('|') && lines[i + 1].trim() !== '') {
        i += 1;
        rows.push(splitRow(lines[i]));
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
      out.push(`<div class="md-table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Blockquote
    const qMatch = line.match(/^>\s?(.*)$/);
    if (qMatch) {
      closeList();
      if (!inQuote) {
        out.push('<blockquote>');
        inQuote = true;
      }
      out.push(`<p>${renderInline(qMatch[1])}</p>`);
      continue;
    }
    closeQuote();

    // Task checkbox list item
    const taskMatch = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/);
    if (taskMatch) {
      if (listType !== 'ul') {
        closeList();
        out.push('<ul class="md-checklist">');
        listType = 'ul';
      }
      const checked = taskMatch[1].toLowerCase() === 'x';
      const idx = checkboxIndex++;
      out.push(
        `<li class="md-task${checked ? ' checked' : ''}"><label>` +
          `<input type="checkbox" data-md-check="${idx}"${checked ? ' checked' : ''} />` +
          `<span>${renderInline(taskMatch[2])}</span>` +
        `</label></li>`
      );
      continue;
    }

    // Unordered list
    const ulMatch = line.match(/^\s*[-*+]\s+(.+)$/);
    if (ulMatch) {
      if (listType !== 'ul') {
        closeList();
        out.push('<ul>');
        listType = 'ul';
      }
      out.push(`<li>${renderInline(ulMatch[1])}</li>`);
      continue;
    }

    // Ordered list
    const olMatch = line.match(/^\s*\d+[.)]\s+(.+)$/);
    if (olMatch) {
      if (listType !== 'ol') {
        closeList();
        out.push('<ol>');
        listType = 'ol';
      }
      out.push(`<li>${renderInline(olMatch[1])}</li>`);
      continue;
    }

    closeList();
    out.push(`<p>${renderInline(line)}</p>`);
  }

  if (inCode) {
    out.push(`<pre class="md-pre" data-lang="${escapeHtml(codeLang)}"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }
  closeList();
  closeQuote();
  return out.join('\n');
}

export function toggleMarkdownCheckbox(source: string, targetIndex: number): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  let seen = 0;
  let inCode = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^```/.test(lines[i])) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const m = lines[i].match(/^(\s*[-*]\s+\[)([ xX])(\]\s+.*)$/);
    if (m) {
      if (seen === targetIndex) {
        const nextMark = m[2].toLowerCase() === 'x' ? ' ' : 'x';
        lines[i] = `${m[1]}${nextMark}${m[3]}`;
        break;
      }
      seen++;
    }
  }
  return lines.join('\n');
}

export function computeNoteStats(content: string): { words: number; chars: number; readMin: number } {
  const trimmed = content.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  return {
    words,
    chars: content.length,
    readMin: Math.max(1, Math.ceil(words / 210)),
  };
}
