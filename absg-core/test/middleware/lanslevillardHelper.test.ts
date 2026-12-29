import { describe, it, expect } from 'vitest'
import { BadRequestError, ForbiddenError } from 'routing-controllers'
import { checkPreviewAccess, formatPeriod, isIsoDay, parseContribution, parseExpense, parseInventoryItem, parseItem, parseStay, periodsOverlap } from '../../src/middleware/lanslevillardHelper'

const p = (startDate: string, endDate: string) => ({ startDate, endDate })
const stay = (extra = {}) => ({ title: ' Fanny ', kind: 'guibert', startDate: '2027-02-13', endDate: '2027-02-20', ...extra })

describe('lanslevillardHelper', () => {
  it('reconnaît une date existante', () => {
    expect(isIsoDay('2028-02-29')).toBe(true)
    expect(isIsoDay('2027-02-29')).toBe(false)
    expect(isIsoDay('2027-13-01')).toBe(false)
    expect(isIsoDay('13/02/2027')).toBe(false)
    expect(isIsoDay(null)).toBe(false)
  })

  it('accepte un départ et une arrivée le même jour', () => {
    expect(periodsOverlap(p('2027-02-13', '2027-02-20'), p('2027-02-20', '2027-02-27'))).toBe(false)
    expect(periodsOverlap(p('2027-02-13', '2027-02-20'), p('2027-02-19', '2027-02-27'))).toBe(true)
  })

  it('compte une occupation d\'un jour comme une journée entière', () => {
    expect(periodsOverlap(p('2027-02-13', '2027-02-20'), p('2027-02-15', '2027-02-15'))).toBe(true)
    expect(periodsOverlap(p('2027-02-13', '2027-02-13'), p('2027-02-13', '2027-02-13'))).toBe(true)
    expect(periodsOverlap(p('2027-02-13', '2027-02-20'), p('2027-02-20', '2027-02-20'))).toBe(false)
  })

  it('nettoie un séjour', () => {
    expect(parseStay(stay({ guests: '4', arrivalTime: '', notes: '  ' }))).toEqual({
      title: 'Fanny', kind: 'guibert', startDate: '2027-02-13', endDate: '2027-02-20',
      arrivalTime: null, departureTime: null, guests: 4, notes: null
    })
  })

  it('refuse un séjour invalide', () => {
    for (const bad of [{ title: ' ' }, { kind: 'x' }, { startDate: null }, { endDate: '2027-02-12' }, { guests: 0 }, { arrivalTime: '25:00' }]) {
      expect(() => parseStay(stay(bad))).toThrow(BadRequestError)
    }
  })

  it('nettoie une chose à prévoir', () => {
    expect(parseItem({ label: ' Ampoules ', kind: 'bring' })).toEqual({
      values: { label: 'Ampoules', kind: 'bring', done: false, dueDate: null }, assigneeIds: []
    })
    expect(parseItem({ label: 'Volet', kind: 'work', dueDate: '2027-04-26', assigneeIds: [2, 3, 2] })).toMatchObject({
      values: { dueDate: '2027-04-26' }, assigneeIds: [2, 3]
    })
  })

  it('refuse une chose à prévoir invalide', () => {
    expect(() => parseItem({ label: 'Volet', kind: 'work', dueDate: '2027-02-30' })).toThrow(BadRequestError)
    expect(() => parseItem({ label: 'Volet', kind: 'work', assigneeIds: ['2'] })).toThrow(BadRequestError)
    expect(() => parseItem({ label: '', kind: 'bring' })).toThrow(BadRequestError)
    expect(() => parseItem({ label: 'Ampoules', kind: 'x' })).toThrow(BadRequestError)
  })

  it('demande une famille pour un vêtement, et l\'ignore pour le matériel commun', () => {
    const base = { label: 'Combinaison', category: 'clothing', state: 'good' }
    expect(parseInventoryItem({ ...base, family: 'guibert', location: ' Cave ' }))
      .toMatchObject({ family: 'guibert', location: 'Cave', quantity: 1 })
    expect(() => parseInventoryItem(base)).toThrow(BadRequestError)
    expect(parseInventoryItem({ ...base, category: 'linen', family: 'guibert' }).family).toBe(null)
    expect(() => parseInventoryItem({ ...base, category: 'linen', state: 'x' })).toThrow(BadRequestError)
    expect(() => parseInventoryItem({ ...base, category: 'linen', quantity: 0 })).toThrow(BadRequestError)
  })

  it('refuse un montant qui n\'est pas un nombre entier de centimes positif', () => {
    const expense = { label: 'Impôt foncier', kind: 'tax', amountCents: 120050 }
    expect(parseExpense(expense)).toEqual({ ...expense, dueDate: null, paid: false })
    for (const amountCents of [0, -5, 12.5, '1200', null, 1e12]) {
      expect(() => parseExpense({ ...expense, amountCents })).toThrow(BadRequestError)
      expect(() => parseContribution({ amountCents, date: '2027-01-01', userId: 2 })).toThrow(BadRequestError)
    }
    expect(parseContribution({ amountCents: 500, date: '2027-01-01', userId: 2 }).expenseId).toBe(null)
    expect(() => parseContribution({ amountCents: 500, date: '2027-01-01' })).toThrow(BadRequestError)
  })

  it('limite l\'accès pendant la validation, puis ouvre à tous', () => {
    expect(() => checkPreviewAccess({ id: 2 }, [2])).not.toThrow()
    expect(() => checkPreviewAccess({ id: 1 }, [2])).toThrow(ForbiddenError)
    expect(() => checkPreviewAccess({ id: 1 }, null)).not.toThrow()
  })

  it('écrit une période en français', () => {
    expect(formatPeriod(p('2027-02-13', '2027-03-01'))).toBe('du 13 février au 1er mars 2027')
    expect(formatPeriod(p('2026-12-28', '2027-01-02'))).toBe('du 28 décembre 2026 au 2 janvier 2027')
    expect(formatPeriod(p('2027-02-13', '2027-02-13'))).toBe('le 13 février 2027')
  })
})
