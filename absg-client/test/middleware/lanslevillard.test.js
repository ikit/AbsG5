import { describe, it, expect } from 'vitest'
import {
  expensesWithProgress, findConflicts, formatDay, formatEuros, formatRange, freePeriods, fromDay, itemsOfStay, layoutBand, monthBands, monthStart, parseEuros, potBalance,
  sortItems, staysOfMonth, toDay, todayIso, weekday, yearBands
} from '@/middleware/lanslevillard'

const stay = (id, startDate, endDate) => ({ id, startDate, endDate })

describe('lanslevillard', () => {
  it('convertit les jours sans décalage', () => {
    expect(fromDay(toDay('2027-03-28'))).toBe('2027-03-28')
    expect(weekday(toDay('2027-02-13'))).toBe(5) // samedi
    expect(todayIso(new Date(2027, 0, 1, 0, 30))).toBe('2027-01-01')
  })

  it('écrit les dates en français', () => {
    expect(formatDay('2027-05-01', { weekday: true, year: true })).toBe('samedi 1er mai 2027')
    expect(formatRange(stay(1, '2027-02-13', '2027-02-20'))).toBe('13 → 20 février')
    expect(formatRange(stay(1, '2027-02-27', '2027-03-06'))).toBe('27 février → 6 mars')
    expect(formatRange(stay(1, '2027-02-27', '2027-02-27'))).toBe('27 février')
  })

  it('trouve les chevauchements, mais pas un départ et une arrivée le même jour', () => {
    const stays = [stay(1, '2027-02-13', '2027-02-20'), stay(2, '2027-02-24', '2027-02-24')]
    expect(findConflicts(stays, stay(3, '2027-02-20', '2027-02-24'))).toEqual([])
    expect(findConflicts(stays, stay(3, '2027-02-19', '2027-02-25')).map(s => s.id)).toEqual([1, 2])
    expect(findConflicts(stays, stay(1, '2027-02-14', '2027-02-20'))).toEqual([])
    expect(findConflicts(stays, stay(3, '2027-02-19', ''))).toEqual([])
  })

  it('liste les périodes libres', () => {
    const stays = [
      stay(1, '2026-12-26', '2027-01-02'), stay(2, '2027-01-10', '2027-01-20'),
      stay(3, '2027-01-12', '2027-01-15'), stay(4, '2027-01-20', '2027-01-27')
    ]
    expect(freePeriods(stays, 2027, '2026-06-01')).toEqual([
      { startDate: '2027-01-02', endDate: '2027-01-10', nights: 8 },
      { startDate: '2027-01-27', endDate: null, nights: null }
    ])
    expect(freePeriods(stays, 2027, '2027-01-05')[0]).toEqual({ startDate: '2027-01-05', endDate: '2027-01-10', nights: 5 })
    expect(freePeriods(stays, 2026, '2027-01-05')).toEqual([])
  })

  it('rattache à un séjour ce qui est daté pendant celui-ci, et trie par date', () => {
    const items = [
      { id: 1, dueDate: null }, { id: 2, dueDate: '2027-02-20' }, { id: 3, dueDate: '2027-02-13' }, { id: 4, dueDate: '2027-02-21' }
    ]
    expect(itemsOfStay(items, stay(1, '2027-02-13', '2027-02-20')).map(i => i.id)).toEqual([2, 3])
    expect(sortItems(items).map(i => i.id)).toEqual([3, 2, 4, 1])
  })

  it('lit et écrit les montants', () => {
    expect(parseEuros('1 234,5')).toBe(123450)
    expect(parseEuros('80€')).toBe(8000)
    expect(parseEuros('19.99')).toBe(1999)
    for (const bad of ['', 'abc', '0', '-5', '1,234', null]) expect(parseEuros(bad)).toBe(null)
    expect(formatEuros(8000).replace(/\s/g, ' ')).toBe('80 €')
    expect(formatEuros(123450).replace(/\s/g, ' ')).toBe('1 234,50 €')
  })

  it('tient les comptes du pot', () => {
    const expenses = [
      { id: 1, amountCents: 100000, paid: true, dueDate: '2026-10-15' }, { id: 2, amountCents: 50000, paid: false, dueDate: null },
      { id: 3, amountCents: 20000, paid: false, dueDate: '2027-01-10' }
    ]
    const contributions = [
      { expenseId: 1, amountCents: 110000 }, { expenseId: 2, amountCents: 20000 }, { expenseId: 3, amountCents: 25000 },
      { expenseId: null, amountCents: 5000 }
    ]
    expect(potBalance(expenses, contributions)).toBe(60000)
    expect(expensesWithProgress(expenses, contributions).map(e => [e.id, e.collected, e.missing]))
      .toEqual([[1, 110000, 0], [3, 25000, 0], [2, 20000, 30000]])
  })

  it('partage la case d\'un jour de relève et empile les séjours simultanés', () => {
    const { segments, lanes } = layoutBand(
      [stay(1, '2027-02-13', '2027-02-20'), stay(2, '2027-02-20', '2027-02-27'), stay(3, '2027-02-15', '2027-02-15')],
      monthStart(2027, 2), 28
    )
    expect(lanes).toBe(2)
    expect(segments.map(s => [s.stay.id, s.start, s.end, s.lane])).toEqual([[1, 12.5, 19.5, 0], [3, 14, 15, 1], [2, 19.5, 26.5, 0]])
  })

  it('coupe un séjour à cheval sur deux mois', () => {
    const bands = yearBands([stay(1, '2027-02-27', '2027-03-06')], 2027)
    expect(bands[1].segments[0]).toMatchObject({ start: 26.5, end: 28, starts: true, ends: false })
    expect(bands[2].segments[0]).toMatchObject({ start: 0, end: 5.5, starts: false, ends: true })
    expect(bands[0].segments).toEqual([])
    expect(yearBands([], 2028)[1].length).toBe(29)
  })

  it('découpe un mois en semaines du lundi au dimanche', () => {
    const weeks = monthBands([], 2027, 5)
    expect(weeks.length).toBe(6)
    expect(weeks[0].days[0]).toEqual({ iso: '2027-04-26', number: 26, inMonth: false })
    expect(weeks[5].days[6].iso).toBe('2027-06-06')
  })

  it('retient les séjours présents dans le mois', () => {
    const stays = [stay(1, '2027-03-01', '2027-03-08'), stay(2, '2027-01-25', '2027-02-01'), stay(3, '2027-02-10', '2027-02-12')]
    expect(staysOfMonth(stays, 2027, 2).map(s => s.id)).toEqual([2, 3])
  })
})
