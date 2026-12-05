import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Crown, DoorOpen } from 'lucide-react';
import { useSession } from '@/auth/auth-provider';
import { OwnedProjectsDialog } from '@/components/company/owned-projects-dialog';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { Button } from '@/components/ui/button';
import { useLeaveCompany } from '@/hooks/use-company';
import { useProjects } from '@/hooks/use-projects';
import { leaveCompanyMessage, projectsOwnedBy } from '@/lib/company-members';
import { canLeaveCompany } from '@/lib/permissions';
import { plural } from '@/lib/utils';

/**
 * Leaving your company. The company admin can't (the backend wants the role handed over first),
 * and nobody can while they still own projects, so both cases explain the next step instead of
 * failing after a click.
 */
export function LeaveCompany() {
  const { user, viewer } = useSession();
  const canLeave = canLeaveCompany(viewer);
  const projects = useProjects(canLeave);
  const leave = useLeaveCompany();
  const [open, setOpen] = useState(false);

  const company = user.companyName ?? 'your company';
  const owned = projects.data ? projectsOwnedBy(projects.data, user.id) : [];

  if (!canLeave) {
    return (
      <div className="grid gap-3 text-sm">
        <p className="text-muted-foreground">
          You’re the admin of <span className="font-medium text-foreground">{company}</span>, so you can’t leave yet. Make a teammate the company admin on the Team page first,
          then you can leave.
        </p>
        <Button asChild variant="outline" className="justify-self-start">
          <Link to="/app/team">
            <Crown aria-hidden /> Go to the Team page
          </Link>
        </Button>
      </div>
    );
  }

  async function confirm() {
    try {
      await leave.mutateAsync();
      toast.success(`You left ${company}`);
    } catch (error) {
      toast.error(leaveCompanyMessage(error));
    } finally {
      setOpen(false);
    }
  }

  return (
    <div className="grid gap-3 text-sm">
      <p className="text-muted-foreground">
        If you leave <span className="font-medium text-foreground">{company}</span> you lose access to its projects, are taken off your tasks, and your saved assistant
        conversations are deleted. Your account stays, and you can join another company with an invitation code.
      </p>
      <Button
        variant="outline"
        className="justify-self-start border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={() => setOpen(true)}
      >
        <DoorOpen aria-hidden /> Leave company
      </Button>

      <OwnedProjectsDialog
        open={open && owned.length > 0}
        onClose={() => setOpen(false)}
        title={`You still own ${plural(owned.length, 'project')}`}
        description="You can’t leave a company while you own projects. Give each one to a teammate first, then come back."
        projects={owned}
      />
      <ConfirmDialog
        open={open && owned.length === 0}
        onOpenChange={setOpen}
        title={`Leave ${company}?`}
        description={
          <div className="grid gap-2">
            <p>You’ll lose access to every project in {company}, and you’ll be taken off all of your tasks.</p>
            <p>Your saved assistant conversations will be deleted too.</p>
            <p>Your account stays. You can create a company or join one with an invitation code.</p>
          </div>
        }
        confirmLabel="Leave company"
        destructive
        loading={leave.isPending}
        onConfirm={confirm}
      />
    </div>
  );
}
