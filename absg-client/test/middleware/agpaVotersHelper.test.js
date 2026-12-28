import { describe, it, expect } from 'vitest'
import { groupVotersByFamily } from '../../src/middleware/agpaVotersHelper'

const user = (id, rootFamily) => ({ id, rootFamily })

describe('groupVotersByFamily', () => {
  it('range les votants par famille, dans un ordre fixe et sans tenir compte de la casse', () => {
    const groups = groupVotersByFamily([user(3, 'guyomard'), user(2, 'Gueudelot'), user(1, 'gueudelot')], [])
    expect(groups.map(g => g.name)).toEqual(['Gueudelot', 'Guibert', 'Guyomard'])
    expect(groups[0].voters.map(v => v.id)).toEqual([2, 1])
    expect(groups[2].voters.map(v => v.id)).toEqual([3])
  })

  it('compte les actifs et les votants désactivés, sans doublon', () => {
    const active = [user('1', 'guibert'), user(2, 'guibert'), user(4, 'guyomard')]
    const guibert = groupVotersByFamily([user(1, 'guibert'), user(9, 'guibert')], active)[1]
    expect(guibert.voters).toHaveLength(2)
    expect(guibert.potential).toBe(3)
  })

  it('garde une famille sans votant', () => {
    const guibert = groupVotersByFamily([], [user(1, 'guibert')])[1]
    expect(guibert).toEqual({ key: 'guibert', name: 'Guibert', voters: [], potential: 1 })
  })

  it('n\'affiche « Autre » que si elle a un votant', () => {
    const active = [user(1, null), user(2, 'inconnue')]
    expect(groupVotersByFamily([], active).some(g => g.key === 'autre')).toBe(false)
    expect(groupVotersByFamily([user(1, null)], active)[3]).toMatchObject({ key: 'autre', potential: 2 })
  })

  it('se limite aux votants si les comptes actifs sont absents', () => {
    expect(groupVotersByFamily([user(1, 'guibert')])[1].potential).toBe(1)
  })
})
