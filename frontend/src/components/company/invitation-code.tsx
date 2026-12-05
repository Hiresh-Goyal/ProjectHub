import { TriangleAlert } from 'lucide-react';
import { CopyButton } from '@/components/feedback/copy-button';

interface InvitationCodeProps {
  code: string;
}

/**
 * Shows a raw invitation code. The backend stores only a SHA-256 hash, so this is the one and
 * only time the code can be displayed; it cannot be fetched again later.
 */
export function InvitationCode({ code }: InvitationCodeProps) {
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 rounded-xl border-2 border-primary/40 bg-primary/5 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <code
          aria-label="Invitation code"
          className="select-all break-all font-mono text-[15px] font-medium leading-relaxed tracking-tight text-foreground"
        >
          {code}
        </code>
        <CopyButton value={code} label="Copy code" successMessage="Invitation code copied" variant="default" />
      </div>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-status-hold" aria-hidden />
        <span>
          Copy it now. ProjectHub keeps only a hash of this code, so it can’t be shown again. If it’s lost, generate a new
          one from the Team page. The old code then stops working.
        </span>
      </p>
    </div>
  );
}
