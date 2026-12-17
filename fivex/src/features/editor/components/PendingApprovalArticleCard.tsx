import { useState, type FormEvent } from 'react'
import DOMPurify from 'dompurify'
import { CalendarCheck, Check, ListPlus, Loader2, MessageSquareWarning, Trash2, UserCheck, X } from 'lucide-react'
import { useAuth } from '@/app/providers/AuthProvider'
import { ArticleLocationsEditor } from '@/features/locations/components/ArticleLocationsEditor'
import { ReviewFeedbackPanel } from '@/features/authors/components/ReviewFeedbackPanel'
import { hasReviewFeedback } from '@/features/authors/utils/reviewFeedback'
import { getErrorMessage } from '@/lib/getErrorMessage'
import type { PendingArticle } from '../types/reviewQueue.types'

interface PendingApprovalArticleCardProps {
  article: PendingArticle
  onMarkReviewing: (id: string, editorialDeadline: string) => Promise<void>
  isMarkingReviewing: boolean
  onAssign: (id: string, assigneeId: string) => Promise<void>
  onApprove: (id: string) => Promise<void>
  onRequestChanges: (id: string, requirements: string[], note: string) => Promise<void>
}

export function PendingApprovalArticleCard({
  article,
  onMarkReviewing,
  isMarkingReviewing,
  onAssign,
  onApprove,
  onRequestChanges,
}: PendingApprovalArticleCardProps) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [requirements, setRequirements] = useState<string[]>([''])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submittedOn = new Date(article.submittedAt ?? article.createdAt).toLocaleDateString()
  const cleanedRequirements = requirements.map((item) => item.trim()).filter(Boolean)
  const canSend = cleanedRequirements.length > 0 || note.trim().length > 0
  const isAssigned = Boolean(article.assignee)
  const [calendarNotice, setCalendarNotice] = useState(false)
  const [reviewDeadline, setReviewDeadline] = useState(article.editorialDeadline?.slice(0, 10) ?? '')
  const today = new Date().toISOString().slice(0, 10)

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(getErrorMessage(err, fallback))
    } finally {
      setBusy(false)
    }
  }

  const updateRequirement = (index: number, value: string) => {
    setRequirements((current) => current.map((item, itemIndex) => itemIndex === index ? value : item))
  }

  const removeRequirement = (index: number) => {
    setRequirements((current) => current.length === 1 ? [''] : current.filter((_, itemIndex) => itemIndex !== index))
  }

  const markReviewing = async () => {
    if (!reviewDeadline) {
      setError('Choose a review deadline before starting the review.')
      return
    }
    await run(async () => {
      await onMarkReviewing(article.id, reviewDeadline)
      setCalendarNotice(true)
      window.setTimeout(() => setCalendarNotice(false), 4000)
    }, 'Failed to add the article to the editorial calendar.')
  }

  const sendBack = (event: FormEvent) => {
    event.preventDefault()
    void run(
      () => onRequestChanges(article.id, cleanedRequirements, note.trim()),
      'Failed to send the article back.',
    )
  }

  return (
    <>
      <article className="overflow-hidden rounded-xl border border-card-border bg-card">
        {article.articleImageUrl ? (
          <img
            src={article.articleImageUrl}
            alt=""
            className="aspect-[16/10] w-full object-cover"
          />
        ) : (
          <div className="aspect-[16/10] w-full bg-muted/40" />
        )}

        <div className="p-4">
          <h2 className="break-words text-sm font-semibold text-card-heading">{article.title}</h2>
          <p className="mt-1 text-xs text-card-text-muted">
            {article.author?.name ?? 'Unknown author'} · {article.category} · Submitted {submittedOn}
          </p>
          {article.assignee && (
            <p className="mt-2 text-xs text-card-text-muted">
              Assigned to {article.assignee.name ?? 'Editor'}
            </p>
          )}

          {hasReviewFeedback(article) && (
            <div className="mt-3">
              <ReviewFeedbackPanel review={article} />
            </div>
          )}

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-4 w-full rounded-lg bg-heading px-3 py-2 text-sm font-medium text-bg transition-opacity hover:opacity-90"
          >
            Open article
          </button>
        </div>
      </article>

      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-2 sm:p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={article.title}
            className="relative flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-card-border bg-card shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-card-border px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <p className="text-xs text-card-text-muted">Pending approval</p>
                <h2 className="break-words text-lg font-semibold text-card-heading">{article.title}</h2>
              </div>
              <button
                type="button"
                aria-label="Close article"
                onClick={() => setOpen(false)}
                className="flex size-9 shrink-0 items-center justify-center rounded-lg text-card-text-muted hover:bg-surface-2 hover:text-heading"
              >
                <X className="size-4" />
              </button>
            </header>

            <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_360px]">
              <main className="overflow-y-auto border-b border-card-border p-4 sm:p-6 lg:border-b-0 lg:border-r">
                {article.articleImageUrl && (
                  <img
                    src={article.articleImageUrl}
                    alt=""
                    className="mb-5 max-h-80 w-full rounded-xl object-cover"
                  />
                )}
                {article.excerpt && (
                  <p className="mb-5 text-base font-medium leading-relaxed text-card-text">{article.excerpt}</p>
                )}
                <div
                  className="break-words text-sm leading-relaxed text-card-text space-y-3 [&_img]:max-w-full [&_img]:rounded-lg [&_h2]:text-base [&_h2]:font-semibold [&_h3]:font-semibold [&_a]:text-accent [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                  dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(article.body) }}
                />

                {article.sourceLinks && article.sourceLinks.length > 0 && (
                  <div className="mt-6 border-t border-card-border pt-4 text-xs text-card-text-muted">
                    <p className="mb-2 font-medium text-card-heading">Sources</p>
                    <ul className="space-y-1">
                      {article.sourceLinks.map((link) => (
                        <li key={link} className="break-all">
                          <a href={link} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                            {link}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              </main>

              <aside className="overflow-y-auto p-4 sm:p-5">
                <div className="rounded-xl border border-card-border bg-muted/20 p-3">
                  <p className="text-xs font-medium text-card-heading">Editor assignment</p>
                  <p className="mt-1 text-xs text-card-text-muted">
                    {article.assignee
                      ? `Assigned to ${article.assignee.name ?? 'an editor'}`
                      : 'No editor is assigned'}
                  </p>
                  {!article.assignee && user?.id && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void run(
                        () => onAssign(article.id, user.id),
                        'Failed to assign the article.',
                      )}
                      className="mt-3 inline-flex items-center gap-2 rounded-lg border border-accent-border px-3 py-2 text-xs font-medium text-accent hover:bg-accent/10 disabled:opacity-50"
                    >
                      <UserCheck className="size-3.5" />
                      Assign to me
                    </button>
                  )}
                </div>

                {isAssigned && article.editorialStage !== 'reviewing' && (
                  <label className="mt-3 block text-xs font-medium text-card-text-muted">
                    Review deadline
                    <input
                      type="date"
                      value={reviewDeadline}
                      min={today}
                      onChange={(event) => setReviewDeadline(event.target.value)}
                      className="mt-1 block w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-heading"
                    />
                  </label>
                )}

                {isAssigned && article.editorialStage !== 'reviewing' && (
                  <button
                    type="button"
                    disabled={busy || isMarkingReviewing || !reviewDeadline}
                    onClick={() => void markReviewing()}
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-accent-border bg-accent/10 px-3 py-2.5 text-sm font-medium text-accent transition-colors hover:bg-accent/15 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isMarkingReviewing ? <Loader2 className="size-4 animate-spin" /> : <UserCheck className="size-4" />}
                    Review article
                  </button>
                )}

                {isAssigned && article.editorialStage === 'reviewing' && (
                  <div className="mt-3 rounded-lg border border-accent/20 bg-accent/10 px-3 py-2 text-xs text-accent">
                    <p className="font-medium">Article is being reviewed</p>
                    {article.reviewStartedAt && (
                      <p className="mt-1 text-card-text-muted">
                        Review started {new Date(article.reviewStartedAt).toLocaleDateString()}
                      </p>
                    )}
                    {article.editorialDeadline && (
                      <p className="mt-1 text-card-text-muted">
                        Deadline {new Date(article.editorialDeadline).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={!isAssigned || busy}
                  onClick={() => void run(
                    () => onApprove(article.id),
                    'Failed to approve the article.',
                  )}
                  title={!isAssigned ? 'Assign an editor before approving' : undefined}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-verified px-3 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-text-dim"
                >
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Approve & publish
                </button>

                <form onSubmit={sendBack} className="mt-5 rounded-xl border border-card-border p-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-card-heading">
                    <MessageSquareWarning className="size-4 text-pending" />
                    Request changes
                  </div>

                  <div className="mt-3 space-y-2">
                    <p className="text-xs font-medium text-card-text-muted">Requirements</p>
                    {requirements.map((text, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <input
                          value={text}
                          onChange={(event) => updateRequirement(index, event.target.value)}
                          maxLength={300}
                          placeholder={`Requirement ${index + 1}`}
                          aria-label={`Requirement ${index + 1}`}
                          className="min-w-0 flex-1 rounded-lg border border-border bg-bg px-3 py-2 text-sm text-heading"
                        />
                        <button
                          type="button"
                          onClick={() => removeRequirement(index)}
                          aria-label={`Remove requirement ${index + 1}`}
                          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-card-text-muted hover:text-disputed hover:bg-surface-2"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      disabled={requirements.length >= 20}
                      onClick={() => setRequirements((current) => [...current, ''])}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-accent disabled:opacity-50"
                    >
                      <ListPlus className="size-3.5" />
                      Add requirement
                    </button>
                  </div>

                  <label className="mt-3 block text-xs font-medium text-card-text-muted">
                    Note to author (optional)
                    <textarea
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      rows={4}
                      maxLength={500}
                      className="mt-1 w-full resize-none rounded-lg border border-border bg-bg px-3 py-2 text-sm text-heading"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={busy || !canSend}
                    className="mt-3 w-full rounded-lg bg-brand-gradient px-3 py-2.5 text-sm font-medium text-on-brand disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Send back to author
                  </button>
                </form>

                <div className="mt-5 rounded-xl border border-card-border p-3">
                  <ArticleLocationsEditor articleId={article.id} isEditor />
                </div>

                {error && <p role="alert" className="mt-3 text-xs text-disputed">{error}</p>}
              </aside>
            </div>
          </div>
        </div>
      )}

      {calendarNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[80] flex max-w-sm items-start gap-3 rounded-xl border border-sky-300/60 bg-card p-4 shadow-xl"
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
            <CalendarCheck className="size-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-heading">Editorial calendar updated</p>
            <p className="mt-0.5 text-xs text-text-muted">This article is now marked as being reviewed.</p>
          </div>
        </div>
      )}
    </>
  )
}
