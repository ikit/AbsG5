import { describe, it, expect } from 'vitest'
import { MAIN_NAV, AGPA_TABS, isNavActive, userHasRole } from '@/middleware/navigation'

const nav = id => MAIN_NAV.find(i => i.id === id)
const tab = id => AGPA_TABS.find(i => i.id === id)

describe('navigation', () => {
  it('active Accueil uniquement sur la racine', () => {
    expect(isNavActive(nav('home'), '/')).toBe(true)
    expect(isNavActive(nav('home'), '/agpa')).toBe(false)
  })

  it('active une rubrique sur ses sous-chemins', () => {
    expect(isNavActive(nav('agpa'), '/agpa/archives/2020')).toBe(true)
    expect(isNavActive(nav('gtheque'), '/gtheque/grenier')).toBe(true)
    expect(isNavActive(nav('citations'), '/citationsX')).toBe(false)
    expect(isNavActive(nav('lanslevillard'), '/lanslevillard/2027/2')).toBe(true)
  })

  it('active l\'onglet Édition sur /agpa et /agpa/edition', () => {
    expect(isNavActive(tab('edition'), '/agpa')).toBe(true)
    expect(isNavActive(tab('edition'), '/agpa/edition')).toBe(true)
    expect(isNavActive(tab('edition'), '/agpa/archives')).toBe(false)
    expect(isNavActive(tab('archives'), '/agpa/archives/2019/3')).toBe(true)
    expect(isNavActive(tab('palmares'), '/agpa/palmares')).toBe(true)
  })

  it('filtre selon les rôles', () => {
    expect(userHasRole({ roles: ['admin'] }, { roles: ['member'] })).toBe(false)
    expect(userHasRole({ roles: ['admin'] }, { roles: ['member', 'admin'] })).toBe(true)
    expect(userHasRole({ roles: ['member'] }, null)).toBe(false)
  })

  it('limite une rubrique en validation à certains utilisateurs, admins compris', () => {
    const item = { roles: ['member'], userIds: [2] }
    expect(userHasRole(item, { id: 2, roles: ['member'] })).toBe(true)
    expect(userHasRole(item, { id: 1, roles: ['member', 'admin'] })).toBe(false)
    expect(userHasRole({ roles: ['member'] }, { id: 1, roles: ['member'] })).toBe(true)
  })
})
