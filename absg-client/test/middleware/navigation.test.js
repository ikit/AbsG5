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
  })

  it('active l\'onglet Édition sur /agpa et /agpa/edition', () => {
    expect(isNavActive(tab('edition'), '/agpa')).toBe(true)
    expect(isNavActive(tab('edition'), '/agpa/edition')).toBe(true)
    expect(isNavActive(tab('edition'), '/agpa/archives')).toBe(false)
    expect(isNavActive(tab('archives'), '/agpa/archives/2019/3')).toBe(true)
    expect(isNavActive(tab('palmares'), '/agpa/badges-gallery')).toBe(true)
  })

  it('filtre selon les rôles', () => {
    expect(userHasRole({ roles: ['admin'] }, { roles: ['member'] })).toBe(false)
    expect(userHasRole({ roles: ['admin'] }, { roles: ['member', 'admin'] })).toBe(true)
    expect(userHasRole({ roles: ['member'] }, null)).toBe(false)
  })
})
