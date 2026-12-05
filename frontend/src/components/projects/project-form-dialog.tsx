import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { CircleAlert } from 'lucide-react';
import { errorMessage } from '@/api/errors';
import { PROJECT_STATUSES, type ProjectResponse } from '@/api/types';
import { ProjectStatusGlyph } from '@/components/domain/glyphs';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCreateProject, useUpdateProject } from '@/hooks/use-projects';
import { PROJECT_STATUS_META, PROJECT_STATUS_ORDER } from '@/lib/domain';

const schema = z.object({
  name: z.string().trim().min(1, 'Give the project a name.').max(100, 'Use 100 characters or fewer.'),
  status: z.enum(PROJECT_STATUSES),
});
type FormValues = z.infer<typeof schema>;

export type ProjectFormMode = { kind: 'create' } | { kind: 'edit'; project: ProjectResponse };

interface ProjectFormDialogProps {
  mode: ProjectFormMode | null;
  onClose: () => void;
  onSaved?: (project: ProjectResponse) => void;
}

export function ProjectFormDialog({ mode, onClose, onSaved }: ProjectFormDialogProps) {
  return (
    <Dialog open={mode !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="sm">{mode && <ProjectForm mode={mode} onClose={onClose} onSaved={onSaved} />}</DialogContent>
    </Dialog>
  );
}

function ProjectForm({ mode, onClose, onSaved }: { mode: ProjectFormMode; onClose: () => void; onSaved: ProjectFormDialogProps['onSaved'] }) {
  const editing = mode.kind === 'edit';
  const create = useCreateProject();
  const update = useUpdateProject();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: editing ? { name: mode.project.name, status: mode.project.status } : { name: '', status: 'PLANNING' },
  });

  async function onSubmit(values: FormValues) {
    setFormError(null);
    const body = { name: values.name.trim(), status: values.status };
    try {
      const project = editing ? await update.mutateAsync({ id: mode.project.id, body }) : await create.mutateAsync(body);
      toast.success(editing ? 'Project updated' : 'Project created');
      onSaved?.(project);
      onClose();
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogHeader>
        <DialogTitle>{editing ? 'Edit project' : 'New project'}</DialogTitle>
        <DialogDescription>
          {editing ? 'Rename the project or change where it stands.' : 'Projects hold tasks and the people working on them.'}
        </DialogDescription>
      </DialogHeader>

      <DialogBody className="grid gap-4">
        <Field label="Project name" error={errors.name?.message} required>
          <Input autoFocus placeholder="Website relaunch" autoComplete="off" {...register('name')} />
        </Field>
        <Field label="Status" error={errors.status?.message} hint={undefined}>
          <Controller
            control={control}
            name="status"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROJECT_STATUS_ORDER.map((status) => (
                    <SelectItem key={status} value={status}>
                      <ProjectStatusGlyph status={status} />
                      {PROJECT_STATUS_META[status].label}
                      <span className="text-xs text-subtle">{PROJECT_STATUS_META[status].hint}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
        {formError && (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm font-medium text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {formError}
          </p>
        )}
      </DialogBody>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {editing ? 'Save changes' : 'Create project'}
        </Button>
      </DialogFooter>
    </form>
  );
}
