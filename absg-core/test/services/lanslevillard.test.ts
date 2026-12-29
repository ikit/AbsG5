import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ForbiddenError, BadRequestError } from 'routing-controllers'

// Les vraies entités TypeORM ne se chargent pas sous Vitest (pas de métadonnées de décorateurs)
vi.mock('../../src/entities', () => ({
  LanslevillardStay: class LanslevillardStay {},
  LanslevillardMemo: class LanslevillardMemo {},
  LanslevillardInventoryItem: class LanslevillardInventoryItem {},
  LanslevillardExpense: class LanslevillardExpense {},
  LanslevillardContribution: class LanslevillardContribution {},
  LogModule: { lanslevillard: 'lanslevillard' },
  User: class User {
    roles: string[] = []
    is(role: string) {
      return this.roles.includes(role)
    }
  }
}))

const repos = new Map<unknown, any>()
vi.mock('../../src/middleware/database', () => ({
  getRepository: (target: unknown) => repos.get(target)
}))
vi.mock('../../src/middleware/logger', () => ({
  logger: { notice: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() }
}))

import { lanslevillardService } from '../../src/services/LanslevillardService'
import { LanslevillardContribution, LanslevillardExpense, LanslevillardMemo, LanslevillardStay, User } from '../../src/entities'

const makeUser = (id: number, roles: string[] = []): User =>
  Object.assign(new User(), { id, username: `user${id}`, roles, token: 'secret' })
const admin = makeUser(1, ['admin'])
const author = makeUser(2)
const other = makeUser(3)

describe('LanslevillardService', () => {
  let stays: any
  let memos: any
  let contributions: any
  const data = (extra = {}) => ({ title: 'Paul', kind: 'guyomard', startDate: '2027-02-20', endDate: '2027-02-27', ...extra })

  beforeEach(() => {
    const existing = { id: 10, title: 'Fanny', kind: 'guibert', startDate: '2027-02-13', endDate: '2027-02-20', author }
    const memo = { id: 5, icon: 'pen', text: 'Ampoules', date: '2027-02-14', people: null, author }
    const fakeRepo = (row: any) => ({
      find: vi.fn(async () => [row]),
      findOne: vi.fn(async ({ where }) => (where.id === row.id ? row : null)),
      save: vi.fn(async e => ({ id: 99, ...e })),
      remove: vi.fn(async e => e)
    })
    stays = fakeRepo(existing)
    memos = fakeRepo(memo)
    repos.set(LanslevillardStay, stays)
    repos.set(LanslevillardMemo, memos)
    repos.set(User, {
      find: vi.fn(async () => [author, other]),
      findOne: vi.fn(async ({ where }) => [admin, author, other].find(u => u.id === where.id) ?? null)
    })
    const expense = { id: 7, kind: 'tax', label: 'Impôt foncier', amountCents: 120000, paid: false, author }
    contributions = fakeRepo({ id: 8, amountCents: 5000, date: '2027-01-01', author: admin, user: author, expense })
    repos.set(LanslevillardExpense, fakeRepo(expense))
    repos.set(LanslevillardContribution, contributions)
    lanslevillardService.initService()
  })

  it('enregistre un séjour qui commence le jour d\'un départ, sans exposer le jeton de l\'auteur', async () => {
    const saved = await lanslevillardService.saveStay(data(), other)
    expect(saved.author).toEqual({ id: 3, username: 'user3' })
  })

  it('refuse un chevauchement (409), sauf accord explicite', async () => {
    const overlap = data({ startDate: '2027-02-18' })
    await expect(lanslevillardService.saveStay(overlap, other)).rejects.toMatchObject({ httpCode: 409 })
    expect(stays.save).not.toHaveBeenCalled()
    await lanslevillardService.saveStay({ ...overlap, allowOverlap: true }, other)
    expect(stays.save).toHaveBeenCalled()
  })

  it('un séjour modifié ne se chevauche pas lui-même et garde son auteur', async () => {
    await lanslevillardService.saveStay(data({ id: 10, startDate: '2027-02-14' }), admin)
    expect(stays.save.mock.calls[0][0].author).toBe(author)
  })

  it('réserve la modification et la suppression à l\'auteur et aux admins', async () => {
    await expect(lanslevillardService.saveStay(data({ id: 10 }), other)).rejects.toBeInstanceOf(ForbiddenError)
    await expect(lanslevillardService.deleteStay(10, other)).rejects.toBeInstanceOf(ForbiddenError)
    await expect(lanslevillardService.deleteStay(999, admin)).rejects.toBeInstanceOf(BadRequestError)
    await lanslevillardService.deleteStay(10, author)
    await lanslevillardService.deleteStay(10, admin)
    expect(stays.remove).toHaveBeenCalledTimes(2)
  })

  it('enregistre une participation, sans exposer les comptes', async () => {
    const saved = await lanslevillardService.saveContribution({ amountCents: 2500, date: '2027-01-02', userId: 3, expenseId: 7 }, other)
    expect(saved).toMatchObject({ amountCents: 2500, expenseId: 7, user: { id: 3 } })
    expect(saved.user).toEqual({ id: 3, username: 'user3' })
    expect(saved).not.toHaveProperty('expense')
    await expect(lanslevillardService.saveContribution({ amountCents: 2500, date: '2027-01-02', userId: 3, expenseId: 99 }, other))
      .rejects.toBeInstanceOf(BadRequestError)
  })

  it('réserve une participation à la personne concernée, à qui l\'a saisie et aux admins', async () => {
    await expect(lanslevillardService.deleteContribution(8, other)).rejects.toBeInstanceOf(ForbiddenError)
    await lanslevillardService.deleteContribution(8, author)
    await lanslevillardService.deleteContribution(8, admin)
    expect(contributions.remove).toHaveBeenCalledTimes(2)
  })

  it('laisse tout le monde modifier un mémo, mais pas le supprimer', async () => {
    const saved = await lanslevillardService.saveMemo({ id: 5, text: 'Ampoules E27', date: '2027-02-15', people: 'Paul' }, other)
    // L'auteur ne change pas, et rien d'autre de son compte ne sort (jeton, rôles…)
    expect(saved).toMatchObject({ text: 'Ampoules E27', people: 'Paul' })
    expect(saved.author).toEqual({ id: 2, username: 'user2' })
    await expect(lanslevillardService.deleteMemo(5, other)).rejects.toBeInstanceOf(ForbiddenError)
    await lanslevillardService.deleteMemo(5, author)
    expect(memos.remove).toHaveBeenCalledTimes(1)
  })
})
