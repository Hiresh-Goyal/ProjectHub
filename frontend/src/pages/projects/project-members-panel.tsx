import { useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Search, UserMinus, UserPlus, Users } from 'lucide-react';
import { errorMessage, isApiError } from '@/api/errors';
import { asUserId, type ProjectMemberResponse, type ProjectResponse, type UserId, type UserResponse } from '@/api/types';
import { useAuth } from '@/auth/auth-provider';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useUserDirectory } from '@/hooks/use-company';
import { useAddProjectMember, useProjectMembers, useRemoveProjectMember } from '@/hooks/use-members';
import { formatDate } from '@/lib/format';

interface MembersPanelProps {
  project: ProjectResponse;
}

const dateOnly = (value: string) => (/^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null);

export function ProjectMembersPanel({ project }: MembersPanelProps) {
  const { user } = useAuth();
  const members = useProjectMembers(project.id, true);
  const directory = useUserDirectory();
  const remove = useRemoveProjectMember(project.id);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<ProjectMemberResponse | null>(null);

  const ownerName = useMemo(() => {
    if (project.ownerId === null) return null;
    if (user && user.id === project.ownerId) return `${user.name} (you)`;
    return directory.data?.find((u) => u.id === project.ownerId)?.name ?? null;
  }, [directory.data, project.ownerId, user]);

  async function confirmRemove() {
    if (!removing) return;
    try {
      await remove.mutateAsync(removing.userId);
      toast.success(`${removing.userName} was removed from the project`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setRemoving(null);
    }
  }

  return (
    <section className="grid gap-4" aria-labelledby="members-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="members-heading" className="font-display text-lg font-semibold">
            Members
          </h2>
          <p className="text-sm text-muted-foreground">People you add can see this project and be assigned its tasks.</p>
        </div>
        <Button onClick={() => setAdding(true)}>
          <UserPlus aria-hidden /> Add member
        </Button>
      </div>

      {members.isPending ? (
        <div className="grid gap-2">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : members.isError ? (
        <ErrorState error={members.error} onRetry={() => void members.refetch()} retrying={members.isRefetching} />
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card" role="list">
          {project.ownerId !== null && (
            <li className="flex items-center gap-3 px-4 py-3">
              <Avatar name={ownerName ?? 'Project owner'} seed={project.ownerId} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{ownerName ?? 'Project owner'}</p>
                <p className="text-sm text-muted-foreground">Owns this project and manages it</p>
              </div>
              <Badge tone="tone-primary">Owner</Badge>
            </li>
          )}
          {members.data.map((member) => (
            <li key={member.id} className="flex items-center gap-3 px-4 py-3">
              <Avatar name={member.userName} seed={member.userId} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{member.userName}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {member.userEmail}
                  {dateOnly(member.createdDate) && <> · Joined {formatDate(dateOnly(member.createdDate), true)}</>}
                </p>
              </div>
              <Button variant="ghost" size="sm" aria-label={`Remove ${member.userName}`} onClick={() => setRemoving(member)}>
                <UserMinus aria-hidden /> <span className="hidden sm:inline">Remove</span>
              </Button>
            </li>
          ))}
          {members.data.length === 0 && (
            <li>
              <EmptyState
                compact
                icon={<Users />}
                title="No members yet"
                description="Add teammates to give them access and let you assign them tasks."
                action={
                  <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
                    <UserPlus aria-hidden /> Add a member
                  </Button>
                }
              />
            </li>
          )}
        </ul>
      )}

      <AddMemberDialog
        open={adding}
        onClose={() => setAdding(false)}
        project={project}
        existingUserIds={new Set((members.data ?? []).map((m) => m.userId))}
        directory={directory.data}
        directoryLoading={directory.isPending}
        directoryError={directory.isError ? directory.error : null}
        onRetryDirectory={() => void directory.refetch()}
        directoryRetrying={directory.isRefetching}
      />

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Remove this member?"
        description={
          <p>
            <span className="font-medium text-foreground">{removing?.userName}</span> will lose access to <span className="font-medium text-foreground">{project.name}</span>, and
            will be unassigned from all of its tasks.
          </p>
        }
        confirmLabel="Remove member"
        destructive
        loading={remove.isPending}
        onConfirm={confirmRemove}
      />
    </section>
  );
}

interface AddMemberDialogProps {
  open: boolean;
  onClose: () => void;
  project: ProjectResponse;
  existingUserIds: ReadonlySet<UserId>;
  /** `null`: the viewer's role isn't allowed to list users. `undefined`: not loaded. */
  directory: UserResponse[] | null | undefined;
  directoryLoading: boolean;
  /** Set when loading the list failed for a reason other than "not allowed" (network, 5xx). */
  directoryError: unknown;
  onRetryDirectory: () => void;
  directoryRetrying: boolean;
}

function AddMemberDialog({ open, onClose, project, existingUserIds, directory, directoryLoading, directoryError, onRetryDirectory, directoryRetrying }: AddMemberDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent size="md">
        {open && (
          <AddMemberBody
            project={project}
            existingUserIds={existingUserIds}
            directory={directory}
            directoryLoading={directoryLoading}
            directoryError={directoryError}
            onRetryDirectory={onRetryDirectory}
            directoryRetrying={directoryRetrying}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function AddMemberBody({
  project,
  existingUserIds,
  directory,
  directoryLoading,
  directoryError,
  onRetryDirectory,
  directoryRetrying,
  onClose,
}: Omit<AddMemberDialogProps, 'open'>) {
  // GET /users answers with the whole company for global admins, company admins and project owners,
  // so anyone who can manage a project can pick from a list. `null` means the server said no (403),
  // which is the only case that falls back to typing a user ID.
  const add = useAddProjectMember(project.id);
  const [search, setSearch] = useState('');
  const [pendingId, setPendingId] = useState<UserId | null>(null);
  const [manualOpen, setManualOpen] = useState(directory === null);
  const [manualId, setManualId] = useState('');
  const [manualError, setManualError] = useState<string | undefined>();

  // Only people in the project's company who aren't already attached to it.
  const candidates = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (directory ?? [])
      .filter((u) => u.companyId !== null && u.companyId === project.companyId)
      .filter((u) => u.id !== project.ownerId && !existingUserIds.has(u.id))
      .filter((u) => needle === '' || `${u.name} ${u.email}`.toLowerCase().includes(needle))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }, [directory, existingUserIds, project.companyId, project.ownerId, search]);

  async function addUser(userId: UserId, name?: string) {
    try {
      await add.mutateAsync(userId);
      toast.success(`${name ?? 'The user'} was added to ${project.name}`);
      return true;
    } catch (error) {
      if (isApiError(error) && error.status === 409) toast.error('That person is already part of this project.');
      else toast.error(errorMessage(error));
      return false;
    }
  }

  async function pick(userId: UserId, name: string) {
    setPendingId(userId);
    await addUser(userId, name);
    setPendingId(null);
  }

  async function submitManual(event: FormEvent) {
    event.preventDefault();
    const parsed = Number(manualId.trim());
    if (!Number.isInteger(parsed) || parsed <= 0) {
      setManualError('Enter a whole-number user ID, like 12.');
      return;
    }
    setManualError(undefined);
    setPendingId(asUserId(parsed));
    const ok = await addUser(asUserId(parsed));
    setPendingId(null);
    if (ok) setManualId('');
    else setManualError('That user couldn’t be added. Check the ID and that they belong to this company.');
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Add a member</DialogTitle>
        <DialogDescription>Pick someone from {project.companyName ?? 'your company'}. Members can see the project and be assigned tasks.</DialogDescription>
      </DialogHeader>
      <DialogBody className="grid gap-4">
        {directoryLoading ? (
          <div className="grid gap-2">
            <Skeleton className="h-10" />
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : directoryError ? (
          <ErrorState compact error={directoryError} onRetry={onRetryDirectory} retrying={directoryRetrying} />
        ) : directory === null ? (
          <p className="rounded-lg bg-muted px-3 py-2.5 text-sm text-muted-foreground">
            The server didn’t allow your account to list people, so add them by user ID instead. A company admin can find each person’s ID on the Team page.
          </p>
        ) : (
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" aria-hidden />
              <Input
                type="search"
                aria-label="Search people"
                placeholder="Search by name or email"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            {candidates.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {search.trim() ? 'Nobody matches that search.' : 'Everyone in your company is already on this project.'}
              </p>
            ) : (
              <ul className="-mx-2 max-h-72 overflow-y-auto">
                {candidates.map((candidate) => (
                  <li key={candidate.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-accent/60">
                    <Avatar name={candidate.name} seed={candidate.id} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{candidate.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{candidate.email}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      loading={pendingId === candidate.id}
                      disabled={pendingId !== null}
                      aria-label={`Add ${candidate.name}`}
                      onClick={() => void pick(candidate.id, candidate.name)}
                    >
                      Add
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        <div className="border-t pt-3">
          {manualOpen ? (
            <form onSubmit={(e) => void submitManual(e)} noValidate className="grid gap-3">
              <Field label="Add by user ID" error={manualError} hint="The numeric ID of an account in this company.">
                <Input
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="12"
                  value={manualId}
                  onChange={(e) => setManualId(e.target.value)}
                />
              </Field>
              <div>
                <Button type="submit" variant="outline" size="sm" loading={pendingId !== null && manualId.trim() !== ''} disabled={manualId.trim() === ''}>
                  Add user
                </Button>
              </div>
            </form>
          ) : (
            <Button variant="link" className="text-sm" onClick={() => setManualOpen(true)}>
              Can’t find them? Add by user ID
            </Button>
          )}
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Done
        </Button>
      </DialogFooter>
    </>
  );
}
