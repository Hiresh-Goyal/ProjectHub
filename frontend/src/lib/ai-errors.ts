import { isApiError } from '@/api/errors';

/**
 * What a failed question means for the person, in words. The backend answers a chat turn with an
 * error for very different reasons: the model said something the server could not use (502), the
 * saved conversation was deleted (404), the question was not accepted (400), or the usual
 * connection troubles. Each needs its own advice, and none should read like a crash.
 */
export interface ChatFailure {
  title: string;
  message: string;
  /** Sending the same question again may well work. */
  canRetry: boolean;
  /** The question itself has to change before it can be sent. */
  needsEdit: boolean;
  /** The conversation it belonged to no longer exists; the question has to start a new one. */
  conversationGone: boolean;
}

const FAILURE_BASE = { canRetry: true, needsEdit: false, conversationGone: false } as const;

/** The model reached for a project or task that is gone or not the person's to see (it is not a sign-out). */
function assistantMissedSomething(): ChatFailure {
  return {
    ...FAILURE_BASE,
    needsEdit: true,
    title: 'The assistant couldn’t get what it needed',
    message: 'It looked for a project or task that was removed or that you can’t see. Pick the project from the list, or reword the question.',
  };
}

export function describeChatFailure(error: unknown, context: { hadConversation: boolean }): ChatFailure {
  if (!isApiError(error)) {
    return { ...FAILURE_BASE, title: 'Something went wrong', message: 'The assistant could not answer. Try again in a moment.' };
  }

  switch (error.kind) {
    case 'network':
      return {
        ...FAILURE_BASE,
        title: 'Can’t reach the server',
        message: 'Your question may not have gone through. Check your connection and try again.',
      };
    case 'timeout':
      return {
        ...FAILURE_BASE,
        title: 'The assistant is taking too long',
        message: 'No answer came back in time. It may still finish, so look in your conversations before asking again.',
      };
    case 'unauthorized':
      return { ...FAILURE_BASE, canRetry: false, title: 'Your session has ended', message: 'Sign in again to keep chatting.' };
    case 'config':
      return { ...FAILURE_BASE, canRetry: false, title: 'The app isn’t configured', message: error.message };
    case 'bad-request':
      return {
        ...FAILURE_BASE,
        canRetry: false,
        needsEdit: true,
        title: 'The assistant didn’t accept that question',
        // The backend's own wording ("Your prompt cannot exceed 4000 char") is short and useful here.
        message: error.message.length <= 160 ? error.message : 'Shorten or reword the question and send it again.',
      };
    case 'not-found':
      if (context.hadConversation) {
        return {
          ...FAILURE_BASE,
          canRetry: false,
          conversationGone: true,
          title: 'This conversation no longer exists',
          message: 'It was deleted. Your question is still in the box, so send it to start a new conversation.',
        };
      }
      // A question that started a new conversation but still got a 404 is the assistant's own mistake.
      return assistantMissedSomething();
    case 'forbidden':
      return assistantMissedSomething();
    case 'server':
      if (error.status === 502) {
        return {
          ...FAILURE_BASE,
          needsEdit: true,
          title: 'The assistant couldn’t answer that',
          message: 'It replied in a way the server couldn’t use. Trying again usually works, or reword the question.',
        };
      }
      return {
        ...FAILURE_BASE,
        title: 'The assistant is unavailable',
        message: 'The server ran into a problem while answering. Try again in a moment.',
      };
    default:
      return { ...FAILURE_BASE, title: 'Something went wrong', message: 'The assistant could not answer. Try again in a moment.' };
  }
}

/** What a failed "add this suggestion" means. Mirrors the backend's reasons in plain words. */
export interface AcceptFailure {
  message: string;
  /** Trying again could work (a connection or server problem, not a refusal). */
  canRetry: boolean;
  /** The suggestion can no longer be added from the saved reply, only through the task form. */
  useForm: boolean;
}

export function describeAcceptFailure(error: unknown): AcceptFailure {
  if (!isApiError(error)) return { message: 'Could not add the task. Try again.', canRetry: true, useForm: false };
  switch (error.kind) {
    case 'network':
    case 'timeout':
      return { message: `${error.message} Nothing was added unless it shows below.`, canRetry: true, useForm: false };
    case 'unauthorized':
      return { message: 'Your session has ended. Sign in again to continue.', canRetry: false, useForm: false };
    case 'forbidden':
      return { message: 'Only the project’s owner or its company admin can add tasks to it.', canRetry: false, useForm: false };
    case 'not-found':
      return { message: 'This reply or its project no longer exists, so the suggestion can’t be added from here.', canRetry: false, useForm: true };
    case 'bad-request':
      // "The structured data belongs to an older schema version" is the one a person can actually meet.
      return /older schema/i.test(error.message)
        ? { message: 'This reply was saved by an older version of the assistant, so it can’t be added in one click. Use Review first instead.', canRetry: false, useForm: true }
        : { message: error.message, canRetry: false, useForm: true };
    case 'server':
      return { message: 'The server ran into a problem. Try again in a moment.', canRetry: true, useForm: false };
    default:
      return { message: error.message, canRetry: false, useForm: false };
  }
}
