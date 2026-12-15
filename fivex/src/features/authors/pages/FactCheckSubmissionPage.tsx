import { useState, type FormEvent } from 'react'
import { ArrowLeft, Check, Clock3, Image as ImageIcon, ShieldCheck, X } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { PageLoader } from '@/components/loaders/PageLoader'
import { getErrorMessage } from '@/lib/getErrorMessage'
import { articlesApi } from '../api/articles.api'
import { useFactCheckRequests } from '../hooks/useFactCheckRequests'
import type { MyArticle } from '../types/myArticle.types'
import type { FactCheckRequest, FactCheckRequestStatus } from '../types/factCheckRequest.types'

const ARTICLES_QUERY_KEY = ['authors', 'articles', 'mine']

const FACT_CHECK_STATUS: Record<MyArticle['factCheckStatus'] | FactCheckRequestStatus, { label: string; className: string }> = {
  none: { label: 'Not checked', className: 'bg-surface-2 text-text-muted border-border' },
  pending: { label: 'In review', className: 'bg-pending/10 text-pending border-pending/30' },
  in_review: { label: 'Editor checking', className: 'bg-pending/10 text-pending border-pending/30' },
  approved: { label: 'Verified', className: 'bg-verified/10 text-verified border-verified/30' },
  rejected: { label: 'Issues found', className: 'bg-disputed/10 text-disputed border-disputed/30' },
}

function ArticleImage({ article, className = '' }: { article: MyArticle; className?: string }) {
  return article.articleImageUrl ? (
    <img src={article.articleImageUrl} alt="" className={`h-full w-full object-cover ${className}`} />
  ) : (
    <div className={`flex h-full w-full items-center justify-center bg-surface-2 text-text-dim ${className}`}>
      <ImageIcon className="h-6 w-6" aria-hidden="true" />
    </div>
  )
}

function reviewedDate(request: FactCheckRequest | undefined, article: MyArticle) {
  const date = request?.reviewedAt ?? article.factCheckReviewedAt
  if (!date) return null
  return new Date(date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export function FactCheckSubmissionPage() {
  const articlesQuery = useQuery({
    queryKey: ARTICLES_QUERY_KEY,
    queryFn: articlesApi.listMyArticles,
  })
  const { requests, isLoading: isLoadingRequests, error: requestsError, submitRequest } = useFactCheckRequests()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null)
  const [claim, setClaim] = useState('')
  const [sources, setSources] = useState('')
  const [notes, setNotes] = useState('')
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const articles = articlesQuery.data ?? []
  const latestRequestByArticle = new Map<string, FactCheckRequest>()
  for (const request of requests) {
    if (!latestRequestByArticle.has(request.article.id)) {
      latestRequestByArticle.set(request.article.id, request)
    }
  }
  const requestedArticleIds = new Set(latestRequestByArticle.keys())
  const eligibleArticles = articles.filter(
    (article) => article.factCheckStatus === 'none' && !requestedArticleIds.has(article.id),
  )
  const factCheckedArticles = articles.filter(
    (article) => article.factCheckStatus !== 'none' || requestedArticleIds.has(article.id),
  )

  const selectedArticle = eligibleArticles.find((article) => article.id === selectedArticleId)
  const pageError = articlesQuery.error ?? requestsError

  const closeModal = () => {
    setIsModalOpen(false)
    setSelectedArticleId(null)
    setClaim('')
    setSources('')
    setNotes('')
    setSubmitError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedArticle) return

    setSubmitError(null)
    setIsSubmitting(true)
    try {
      await submitRequest({
        articleId: selectedArticle.id,
        claim: claim.trim(),
        sources: sources.trim(),
        notes: notes.trim(),
      })
      setSuccessMessage(`Fact-check request sent for “${selectedArticle.title}”.`)
      closeModal()
    } catch (error) {
      setSubmitError(getErrorMessage(error, 'Failed to submit fact-check request.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (articlesQuery.isLoading || isLoadingRequests) return <PageLoader label="Loading fact checks..." />

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-heading">Fact Checks</h1>
          <p className="mt-1 max-w-2xl text-sm text-text-muted">
            Follow fact-check reviews of your articles and read the review team&apos;s feedback.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSuccessMessage(null)
            setIsModalOpen(true)
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Request Fact-check
        </button>
      </div>

      {successMessage && (
        <p role="status" className="rounded-lg border border-verified/30 bg-verified/10 px-4 py-3 text-sm text-verified">
          {successMessage}
        </p>
      )}

      {pageError && (
        <p role="alert" className="rounded-lg border border-disputed/30 bg-disputed/10 px-4 py-3 text-sm text-disputed">
          {getErrorMessage(pageError, 'Could not load your fact-checks.')}
        </p>
      )}

      <section aria-labelledby="fact-check-history-heading" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-2">
          <h2 id="fact-check-history-heading" className="text-base font-semibold text-heading">
            Reviewed articles
          </h2>
          <span className="text-xs text-text-muted">{factCheckedArticles.length} articles</span>
        </div>

        {factCheckedArticles.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-5 py-8 text-center text-sm text-text-muted">
            Your fact-checked articles will appear here.
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-border">
            {factCheckedArticles.map((article) => {
              const request = latestRequestByArticle.get(article.id)
              const statusKey = article.factCheckStatus === 'none' && request
                ? request.status
                : article.factCheckStatus
              const status = FACT_CHECK_STATUS[statusKey]
              const feedback = request?.rejectionReason ?? article.factCheckRejectionReason
              const date = reviewedDate(request, article)

              return (
                <article key={article.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start">
                  <div className="h-20 w-32 shrink-0 overflow-hidden rounded-md border border-border bg-surface-2">
                    <ArticleImage article={article} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-heading">{article.title}</h3>
                      <span className={`rounded-full border px-2 py-0.5 text-xs ${status.className}`}>
                        {status.label}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-text-muted">{article.category}</p>

                    {request && (
                      <div className="mt-3 space-y-2 text-sm">
                        <p className="text-text">
                          <span className="font-medium text-heading">Claim checked:</span> {request.claim}
                        </p>
                        {request.notes && (
                          <p className="whitespace-pre-wrap break-words text-text-muted">
                            <span className="font-medium text-heading">Request notes:</span> {request.notes}
                          </p>
                        )}
                      </div>
                    )}

                    {feedback && (
                      <div className="mt-3 rounded-md border border-disputed/25 bg-disputed/5 px-3 py-2.5">
                        <p className="text-xs font-semibold text-disputed">Fact-check feedback</p>
                        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-text">{feedback}</p>
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
                      {request?.reviewedBy?.name && <span>Reviewed by {request.reviewedBy.name}</span>}
                      {date && (
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                          Reviewed {date}
                        </span>
                      )}
                      {statusKey === 'approved' && (
                        <span className="inline-flex items-center gap-1 text-verified">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Passed fact-check review
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {isModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-3 sm:p-6"
          onMouseDown={(event) => event.target === event.currentTarget && closeModal()}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="fact-check-modal-title"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-border bg-bg shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
              <div className="min-w-0">
                <h2 id="fact-check-modal-title" className="text-lg font-semibold text-heading">
                  {selectedArticle ? 'Request a fact-check' : 'Choose an article'}
                </h2>
                <p className="mt-1 text-sm text-text-muted">
                  {selectedArticle
                    ? 'Tell the review team which claim to verify and what sources support your story.'
                    : 'Select one of your articles that has not been fact-checked.'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close dialog"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-2 hover:text-heading"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </header>

            <div className="overflow-y-auto p-5">
              {selectedArticle ? (
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                  <div className="flex items-center gap-3 rounded-md border border-border bg-surface p-3">
                    <div className="h-14 w-20 shrink-0 overflow-hidden rounded border border-border bg-surface-2">
                      <ArticleImage article={selectedArticle} />
                    </div>
                    <p className="min-w-0 flex-1 text-sm font-semibold text-heading">{selectedArticle.title}</p>
                    <button
                      type="button"
                      onClick={() => setSelectedArticleId(null)}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-accent hover:underline"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Change
                    </button>
                  </div>

                  <label className="flex flex-col gap-1.5 text-xs font-medium text-text-muted">
                    Claim to verify
                    <textarea
                      value={claim}
                      onChange={(event) => setClaim(event.target.value)}
                      rows={2}
                      maxLength={500}
                      required
                      placeholder="The specific claim or statistic you want checked"
                      className="w-full resize-y rounded-md border border-border bg-bg px-3 py-2.5 text-sm font-normal text-heading placeholder:text-text-dim focus:outline-none focus:ring-2 focus:ring-accent-border"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-xs font-medium text-text-muted">
                    Sources
                    <textarea
                      value={sources}
                      onChange={(event) => setSources(event.target.value)}
                      rows={3}
                      maxLength={2000}
                      required
                      placeholder="Public records, interviews, or datasets used"
                      className="w-full resize-y rounded-md border border-border bg-bg px-3 py-2.5 text-sm font-normal text-heading placeholder:text-text-dim focus:outline-none focus:ring-2 focus:ring-accent-border"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-xs font-medium text-text-muted">
                    Summary for the review team
                    <textarea
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      rows={3}
                      maxLength={2000}
                      required
                      placeholder="Summarize your findings and any context the team should know"
                      className="w-full resize-y rounded-md border border-border bg-bg px-3 py-2.5 text-sm font-normal text-heading placeholder:text-text-dim focus:outline-none focus:ring-2 focus:ring-accent-border"
                    />
                  </label>

                  {submitError && <p role="alert" className="text-sm text-disputed">{submitError}</p>}

                  <footer className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="rounded-md border border-border px-4 py-2 text-sm font-medium text-heading hover:bg-surface-2"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!claim.trim() || !sources.trim() || !notes.trim() || isSubmitting}
                      className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
                    >
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      {isSubmitting ? 'Submitting...' : 'Submit request'}
                    </button>
                  </footer>
                </form>
              ) : eligibleArticles.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {eligibleArticles.map((article) => (
                    <button
                      key={article.id}
                      type="button"
                      onClick={() => setSelectedArticleId(article.id)}
                      className="overflow-hidden rounded-md border border-border bg-surface text-left transition hover:border-accent-border hover:bg-surface-2 focus:outline-none focus:ring-2 focus:ring-accent-border"
                    >
                      <div className="aspect-[16/9] overflow-hidden bg-surface-2">
                        <ArticleImage article={article} />
                      </div>
                      <div className="p-3">
                        <p className="line-clamp-2 text-sm font-semibold text-heading">{article.title}</p>
                        <p className="mt-1 text-xs text-text-muted">{article.category}</p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="rounded-md border border-dashed border-border px-5 py-8 text-center text-sm text-text-muted">
                  {articles.length === 0
                    ? 'Create an article before requesting a fact-check.'
                    : 'All of your articles have already been fact-checked or are awaiting review.'}
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}