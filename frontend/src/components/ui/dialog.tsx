import { createContext, useContext, useState, type ComponentProps } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { X } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-media-query';
import { popMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';

/**
 * Dialog built on Radix (focus trap, escape, scroll lock, aria) with Motion for enter/exit.
 * On phones it presents as a bottom sheet; from `sm` up it is a centered panel.
 */
const OpenContext = createContext(false);

export function Dialog({ open, defaultOpen = false, onOpenChange, children, ...props }: ComponentProps<typeof DialogPrimitive.Root>) {
  const [internal, setInternal] = useState(defaultOpen);
  const isOpen = open ?? internal;
  return (
    <OpenContext.Provider value={isOpen}>
      <DialogPrimitive.Root
        open={isOpen}
        onOpenChange={(next) => {
          setInternal(next);
          onOpenChange?.(next);
        }}
        {...props}
      >
        {children}
      </DialogPrimitive.Root>
    </OpenContext.Provider>
  );
}

export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

const sizes = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
} as const;

const SHEET_MOTION = {
  initial: { y: '100%' },
  animate: { y: 0 },
  exit: { y: '100%' },
  transition: { type: 'spring', duration: 0.34, bounce: 0 },
} as const;

interface DialogContentProps extends Omit<ComponentProps<typeof DialogPrimitive.Content>, 'asChild'> {
  size?: keyof typeof sizes;
  showClose?: boolean;
}

export function DialogContent({ className, children, size = 'md', showClose = true, ...props }: DialogContentProps) {
  const open = useContext(OpenContext);
  const mobile = useIsMobile();
  const reduce = Boolean(useReducedMotion());
  // A bottom sheet slides up on phones, a centred panel pops in elsewhere. With reduced motion both just fade.
  const enter = mobile && !reduce ? SHEET_MOTION : popMotion(reduce);

  return (
    <AnimatePresence>
      {open && (
        <DialogPrimitive.Portal forceMount>
          <DialogPrimitive.Overlay asChild forceMount>
            <motion.div
              className="fixed inset-0 z-50 bg-[var(--scrim)]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            />
          </DialogPrimitive.Overlay>
          <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
            <DialogPrimitive.Content asChild forceMount {...props}>
              <motion.div
                data-slot="dialog-content"
                className={cn(
                  'pointer-events-auto relative flex max-h-[92dvh] w-full flex-col overflow-hidden border bg-popover text-popover-foreground shadow-pop',
                  'rounded-t-2xl sm:max-h-[min(88dvh,860px)] sm:rounded-xl',
                  sizes[size],
                  className,
                )}
                initial={enter.initial}
                animate={enter.animate}
                exit={enter.exit}
                transition={enter.transition}
              >
                {children}
                {showClose && (
                  <DialogPrimitive.Close
                    aria-label="Close"
                    className="absolute right-3 top-3 grid size-8 place-items-center rounded-md text-subtle transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <X className="size-4" aria-hidden />
                  </DialogPrimitive.Close>
                )}
              </motion.div>
            </DialogPrimitive.Content>
          </div>
        </DialogPrimitive.Portal>
      )}
    </AnimatePresence>
  );
}

export function DialogHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex flex-col gap-1.5 px-6 pb-2 pt-6 pr-12', className)} {...props} />;
}

export function DialogBody({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('min-h-0 flex-1 overflow-y-auto px-6 py-4', className)} {...props} />;
}

export function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn('flex flex-col-reverse gap-2 border-t bg-popover px-6 py-4 sm:flex-row sm:items-center sm:justify-end', className)}
      {...props}
    />
  );
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn('font-display text-lg font-semibold leading-snug tracking-tight', className)} {...props} />;
}

export function DialogDescription({ className, ...props }: ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn('text-sm text-muted-foreground', className)} {...props} />;
}
