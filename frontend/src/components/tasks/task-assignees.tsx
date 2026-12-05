import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Check, UserPlus, X } from 'lucide-react';
import { errorMessage } from '@/api/errors';
import type { ProjectId, TaskResponse } from '@/api/types';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { useAssignTask, useProjectMembers, useTaskAssignees, useUnassignTask } from '@/hooks/use-members';

interface TaskAssigneesProps {
  task: TaskResponse;
  /** Whether the viewer may assign and unassign (project owner, company admin or global admin). */
  canManage: boolean;
}

/**
 * Assignees of one task. Reading them is a per-task request; assigning needs the project's member
 * list, whose rows carry the `projectMemberId` the API expects (not the user ID).
 */
export function TaskAssignees({ task, canManage }: TaskAssigneesProps) {
  const assignees = useTaskAssignees(task.id);
  const unassign = useUnassignTask(task.id);
  const [removingId, setRemovingId] = useState<number | null>(null);

  async function remove(assignmentId: Parameters<typeof unassign.mutateAsync>[0], name: string) {
    setRemovingId(assignmentId);
    try {
      await unassign.mutateAsync(assignmentId);
      toast.success(`${name} was unassigned`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <section aria-labelledby={`assignees-${task.id}`} className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <h3 id={`assignees-${task.id}`} className="text-sm font-semibold">
          Assignees
        </h3>
        {canManage && <AssignPopover task={task} assignedMemberIds={new Set((assignees.data ?? []).map((a) => a.projectMemberId))} />}
      </div>

      {assignees.isPending ? (
        <div className="grid gap-2">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-2/3" />
        </div>
      ) : assignees.isError ? (
        <p className="text-sm text-muted-foreground">
          Assignees couldn’t be loaded.{' '}
          <button type="button" className="font-semibold text-primary hover:underline" onClick={() => void assignees.refetch()}>
            Try again
          </button>
        </p>
      ) : assignees.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nobody is assigned yet.</p>
      ) : (
        <ul className="grid gap-1.5">
          {assignees.data.map((assignment) => (
            <li key={assignment.id} className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2">
              <Avatar name={assignment.userName} seed={assignment.userId} size="md" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{assignment.userName}</span>
              {canManage && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Unassign ${assignment.userName}`}
                  loading={removingId === assignment.id}
                  onClick={() => void remove(assignment.id, assignment.userName)}
                >
                  <X aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AssignPopover({ task, assignedMemberIds }: { task: TaskResponse; assignedMemberIds: ReadonlySet<number> }) {
  const [open, setOpen] = useState(false);
  const members = useProjectMembers(task.projectId, open);
  const assign = useAssignTask(task.id);
  const [pendingId, setPendingId] = useState<number | null>(null);

  async function pick(memberId: Parameters<typeof assign.mutateAsync>[0], name: string) {
    setPendingId(memberId);
    try {
      await assign.mutateAsync(memberId);
      toast.success(`${name} was assigned`);
      setOpen(false);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPendingId(null);
    }
  }

  const available = (members.data ?? []).filter((m) => !assignedMemberIds.has(m.id));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          <UserPlus aria-hidden /> Assign
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-1.5">
        <p className="px-2.5 pb-1 pt-2 text-xs font-semibold text-subtle">Project members</p>
        {members.isPending ? (
          <div className="grid gap-1.5 p-1.5">
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
          </div>
        ) : members.isError ? (
          <p className="px-2.5 py-3 text-sm text-muted-foreground">{errorMessage(members.error)}</p>
        ) : (members.data?.length ?? 0) === 0 ? (
          <EmptyMembers projectId={task.projectId} />
        ) : available.length === 0 ? (
          <p className="flex items-center gap-2 px-2.5 py-3 text-sm text-muted-foreground">
            <Check className="size-4 text-status-active" aria-hidden /> Every project member is already assigned.
          </p>
        ) : (
          <ul className="max-h-64 overflow-y-auto">
            {available.map((member) => (
              <li key={member.id}>
                <button
                  type="button"
                  disabled={pendingId !== null}
                  onClick={() => void pick(member.id, member.userName)}
                  className="flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left outline-none transition-colors hover:bg-accent focus-visible:bg-accent disabled:opacity-60"
                >
                  <Avatar name={member.userName} seed={member.userId} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{member.userName}</span>
                    <span className="block truncate text-xs text-muted-foreground">{member.userEmail}</span>
                  </span>
                  {pendingId === member.id && <span className="text-xs text-subtle">Assigning…</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="border-t px-2.5 pb-2 pt-2.5 text-xs text-subtle">
          The project owner can’t be assigned: only people added as members can.
        </p>
      </PopoverContent>
    </Popover>
  );
}

function EmptyMembers({ projectId }: { projectId: ProjectId }) {
  return (
    <div className="grid gap-1 px-2.5 py-3 text-sm">
      <p className="font-medium">No members yet</p>
      <p className="text-muted-foreground">
        Add people to this project first, then you can assign them tasks.{' '}
        <Link to={`/app/projects/${projectId}?tab=members`} className="font-semibold text-primary hover:underline">
          Manage members
        </Link>
      </p>
    </div>
  );
}
