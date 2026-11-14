import { describe, expect, it } from 'vitest'

import { newsAuditAction } from '@/hooks/auditNews'

describe('which audit action a News change is', () => {
  it('create (with or without publishing)', () => {
    expect(newsAuditAction('create', { status: 'draft' })).toEqual(['article.created'])
    expect(newsAuditAction('create', { status: 'published' })).toEqual(['article.created', 'article.published'])
  })

  it('publish, unpublish, edit', () => {
    expect(newsAuditAction('update', { status: 'published' }, { status: 'draft' })).toEqual(['article.published'])
    expect(newsAuditAction('update', { status: 'unpublished' }, { status: 'published' })).toEqual(['article.unpublished'])
    expect(newsAuditAction('update', { status: 'draft' }, { status: 'draft' })).toEqual(['article.edited'])
  })

  it('delete (Trash) and restore', () => {
    expect(newsAuditAction('update', { status: 'deleted', deletedAt: 'x' }, { status: 'published' })).toEqual(['article.deleted'])
    expect(newsAuditAction('update', { status: 'unpublished', deletedAt: null }, { status: 'deleted', deletedAt: 'x' })).toEqual(['article.restored'])
  })

  it('external approve and reject', () => {
    const ext = { newsOrigin: 'external_api' }
    expect(newsAuditAction('update', { ...ext, status: 'published' }, { status: 'pending-review' })).toEqual(['external.approved'])
    expect(newsAuditAction('update', { ...ext, status: 'archived' }, { status: 'pending-review' })).toEqual(['external.rejected'])
  })
})
