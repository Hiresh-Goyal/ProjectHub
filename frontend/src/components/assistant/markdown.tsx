import { Fragment, memo, type ReactNode } from 'react';
import { parseBlocks, type Block, type Inline } from '@/lib/markdown';
import { cn } from '@/lib/utils';

/**
 * Draws the assistant's Markdown. The text is read into a tree by `lib/markdown.ts` and drawn as
 * plain React elements, so nothing in an answer can become live markup. Links open in a new tab
 * and never pass the page along (`noopener noreferrer`).
 */

function renderInline(nodes: Inline[]): ReactNode[] {
  return nodes.map((node, index) => {
    switch (node.type) {
      case 'text':
        return <Fragment key={index}>{node.text}</Fragment>;
      case 'br':
        return <br key={index} />;
      case 'code':
        return (
          <code key={index} className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground">
            {node.text}
          </code>
        );
      case 'strong':
        return (
          <strong key={index} className="font-semibold text-foreground">
            {renderInline(node.children)}
          </strong>
        );
      case 'em':
        return <em key={index}>{renderInline(node.children)}</em>;
      case 'del':
        return <del key={index}>{renderInline(node.children)}</del>;
      case 'link':
        return (
          <a
            key={index}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-sm font-medium text-primary-ink underline decoration-primary/40 underline-offset-2 hover:decoration-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {renderInline(node.children)}
          </a>
        );
    }
  });
}

const ALIGN = { left: 'text-left', center: 'text-center', right: 'text-right' } as const;

function renderBlocks(blocks: Block[], tight = false): ReactNode[] {
  return blocks.map((block, index) => {
    switch (block.type) {
      case 'p':
        return tight ? (
          <Fragment key={index}>{renderInline(block.children)}</Fragment>
        ) : (
          <p key={index}>{renderInline(block.children)}</p>
        );
      case 'heading':
        // A heading inside an answer is styled emphasis, not page structure: the page already has its own outline.
        return (
          <p key={index} className={cn('font-display font-semibold text-foreground', block.level <= 2 ? 'text-base' : 'text-[0.95em]')}>
            {renderInline(block.children)}
          </p>
        );
      case 'code':
        return (
          <pre key={index} className="overflow-x-auto rounded-lg border bg-muted/60 p-3 font-mono text-[0.8rem] leading-relaxed">
            <code>{block.text}</code>
          </pre>
        );
      case 'quote':
        return (
          <blockquote key={index} className="grid gap-2 border-l-2 border-border pl-3 text-muted-foreground">
            {renderBlocks(block.children)}
          </blockquote>
        );
      case 'hr':
        return <hr key={index} className="border-border" />;
      case 'list': {
        const List = block.ordered ? 'ol' : 'ul';
        return (
          <List
            key={index}
            {...(block.ordered && block.start !== 1 ? { start: block.start } : {})}
            className={cn('grid gap-1.5 pl-5', block.ordered ? 'list-decimal' : 'list-disc', 'marker:text-subtle')}
          >
            {block.items.map((item, itemIndex) => {
              const [first, ...rest] = item;
              return (
                <li key={itemIndex} className="pl-1">
                  {first?.type === 'p' ? renderBlocks([first], true) : first ? renderBlocks([first]) : null}
                  {rest.length > 0 && <div className="mt-1.5 grid gap-1.5">{renderBlocks(rest)}</div>}
                </li>
              );
            })}
          </List>
        );
      }
      case 'table':
        return (
          <div key={index} className="overflow-x-auto rounded-lg border">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-muted/60">
                <tr>
                  {block.header.map((cell, cellIndex) => (
                    <th key={cellIndex} scope="col" className={cn('px-3 py-2 font-semibold', ALIGN[block.align[cellIndex] ?? 'left'])}>
                      {renderInline(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIndex) => (
                  <tr key={rowIndex} className="border-t">
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex} className={cn('px-3 py-2 align-top', ALIGN[block.align[cellIndex] ?? 'left'])}>
                        {renderInline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  });
}

export const Markdown = memo(function Markdown({ text, className }: { text: string; className?: string }) {
  const blocks = parseBlocks(text);
  return <div className={cn('grid gap-3 break-words leading-relaxed [overflow-wrap:anywhere]', className)}>{renderBlocks(blocks)}</div>;
});
