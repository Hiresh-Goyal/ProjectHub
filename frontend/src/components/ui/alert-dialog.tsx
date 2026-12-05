import { createContext, useContext, useState, type ComponentProps } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertDialog as AlertDialogPrimitive } from 'radix-ui';
import { popMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { buttonVariants } from './button';

const OpenContext = createContext(false);

export function AlertDialog({ open, defaultOpen = false, onOpenChange, children, ...props }: ComponentProps<typeof AlertDialogPrimitive.Root>) {
  const [internal, setInternal] = useState(defaultOpen);
  const isOpen = open ?? internal;
  return (
    <OpenContext.Provider value={isOpen}>
      <AlertDialogPrimitive.Root
        open={isOpen}
        onOpenChange={(next) => {
          setInternal(next);
          onOpenChange?.(next);
        }}
        {...props}
      >
        {children}
      </AlertDialogPrimitive.Root>
    </OpenContext.Provider>
  );
}

export const AlertDialogTrigger = AlertDialogPrimitive.Trigger;

export function AlertDialogContent({ className, children, ...props }: Omit<ComponentProps<typeof AlertDialogPrimitive.Content>, 'asChild'>) {
  const open = useContext(OpenContext);
  const enter = popMotion(Boolean(useReducedMotion()));
  return (
    <AnimatePresence>
      {open && (
        <AlertDialogPrimitive.Portal forceMount>
          <AlertDialogPrimitive.Overlay asChild forceMount>
            <motion.div
              className="fixed inset-0 z-50 bg-[var(--scrim)]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            />
          </AlertDialogPrimitive.Overlay>
          <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
            <AlertDialogPrimitive.Content asChild forceMount {...props}>
              <motion.div
                className={cn(
                  'pointer-events-auto flex w-full max-w-md flex-col gap-5 rounded-xl border bg-popover p-6 text-popover-foreground shadow-pop',
                  className,
                )}
                initial={enter.initial}
                animate={enter.animate}
                exit={enter.exit}
                transition={enter.transition}
              >
                {children}
              </motion.div>
            </AlertDialogPrimitive.Content>
          </div>
        </AlertDialogPrimitive.Portal>
      )}
    </AnimatePresence>
  );
}

export function AlertDialogHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex flex-col gap-2', className)} {...props} />;
}

export function AlertDialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)} {...props} />;
}

export function AlertDialogTitle({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return <AlertDialogPrimitive.Title className={cn('font-display text-lg font-semibold leading-snug', className)} {...props} />;
}

export function AlertDialogDescription({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return <AlertDialogPrimitive.Description className={cn('text-sm leading-relaxed text-muted-foreground', className)} {...props} />;
}

export function AlertDialogCancel({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Cancel>) {
  return <AlertDialogPrimitive.Cancel className={cn(buttonVariants({ variant: 'outline' }), className)} {...props} />;
}

export function AlertDialogAction({ className, ...props }: ComponentProps<typeof AlertDialogPrimitive.Action>) {
  return <AlertDialogPrimitive.Action className={cn(buttonVariants(), className)} {...props} />;
}
