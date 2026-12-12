import type { ComponentProps } from 'react';
import { Select as SelectPrimitive } from 'radix-ui';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFieldControl } from './field-context';
import { controlClasses } from './input';

export const Select = SelectPrimitive.Root;
export const SelectGroup = SelectPrimitive.Group;
export const SelectValue = SelectPrimitive.Value;

export function SelectTrigger({ className, children, ...props }: ComponentProps<typeof SelectPrimitive.Trigger>) {
  // Inside a <Field>, take its id so the visible label names this control.
  const field = useFieldControl();
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      id={field?.id}
      aria-invalid={field?.['aria-invalid']}
      aria-describedby={field?.['aria-describedby']}
      className={cn(
        controlClasses,
        'flex h-9 items-center justify-between gap-2 whitespace-nowrap px-3 text-left data-[placeholder]:text-subtle',
        // The chosen value sits in one line, so a long one can never wrap out of the fixed-height box. Words alone (a project
        // name, say) end in "…"; a value with an icon in front is only clipped, which short labels never reach.
        '[&>span]:flex [&>span]:min-w-0 [&>span]:items-center [&>span]:gap-2 [&>span]:overflow-hidden',
        '[&_[data-select-text]]:truncate',
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDown className="size-4 shrink-0 text-subtle" aria-hidden />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

export function SelectContent({ className, children, position = 'popper', ...props }: ComponentProps<typeof SelectPrimitive.Content>) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        position={position}
        sideOffset={6}
        collisionPadding={12}
        className={cn(
          'relative z-[80] max-h-(--radix-select-content-available-height) max-w-(--radix-select-content-available-width) min-w-[max(8rem,var(--radix-select-trigger-width))] origin-(--radix-select-content-transform-origin) overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-pop',
          'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
          'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
          className,
        )}
        {...props}
      >
        <SelectPrimitive.Viewport className="max-h-72 p-1.5">{children}</SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

export function SelectItem({ className, children, ...props }: ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      className={cn(
        'relative flex cursor-pointer select-none items-center gap-2 rounded-md py-2 pl-2.5 pr-8 text-sm outline-none transition-colors',
        'data-[highlighted]:bg-accent data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        className,
      )}
      {...props}
    >
      <SelectPrimitive.ItemText asChild>
        {/* What is shown in the box once this item is chosen is a copy of this. In the list the words wrap, so a long name can be read in full;
            in the box they are cut with "…" (see SelectTrigger), and the full text is on hover. */}
        <span className="flex min-w-0 items-center gap-2">
          {typeof children === 'string' ? (
            <span data-select-text title={children} className="min-w-0 [overflow-wrap:anywhere]">
              {children}
            </span>
          ) : (
            children
          )}
        </span>
      </SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator className="absolute right-2.5">
        <Check className="size-4 text-primary" aria-hidden />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}
