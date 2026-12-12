import { asProjectId } from '@/api/types';
import type { ProjectRef } from './ai-types';

/**
 * The backend takes one string per question and has no field for "this is about project 12", yet
 * the model finds projects by name and often guesses wrong. When a question is about a particular
 * project the app therefore appends a short, plain-language note to the end of it:
 *
 *     Break this down into tasks
 *
 *     [Project context: "Website redesign", project ID 12]
 *
 * The model reads it as part of the question. The app strips it again before showing the question,
 * so people only ever see their own words plus a project chip.
 */

/** A project name up to this long is quoted inside a sentence; a longer one would swamp it. */
export const MAX_NAME_IN_SENTENCE = 32;

/**
 * How a project is named inside a sentence the app writes for the person ("Break “Website relaunch” down into tasks").
 * A very long name becomes "this project": the project chip shows the name in full, and the question carries
 * the real name and ID in the note above, so nothing is lost.
 */
export function projectPhrase(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ');
  return clean.length > 0 && clean.length <= MAX_NAME_IN_SENTENCE ? `“${clean}”` : 'this project';
}

/** The backend rejects anything longer (`ChatRequest.message`, `@Size(max = 4000)`). */
export const MAX_MESSAGE = 4000;

/** Conversation titles are capped at this many characters (`RenameConversationRequest`). */
export const MAX_TITLE = 60;

const SUFFIX = /\n\n\[Project context: ("(?:[^"\\]|\\.)*"), project ID (\d+)\]$/;

export function contextSuffix(project: ProjectRef): string {
  return `\n\n[Project context: ${JSON.stringify(project.name)}, project ID ${project.id}]`;
}

/** The full text to send: what the person wrote, plus the project note when there is a project. */
export function composeMessage(text: string, project: ProjectRef | null): string {
  const body = text.trim();
  return project ? body + contextSuffix(project) : body;
}

/** How many characters of their own words a person may type, given the project note that rides along. */
export function maxTextLength(project: ProjectRef | null): number {
  return MAX_MESSAGE - (project ? contextSuffix(project).length : 0);
}

/** Splits a stored question back into the person's words and the project it was about. */
export function stripContextSuffix(content: string): { text: string; project: ProjectRef | null } {
  const match = SUFFIX.exec(content);
  if (!match) return { text: content, project: null };
  let name: string;
  try {
    name = JSON.parse(match[1]!) as string;
  } catch {
    return { text: content, project: null };
  }
  return { text: content.slice(0, match.index), project: { id: asProjectId(Number(match[2])), name } };
}

/**
 * What the backend will call a new conversation, for a first message of `message`.
 * Mirrors `ChatHistoryService.createConversation`: collapse whitespace, and when the result is
 * longer than 60 characters cut it at the last space at or before position 57 and add "...".
 */
export function serverTitleFor(message: string): string {
  const collapsed = message.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= MAX_TITLE) return collapsed;
  let cut = collapsed.lastIndexOf(' ', 57);
  if (cut === -1) cut = 57;
  return collapsed.slice(0, cut).trim() + '...';
}
