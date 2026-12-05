import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { CircleAlert, CircleCheck, Info, Loader, TriangleAlert } from 'lucide-react';
import { useTheme } from '@/theme/theme-provider';

export function Toaster(props: ToasterProps) {
  const { resolvedTheme } = useTheme();
  return (
    <Sonner
      theme={resolvedTheme}
      position="bottom-right"
      offset={16}
      mobileOffset={12}
      closeButton
      icons={{
        success: <CircleCheck className="size-4 text-status-active" aria-hidden />,
        error: <CircleAlert className="size-4 text-destructive" aria-hidden />,
        warning: <TriangleAlert className="size-4 text-status-hold" aria-hidden />,
        info: <Info className="size-4 text-primary" aria-hidden />,
        loading: <Loader className="size-4 animate-spin" aria-hidden />,
      }}
      toastOptions={{
        classNames: {
          toast: '!rounded-xl !border !border-border !bg-popover !text-popover-foreground !shadow-pop !font-sans',
          title: '!text-sm !font-semibold',
          description: '!text-[13px] !text-muted-foreground',
          closeButton: '!border-border !bg-popover !text-muted-foreground',
        },
      }}
      {...props}
    />
  );
}
