import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ShareBar } from '@/components/shared/ShareBar'
import { WhatsAppButton, whatsappLink } from '@/components/shared/WhatsAppButton'

const labels = { share: 'Share', copy: 'Copy link', copied: 'Link copied', whatsapp: 'WhatsApp' }
const url = 'https://example.org/kn/announcements/water'
const waText = () => {
  const href = screen.getByRole('link', { name: /WhatsApp/ }).getAttribute('href') ?? ''
  return decodeURIComponent(href.split('?text=')[1] ?? '')
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('ShareBar', () => {
  it('sends the title, the extra line, the site name and the link to WhatsApp', () => {
    render(
      <ShareBar
        url={url}
        title="Water cut tomorrow"
        detail="19 Dec 2026"
        siteName="NIRNA"
        labels={labels}
      />,
    )
    expect(waText()).toBe(`Water cut tomorrow\n19 Dec 2026\nNIRNA\n${url}`)
  })

  it('shortens a very long title but always keeps the whole link', () => {
    render(<ShareBar url={url} title={'ನೀ'.repeat(200)} labels={labels} />)
    const [title, link] = waText().split('\n')
    expect(title.length).toBeLessThanOrEqual(120)
    expect(title.endsWith('…')).toBe(true)
    expect(link).toBe(url)
  })

  it('does not break when the page has no title in this language', () => {
    render(<ShareBar url={url} title={null} siteName="NIRNA" labels={labels} />)
    expect(waText()).toBe(`NIRNA\n${url}`)
  })

  it('says "Link copied" after copying', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    })
    render(<ShareBar url={url} title="T" labels={labels} />)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Copy link/ })))
    expect(screen.getByRole('button', { name: /Link copied/ })).toBeTruthy()
  })

  it('shows the link in a box when the phone cannot copy', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('blocked')) },
      configurable: true,
    })
    render(<ShareBar url={url} title="T" labels={labels} />)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Copy link/ })))
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe(url)
  })

  it('shows nothing when the CMS has no share words', () => {
    const { container } = render(
      <ShareBar url={url} title="T" labels={{ share: '', copy: '', copied: '', whatsapp: '' }} />,
    )
    expect(container.innerHTML).toBe('')
  })
})

describe('WhatsAppButton', () => {
  it('logo-only style still has a name for screen readers', () => {
    render(
      <WhatsAppButton
        label="WhatsApp"
        variant="icon"
        href={whatsappLink('Hi', '+91 98765 43210')}
      />,
    )
    const link = screen.getByRole('link', { name: 'WhatsApp' })
    expect(link.textContent).toBe('')
    expect(link.getAttribute('href')).toBe('https://wa.me/919876543210?text=Hi')
  })
})
