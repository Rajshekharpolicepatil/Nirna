'use client'

import { startTransition, useActionState, useEffect, useRef, useState } from 'react'

import { submitSuggestion } from '@/actions/suggest'
import { Icon } from '@/components/shared/Icon'
import { HONEYPOT_FIELD, LIMITS, type SuggestState } from '@/utilities/suggestion'

type Labels = Record<
  | 'heading'
  | 'text'
  | 'open'
  | 'close'
  | 'kind'
  | 'kindNew'
  | 'kindCorrection'
  | 'placeName'
  | 'location'
  | 'details'
  | 'detailsHelp'
  | 'submitterName'
  | 'contact'
  | 'optional'
  | 'submit'
  | 'sending'
  | 'privacy'
  | 'success'
  | 'invalid'
  | 'rate'
  | 'error',
  string
>

const initial: SuggestState = { status: 'idle' }

const inputClass =
  'mt-1 w-full rounded-xl border border-border bg-surface px-4 py-2.5 text-sm text-ink shadow-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20'

/**
 * "Suggest a temple / institution" strip. The form opens in place; the server action stores the
 * suggestion privately for the Super Admin (see `actions/suggest.ts`).
 */
export function SuggestForm({
  id,
  section,
  locale,
  labels,
}: {
  id: string
  section: string
  locale: string
  labels: Labels
}) {
  const [open, setOpen] = useState(false)
  const [state, action, pending] = useActionState(submitSuggestion, initial)
  const [startedAt, setStartedAt] = useState(0)
  const statusRef = useRef<HTMLParagraphElement>(null)
  const formId = `${id}-form`

  // Time the form from when it is opened (bots post instantly). Client-only clock.
  const openForm = () => {
    setStartedAt(Date.now())
    setOpen(true)
  }

  useEffect(() => {
    if (state.status !== 'idle') statusRef.current?.focus()
  }, [state])

  const message =
    state.status === 'ok'
      ? labels.success
      : state.status === 'invalid'
        ? labels.invalid
        : state.status === 'rate'
          ? labels.rate
          : state.status === 'error'
            ? labels.error
            : ''
  const sent = state.status === 'ok'
  const optional = labels.optional ? ` ${labels.optional}` : ''

  return (
    <div className="overflow-hidden rounded-2xl bg-primary-soft shadow-(--shadow-card)">
      <div className="flex flex-col items-start gap-4 px-5 py-6 sm:flex-row sm:items-center sm:px-8">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-surface text-primary shadow-sm">
          <Icon name="megaphone" className="size-7" />
        </span>
        <div className="min-w-0 flex-1">
          {labels.heading && (
            <h2 className="font-heading text-2xl font-bold text-primary">{labels.heading}</h2>
          )}
          {labels.text && <p className="mt-1 text-sm text-ink sm:text-base">{labels.text}</p>}
        </div>
        {!sent && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={formId}
            onClick={() => (open ? setOpen(false) : openForm())}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary-hover"
          >
            {open && labels.close ? labels.close : labels.open}
            <Icon name={open ? 'close' : 'arrowRight'} className="size-4" />
          </button>
        )}
      </div>

      {message && (
        <p
          ref={statusRef}
          tabIndex={-1}
          role={sent ? 'status' : 'alert'}
          className={`mx-5 mb-5 rounded-xl px-4 py-3 text-sm outline-none sm:mx-8 ${
            sent ? 'bg-surface text-primary' : 'border border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {message}
        </p>
      )}

      {open && !sent && (
        <form
          id={formId}
          // Submitted by hand (not `action={…}`) so React does not clear the form: after a
          // rate-limit or save error the visitor keeps what they typed.
          onSubmit={(e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget)
            startTransition(() => action(data))
          }}
          className="grid gap-4 border-t border-primary/15 bg-surface px-5 py-6 sm:grid-cols-2 sm:px-8"
        >
          <input type="hidden" name="section" value={section} />
          <input type="hidden" name="language" value={locale} />
          <input type="hidden" name="startedAt" value={startedAt} />
          <input
            type="hidden"
            name="pageUrl"
            value={typeof window === 'undefined' ? '' : window.location.pathname}
          />
          {/* Honeypot: invisible to people, tempting to bots. */}
          <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label>
              Leave this empty
              <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />
            </label>
          </div>

          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-semibold text-ink">{labels.kind}</legend>
            <div className="mt-2 flex flex-wrap gap-4">
              {(
                [
                  ['new', labels.kindNew],
                  ['correction', labels.kindCorrection],
                ] as const
              ).map(([value, label]) => (
                <label key={value} className="inline-flex items-center gap-2 text-sm text-ink">
                  <input
                    type="radio"
                    name="kind"
                    value={value}
                    defaultChecked={value === 'new'}
                    className="size-4 accent-(--color-primary)"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="text-sm font-semibold text-ink">
            {labels.placeName}
            <input
              name="placeName"
              required
              minLength={2}
              maxLength={LIMITS.placeName}
              className={inputClass}
            />
          </label>
          <label className="text-sm font-semibold text-ink">
            {labels.location}
            {optional && <span className="font-normal text-ink-muted">{optional}</span>}
            <input name="location" maxLength={LIMITS.location} className={inputClass} />
          </label>
          <label className="text-sm font-semibold text-ink sm:col-span-2">
            {labels.details}
            <textarea
              name="details"
              required
              minLength={5}
              maxLength={LIMITS.details}
              rows={4}
              aria-describedby={labels.detailsHelp ? `${id}-details-help` : undefined}
              className={inputClass}
            />
            {labels.detailsHelp && (
              <span id={`${id}-details-help`} className="mt-1 block text-xs font-normal text-ink-muted">
                {labels.detailsHelp}
              </span>
            )}
          </label>
          <label className="text-sm font-semibold text-ink">
            {labels.submitterName}
            {optional && <span className="font-normal text-ink-muted">{optional}</span>}
            <input
              name="submitterName"
              maxLength={LIMITS.submitterName}
              autoComplete="name"
              className={inputClass}
            />
          </label>
          <label className="text-sm font-semibold text-ink">
            {labels.contact}
            {optional && <span className="font-normal text-ink-muted">{optional}</span>}
            <input name="contact" maxLength={LIMITS.contact} className={inputClass} />
          </label>

          {labels.privacy && (
            <p className="text-xs leading-relaxed text-ink-muted sm:col-span-2">{labels.privacy}</p>
          )}
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-60"
            >
              {pending ? labels.sending || labels.submit : labels.submit}
              <Icon name="arrowRight" className="size-4" />
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
