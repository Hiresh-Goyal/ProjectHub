import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Building2, Crown, KeyRound, RefreshCw, Search, ShieldCheck, UserMinus, Users } from 'lucide-react';
import { errorMessage } from '@/api/errors';
import type { UserResponse } from '@/api/types';
import { useAuth } from '@/auth/auth-provider';
import { InvitationCode } from '@/components/company/invitation-code';
import { RemoveMemberDialog } from '@/components/company/remove-member-dialog';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { PageHeader } from '@/components/layout/page-header';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useCompany, useRotateInvitationCode, useTransferOwnership, useUserDirectory } from '@/hooks/use-company';
import { usePageMeta } from '@/hooks/use-page-meta';
import { useProjects } from '@/hooks/use-projects';
import { ownedProjectCounts } from '@/lib/companies';
import { projectsOwnedBy } from '@/lib/company-members';
import { COMPANY_ROLE_META } from '@/lib/domain';
import { formatLongDate } from '@/lib/format';
import { canAdministerCompany, canRemoveCompanyMember } from '@/lib/permissions';
import { plural } from '@/lib/utils';

const dateOnly = (value: string) => (/^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null);

export function TeamPage() {
  usePageMeta('Team', [{ label: 'Team' }]);
  const { user, viewer, isGlobalAdmin } = useAuth();
  const company = useCompany();
  const directory = useUserDirectory(user?.companyId != null);
  const isAdmin = viewer !== null && canAdministerCompany(viewer);
  // Company admins and global admins are shown every project, so they can see who owns what. Everyone
  // else sees only their own projects, which would make the counts wrong, so they don't get them.
  const projects = useProjects((isAdmin || isGlobalAdmin) && user?.companyId != null);
  const ownedCounts = useMemo(() => ownedProjectCounts(projects.data ?? []), [projects.data]);

  const [search, setSearch] = useState('');
  const [newCode, setNewCode] = useState<string | null>(null);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [transferTo, setTransferTo] = useState<UserResponse | null>(null);
  const [removing, setRemoving] = useState<UserResponse | null>(null);
  const rotate = useRotateInvitationCode();
  const transfer = useTransferOwnership();

  const people = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (directory.data ?? [])
      .filter((u) => u.companyId !== null && u.companyId === user?.companyId)
      .filter((u) => needle === '' || `${u.name} ${u.email}`.toLowerCase().includes(needle))
      .sort((a, b) => {
        const rank = (u: UserResponse) => (u.companyRole === 'COMPANY_ADMIN' ? 0 : 1);
        return rank(a) - rank(b) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      });
  }, [directory.data, search, user?.companyId]);

  async function doRotate() {
    try {
      const code = await rotate.mutateAsync();
      setNewCode(code.trim());
      toast.success('New invitation code generated');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setConfirmRotate(false);
    }
  }

  async function doTransfer() {
    if (!transferTo) return;
    try {
      await transfer.mutateAsync(transferTo.id);
      toast.success(`${transferTo.name} is now the company admin`);
      setNewCode(null);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setTransferTo(null);
    }
  }

  if (user?.companyId == null) {
    return (
      <div>
        <PageHeader title="Team" />
        <div className="rounded-xl border border-dashed">
          <EmptyState
            icon={<Users />}
            title="You’re not part of a company"
            description={
              isGlobalAdmin
                ? 'Companies and their people are managed from the admin console.'
                : 'Join a company with an invitation code to see your team here.'
            }
            action={
              isGlobalAdmin ? (
                <Button asChild>
                  <Link to="/app/admin">Open the admin console</Link>
                </Button>
              ) : undefined
            }
          />
        </div>
      </div>
    );
  }

  const owner = company.data?.companyOwnerName;
  const created = company.data ? dateOnly(company.data.createdAt) : null;

  return (
    <div>
      <PageHeader
        title={company.data?.companyName ?? user.companyName ?? 'Team'}
        description="The people in your company, and how new teammates join."
        meta={
          <>
            {user.companyRole && <Badge tone={isAdmin ? 'tone-primary' : 'tone-neutral'}>You: {COMPANY_ROLE_META[user.companyRole].label}</Badge>}
            {owner && (
              <span className="inline-flex items-center gap-1.5">
                <Crown className="size-4" aria-hidden /> Admin: {owner}
              </span>
            )}
            {created && (
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="size-4" aria-hidden /> Created {formatLongDate(created)}
              </span>
            )}
          </>
        }
      />

      {company.isError && <ErrorState compact error={company.error} onRetry={() => void company.refetch()} retrying={company.isRefetching} />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="people-heading" className="grid content-start gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="people-heading" className="font-display text-lg font-semibold">
              People {directory.data && <span className="tabular text-base font-normal text-muted-foreground">({people.length})</span>}
            </h2>
            {directory.data && (
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" aria-hidden />
                <Input type="search" aria-label="Search people" placeholder="Search people" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
              </div>
            )}
          </div>

          {directory.isPending ? (
            <div className="grid gap-2">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-16 rounded-xl" />
              ))}
            </div>
          ) : directory.isError ? (
            <ErrorState error={directory.error} onRetry={() => void directory.refetch()} retrying={directory.isRefetching} />
          ) : directory.data === null ? (
            <div className="rounded-xl border border-dashed">
              <EmptyState
                compact
                icon={<Users />}
                title="The people list isn’t available to you"
                description="Company admins and project owners can see everyone in their company. Your company details are still shown above."
              />
            </div>
          ) : people.length === 0 ? (
            <p className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
              {search.trim() ? 'Nobody matches that search.' : 'No one else is in this company yet.'}
            </p>
          ) : (
            <ul className="divide-y overflow-hidden rounded-xl border bg-card" role="list">
              {people.map((person) => {
                const you = person.id === user.id;
                const admin = person.companyRole === 'COMPANY_ADMIN';
                const owns = ownedCounts.get(person.id) ?? 0;
                const removable = viewer !== null && canRemoveCompanyMember(viewer, person);
                return (
                  <li key={person.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <Avatar name={person.name} seed={person.id} size="lg" />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                        <span className="truncate">{person.name}</span>
                        {you && <Badge tone="tone-neutral">You</Badge>}
                        {admin && (
                          <Badge tone="tone-primary">
                            <ShieldCheck aria-hidden /> Company admin
                          </Badge>
                        )}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        {person.email} · <span className="tabular font-mono text-xs text-subtle">ID {person.id}</span>
                      </p>
                    </div>
                    {owns > 0 && <span className="tabular text-sm text-muted-foreground">Owns {plural(owns, 'project')}</span>}
                    {isAdmin && !you && !admin && (
                      <Button variant="outline" size="sm" onClick={() => setTransferTo(person)}>
                        <Crown aria-hidden /> Make admin
                      </Button>
                    )}
                    {removable && (
                      <Button variant="ghost" size="sm" aria-label={`Remove ${person.name} from the company`} onClick={() => setRemoving(person)}>
                        <UserMinus aria-hidden /> <span className="hidden sm:inline">Remove</span>
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside aria-label="Invitations" className="grid content-start gap-4">
          {isAdmin ? (
            <section className="grid gap-4 rounded-xl border bg-card p-5" aria-labelledby="invite-heading">
              <div className="grid gap-1.5">
                <h2 id="invite-heading" className="flex items-center gap-2 font-display text-base font-semibold">
                  <KeyRound className="size-4 text-subtle" aria-hidden /> Invitation code
                </h2>
                <p className="text-sm text-muted-foreground">
                  Anyone with the code can join as a member. ProjectHub stores only a hash of it, so the current code can’t be looked up. Generate a new one
                  whenever you need to share it.
                </p>
              </div>
              {newCode ? (
                <div className="grid gap-3">
                  <InvitationCode code={newCode} />
                  <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setNewCode(null)}>
                    Hide code
                  </Button>
                </div>
              ) : (
                <Button variant="outline" onClick={() => setConfirmRotate(true)}>
                  <RefreshCw aria-hidden /> Generate a new code
                </Button>
              )}
            </section>
          ) : (
            <section className="grid gap-2 rounded-xl border bg-card p-5">
              <h2 className="font-display text-base font-semibold">Inviting teammates</h2>
              <p className="text-sm text-muted-foreground">Only the company admin can create invitation codes. Ask them to share one with the person you want to bring in.</p>
            </section>
          )}
          <p className="px-1 text-xs text-subtle">
            {directory.data ? `${plural(people.length, 'person', 'people')} shown.` : ''} Company roles are separate from global administrators, who manage every
            company from the admin console.
          </p>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmRotate}
        onOpenChange={setConfirmRotate}
        title="Generate a new invitation code?"
        description={<p>The current code stops working right away. People who already joined are not affected. The new code is shown once, so copy it before leaving.</p>}
        confirmLabel="Generate new code"
        loading={rotate.isPending}
        onConfirm={doRotate}
      />
      <ConfirmDialog
        open={transferTo !== null}
        onOpenChange={(open) => !open && setTransferTo(null)}
        title={`Make ${transferTo?.name ?? 'this person'} the company admin?`}
        description={
          <div className="grid gap-2">
            <p>
              <span className="font-medium text-foreground">{transferTo?.name}</span> becomes the company admin and can manage every project and member.
            </p>
            <p>You’ll become a regular member right away and lose admin access. Only the new admin can undo this.</p>
          </div>
        }
        confirmLabel="Transfer admin role"
        destructive
        loading={transfer.isPending}
        onConfirm={doTransfer}
      />
      <RemoveMemberDialog
        person={removing}
        ownedProjects={removing && projects.data ? projectsOwnedBy(projects.data, removing.id) : undefined}
        onClose={() => setRemoving(null)}
      />
    </div>
  );
}
