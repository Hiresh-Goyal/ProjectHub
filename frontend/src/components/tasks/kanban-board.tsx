import { useCallback, useMemo, useState, type ReactNode, type Ref } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core';
import { AnimatePresence, motion } from 'motion/react';
import { GripVertical, Plus } from 'lucide-react';
import type { ProjectId, TaskId, TaskResponse, TaskStatus } from '@/api/types';
import { TaskStatusGlyph } from '@/components/domain/glyphs';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { TASK_STATUS_META, TASK_STATUS_ORDER, TASK_STATUS_TEXT } from '@/lib/domain';
import { cn } from '@/lib/utils';
import { TaskCard } from './task-card';
import { TaskMenu } from './task-menu';

export interface TaskActions {
  onOpen: (task: TaskResponse) => void;
  /** Persists a status change (PATCH /tasks/{id}/status). */
  onMove: (task: TaskResponse, status: TaskStatus) => void;
  /**
   * Whether the viewer may change this task's status: the project's managers, and members assigned to the task. When it says
   * no, the card has no drag handle and no "Move to" menu. Omit it to allow everything.
   */
  canMove?: ((task: TaskResponse) => boolean) | undefined;
  /** Present only when the viewer may edit/delete tasks of that task's project. */
  onEdit?: ((task: TaskResponse) => void) | undefined;
  onDelete?: ((task: TaskResponse) => void) | undefined;
}

interface KanbanBoardProps extends TaskActions {
  tasks: TaskResponse[];
  /** Task IDs whose status change is still being saved. */
  pendingIds: ReadonlySet<TaskId>;
  /** Maps a project to a display name when the board spans several projects. */
  projectNames?: ReadonlyMap<ProjectId, string> | undefined;
  /** Lets a column offer "add a task here". Omit when the viewer can't create tasks. */
  onCreate?: ((status: TaskStatus) => void) | undefined;
  canEdit?: ((task: TaskResponse) => boolean) | undefined;
  /** Shown inside an empty column when filters are hiding tasks. */
  filtered?: boolean;
}

/** Pointer drags resolve by the pointer position; keyboard drags have no pointer, so use rects. */
const collisionDetection: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length > 0 ? hits : rectIntersection(args);
};

/**
 * Arrow Left/Right jump a picked-up card to the neighbouring column. Columns are the only
 * droppables, so this is "move to next/previous status" for keyboard users.
 */
const keyboardColumnGetter: KeyboardCoordinateGetter = (event, { context: { droppableRects, collisionRect, over } }) => {
  if (!collisionRect) return undefined;
  const direction = event.code === 'ArrowRight' ? 1 : event.code === 'ArrowLeft' ? -1 : 0;
  if (direction === 0) return undefined;
  event.preventDefault();

  const currentIndex = Math.max(0, TASK_STATUS_ORDER.indexOf((over?.id as TaskStatus | undefined) ?? 'TODO'));
  const target = TASK_STATUS_ORDER[Math.min(TASK_STATUS_ORDER.length - 1, Math.max(0, currentIndex + direction))]!;
  const rect = droppableRects.get(target);
  if (!rect) return undefined;
  return {
    x: rect.left + (rect.width - collisionRect.width) / 2,
    y: Math.min(Math.max(collisionRect.top, rect.top + 8), Math.max(rect.top + 8, rect.bottom - collisionRect.height)),
  };
};

const EMPTY_COPY: Record<TaskStatus, string> = {
  TODO: 'Nothing waiting.',
  IN_PROGRESS: 'Nothing in progress.',
  COMPLETED: 'Nothing finished yet.',
};

function Column({
  status,
  tasks,
  children,
  onCreate,
  isOver,
  filtered,
}: {
  status: TaskStatus;
  tasks: TaskResponse[];
  children: ReactNode;
  onCreate?: ((status: TaskStatus) => void) | undefined;
  isOver: boolean;
  filtered?: boolean | undefined;
}) {
  const { setNodeRef } = useDroppable({ id: status });
  const meta = TASK_STATUS_META[status];
  const headingId = `column-${status}`;
  return (
    <section
      ref={setNodeRef}
      aria-labelledby={headingId}
      className={cn(
        'flex min-h-56 min-w-0 flex-col rounded-xl border bg-muted/50 transition-colors',
        isOver && 'border-primary/60 bg-primary/5',
      )}
    >
      <header className="flex items-center gap-2 px-3 pb-1 pt-3">
        <TaskStatusGlyph status={status} className={TASK_STATUS_TEXT[status]} />
        <h3 id={headingId} className="font-display text-sm font-semibold">
          {meta.label}
        </h3>
        <span className="tabular rounded-md bg-card px-1.5 py-0.5 text-xs font-semibold text-muted-foreground" aria-label={`${tasks.length} tasks`}>
          {tasks.length}
        </span>
        {onCreate && (
          <Tooltip content={`Add a task to ${meta.label}`}>
            <Button variant="ghost" size="icon-sm" className="ml-auto size-7" aria-label={`Add a task to ${meta.label}`} onClick={() => onCreate(status)}>
              <Plus aria-hidden />
            </Button>
          </Tooltip>
        )}
      </header>
      <ul className="flex flex-1 flex-col gap-2 p-2 pt-1" role="list">
        {children}
        {tasks.length === 0 && (
          <li className="grid flex-1 place-items-center rounded-lg border border-dashed px-3 py-8 text-center text-sm text-subtle">
            {filtered ? 'No tasks match your filters.' : isOver ? 'Drop to move here' : EMPTY_COPY[status]}
          </li>
        )}
      </ul>
    </section>
  );
}

interface DraggableTaskProps extends TaskActions {
  /** AnimatePresence (popLayout) measures exiting items through this ref. */
  ref?: Ref<HTMLLIElement>;
  task: TaskResponse;
  projectName?: string | undefined;
  pending: boolean;
  editable: boolean;
  /** False when the viewer can't change this task's status, so it can't be dragged or moved from the menu either. */
  movable: boolean;
}

function DraggableTask({ ref, task, projectName, pending, editable, movable, onOpen, onMove, onEdit, onDelete }: DraggableTaskProps) {
  // A disabled draggable gets no listeners, so the card simply doesn't respond to a drag.
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({ id: task.id, disabled: !movable });

  return (
    <motion.li
      ref={ref}
      layout="position"
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
      transition={{ type: 'spring', duration: 0.32, bounce: 0 }}
    >
      {/* Pointer/touch drags start anywhere on the card; the keyboard handle (beside the menu) is the only
          focusable activator, so Space/Enter on the title or menu never starts a drag. */}
      <div ref={setNodeRef} {...listeners} className="touch-manipulation">
        <TaskCard
          task={task}
          projectName={projectName}
          pending={pending}
          ghost={isDragging}
          onOpen={onOpen}
          actions={
            <>
              {movable && (
                <button
                  ref={setActivatorNodeRef}
                  type="button"
                  {...attributes}
                  aria-label={`Move ${task.title}`}
                  className="hidden size-7 shrink-0 cursor-grab touch-none place-items-center rounded-md text-subtle opacity-0 outline-none transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100 pointer-fine:grid"
                >
                  <GripVertical className="size-4" aria-hidden />
                </button>
              )}
              <TaskMenu
                task={task}
                onMove={movable ? onMove : undefined}
                onEdit={editable ? onEdit : undefined}
                onDelete={editable ? onDelete : undefined}
              />
            </>
          }
        />
      </div>
    </motion.li>
  );
}

export function KanbanBoard({ tasks, pendingIds, projectNames, onCreate, canEdit, canMove, filtered, onOpen, onMove, onEdit, onDelete }: KanbanBoardProps) {
  const [activeId, setActiveId] = useState<TaskId | null>(null);
  const [overId, setOverId] = useState<TaskStatus | null>(null);

  const sensors = useSensors(
    // A few pixels of travel before a drag starts, so plain clicks still open the card.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Long-press on touch, so vertical scrolling is never hijacked.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboardColumnGetter }),
  );

  const byStatus = useMemo(() => {
    const groups: Record<TaskStatus, TaskResponse[]> = { TODO: [], IN_PROGRESS: [], COMPLETED: [] };
    for (const task of tasks) groups[task.status].push(task);
    return groups;
  }, [tasks]);

  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const activeTask = activeId !== null ? taskById.get(activeId) : undefined;

  const handleStart = useCallback((event: DragStartEvent) => setActiveId(event.active.id as TaskId), []);
  const handleOver = useCallback((event: { over: { id: unknown } | null }) => {
    setOverId((event.over?.id as TaskStatus | undefined) ?? null);
  }, []);
  const handleEnd = useCallback(
    (event: DragEndEvent) => {
      const task = taskById.get(event.active.id as TaskId);
      const target = event.over?.id as TaskStatus | undefined;
      setActiveId(null);
      setOverId(null);
      if (task && target && target !== task.status && (canMove?.(task) ?? true)) onMove(task, target);
    },
    [canMove, onMove, taskById],
  );
  const handleCancel = useCallback(() => {
    setActiveId(null);
    setOverId(null);
  }, []);

  const announcements = useMemo<Announcements>(() => {
    const title = (id: unknown) => taskById.get(id as TaskId)?.title ?? 'task';
    const column = (id: unknown) => TASK_STATUS_META[id as TaskStatus]?.label ?? 'a column';
    return {
      onDragStart: ({ active }) => `Picked up ${title(active.id)}. Use the left and right arrow keys to choose a column.`,
      onDragOver: ({ active, over }) => (over ? `${title(active.id)} is over ${column(over.id)}.` : `${title(active.id)} is not over a column.`),
      onDragEnd: ({ active, over }) => (over ? `Dropped ${title(active.id)} in ${column(over.id)}.` : `Dropped ${title(active.id)}. It was not moved.`),
      onDragCancel: ({ active }) => `Cancelled. ${title(active.id)} was not moved.`,
    };
  }, [taskById]);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleStart}
      onDragOver={handleOver}
      onDragEnd={handleEnd}
      onDragCancel={handleCancel}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            'To pick up a task, press Space or Enter. Use the left and right arrow keys to move it between columns, then press Space or Enter to drop it, or Escape to cancel.',
        },
      }}
    >
      <div className="grid gap-3 md:grid-cols-3">
        {TASK_STATUS_ORDER.map((status) => (
          <Column
            key={status}
            status={status}
            tasks={byStatus[status]}
            onCreate={onCreate}
            isOver={overId === status && activeTask?.status !== status}
            filtered={filtered}
          >
            <AnimatePresence initial={false} mode="popLayout">
              {byStatus[status].map((task) => (
                <DraggableTask
                  key={task.id}
                  task={task}
                  projectName={projectNames?.get(task.projectId)}
                  pending={pendingIds.has(task.id)}
                  editable={canEdit ? canEdit(task) : false}
                  movable={canMove ? canMove(task) : true}
                  onOpen={onOpen}
                  onMove={onMove}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </AnimatePresence>
          </Column>
        ))}
      </div>

      {/* No drop animation: the card re-appears in its new column with its own enter motion. */}
      <DragOverlay dropAnimation={null}>
        {activeTask ? <TaskCard task={activeTask} projectName={projectNames?.get(activeTask.projectId)} floating className="w-full" /> : null}
      </DragOverlay>
    </DndContext>
  );
}
