import { useState } from 'react';
import { Link } from 'react-router';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Check, CircleAlert, Circle } from 'lucide-react';
import { errorMessage, isApiError } from '@/api/errors';
import { useAuth } from '@/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, PasswordInput } from '@/components/ui/input';
import { useSlowHint } from '@/hooks/use-slow-hint';
import { cn } from '@/lib/utils';
import { AuthLayout } from './auth-layout';

// Limits mirror CreateUserRequest on the backend.
const schema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(100, 'Use 100 characters or fewer.'),
  email: z.string().trim().min(1, 'Enter your email address.').max(200, 'Use 200 characters or fewer.').email('Enter a valid email address.'),
  password: z.string().min(8, 'Use at least 8 characters.').max(50, 'Use 50 characters or fewer.'),
});
type Values = z.infer<typeof schema>;

function PasswordRule({ met, children }: { met: boolean; children: string }) {
  return (
    <li className={cn('flex items-center gap-2 text-xs', met ? 'text-status-active' : 'text-subtle')}>
      {met ? <Check className="size-3.5" aria-hidden /> : <Circle className="size-3.5" aria-hidden />}
      <span>{children}</span>
      <span className="sr-only">{met ? '(met)' : '(not met yet)'}</span>
    </li>
  );
}

export function RegisterPage() {
  const { signUp } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '' }, mode: 'onTouched' });
  const slow = useSlowHint(isSubmitting);
  const password = useWatch({ control, name: 'password' }) ?? '';
  const lengthOk = password.length >= 8 && password.length <= 50;

  async function onSubmit(values: Values) {
    setFormError(null);
    try {
      await signUp(values);
      toast.success('Account created', { description: 'Next, create a company or join one.' });
    } catch (error) {
      if (isApiError(error) && error.kind === 'conflict') {
        setError('email', { message: 'An account with this email already exists. Sign in instead.' });
        return;
      }
      setFormError(errorMessage(error, 'Couldn’t create your account. Try again.'));
    }
  }

  return (
    <AuthLayout
      pageTitle="Create account"
      title="Create your account"
      description="Takes under a minute. You’ll set up or join a company next."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5">
        <Field label="Name" error={errors.name?.message}>
          <Input autoComplete="name" autoFocus placeholder="Alex Morgan" {...register('name')} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" inputMode="email" placeholder="you@company.com" {...register('email')} />
        </Field>
        <div className="grid gap-2">
          <Field label="Password" error={errors.password?.message}>
            <PasswordInput autoComplete="new-password" placeholder="Choose a password" {...register('password')} />
          </Field>
          <ul aria-label="Password requirements" className="grid gap-1">
            <PasswordRule met={lengthOk}>Between 8 and 50 characters</PasswordRule>
          </ul>
        </div>

        {formError && (
          <div role="alert" className="flex items-start gap-2.5 rounded-lg bg-destructive/10 px-3.5 py-3 text-sm font-medium text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {formError}
          </div>
        )}

        <Button type="submit" size="lg" loading={isSubmitting}>
          {isSubmitting ? 'Creating account…' : 'Create account'}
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
