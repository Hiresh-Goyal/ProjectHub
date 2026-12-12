import { useImperativeHandle, useLayoutEffect, useRef, type KeyboardEvent, type Ref } from 'react';
import { ArrowUp, FolderKanban } from 'lucide-react';
import { asProjectId, type ProjectResponse } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { maxTextLength, projectPhrase } from '@/lib/ai-context';
import type { ProjectRef } from '@/lib/ai-types';
import { cn } from '@/lib/utils';

const NO_PROJECT = 'none';

/** What the screen can ask the composer to do. */
export interface ComposerHandle {
  focus: () => void;
}

interface ComposerProps {
  value: string;
  onValueChange: (value: string) => void;
  project: ProjectRef | null;
  onProjectChange: (project: ProjectRef | null) => void;
  projects: readonly ProjectResponse[];
  /** A question is being answered (here or in another conversation). Sending waits for it. */
  busy: boolean;
  /** Why sending is paused, shown as the placeholder while busy. */
  busyNote?: string;
  onSend: () => void;
  ref?: Ref<ComposerHandle>;
}

export function Composer({ value, onValueChange, project, onProjectChange, projects, busy, busyNote, onSend, ref }: ComposerProps) {
  const innerRef = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(ref, () => ({ focus: () => innerRef.current?.focus() }), []);
  const limit = maxTextLength(project);
  const length = value.trim().length;
  const over = length - limit;
  const empty = length === 0;
  const showCount = length >= limit * 0.85;

  // Grow with the text, up to a cap; beyond it the box scrolls.
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [value]);

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (!busy && !empty && over <= 0) onSend();
  }

  const sortedProjects = [...projects].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  const knownProject = project !== null && projects.some((p) => p.id === project.id);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy && !empty && over <= 0) onSend();
      }}
      className="rounded-2xl border bg-card p-2 shadow-pop transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/20"
    >
      <label htmlFor="assistant-message" className="sr-only">
        Message the assistant
      </label>
      <textarea
        id="assistant-message"
        ref={innerRef}
        rows={1}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={busy && busyNote ? busyNote : project ? `Ask about ${projectPhrase(project.name)}…` : 'Ask about your projects and tasks…'}
        aria-describedby="assistant-message-help"
        aria-invalid={over > 0 ? true : undefined}
        className="block max-h-56 min-h-11 w-full resize-none bg-transparent px-3 py-2.5 text-[15px] leading-relaxed text-foreground outline-none placeholder:text-subtle"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
        <Select
          value={knownProject ? String(project!.id) : NO_PROJECT}
          onValueChange={(next) => {
            const found = next === NO_PROJECT ? undefined : projects.find((p) => String(p.id) === next);
            onProjectChange(found ? { id: asProjectId(found.id), name: found.name } : null);
          }}
        >
          <SelectTrigger
            aria-label="Choose a project for this question"
            className="h-8 w-auto max-w-[min(18rem,60vw)] gap-2 border-transparent bg-muted px-2.5 text-[13px] font-medium hover:border-input"
          >
            <FolderKanban className="size-3.5 shrink-0 text-subtle" aria-hidden />
            <SelectValue>
              <span data-select-text title={knownProject ? project!.name : undefined} className="min-w-0">
                {knownProject ? `Project: ${project!.name}` : 'Any project'}
              </span>
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_PROJECT}>Any project</SelectItem>
            {sortedProjects.map((p) => (
              <SelectItem key={p.id} value={String(p.id)}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-3">
          <p id="assistant-message-help" className={cn('text-xs tabular', over > 0 ? 'font-semibold text-destructive' : 'text-subtle', !showCount && over <= 0 && 'sr-only')}>
            {over > 0 ? `${over} ${over === 1 ? 'character' : 'characters'} too long` : `${length} / ${limit}`}
            <span className="sr-only">. Press Enter to send, Shift and Enter for a new line.</span>
          </p>
          <Button type="submit" size="icon" aria-label="Send" loading={busy} disabled={empty || over > 0} className="size-9 rounded-xl">
            {!busy && <ArrowUp aria-hidden />}
          </Button>
        </div>
      </div>
    </form>
  );
}
