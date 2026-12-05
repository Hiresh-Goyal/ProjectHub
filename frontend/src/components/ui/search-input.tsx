import { useLayoutEffect, useRef } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Input } from './input';

interface SearchInputProps {
  /** The committed value, normally mirrored in the URL. */
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
}

/**
 * A search box whose text lives in the input itself. When the committed value sits in the URL it can
 * lag the keyboard (router updates are transitions), and a controlled input would snap back and
 * drop characters. This one only follows `value` when the person isn't typing, e.g. after
 * "Clear filters".
 */
export function SearchInput({ value, onValueChange, label, placeholder, className }: SearchInputProps) {
  const ref = useRef<HTMLInputElement>(null);

  // A layout effect, so the text resets in the same frame as the results do.
  useLayoutEffect(() => {
    const input = ref.current;
    if (input && document.activeElement !== input && input.value !== value) input.value = value;
  }, [value]);

  return (
    <div className={cn('relative min-w-52 flex-1 sm:max-w-xs', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" aria-hidden />
      <Input
        ref={ref}
        type="search"
        aria-label={label}
        placeholder={placeholder ?? label}
        defaultValue={value}
        onChange={(event) => onValueChange(event.target.value)}
        className="pl-9"
      />
    </div>
  );
}
