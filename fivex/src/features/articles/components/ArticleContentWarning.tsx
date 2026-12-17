import type { ArticleContentWarning } from '../types/publicArticle.types'
import { ARTICLE_CONTENT_WARNING_LABELS } from '../constants/contentWarnings'

export function ArticleContentWarning({ warning }: { warning?: ArticleContentWarning }) {
  if (!warning) return null

  return (
    <p
      role="note"
      className="rounded-lg border border-pending/30 bg-pending/10 px-4 py-3 text-sm font-medium text-heading"
    >
      {ARTICLE_CONTENT_WARNING_LABELS[warning]}
    </p>
  )
}
