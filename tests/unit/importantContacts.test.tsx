import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { type Contact, ContactsDirectory } from '@/components/contacts/ContactsDirectory'
import { displayPhone, isMobile, normalizePhone, telHref } from '@/lib/contacts/phone'

afterEach(cleanup)

describe('normalizePhone', () => {
  it.each([
    ['98765 43210', '+919876543210'],
    ['+91 98765-43210', '+919876543210'],
    ['919876543210', '+919876543210'],
    ['09876543210', '09876543210'],
    ['08352-123456', '08352123456'],
    ['080 12345678', '08012345678'],
    ['8352123456', '+918352123456'],
    ['2345678901', '02345678901'],
    ['108', '108'],
    ['1098', '1098'],
    ['14444', '14444'],
  ])('%s → %s', (typed, stored) => {
    expect(normalizePhone(typed)).toBe(stored)
  })

  it.each([
    '',
    '  ',
    '12',
    '123456',
    '12345678',
    '+1 555 123 4567',
    '+91 12345',
    '0000000000',
    '98765 432101',
  ])('refuses "%s"', (typed) => {
    expect(normalizePhone(typed)).toBeNull()
  })
})

describe('showing and dialling numbers', () => {
  it('shows a mobile in two groups and keeps a landline with its 0', () => {
    expect(displayPhone('+919876543210')).toBe('98765 43210')
    expect(displayPhone('08352123456')).toBe('08352123456')
    expect(displayPhone('112')).toBe('112')
  })

  it('only mobiles count as mobile (WhatsApp)', () => {
    expect(isMobile('+919876543210')).toBe(true)
    expect(isMobile('08352123456')).toBe(false)
    expect(isMobile('108')).toBe(false)
  })

  it('dials the stored number', () => {
    expect(telHref('+919876543210')).toBe('tel:+919876543210')
    expect(telHref('08352123456')).toBe('tel:08352123456')
  })
})

const labels = {
  searchPlaceholder: 'Search',
  allLabel: 'All',
  callLabel: 'Call',
  copyLabel: 'Copy number',
  copiedLabel: 'Copied',
  whatsappLabel: 'WhatsApp',
  noResultsText: 'Nothing found',
}
const groups = [
  { value: 'emergency', label: 'Emergency' },
  { value: 'health', label: 'Health' },
  { value: 'panchayat', label: 'Panchayat' },
]
const contacts: Contact[] = [
  {
    id: 1,
    role: 'Emergency',
    category: 'emergency',
    numbers: [{ number: '112', whatsapp: false }],
  },
  {
    id: 2,
    role: 'ASHA worker',
    personName: 'Sunanda',
    category: 'health',
    numbers: [
      { number: '+919876543210', whatsapp: true, label: 'Mobile' },
      { number: '08352123456', whatsapp: false, label: 'Health centre' },
    ],
  },
  {
    id: 3,
    role: 'PDO',
    category: 'panchayat',
    numbers: [{ number: '+919988776655', whatsapp: false }],
  },
]

const renderDirectory = (list = contacts) =>
  render(<ContactsDirectory contacts={list} groups={groups} labels={labels} />)
const calls = () =>
  screen.getAllByRole('link', { name: /^Call/ }).map((a) => a.getAttribute('href'))

describe('ContactsDirectory', () => {
  it('gives every number its own call button, emergency first', () => {
    renderDirectory()
    expect(calls()).toEqual([
      'tel:112',
      'tel:+919876543210',
      'tel:08352123456',
      'tel:+919988776655',
    ])
  })

  it('shows WhatsApp only where it is ticked', () => {
    renderDirectory()
    const wa = screen.getAllByRole('link', { name: /WhatsApp/ })
    expect(wa).toHaveLength(1)
    expect(wa[0]!.getAttribute('href')).toContain('wa.me/919876543210')
  })

  it('finds a person by number typed with a space, and keeps emergency numbers on screen', () => {
    renderDirectory()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '98765 43' } })
    expect(calls()).toEqual(['tel:112', 'tel:+919876543210', 'tel:08352123456'])
  })

  it('says so when nothing matches', () => {
    renderDirectory()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } })
    expect(screen.getByRole('status').textContent).toBe('Nothing found')
  })

  it('filters by group, and hides the group buttons when only one group is used', () => {
    renderDirectory()
    fireEvent.click(screen.getByRole('button', { name: 'Panchayat' }))
    expect(calls()).toEqual(['tel:112', 'tel:+919988776655'])
    cleanup()
    renderDirectory(contacts.slice(0, 2))
    expect(screen.queryByRole('button', { name: 'All' })).toBeNull()
  })
})
