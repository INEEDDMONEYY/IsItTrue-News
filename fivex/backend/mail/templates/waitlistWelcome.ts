import { renderEmail } from './layout.js'
import type { WaitlistInterest } from '../../modules/prelaunch/constants/waitlistInterest.js'

export interface WaitlistWelcomeParams {
  name?: string
  interest?: WaitlistInterest
}

const ROLE_LABELS: Record<WaitlistInterest, string> = {
  reader: 'reader',
  author: 'author',
  editor: 'editor or fact-checker',
  organization: 'organization',
}

export function waitlistWelcomeTemplate({ name, interest }: WaitlistWelcomeParams) {
  const { html, text } = renderEmail({
    preheader: "Thanks for signing up. We'll email you as soon as your access opens.",
    heading: "You're on the list",
    greeting: name ? `Hi ${name},` : 'Hi,',
    paragraphs: [
      interest
        ? `Thanks for signing up as a ${ROLE_LABELS[interest]} for early access to IsItTrue News. You're on the list, and we'll email you as soon as your access opens.`
        : "Thanks for signing up for early access to IsItTrue News. You're on the list, and we'll email you as soon as your access opens.",
    ],
    footnote: "If you didn't sign up, you can safely ignore this email and you won't hear from us again.",
  })

  return { subject: "You're on the IsItTrue News list", html, text }
}
