/**
 * A small, safe Markdown reader for the assistant's answers.
 *
 * It turns text into a tree of plain objects; the screen then draws that tree as React elements. No
 * HTML is ever produced from the text, so an answer cannot inject markup or script. Only the parts of
 * Markdown that chat answers use are understood: paragraphs, headings, bold, italic, strikethrough,
 * inline code, fenced code, links, quotes, bullet and numbered lists (nested), rules and simple tables.
 */

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'br' }
  | { type: 'code'; text: string }
  | { type: 'strong'; children: Inline[] }
  | { type: 'em'; children: Inline[] }
  | { type: 'del'; children: Inline[] }
  | { type: 'link'; href: string; children: Inline[] };

export type Align = 'left' | 'center' | 'right' | null;

export type Block =
  | { type: 'p'; children: Inline[] }
  | { type: 'heading'; level: number; children: Inline[] }
  | { type: 'code'; lang: string | null; text: string }
  | { type: 'quote'; children: Block[] }
  | { type: 'list'; ordered: boolean; start: number; items: Block[][] }
  | { type: 'hr' }
  | { type: 'table'; align: Align[]; header: Inline[][]; rows: Inline[][][] };

/** Links open only when they are web or mail addresses. Anything else (javascript:, data:, ...) is shown as plain text. */
export function safeHref(href: string): string | null {
  const trimmed = href.trim();
  return /^(https?:\/\/|mailto:)[^\s]+$/i.test(trimmed) ? trimmed : null;
}

/* ---------------------------------------------------------------------------------------------
 * Inline
 * ------------------------------------------------------------------------------------------- */

const INLINE = new RegExp(
  [
    '(`+)([\\s\\S]*?[^`])\\1(?!`)', // 1,2: code span
    '\\[([^\\]\\n]+)\\]\\(((?:[^()\\s]|\\([^()\\s]*\\))+)(?:\\s+"[^"]*")?\\)', // 3,4: [text](url), one level of () allowed in the url
    '\\*\\*(?=\\S)([\\s\\S]*?\\S)\\*\\*(?!\\*)', // 5: bold
    '(?<![A-Za-z0-9_])__(?=\\S)([\\s\\S]*?\\S)__(?![A-Za-z0-9_])', // 6: bold (not inside a word: snake__case__name stays as typed)
    '~~(?=\\S)([\\s\\S]*?\\S)~~(?!~)', // 7: strikethrough
    '\\*([^\\s*](?:[^*\\n]*?[^\\s*])?)\\*', // 8: italic
    '(?<![A-Za-z0-9_])_([^\\s_](?:[^_\\n]*?[^\\s_])?)_(?![A-Za-z0-9_])', // 9: italic
    '(https?:\\/\\/[^\\s<>]+)', // 10: bare link
  ].join('|'),
);

const TRAILING_PUNCTUATION = /[.,;:!?)\]'"]+$/;

function pushText(into: Inline[], text: string) {
  if (!text) return;
  const lines = text.split('\n');
  lines.forEach((line, index) => {
    if (index > 0) into.push({ type: 'br' });
    if (line) into.push({ type: 'text', text: line });
  });
}

export function parseInline(source: string): Inline[] {
  const out: Inline[] = [];
  let rest = source;
  while (rest) {
    const match = INLINE.exec(rest);
    if (!match) {
      pushText(out, rest);
      break;
    }
    pushText(out, rest.slice(0, match.index));
    const consumed = match[0].length;

    if (match[2] !== undefined) {
      out.push({ type: 'code', text: match[2].replace(/^ (.*) $/s, '$1') });
    } else if (match[3] !== undefined && match[4] !== undefined) {
      const href = safeHref(match[4]);
      if (href) out.push({ type: 'link', href, children: parseInline(match[3]) });
      else out.push(...parseInline(match[3]));
    } else if (match[5] !== undefined) {
      out.push({ type: 'strong', children: parseInline(match[5]) });
    } else if (match[6] !== undefined) {
      out.push({ type: 'strong', children: parseInline(match[6]) });
    } else if (match[7] !== undefined) {
      out.push({ type: 'del', children: parseInline(match[7]) });
    } else if (match[8] !== undefined) {
      out.push({ type: 'em', children: parseInline(match[8]) });
    } else if (match[9] !== undefined) {
      out.push({ type: 'em', children: parseInline(match[9]) });
    } else if (match[10] !== undefined) {
      const trailing = TRAILING_PUNCTUATION.exec(match[10])?.[0] ?? '';
      const url = trailing ? match[10].slice(0, -trailing.length) : match[10];
      // Only the address itself is consumed; trailing punctuation stays behind as text.
      const href = safeHref(url);
      if (href) out.push({ type: 'link', href, children: [{ type: 'text', text: url }] });
      else pushText(out, url);
      rest = rest.slice(match.index + url.length);
      continue;
    }
    rest = rest.slice(match.index + consumed);
  }
  return out;
}

/* ---------------------------------------------------------------------------------------------
 * Blocks
 * ------------------------------------------------------------------------------------------- */

const FENCE = /^\s{0,3}(`{3,}|~{3,})\s*([\w+#.-]*)\s*$/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
const RULE = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^\s{0,3}>/;
const LIST_ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const TABLE_RULE = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$/;

const indentOf = (line: string) => /^\s*/.exec(line)![0].replace(/\t/g, '    ').length;

function startsBlock(line: string, next: string | undefined): boolean {
  return (
    FENCE.test(line) ||
    HEADING.test(line) ||
    RULE.test(line) ||
    QUOTE.test(line) ||
    LIST_ITEM.test(line) ||
    (line.includes('|') && next !== undefined && TABLE_RULE.test(next))
  );
}

function splitRow(line: string): string[] {
  const cells = line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, '|'));
  return cells;
}

function alignOf(cell: string): Align {
  const left = cell.startsWith(':');
  const right = cell.endsWith(':');
  if (left && right) return 'center';
  if (right) return 'right';
  if (left) return 'left';
  return null;
}

function parseList(lines: string[], start: number): { block: Block; next: number } {
  const first = LIST_ITEM.exec(lines[start]!)!;
  const base = indentOf(lines[start]!);
  const ordered = /\d/.test(first[2]!);
  const startNumber = ordered ? Number.parseInt(first[2]!, 10) : 1;
  const items: Block[][] = [];
  let i = start;

  while (i < lines.length) {
    const marker = LIST_ITEM.exec(lines[i]!);
    if (!marker || indentOf(lines[i]!) > base + 1 || /\d/.test(marker[2]!) !== ordered) break;

    const body: string[] = [marker[3]!];
    let j = i + 1;
    while (j < lines.length) {
      const line = lines[j]!;
      if (!line.trim()) {
        // A blank line keeps the list going only if what follows is indented under this item or is the next item.
        let k = j + 1;
        while (k < lines.length && !lines[k]!.trim()) k++;
        if (k >= lines.length) {
          j = k;
          break;
        }
        const nextMarker = LIST_ITEM.exec(lines[k]!);
        const nextIndent = indentOf(lines[k]!);
        if (nextIndent > base + 1 || (nextMarker && nextIndent <= base + 1 && /\d/.test(nextMarker[2]!) === ordered)) {
          body.push('');
          j++;
          continue;
        }
        break;
      }
      const marked = LIST_ITEM.exec(line);
      if (indentOf(line) <= base + 1 && marked) break;
      body.push(line);
      j++;
    }

    // Everything after the first line is indented under the marker: take that indent off and read it as blocks.
    const rest = body.slice(1).filter((l) => l.trim());
    const cut = rest.length ? Math.min(...rest.map(indentOf)) : 0;
    const dedented = body.map((l, index) => (index === 0 ? l : l.slice(Math.min(cut, indentOf(l)))));
    items.push(parseBlocks(dedented.join('\n')));
    i = j;
  }
  return { block: { type: 'list', ordered, start: startNumber, items }, next: i };
}

function parseLines(lines: string[]): Block[] {
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) {
      i++;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const marker = fence[1]!;
      const closing = new RegExp(`^\\s{0,3}${marker[0] === '`' ? '`' : '~'}{${marker.length},}\\s*$`);
      const body: string[] = [];
      i++;
      while (i < lines.length && !closing.test(lines[i]!)) body.push(lines[i++]!);
      i++; // the closing fence; an unclosed block simply runs to the end
      blocks.push({ type: 'code', lang: fence[2] || null, text: body.join('\n') });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1]!.length, children: parseInline(heading[2]!) });
      i++;
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    if (QUOTE.test(line)) {
      const inner: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i]!)) inner.push(lines[i++]!.replace(/^\s{0,3}>\s?/, ''));
      blocks.push({ type: 'quote', children: parseLines(inner) });
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && TABLE_RULE.test(lines[i + 1]!)) {
      const header = splitRow(line);
      const align = splitRow(lines[i + 1]!).map(alignOf);
      const rows: Inline[][][] = [];
      i += 2;
      while (i < lines.length && lines[i]!.trim() && lines[i]!.includes('|')) {
        const cells = splitRow(lines[i++]!);
        rows.push(header.map((_, index) => parseInline(cells[index] ?? '')));
      }
      blocks.push({ type: 'table', align: header.map((_, index) => align[index] ?? null), header: header.map((cell) => parseInline(cell)), rows });
      continue;
    }

    if (LIST_ITEM.test(line)) {
      const { block, next } = parseList(lines, i);
      blocks.push(block);
      i = next;
      continue;
    }

    const paragraph: string[] = [line.trim()];
    i++;
    while (i < lines.length && lines[i]!.trim() && !startsBlock(lines[i]!, lines[i + 1])) paragraph.push(lines[i++]!.trim());
    blocks.push({ type: 'p', children: parseInline(paragraph.join('\n')) });
  }
  return blocks;
}

export function parseBlocks(source: string): Block[] {
  return parseLines(source.replace(/\r\n?/g, '\n').split('\n'));
}
