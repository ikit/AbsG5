import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ForbiddenError, BadRequestError } from 'routing-controllers'

// Les vraies entités TypeORM ne se chargent pas sous Vitest (pas de métadonnées de décorateurs)
vi.mock('../../src/entities', () => ({
  LanslevillardStay: class LanslevillardStay {},
  LanslevillardItem: class LanslevillardItem {},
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
import { LanslevillardContribution, LanslevillardExpense, LanslevillardItem, LanslevillardStay, User } from '../../src/entities'

const makeUser = (id: number, roles: string[] = []): User =>
  Object.assign(new User(), { id, username: `user${id}`, roles, token: 'secret' })
const admin = makeUser(1, ['admin'])
const author = makeUser(2)
const other = makeUser(3)

describe('LanslevillardService', () => {
  let stays: any
  let items: any
  let contributions: any
  const data = (extra = {}) => ({ title: 'Paul', kind: 'guyomard', startDate: '2027-02-20', endDate: '2027-02-27', ...extra })

  beforeEach(() => {
    const existing = { id: 10, title: 'Fanny', kind: 'guibert', startDate: '2027-02-13', endDate: '2027-02-20', author }
    const item = { id: 5, kind: 'bring', label: 'Ampoules', done: false, author, assignees: [] }
    const fakeRepo = (row: any) => ({
      find: vi.fn(async () => [row]),
      findOne: vi.fn(async ({ where }) => (where.id === row.id ? row : null)),
      save: vi.fn(async e => ({ id: 99, ...e })),
      remove: vi.fn(async e => e)
    })
    stays = fakeRepo(existing)
    items = fakeRepo(item)
    repos.set(LanslevillardStay, stays)
    repos.set(LanslevillardItem, items)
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

  it('refuse une personne qui n\'existe plus', async () => {
    await expect(lanslevillardService.saveItem({ kind: 'work', label: 'Volet', assigneeIds: [2, 3, 99] }, other))
      .rejects.toBeInstanceOf(BadRequestError)
    expect(items.save).not.toHaveBeenCalled()
  })

  it('laisse tout le monde cocher une chose à prévoir, mais pas la supprimer', async () => {
    const saved = await lanslevillardService.saveItem({ id: 5, kind: 'bring', label: 'Ampoules', done: true, assigneeIds: [2, 3] }, other)
    expect(saved).toMatchObject({ done: true, author: { id: 2 } })
    // Rien d'autre du compte ne sort (jeton, rôles…)
    expect(saved.assignees).toEqual([{ id: 2, username: 'user2' }, { id: 3, username: 'user3' }])
    await expect(lanslevillardService.deleteItem(5, other)).rejects.toBeInstanceOf(ForbiddenError)
  })
})
