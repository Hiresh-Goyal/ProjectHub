/**
 * The script for the scroll-built assistant demo. Every number is a point along the section's scroll (0 is the moment the
 * stage pins, 1 the moment it lets go), so one place decides what happens when.
 */
export const QUESTION = 'What should I work on next, and what is missing?';

type Span = readonly [number, number];

export const T = {
  /** The question is typed into the composer. */
  type: [0.02, 0.2] as Span,
  /** It is sent: the composer clears and the question appears in the thread. */
  send: [0.21, 0.25] as Span,
  intro: [0.27, 0.31] as Span,
  /** The three recommended tasks, one after another. The board marks each as it appears. */
  rec: [
    [0.31, 0.35],
    [0.36, 0.4],
    [0.41, 0.45],
  ] as readonly Span[],
  /** "I also have 2 new tasks…" and the heading above the suggestions. */
  gaps: [0.5, 0.54] as Span,
  /** The two suggestions, which also appear as dashed cards on the board. */
  sug: [
    [0.54, 0.58],
    [0.58, 0.62],
  ] as readonly Span[],
  assistant: { in: [0.29, 0.31] as Span, out: [0.63, 0.67] as Span },
  you: { in: [0.64, 0.67] as Span, out: [0.82, 0.88] as Span },
  /** The cursor presses "Add all 2". */
  press: [0.75, 0.775] as Span,
  /** Each suggestion turns into a real task, in the order shown. */
  added: [
    [0.775, 0.81],
    [0.81, 0.845],
  ] as readonly Span[],
  toast: [0.86, 0.9] as Span,
  /** Where the second and third step of the list on the left take over. */
  steps: [0.27, 0.64] as Span,
} as const;

export interface DemoSuggestion {
  title: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  /** Days from today, or null for no due date. */
  dueIn: number | null;
}

/** The suggestions the demo adds. The first is the same one the hero's board suggests. */
export const DEMO_SUGGESTIONS: readonly [DemoSuggestion, DemoSuggestion] = [
  { title: 'Write a launch checklist', priority: 'HIGH', dueIn: 3 },
  { title: 'Schedule a design review', priority: 'LOW', dueIn: null },
];

export const DEMO_STEPS = [
  { title: 'Ask', body: 'Ask about one project or all of them, in your own words.' },
  { title: 'Review', body: 'The assistant answers with the tasks to look at first and the reason for each. It also suggests tasks you do not have yet.' },
  {
    title: 'Add',
    body: 'Project owners and admins can add a suggestion in one click, or add them all. You can also open one in the normal task form to review it first.',
  },
] as const;
