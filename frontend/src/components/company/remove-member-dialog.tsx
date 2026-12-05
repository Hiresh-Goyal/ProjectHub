import { toast } from 'sonner';
import type { ProjectResponse, UserResponse } from '@/api/types';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { useRemoveCompanyMember } from '@/hooks/use-company';
import { removeMemberMessage } from '@/lib/company-members';
import { plural } from '@/lib/utils';
import { OwnedProjectsDialog } from './owned-projects-dialog';

interface RemoveMemberDialogProps {
  /** The person to take out of their company, or `null` while closed. */
  person: UserResponse | null;
  /** Projects this person owns, when known. Someone who still owns projects can't be removed. */
  ownedProjects: readonly ProjectResponse[] | undefined;
  onClose: () => void;
}

/**
 * Asks before taking someone out of a company, or explains why that can't happen yet. Used by the
 * Team page (company admins) and the admin console (global admins).
 */
export function RemoveMemberDialog({ person, ownedProjects, onClose }: RemoveMemberDialogProps) {
  const remove = useRemoveCompanyMember();
  const owned = ownedProjects ?? [];
  const blocked = owned.length > 0;
  const name = person?.name ?? 'this person';
  const company = person?.companyName ?? 'their company';

  async function confirm() {
    if (!person) return;
    try {
      await remove.mutateAsync(person.id);
      toast.success(`${person.name} was removed from ${person.companyName ?? 'the company'}`);
    } catch (error) {
      toast.error(removeMemberMessage(error, person.name));
    } finally {
      onClose();
    }
  }

  return (
    <>
      <OwnedProjectsDialog
        open={person !== null && blocked}
        onClose={onClose}
        title={`${name} still owns ${plural(owned.length, 'project')}`}
        description="People who own projects can’t be removed from a company. Give each project to someone else first, then come back."
        projects={owned}
      />
      <ConfirmDialog
        open={person !== null && !blocked}
        onOpenChange={(open) => !open && onClose()}
        title={`Remove ${name} from the company?`}
        description={
          <div className="grid gap-2">
            <p>
              <span className="font-medium text-foreground">{name}</span> loses access to every project in {company} and is taken off all of their tasks. Their saved assistant
              conversations are deleted.
            </p>
            <p>Their account stays. They can create a company or join one with an invitation code.</p>
          </div>
        }
        confirmLabel="Remove from company"
        destructive
        loading={remove.isPending}
        onConfirm={confirm}
      />
    </>
  );
}
