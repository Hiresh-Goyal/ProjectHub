import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Building2, CircleAlert, MoreHorizontal, Pencil, Search, ShieldCheck, ShieldPlus, Trash2, UserMinus, Users } from 'lucide-react';
import { errorMessage, isApiError } from '@/api/errors';
import type { ProjectResponse, UserId, UserResponse } from '@/api/types';
import { useAuth } from '@/auth/auth-provider';
import { RemoveMemberDialog } from '@/components/company/remove-member-dialog';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { EmptyState } from '@/components/feedback/empty-state';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useDeleteUser, useMakeAdmin, useUpdateProfile } from '@/hooks/use-account';
import { ownedProjectCounts } from '@/lib/companies';
import { projectsOwnedBy } from '@/lib/company-members';
import { COMPANY_ROLE_META } from '@/lib/domain';
import { canRemoveCompanyMember } from '@/lib/permissions';
import { plural } from '@/lib/utils';

export interface UserDirectoryProps {
  users: UserResponse[];
  /** Ids of global administrators, or `null` when the server didn't give the list. */
  adminIds: ReadonlySet<UserId> | null;
  adminsError: boolean;
  adminsRetrying: boolean;
  onRetryAdmins: () => void;
  /** Show each person's company (linked to its page). Off inside a company, where it would repeat. */
  showCompany?: boolean;
  /**
   * Projects the viewer can see. Shown as "Owns N projects" on each row, and used to explain why
   * someone who still owns projects can't be taken out of their company.
   */
  projects?: readonly ProjectResponse[] | undefined;
  /** Words for the heading count. */
  unit?: { one: string; many: string };
  /** Shown when there is nobody to list at all (not when a search matches nothing). */
  emptyTitle?: string;
  /** List people in the order given instead of alphabetically (a company puts its admin first). */
  keepOrder?: boolean;
}

/** Everyone in a list, with search, edit, promote and delete. Used by the Users tab and a company's People tab. */
export function UserDirectory({
  users,
  adminIds,
  adminsError,
  adminsRetrying,
  onRetryAdmins,
  showCompany = true,
  projects,
  unit = { one: 'user', many: 'users' },
  emptyTitle = 'No users yet',
  keepOrder = false,
}: UserDirectoryProps) {
  const { user: me, viewer } = useAuth();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<UserResponse | null>(null);
  const [promoting, setPromoting] = useState<UserResponse | null>(null);
  const [deleting, setDeleting] = useState<UserResponse | null>(null);
  const [removing, setRemoving] = useState<UserResponse | null>(null);
  const makeAdmin = useMakeAdmin();
  const remove = useDeleteUser();

  const ownedCounts = useMemo(() => (projects ? ownedProjectCounts(projects) : undefined), [projects]);

  // Count the administrators among the people shown, so a company's list doesn't claim everyone else's.
  const adminCount = useMemo(() => (adminIds ? users.filter((u) => adminIds.has(u.id)).length : 0), [users, adminIds]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const matches = users.filter((u) => needle === '' || `${u.name} ${u.email} ${u.companyName ?? ''} ${u.id}`.toLowerCase().includes(needle));
    return keepOrder ? matches : matches.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }, [users, search, keepOrder]);

  async function confirmPromote() {
    if (!promoting) return;
    try {
      await makeAdmin.mutateAsync(promoting.id);
      toast.success(`${promoting.name} is now a global administrator`);
    } catch (error) {
      if (isApiError(error) && error.status === 409) toast.info(`${promoting.name} is already a global administrator.`);
      else toast.error(errorMessage(error));
    } finally {
      setPromoting(null);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    try {
      await remove.mutateAsync(deleting.id);
      toast.success(`${deleting.name} was deleted`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDeleting(null);
    }
  }

  return (
    <section aria-labelledby="users-heading" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="users-heading" className="font-display text-lg font-semibold">
          {plural(users.length, unit.one, unit.many)}
          {adminCount > 0 && <span className="text-base font-normal text-muted-foreground"> · {plural(adminCount, 'global administrator')}</span>}
        </h2>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" aria-hidden />
          <Input
            type="search"
            aria-label={`Search ${unit.many}`}
            placeholder={showCompany ? 'Search name, email, company or ID' : 'Search name, email or ID'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed">
          {users.length === 0 ? (
            <EmptyState compact icon={<Users />} title={emptyTitle} />
          ) : (
            <EmptyState compact icon={<Users />} title={`No ${unit.many} match`} description="Try a different search." />
          )}
        </div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card" role="list">
          {visible.map((person) => {
            const self = person.id === me?.id;
            const isAdmin = adminIds?.has(person.id) ?? false;
            return (
              <li key={person.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <Avatar name={person.name} seed={person.id} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                    <span className="truncate">{person.name}</span>
                    {self && <Badge tone="tone-neutral">You</Badge>}
                    {isAdmin && <Badge tone="tone-primary">Global administrator</Badge>}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {person.email} · <span className="tabular font-mono text-xs text-subtle">ID {person.id}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  {showCompany ? (
                    person.companyName && person.companyId !== null ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 className="size-4 text-subtle" aria-hidden />
                        <Link to={`/app/admin/companies/${person.companyId}`} className="rounded-sm font-medium text-foreground underline-offset-4 hover:underline">
                          {person.companyName}
                        </Link>
                        {person.companyRole && <span className="text-subtle">· {COMPANY_ROLE_META[person.companyRole].label}</span>}
                      </span>
                    ) : (
                      <span className="text-subtle">No company</span>
                    )
                  ) : (
                    person.companyRole && (
                      <span className="inline-flex items-center gap-1.5">
                        {person.companyRole === 'COMPANY_ADMIN' && <ShieldCheck className="size-4 text-primary" aria-hidden />}
                        {COMPANY_ROLE_META[person.companyRole].label}
                      </span>
                    )
                  )}
                  {ownedCounts && (ownedCounts.get(person.id) ?? 0) > 0 && (
                    <span className="tabular">Owns {plural(ownedCounts.get(person.id) ?? 0, 'project')}</span>
                  )}
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${person.name}`}>
                      <MoreHorizontal aria-hidden />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem disabled={self} onSelect={() => setEditing(person)}>
                      <Pencil aria-hidden /> Edit name or email
                    </DropdownMenuItem>
                    {!isAdmin && (
                      <DropdownMenuItem disabled={self} onSelect={() => setPromoting(person)}>
                        <ShieldPlus aria-hidden /> Make global administrator
                      </DropdownMenuItem>
                    )}
                    {viewer && canRemoveCompanyMember(viewer, person, isAdmin) && (
                      <DropdownMenuItem destructive onSelect={() => setRemoving(person)}>
                        <UserMinus aria-hidden /> Remove from company
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem destructive disabled={self} onSelect={() => setDeleting(person)}>
                      <Trash2 aria-hidden /> Delete user
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      )}

      {adminIds ? (
        <p className="text-xs text-subtle">Global administrators are marked above. The API has no way to revoke the role, so it can’t be taken back from here.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-subtle">
          <p>
            {adminsError
              ? 'Couldn’t load the list of global administrators, so they aren’t marked.'
              : 'The server didn’t provide the list of global administrators, so they aren’t marked. Promoting someone who already is one is harmless.'}{' '}
            The API has no way to revoke the role.
          </p>
          {adminsError && (
            <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={onRetryAdmins} loading={adminsRetrying}>
              Try again
            </Button>
          )}
        </div>
      )}

      <UserEditDialog user={editing} onClose={() => setEditing(null)} />
      <RemoveMemberDialog
        person={removing}
        ownedProjects={removing && projects ? projectsOwnedBy(projects, removing.id) : undefined}
        onClose={() => setRemoving(null)}
      />
      <ConfirmDialog
        open={promoting !== null}
        onOpenChange={(open) => !open && setPromoting(null)}
        title={`Make ${promoting?.name ?? 'this user'} a global administrator?`}
        description={<p>They’ll be able to see and change every user, company, project and task. ProjectHub has no screen to take the role back.</p>}
        confirmLabel="Make administrator"
        destructive
        loading={makeAdmin.isPending}
        onConfirm={confirmPromote}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.name ?? 'this user'}?`}
        description={
          <p>
            Their account, project memberships, task assignments and saved assistant conversations are removed permanently. The server refuses if they are a company admin or
            still own projects.
          </p>
        }
        confirmLabel="Delete user"
        destructive
        loading={remove.isPending}
        onConfirm={confirmDelete}
      />
    </section>
  );
}

const editSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(100, 'Use 100 characters or fewer.'),
  email: z.string().trim().min(1, 'Enter an email.').max(200, 'Use 200 characters or fewer.').email('Enter a valid email address.'),
});
type EditValues = z.infer<typeof editSchema>;

function UserEditDialog({ user, onClose }: { user: UserResponse | null; onClose: () => void }) {
  return (
    <Dialog open={user !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="sm">{user && <UserEditForm user={user} onClose={onClose} />}</DialogContent>
    </Dialog>
  );
}

function UserEditForm({ user, onClose }: { user: UserResponse; onClose: () => void }) {
  const update = useUpdateProfile();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EditValues>({ resolver: zodResolver(editSchema), defaultValues: { name: user.name, email: user.email } });

  async function onSubmit(values: EditValues) {
    setFormError(null);
    try {
      await update.mutateAsync({ id: user.id, body: { name: values.name.trim(), email: values.email.trim().toLowerCase() } });
      toast.success('User updated');
      onClose();
    } catch (error) {
      if (isApiError(error) && error.status === 409) setError('email', { message: 'That email is already used by another account.' });
      else setFormError(errorMessage(error));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogHeader>
        <DialogTitle>Edit user</DialogTitle>
        <DialogDescription>Changing someone’s email changes what they sign in with.</DialogDescription>
      </DialogHeader>
      <DialogBody className="grid gap-4">
        <Field label="Name" error={errors.name?.message}>
          <Input autoFocus {...register('name')} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" {...register('email')} />
        </Field>
        {formError && (
          <p role="alert" className="flex items-start gap-2 text-sm font-medium text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {formError}
          </p>
        )}
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Save changes
        </Button>
      </DialogFooter>
    </form>
  );
}
