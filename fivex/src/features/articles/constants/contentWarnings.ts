import type { ArticleContentWarning } from '../types/publicArticle.types'

export const ARTICLE_CONTENT_WARNING_LABELS: Record<ArticleContentWarning, string> = {
  graphic: 'This article may contain graphic content',
  sensitive:
    'This content does not display graphic content, but explores topics that some readers may disagree with or feel uncomfortable about',
  opinion: 'This article is opinion only',
}
