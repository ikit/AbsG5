import { describe, it, expect } from 'vitest'
import { BadRequestError, ForbiddenError } from 'routing-controllers'
import { checkPreviewAccess, expenseYear, formatPeriod, isIsoDay, parseContribution, parseExpense, parseInventoryItem, parseMemo, parseStay, periodsOverlap } from '../../src/middleware/lanslevillardHelper'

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

  it('accepte la famille Létot', () => {
    expect(parseStay(stay({ kind: 'letot' })).kind).toBe('letot')
  })

  it('refuse un séjour invalide', () => {
    for (const bad of [{ title: ' ' }, { kind: 'x' }, { startDate: null }, { endDate: '2027-02-12' }, { guests: 0 }, { arrivalTime: '25:00' }]) {
      expect(() => parseStay(stay(bad))).toThrow(BadRequestError)
    }
  })

  it('nettoie un mémo, avec le crayon par défaut', () => {
    expect(parseMemo({ text: ' Ampoules ', date: '2027-04-26', people: ' ' })).toEqual({
      text: 'Ampoules', date: '2027-04-26', icon: 'pen', people: null
    })
    expect(parseMemo({ text: 'Volet', date: '2027-04-26', icon: 'wrench', people: ' Paul et les voisins ' }))
      .toMatchObject({ icon: 'wrench', people: 'Paul et les voisins' })
  })

  it('refuse un mémo sans texte, sans date valide ou avec une icône inconnue', () => {
    for (const bad of [{ text: ' ' }, { date: null }, { date: '2027-02-30' }, { icon: 'x' }, { people: 'a'.repeat(201) }]) {
      expect(() => parseMemo({ text: 'Volet', date: '2027-04-26', ...bad })).toThrow(BadRequestError)
    }
  })

  it('n\'accepte que les catégories et les rangements proposés', () => {
    const base = { label: ' Skis ', category: 'winter', state: 'good' }
    expect(parseInventoryItem({ ...base, location: 'Cave' })).toEqual({
      label: 'Skis', category: 'winter', state: 'good', quantity: 1, location: 'Cave', notes: null
    })
    expect(parseInventoryItem({ ...base, location: '' }).location).toBe(null)
    for (const bad of [{ category: 'clothing' }, { location: 'Grenier' }, { state: 'x' }, { quantity: 0 }]) {
      expect(() => parseInventoryItem({ ...base, ...bad })).toThrow(BadRequestError)
    }
  })

  it('rattache une dépense à une année, et demande la date d\'un paiement', () => {
    const expense = { label: 'Électricité', kind: 'electricity', year: 2027, amountCents: 5000 }
    expect(() => parseExpense({ ...expense, year: null })).toThrow(BadRequestError)
    expect(() => parseExpense({ ...expense, paid: true })).toThrow(BadRequestError)
    expect(parseExpense({ ...expense, paid: true, paidDate: '2027-03-01' })).toMatchObject({ paid: true, paidDate: '2027-03-01' })
    expect(parseExpense({ ...expense, paid: false, paidDate: '2027-03-01' }).paidDate).toBe(null)
  })

  it('déduit l\'année des dépenses saisies avant le suivi par année', () => {
    const createdAt = new Date(2026, 5, 1)
    expect(expenseYear({ year: 2028, dueDate: '2027-01-10', createdAt })).toBe(2028)
    expect(expenseYear({ year: null, dueDate: '2027-01-10', createdAt })).toBe(2027)
    expect(expenseYear({ year: null, dueDate: null, createdAt })).toBe(2026)
  })

  it('refuse un montant qui n\'est pas un nombre entier de centimes positif', () => {
    const expense = { label: 'Impôt foncier', kind: 'tax', year: 2027, amountCents: 120050 }
    expect(parseExpense(expense)).toEqual({ ...expense, dueDate: null, paid: false, paidDate: null })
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
