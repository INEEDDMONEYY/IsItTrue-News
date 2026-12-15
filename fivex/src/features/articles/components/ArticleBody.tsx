import { useEffect, useRef } from 'react'
import { ARTICLE_BODY_CLASSNAME } from '../utils/articleBody'

interface ArticleBodyHtmlProps {
  // Must come from sanitizeArticleHtml.
  html: string
  // Stops select/copy, used for the locked preview shown to anonymous readers.
  protectedContent?: boolean
}

export function ArticleBodyHtml({ html, protectedContent = false }: ArticleBodyHtmlProps) {
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const body = bodyRef.current
    if (!body) return

    const hasXPost = Boolean(body.querySelector('.twitter-tweet'))
    if (!hasXPost) return

    const loadWidget = () => {
      const widgets = (window as Window & {
        twttr?: { widgets?: { load?: (root?: HTMLElement) => void } }
      }).twttr
      widgets?.widgets?.load?.(body)
    }

    const existingScript = document.querySelector<HTMLScriptElement>('script[src="https://platform.twitter.com/widgets.js"]')
    if (existingScript) {
      if (existingScript.dataset.loaded === 'true') loadWidget()
      else existingScript.addEventListener('load', loadWidget, { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = 'https://platform.twitter.com/widgets.js'
    script.async = true
    script.onload = () => {
      script.dataset.loaded = 'true'
      loadWidget()
    }
    document.body.append(script)
  }, [html])

  return (
    <div
      ref={bodyRef}
      className={ARTICLE_BODY_CLASSNAME}
      style={protectedContent ? { userSelect: 'none' } : undefined}
      onCopy={protectedContent ? (event) => event.preventDefault() : undefined}
      onCut={protectedContent ? (event) => event.preventDefault() : undefined}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
