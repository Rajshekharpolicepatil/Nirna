'use client'

import Image from 'next/image'
import { useRef, useState } from 'react'

import { Icon } from '@/components/shared/Icon'
import { PlaceholderImage } from '@/components/shared/PlaceholderImage'
import type { ResolvedImage } from '@/utilities/media'

export type PosterLabels = { view: string; download: string; close: string; illustrative?: string }

/** Save the original picture on the phone (the storage allows it; falls back to opening it). */
async function savePicture(src: string, fileName: string) {
  try {
    const blob = await (await fetch(src)).blob()
    const href = URL.createObjectURL(blob)
    const a = Object.assign(document.createElement('a'), { href, download: fileName })
    a.click()
    setTimeout(() => URL.revokeObjectURL(href), 2000)
  } catch {
    window.open(src, '_blank', 'noopener')
  }
}

export function DownloadPictureButton({
  src,
  fileName,
  label,
  className = '',
}: {
  src: string
  fileName: string
  label: string
  className?: string
}) {
  return (
    <button type="button" onClick={() => savePicture(src, fileName)} className={className}>
      <Icon name="download" className="size-5" />
      {label}
    </button>
  )
}

/**
 * A poster or main picture shown whole; a tap opens it full screen (the browser's own dialog),
 * where it can be pinched to zoom and downloaded. Phone first: the large original is only fetched
 * when the visitor opens it.
 */
export function PosterViewer({
  image,
  fileName,
  labels,
  sizes,
  priority,
  className = '',
}: {
  image: ResolvedImage
  fileName: string
  labels: PosterLabels
  sizes: string
  priority?: boolean
  className?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const full = image.fullSrc ?? image.src
  const show = () => {
    setOpen(true)
    dialog.current?.showModal()
  }

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-label={labels.view || undefined}
        className="group relative block w-full cursor-zoom-in text-start"
      >
        <PlaceholderImage
          image={image}
          illustrativeLabel={labels.illustrative}
          placeholderAlt={image.alt}
          label=""
          fit="whole"
          sizes={sizes}
          priority={priority}
          className={className}
        />
        <span className="absolute right-3 bottom-3 inline-flex size-10 items-center justify-center rounded-full bg-white/90 text-ink shadow-md group-hover:bg-white">
          <Icon name="zoomIn" className="size-5" />
        </span>
      </button>

      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-label={image.alt}
        className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-black p-0 text-white backdrop:bg-black"
      >
        <div className="flex h-full flex-col">
          <div className="flex justify-end p-2">
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="inline-flex size-12 items-center justify-center rounded-full hover:bg-white/10"
              aria-label={labels.close || undefined}
            >
              <Icon name="close" className="size-6" />
            </button>
          </div>
          {/* Sharper than the screen (2x its width on phones) so small print stays readable when pinched. */}
          <div className="relative min-h-0 flex-1 touch-pinch-zoom">
            {open && (
              <Image
                src={full}
                alt={image.alt}
                fill
                sizes="(min-width: 1024px) 100vw, 200vw"
                className="object-contain"
              />
            )}
          </div>
          <div className="flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <DownloadPictureButton
              src={full}
              fileName={fileName}
              label={labels.download}
              className="inline-flex h-12 items-center gap-2 rounded-full border border-white/70 px-6 text-sm font-semibold hover:bg-white/10"
            />
          </div>
        </div>
      </dialog>
    </>
  )
}
