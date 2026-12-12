import { useEffect, useState } from 'react';
import type { MessageId, ProjectId, TaskResponse } from '@/api/types';
import { useAcceptProposal, useAcceptingProposalIds } from '@/hooks/use-assistant';
import { describeAcceptFailure, type AcceptFailure } from '@/lib/ai-errors';
import type { Lens } from '@/lib/ai-lens';
import { prefillFor, proposalKey, type TaskPrefill } from '@/lib/ai-proposals';
import type { AssistantThreadMessage, ProposalItem } from '@/lib/ai-types';

/** The id of the button that opens a task on the assistant's board, so focus can be put on it. */
export const boardTaskDomId = (taskId: number) => `board-task-${taskId}`;

export interface ProposalActions {
  /** The person may add suggestions with one click (they manage the project the answer is about). */
  oneClick: boolean;
  /** A suggestion can at least be reviewed in the task form. */
  canReview: boolean;
  /** Some suggestion is being added right now. */
  busy: boolean;
  isAdding: (item: ProposalItem) => boolean;
  failureOf: (item: ProposalItem) => AcceptFailure | undefined;
  /** `viaKeyboard`: the add was started with the keyboard, so focus is kept on the board afterwards. */
  add: (item: ProposalItem, viaKeyboard: boolean) => void;
  addAll: (viaKeyboard: boolean) => void;
  review: (item: ProposalItem) => void;
}

interface Options {
  /** The answer that is on the board. */
  message: AssistantThreadMessage | null;
  lens: Lens | null;
  /** The person may add tasks to the project the answer is about. */
  canAdd: boolean;
  /** There is a project they may add tasks to, so the task form has somewhere to put a reviewed suggestion. */
  canReview: boolean;
  /** Opens the task form with the suggestion filled in. `projectId` is set only when the person may add to it. */
  onReview: (prefill: TaskPrefill, projectId: ProjectId | undefined) => void;
  /** Called once the backend has made the task, so the screen's copy of the answer can say so. */
  onAccepted: (messageId: MessageId, proposalId: string, task: TaskResponse) => void;
}

/** Adding, adding all and reviewing the suggestions of the answer that is on the board. */
export function useProposalActions({ message, lens, canAdd, canReview, onReview, onAccepted }: Options): ProposalActions {
  const accept = useAcceptProposal();
  const accepting = useAcceptingProposalIds();
  const [failures, setFailures] = useState<Record<string, AcceptFailure>>({});
  const [refocus, setRefocus] = useState<TaskResponse['id'] | null>(null);

  const oneClick = canAdd && message !== null && message.projectId !== null;
  const keyOf = (item: ProposalItem) => proposalKey(String(message?.source.messageId ?? ''), item.proposalId);
  const isAdding = (item: ProposalItem) => accepting.has(keyOf(item));
  const busy = lens !== null && lens.suggestions.some(({ item }) => isAdding(item));

  // A suggestion that was added turns into its task, and its own buttons go away, which would drop the
  // keyboard onto the page body. When the add came from the keyboard and focus has nowhere else to be,
  // it goes to the task that took the suggestion's place.
  useEffect(() => {
    if (refocus === null) return;
    const active = document.activeElement;
    const lost = !active || active === document.body || active.closest('[data-suggested]') !== null;
    if (lost) document.getElementById(boardTaskDomId(refocus))?.focus();
  }, [refocus]);

  async function addOne(item: ProposalItem): Promise<TaskResponse | null> {
    if (!message) return null;
    const key = keyOf(item);
    setFailures(({ [key]: _removed, ...rest }) => rest);
    try {
      const result = await accept.mutateAsync({
        conversationId: message.source.conversationId,
        messageId: message.source.messageId,
        proposalId: item.proposalId,
        title: item.title,
        projectId: message.projectId,
      });
      onAccepted(message.source.messageId, item.proposalId, result.response);
      return result.response;
    } catch (error) {
      setFailures((current) => ({ ...current, [key]: describeAcceptFailure(error) }));
      return null;
    }
  }

  return {
    oneClick,
    canReview,
    busy,
    isAdding,
    failureOf: (item) => failures[keyOf(item)],
    add: (item, viaKeyboard) => {
      void addOne(item).then((task) => {
        if (task && viaKeyboard) setRefocus(task.id);
      });
    },
    addAll: (viaKeyboard) => {
      if (!lens) return;
      const open = lens.suggestions.filter((s) => s.outcome.kind === 'open').map((s) => s.item);
      void (async () => {
        let first: TaskResponse | null = null;
        // One after another, in the order shown, and stop at the first refusal: the rest would be refused for the same reason.
        for (const item of open) {
          const made = await addOne(item);
          if (!made) break;
          first ??= made;
        }
        if (first && viaKeyboard) setRefocus(first.id);
      })();
    },
    review: (item) => onReview(prefillFor(item), oneClick && message ? (message.projectId ?? undefined) : undefined),
  };
}
