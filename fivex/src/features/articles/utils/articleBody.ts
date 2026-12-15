import DOMPurify from 'dompurify'

// The typography of an article's text. The public article page renders with this, and the author's editor
// uses the same string for what they type, so writing and reading look the same.
export const ARTICLE_BODY_CLASSNAME =
  'article-body text-[15px] text-text leading-relaxed space-y-4 [&_img]:max-w-full [&_img]:rounded-lg [&_img]:my-2 [&_iframe]:w-full [&_iframe]:max-w-full [&_iframe]:rounded-lg [&_iframe]:border-0 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-heading [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-heading [&_blockquote]:border-l-2 [&_blockquote]:border-accent-border [&_blockquote]:pl-3 [&_blockquote]:text-text-muted [&_a]:text-accent [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-semibold'

export function extractXStatusId(postUrl: URL): string | null {
  const host = postUrl.hostname.toLowerCase().replace(/^www\./, '')
  if (host !== 'x.com' && host !== 'twitter.com' && host !== 'platform.x.com' && host !== 'platform.twitter.com') return null

  if (host === 'platform.x.com' || host === 'platform.twitter.com') {
    return postUrl.searchParams.get('id')?.match(/^\d+$/)?.[0] ?? null
  }

  return postUrl.pathname.match(/\/status(?:es)?\/(\d+)(?:[/?#]|$)/)?.[1] ?? null
}

export function normalizeXPostEmbedUrl(postUrl: URL): URL | null {
  const host = postUrl.hostname.toLowerCase().replace(/^www\./, '')
  if (host !== 'x.com' && host !== 'twitter.com') return null

  const statusId = extractXStatusId(postUrl)
  if (!statusId) return null

  const embedUrl = new URL('https://platform.twitter.com/embed/Tweet.html')
  embedUrl.searchParams.set('id', statusId)
  embedUrl.searchParams.set('dnt', 'true')
  embedUrl.searchParams.set('ref_src', 'twsrc^tfw')
  return embedUrl
}

// Author HTML must be sanitized before it is rendered, so formatting survives (headings, lists, links, images)
// without exposing readers to scripts smuggled into an article. Returns null when nothing is left to show.
export function sanitizeArticleHtml(html: string | undefined | null): string | null {
  if (!html) return null
  const cleanHtml = DOMPurify.sanitize(html, {
    ADD_TAGS: ['iframe'],
    ADD_ATTR: ['allow', 'allowfullscreen', 'height', 'loading', 'referrerpolicy', 'sandbox', 'title', 'width'],
  })
  const template = document.createElement('template')
  template.innerHTML = cleanHtml

  template.content.querySelectorAll('iframe').forEach((frame) => {
    const src = frame.getAttribute('src')
    if (!src) {
      frame.remove()
      return
    }

    let embedUrl: URL
    try {
      embedUrl = new URL(src, document.baseURI)
    } catch {
      frame.remove()
      return
    }
    if (embedUrl.protocol !== 'https:' || embedUrl.username || embedUrl.password) {
      frame.remove()
      return
    }

    const statusId = extractXStatusId(embedUrl)

    const isXEmbed = statusId !== null
    if (isXEmbed) {
      const blockquote = document.createElement('blockquote')
      blockquote.className = 'twitter-tweet'
      blockquote.setAttribute('data-dnt', 'true')
      const link = document.createElement('a')
      link.href = `https://x.com/i/status/${statusId}`
      link.textContent = 'View post on X'
      blockquote.append(link)
      frame.replaceWith(blockquote)
      return
    }

    frame.setAttribute(
      'sandbox',
      isXEmbed
        ? 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation'
        : 'allow-scripts allow-popups allow-popups-to-escape-sandbox',
    )
    if (isXEmbed) {
      frame.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; web-share')
      frame.setAttribute('allowfullscreen', '')
    } else {
      frame.removeAttribute('allow')
      frame.removeAttribute('allowfullscreen')
    }
    frame.setAttribute('referrerpolicy', isXEmbed ? 'strict-origin-when-cross-origin' : 'no-referrer')
    frame.setAttribute('loading', 'lazy')
    frame.setAttribute('title', frame.getAttribute('title')?.trim() || 'Embedded social media post')
  })

  return template.innerHTML.trim() || null
}

// Same shape as the original text, with every letter and digit replaced, so the blurred stand-in for locked
// paragraphs never reveals the real words.
export function scrambleText(text: string): string {
  const pick = (chars: string) => chars[Math.floor(Math.random() * chars.length)]
  return text.replace(/[a-z]/g, () => pick('abcdefghijklmnopqrstuvwxyz'))
    .replace(/[A-Z]/g, () => pick('ABCDEFGHIJKLMNOPQRSTUVWXYZ'))
    .replace(/[0-9]/g, () => pick('0123456789'))
}
