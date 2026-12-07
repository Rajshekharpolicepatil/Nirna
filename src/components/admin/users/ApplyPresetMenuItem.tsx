'use client'

import { ConfirmationModal, PopupList, Select, toast, useModal } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { applyPresetAction, type PresetPreview, previewPresetAction } from '@/actions/accountAdmin'

const MODAL = 'account-apply-permission-preset'

/** A short titled list inside the review dialog. */
function Section({ title, role, rows }: { title: string; role?: string; rows?: string[] }) {
  return (
    <div style={{ marginBottom: 'var(--base)' }}>
      <strong>
        {title}
        {role ? ` (role: ${role})` : ''}
      </strong>
      {rows?.length ? (
        <ul style={{ margin: 0, paddingInlineStart: 'var(--base)' }}>
          {rows.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ) : (
        <div>No module permissions.</div>
      )}
    </div>
  )
}

/**
 * "Apply permission preset" in a User's ⋮ menu (Super Admin). Shows the current permissions, the
 * preset's defaults and the result BEFORE anything is saved (spec §6); confirming saves and records
 * it in the Audit Log. Payload's own menu button, confirmation dialog, select and toast.
 */
export function ApplyPresetMenuItem({ accountId, disabled }: { accountId: number; disabled?: boolean }) {
  const { openModal } = useModal()
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [preview, setPreview] = useState<PresetPreview | null>(null)
  const [presetId, setPresetId] = useState<number | undefined>()

  const load = (id?: number) =>
    startTransition(async () => {
      const result = await previewPresetAction(accountId, id)
      if (!result.ok) toast.error(result.message ?? 'The preset could not be loaded.')
      setPreview(result.ok ? result : null)
    })

  const options = (preview?.presets ?? []).map((p) => ({ label: p.name, value: String(p.id) }))
  const chosen = options.find((o) => o.value === String(presetId))

  return (
    <>
      <PopupList.Button
        disabled={disabled}
        onClick={() => {
          setPresetId(undefined)
          setPreview(null)
          load()
          openModal(MODAL)
        }}
      >
        Apply permission preset
      </PopupList.Button>
      <ConfirmationModal
        modalSlug={MODAL}
        heading="Apply a permission preset"
        body={
          <div>
            <p>Choose a preset to see what changes. Nothing is saved until you confirm.</p>
            <Select
              options={options}
              value={chosen}
              isClearable={false}
              placeholder="Choose a preset"
              onChange={(option) => {
                const id = Number((option as { value: string }).value)
                setPresetId(id)
                load(id)
              }}
            />
            {presetId && preview?.final ? (
              <div style={{ marginTop: 'var(--base)' }}>
                <Section title="Current" role={preview.previous?.role} rows={preview.previous?.rows} />
                <Section title="Preset defaults" role={preview.defaults?.role} rows={preview.defaults?.rows} />
                <Section title="After applying" role={preview.final.role} rows={preview.final.rows} />
              </div>
            ) : null}
          </div>
        }
        confirmLabel="Apply preset"
        confirmingLabel="Applying…"
        onConfirm={async () => {
          if (!presetId) {
            toast.error('Choose a preset first.')
            return
          }
          const result = await applyPresetAction(accountId, presetId)
          if (result.ok) {
            toast.success(result.message)
            router.refresh()
          } else toast.error(result.message)
        }}
      />
    </>
  )
}
