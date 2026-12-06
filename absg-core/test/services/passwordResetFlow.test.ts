import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Parcours complet avec les vrais jetons JWT et le vrai chiffrement :
// demande du lien → lecture du lien dans l'email → nouveau mot de passe → connexion.

vi.mock('../../src/entities', () => ({
  User: class User {},
  Person: class Person {},
  LogPassag: class LogPassag {},
  LogSystem: class LogSystem {},
  LogModule: { users: 'users', agenda: 'agenda' }
}))

// Un seul compte en base, partagé par toutes les requêtes
let account: any
const usersRepo: any = {
  createQueryBuilder: () => {
    const qb: any = {
      leftJoinAndSelect: () => qb,
      where: () => qb,
      andWhere: () => qb,
      orderBy: () => qb,
      getMany: async () => [account],
      getOne: async () => account
    }
    return qb
  },
  findOne: vi.fn(async () => account),
  query: vi.fn(async () => []),
  save: vi.fn(async (u: any) => u)
}
vi.mock('../../src/middleware/database', () => ({ getRepository: () => usersRepo }))
vi.mock('../../src/middleware/logger', () => ({
  logger: { notice: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() }
}))
vi.mock('../../src/services/WebsocketService', () => ({
  websocketService: { broadcast: vi.fn() },
  WSMessageType: { onlineUsers: 'onlineUsers' }
}))
vi.mock('../../src/middleware/agpaCommonHelpers', () => ({ getCurrentEdition: () => 2026 }))
const sendEmail = vi.fn()
vi.mock('../../src/middleware/commonHelper', () => ({
  cleanString: (s: string) => s,
  sendEmail: (...args: any[]) => sendEmail(...args),
  saveImage: vi.fn()
}))

import { userService } from '../../src/services/UserService'
import { checkPassword, hashPassword } from '../../src/middleware'
import { INVALID_RESET_LINK_MESSAGE } from '../../src/middleware/passwordResetHelper'

/** Récupère le jeton du lien contenu dans le dernier email envoyé */
function tokenFromLastEmail(): string {
  const text: string = sendEmail.mock.calls.at(-1)[1]
  const link = text.split('\n').find(line => line.startsWith('https://'))
  return new URL(link).searchParams.get('session')
}

beforeEach(async () => {
  vi.clearAllMocks()
  vi.useRealTimers()
  process.env.AUTH_SESSION_SALT = 'sel-de-test'
  process.env.AUTH_SESSION_DURATION_MS = String(24 * 3600 * 1000)
  process.env.URL_CLIENT = 'https://absolumentg.fr/'
  account = {
    id: 4,
    username: 'olive',
    passwordHash: await hashPassword('ancien-mot-de-passe'),
    token: 'session-sur-un-autre-appareil',
    isActive: true,
    person: { email: 'olive@exemple.fr' }
  }
  userService.initService()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Parcours « mot de passe oublié »', () => {
  it('le lien reçu par email permet de choisir un nouveau mot de passe, une seule fois', async () => {
    await userService.resetPassword('Olive@Exemple.fr')
    const token = tokenFromLastEmail()

    // Demander le lien n'a pas déconnecté les autres appareils
    expect(account.token).toBe('session-sur-un-autre-appareil')

    const user: any = await userService.resetPasswordWithToken(token, 'nouveau-mot-de-passe')
    expect(user.token).toBeTruthy()
    expect(user.token).not.toBe(token)
    expect(user).not.toHaveProperty('passwordHash')
    expect(await checkPassword('nouveau-mot-de-passe', account.passwordHash)).toBe(true)
    expect(await checkPassword('ancien-mot-de-passe', account.passwordHash)).toBe(false)

    // Le même lien ne fonctionne plus
    await expect(userService.resetPasswordWithToken(token, 'pirate-123456')).rejects.toThrow(INVALID_RESET_LINK_MESSAGE)
    expect(await checkPassword('nouveau-mot-de-passe', account.passwordHash)).toBe(true)
  })

  it('un lien plus ancien est invalidé dès qu\'un autre a servi', async () => {
    await userService.resetPassword('olive@exemple.fr')
    const first = tokenFromLastEmail()
    await new Promise(resolve => setTimeout(resolve, 1100)) // jetons émis à des secondes différentes
    await userService.resetPassword('olive@exemple.fr')
    const second = tokenFromLastEmail()
    expect(second).not.toBe(first)

    await userService.resetPasswordWithToken(second, 'nouveau-mot-de-passe')
    await expect(userService.resetPasswordWithToken(first, 'autre-mot-de-passe')).rejects.toThrow(INVALID_RESET_LINK_MESSAGE)
  })

  it('le lien expire au bout de 10 minutes', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-06T10:00:00Z'))
    await userService.resetPassword('olive@exemple.fr')
    const token = tokenFromLastEmail()

    vi.setSystemTime(new Date('2026-12-06T10:10:30Z'))
    await expect(userService.resetPasswordWithToken(token, 'nouveau-mot-de-passe')).rejects.toThrow(INVALID_RESET_LINK_MESSAGE)
  })

  it('le jeton du lien n\'ouvre pas de session sur le site', async () => {
    const { jwtAuthorizationChecker } = await import('../../src/middleware/userSessionHelpers')
    await userService.resetPassword('olive@exemple.fr')
    const token = tokenFromLastEmail()

    // Même si une ancienne version l'avait enregistré comme session
    account.token = token
    const action: any = { request: { headers: { authorization: `Bearer ${token}` }, url: '/api/agenda' }, response: {} }
    expect(await jwtAuthorizationChecker(action, [])).toBe(false)
  })
})
