import { useMemo, useState } from 'react';
import { Check, CircleAlert, Search, Users } from 'lucide-react';
import { toast } from 'sonner';
import type { ProjectResponse, UserId } from '@/api/types';
import { useSession } from '@/auth/auth-provider';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useUserDirectory } from '@/hooks/use-company';
import { useProjectMembers } from '@/hooks/use-members';
import { useTransferProjectOwner } from '@/hooks/use-projects';
import { canPickAnyCompanyUser, filterCandidates, keepsAccessAfterTransfer, ownerCandidates, transferOwnerMessage } from '@/lib/project-ownership';
import { cn } from '@/lib/utils';

export interface TransferResult {
  /** The person who moved it was only the owner, so they can no longer open the project. */
  lostAccess: boolean;
}

interface TransferOwnershipDialogProps {
  /** The project to move, or `null` while closed. */
  project: ProjectResponse | null;
  /** Called on close. A result means the transfer went through. */
  onClose: (result?: TransferResult) => void;
  /** Lets a plain owner jump to the Members tab when nobody is eligible yet. */
  onOpenMembers?: (() => void) | undefined;
}

/** Hand a project to someone else: pick a person, see exactly what changes, then confirm. */
export function TransferOwnershipDialog({ project, onClose, onOpenMembers }: TransferOwnershipDialogProps) {
  return (
    <Dialog open={project !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent size="md">{project && <TransferBody project={project} onClose={onClose} onOpenMembers={onOpenMembers} />}</DialogContent>
    </Dialog>
  );
}

function TransferBody({ project, onClose, onOpenMembers }: Omit<TransferOwnershipDialogProps, 'project'> & { project: ProjectResponse }) {
  const { viewer } = useSession();
  // Admins can pick anyone in the company. A plain owner can only reach members, so the list is the member list.
  const anyone = canPickAnyCompanyUser(viewer);
  const directory = useUserDirectory(anyone);
  const members = useProjectMembers(project.id, true);
  const transfer = useTransferProjectOwner();

  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<UserId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const candidates = useMemo(() => ownerCandidates({ project, viewer, directory: directory.data, members: members.data }), [project, viewer, directory.data, members.data]);
  const visible = useMemo(() => filterCandidates(candidates, search), [candidates, search]);
  const selected = candidates.find((c) => c.id === selectedId) ?? null;
  const keeps = selected ? keepsAccessAfterTransfer(viewer, project, selected.id) : true;

  const source = anyone ? directory : members;
  const company = project.companyName ?? 'the company';

  async function submit() {
    if (!selected) return;
    setError(null);
    try {
      await transfer.mutateAsync({ id: project.id, userId: selected.id, viewerKeepsAccess: keeps });
      toast.success(keeps ? `${selected.name} now owns ${project.name}` : `${selected.name} now owns ${project.name}. You no longer have access to it.`);
      onClose({ lostAccess: !keeps });
    } catch (failure) {
      setError(transferOwnerMessage(failure, selected.name, anyone));
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Transfer ownership</DialogTitle>
        <DialogDescription>
          Choose who should own <span className="font-medium text-foreground">{project.name}</span>.{' '}
          {anyone ? `Anyone in ${company} can take it over.` : 'You can hand it to anyone who is already a member of it.'}
        </DialogDescription>
      </DialogHeader>

      <DialogBody className="grid gap-4">
        {source.isPending ? (
          <div className="grid gap-2" aria-busy aria-label="Loading people">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : source.isError ? (
          <ErrorState compact error={source.error} onRetry={() => void source.refetch()} retrying={source.isRefetching} />
        ) : anyone && directory.data === null ? (
          <p className="rounded-lg bg-muted px-3 py-2.5 text-sm text-muted-foreground">The server didn’t allow your account to list people, so the new owner can’t be picked from here.</p>
        ) : candidates.length === 0 ? (
          <EmptyState
            compact
            icon={<Users />}
            title={anyone ? `Nobody else is in ${company} yet` : 'No one can take this over yet'}
            description={
              anyone
                ? 'Share an invitation code from the Team page, then hand the project over once they have joined.'
                : 'A project can be handed to someone who is already a member of it. Add the person from the Members tab first, then come back.'
            }
            action={
              !anyone && onOpenMembers ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onOpenMembers();
                  }}
                >
                  Open the Members tab
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            {candidates.length > 6 && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" aria-hidden />
                <Input type="search" aria-label="Search people" placeholder="Search by name or email" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
              </div>
            )}

            <fieldset className="grid gap-1">
              <legend className="sr-only">New owner</legend>
              {visible.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">Nobody matches that search.</p>
              ) : (
                <ul className="-mx-2 grid max-h-72 gap-0.5 overflow-y-auto px-2 py-0.5" role="list">
                  {visible.map((candidate) => {
                    const checked = candidate.id === selectedId;
                    return (
                      <li key={candidate.id}>
                        <label
                          className={cn(
                            'flex cursor-pointer items-center gap-3 rounded-lg border px-2.5 py-2 transition-colors has-focus-visible:ring-[3px] has-focus-visible:ring-ring/25',
                            checked ? 'border-primary/50 bg-primary/5' : 'border-transparent hover:bg-accent/60',
                          )}
                        >
                          <input
                            type="radio"
                            name="new-owner"
                            className="sr-only"
                            checked={checked}
                            onChange={() => {
                              setSelectedId(candidate.id);
                              setError(null);
                            }}
                            aria-label={candidate.isYou ? `${candidate.name} (you)` : candidate.name}
                            aria-describedby={`new-owner-email-${candidate.id}`}
                          />
                          <Avatar name={candidate.name} seed={candidate.id} size="md" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">
                              {candidate.name}
                              {candidate.isYou && <span className="font-normal text-muted-foreground"> (you)</span>}
                            </span>
                            <span id={`new-owner-email-${candidate.id}`} className="block truncate text-xs text-muted-foreground">
                              {candidate.email}
                            </span>
                          </span>
                          {candidate.isMember && <Badge tone="tone-neutral">Member</Badge>}
                          <span
                            aria-hidden
                            className={cn('grid size-5 shrink-0 place-items-center rounded-full border transition-colors', checked ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}
                          >
                            {checked && <Check className="size-3" />}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </fieldset>

            {selected && (
              <div role="note" className="grid gap-2 rounded-lg bg-muted px-3.5 py-3 text-sm">
                <p className="font-medium">If you transfer it to {selected.name}</p>
                <ul className="grid list-disc gap-1 pl-5 text-muted-foreground">
                  <li>{selected.isYou ? 'You become' : 'They become'} the owner and can manage the project, its members and its tasks.</li>
                  {selected.isMember && <li>Their place on the member list, and any tasks assigned to them here, are removed. An owner doesn’t need either.</li>}
                  {!selected.isYou &&
                    (keeps ? (
                      <li>You can still manage it as {viewer.isGlobalAdmin ? 'a global administrator' : 'the company admin'}.</li>
                    ) : (
                      <li>You lose access to this project. {selected.name} can add you back as a member.</li>
                    ))}
                </ul>
              </div>
            )}
          </>
        )}

        {error && (
          <p role="alert" className="flex items-start gap-2 text-sm font-medium text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
          </p>
        )}
      </DialogBody>

      <DialogFooter>
        <Button variant="ghost" onClick={() => onClose()} disabled={transfer.isPending}>
          Cancel
        </Button>
        <Button variant={keeps ? 'default' : 'destructive'} disabled={selected === null} loading={transfer.isPending} onClick={() => void submit()}>
          {selected ? `Transfer to ${selected.name}` : 'Transfer ownership'}
        </Button>
      </DialogFooter>
    </>
  );
}
