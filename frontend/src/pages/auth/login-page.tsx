import { useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { CircleAlert, Info } from 'lucide-react';
import { errorMessage } from '@/api/errors';
import { useAuth } from '@/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, PasswordInput } from '@/components/ui/input';
import { useSlowHint } from '@/hooks/use-slow-hint';
import { AuthLayout } from './auth-layout';

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email address.').email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});
type Values = z.infer<typeof schema>;

export function LoginPage() {
  const { signIn, lastSignOut, acknowledgeSignOut } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });
  const slow = useSlowHint(isSubmitting);

  async function onSubmit(values: Values) {
    setFormError(null);
    acknowledgeSignOut();
    try {
      await signIn(values.email, values.password);
      toast.success('Signed in');
      // PublicOnly redirects once the session exists.
    } catch (error) {
      setFormError(errorMessage(error, 'Couldn’t sign you in. Try again.'));
    }
  }

  return (
    <AuthLayout
      pageTitle="Sign in"
      title="Sign in to ProjectHub"
      description="Use the email and password you registered with."
      footer={
        <>
          New to ProjectHub?{' '}
          <Link to="/register" className="font-semibold text-primary underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      {lastSignOut === 'expired' && !formError && (
        <div role="status" className="mb-5 flex items-start gap-2.5 rounded-lg border bg-muted px-3.5 py-3 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          Your session ended, so you’ve been signed out. Sign in again to pick up where you left off.
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5">
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" inputMode="email" autoFocus placeholder="you@company.com" {...register('email')} />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <PasswordInput autoComplete="current-password" placeholder="Your password" {...register('password')} />
        </Field>

        {formError && (
          <div role="alert" className="flex items-start gap-2.5 rounded-lg bg-destructive/10 px-3.5 py-3 text-sm font-medium text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {formError}
          </div>
        )}

        <Button type="submit" size="lg" loading={isSubmitting}>
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </Button>
        {slow && (
          <p role="status" className="text-center text-sm text-muted-foreground">
            This is taking longer than usual. The server may be starting up, so hang on a moment.
          </p>
        )}
      </form>
    </AuthLayout>
  );
}
