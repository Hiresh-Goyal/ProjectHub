import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Loader, MessageSquareText, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { errorMessage, isApiError } from '@/api/errors';
import type { ConversationId, ConversationResponse } from '@/api/types';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { ErrorState } from '@/components/feedback/error-state';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { flattenConversations, useConversations, useDeleteConversation, useRenameConversation } from '@/hooks/use-assistant';
import { MAX_TITLE } from '@/lib/ai-context';
import { groupByRecency } from '@/lib/ai-thread';
import { cn } from '@/lib/utils';

interface ConversationListProps {
  activeId: ConversationId | null;
  /** The title a brand-new conversation will get, while its first question is still being answered. */
  pendingTitle: string | null;
  onNew: () => void;
  /** Called after a conversation was deleted, so the screen can leave it if it was open. */
  onDeleted: (id: ConversationId) => void;
  /** Called when a conversation is chosen (used to close the phone drawer). */
  onNavigate?: () => void;
}

export function ConversationList({ activeId, pendingTitle, onNew, onDeleted, onNavigate }: ConversationListProps) {
  const query = useConversations();
  const conversations = flattenConversations(query.data);
  const groups = groupByRecency(conversations);

  const [renamingId, setRenamingId] = useState<ConversationId | null>(null);
  const [deleting, setDeleting] = useState<ConversationResponse | null>(null);
  const remove = useDeleteConversation();

  async function confirmDelete() {
    const target = deleting;
    if (!target) return;
    try {
      await remove.mutateAsync(target.conversationId);
      toast.success('Conversation deleted');
      setDeleting(null);
      onDeleted(target.conversationId);
    } catch (error) {
      if (isApiError(error) && error.kind === 'not-found') {
        // Deleted somewhere else already: the list refreshes and the row goes away.
        toast.info('That conversation was already deleted');
        setDeleting(null);
        onDeleted(target.conversationId);
      } else {
        toast.error('Couldn’t delete the conversation', { description: errorMessage(error) });
        setDeleting(null);
      }
    }
  }

  return (
    <nav aria-label="Conversations" className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 px-1 pb-2">
        <h2 className="font-display text-sm font-semibold">Conversations</h2>
        <Button variant="outline" size="sm" onClick={onNew}>
          <Plus aria-hidden />
          New
          <span className="sr-only"> conversation</span>
        </Button>
      </div>

      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-2">
        {pendingTitle && (
          <div className="mb-1 flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm" aria-busy="true">
            <Loader className="size-3.5 shrink-0 animate-spin text-primary" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{pendingTitle}</span>
            <span className="sr-only">Waiting for the first answer</span>
          </div>
        )}

        {query.isPending && (
          <div className="grid gap-1.5" aria-label="Loading conversations" role="status">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-9 rounded-lg" />
            ))}
          </div>
        )}

        {query.isError && !query.data && <ErrorState compact error={query.error} onRetry={() => void query.refetch()} retrying={query.isRefetching} />}

        {query.data && conversations.length === 0 && !pendingTitle && (
          <div className="flex flex-col items-center gap-2 px-3 py-8 text-center text-sm text-muted-foreground">
            <MessageSquareText className="size-5 text-subtle" aria-hidden />
            <p>No conversations yet. Ask a question and it will be saved here.</p>
          </div>
        )}

        {groups.map((group) => (
          <section key={group.label} aria-label={group.label}>
            <h3 aria-hidden className="px-2 pb-1 pt-3 text-[11px] font-semibold text-subtle">
              {group.label}
            </h3>
            <ul className="grid gap-0.5">
              {group.items.map((conversation) => (
                <ConversationRow
                  key={conversation.conversationId}
                  conversation={conversation}
                  active={conversation.conversationId === activeId}
                  renaming={renamingId === conversation.conversationId}
                  onStartRename={() => setRenamingId(conversation.conversationId)}
                  onStopRename={() => setRenamingId(null)}
                  onAskDelete={() => setDeleting(conversation)}
                  {...(onNavigate ? { onNavigate } : {})}
                />
              ))}
            </ul>
          </section>
        ))}

        {query.hasNextPage && (
          <div className="px-1 pt-3">
            <Button variant="ghost" size="sm" className="w-full" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
              Show older conversations
            </Button>
            {query.isFetchNextPageError && (
              <p role="alert" className="pt-2 text-center text-xs text-destructive">
                Couldn’t load more. Try again.
              </p>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this conversation?"
        description={
          <>
            <p>
              “<span className="font-semibold text-foreground">{deleting?.title}</span>” and all of its messages will be deleted for good.
            </p>
            <p className="mt-2">Tasks that were added from its suggestions stay in your projects.</p>
          </>
        }
        confirmLabel="Delete conversation"
        destructive
        loading={remove.isPending}
        onConfirm={confirmDelete}
      />
    </nav>
  );
}

interface RowProps {
  conversation: ConversationResponse;
  active: boolean;
  renaming: boolean;
  onStartRename: () => void;
  onStopRename: () => void;
  onAskDelete: () => void;
  onNavigate?: () => void;
}

function ConversationRow({ conversation, active, renaming, onStartRename, onStopRename, onAskDelete, onNavigate }: RowProps) {
  const menuRef = useRef<HTMLButtonElement>(null);
  const wasRenaming = useRef(false);

  // When renaming ends, put the keyboard back on this row's menu button.
  useEffect(() => {
    if (wasRenaming.current && !renaming) menuRef.current?.focus();
    wasRenaming.current = renaming;
  }, [renaming]);

  if (renaming) return <RenameRow conversation={conversation} onDone={onStopRename} />;

  return (
    <li className="group relative">
      <Link
        to={`/app/assistant?c=${conversation.conversationId}`}
        aria-current={active ? 'page' : undefined}
        {...(onNavigate ? { onClick: onNavigate } : {})}
        className={cn(
          'flex h-9 items-center rounded-lg py-0 pl-3 pr-10 text-sm transition-colors',
          'hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring',
          active ? 'bg-accent font-semibold text-foreground' : 'text-muted-foreground hover:text-foreground',
        )}
      >
        <span className="min-w-0 truncate">{conversation.title}</span>
      </Link>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={menuRef}
            variant="ghost"
            size="icon-sm"
            aria-label={`Options for “${conversation.title}”`}
            className="absolute right-1 top-0.5 size-8 text-subtle opacity-0 focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100"
          >
            <MoreHorizontal aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onStartRename}>
            <Pencil aria-hidden /> Rename
          </DropdownMenuItem>
          <DropdownMenuItem destructive onSelect={onAskDelete}>
            <Trash2 aria-hidden /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

function RenameRow({ conversation, onDone }: { conversation: ConversationResponse; onDone: () => void }) {
  const rename = useRenameConversation();
  const [value, setValue] = useState(conversation.title);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const trimmed = value.trim();
  const problem = trimmed === '' ? 'Give the conversation a title.' : trimmed.length > MAX_TITLE ? `Use ${MAX_TITLE} characters or fewer.` : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (problem) {
      setError(problem);
      return;
    }
    if (trimmed === conversation.title) {
      onDone();
      return;
    }
    try {
      await rename.mutateAsync({ id: conversation.conversationId, title: trimmed });
      onDone();
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }

  const shown = error ?? (value.length > MAX_TITLE ? problem : null);

  return (
    <li>
      <form onSubmit={(event) => void submit(event)} className="grid gap-1.5 rounded-lg bg-accent p-2" noValidate>
        <Input
          ref={inputRef}
          value={value}
          aria-label="Conversation title"
          aria-invalid={shown ? true : undefined}
          aria-describedby={shown ? `rename-error-${conversation.conversationId}` : undefined}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              onDone();
            }
          }}
          className="h-8"
        />
        {shown && (
          <p id={`rename-error-${conversation.conversationId}`} role="alert" className="text-xs font-medium text-destructive">
            {shown}
          </p>
        )}
        <div className="flex justify-end gap-1.5">
          <Button type="button" variant="ghost" size="sm" onClick={onDone} disabled={rename.isPending}>
            Cancel
          </Button>
          <Button type="submit" size="sm" loading={rename.isPending}>
            Save
          </Button>
        </div>
      </form>
    </li>
  );
}
