import { AppError } from '../../../shared/errors/AppError.js'
import { ROLES, type Role } from '../../../shared/constants/roles.js'
import { factCheckRepository } from '../repositories/factCheck.repository.js'
import { articleRepository } from '../../articles/repositories/article.repository.js'
import { notificationService } from '../../notifications/services/notification.service.js'
import { userRepository } from '../../users/repositories/user.repository.js'
import { auditLogService } from '../../auditLogs/services/auditLog.service.js'
import type { CreateFactCheckRequestInput } from '../validations/factCheck.validation.js'

export const factCheckService = {
  async submitRequest(requestedBy: string, input: CreateFactCheckRequestInput) {
    const article = await articleRepository.findById(input.articleId)
    if (!article) {
      throw new AppError('Article not found.', 404)
    }

    const alreadyPending = await factCheckRepository.hasPendingForArticle(input.articleId)
    if (alreadyPending) {
      throw new AppError('This article already has a fact-check request awaiting review.', 400)
    }

    const factCheck = await factCheckRepository.create({
      article: input.articleId,
      requestedBy,
      claim: input.claim,
      sources: input.sources,
      notes: input.notes,
    })

    await articleRepository.setFactCheckPending(input.articleId)
    await auditLogService.record({
      eventType: 'fact_check.request_submitted',
      actor: { id: requestedBy },
      resource: { type: 'fact_check', id: String(factCheck._id), title: article.title },
    })

    return factCheck
  },

  async listMine(requestedBy: string) {
    return factCheckRepository.findByRequester(requestedBy)
  },

  async listPending() {
    return factCheckRepository.findByStatus('pending')
  },

  async listAll() {
    return factCheckRepository.findAll()
  },

  async start(id: string, actingUser: string) {
    const factCheck = await factCheckRepository.findById(id)
    if (!factCheck) throw new AppError('Fact-check request not found.', 404)
    if (factCheck.status !== 'pending') throw new AppError('Only pending fact-check requests can be started.', 409)

    await factCheckRepository.setInReview(id, actingUser)
    const [article, editor] = await Promise.all([
      articleRepository.findById(factCheck.article.toString()),
      userRepository.findById(actingUser),
    ])
    if (article) {
      await notificationService.notify({
        recipient: article.author.toString(),
        type: 'fact-check',
        title: 'Fact-check started',
        message: `An editor has started a fact-check on your article "${article.title}".`,
        priority: 'normal',
        action: 'view',
        actionLabel: 'Track fact-check',
        href: '/dashboard/fact-checks',
        relatedId: factCheck.article.toString(),
        relatedType: 'article',
        ...(editor ? { actor: { id: actingUser, name: editor.name } } : {}),
      })
    }
  },

  async approve(id: string, actingUser: string) {
    const factCheck = await factCheckRepository.findById(id)
    if (!factCheck) {
      throw new AppError('Fact-check request not found.', 404)
    }

    await factCheckRepository.setApproved(id, actingUser)
    const article = await articleRepository.setFactCheckApproved(factCheck.article.toString(), actingUser)
    await auditLogService.record({
      eventType: 'fact_check.request_approved',
      actor: { id: actingUser },
      resource: { type: 'fact_check', id, title: article?.title ?? factCheck.article.toString() },
    })
    if (article) {
      await notificationService.notify({
        recipient: article.author.toString(),
        type: 'fact-check',
        title: 'Your article was fact-checked',
        message: `Your article "${article.title}" passed fact-check review and is now published as fact-checked.`,
        priority: 'normal',
        action: 'view',
        actionLabel: 'View article',
        href: `/article/${article.slug}`,
        relatedId: factCheck.article.toString(),
        relatedType: 'article',
      })
    }
  },

  async reject(id: string, actingUser: string, reason: string) {
    const factCheck = await factCheckRepository.findById(id)
    if (!factCheck) {
      throw new AppError('Fact-check request not found.', 404)
    }

    await factCheckRepository.setRejected(id, actingUser, reason)
    const article = await articleRepository.setFactCheckRejected(factCheck.article.toString(), reason, actingUser)
    await auditLogService.record({
      eventType: 'fact_check.request_rejected',
      actor: { id: actingUser },
      resource: { type: 'fact_check', id, title: article?.title ?? factCheck.article.toString() },
      metadata: { reason },
    })
    if (article) {
      await notificationService.notify({
        recipient: article.author.toString(),
        type: 'fact-check',
        title: 'Fact check issues found',
        message: `Your article "${article.title}" had fact-check issues: ${reason}`,
        priority: 'high',
        action: 'review',
        actionLabel: 'Review issues',
        href: `/article/${article.slug}`,
        relatedId: factCheck.article.toString(),
        relatedType: 'article',
      })
    }
  },
}

// Re-exported for clarity at call sites that only need the role list.
export const FACT_CHECK_SUBMITTER_ROLES: Role[] = [ROLES.AUTHOR, ROLES.EDITOR, ROLES.ADMIN]
