/**
 * A project's status as a word in a coloured pill. The word is always shown, so the colour is never
 * the only signal; finished and stopped projects look quieter.
 */
const TONE: Record<string, string> = {
  proposed: 'bg-surface-muted text-ink',
  approved: 'bg-accent/20 text-ink',
  in_progress: 'bg-primary-soft text-primary',
  on_hold: 'bg-warning-bg text-warning-ink',
  completed: 'bg-primary text-primary-foreground',
  cancelled: 'bg-surface-muted text-ink-muted line-through',
}

export function ProjectStatusBadge({ status, label }: { status: string; label: string }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[status] ?? TONE.proposed}`}>{label}</span>
}

/** Progress as a bar with its number (readable without colour). */
export function ProgressBar({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <span className="mt-1 block">
      <span className="flex justify-between text-xs text-ink-muted">
        <span>{label}</span>
        <span className="font-semibold text-ink">{v}%</span>
      </span>
      <span
        role="progressbar"
        aria-label={label}
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-1 block h-2 overflow-hidden rounded-full bg-surface-muted"
      >
        <span className="block h-full rounded-full bg-primary" style={{ width: `${v}%` }} />
      </span>
    </span>
  )
}
