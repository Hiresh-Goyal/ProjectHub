import { Children, cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react';
import { Label as LabelPrimitive } from 'radix-ui';
import { CircleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FieldContext, type FieldControlProps } from './field-context';

export function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn('text-sm font-medium leading-none text-foreground', className)}
      {...props}
    />
  );
}

interface FieldProps {
  label: ReactNode;
  /** Single form control. Receives id, aria-invalid and aria-describedby automatically. */
  children: ReactElement<{ id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }>;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  optional?: boolean;
  className?: string;
  /** Extra element aligned to the right of the label (e.g. a "Forgot" link). */
  aside?: ReactNode;
}

/** Visible label + inline error + hint, wired together for screen readers. */
export function Field({ label, children, error, hint, required, optional, className, aside }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  const controlProps: FieldControlProps = {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  };
  const child = Children.only(children);
  const control = isValidElement(child) ? cloneElement(child, controlProps) : child;

  return (
    <div className={cn('grid gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={id}>
          {label}
          {required && <span aria-hidden className="ml-0.5 text-destructive">*</span>}
          {optional && <span className="ml-1.5 text-xs font-normal text-subtle">Optional</span>}
        </Label>
        {aside}
      </div>
      <FieldContext.Provider value={controlProps}>{control}</FieldContext.Provider>
      {hint && !error && (
        <p id={hintId} className="text-xs text-subtle">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}
