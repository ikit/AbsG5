import { describe, it, expect } from 'vitest'
import {
  findConflicts, formatDay, formatRange, fromDay, inventoryGroups, layoutBand, memoMarks, memosOfStay, monthBands, monthStart,
  stayKind, staysOfMonth, toDay, todayIso, weekday, yearBands
} from '@/middleware/lanslevillard'

const stay = (id, startDate, endDate) => ({ id, startDate, endDate })

describe('lanslevillard', () => {
  it('convertit les jours sans décalage', () => {
    expect(fromDay(toDay('2027-03-28'))).toBe('2027-03-28')
    expect(weekday(toDay('2027-02-13'))).toBe(5) // samedi
    expect(todayIso(new Date(2027, 0, 1, 0, 30))).toBe('2027-01-01')
  })

  it('affiche un type d\'occupation inconnu comme « Plusieurs familles »', () => {
    expect(stayKind('letot').label).toBe('Létot')
    expect(stayKind('inconnu').value).toBe('all')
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

  it('rattache à un séjour les mémos datés pendant celui-ci', () => {
    const memos = [{ id: 2, date: '2027-02-20' }, { id: 3, date: '2027-02-13' }, { id: 4, date: '2027-02-21' }]
    expect(memosOfStay(memos, stay(1, '2027-02-13', '2027-02-20')).map(m => m.id)).toEqual([2, 3])
  })

  it('regroupe les mémos par jour, sans déborder du mois', () => {
    const memos = [
      { id: 1, date: '2027-02-28' }, { id: 2, date: '2027-02-01' }, { id: 3, date: '2027-02-28' },
      { id: 4, date: '2027-01-31' }, { id: 5, date: '2027-03-01' }
    ]
    expect(memoMarks(memos, monthStart(2027, 2), 28).map(m => [m.index, m.memos.map(e => e.id)])).toEqual([[0, [2]], [27, [1, 3]]])
  })

  it('groupe l\'inventaire par catégorie, les anciennes étant à reclasser', () => {
    const items = [
      { id: 1, category: 'winter', label: 'Skis' }, { id: 2, category: 'kitchen', label: 'Four' },
      { id: 3, category: 'winter', label: 'Luge' }
    ]
    expect(inventoryGroups(items).map(g => [g.label, g.items.map(i => i.id)])).toEqual([['Sport d\'hiver', [3, 1]], ['À reclasser', [2]]])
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
