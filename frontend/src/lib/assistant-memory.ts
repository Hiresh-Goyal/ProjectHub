/**
 * The project the Assistant opens on is the one the person used last. It is only a convenience, so it lives in
 * this browser (it holds a project number, nothing else), and a browser that blocks storage simply starts
 * from the first project.
 */
const KEY = 'projecthub.assistant.project';

export function readRememberedProject(): number | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw !== null && /^\d{1,15}$/.test(raw) ? Number(raw) : null;
  } catch {
    return null;
  }
}

export function rememberProject(id: number): void {
  try {
    window.localStorage.setItem(KEY, String(id));
  } catch {
    /* Storage is blocked or full: the choice just isn't remembered. */
  }
}
