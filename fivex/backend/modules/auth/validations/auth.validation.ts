import { z } from 'zod'

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password is too long')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[0-9]/, 'Password must include a number')

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80, 'Name is too long'),
    email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
    password: passwordSchema,
    // The only self-selectable account type at sign-up — every other role is
    // assigned server-side later (become-author/editor flows, admin creation).
    accountType: z.enum(['individual', 'organization']).optional().default('individual'),
    organizationName: z
      .string()
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(120, 'Organization name is too long')
      .optional(),
  })
  .refine((data) => data.accountType !== 'organization' || !!data.organizationName, {
    message: 'Organization name is required for organization accounts',
    path: ['organizationName'],
  })

export type RegisterInput = z.infer<typeof registerSchema>

export const resendVerificationSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
})

export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>

export const verifyEmailSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'The verification code must be 6 digits'),
})

export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>

export const verifyAdvertiserEmailSchema = z.object({
  token: z.string().min(1, 'A verification token is required'),
})

export type VerifyAdvertiserEmailInput = z.infer<typeof verifyAdvertiserEmailSchema>

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export type LoginInput = z.infer<typeof loginSchema>

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address').max(254),
})

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>

export const resetPasswordSchema = z.object({
  // Tokens are 64 hex characters; the cap just stops oversized input reaching the database.
  token: z.string().trim().min(1, 'A reset token is required').max(200, 'This reset link is invalid.'),
  password: passwordSchema,
})

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>

