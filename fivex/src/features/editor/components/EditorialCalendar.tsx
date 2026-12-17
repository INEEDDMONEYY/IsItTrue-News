import { useState } from 'react'
import { CalendarClock, FileText, Save } from 'lucide-react'
import type {
  EditorSettableArticleStage,
  EditorialCalendarItem,
  EditorialWorkflowUpdate,
  InvestigationWorkflowStage,
} from '../types/calendar.types'
import {
  EDITOR_SETTABLE_ARTICLE_STAGES,
  articleStageLabels,
  investigationStageLabels,
} from '../types/calendar.types'

interface WorkflowCardProps {
  item: EditorialCalendarItem
  onSave: (workflow: EditorialWorkflowUpdate) => Promise<void>
  isSaving: boolean
}

export function WorkflowCard({ item, onSave, isSaving }: WorkflowCardProps) {
  const stage =
    item.kind === 'article'
      ? item.editorialStage
      : item.kind === 'investigation'
        ? item.workflowStage
        : 'claim'
  const [selectedStage, setSelectedStage] = useState(stage)

  if (item.kind === 'claim') return null

  // Articles outside the editor-settable stages (draft, submitted, published) are read-only here.
  const isArticleLocked =
    item.kind === 'article' &&
    !(EDITOR_SETTABLE_ARTICLE_STAGES as readonly string[]).includes(item.editorialStage)
  const hasChanged = selectedStage !== stage
  const label = item.kind === 'article'
    ? articleStageLabels[item.editorialStage]
    : investigationStageLabels[item.workflowStage]
  const deadlineLabel = item.editorialDeadline
    ? new Date(item.editorialDeadline).toLocaleDateString(undefined, { dateStyle: 'medium', timeZone: 'UTC' })
    : null
  const reviewStartedLabel = item.kind === 'article' && item.reviewStartedAt
    ? new Date(item.reviewStartedAt).toLocaleDateString(undefined, { dateStyle: 'medium', timeZone: 'UTC' })
    : null

  const save = async () => {
    if (item.kind === 'article') {
      await onSave({
        kind: 'article',
        id: item.id,
        stage: selectedStage as EditorSettableArticleStage,
      })
      return
    }
    await onSave({
      kind: 'investigation',
      id: item.id,
      stage: selectedStage as InvestigationWorkflowStage,
    })
  }

  return (
    <article className="rounded-xl border border-card-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-sm font-semibold text-card-heading">{item.title}</h3>
          <p className="mt-1 text-xs text-card-text-muted">
            {item.kind === 'article' ? 'Article' : 'Investigation'}
            {item.author?.name ? ` · ${item.author.name}` : ''}
          </p>
        </div>
        {item.kind === 'article' ? (
          <FileText aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-text-muted" />
        ) : (
          <CalendarClock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-text-muted" />
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        {isArticleLocked ? (
          <div className="text-xs font-medium text-text-muted">
            Workflow stage
            <p className="mt-1 text-sm text-heading">{label}</p>
          </div>
        ) : (
          <label className="block text-xs font-medium text-text-muted">
            Workflow stage
            <select
              className="mt-1 block w-full rounded-lg border border-border bg-background px-2.5 py-2 text-sm text-heading"
              value={selectedStage}
              onChange={(event) => setSelectedStage(event.target.value as typeof selectedStage)}
            >
              {item.kind === 'article'
                ? EDITOR_SETTABLE_ARTICLE_STAGES.map((value) => (
                    <option key={value} value={value}>{articleStageLabels[value]}</option>
                  ))
                : Object.entries(investigationStageLabels).map(([value, text]) => (
                    <option key={value} value={value}>{text}</option>
                  ))}
            </select>
          </label>
        )}
        <div className="text-xs font-medium text-text-muted">
          {item.kind === 'article' && item.editorialStage === 'fact_checking'
            ? 'Fact-checking deadline'
            : 'Editorial deadline'}
          {item.kind === 'article' && item.editorialStage === 'fact_checking' && (
            <p className="mt-1 text-[10px] text-sky-700">Currently being fact checked</p>
          )}
          <p className="mt-1 text-sm text-heading">{deadlineLabel ?? 'No Date Set Yet'}</p>
        </div>
        {!isArticleLocked && (
          <button
            type="button"
            disabled={!hasChanged || isSaving}
            onClick={() => { void save().catch(() => undefined) }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-gradient px-3 py-2 text-sm font-medium text-on-brand disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save aria-hidden="true" className="size-4" />
            Save
          </button>
        )}
      </div>
      <p className="mt-2 text-xs text-card-text-muted">Current stage: {label}</p>
      {item.kind === 'article' && item.editorialStage === 'reviewing' && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-card-text-muted">
          {reviewStartedLabel && <span>Review started: {reviewStartedLabel}</span>}
          {deadlineLabel && <span>Review deadline: {deadlineLabel}</span>}
        </div>
      )}
    </article>
  )
}
