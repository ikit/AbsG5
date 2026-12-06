import { describe, it, expect, vi, beforeEach } from 'vitest'
import { BadRequestError } from 'routing-controllers'

vi.mock('../../src/entities', () => ({ User: class User {} }))

const userRepo: any = { query: vi.fn(), save: vi.fn() }
vi.mock('../../src/data-source', () => ({
  AppDataSource: { getRepository: () => userRepo }
}))
vi.mock('../../src/middleware/logger', () => ({
  logger: { notice: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() }
}))
vi.mock('../../src/middleware/commonHelper', () => ({
  cleanString: (s: string) => s.trim().toLowerCase()
}))
vi.mock('../../src/middleware', () => ({
  checkPassword: vi.fn(async (pwd: string, hash: string) => hash === `hash(${pwd})`),
  createToken: vi.fn(() => 'session-token')
}))
const resetPasswordForUser = vi.fn(async () => true)
const resetPassword = vi.fn(async () => ({ sent: true }))
const resetPasswordWithToken = vi.fn(async () => ({ id: 4, token: 'session-4' }))
vi.mock('../../src/services', () => ({
  userService: {
    resetPasswordForUser: (...args: any[]) => resetPasswordForUser(...args),
    resetPassword: (...args: any[]) => resetPassword(...args),
    resetPasswordWithToken: (...args: any[]) => resetPasswordWithToken(...args)
  }
}))

import { AuthController } from '../../src/controllers/AuthController'

const controller = new AuthController()

beforeEach(() => {
  vi.clearAllMocks()
})

describe('AuthController.login', () => {
  it('compte sans mot de passe : envoie le lien puis signale la réinitialisation', async () => {
    userRepo.query.mockResolvedValue([{ id: 12, username: 'mamie', passwordHash: null }])

    const error = await controller.login({ username: 'Mamie', password: 'peu importe' }).catch(e => e)

    expect(error).toBeInstanceOf(BadRequestError)
    // Message attendu tel quel par le client (Login.vue) pour afficher « un email t'a été envoyé »
    expect(error.message).toBe('Réinitialisation du mot de passe requis.')
    expect(resetPasswordForUser).toHaveBeenCalledWith(12)
  })

  it('attend l\'envoi du lien avant de répondre', async () => {
    let sent = false
    resetPasswordForUser.mockImplementationOnce(async () => {
      await new Promise(resolve => setTimeout(resolve, 5))
      sent = true
      return true
    })
    userRepo.query.mockResolvedValue([{ id: 12, username: 'mamie', passwordHash: null }])

    await controller.login({ username: 'mamie', password: 'x' }).catch(() => null)
    expect(sent).toBe(true)
  })

  it('connecte normalement un compte qui a un mot de passe, sans renvoyer son empreinte', async () => {
    userRepo.query.mockResolvedValue([{ id: 3, username: 'olive', passwordHash: 'hash(secret-123)' }])

    const user: any = await controller.login({ username: 'olive', password: 'secret-123' })

    expect(user.token).toBe('session-token')
    expect(user).not.toHaveProperty('passwordHash')
    expect(resetPasswordForUser).not.toHaveBeenCalled()
  })

  it('refuse un mauvais mot de passe', async () => {
    userRepo.query.mockResolvedValue([{ id: 3, username: 'olive', passwordHash: 'hash(secret-123)' }])
    await expect(controller.login({ username: 'olive', password: 'faux' })).rejects.toThrow('Mauvais mot de passe')
  })
})

describe('AuthController.newPwd', () => {
  it('transmet l\'adresse saisie au service', async () => {
    await expect(controller.newPwd({ email: 'olive@exemple.fr' })).resolves.toEqual({ sent: true })
    expect(resetPassword).toHaveBeenCalledWith('olive@exemple.fr')
  })

  it('ne plante pas sans corps de requête', async () => {
    await controller.newPwd(undefined)
    expect(resetPassword).toHaveBeenCalledWith(undefined)
  })
})

describe('AuthController.resetPwd', () => {
  it('transmet le jeton du lien et le nouveau mot de passe au service', async () => {
    await expect(controller.resetPwd({ token: 'jeton', pwd: 'mon-nouveau-mdp' })).resolves.toEqual({ id: 4, token: 'session-4' })
    expect(resetPasswordWithToken).toHaveBeenCalledWith('jeton', 'mon-nouveau-mdp')
  })

  it('ne plante pas sans corps de requête', async () => {
    await controller.resetPwd(undefined)
    expect(resetPasswordWithToken).toHaveBeenCalledWith(undefined, undefined)
  })
})
