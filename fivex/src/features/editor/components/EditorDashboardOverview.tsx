import { Link } from 'react-router-dom'
import {
  articleStageLabels,
  type ArticleEditorialStage,
} from '../types/calendar.types'
import {
  claimStatusLabels,
  isOpenClaim,
} from '../types/claim.types'
import { useEditorDashboardOverview } from '../hooks/useEditorDashboardOverview'
import {
  ItemRow,
  Notice,
  WorkloadGrid,
} from './WorkspaceOverview'
import {
  countArticlesByStage,
  countClaimsByStatus,
  isArticleOpen,
  isInvestigationOpen,
  selectPriorityTasks,
  selectUpcomingDeadlines,
  summarizeAssignments,
  summarizeWorkload,
  UPCOMING_WINDOW_DAYS,
} from '../utils/workspaceOverview'

import {
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  Clock3,
  FileText,
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Users,
  ShieldCheck,
  Activity,
  ChartNoAxesCombined,
  Newspaper,
  Search,
} from 'lucide-react'

const ATTENTION_LIMIT = 10

const PIPELINE_STAGES: ArticleEditorialStage[] = [
  'reviewing',
  'fact_checking',
  'scheduled',
  'published',
]

function Panel({
  title,
  description,
  children,
  action,
  className = '',
}: {
  title: string
  description?: string
  children: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <section
      className={`min-w-0 rounded-2xl border border-card-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6 ${className}`}
    >
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-heading">
            {title}
          </h2>

          {description && (
            <p className="mt-1 text-xs leading-relaxed text-card-text-muted">
              {description}
            </p>
          )}
        </div>

        {action}
      </div>

      {children}
    </section>
  )
}

function MetricCard({
  label,
  value,
  description,
  icon: Icon,
  gradient = false,
}: {
  label: string
  value: number
  description: string
  icon: React.ElementType
  gradient?: boolean
}) {
  return (
    <div
      className={`relative min-w-0 overflow-hidden rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        gradient
          ? 'border-transparent bg-brand-gradient text-on-brand shadow-md shadow-black/10'
          : 'border-card-border bg-card'
      }`}
    >
      {gradient && (
        <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10 blur-2xl" />
      )}

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={`text-xs font-medium ${
              gradient ? 'text-on-brand' : 'text-card-text-muted'
            }`}
          >
            {label}
          </p>

          <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums">
            {value}
          </p>

          <p
            className={`mt-2 text-xs ${
              gradient ? 'text-on-brand/90' : 'text-card-text-muted'
            }`}
          >
            {description}
          </p>
        </div>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            gradient
              ? 'bg-white/15 text-on-brand'
              : 'bg-accent/10 text-accent'
          }`}
        >
          <Icon size={19} />
        </div>
      </div>
    </div>
  )
}

function StageCard({
  label,
  value,
}: {
  label: string
  value: number
}) {
  return (
    <div className="rounded-xl border border-card-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-text-muted">
          {label}
        </span>

        <span className="h-2 w-2 rounded-full bg-accent" />
      </div>

      <div className="mt-3 flex items-end justify-between">
        <span className="text-2xl font-bold tabular-nums">
          {value}
        </span>

        <div className="h-1.5 w-12 rounded-full bg-brand-gradient" />
      </div>
    </div>
  )
}

function PanelLink({
  to,
  children,
}: {
  to: string
  children: React.ReactNode
}) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent transition-colors hover:opacity-75"
    >
      {children}
      <ArrowUpRight size={14} />
    </Link>
  )
}

export function EditorDashboardOverview() {
  const {
    workspace,
    sources,
    items,
    now,
    editors,
    assign,
    user,
  } = useEditorDashboardOverview()

  const failedSources = Object.entries(sources)
    .filter(([, query]) => query.isError)
    .map(([name]) => name)

  const {
    articles,
    investigations,
    claims,
    factCheckArticles,
  } = workspace

  if (
    !items ||
    !articles ||
    !investigations ||
    !claims ||
    !factCheckArticles
  ) {
    return failedSources.length > 0 ? (
      <Notice tone="error">
        Editor overview data could not be loaded (
        {failedSources.join(', ')}). Refresh to try again.
      </Notice>
    ) : (
      <Notice tone="info">
        Loading editor overview…
      </Notice>
    )
  }

  const openArticles = articles.filter(isArticleOpen)
  const stageCounts = countArticlesByStage(articles)

  const articleItems = items.filter(
    (item) => item.kind === 'article',
  )

  const articleOverdue = articleItems.filter(
    (item) => item.overdue,
  ).length

  const approvals = openArticles.filter(
    (article) => article.status === 'pending_review',
  ).length

  const team = summarizeWorkload(items)

  const mine = summarizeWorkload(
    items.filter((item) => item.mine),
  )

  const priority = selectPriorityTasks(items).slice(
    0,
    ATTENTION_LIMIT,
  )

  const scheduledKeys = new Set(
    openArticles
      .filter(
        (article) => article.editorialStage === 'scheduled',
      )
      .map((article) => `article:${article.id}`),
  )

  const upcoming = selectUpcomingDeadlines(
    items.filter((item) => scheduledKeys.has(item.key)),
    now,
  )

  const claimCounts = countClaimsByStatus(claims)

  const openClaims = claims.filter((claim) =>
    isOpenClaim(claim.status),
  ).length

  const escalatedClaims = claims.filter(
    (claim) => claim.workflowStatus === 'escalated',
  ).length

  const pendingFactCheckArticles = factCheckArticles.filter(
    (article) => article.factCheckStatus === 'pending',
  ).length

  const openInvestigations = investigations.filter(
    isInvestigationOpen,
  )

  const investigationsAwaitingReview =
    openInvestigations.filter(
      (investigation) =>
        investigation.workflowStage === 'editorial_review',
    ).length

  const investigationOverdue = items.filter(
    (item) =>
      item.kind === 'investigation' && item.overdue,
  ).length

  const assignments = summarizeAssignments(
    articles,
    editors.data ?? [],
  )

  const itemByKey = new Map(
    items.map((item) => [item.key, item]),
  )

  return (
    <div className="space-y-6 pb-6">

      {/* Dashboard heading */}
      <div className="relative overflow-hidden rounded-2xl bg-brand-gradient p-6 text-on-brand shadow-lg shadow-black/10 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />

        <div className="pointer-events-none absolute -bottom-24 right-1/3 h-56 w-56 rounded-full bg-white/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-on-brand">
                Editor workspace
              </span>

              <span className="flex items-center gap-1.5 text-xs text-on-brand/90">
                <span className="h-1.5 w-1.5 rounded-full bg-on-brand" />
                Dashboard overview
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Editorial command center
            </h1>

            <p className="mt-2 max-w-lg text-sm leading-relaxed text-on-brand/90">
              Your newsroom at a glance. Monitor editorial progress,
              coordinate assignments, and keep important work moving.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/dashboard/review"
              className="inline-flex items-center gap-2 rounded-xl bg-card px-4 py-2.5 text-xs font-semibold text-accent shadow-sm transition-all hover:opacity-90 active:scale-[0.98]"
            >
              <ClipboardList size={15} />
              Review queue
              <ArrowRight size={14} />
            </Link>

            <Link
              to="/dashboard/calendar"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-semibold text-on-brand transition-all hover:bg-white/20 active:scale-[0.98]"
            >
              <CalendarDays size={15} />
              Editorial calendar
            </Link>
          </div>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Articles in workflow"
          value={openArticles.length}
          description="Currently active articles"
          icon={FileText}
          gradient
        />

        <MetricCard
          label="Pending approvals"
          value={approvals}
          description="Awaiting editorial decisions"
          icon={CheckCircle2}
        />

        <MetricCard
          label="Editorial flags"
          value={team.escalated + team.returned}
          description="Escalated or returned work"
          icon={AlertCircle}
        />

        <MetricCard
          label="Overdue articles"
          value={articleOverdue}
          description="Require editorial attention"
          icon={Clock3}
        />
      </div>

      {/* Editorial pipeline */}
      <Panel
        title="Editorial pipeline"
        description="An overview of the current article stages across the newsroom."
        action={
          <PanelLink to="/dashboard/review">
            Review queue
          </PanelLink>
        }
      >
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {PIPELINE_STAGES.map((stage) => (
            <StageCard
              key={stage}
              label={articleStageLabels[stage]}
              value={stageCounts[stage]}
            />
          ))}
        </div>
      </Panel>

      {/* Main dashboard layout */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">

        {/* Main workspace */}
        <div className="space-y-5 xl:col-span-8">

          {/* Attention required */}
          <Panel
            title="Attention required"
            description="Prioritized editorial tasks requiring intervention."
            action={
              <span className="rounded-full bg-accent/10 px-2.5 py-1 text-[10px] font-semibold text-accent">
                {priority.length} priority items
              </span>
            }
          >
            {priority.length === 0 ? (
              <Notice tone="info">
                Nothing needs editor intervention right now.
              </Notice>
            ) : (
              <ul className="divide-y divide-card-border">
                {priority.map((item) => (
                  <ItemRow
                    key={item.key}
                    item={item}
                  />
                ))}
              </ul>
            )}
          </Panel>

          {/* Upcoming publications */}
          <Panel
            title="Upcoming publications"
            description={`Scheduled articles due within the next ${UPCOMING_WINDOW_DAYS} days, including overdue ones.`}
            action={
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <CalendarDays size={17} />
              </div>
            }
          >
            {upcoming.length === 0 ? (
              <Notice tone="info">
                No scheduled articles are due in this window.
              </Notice>
            ) : (
              <ul className="divide-y divide-card-border">
                {upcoming.map((item) => (
                  <ItemRow
                    key={item.key}
                    item={item}
                  />
                ))}
              </ul>
            )}
          </Panel>

          {/* Newsroom activity */}
          <Panel
            title="Newsroom activity"
            description="Recent actions from editors and authors."
            action={
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <Activity size={17} />
              </div>
            }
          >
            <div className="rounded-xl border border-dashed border-card-border bg-card p-6 text-center">
              <Activity
                size={24}
                className="mx-auto text-card-text-muted/50"
              />

              <p className="mt-3 text-sm font-medium text-heading">
                Activity feed unavailable
              </p>

              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-card-text-muted">
                The application does not provide an editor or author activity
                feed yet.
              </p>
            </div>
          </Panel>

          {/* Editorial performance */}
          <Panel
            title="Editorial performance"
            description="Trends, author reporting and newsroom quality analysis."
            action={
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <ChartNoAxesCombined size={17} />
              </div>
            }
          >
            <div className="flex flex-col justify-between gap-4 rounded-xl bg-accent/5 p-5 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-sm font-semibold text-heading">
                  Editorial analytics
                </h3>

                <p className="mt-1 text-xs text-text-muted">
                  Explore newsroom performance and content operations.
                </p>
              </div>

              <Link
                to="/dashboard/analytics"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-gradient px-4 py-2.5 text-xs font-semibold text-on-brand shadow-sm transition-all hover:shadow-md active:scale-[0.98]"
              >
                View analytics
                <ArrowUpRight size={14} />
              </Link>
            </div>
          </Panel>
        </div>

        {/* Right workspace */}
        <aside className="space-y-5 xl:col-span-4">

          {/* Fact-check overview */}
          <Panel
            title="Fact-check overview"
            description="Claims, verification and editorial decisions."
            action={
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <ShieldCheck size={17} />
              </div>
            }
          >
            <div className="space-y-3">

              <div className="rounded-xl bg-brand-gradient p-4 text-on-brand">
                <p className="text-xs font-medium text-on-brand">
                  Open claims
                </p>

                <p className="mt-2 text-3xl font-bold tabular-nums">
                  {openClaims}
                </p>

                <p className="mt-1 text-[10px] text-on-brand/90">
                  Claims requiring attention
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-card-border bg-card p-3">
                  <p className="text-[10px] text-text-muted">
                    Completed claims
                  </p>

                  <p className="mt-1 text-xl font-bold tabular-nums">
                    {claims.length - openClaims}
                  </p>
                </div>

                <div className="rounded-xl border border-card-border bg-card p-3">
                  <p className="text-[10px] text-text-muted">
                    Escalated claims
                  </p>

                  <p className="mt-1 text-xl font-bold tabular-nums">
                    {escalatedClaims}
                  </p>
                </div>

                <div className="rounded-xl border border-card-border bg-card p-3">
                  <p className="text-[10px] text-text-muted">
                    Disputed claims
                  </p>

                  <p className="mt-1 text-xl font-bold tabular-nums">
                    {claimCounts.disputed}
                  </p>
                </div>

                <div className="rounded-xl border border-card-border bg-card p-3">
                  <p className="text-[10px] text-text-muted">
                    Pending fact-checks
                  </p>

                  <p className="mt-1 text-xl font-bold tabular-nums">
                    {pendingFactCheckArticles}
                  </p>
                </div>
              </div>

              <PanelLink to="/dashboard/fact-check-oversight">
                Open fact-check oversight
              </PanelLink>

              <p className="text-[10px] text-text-muted">
                Claim status: {claimStatusLabels.disputed} is tracked separately.
              </p>
            </div>
          </Panel>

          {/* Investigation overview */}
          <Panel
            title="Investigations"
            description="Active cases and editorial review."
            action={
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <Search size={17} />
              </div>
            }
          >
            <div className="space-y-3">

              <div className="flex items-center justify-between rounded-xl bg-card p-3">
                <div>
                  <p className="text-xs text-text-muted">
                    Active investigations
                  </p>

                  <p className="mt-1 text-xl font-bold tabular-nums">
                    {openInvestigations.length}
                  </p>
                </div>

                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent">
                  <Newspaper size={17} />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-card p-3">
                <div>
                  <p className="text-xs text-text-muted">
                    Awaiting editorial review
                  </p>

                  <p className="mt-1 text-xl font-bold tabular-nums">
                    {investigationsAwaitingReview}
                  </p>
                </div>

                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent">
                  <ClipboardList size={17} />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-card p-3">
                <div>
                  <p className="text-xs text-text-muted">
                    Overdue investigations
                  </p>

                  <p className="mt-1 text-xl font-bold tabular-nums">
                    {investigationOverdue}
                  </p>
                </div>

                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent">
                  <Clock3 size={17} />
                </div>
              </div>

              <p className="text-[10px] leading-relaxed text-text-muted">
                Blockers are not shown: the application does not record
                investigation blockers yet.
              </p>
            </div>
          </Panel>

          {/* Source verification */}
          <Panel
            title="Source verification"
            description="Verification backlog and outstanding decisions."
            action={
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <ShieldCheck size={17} />
              </div>
            }
          >
            <div className="rounded-xl border border-dashed border-card-border bg-card p-5 text-center">
              <Search
                size={22}
                className="mx-auto text-card-text-muted/50"
              />

              <p className="mt-2 text-xs font-medium text-heading">
                Verification data unavailable
              </p>

              <p className="mt-1 text-[10px] leading-relaxed text-text-muted">
                There is currently no source verification data to display.
              </p>
            </div>
          </Panel>

          {/* Team overview */}
          <Panel
            title="Team overview"
            description="Your workload and newsroom assignments."
            action={
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <Users size={17} />
              </div>
            }
          >
            <div className="space-y-5">

              {/* My workload */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-heading">
                    My workload
                  </h3>

                  <span className="text-[10px] text-text-muted">
                    Personal
                  </span>
                </div>

                <WorkloadGrid counts={mine} />
              </div>

              {/* Team workload */}
              <div className="border-t border-card-border pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-heading">
                    Team workload
                  </h3>

                  <span className="text-[10px] text-text-muted">
                    Newsroom
                  </span>
                </div>

                <WorkloadGrid counts={team} />
              </div>

              {/* Open articles per editor */}
              <div className="border-t border-card-border pt-4">
                <h3 className="mb-3 text-xs font-semibold text-heading">
                  Open articles per editor
                </h3>

                {editors.isError ? (
                  <Notice tone="error">
                    Editor list could not be loaded, so articles cannot be
                    assigned right now.
                  </Notice>
                ) : (
                  <ul className="space-y-2">
                    {assignments.byEditor.map((editor) => (
                      <li
                        key={editor.id}
                        className="flex items-center justify-between gap-3 rounded-lg bg-card px-3 py-2"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
                            <Users size={13} />
                          </div>

                          <span className="truncate text-xs font-medium text-heading">
                            {editor.name}
                          </span>
                        </div>

                        <span className="rounded-lg bg-accent/10 px-2.5 py-1 text-xs font-semibold tabular-nums text-accent">
                          {editor.openArticles}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Unassigned articles */}
              <div className="border-t border-card-border pt-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-heading">
                    Unassigned articles
                  </h3>

                  <span className="rounded-full bg-accent/10 px-2 py-1 text-[10px] font-semibold text-accent">
                    {assignments.unassignedArticles.length}
                  </span>
                </div>

                {assign.isError && (
                  <Notice tone="error">
                    The assignment could not be saved. Try again.
                  </Notice>
                )}

                {assignments.unassignedArticles.length === 0 ? (
                  <Notice tone="info">
                    Every open article has an assignee.
                  </Notice>
                ) : (
                  <ul className="space-y-2">
                    {assignments.unassignedArticles.map((article) => {
                      const item = itemByKey.get(`article:${article.id}`)

                      return (
                        <li
                          key={article.id}
                          className="space-y-2 rounded-xl border border-card-border bg-card p-3"
                        >
                          <Link
                            to={item?.to ?? '/dashboard/calendar'}
                            className="block truncate text-xs font-medium text-heading transition-colors hover:text-accent"
                          >
                            {article.title}
                          </Link>

                          <button
                            type="button"
                            aria-label={`Assign ${article.title} to me`}
                            disabled={assign.isPending || !user?.id}
                            onClick={() => {
                              if (user?.id) {
                                assign.mutate({
                                  articleId: article.id,
                                  assigneeId: user.id,
                                })
                              }
                            }}
                            className="w-full rounded-lg border border-accent-border bg-accent/10 px-3 py-2 text-xs font-semibold text-accent transition-colors hover:bg-accent/15 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {assign.isPending ? 'Assigning...' : 'Assign article'}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </div>
          </Panel>
        </aside>
      </div>

      {/* Stale data warning */}
      {failedSources.length > 0 && (
        <Notice tone="error">
          Some data could not be refreshed ({failedSources.join(', ')}).
          Figures may be stale.
        </Notice>
      )}
    </div>
  )
}