
import { useEffect, useId, useMemo, useState, type ReactNode, type ElementType } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  CalendarDays,
  Clock3,
  FileText,
  BriefcaseBusiness,
  ShieldCheck,
  Users,
  Activity,
  AlertCircle,
  ClipboardList,
  ChartNoAxesCombined,
} from 'lucide-react'

import { useAuth } from '@/app/providers/AuthProvider'
import {
  articleStageLabels,
  investigationStageLabels,
  type ArticleEditorialStage,
} from '../types/calendar.types'
import { claimStatusLabels, CLAIM_STATUSES } from '../types/claim.types'
import { useWorkspaceOverview } from '../hooks/useWorkspaceOverview'
import {
  buildWorkItems,
  countArticlesByStage,
  countClaimsByStatus,
  countInvestigationsByStage,
  selectPriorityTasks,
  selectUpcomingDeadlines,
  summarizeWorkload,
  UPCOMING_WINDOW_DAYS,
  type WorkItem,
  type WorkloadCounts,
  type WorkspaceSnapshot,
} from '../utils/workspaceOverview'

const PRIORITY_LIMIT = 15
const DEADLINE_LIMIT = 8
const ARTICLE_STAGES = Object.keys(articleStageLabels) as ArticleEditorialStage[]

function formatDate(value: string | undefined): string {
  return value ? new Date(value).toLocaleDateString() : 'No date'
}

function formatTime(value: number): string {
  return new Date(value).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
}

/* Shared dashboard panel */

export function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="min-w-0 rounded-xl border border-card-border bg-card p-5 shadow-sm transition-shadow duration-200 hover:shadow-md sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="text-base font-semibold tracking-tight text-heading"
          >
            {title}
          </h2>

          {description && (
            <p className="mt-1 text-xs leading-relaxed text-text-muted">
              {description}
            </p>
          )}
        </div>
      </div>

      <div className="mt-5">{children}</div>
    </section>
  )
}

/* Notifications */

export function Notice({
  tone,
  children,
}: {
  tone: 'info' | 'error'
  children: ReactNode
}) {
  const styles =
    tone === 'error'
      ? 'border-destructive/30 bg-destructive/5 text-destructive'
      : 'border-border bg-muted/30 text-text-muted'

  return (
    <div className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${styles}`}>
      {children}
    </div>
  )
}

/* Workload statistics */

export function WorkloadGrid({ counts }: { counts: WorkloadCounts }) {
  const cells: Array<[string, number]> = [
    ['Open articles', counts.openArticles],
    ['Open investigations', counts.openInvestigations],
    ['Open claims', counts.openClaims],
    ['Overdue', counts.overdue],
    ['Escalated claims', counts.escalated],
    ['Returned claims', counts.returned],
  ]

  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {cells.map(([label, value]) => (
        <div
          key={label}
          className="rounded-xl border border-card-border bg-muted/20 p-3 transition-colors hover:bg-muted/40"
        >
          <dt className="text-[11px] leading-relaxed text-text-muted">
            {label}
          </dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums text-heading">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/* Task badges */

function ItemBadges({ item }: { item: WorkItem }) {
  const badges = [
    item.overdue && {
      label: 'Overdue',
      className: 'bg-destructive/10 text-destructive',
    },
    item.escalated && {
      label: 'Escalated',
      className: 'bg-accent/10 text-accent',
    },
    item.returned && {
      label: 'Returned',
      className: 'bg-accent/10 text-accent',
    },
    item.mine
      ? {
          label: 'Mine',
          className: 'bg-accent/10 text-accent',
        }
      : {
          label: 'Team',
          className: 'bg-muted text-text-muted',
        },
  ].filter(Boolean) as Array<{
    label: string
    className: string
  }>

  return (
    <span className="flex shrink-0 flex-wrap gap-1">
      {badges.map((badge) => (
        <span
          key={badge.label}
          className={`rounded-md px-2 py-1 text-[10px] font-medium ${badge.className}`}
        >
          {badge.label}
        </span>
      ))}
    </span>
  )
}

const KIND_LABELS: Record<WorkItem['kind'], string> = {
  article: 'Article',
  investigation: 'Investigation',
  claim: 'Claim',
}

/* Task list rows */

export function ItemRow({ item }: { item: WorkItem }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-text-muted">
          {KIND_LABELS[item.kind]}
          {item.deadline ? ` · Due ${formatDate(item.deadline)}` : ''}
        </span>

        <Link
          to={item.to}
          className="block truncate text-sm font-medium text-heading transition-colors hover:text-accent"
        >
          {item.title}
        </Link>
      </div>

      <ItemBadges item={item} />
    </li>
  )
}

/* Metric card */

function MetricCard({
  label,
  value,
  description,
  icon: Icon,
  featured = false,
}: {
  label: string
  value: number
  description: string
  icon: ElementType
  featured?: boolean
}) {
  return (
    <div
      className={`relative min-w-0 overflow-hidden rounded-xl border p-4 sm:p-5 ${
        featured
          ? 'border-transparent bg-brand-gradient text-on-brand shadow-sm'
          : 'border-card-border bg-card text-heading'
      }`}
    >
      {featured && (
        <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10 blur-2xl" />
      )}

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={`text-xs font-medium ${
              featured ? 'text-on-brand opacity-90' : 'text-text-muted'
            }`}
          >
            {label}
          </p>

          <p className="mt-3 text-3xl font-bold tabular-nums">
            {value}
          </p>

          <p
            className={`mt-1 text-[10px] leading-relaxed ${
              featured ? 'text-on-brand opacity-80' : 'text-text-muted'
            }`}
          >
            {description}
          </p>
        </div>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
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

/* Editorial pipeline */

function PipelineStage({
  label,
  count,
  total,
}: {
  label: string
  count: number
  total: number
}) {
  const percentage = total
    ? Math.min((count / total) * 100, 100)
    : 0

  return (
    <div className="rounded-xl border border-card-border bg-muted/20 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-text-muted">
          {label}
        </span>
        <span className="text-lg font-bold tabular-nums text-heading">
          {count}
        </span>
      </div>

      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label={`${label} article proportion`}
        aria-valuenow={Math.round(percentage)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-brand-gradient transition-all duration-500"
          style={{ width: `${percentage}%` }}
        />
      </div>

      <p className="mt-2 text-[10px] text-text-muted">
        {Math.round(percentage)}% of total articles
      </p>
    </div>
  )
}

/* Small section navigation link */

function DashboardLink({
  to,
  children,
}: {
  to: string
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent transition-opacity hover:opacity-75"
    >
      {children}
      <ArrowUpRight size={14} />
    </Link>
  )
}

/* Main workspace dashboard */

export function WorkspaceOverview() {
  const { user } = useAuth()
  const data = useWorkspaceOverview()
  const { sources } = data

  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])

  const snapshot = useMemo<WorkspaceSnapshot | null>(() => {
    if (
      !user ||
      !data.articles ||
      !data.investigations ||
      !data.myInvestigationIds ||
      !data.claims ||
      !data.factCheckArticles
    ) {
      return null
    }

    return {
      userId: user.id,
      now,
      articles: data.articles,
      investigations: data.investigations,
      myInvestigationIds: data.myInvestigationIds,
      claims: data.claims,
      factCheckArticles: data.factCheckArticles,
    }
  }, [
    user,
    now,
    data.articles,
    data.investigations,
    data.myInvestigationIds,
    data.claims,
    data.factCheckArticles,
  ])

  const items = useMemo(
    () => (snapshot ? buildWorkItems(snapshot) : null),
    [snapshot],
  )

  const failedSources = Object.entries(sources)
    .filter(([, query]) => query.isError)
    .map(([name]) => name)

  const lastLoaded = Math.min(
    ...Object.values(sources)
      .map((query) => query.dataUpdatedAt)
      .filter((time) => time > 0),
  )

  const hasAnyData = Number.isFinite(lastLoaded)

  const workItemsFailed = [
    'articles',
    'investigations',
    'myInvestigations',
    'claims',
  ].some(
    (name) =>
      sources[name as keyof typeof sources].isError &&
      !sources[name as keyof typeof sources].data,
  )

  const factCheckFailed = ['claims', 'factCheckArticles'].some(
    (name) =>
      sources[name as keyof typeof sources].isError &&
      !sources[name as keyof typeof sources].data,
  )

  const isLoading = !snapshot && !workItemsFailed

  if (isLoading) {
    return <Notice tone="info">Loading workspace overview…</Notice>
  }

  const teamWorkload = items ? summarizeWorkload(items) : null
  const mineItems = items?.filter((item) => item.mine) ?? []
  const mineWorkload = items ? summarizeWorkload(mineItems) : null

  const priorityTasks = items ? selectPriorityTasks(items) : []
  const upcomingDeadlines = items
    ? selectUpcomingDeadlines(items, now)
    : []

  const articleStageCounts = data.articles
    ? countArticlesByStage(data.articles)
    : null

  const claimStatusCounts = data.claims
    ? countClaimsByStatus(data.claims)
    : null

  const investigationStageCounts = data.investigations
    ? countInvestigationsByStage(data.investigations)
    : null

  const pendingFactCheckApprovals = data.factCheckArticles?.filter(
    (article) => article.factCheckStatus === 'pending',
  ).length

  const openArticleCount = teamWorkload?.openArticles ?? 0
  const openInvestigationCount = teamWorkload?.openInvestigations ?? 0
  const openClaimCount = teamWorkload?.openClaims ?? 0

  return (
    <div className="space-y-5 pb-6">

      {/* Dashboard heading */}

      <header className="relative overflow-hidden rounded-xl bg-brand-gradient p-5 text-on-brand shadow-sm sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 right-1/3 h-40 w-40 rounded-full bg-white/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1">
              <Activity size={12} />
              <span className="text-[10px] font-semibold uppercase tracking-wider">
                Editorial workspace
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Welcome to your workspace
            </h1>

            <p className="mt-2 max-w-lg text-sm leading-relaxed opacity-85">
              Keep track of your editorial responsibilities, monitor newsroom
              progress, and stay ahead of important deadlines.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/dashboard/calendar"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-semibold transition-colors hover:bg-white/20"
            >
              <CalendarDays size={15} />
              Editorial Calendar
              <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </header>

      {/* Data refresh warning */}

      {failedSources.length > 0 && (
        <Notice tone="error">
          Some workspace data could not be refreshed ({failedSources.join(', ')}).
          {hasAnyData && ` Showing data last loaded at ${formatTime(lastLoaded)}.`}
        </Notice>
      )}

      {/* Overview metrics */}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Open articles"
          value={openArticleCount}
          description="Articles currently in workflow"
          icon={FileText}
          featured
        />

        <MetricCard
          label="Investigations"
          value={openInvestigationCount}
          description="Open newsroom investigations"
          icon={BriefcaseBusiness}
        />

        <MetricCard
          label="Open claims"
          value={openClaimCount}
          description="Claims requiring attention"
          icon={ShieldCheck}
        />

        <MetricCard
          label="Overdue items"
          value={teamWorkload?.overdue ?? 0}
          description="Across the entire newsroom"
          icon={AlertCircle}
        />
      </div>

      {/* Main dashboard layout */}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">

        {/* Main column */}

        <div className="min-w-0 space-y-5 xl:col-span-8">

          {/* Editorial pipeline */}

          <Section
            title="Editorial pipeline"
            description="Current article stages across the newsroom. Change stages in the Editorial Calendar."
          >
            {data.articles && articleStageCounts ? (
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                {ARTICLE_STAGES.map((stage) => (
                  <PipelineStage
                    key={stage}
                    label={articleStageLabels[stage]}
                    count={articleStageCounts[stage]}
                    total={data.articles?.length ?? 0}
                  />
                ))}
              </div>
            ) : (
              <Notice tone="error">
                The article pipeline is unavailable.
              </Notice>
            )}
          </Section>

          {/* Priority tasks */}

          <Section
            title="My priority tasks"
            description="Overdue, escalated and returned work comes first."
          >
            {items ? (
              priorityTasks.length === 0 ? (
                <Notice tone="info">
                  Nothing is overdue, escalated or returned, and you have no
                  open assigned work.
                </Notice>
              ) : (
                <>
                  <ul className="divide-y divide-border">
                    {priorityTasks.slice(0, PRIORITY_LIMIT).map((item) => (
                      <ItemRow key={item.key} item={item} />
                    ))}
                  </ul>

                  {priorityTasks.length > PRIORITY_LIMIT && (
                    <p className="mt-3 text-xs text-text-muted">
                      Showing {PRIORITY_LIMIT} of {priorityTasks.length} tasks.
                    </p>
                  )}
                </>
              )
            ) : (
              <Notice tone="error">
                Tasks are unavailable because a required source failed to load.
              </Notice>
            )}
          </Section>

          {/* Workload summary */}

          <Section
            title="Workload summary"
            description="Compare your responsibilities with the whole newsroom."
          >
            {teamWorkload && mineWorkload ? (
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="min-w-0">
                  <div className="mb-3 flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent">
                      <Users size={16} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-heading">
                        My workload
                      </h3>
                      <p className="text-[10px] text-text-muted">
                        Personal responsibilities
                      </p>
                    </div>
                  </div>

                  <WorkloadGrid counts={mineWorkload} />
                </div>

                <div className="min-w-0 border-t border-border pt-5 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                  <div className="mb-3 flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent">
                      <ChartNoAxesCombined size={16} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-heading">
                        Team workload
                      </h3>
                      <p className="text-[10px] text-text-muted">
                        Newsroom responsibilities
                      </p>
                    </div>
                  </div>

                  <WorkloadGrid counts={teamWorkload} />
                </div>
              </div>
            ) : (
              <Notice tone="error">
                Workload is unavailable because a required source failed to load.
              </Notice>
            )}

            <p className="mt-4 text-[11px] leading-relaxed text-text-muted">
              Mine: articles you authored, investigations you author or
              collaborate on, and claims assigned to you.
            </p>
          </Section>

          {/* Activity and alerts */}

          <Section
            title="Activity and alerts"
            description="Accountability and outstanding newsroom exceptions."
          >
            <div className="mb-4 flex items-center gap-3 rounded-xl border border-card-border bg-muted/20 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <Activity size={19} />
              </div>

              <div>
                <p className="text-sm font-semibold text-heading">
                  Activity feed unavailable
                </p>
                <p className="mt-1 text-xs text-text-muted">
                  No editor activity feed is available. The audit log is
                  admin-only and is not shown here.
                </p>
              </div>
            </div>

            {teamWorkload && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  ['Overdue items', teamWorkload.overdue, Clock3],
                  ['Escalated claims', teamWorkload.escalated, AlertCircle],
                  ['Returned claims', teamWorkload.returned, ClipboardList],
                ].map(([label, value, Icon]) => {
                  const MetricIcon = Icon as ElementType

                  return (
                    <div
                      key={label as string}
                      className="flex items-center gap-3 rounded-xl border border-card-border bg-muted/20 p-3"
                    >
                      <MetricIcon size={17} className="shrink-0 text-accent" />

                      <div>
                        <p className="text-[10px] text-text-muted">
                          {label as string}
                        </p>
                        <p className="text-lg font-semibold tabular-nums text-heading">
                          {value as number}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Section>

        </div>

        {/* Supporting information column */}

        <aside className="min-w-0 space-y-5 xl:col-span-4">

          {/* Calendar and deadlines */}

          <Section
            title="Calendar & deadlines"
            description={`Open items due in the next ${UPCOMING_WINDOW_DAYS} days, including overdue work.`}
          >
            <div className="mb-4 flex items-center gap-3 rounded-xl bg-brand-gradient p-4 text-on-brand">
              <CalendarDays size={22} />
              <div>
                <p className="text-xs font-semibold">Upcoming deadlines</p>
                <p className="mt-0.5 text-[10px] opacity-85">
                  Stay ahead of scheduled work
                </p>
              </div>
            </div>

            {items ? (
              upcomingDeadlines.length === 0 ? (
                <Notice tone="info">
                  No open deadlines in the next {UPCOMING_WINDOW_DAYS} days.
                </Notice>
              ) : (
                <ul className="divide-y divide-border">
                  {upcomingDeadlines.slice(0, DEADLINE_LIMIT).map((item) => (
                    <ItemRow key={item.key} item={item} />
                  ))}
                </ul>
              )
            ) : (
              <Notice tone="error">
                Deadlines are unavailable because a required source failed to load.
              </Notice>
            )}

            <div className="mt-4 border-t border-border pt-3">
              <DashboardLink to="/dashboard/calendar">
                Open Editorial Calendar
              </DashboardLink>
            </div>
          </Section>

          {/* Fact-checking */}

          <Section
            title="Fact-checking"
            description="Claim status across the newsroom."
          >
            {claimStatusCounts && pendingFactCheckApprovals !== undefined ? (
              <>
                <div className="mb-4 rounded-xl bg-brand-gradient p-4 text-on-brand">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium opacity-90">
                      Pending fact-check approvals
                    </span>
                    <ShieldCheck size={18} />
                  </div>

                  <p className="mt-2 text-3xl font-bold tabular-nums">
                    {pendingFactCheckApprovals}
                  </p>
                  <p className="mt-1 text-[10px] opacity-80">
                    Articles awaiting fact-check approval
                  </p>
                </div>

                <ul className="grid grid-cols-2 gap-2">
                  {CLAIM_STATUSES.map((status) => (
                    <li
                      key={status}
                      className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-card-border bg-muted/20 px-3 py-2.5"
                    >
                      <span className="truncate text-[11px] text-text-muted">
                        {claimStatusLabels[status]}
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-heading">
                        {claimStatusCounts[status]}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 border-t border-border pt-3">
                  <DashboardLink to="/dashboard/fact-check-oversight">
                    Open Fact Check Oversight
                  </DashboardLink>
                </div>
              </>
            ) : factCheckFailed ? (
              <Notice tone="error">
                Fact-check snapshot is unavailable because a required source
                failed to load.
              </Notice>
            ) : (
              <Notice tone="info">
                Loading fact-check snapshot…
              </Notice>
            )}
          </Section>

          {/* Investigations */}

          <Section
            title="Investigations"
            description="Open investigations by workflow stage."
          >
            {investigationStageCounts ? (
              <>
                <div className="mb-4 flex items-center gap-3 rounded-xl border border-card-border bg-muted/20 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                    <BriefcaseBusiness size={19} />
                  </div>

                  <div>
                    <p className="text-[10px] text-text-muted">
                      Total investigations
                    </p>
                    <p className="text-2xl font-bold tabular-nums text-heading">
                      {Object.values(investigationStageCounts).reduce(
                        (total, count) => total + count,
                        0,
                      )}
                    </p>
                  </div>
                </div>

                <ul className="space-y-2">
                  {Object.entries(investigationStageCounts).map(
                    ([stage, count]) => (
                      <li
                        key={stage}
                        className="flex items-center justify-between gap-3 rounded-xl border border-card-border bg-muted/20 px-3 py-2.5"
                      >
                        <span className="text-xs text-text-muted">
                          {
                            investigationStageLabels[
                              stage as keyof typeof investigationStageLabels
                            ]
                          }
                        </span>

                        <span className="text-sm font-semibold tabular-nums text-heading">
                          {count}
                        </span>
                      </li>
                    ),
                  )}
                </ul>

                <div className="mt-4 border-t border-border pt-3">
                  <DashboardLink to="/dashboard/investigation-oversight">
                    Open Investigation Oversight
                  </DashboardLink>
                </div>
              </>
            ) : (
              <Notice tone="error">
                The investigation snapshot is unavailable.
              </Notice>
            )}
          </Section>

          {/* Source verification */}

          <Section
            title="Source verification"
            description="Verification workload for sources."
          >
            <div className="rounded-xl border border-dashed border-card-border bg-muted/20 p-5 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <ShieldCheck size={20} />
              </div>

              <p className="mt-3 text-sm font-semibold text-heading">
                Not connected yet
              </p>

              <p className="mt-1 text-xs leading-relaxed text-text-muted">
                The backend has no source model or source API, so no
                verification workload is currently available.
              </p>
            </div>
          </Section>

        </aside>
      </div>
    </div>
  )
}
