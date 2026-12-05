import type { InfiniteData } from '@tanstack/react-query';
import type { ConversationId, ConversationPage, ConversationResponse } from '@/api/types';

/** One fetched page of the conversation list, in the shape the screen uses. */
export interface ConversationsPage {
  items: ConversationResponse[];
  page: number;
  hasMore: boolean;
}

export type ConversationPages = InfiniteData<ConversationsPage, number>;

export const CONVERSATIONS_PAGE_SIZE = 20;

/**
 * Reads `GET /ai/conversations`. The backend returns Spring's `Page<ConversationResponse>`, which
 * can be written two ways (see `ConversationPage`); a bare array is accepted too. Whether another
 * page exists comes from the page itself when it says, and from "this page was full" when it does not.
 */
export function readConversationPage(
  raw: ConversationPage | ConversationResponse[] | null | undefined,
  page: number,
  size: number = CONVERSATIONS_PAGE_SIZE,
): ConversationsPage {
  const content = Array.isArray(raw) ? raw : Array.isArray(raw?.content) ? raw.content : [];
  const items = content.filter((item): item is ConversationResponse => !!item && typeof item.conversationId === 'number');

  let hasMore = content.length >= size;
  if (raw && !Array.isArray(raw)) {
    const totalPages = raw.totalPages ?? raw.page?.totalPages;
    if (typeof raw.last === 'boolean') hasMore = !raw.last;
    else if (typeof totalPages === 'number') hasMore = page + 1 < totalPages;
  }
  return { items, page, hasMore: hasMore && content.length > 0 };
}

/** Every conversation across the fetched pages, newest first, with repeats dropped (a conversation that moved up while later pages loaded). */
export function flattenConversations(data: ConversationPages | undefined): ConversationResponse[] {
  const seen = new Set<ConversationId>();
  const all: ConversationResponse[] = [];
  for (const page of data?.pages ?? []) {
    for (const item of page.items) {
      if (seen.has(item.conversationId)) continue;
      seen.add(item.conversationId);
      all.push(item);
    }
  }
  return all;
}

/** The cached pages with one conversation changed (`update` returns it) or removed (`update` returns null). */
export function updateConversationPages(
  data: ConversationPages | undefined,
  conversationId: ConversationId,
  update: (conversation: ConversationResponse) => ConversationResponse | null,
): ConversationPages | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.flatMap((item) => {
        if (item.conversationId !== conversationId) return [item];
        const next = update(item);
        return next ? [next] : [];
      }),
    })),
  };
}
