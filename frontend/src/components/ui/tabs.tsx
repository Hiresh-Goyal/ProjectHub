import { createContext, useContext, useEffect, useId, useRef, useState, type ComponentProps } from 'react';
import { motion } from 'motion/react';
import { Tabs as TabsPrimitive } from 'radix-ui';
import { cn } from '@/lib/utils';

const TabsContext = createContext<{ value: string | undefined; group: string }>({ value: undefined, group: '' });

export function Tabs({ value, defaultValue, onValueChange, className, ...props }: ComponentProps<typeof TabsPrimitive.Root>) {
  const group = useId();
  const [internal, setInternal] = useState(defaultValue);
  const current = value ?? internal;
  return (
    <TabsContext.Provider value={{ value: current, group }}>
      <TabsPrimitive.Root
        value={current}
        onValueChange={(next) => {
          setInternal(next);
          onValueChange?.(next);
        }}
        className={cn('flex flex-col gap-5', className)}
        {...props}
      />
    </TabsContext.Provider>
  );
}

export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn('scrollbar-none relative -mx-1 flex items-center gap-1 overflow-x-auto border-b px-1', className)}
      {...props}
    />
  );
}

export function TabsTrigger({ className, children, value, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  const ctx = useContext(TabsContext);
  const active = ctx.value === value;
  const ref = useRef<HTMLButtonElement>(null);

  // On a narrow screen the tab bar scrolls sideways. Keep the selected tab in view, including when the
  // page opens on a later tab. Only the bar scrolls; the page itself never moves.
  useEffect(() => {
    const tab = ref.current;
    const list = tab?.parentElement;
    if (!active || !tab || !list) return;
    const margin = 8;
    if (tab.offsetLeft < list.scrollLeft) list.scrollLeft = Math.max(0, tab.offsetLeft - margin);
    else if (tab.offsetLeft + tab.offsetWidth > list.scrollLeft + list.clientWidth) {
      list.scrollLeft = tab.offsetLeft + tab.offsetWidth - list.clientWidth + margin;
    }
  }, [active]);

  return (
    <TabsPrimitive.Trigger
      ref={ref}
      value={value}
      className={cn(
        'relative inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-2.5 text-sm font-semibold text-muted-foreground sm:px-3',
        'transition-colors hover:text-foreground data-[state=active]:text-foreground',
        '[&_svg]:size-4',
        className,
      )}
      {...props}
    >
      {children}
      {active && (
        <motion.span
          layoutId={`tab-underline-${ctx.group}`}
          className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary"
          transition={{ type: 'spring', duration: 0.35, bounce: 0.1 }}
        />
      )}
    </TabsPrimitive.Trigger>
  );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className={cn('outline-none', className)} {...props} />;
}
