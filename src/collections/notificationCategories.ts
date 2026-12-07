/** Notification topics (shared by Notifications and residents' preferences). */
export const notificationCategories = [
  { label: 'Account', value: 'account' },
  { label: 'Complaint update', value: 'complaint' },
  { label: 'Panchayat feedback', value: 'feedback' },
  { label: 'Project suggestion', value: 'project' },
  { label: 'Gram Sabha / meeting', value: 'meeting' },
  { label: 'Event / festival', value: 'event' },
  { label: 'Government scheme', value: 'scheme' },
  { label: 'Announcement', value: 'announcement' },
  { label: 'Emergency', value: 'emergency' },
  // Admin accounts: content submitted for review / changes requested (User Management spec §4).
  { label: 'Content review', value: 'content' },
] as const

export type NotificationCategory = (typeof notificationCategories)[number]['value']
