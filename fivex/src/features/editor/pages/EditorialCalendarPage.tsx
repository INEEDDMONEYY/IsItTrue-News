
import { useMemo, useState } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileText,
  BriefcaseBusiness,
  Clock3,
  ClipboardList,
  ArrowUpRight,
  AlertCircle,
  LayoutGrid,
  ListTodo,
  CalendarCheck,
} from 'lucide-react'

import { Link } from 'react-router-dom'
import { PageLoader } from '@/components/loaders/PageLoader'
import { LoaderState } from '@/components/loaders/LoaderState'
import { Pagination } from '@/components/ui/Pagination'
import { usePagination } from '@/hooks/usePagination'
import { WorkflowCard } from '../components/EditorialCalendar'
import { useEditorialCalendar } from '../hooks/useEditorialCalendar'
import {
  ARTICLE_EDITORIAL_STAGES,
  INVESTIGATION_WORKFLOW_STAGES,
  articleStageLabels,
  investigationStageLabels,
} from '../types/calendar.types'
import type {
  ArticleEditorialStage,
  InvestigationWorkflowStage,
  EditorialCalendarItem,
  EditorialWorkflowUpdate,
} from '../types/calendar.types'

type CalendarView = 'month' | 'week' | 'day'
type DashboardPanel = 'calendar' | 'board' | 'investigations'

const articleStages: readonly ArticleEditorialStage[] = ARTICLE_EDITORIAL_STAGES
const investigationStages: readonly InvestigationWorkflowStage[] =
  INVESTIGATION_WORKFLOW_STAGES

const weekdayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function addDays(date: Date, amount: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

function startOfWeek(date: Date): Date {
  const monday = new Date(date)
  monday.setHours(0, 0, 0, 0)
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  return monday
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function dateLabel(
  date: Date,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(undefined, options).format(date)
}

function deadlineKey(
  item: EditorialCalendarItem,
): string | undefined {
  if (item.kind === 'claim') return item.dueAt?.slice(0, 10)
  if (item.kind === 'article' && item.status === 'published') return item.publishedAt?.slice(0, 10)
  return item.editorialDeadline?.slice(0, 10)
}

function workflowKey(item: EditorialCalendarItem): string {
  const stage =
    item.kind === 'article'
      ? item.editorialStage
      : item.kind === 'investigation'
        ? item.workflowStage
        : 'claim'

  return `${item.id}:${stage}:${deadlineKey(item) ?? ''}`
}

function orderByDeadline(
  items: EditorialCalendarItem[],
): EditorialCalendarItem[] {
  return [...items].sort((left, right) => {
    const leftDeadline = deadlineKey(left) ?? '9999-12-31'
    const rightDeadline = deadlineKey(right) ?? '9999-12-31'

    return (
      leftDeadline.localeCompare(rightDeadline) ||
      left.title.localeCompare(right.title)
    )
  })
}

function isOverdue(item: EditorialCalendarItem): boolean {
  if (item.kind === 'claim') {
    if (!item.dueAt) return false
    const deadline = new Date(item.dueAt)
    deadline.setUTCHours(23, 59, 59, 999)
    return deadline.getTime() < Date.now()
  }
  if (!item.editorialDeadline) return false

  const deadline = new Date(item.editorialDeadline)
  const today = new Date()

  deadline.setHours(0, 0, 0, 0)
  today.setHours(0, 0, 0, 0)

  return deadline < today
}

/* Shared metric card */

function CalendarStat({
  label,
  value,
  description,
  icon: Icon,
  featured = false,
}: {
  label: string
  value: number
  description: string
  icon: typeof CalendarDays
  featured?: boolean
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl border p-4 sm:p-5 ${
        featured
          ? 'border-transparent bg-brand-gradient text-on-brand shadow-sm'
          : 'border-card-border bg-card text-heading'
      }`}
    >
      {featured && (
        <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10 blur-2xl" />
      )}

      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p
            className={`text-xs font-medium ${
              featured
                ? 'text-on-brand opacity-90'
                : 'text-text-muted'
            }`}
          >
            {label}
          </p>

          <p className="mt-3 text-3xl font-bold tabular-nums">
            {value}
          </p>

          <p
            className={`mt-1 text-[10px] ${
              featured
                ? 'text-on-brand opacity-80'
                : 'text-text-muted'
            }`}
          >
            {description}
          </p>
        </div>

        <div
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
            featured
              ? 'bg-white/15'
              : 'bg-accent/10 text-accent'
          }`}
        >
          <Icon size={19} />
        </div>
      </div>
    </div>
  )
}

/* Section wrapper */

function CalendarSection({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <section className="min-w-0 rounded-xl border border-card-border bg-card p-4 shadow-sm sm:p-5">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-heading">
          {title}
        </h2>

        {description && (
          <p className="mt-1 text-xs leading-relaxed text-text-muted">
            {description}
          </p>
        )}
      </div>

      <div className="mt-5">{children}</div>
    </section>
  )
}

/* Calendar event */

function CalendarItem({
  item,
}: {
  item: EditorialCalendarItem
}) {
  const stage =
    item.kind === 'article'
      ? item.status === 'published' ? 'Approved & published' : articleStageLabels[item.editorialStage]
      : item.kind === 'investigation'
        ? investigationStageLabels[item.workflowStage]
        : 'Fact-check claim'

  const overdue = isOverdue(item)

  return (
    <div
      className={`truncate rounded-md border px-2 py-1.5 text-left text-[10px] transition-colors ${
        overdue
          ? 'border-destructive/20 bg-destructive/10 text-destructive'
          : item.kind === 'claim'
            ? 'border-sky-300/60 bg-sky-100/80 text-sky-800'
            : item.kind === 'article'
              ? 'border-accent/20 bg-accent/10 text-accent'
              : 'border-card-border bg-muted/50 text-heading'
      }`}
      title={`${item.title} · ${stage}`}
    >
      <span className="font-semibold">{item.title}</span>

      <span className="ml-1 hidden sm:inline opacity-80">
        · {stage}
      </span>
    </div>
  )
}

/* Calendar grid */

function CalendarGrid({
  view,
  selectedDate,
  items,
  onSelectDate,
}: {
  view: CalendarView
  selectedDate: Date
  items: EditorialCalendarItem[]
  onSelectDate: (date: Date) => void
}) {
  const visibleDates = useMemo(() => {
    if (view === 'day') return [selectedDate]

    if (view === 'week') {
      return Array.from(
        { length: 7 },
        (_, index) => addDays(startOfWeek(selectedDate), index),
      )
    }

    const firstOfMonth = new Date(
      selectedDate.getFullYear(),
      selectedDate.getMonth(),
      1,
    )

    const firstCell = startOfWeek(firstOfMonth)

    return Array.from(
      { length: 42 },
      (_, index) => addDays(firstCell, index),
    )
  }, [view, selectedDate])

  const eventsByDate = useMemo(() => {
    const map = new Map<string, EditorialCalendarItem[]>()

    for (const item of orderByDeadline(items)) {
      const key = deadlineKey(item)
      if (!key) continue

      map.set(key, [...(map.get(key) ?? []), item])
    }

    return map
  }, [items])

  return (
    <div className="overflow-hidden rounded-xl border border-card-border bg-card">
      {view !== 'day' && (
        <div className="grid grid-cols-7 border-b border-card-border bg-muted/30">
          {weekdayLabels.map((day) => (
            <div
              key={day}
              className="border-r border-card-border px-1 py-3 text-center text-[10px] font-semibold uppercase tracking-wide text-text-muted last:border-r-0 sm:text-xs"
            >
              {day}
            </div>
          ))}
        </div>
      )}

      <div
        className={
          view === 'day'
            ? 'divide-y divide-card-border'
            : 'grid grid-cols-7'
        }
      >
        {visibleDates.map((date) => {
          const events = eventsByDate.get(dateKey(date)) ?? []

          const isOutOfMonth =
            view === 'month' &&
            date.getMonth() !== selectedDate.getMonth()

          const isSelected =
            dateKey(date) === dateKey(selectedDate)

          const isToday =
            dateKey(date) === dateKey(new Date())

          const visibleLimit = view === 'month' ? 3 : 12

          return (
            <button
              key={dateKey(date)}
              type="button"
              onClick={() => onSelectDate(date)}
              aria-pressed={isSelected}
              aria-label={`${dateLabel(date, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}, ${events.length} deadlines`}
              className={`min-h-24 border-b border-r border-card-border p-1.5 text-left transition-colors hover:bg-muted/40 sm:min-h-28 sm:p-2 ${
                view === 'day' ? 'min-h-36 sm:min-h-40' : ''
              } ${
                isOutOfMonth
                  ? 'bg-muted/20'
                  : 'bg-card'
              } ${
                isSelected
                  ? 'ring-2 ring-inset ring-accent'
                  : ''
              }`}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
                <span
                  className={`flex size-7 items-center justify-center rounded-full text-xs font-semibold ${
                    isToday
                      ? 'bg-brand-gradient text-on-brand'
                      : isOutOfMonth
                        ? 'text-text-muted/50'
                        : 'text-heading'
                  }`}
                >
                  {view === 'day'
                    ? dateLabel(date, {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : date.getDate()}
                </span>

                {events.length > 0 && (
                  <span className="text-[9px] tabular-nums text-text-muted sm:text-[10px]">
                    {events.length} due
                  </span>
                )}
              </div>

              <div
                className={
                  view === 'day'
                    ? 'grid gap-2 sm:grid-cols-2'
                    : 'grid gap-1'
                }
              >
                {events.slice(0, visibleLimit).map((item) => (
                  <CalendarItem
                    key={`${item.kind}:${item.id}`}
                    item={item}
                  />
                ))}

                {events.length > visibleLimit && (
                  <span className="text-[9px] font-medium text-accent">
                    +{events.length - visibleLimit} more
                  </span>
                )}

                {view === 'day' && events.length === 0 && (
                  <span className="py-5 text-sm text-card-text-muted">
                    No deadlines scheduled.
                  </span>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* Date navigation */

function monthHeading(date: Date): string {
  return dateLabel(date, {
    month: 'long',
    year: 'numeric',
  })
}

function rangeHeading(view: CalendarView, date: Date): string {
  if (view === 'month') return monthHeading(date)

  if (view === 'day') {
    return dateLabel(date, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const start = startOfWeek(date)
  const end = addDays(start, 6)

  return `${dateLabel(start, {
    month: 'short',
    day: 'numeric',
  })} – ${dateLabel(end, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`
}

function shiftDate(
  view: CalendarView,
  date: Date,
  direction: -1 | 1,
): Date {
  if (view === 'month') {
    return new Date(
      date.getFullYear(),
      date.getMonth() + direction,
      1,
    )
  }

  if (view === 'week') {
    return addDays(date, direction * 7)
  }

  return addDays(date, direction)
}

/* Calendar panel */

function CalendarPanel({
  items,
  onSave,
  isSaving,
}: {
  items: EditorialCalendarItem[]
  onSave: (workflow: EditorialWorkflowUpdate) => Promise<void>
  isSaving: boolean
}) {
  const [view, setView] = useState<CalendarView>('month')
  const [selectedDate, setSelectedDate] = useState(() => new Date())

  const datedItems = items.filter(
    (item) => Boolean(deadlineKey(item)),
  )

  const unscheduledItems = [...items]
    .filter((item) =>
      item.kind !== 'claim' &&
      (
        !deadlineKey(item) ||
        (item.kind === 'article' && item.editorialStage === 'fact_checking')
      ),
    )
    .sort((left, right) => {
      const leftDeadline = deadlineKey(left)
      const rightDeadline = deadlineKey(right)

      if (leftDeadline && !rightDeadline) return -1
      if (!leftDeadline && rightDeadline) return 1
      if (leftDeadline && rightDeadline) {
        return leftDeadline.localeCompare(rightDeadline) || left.title.localeCompare(right.title)
      }
      return left.title.localeCompare(right.title)
    })
  const unscheduledResetKey = unscheduledItems.map(workflowKey).join('|')
  const {
    page: unscheduledPage,
    setPage: setUnscheduledPage,
    totalPages: unscheduledTotalPages,
    paginatedItems: paginatedUnscheduledItems,
  } = usePagination(unscheduledItems, 6, unscheduledResetKey)

  return (
    <div className="space-y-5">

      {/* Calendar controls */}

      <CalendarSection
        title="Publication calendar"
        description="Navigate editorial deadlines and scheduled workflow milestones."
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-label="Previous period"
              onClick={() =>
                setSelectedDate((date) =>
                  shiftDate(view, date, -1),
                )
              }
              className="flex size-9 items-center justify-center rounded-xl border border-border text-text-muted transition-colors hover:bg-muted hover:text-heading"
            >
              <ChevronLeft size={17} />
            </button>

            <button
              type="button"
              onClick={() => setSelectedDate(new Date())}
              className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text-muted transition-colors hover:bg-muted hover:text-heading"
            >
              Today
            </button>

            <button
              type="button"
              aria-label="Next period"
              onClick={() =>
                setSelectedDate((date) =>
                  shiftDate(view, date, 1),
                )
              }
              className="flex size-9 items-center justify-center rounded-xl border border-border text-text-muted transition-colors hover:bg-muted hover:text-heading"
            >
              <ChevronRight size={17} />
            </button>

            <h3 className="ml-1 text-base font-bold text-heading sm:text-lg">
              {rangeHeading(view, selectedDate)}
            </h3>
          </div>

          <div
            className="flex w-fit rounded-xl border border-border bg-muted/30 p-1"
            aria-label="Calendar view"
          >
            {(['month', 'week', 'day'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={view === mode}
                onClick={() => setView(mode)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold capitalize transition-all ${
                  view === mode
                    ? 'bg-brand-gradient text-on-brand shadow-sm'
                    : 'text-text-muted hover:text-heading'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <CalendarGrid
            view={view}
            selectedDate={selectedDate}
            items={datedItems}
            onSelectDate={setSelectedDate}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-4 text-[10px] text-text-muted">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-accent" />
              Articles
            </span>

            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-text-muted" />
              Investigations
            </span>

            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-destructive" />
              Overdue
            </span>
          </div>

          <p className="text-[10px] text-text-muted">
            {datedItems.length} scheduled workflow{' '}
            {datedItems.length === 1 ? 'item' : 'items'}
            {isSaving && ' · Saving changes…'}
          </p>
        </div>
      </CalendarSection>

      {/* Unscheduled workflow */}

      <CalendarSection
        title="Unscheduled workflow"
        description="Items without an assigned editorial deadline."
      >
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-card-border bg-muted/20 p-4">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <Clock3 size={19} />
          </div>

          <div>
            <p className="text-sm font-semibold text-heading">
              {unscheduledItems.length} unscheduled{' '}
              {unscheduledItems.length === 1 ? 'item' : 'items'}
            </p>

            <p className="mt-0.5 text-xs text-text-muted">
              Deadlines are automatically assigned when workflow stages change.
            </p>
          </div>
        </div>

        {unscheduledItems.length ? (
          <>
            <div className="grid gap-3 lg:grid-cols-2">
              {paginatedUnscheduledItems.map((item) => (
                <WorkflowCard
                  key={workflowKey(item)}
                  item={item}
                  onSave={onSave}
                  isSaving={isSaving}
                />
              ))}
            </div>
            <Pagination
              page={unscheduledPage}
              totalPages={unscheduledTotalPages}
              onPageChange={setUnscheduledPage}
            />
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-card-border bg-muted/20 p-8 text-center">
            <CalendarCheck
              size={25}
              className="mx-auto text-accent"
            />

            <p className="mt-3 text-sm font-semibold text-heading">
              Everything is scheduled
            </p>

            <p className="mt-1 text-xs text-text-muted">
              Every workflow item currently has a deadline.
            </p>
          </div>
        )}
      </CalendarSection>
    </div>
  )
}

/* Editorial board */

function EditorialStageStack({
  items,
  onSave,
  isSaving,
}: {
  items: EditorialCalendarItem[]
  onSave: (workflow: EditorialWorkflowUpdate) => Promise<void>
  isSaving: boolean
}) {
  const [index, setIndex] = useState(0)
  const safeIndex = items.length ? Math.min(index, items.length - 1) : 0
  const currentItem = items[safeIndex]

  const cycle = (direction: -1 | 1) => {
    if (items.length < 2) return
    setIndex((items.length + safeIndex + direction) % items.length)
  }

  if (!currentItem) return null

  return (
    <div>
      <div className="relative mx-1 pb-2" aria-live="polite">
        {items.length > 2 && (
          <div className="absolute inset-x-3 -bottom-1 top-2 rounded-xl border border-card-border bg-muted/40 shadow-sm" />
        )}
        {items.length > 1 && (
          <div className="absolute inset-x-1.5 -bottom-0.5 top-1 rounded-xl border border-card-border bg-muted/60 shadow-sm" />
        )}
        <div className="relative z-10">
          <WorkflowCard
            key={workflowKey(currentItem)}
            item={currentItem}
            onSave={onSave}
            isSaving={isSaving}
          />
        </div>
      </div>

      {items.length > 1 && (
        <div className="mt-3 flex items-center justify-between px-1">
          <button
            type="button"
            aria-label="Previous article in this stage"
            onClick={() => cycle(-1)}
            className="flex size-8 items-center justify-center rounded-lg border border-border text-text-muted transition-colors hover:bg-muted hover:text-heading"
          >
            <ChevronLeft size={16} />
          </button>

          <p className="text-[10px] font-semibold tabular-nums text-text-muted">
            {safeIndex + 1} of {items.length}
          </p>

          <button
            type="button"
            aria-label="Next article in this stage"
            onClick={() => cycle(1)}
            className="flex size-8 items-center justify-center rounded-lg border border-border text-text-muted transition-colors hover:bg-muted hover:text-heading"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  )
}

function EditorialBoard({
  items,
  onSave,
  isSaving,
}: {
  items: EditorialCalendarItem[]
  onSave: (workflow: EditorialWorkflowUpdate) => Promise<void>
  isSaving: boolean
}) {
  const articles = orderByDeadline(
    items.filter((item) => item.kind === 'article'),
  )

  return (
    <section aria-label="Editorial board" className="space-y-5">
      <div className="rounded-xl border border-card-border bg-card p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <LayoutGrid size={19} />
          </div>

          <div>
            <h2 className="text-base font-semibold text-heading">
              Editorial board
            </h2>

            <p className="mt-1 text-xs text-text-muted">
              Review article distribution across the editorial workflow.
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-text-muted">
          Workflow changes and deadlines are managed through the existing
          editorial controls. Published status is handled automatically.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-2 2xl:grid-cols-3">
        {articleStages.map((stage) => {
          const laneItems = articles.filter(
            (item) =>
              item.kind === 'article' &&
              item.editorialStage === stage,
          )

          return (
            <section
              key={stage}
              className="min-w-0 overflow-hidden rounded-xl border border-card-border bg-card"
            >
              <div className="flex items-center justify-between gap-3 border-b border-card-border bg-muted/30 p-4">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-heading">
                    {articleStageLabels[stage]}
                  </h3>

                  <p className="mt-0.5 text-[10px] text-text-muted">
                    Articles in this stage
                  </p>
                </div>

                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-xs font-bold tabular-nums text-accent">
                  {laneItems.length}
                </span>
              </div>

              <div className="p-3">
                {laneItems.length ? (
                  <EditorialStageStack
                    items={laneItems}
                    onSave={onSave}
                    isSaving={isSaving}
                  />
                ) : (
                  <div className="rounded-xl border border-dashed border-card-border bg-muted/20 py-8 text-center">
                    <FileText
                      size={20}
                      className="mx-auto text-text-muted"
                    />

                    <p className="mt-2 text-xs text-text-muted">
                      No articles in this stage.
                    </p>
                  </div>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </section>
  )
}

/* Investigation timeline */

function InvestigationTimeline({
  items,
  onSave,
  isSaving,
}: {
  items: EditorialCalendarItem[]
  onSave: (workflow: EditorialWorkflowUpdate) => Promise<void>
  isSaving: boolean
}) {
  const investigations = orderByDeadline(
    items.filter((item) => item.kind === 'investigation'),
  )

  return (
    <section aria-label="Investigation timeline" className="space-y-5">
      <div className="rounded-xl border border-card-border bg-card p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <BriefcaseBusiness size={19} />
          </div>

          <div>
            <h2 className="text-base font-semibold text-heading">
              Investigation timeline
            </h2>

            <p className="mt-1 text-xs text-text-muted">
              Monitor investigations across their workflow phases.
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-text-muted">
          Investigation deadlines are automatically assigned when a workflow
          phase changes.
        </p>
      </div>

      <div className="space-y-4">
        {investigationStages.map((stage, index) => {
          const laneItems = investigations.filter(
            (item) =>
              item.kind === 'investigation' &&
              item.workflowStage === stage,
          )

          return (
            <section
              key={stage}
              className="overflow-hidden rounded-xl border border-card-border bg-card"
            >
              <div className="flex items-center justify-between gap-3 border-b border-card-border bg-muted/30 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-gradient text-sm font-bold text-on-brand">
                    {index + 1}
                  </span>

                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-heading">
                      {investigationStageLabels[stage]}
                    </h3>

                    <p className="mt-0.5 text-[10px] text-text-muted">
                      Investigation phase
                    </p>
                  </div>
                </div>

                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-xs font-bold tabular-nums text-accent">
                  {laneItems.length}
                </span>
              </div>

              <div className="p-3">
                {laneItems.length ? (
                  <div className="grid gap-3 md:grid-cols-2">
                    {laneItems.map((item) => (
                      <WorkflowCard
                        key={workflowKey(item)}
                        item={item}
                        onSave={onSave}
                        isSaving={isSaving}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-card-border bg-muted/20 py-6 text-center">
                    <ClipboardList
                      size={20}
                      className="mx-auto text-text-muted"
                    />

                    <p className="mt-2 text-xs text-text-muted">
                      No investigations in this phase.
                    </p>
                  </div>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </section>
  )
}

/* Main page */

export function EditorialCalendarPage() {
  const [panel, setPanel] = useState<DashboardPanel>('calendar')

  const {
    items,
    isLoading,
    isError,
    updateWorkflow,
    isSaving,
    updateError,
    changeNotice,
    dismissChangeNotice,
  } = useEditorialCalendar()

  if (isLoading) {
    return <PageLoader label="Loading editorial workflows..." />
  }

  if (isError) {
    return (
      <LoaderState
        compact
        alert
        message="Couldn't load editorial workflows. Please refresh and try again."
      />
    )
  }

  const articleItems = items.filter(
    (item) => item.kind === 'article',
  )

  const investigationItems = items.filter(
    (item) => item.kind === 'investigation',
  )

  const scheduledItems = items.filter(
    (item) => item.kind !== 'claim' && Boolean(deadlineKey(item)),
  )

  const unscheduledItems = items.filter(
    (item) => item.kind !== 'claim' && !deadlineKey(item),
  )

  const overdueItems = scheduledItems.filter(isOverdue)

  const tabs: {
    id: DashboardPanel
    label: string
    icon: typeof CalendarDays
  }[] = [
    {
      id: 'calendar',
      label: 'Calendar',
      icon: CalendarDays,
    },
    {
      id: 'board',
      label: 'Editorial board',
      icon: LayoutGrid,
    },
    {
      id: 'investigations',
      label: 'Investigation timeline',
      icon: BriefcaseBusiness,
    },
  ]

  return (
    <div className="space-y-5 pb-6">

      {/* Dashboard header */}

      <header className="relative overflow-hidden rounded-xl bg-brand-gradient p-5 text-on-brand shadow-sm sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-16 size-56 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 right-1/3 size-40 rounded-full bg-white/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1">
              <CalendarDays size={13} />

              <span className="text-[10px] font-semibold uppercase tracking-wider">
                Editorial workflow
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Editorial Calendar
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-relaxed opacity-85">
              Coordinate article deadlines, oversee editorial stages, and
              track investigations as they progress through the newsroom.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/dashboard/work-space"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-semibold transition-colors hover:bg-white/20"
            >
              <ListTodo size={15} />
              Workspace Hub
              <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </header>

      {/* Summary metrics */}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <CalendarStat
          label="Scheduled items"
          value={scheduledItems.length}
          description="Items with editorial deadlines"
          icon={CalendarCheck}
          featured
        />

        <CalendarStat
          label="Unscheduled items"
          value={unscheduledItems.length}
          description="Items without assigned deadlines"
          icon={Clock3}
        />

        <CalendarStat
          label="Articles"
          value={articleItems.length}
          description="Articles across editorial stages"
          icon={FileText}
        />

        <CalendarStat
          label="Investigations"
          value={investigationItems.length}
          description="Investigations across workflow phases"
          icon={BriefcaseBusiness}
        />
      </div>

      {/* Workflow status notice */}

      {changeNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-sky-300/60 bg-card p-4 shadow-xl"
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
            <CalendarCheck size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-heading">Editorial calendar updated</p>
            <p className="mt-0.5 text-xs leading-relaxed text-text-muted">
              Your calendar changes have been saved.
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss calendar update notification"
            onClick={dismissChangeNotice}
            className="text-text-muted transition-colors hover:text-heading"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      )}

      {updateError && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-disputed"
        >
          <AlertCircle size={18} className="shrink-0" />

          <span>
            Couldn't save that workflow update. Please try again.
          </span>
        </div>
      )}

      {/* Overdue notice */}

      {overdueItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/25 bg-destructive/5 p-4">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <AlertCircle size={18} />
            </div>

            <div>
              <p className="text-sm font-semibold text-heading">
                Overdue deadlines
              </p>

              <p className="mt-0.5 text-xs text-text-muted">
                {overdueItems.length} workflow{' '}
                {overdueItems.length === 1 ? 'item requires' : 'items require'}{' '}
                attention.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPanel('calendar')}
            className="text-xs font-semibold text-destructive hover:underline"
          >
            Review calendar
          </button>
        </div>
      )}

      {/* Navigation tabs */}

      <div className="rounded-xl border border-card-border bg-card p-2">
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Editorial views"
        >
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={panel === id}
              aria-controls="editorial-calendar-panel"
              onClick={() => setPanel(id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all ${
                panel === id
                  ? 'bg-brand-gradient text-on-brand shadow-sm'
                  : 'text-text-muted hover:bg-muted hover:text-heading'
              }`}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Active panel */}

      <div
        id="editorial-calendar-panel"
        role="tabpanel"
        className="min-w-0"
      >
        {panel === 'calendar' && (
          <CalendarPanel
            items={items}
            onSave={updateWorkflow}
            isSaving={isSaving}
          />
        )}

        {panel === 'board' && (
          <EditorialBoard
            items={items}
            onSave={updateWorkflow}
            isSaving={isSaving}
          />
        )}

        {panel === 'investigations' && (
          <InvestigationTimeline
            items={items}
            onSave={updateWorkflow}
            isSaving={isSaving}
          />
        )}
      </div>
    </div>
  )
}
