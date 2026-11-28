/**
 * A meeting's status as a word in a coloured pill. The word is always shown, so the colour is never
 * the only signal.
 */
const TONE: Record<string, string> = {
  scheduled: 'bg-primary-soft text-primary',
  held: 'bg-primary text-primary-foreground',
  postponed: 'bg-warning-bg text-warning-ink',
  cancelled: 'bg-surface-muted text-ink-muted line-through',
}

export function MeetingStatusBadge({ status, label }: { status: string; label: string }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[status] ?? TONE.scheduled}`}>{label}</span>
}
