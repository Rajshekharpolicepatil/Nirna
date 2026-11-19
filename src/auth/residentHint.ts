/**
 * A harmless "a resident is signed in here" hint for the page header — no personal data, and
 * readable by the page's own script (the real sign-in stays in the HTTP-only cookie). Public pages
 * are built once for everybody, so the header reads this hint in the browser to show "My account"
 * instead of "Sign in"; it then asks the server (`RESIDENT_SUMMARY_PATH`) whether the sign-in is
 * still valid and how many notices are unread. Safe to import in browser code.
 */
export const RESIDENT_HINT_COOKIE = 'nirna-resident'
export const RESIDENT_SUMMARY_PATH = '/api/residents/account-summary'
