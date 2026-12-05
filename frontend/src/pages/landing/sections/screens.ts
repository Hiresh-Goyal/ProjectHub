/** The four real screens the "Inside ProjectHub" section flies through. The pictures are made by `npm run capture:landing`. */
export interface Screen {
  id: 'dashboard' | 'board' | 'assistant' | 'team';
  /** Short name, used on the step buttons. */
  label: string;
  title: string;
  body: string;
  alt: string;
}

export const SCREENS: readonly Screen[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    title: 'Start the day knowing where things stand.',
    body: 'The dashboard totals your projects, open and overdue tasks and how much is done, and lists what is due next.',
    alt: 'The ProjectHub dashboard: totals for projects, open tasks, tasks due this week, overdue tasks and the share completed, with a panel for asking the assistant.',
  },
  {
    id: 'board',
    label: 'Board',
    title: 'Drag a task and it saves.',
    body: 'Every project has a board with To Do, In Progress and Completed. Move a card and the change is saved straight away.',
    alt: 'A project board with tasks in To Do, In Progress and Completed columns.',
  },
  {
    id: 'assistant',
    label: 'Assistant',
    title: 'Ask what to do next.',
    body: 'The assistant answers from your live projects and tasks. It points to the ones to look at first and suggests the ones that are missing.',
    alt: 'The assistant answering a question about a project with a short list of recommended tasks and the reason for each.',
  },
  {
    id: 'team',
    label: 'Team',
    title: 'Everyone gets the right access.',
    body: 'People join with your company’s invitation code. Admins run the company, and each project’s owner runs that project.',
    alt: 'The team page listing the people in a company, with an invitation code panel.',
  },
];
