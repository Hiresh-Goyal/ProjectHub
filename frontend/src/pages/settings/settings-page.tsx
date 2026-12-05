import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Building2, CircleAlert, LogOut, Monitor, Moon, Sun } from 'lucide-react';
import { errorMessage, isApiError } from '@/api/errors';
import { useAuth } from '@/auth/auth-provider';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, PasswordInput } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useUpdatePassword, useUpdateProfile } from '@/hooks/use-account';
import { usePageMeta } from '@/hooks/use-page-meta';
import { COMPANY_ROLE_META } from '@/lib/domain';
import { useTheme } from '@/theme/theme-provider';
import { LeaveCompany } from './leave-company';

function Section({ title, description, children }: { title: string; description: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-6 border-b py-8 first:pt-0 last:border-b-0 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-10">
      <div className="grid content-start gap-1.5">
        <h2 className="font-display text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0 max-w-xl">{children}</div>
    </section>
  );
}

const profileSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(100, 'Use 100 characters or fewer.'),
  email: z.string().trim().min(1, 'Enter your email.').max(200, 'Use 200 characters or fewer.').email('Enter a valid email address.'),
});
type ProfileValues = z.infer<typeof profileSchema>;

function ProfileForm() {
  const { user, refreshUser } = useAuth();
  const update = useUpdateProfile();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user?.name ?? '', email: user?.email ?? '' },
  });

  async function onSubmit(values: ProfileValues) {
    if (!user) return;
    setFormError(null);
    const email = values.email.trim().toLowerCase();

    try {
      await update.mutateAsync({ id: user.id, body: { name: values.name.trim(), email } });
      // The access token names the old email if it changed. The client notices on this very request, trades the refresh
      // cookie for a token with the new one and sends it again, so the session carries on without a sign-in.
      const fresh = await refreshUser();
      reset({ name: fresh.name, email: fresh.email });
      toast.success('Profile updated');
    } catch (error) {
      if (isApiError(error) && error.status === 409) setError('email', { message: 'That email is already used by another account.' });
      else setFormError(errorMessage(error));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <Field label="Name" error={errors.name?.message}>
        <Input autoComplete="name" {...register('name')} />
      </Field>
      <Field label="Email" error={errors.email?.message}>
        <Input type="email" autoComplete="email" {...register('email')} />
      </Field>
      {formError && (
        <p role="alert" className="flex items-start gap-2 text-sm font-medium text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {formError}
        </p>
      )}
      <div>
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          Save changes
        </Button>
      </div>
    </form>
  );
}

const passwordSchema = z
  .object({
    currentPass: z.string().min(1, 'Enter your current password.'),
    newPass: z.string().min(8, 'Use at least 8 characters.').max(50, 'Use 50 characters or fewer.'),
    confirm: z.string(),
  })
  .refine((v) => v.newPass === v.confirm, { path: ['confirm'], message: 'The passwords don’t match.' })
  .refine((v) => v.newPass !== v.currentPass, { path: ['newPass'], message: 'Choose a password you haven’t been using.' });
type PasswordValues = z.infer<typeof passwordSchema>;

function PasswordForm() {
  const { user, renewSignIn, signOut } = useAuth();
  const update = useUpdatePassword();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema), defaultValues: { currentPass: '', newPass: '', confirm: '' } });

  async function onSubmit(values: PasswordValues) {
    if (!user) return;
    setFormError(null);
    try {
      await update.mutateAsync({ id: user.id, body: { currentPass: values.currentPass, newPass: values.newPass } });
      reset();
      // The server just revoked every sign-in this account had, this one included. Signing in again with the new password
      // keeps this device going; every other device has to sign in again.
      try {
        await renewSignIn(values.newPass);
        toast.success('Password changed', { description: 'Your other devices will need to sign in again.' });
      } catch {
        toast.success('Password changed', { description: 'Sign in again with your new password.' });
        signOut();
      }
    } catch (error) {
      if (isApiError(error) && error.status === 400 && /current password/i.test(error.message)) {
        setError('currentPass', { message: 'That isn’t your current password.' });
      } else {
        setFormError(errorMessage(error));
      }
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <Field label="Current password" error={errors.currentPass?.message}>
        <PasswordInput autoComplete="current-password" {...register('currentPass')} />
      </Field>
      <Field label="New password" error={errors.newPass?.message} hint="8 to 50 characters.">
        <PasswordInput autoComplete="new-password" {...register('newPass')} />
      </Field>
      <Field label="Confirm new password" error={errors.confirm?.message}>
        <PasswordInput autoComplete="new-password" {...register('confirm')} />
      </Field>
      {formError && (
        <p role="alert" className="flex items-start gap-2 text-sm font-medium text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {formError}
        </p>
      )}
      <div>
        <Button type="submit" loading={isSubmitting}>
          Change password
        </Button>
      </div>
    </form>
  );
}

export function SettingsPage() {
  usePageMeta('Settings', [{ label: 'Settings' }]);
  const { user, isGlobalAdmin, signOut } = useAuth();
  const { theme, setTheme } = useTheme();

  if (!user) return null;

  return (
    <div>
      <PageHeader title="Settings" description="Your profile, sign-in and how ProjectHub looks for you." />

      <Section title="Profile" description="The name and email teammates see.">
        <ProfileForm />
      </Section>

      <Section title="Password" description="Changing it keeps you signed in on this device.">
        <PasswordForm />
      </Section>

      <Section title="Appearance" description="Saved on this device.">
        <SegmentedControl
          aria-label="Theme"
          value={theme}
          onValueChange={setTheme}
          options={[
            { value: 'light', label: 'Light', icon: <Sun aria-hidden /> },
            { value: 'dark', label: 'Dark', icon: <Moon aria-hidden /> },
            { value: 'system', label: 'System', icon: <Monitor aria-hidden /> },
          ]}
        />
      </Section>

      <Section title="Account" description="Read-only details about where you belong.">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div className="grid gap-1">
            <dt className="text-xs font-semibold text-subtle">User ID</dt>
            <dd className="tabular font-mono">{user.id}</dd>
          </div>
          <div className="grid gap-1">
            <dt className="text-xs font-semibold text-subtle">Company</dt>
            <dd className="flex items-center gap-2">
              {user.companyName ? (
                <>
                  <Building2 className="size-4 text-subtle" aria-hidden /> {user.companyName}
                </>
              ) : (
                <span className="text-muted-foreground">None</span>
              )}
            </dd>
          </div>
          <div className="grid gap-1">
            <dt className="text-xs font-semibold text-subtle">Company role</dt>
            <dd>{user.companyRole ? COMPANY_ROLE_META[user.companyRole].label : <span className="text-muted-foreground">None</span>}</dd>
          </div>
          <div className="grid gap-1">
            <dt className="text-xs font-semibold text-subtle">Global access</dt>
            <dd>{isGlobalAdmin ? <Badge tone="tone-primary">Global administrator</Badge> : <span className="text-muted-foreground">Standard</span>}</dd>
          </div>
        </dl>
      </Section>

      {user.companyId !== null && (
        <Section title="Company" description="Step away from your company. Your account stays.">
          <LeaveCompany />
        </Section>
      )}

      <Section title="Session" description="You stay signed in when you reload this page. Closing the tab, or signing out, ends the session.">
        <Button variant="outline" onClick={() => signOut()}>
          <LogOut aria-hidden /> Sign out
        </Button>
      </Section>
    </div>
  );
}
