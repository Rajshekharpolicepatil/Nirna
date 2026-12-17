import type { Field, GlobalConfig } from 'payload'

import { anyone, superAdminOnly } from '@/access'
import { hiddenUnlessSuperAdmin } from '@/access/roles'
import { revalidateGlobalAfterChange } from '@/hooks/revalidateSite'

/**
 * Every word on the account pages (sign in, register, password reset, email verification,
 * Resident Dashboard) and in the account emails, in Kannada and English — editable here, never
 * hard-coded. Placeholders in {braces} are filled in automatically.
 */
export type Spec = [name: string, label: string, opts?: { long?: boolean; help?: string }]

const texts = (specs: Spec[]): Field[] =>
  specs.map(
    ([name, label, opts]) =>
      ({
        name,
        label,
        type: opts?.long ? 'textarea' : 'text',
        localized: true,
        maxLength: opts?.long ? 1000 : 200,
        ...(opts?.help && { admin: { description: opts.help } }),
      }) as Field,
  )

export const group = (name: string, label: string, specs: Spec[]): Field => ({
  name,
  label,
  type: 'group',
  fields: texts(specs),
})

export const ACCOUNT_TEXT_GROUPS = {
  login: [
    ['heading', 'Heading'],
    ['intro', 'Introduction', { long: true }],
    ['email', 'Email label'],
    ['password', 'Password label'],
    ['submit', 'Sign-in button'],
    ['submitting', 'Button while signing in'],
    ['forgotLink', 'Forgot password link'],
    ['registerPrompt', 'Text before the register link'],
    ['registerLink', 'Register link'],
    // Every password box on the website (sign-in, register, reset, change password).
    ['showPassword', 'Password eye button: show (read aloud)'],
    ['hidePassword', 'Password eye button: hide (read aloud)'],
  ],
  register: [
    ['heading', 'Heading'],
    ['intro', 'Introduction', { long: true }],
    ['name', 'First name label'],
    ['lastName', 'Last name label'],
    ['email', 'Email label'],
    ['mobile', 'Mobile number label'],
    ['ward', 'Ward label'],
    ['password', 'Password label'],
    ['confirmPassword', 'Confirm password label'],
    ['passwordHelp', 'Password rule', { help: '{min} = minimum length' }],
    ['optional', 'Word shown after optional fields'],
    ['submit', 'Register button'],
    ['submitting', 'Button while registering'],
    ['success', 'After registering (check your email)', { long: true }],
    ['loginPrompt', 'Text before the sign-in link'],
    ['loginLink', 'Sign-in link'],
  ],
  forgot: [
    ['heading', 'Heading'],
    ['intro', 'Introduction', { long: true }],
    ['email', 'Email label'],
    ['submit', 'Send button'],
    ['submitting', 'Button while sending'],
    ['success', 'After sending (same for every address)', { long: true, help: '{email} = the address typed in' }],
    ['differentEmail', 'Use a different email link'],
    ['backToLogin', 'Back to sign in link'],
  ],
  reset: [
    ['heading', 'Heading'],
    ['intro', 'Introduction', { long: true }],
    ['password', 'New password label'],
    ['confirmPassword', 'Confirm password label'],
    ['submit', 'Save button'],
    ['submitting', 'Button while saving'],
    ['invalidLink', 'Link expired or already used', { long: true }],
  ],
  verify: [
    ['successHeading', 'Verified — heading'],
    ['successText', 'Verified — text', { long: true }],
    ['failedHeading', 'Not verified — heading'],
    ['failedText', 'Not verified — text', { long: true }],
    ['continue', 'Continue button'],
  ],
  dashboard: [
    ['heading', 'Heading'],
    ['welcome', 'Welcome line', { help: '{name} = the resident’s name' }],
    ['intro', 'Introduction', { long: true }],
    ['profileHeading', 'Profile heading'],
    ['emailLabel', 'Email label'],
    ['mobileLabel', 'Mobile label'],
    ['wardLabel', 'Ward label'],
    ['notProvided', 'Shown for an empty detail'],
    ['logout', 'Sign out button'],
  ],
  dashboardSections: [
    ['complaints', 'My Complaints heading'],
    ['feedback', 'My Panchayat Feedback heading'],
    ['suggestions', 'My Project Suggestions heading'],
    ['comingSoon', 'Shown until the service opens', { long: true }],
    ['notificationsLink', 'Link to all notifications'],
    ['settingsLink', 'Link to account settings'],
  ],
  accountArea: [
    ['menuLabel', 'Account menu name (read aloud)'],
    ['overview', 'Menu: Overview'],
    ['notifications', 'Menu: Notifications'],
    ['settings', 'Menu: Account settings'],
    ['memberSince', 'Member since', { help: '{date} = the date the account was created' }],
    ['unreadTile', 'Box: unread notices'],
    ['languageTile', 'Box: notice language'],
    ['statusTile', 'Box: account'],
    ['statusActive', 'Account status: active'],
    ['statusDeletion', 'Account status: deletion requested'],
    ['completeProfile', 'Reminder when mobile or ward is missing', { long: true }],
    ['completeProfileLink', 'Reminder link'],
    ['editDetails', 'Edit details link'],
    ['markAllRead', 'Mark all as read button'],
    ['servicesHeading', 'Village services heading'],
    ['comingSoonBadge', '"Coming soon" label'],
    ['complaintsText', 'Complaints — short description', { long: true }],
    ['feedbackText', 'Panchayat feedback — short description', { long: true }],
    ['suggestionsText', 'Project suggestions — short description', { long: true }],
    // December 2026: JioAICloud card (opens jioaicloud.com in a new tab). Leave the heading empty to hide it.
    ['jioAiCloudHeading', 'JioAICloud card: heading (empty = card hidden)'],
    ['jioAiCloudText', 'JioAICloud card: short description', { long: true }],
    ['jioAiCloudOpen', 'JioAICloud card: link text'],
    ['newTab', 'Read aloud after links that open in a new tab'],
  ],
  profile: [
    ['heading', 'Heading'],
    ['detailsHeading', 'My details heading'],
    ['name', 'First name label'],
    ['lastName', 'Last name label'],
    ['mobile', 'Mobile label'],
    ['ward', 'Ward label'],
    ['language', 'Notification language label'],
    ['languageHelp', 'Notification language help', { long: true }],
    ['save', 'Save button'],
    ['saving', 'Button while saving'],
    ['saved', 'Saved message'],
    ['emailHeading', 'Change email heading'],
    ['currentEmail', 'Current email label'],
    ['newEmail', 'New email label'],
    ['emailButton', 'Send confirmation button'],
    ['emailSent', 'After sending', { long: true, help: '{email} = the new address' }],
    ['emailPending', 'A change is waiting', { long: true, help: '{email} = the new address' }],
    ['emailChanged', 'Email changed (confirmation page)', { long: true }],
    ['emailLinkInvalid', 'Email change link not valid', { long: true }],
    ['passwordHeading', 'Change password heading'],
    ['currentPassword', 'Current password label'],
    ['newPassword', 'New password label'],
    ['confirmPassword', 'Confirm new password label'],
    ['passwordButton', 'Change password button'],
    ['passwordChanged', 'Password changed message', { long: true }],
    ['wrongPassword', 'Current password wrong', { long: true }],
    ['backToDashboard', 'Back to dashboard link'],
  ],
  notifications: [
    ['heading', 'Heading'],
    ['empty', 'No notifications', { long: true }],
    ['markRead', 'Mark as read button'],
    ['unread', 'Unread label'],
    ['emergency', 'Emergency label'],
    ['notTranslated', 'Shown when not available in the chosen language', { help: '{language} = the language name' }],
    ['preferencesHeading', 'Preferences heading'],
    ['preferencesIntro', 'Preferences introduction', { long: true }],
    ['topicComplaint', 'Complaint updates'],
    ['topicFeedback', 'Panchayat feedback'],
    ['topicProject', 'Project suggestions'],
    ['topicMeeting', 'Gram Sabha and Panchayat meetings'],
    ['topicEvent', 'Village events and festivals'],
    ['topicScheme', 'Government scheme updates'],
    ['topicAnnouncement', 'Important announcements'],
    ['emergencyAlways', 'Emergency alerts note', { long: true }],
    ['savePreferences', 'Save preferences button'],
  ],
  deletion: [
    ['heading', 'Heading'],
    ['intro', 'Introduction', { long: true }],
    ['reason', 'Reason label (optional)'],
    ['button', 'Request deletion button'],
    ['confirm', 'Confirmation question', { long: true }],
    ['pending', 'Request waiting for review', { long: true }],
    ['rejected', 'Request was rejected', { long: true, help: '{reason} = the Super Admin’s reason' }],
    ['cancel', 'Cancel request button'],
  ],
  messages: [
    ['invalid', 'Form not filled in correctly (shown above the form)', { long: true }],
    ['required', 'A required field is empty'],
    ['nameInvalid', 'Name not valid', { long: true }],
    ['emailInvalid', 'Email address not valid', { long: true }],
    ['mobileInvalid', 'Mobile number not valid', { long: true }],
    ['passwordTooShort', 'Password too short', { help: '{min} = minimum length' }],
    ['passwordCommon', 'Password too easy to guess', { long: true }],
    ['passwordMismatch', 'Passwords do not match'],
    ['loginFailed', 'Wrong email or password', { long: true }],
    ['notVerified', 'Email not verified yet', { long: true }],
    ['locked', 'Too many attempts', { long: true }],
    ['blocked', 'Account suspended or closed', { long: true }],
    ['rateLimited', 'Too many requests', { long: true }],
    ['retry', 'Sent too quickly — press the button again', { long: true }],
    ['error', 'Something went wrong', { long: true }],
  ],
  emailInvitation: [
    ['subject', 'Subject'],
    ['heading', 'Heading'],
    ['body', 'Message', { long: true, help: '{name} = person’s name, {role} = their role' }],
    ['button', 'Button'],
    ['note', 'Small print', { long: true, help: '{hours} = hours the link stays valid' }],
  ],
  emailVerify: [
    ['subject', 'Subject'],
    ['heading', 'Heading'],
    ['body', 'Message', { long: true, help: '{name} = resident’s name' }],
    ['button', 'Button'],
    ['note', 'Small print', { long: true }],
  ],
  emailChange: [
    ['subject', 'Subject'],
    ['heading', 'Heading'],
    ['body', 'Message', { long: true, help: '{name} = resident’s name' }],
    ['button', 'Button'],
    ['note', 'Small print', { long: true, help: '{hours} = hours the link stays valid' }],
  ],
  emailReset: [
    ['subject', 'Subject'],
    ['heading', 'Heading'],
    ['body', 'Message', { long: true, help: '{name} = person’s name' }],
    ['button', 'Button'],
    ['note', 'Small print', { long: true, help: '{minutes} = minutes the link stays valid' }],
  ],
  emailNoAccount: [
    ['subject', 'Subject'],
    ['heading', 'Heading'],
    ['body', 'Message', { long: true }],
    ['button', 'Button (opens the register page)'],
    ['note', 'Small print', { long: true }],
  ],
  emailAlreadyRegistered: [
    ['subject', 'Subject'],
    ['heading', 'Heading'],
    ['body', 'Message', { long: true, help: '{name} = the resident’s name' }],
    ['button', 'Button (opens the sign-in page)'],
    ['note', 'Small print', { long: true }],
  ],
} as const satisfies Record<string, readonly Spec[]>

const GROUP_LABELS: Record<keyof typeof ACCOUNT_TEXT_GROUPS, string> = {
  login: 'Sign in page',
  register: 'Register page',
  forgot: 'Forgot password page',
  reset: 'New password page',
  verify: 'Email verification page',
  dashboard: 'Resident Dashboard',
  dashboardSections: 'Resident Dashboard — sections',
  accountArea: 'Resident Dashboard — menu, overview and services',
  profile: 'Resident profile page',
  notifications: 'Resident notifications',
  deletion: 'Account deletion request',
  messages: 'Messages',
  emailInvitation: 'Email — staff & reporter invitation',
  emailVerify: 'Email — resident verification',
  emailChange: 'Email — confirm a new email address',
  emailReset: 'Email — password reset',
  emailNoAccount: 'Email — password reset asked, but no account uses the address',
  emailAlreadyRegistered: 'Email — registered again with an existing account',
}

/**
 * One tab per section, for wording screens with several sections. Layout only: the tabs have no
 * name, so every text keeps its place in the database. The tab shows the section's name, so the
 * section's own heading is hidden.
 */
export const sectionTabs = (sections: Field[]): Field[] => [
  {
    type: 'tabs',
    tabs: sections.map((section) => ({
      label: 'label' in section && typeof section.label === 'string' ? section.label : '',
      fields: [{ ...section, label: false } as Field],
    })),
  },
]

const pagesTab = (keys: readonly (keyof typeof ACCOUNT_TEXT_GROUPS)[]) =>
  keys.map((k) => group(k, GROUP_LABELS[k], [...ACCOUNT_TEXT_GROUPS[k]] as Spec[]))

/**
 * Groups in "Account Texts" (sign-in pages, messages, emails): 89 texts. Postgres reads at most
 * about 97 translated texts of one global in a single query — add more to a new global instead.
 */
export const ACCOUNT_PAGE_GROUPS = ['login', 'register', 'forgot', 'reset', 'verify', 'messages'] as const
export const ACCOUNT_EMAIL_GROUPS = [
  'emailInvitation',
  'emailVerify',
  'emailChange',
  'emailReset',
  'emailNoAccount',
  'emailAlreadyRegistered',
] as const
/**
 * Groups in "Resident Dashboard Texts": 85 texts. A separate global because Postgres reads at most
 * about 97 translated texts of one global in a single query — add more to a new global instead.
 */
export const DASHBOARD_GROUPS = ['dashboard', 'dashboardSections', 'accountArea', 'profile', 'notifications', 'deletion'] as const

/** Shared settings of the text globals (read by anyone, edited by the Super Admin). */
export const textGlobalCommon = {
  admin: { group: 'Page wording', hidden: hiddenUnlessSuperAdmin },
  access: { read: anyone, update: superAdminOnly },
  hooks: { afterChange: [revalidateGlobalAfterChange] },
} satisfies Partial<GlobalConfig>

export const AccountTexts: GlobalConfig = {
  slug: 'account-texts',
  label: 'Account Texts',
  ...textGlobalCommon,
  admin: { ...textGlobalCommon.admin, description: 'Wording of the sign-in, registration and password pages and of the account emails.' },
  fields: [
    {
      type: 'tabs',
      tabs: [
        { label: 'Pages', fields: pagesTab(ACCOUNT_PAGE_GROUPS) },
        { label: 'Emails', fields: pagesTab(ACCOUNT_EMAIL_GROUPS) },
      ],
    },
  ],
}

export const ResidentDashboardTexts: GlobalConfig = {
  slug: 'resident-dashboard-texts',
  label: 'Resident Dashboard Texts',
  ...textGlobalCommon,
  admin: { ...textGlobalCommon.admin, description: 'Wording of the Resident Dashboard, account settings and notifications pages.' },
  fields: sectionTabs(pagesTab(DASHBOARD_GROUPS)),
}
