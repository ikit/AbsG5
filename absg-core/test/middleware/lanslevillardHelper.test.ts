import { describe, it, expect } from 'vitest'
import { BadRequestError, ForbiddenError } from 'routing-controllers'
import { checkPreviewAccess, formatPeriod, isIsoDay, parseInventoryItem, parseMemo, parseStay, periodsOverlap } from '../../src/middleware/lanslevillardHelper'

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
