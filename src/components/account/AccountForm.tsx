'use client'

import Link from 'next/link'
import { type FocusEvent, type FormEvent, startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from 'react'

import { Icon } from '@/components/shared/Icon'
import { type AccountFormState, type AccountMessage, checkFieldRule, type FieldRule } from '@/utilities/accountForms'
import { HONEYPOT_FIELD } from '@/utilities/suggestion'

export type Field = {
  name: string
  label: string
  type?: 'text' | 'email' | 'password' | 'tel' | 'select' | 'checkbox' | 'textarea'
  autoComplete?: string
  required?: boolean
  /** Shown after the label for optional fields. */
  optionalLabel?: string
  help?: string
  maxLength?: number
  /** Current value (profile forms). */
  defaultValue?: string
  defaultChecked?: boolean
  options?: { label: string; value: string }[]
  /** How the browser checks this field (the server checks it again with the same rule). */
  rule?: FieldRule
  /** Phone keyboard to show. */
  inputMode?: 'email' | 'tel' | 'text'
  /** Visible lines of a textarea (default 3). */
  rows?: number
}

const inputClass =
  'mt-1 w-full rounded-xl border border-border bg-surface px-4 py-3 text-base text-ink shadow-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 aria-[invalid=true]:border-red-500 aria-[invalid=true]:ring-red-200'

/** Long enough for a click or tap to finish before a message can shift the layout. */
const BLUR_CHECK_DELAY_MS = 250

/** The browser's own check per field: a message, or null once checked and fine. */
type Errors = Partial<Record<string, AccountMessage | null>>

/**
 * One small client form for every account page. Each field with a `rule` is checked as soon as the
 * visitor leaves it and again on sending, with a message under the field in the page's language
 * (from the CMS, "Account Texts"); the server checks everything again and its answer is shown the
 * same way. The browser's own (English-only) pop-ups are switched off.
 */
export function AccountForm({
  action,
  fields,
  hidden = {},
  submit,
  submitting,
  messages,
  successText,
  successExtra,
  botCheck = false,
  footer,
  confirmText,
  idPrefix,
}: {
  action: (prev: AccountFormState, form: FormData) => Promise<AccountFormState>
  fields: Field[]
  hidden?: Record<string, string>
  submit: string
  submitting: string
  messages: Partial<Record<AccountMessage, string>>
  /** Shown instead of the form after success (forms that do not move to another page). `{email}` = the address sent. */
  successText?: string
  /** Links under the success text. */
  successExtra?: ReactNode
  /** Adds the honeypot + timing check (registration). */
  botCheck?: boolean
  footer?: ReactNode
  /** Ask "Are you sure?" before sending. */
  confirmText?: string
  /** Prefix for the help/error ids, when another form on the page has a field of the same name. */
  idPrefix?: string
}) {
  const [state, run, pending] = useActionState(action, { status: 'idle' })
  // Two forms on one page may share a field name (e.g. "Current password"): `idPrefix` keeps their ids apart.
  const uid = idPrefix ? `${idPrefix}-` : ''
  const [errors, setErrors] = useState<Errors>({})
  const [tried, setTried] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  // When the form appeared (client clock): robots submit instantly.
  const startedAt = useRef(0)
  const statusRef = useRef<HTMLParagraphElement>(null)

  // The server's per-field answer, shown under the fields like the browser's own checks (not while
  // a new answer is on its way).
  const serverFields: Errors = state.status === 'error' && !pending ? (state.fields ?? {}) : {}

  useEffect(() => {
    startedAt.current = Date.now()
  }, [])
  useEffect(() => {
    if (state.status === 'idle') return
    const first = state.status === 'error' ? Object.keys(state.fields ?? {})[0] : undefined
    const firstInput = first ? formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`) : null
    if (firstInput) firstInput.focus()
    else statusRef.current?.focus()
  }, [state])

  const ruleOf = (name: string) => fields.find((f) => f.name === name)?.rule
  /** The message shown for a field: the browser's latest check, else the server's answer. */
  const codeOf = (name: string) => (name in errors ? errors[name] : serverFields[name]) ?? null

  /** Re-check one field (and any other field already showing a message, e.g. "confirm password"). */
  const recheck = (name: string) => {
    const form = formRef.current
    if (!form) return
    const data = new FormData(form)
    setErrors((prev) => {
      const next: Errors = { ...prev }
      for (const key of new Set([name, ...Object.keys(prev)])) {
        const rule = ruleOf(key)
        if (!rule) continue
        next[key] = checkFieldRule(rule, String(data.get(key) ?? ''), data)
      }
      return next
    })
  }

  const onBlur = (e: FocusEvent<HTMLFormElement>) => {
    const target = e.target as unknown as HTMLInputElement
    // Checked when left with something typed (empty required fields are flagged on sending) — a
    // moment later, so a message appearing above the button cannot move it while it is being
    // clicked (the click would miss).
    if (target.name && ruleOf(target.name) && (target.value || tried)) {
      const name = target.name
      window.setTimeout(() => recheck(name), BLUR_CHECK_DELAY_MS)
    }
  }
  const onInput = (e: FormEvent<HTMLFormElement>) => {
    const target = e.target as unknown as HTMLInputElement
    // A field showing a message is re-checked while typing, so the message goes as soon as it is right.
    if (target.name && (codeOf(target.name) || tried)) recheck(target.name)
  }

  if (state.status === 'ok' && successText) {
    return (
      <div className="grid gap-4">
        <p ref={statusRef} tabIndex={-1} role="status" className="rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary outline-none">
          {successText.replaceAll('{email}', state.detail ?? '').replaceAll('{reference}', state.detail ?? '')}
        </p>
        {successExtra}
      </div>
    )
  }

  const shownErrors = fields.filter((f) => codeOf(f.name))
  const serverError = state.status === 'error' && !pending ? messages[state.message] || messages.error : ''
  // Only field messages from the browser: one line on top says what to do.
  const error = serverError || (tried && shownErrors.length ? messages.invalid : '')
  // Forms that stay open (profile): a short confirmation above the form.
  const note =
    state.status === 'ok' && state.message
      ? (messages[state.message] ?? '').replace('{email}', state.detail ?? '').replace('{reference}', state.detail ?? '')
      : ''

  return (
    <form
      ref={formRef}
      // Submitted by hand so React keeps what was typed after an error.
      onSubmit={(e) => {
        e.preventDefault()
        const form = e.currentTarget
        const data = new FormData(form)
        // Every checked field gets a fresh result (null = fine), so no earlier server message lingers.
        const found: Errors = {}
        for (const f of fields) {
          if (f.rule) found[f.name] = checkFieldRule(f.rule, String(data.get(f.name) ?? ''), data)
        }
        setTried(true)
        const first = fields.find((f) => found[f.name])?.name
        if (first) {
          setErrors(found)
          form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
          return
        }
        if (confirmText && !window.confirm(confirmText)) return
        if (botCheck) data.set('startedAt', String(startedAt.current))
        // Fresh start: the server's answer decides what is shown next.
        setErrors({})
        startTransition(() => run(data))
      }}
      onBlur={onBlur}
      onInput={onInput}
      // If someone submits before the page is interactive, the browser sends the form itself:
      // POST keeps the fields (passwords!) in the request body — never in the address bar,
      // browser history or server logs.
      method="post"
      className="grid gap-4"
      noValidate
    >
      {note && (
        <p ref={statusRef} tabIndex={-1} role="status" className="rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary outline-none">
          {note}
        </p>
      )}
      {error && (
        <p ref={statusRef} tabIndex={-1} role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 outline-none">
          {error}
        </p>
      )}
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {botCheck && (
        <>
          <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label>
              Leave this empty
              <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />
            </label>
          </div>
        </>
      )}
      {fields.map((f) => {
        const code = codeOf(f.name)
        const fieldError = code ? messages[code] || messages.invalid : ''
        const describedBy = [f.help && `${uid}${f.name}-help`, fieldError && `${uid}${f.name}-error`].filter(Boolean).join(' ') || undefined
        const common = {
          name: f.name,
          'aria-invalid': fieldError ? true : undefined,
          'aria-describedby': describedBy,
          'aria-required': f.required || undefined,
        }
        return f.type === 'checkbox' ? (
          <label key={f.name} className="flex items-center gap-3 text-base text-ink">
            <input name={f.name} type="checkbox" defaultChecked={f.defaultChecked} className="size-5 accent-[var(--color-primary)]" />
            {f.label}
          </label>
        ) : f.type === 'password' ? (
          // Not wrapped in a <label>: the eye button must not become part of the box's name.
          <div key={f.name} className="block text-sm font-semibold text-ink">
            <label htmlFor={`${uid}${f.name}`}>
              {f.label}
              {f.optionalLabel && <span className="font-normal text-ink-muted"> {f.optionalLabel}</span>}
            </label>
            <PasswordInput
              common={{ ...common, id: `${uid}${f.name}` }}
              autoComplete={f.autoComplete}
              required={f.required}
              maxLength={f.maxLength}
              defaultValue={f.defaultValue}
              showLabel={messages.showPassword || 'Show password'}
              hideLabel={messages.hidePassword || 'Hide password'}
            />
            {f.help && (
              <span id={`${uid}${f.name}-help`} className="mt-1 block text-xs font-normal text-ink-muted">
                {f.help}
              </span>
            )}
            {fieldError && (
              <span id={`${uid}${f.name}-error`} className="mt-1 block text-sm font-normal text-red-700">
                {fieldError}
              </span>
            )}
          </div>
        ) : (
          <label key={f.name} className="block text-sm font-semibold text-ink">
            {f.label}
            {f.optionalLabel && <span className="font-normal text-ink-muted"> {f.optionalLabel}</span>}
            {f.type === 'select' ? (
              <select {...common} defaultValue={f.defaultValue} className={inputClass}>
                {(f.options ?? []).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : f.type === 'textarea' ? (
              <textarea {...common} defaultValue={f.defaultValue} maxLength={f.maxLength} rows={f.rows ?? 3} className={inputClass} />
            ) : (
              <input
                {...common}
                type={f.type ?? 'text'}
                autoComplete={f.autoComplete}
                inputMode={f.inputMode ?? (f.type === 'email' ? 'email' : f.type === 'tel' ? 'tel' : undefined)}
                autoCapitalize={f.type === 'email' ? 'none' : undefined}
                spellCheck={f.type === 'email' ? false : undefined}
                required={f.required}
                maxLength={f.maxLength}
                defaultValue={f.defaultValue}
                className={inputClass}
              />
            )}
            {f.help && (
              <span id={`${uid}${f.name}-help`} className="mt-1 block text-xs font-normal text-ink-muted">
                {f.help}
              </span>
            )}
            {fieldError && (
              <span id={`${uid}${f.name}-error`} className="mt-1 block text-sm font-normal text-red-700">
                {fieldError}
              </span>
            )}
          </label>
        )
      })}
      <button
        type="submit"
        disabled={pending}
        className="mt-2 h-12 rounded-full bg-primary px-6 font-semibold text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-60"
      >
        {pending ? submitting : submit}
      </button>
      {footer}
    </form>
  )
}

/** "Don't have an account? Register" style line under a form. */
export function FormFooterLink({ prompt, label, href }: { prompt?: string | null; label?: string | null; href: string }) {
  if (!label) return null
  return (
    <p className="text-center text-sm text-ink-muted">
      {prompt}{' '}
      <Link href={href} className="font-semibold text-primary underline-offset-4 hover:underline">
        {label}
      </Link>
    </p>
  )
}

/**
 * A password box with an eye button that shows or hides what was typed. Hidden by default; the
 * button is a real <button type="button"> (Tab to it, Enter or Space to press it; it never sends
 * the form), says what it will do ("Show password" / "Hide password") and reports its state with
 * aria-pressed. Only the box's type changes: the value, its checks and how it is sent stay the same.
 * The field's text is a <label for> the box, and the button sits outside it, so the box's spoken
 * name stays just the field's label.
 */
function PasswordInput({
  common,
  autoComplete,
  required,
  maxLength,
  defaultValue,
  showLabel,
  hideLabel,
}: {
  common: Record<string, unknown>
  autoComplete?: string
  required?: boolean
  maxLength?: number
  defaultValue?: string
  showLabel: string
  hideLabel: string
}) {
  const [visible, setVisible] = useState(false)
  return (
    <span className="relative mt-1 block">
      <input
        {...common}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required={required}
        maxLength={maxLength}
        defaultValue={defaultValue}
        className={`${inputClass} mt-0 pe-14`}
      />
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault()
          setVisible((v) => !v)
        }}
        aria-label={visible ? hideLabel : showLabel}
        aria-pressed={visible}
        title={visible ? hideLabel : showLabel}
        className="absolute inset-y-0 end-1 my-auto grid size-11 place-items-center rounded-lg text-ink-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
      >
        <Icon name={visible ? 'eyeOff' : 'eye'} className="size-5" />
      </button>
    </span>
  )
}
