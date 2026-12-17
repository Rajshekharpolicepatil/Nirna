import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Residents } from '@/collections/Residents'
import { Users } from '@/collections/Users'
import { JIOAICLOUD_URL, JioAICloudLink } from '@/components/admin/JioAICloudLink'
import {
  isMissingRequired,
  validateFirstName,
  validateLastName,
} from '@/fields/personFields'

afterEach(() => cleanup())

/** First / last names on both kinds of account; a mobile number for residents only; JioAICloud. */
const admin = { operation: 'create', req: { payloadAPI: 'REST' } } as const
const script = { operation: 'create', req: { payloadAPI: 'local' } } as const
const legacyEdit = { operation: 'update', previousValue: undefined, req: { payloadAPI: 'REST' } } as const
const filledEdit = { operation: 'update', previousValue: 'Patil', req: { payloadAPI: 'REST' } } as const

type AnyField = { name?: string; type?: string; required?: boolean; label?: string; fields?: AnyField[]; tabs?: AnyField[]; admin?: { condition?: unknown } }
// Rows and unnamed tabs are layout only: the fields inside them are top-level data fields.
const flat = (fields: readonly unknown[]): AnyField[] =>
  (fields as AnyField[]).flatMap((f) =>
    f.type === 'row' && f.fields ? flat(f.fields) : f.type === 'tabs' && f.tabs ? f.tabs.flatMap((t) => (t.name ? [] : flat(t.fields ?? []))) : [f],
  )
const fieldOf = (fields: readonly unknown[], name: string) => flat(fields).find((f) => f.name === name)

describe('Administrative accounts (Users): Name and Last Name, no mobile number', () => {
  it('Name and Last Name come first, both marked required', () => {
    expect(flat(Users.fields).slice(0, 2).map((f) => f.name)).toEqual(['name', 'lastName'])
    expect(fieldOf(Users.fields, 'name')).toMatchObject({ required: true, label: 'Name' })
    expect(fieldOf(Users.fields, 'lastName')).toMatchObject({ required: true, label: 'Last Name' })
  })

  it('has no Mobile Number field', () => {
    expect(fieldOf(Users.fields, 'mobile')).toBeUndefined()
  })
})

describe('Resident accounts: First name, Last name, Mobile number', () => {
  it('all three are marked required in the admin', () => {
    expect(fieldOf(Residents.fields, 'name')).toMatchObject({ required: true, label: 'First name' })
    expect(fieldOf(Residents.fields, 'lastName')).toMatchObject({ required: true, label: 'Last name' })
    expect(fieldOf(Residents.fields, 'mobile')).toMatchObject({ required: true, label: 'Mobile number' })
  })

  it('Last name and Mobile number keep nullable columns for people who registered earlier', () => {
    // Payload adds NOT NULL only to required fields without a condition.
    for (const fields of [Users.fields, Residents.fields]) expect(typeof fieldOf(fields, 'lastName')?.admin?.condition).toBe('function')
    expect(typeof fieldOf(Residents.fields, 'mobile')?.admin?.condition).toBe('function')
  })
})

describe('the shared checks', () => {
  it('a first name is always required', () => {
    expect(validateFirstName('')).toBe('This field is required.')
    expect(validateFirstName('   ')).toBe('This field is required.')
    expect(validateFirstName('Lakshmi')).toBe(true)
    expect(validateFirstName('=cmd')).toMatch(/cannot start/)
  })

  it('required on a new record made in the admin or the API', () => {
    expect(validateLastName('', admin)).toBe('This field is required.')
    expect(validateLastName('Patil', admin)).toBe(true)
  })

  it('older records without the value stay valid; once filled it cannot be emptied', () => {
    expect(validateLastName('', legacyEdit)).toBe(true)
    expect(validateLastName('', filledEdit)).toBe('This field is required.')
    expect(isMissingRequired('', { operation: 'update', previousValue: '+919876543210' })).toBe(true)
  })

  it('an approved resident deletion may erase them (status Deleted)', () => {
    expect(isMissingRequired(null, { data: { accountStatus: 'deleted' }, operation: 'update', previousValue: '+919876543210' })).toBe(false)
  })

  it('server code (seed, the website sign-up, which checks for itself) is not held to the admin rule', () => {
    expect(validateLastName('', script)).toBe(true)
  })
})

describe('JioAICloud link', () => {
  it('opens https://www.jioaicloud.com/home in a new tab, styled as a nav link', () => {
    render(<JioAICloudLink />)
    const link = screen.getByRole('link', { name: /JioAICloud/ })
    expect(JIOAICLOUD_URL).toBe('https://www.jioaicloud.com/home')
    expect(link.getAttribute('href')).toBe('https://www.jioaicloud.com/home')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    expect(link.className).toBe('nav__link')
    expect(link.textContent).toContain('(opens in a new tab)')
    // A link only: nothing embedded.
    expect(document.querySelector('iframe, embed, object')).toBeNull()
  })
})
