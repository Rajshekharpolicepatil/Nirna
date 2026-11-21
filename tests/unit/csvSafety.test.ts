import { describe, expect, it } from 'vitest'

import { accountExport, neutraliseCell, pickColumns } from '@/auth/accountExport'
import { checkWard } from '@/utilities/accountForms'

/** Phase 1, K5: an account list opened in a spreadsheet never runs a formula from someone's data. */
describe('CSV export cells', () => {
  it('text starting with a formula character becomes plain text', () => {
    for (const v of ['=HYPERLINK("https://evil.example","x")', '+SUM(1,2)', '-2+3', '@SUM(A1)', '\t=1', '\r=1']) {
      expect(neutraliseCell(v), JSON.stringify(v)).toBe(`'${v}`)
    }
  })

  it('ordinary values are left exactly as they are', () => {
    for (const v of ['Lakshmi Patil', 'ಲಕ್ಷ್ಮಿ ಪಾಟೀಲ', "D'Souza", 'Ward 3', 'a@b.in', '+91 98450 12345 is not text here', 42, null, '']) {
      const expected = typeof v === 'string' && v.startsWith('+') ? `'${v}` : v
      expect(neutraliseCell(v)).toEqual(expected)
    }
  })

  it('the export keeps only the allowed columns, neutralised', () => {
    const row = { id: 7, name: '=cmd|"/c calc"!A1', email: 'r@x.in', ward: '@evil', hash: 'secret', resetPasswordToken: 't' }
    expect(pickColumns(row, ['id', 'name', 'email', 'ward'])).toEqual({ id: 7, name: `'=cmd|"/c calc"!A1`, email: 'r@x.in', ward: "'@evil" })
    const before = accountExport('residents').hooks!.before!
    const out = (before as (args: { data: Record<string, unknown>[] }) => Record<string, unknown>[])({ data: [row] })
    expect(out[0]).not.toHaveProperty('hash')
    expect(out[0]!.name).toBe(`'=cmd|"/c calc"!A1`)
  })

  it('a ward cannot start with a formula character', () => {
    expect(checkWard('Ward 3')).toBeNull()
    expect(checkWard('=1+1')).toBe('invalid')
    expect(checkWard('-ward')).toBe('invalid')
  })
})
