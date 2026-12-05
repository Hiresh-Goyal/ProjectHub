import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { ArrowRight, CircleAlert, LogOut } from 'lucide-react';
import { errorMessage, isApiError } from '@/api/errors';
import { useAuth } from '@/auth/auth-provider';
import { Logo } from '@/components/brand/logo';
import { InvitationCode } from '@/components/company/invitation-code';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useCreateCompany, useJoinCompany } from '@/hooks/use-company';
import { useDocumentTitle } from '@/hooks/use-page-meta';
import { useSlowHint } from '@/hooks/use-slow-hint';

const createSchema = z.object({
  companyName: z.string().trim().min(1, 'Enter a company name.').max(150, 'Use 150 characters or fewer.'),
});
const joinSchema = z.object({
  invitationCode: z.string().trim().min(1, 'Paste the invitation code you were given.'),
});

function CreateCompanyForm({ onCreated }: { onCreated: (code: string) => void }) {
  const create = useCreateCompany();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof createSchema>>({ resolver: zodResolver(createSchema), defaultValues: { companyName: '' } });
  const [formError, setFormError] = useState<string | null>(null);
  const slow = useSlowHint(isSubmitting);

  async function onSubmit(values: z.infer<typeof createSchema>) {
    setFormError(null);
    try {
      const company = await create.mutateAsync(values.companyName);
      onCreated(company.invitationCode);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <Field label="Company name" error={errors.companyName?.message}>
        <Input placeholder="Northstar Labs" autoComplete="organization" {...register('companyName')} />
      </Field>
      {formError && (
        <p role="alert" className="flex items-start gap-2 text-sm font-medium text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {formError}
        </p>
      )}
      <Button type="submit" loading={isSubmitting}>
        Create company
      </Button>
      {slow && <p role="status" className="text-sm text-muted-foreground">Still working. The server may be starting up.</p>}
    </form>
  );
}

function JoinCompanyForm() {
  const { refreshUser } = useAuth();
  const join = useJoinCompany();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof joinSchema>>({ resolver: zodResolver(joinSchema), defaultValues: { invitationCode: '' } });
  const [formError, setFormError] = useState<string | null>(null);
  const slow = useSlowHint(isSubmitting);

  async function onSubmit(values: z.infer<typeof joinSchema>) {
    setFormError(null);
    try {
      await join.mutateAsync(values.invitationCode);
      const me = await refreshUser();
      toast.success(me.companyName ? `You joined ${me.companyName}` : 'You joined the company');
      // The guard redirects to the app as soon as the profile shows a company.
    } catch (error) {
      if (isApiError(error) && error.status === 400) {
        setError('invitationCode', { message: 'That code wasn’t recognized. Check it, or ask for a new one.' });
      } else if (isApiError(error) && error.status === 409) {
        // Already in a company: sync the profile so the app lets us through.
        await refreshUser().catch(() => undefined);
        setFormError('You already belong to a company.');
      } else {
        setFormError(errorMessage(error));
      }
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <Field label="Invitation code" error={errors.invitationCode?.message}>
        <Input
          className="font-mono"
          placeholder="Paste the code"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          {...register('invitationCode')}
        />
      </Field>
      {formError && (
        <p role="alert" className="flex items-start gap-2 text-sm font-medium text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {formError}
        </p>
      )}
      <Button type="submit" variant="outline" loading={isSubmitting}>
        Join company
      </Button>
      {slow && <p role="status" className="text-sm text-muted-foreground">Still working. The server may be starting up.</p>}
    </form>
  );
}

function CreatedPanel({ code }: { code: string }) {
  const { refreshUser, user } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function proceed() {
    setBusy(true);
    setError(null);
    try {
      // Pulls in the new company and the COMPANY_ADMIN role, then enters the workspace. The page
      // can't rely on its own redirect guard: it deliberately stays put while the code is shown.
      await refreshUser();
      navigate('/app', { replace: true });
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      aria-labelledby="created-title"
      className="mx-auto grid w-full max-w-xl gap-6"
    >
      <div className="grid gap-2">
        <h1 id="created-title" className="font-display text-3xl font-bold tracking-tight">
          Your company is ready
        </h1>
        <p className="text-muted-foreground">
          {user?.name ? `${user.name.split(' ')[0]}, you’re` : 'You’re'} the company admin. Share this code so teammates can join.
        </p>
      </div>
      <InvitationCode code={code} />
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <div>
        <Button size="lg" loading={busy} onClick={() => void proceed()}>
          Continue to your workspace <ArrowRight aria-hidden />
        </Button>
      </div>
    </motion.section>
  );
}

export function OnboardingPage() {
  useDocumentTitle('Set up your workspace');
  const { user, signOut, adminStatus, retryAdminProbe, isGlobalAdmin } = useAuth();
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  // Already has a company (and isn't looking at the one-time code): nothing to set up.
  if (user && (user.companyId !== null || isGlobalAdmin) && createdCode === null) return <Navigate to="/app" replace />;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-4 py-4 sm:px-8">
        <Logo to="/onboarding" />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <Button variant="ghost" size="sm" onClick={() => signOut()}>
            <LogOut aria-hidden /> Sign out
          </Button>
        </div>
      </header>

      <main id="main" className="flex flex-1 flex-col justify-center px-4 py-10 sm:px-8">
        {createdCode ? (
          <CreatedPanel code={createdCode} />
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto grid w-full max-w-4xl gap-10"
          >
            <div className="grid max-w-2xl gap-3">
              <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                {user?.name ? `Welcome, ${user.name.split(' ')[0]}.` : 'Welcome.'} Set up your workspace.
              </h1>
              <p className="text-lg text-muted-foreground">
                Projects and people in ProjectHub live inside a company. You can belong to one company at a time, so pick how you’re starting.
              </p>
            </div>

            {adminStatus === 'unknown' && (
              <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted px-4 py-3 text-sm">
                <span>We couldn’t confirm whether you have administrator access.</span>
                <Button variant="outline" size="sm" onClick={() => void retryAdminProbe()}>
                  Check again
                </Button>
              </div>
            )}

            <div className="grid gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-2">
              <section aria-labelledby="create-title" className="grid content-start gap-5 bg-card p-6 sm:p-8">
                <div className="grid gap-1.5">
                  <h2 id="create-title" className="font-display text-xl font-semibold">
                    Create a company
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Start a new workspace and become its admin. You’ll get an invitation code to share with your team.
                  </p>
                </div>
                <CreateCompanyForm onCreated={setCreatedCode} />
              </section>
              <section aria-labelledby="join-title" className="grid content-start gap-5 bg-card p-6 sm:p-8">
                <div className="grid gap-1.5">
                  <h2 id="join-title" className="font-display text-xl font-semibold">
                    Join with an invitation code
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Already invited? Enter the code a company admin gave you to join as a member.
                  </p>
                </div>
                <JoinCompanyForm />
              </section>
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
}
