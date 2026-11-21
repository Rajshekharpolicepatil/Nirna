import type { Access, SanitizedConfig } from 'payload'

import { isActive } from './roles'

/** Payload's own collection that records who is editing which document in the admin. */
export const DOCUMENT_LOCKS_SLUG = 'payload-locked-documents'

const activeAdminAccount: Access = ({ req }) => isActive(req.user)

/**
 * Payload creates its document-lock collection itself, open to ANY signed-in account — residents
 * included (they could list who is editing what, or add and remove locks). Payload has no setting
 * for this, so the rules are tightened on the finished configuration: only active admin accounts
 * (the only people who edit in the admin) may read, create, change or remove locks. Applies to
 * REST, GraphQL and the Local API alike. Without a lock collection there is nothing to restrict.
 */
export function restrictDocumentLocks(config: SanitizedConfig): SanitizedConfig {
  const locks = config.collections.find((collection) => collection.slug === DOCUMENT_LOCKS_SLUG)
  if (locks) {
    locks.access = {
      ...locks.access,
      create: activeAdminAccount,
      read: activeAdminAccount,
      update: activeAdminAccount,
      delete: activeAdminAccount,
    }
  }
  return config
}
