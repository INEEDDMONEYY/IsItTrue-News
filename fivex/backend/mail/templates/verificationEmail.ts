import { renderEmail } from './layout.js'

export interface VerificationEmailParams {
  name: string
  code: string
  expiresInMinutes: number
}

export function verificationEmailTemplate({ name, code, expiresInMinutes }: VerificationEmailParams) {
  const { html, text } = renderEmail({
    preheader: 'Confirm your email address to finish creating your account.',
    heading: 'Verify your email',
    greeting: `Hi ${name},`,
    paragraphs: [
      'Enter this 6-digit code on IsItTrue News to finish creating your account:',
      `<strong style="font-size:28px;letter-spacing:6px">${code}</strong>`,
    ],
    footnote: `This code expires in ${expiresInMinutes} minutes. If you didn't create an account, you can safely ignore this email.`,
  })

  return { subject: 'Verify your email for IsItTrue News', html, text }
}
