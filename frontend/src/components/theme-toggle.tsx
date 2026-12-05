import { useRef } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip } from '@/components/ui/tooltip';
import { useTheme, type ThemePreference } from '@/theme/theme-provider';

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const button = useRef<HTMLButtonElement>(null);

  // The new theme spreads out from the button that was used to ask for it.
  const change = (next: ThemePreference) => {
    const box = button.current?.getBoundingClientRect();
    setTheme(next, box ? { origin: { x: box.left + box.width / 2, y: box.top + box.height / 2 } } : undefined);
  };

  return (
    <DropdownMenu>
      <Tooltip content="Change theme">
        <DropdownMenuTrigger asChild>
          <Button ref={button} variant="ghost" size="icon" className={className} aria-label="Change theme">
            {resolvedTheme === 'dark' ? <Moon aria-hidden /> : <Sun aria-hidden />}
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent className="min-w-40">
        <DropdownMenuRadioGroup value={theme} onValueChange={(v) => change(v as ThemePreference)}>
          <DropdownMenuRadioItem value="light">
            <Sun aria-hidden /> Light
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <Moon aria-hidden /> Dark
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            <Monitor aria-hidden /> System
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
