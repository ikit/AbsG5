import { describe, it, expect } from 'vitest'
import { formatDateTime, formatDuration, scheduleErrors, shiftSchedule } from '../../src/middleware/agpaSchedule'

const schedule = {
  year: 2026,
  phase2: '2026-12-16T01:00',
  phase3: '2026-12-18T01:00',
  phase4: '2026-12-22T01:00',
  ceremony: '2026-12-24T17:30'
}

describe('shiftSchedule', () => {
  it('décale les phases suivantes du même écart, date et heure', () => {
    expect(shiftSchedule(schedule, 'phase2', '2026-12-14T02:00')).toEqual({
      year: 2026,
      phase2: '2026-12-14T02:00',
      phase3: '2026-12-16T02:00',
      phase4: '2026-12-20T02:00',
      ceremony: '2026-12-22T18:30'
    })
  })

  it('ne touche pas aux phases précédentes et passe à l\'année suivante', () => {
    expect(shiftSchedule(schedule, 'phase4', '2026-12-31T01:00')).toEqual({
      ...schedule, phase4: '2026-12-31T01:00', ceremony: '2027-01-02T17:30'
    })
    expect(shiftSchedule(schedule, 'ceremony', '2026-12-24T18:30')).toEqual({ ...schedule, ceremony: '2026-12-24T18:30' })
  })

  it('garde les heures affichées au passage à l\'heure d\'hiver', () => {
    expect(shiftSchedule(schedule, 'phase2', '2026-10-24T01:00').phase3).toBe('2026-10-26T01:00')
  })

  it('ignore une saisie incomplète ou en dehors de l\'édition', () => {
    for (const value of ['T01:00', '2026-12-16T', 'nullT01:00', '0002-12-16T01:00', '2026-09-30T01:00', '2027-02-01T01:00']) {
      expect(shiftSchedule(schedule, 'phase2', value)).toBe(schedule)
    }
  })
})

describe('scheduleErrors', () => {
  it('signale les phases dans le désordre et les dates trop tardives', () => {
    expect(scheduleErrors(schedule)).toEqual({})
    expect(Object.keys(scheduleErrors(shiftSchedule(schedule, 'phase3', '2026-12-10T01:00')))).toEqual(['phase3'])
    expect(Object.keys(scheduleErrors(shiftSchedule(schedule, 'phase2', '2027-01-25T01:00')))).toEqual(['ceremony'])
  })
})

describe('libellés', () => {
  it('écrit les dates et les durées en français', () => {
    expect(formatDateTime(schedule.ceremony)).toBe('jeudi 24 décembre 2026 à 17h30')
    expect(formatDuration(schedule.phase2, schedule.phase3)).toBe('2 jours')
    expect(formatDuration(schedule.phase4, schedule.ceremony)).toBe('2 jours 16h30')
    expect(formatDuration(schedule.phase3, schedule.phase2)).toBe('')
  })
})
