/**
 * Session policy (requirements §12.1): a sign-in lasts 7 days and is renewed while the person is
 * active, so it ends after 7 days of inactivity. Payload stores each session on the account, so
 * signing out, a password reset, a suspension or "revoke sessions" ends it on the server.
 */
export const SESSION_SECONDS = 7 * 24 * 60 * 60

/**
 * Residents' sessions are renewed at most once a day (not on every page view), keeping database
 * writes low: a sign-in older than this is renewed on the next visit.
 */
export const RENEW_AFTER_SECONDS = 24 * 60 * 60
