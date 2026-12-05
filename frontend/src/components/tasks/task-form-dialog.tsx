import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { CircleAlert } from 'lucide-react';
import { errorMessage } from '@/api/errors';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type ProjectId,
  type ProjectResponse,
  type TaskRequest,
  type TaskResponse,
  type TaskStatus,
} from '@/api/types';
import { PriorityGlyph, TaskStatusGlyph } from '@/components/domain/glyphs';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCreateTask, useUpdateTask } from '@/hooks/use-tasks';
import { PRIORITY_META, TASK_STATUS_META, TASK_STATUS_TEXT } from '@/lib/domain';
import type { TaskPrefill } from '@/lib/ai-proposals';
import { parseDateOnly } from '@/lib/format';

const schema = z.object({
  title: z.string().trim().min(1, 'Give the task a title.').max(150, 'Use 150 characters or fewer.'),
  description: z.string().max(1000, 'Use 1,000 characters or fewer.'),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  dueDate: z
    .string()
    .refine((value) => value === '' || (/^\d{4}-\d{2}-\d{2}$/.test(value) && parseDateOnly(value) !== null), 'Enter a valid date.'),
  projectId: z.string().min(1, 'Choose a project.'),
});
type FormValues = z.infer<typeof schema>;

export type TaskFormMode =
  | { kind: 'create'; projectId?: ProjectId | undefined; status?: TaskStatus | undefined; prefill?: TaskPrefill | undefined }
  | { kind: 'edit'; task: TaskResponse };

interface TaskFormDialogProps {
  /** `null` keeps the dialog closed. */
  mode: TaskFormMode | null;
  onClose: () => void;
  /** Projects where the viewer may create tasks. Used for the project picker and to show names. */
  projects: ProjectResponse[];
}

export function TaskFormDialog({ mode, onClose, projects }: TaskFormDialogProps) {
  return (
    <Dialog open={mode !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="md" aria-describedby="task-form-description">
        {mode && <TaskForm mode={mode} projects={projects} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function TaskForm({ mode, projects, onClose }: { mode: TaskFormMode; projects: ProjectResponse[]; onClose: () => void }) {
  const editing = mode.kind === 'edit';
  const create = useCreateTask();
  const update = useUpdateTask();
  const [formError, setFormError] = useState<string | null>(null);

  const initialProject = editing ? mode.task.projectId : (mode.projectId ?? (projects.length === 1 ? projects[0]!.id : undefined));
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: editing
      ? {
          title: mode.task.title,
          description: mode.task.description ?? '',
          status: mode.task.status,
          priority: mode.task.priority,
          dueDate: mode.task.dueDate ?? '',
          projectId: String(mode.task.projectId),
        }
      : {
          title: mode.prefill?.title ?? '',
          description: mode.prefill?.description ?? '',
          status: mode.status ?? 'TODO',
          priority: mode.prefill?.priority ?? 'MEDIUM',
          dueDate: mode.prefill?.dueDate ?? '',
          projectId: initialProject !== undefined ? String(initialProject) : '',
        },
  });

  const description = useWatch({ control, name: 'description' });
  const dueDate = useWatch({ control, name: 'dueDate' });
  const projectLocked = editing || mode.projectId !== undefined || projects.length <= 1;
  const lockedProjectName = projects.find((p) => String(p.id) === String(initialProject))?.name;

  async function onSubmit(values: FormValues) {
    setFormError(null);
    const body: TaskRequest = {
      title: values.title.trim(),
      description: values.description.trim() === '' ? null : values.description,
      status: values.status,
      priority: values.priority,
      dueDate: values.dueDate === '' ? null : values.dueDate,
      projectId: Number(values.projectId) as ProjectId,
    };
    try {
      if (editing) {
        await update.mutateAsync({ id: mode.task.id, body });
        toast.success('Task updated');
      } else {
        await create.mutateAsync(body);
        toast.success('Task created');
      }
      onClose();
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogHeader>
        <DialogTitle>{editing ? 'Edit task' : 'New task'}</DialogTitle>
        <DialogDescription id="task-form-description">
          {editing
            ? 'Changes are saved to the whole task.'
            : mode.prefill
              ? 'Filled in from the assistant’s suggestion. Change anything you like, then create the task.'
              : 'Add a task to a project. You can assign people afterwards.'}
        </DialogDescription>
      </DialogHeader>

      <DialogBody className="grid gap-4">
        <Field label="Title" error={errors.title?.message} required>
          <Input autoFocus placeholder="Design the onboarding flow" autoComplete="off" {...register('title')} />
        </Field>

        <Field
          label="Description"
          optional
          error={errors.description?.message}
          hint={<span className="tabular">{description.length}/1000</span>}
        >
          <Textarea rows={4} placeholder="What needs to happen, and what does done look like?" {...register('description')} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status" error={errors.status?.message}>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>
                        <TaskStatusGlyph status={status} className={TASK_STATUS_TEXT[status]} />
                        {TASK_STATUS_META[status].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Field label="Priority" error={errors.priority?.message}>
            <Controller
              control={control}
              name="priority"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[...TASK_PRIORITIES].reverse().map((priority) => (
                      <SelectItem key={priority} value={priority}>
                        <PriorityGlyph priority={priority} />
                        {PRIORITY_META[priority].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Due date" optional error={errors.dueDate?.message}>
            <Input type="date" {...register('dueDate')} />
          </Field>
          {projectLocked ? (
            <Field label="Project">
              <Input value={lockedProjectName ?? '—'} readOnly disabled aria-readonly />
            </Field>
          ) : (
            <Field label="Project" error={errors.projectId?.message} required>
              <Controller
                control={control}
                name="projectId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a project" />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map((project) => (
                        <SelectItem key={project.id} value={String(project.id)}>
                          {project.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          )}
        </div>
        {dueDate !== '' && (
          <div className="-mt-2">
            <Button type="button" variant="link" className="text-xs" onClick={() => setValue('dueDate', '', { shouldValidate: true, shouldDirty: true })}>
              Remove due date
            </Button>
          </div>
        )}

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
          {editing ? 'Save changes' : 'Create task'}
        </Button>
      </DialogFooter>
    </form>
  );
}
