import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import * as jwt from 'jsonwebtoken'

// Les vraies entités TypeORM ne se chargent pas sous Vitest (pas de métadonnées de décorateurs)
vi.mock('../../src/entities', () => ({
  User: class User {},
  LogPassag: class LogPassag {},
  LogSystem: class LogSystem {}
}))

const userRepo = { findOne: vi.fn(), save: vi.fn(async u => u), query: vi.fn(async () => []) }
const otherRepo = { save: vi.fn(async l => l), query: vi.fn(async () => []) }
vi.mock('../../src/middleware/database', async () => {
  const { User } = await import('../../src/entities')
  return { getRepository: (target: unknown) => (target === User ? userRepo : otherRepo) }
})
vi.mock('../../src/services/WebsocketService', () => ({
  websocketService: { broadcast: vi.fn() },
  WSMessageType: { onlineUsers: 'onlineUsers' }
}))
vi.mock('../../src/middleware/agpaCommonHelpers', () => ({ getCurrentEdition: () => 2026 }))

import {
  checkPassword,
  checkToken,
  createResetToken,
  createToken,
  hashPassword,
  jwtAuthorizationChecker
} from '../../src/middleware/userSessionHelpers'
import { passwordStamp, RESCUE_SESSION_DURATION_MS } from '../../src/middleware/passwordResetHelper'

const SALT = 'sel-de-test'
const user = { id: 7, username: 'olive', passwordHash: '$2b$10$hash-actuel' } as any

beforeEach(() => {
  process.env.AUTH_SESSION_SALT = SALT
  process.env.AUTH_SESSION_DURATION_MS = String(30 * 24 * 3600 * 1000)
  vi.clearAllMocks()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('createToken', () => {
  it('ne crée pas de jeton sans utilisateur', () => {
    expect(createToken(null)).toBeNull()
  })

  it('crée une session normale, non marquée « secours », de la durée configurée', () => {
    const payload = jwt.verify(createToken(user), SALT) as any
    expect(payload.id).toBe(7)
    expect(payload.username).toBe('olive')
    expect(payload.rescue).toBe(false)
    expect(payload.exp - payload.iat).toBe(30 * 24 * 3600)
  })

  it('n\'a plus de variante « secours » : un second argument est ignoré', () => {
    const payload = jwt.verify((createToken as any)(user, true), SALT) as any
    expect(payload.rescue).toBe(false)
  })
})

describe('createResetToken', () => {
  it('ne crée pas de jeton sans utilisateur', () => {
    expect(createResetToken(null)).toBeNull()
  })

  it('crée un jeton de réinitialisation de 10 minutes, lié au mot de passe actuel', () => {
    const payload = jwt.verify(createResetToken(user), SALT) as any
    expect(payload.id).toBe(7)
    expect(payload.rescue).toBe(true)
    expect(payload.stamp).toBe(passwordStamp('$2b$10$hash-actuel'))
    expect(payload.exp - payload.iat).toBe(RESCUE_SESSION_DURATION_MS / 1000)
    expect(RESCUE_SESSION_DURATION_MS).toBe(600000)
  })

  it('ne contient ni l\'empreinte du mot de passe ni le pseudo', () => {
    const payload = jwt.decode(createResetToken(user)) as any
    expect(JSON.stringify(payload)).not.toContain('$2b$10$hash-actuel')
    expect(payload.username).toBeUndefined()
  })
})

describe('checkToken', () => {
  it('accepte un jeton valide', () => {
    expect(checkToken(createResetToken(user)).id).toBe(7)
  })

  it('refuse un jeton modifié', () => {
    const token = createResetToken(user)
    const [header, , signature] = token.split('.')
    const forged = Buffer.from(JSON.stringify({ id: 1, username: 'admin', rescue: false })).toString('base64url')
    expect(() => checkToken(`${header}.${forged}.${signature}`)).toThrow()
  })

  it('refuse un jeton signé avec un autre secret', () => {
    const token = jwt.sign({ id: 7 }, 'autre-secret')
    expect(() => checkToken(token)).toThrow()
  })

  it('refuse la session de secours après 10 minutes', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-06T10:00:00Z'))
    const token = createResetToken(user)

    vi.setSystemTime(new Date('2026-12-06T10:09:59Z'))
    expect(checkToken(token).id).toBe(7)

    vi.setSystemTime(new Date('2026-12-06T10:10:01Z'))
    expect(() => checkToken(token)).toThrow(/expired/)
  })
})

describe('hashPassword / checkPassword', () => {
  it('vérifie le bon mot de passe et refuse les autres', async () => {
    const hash = await hashPassword('nouveau-mot-de-passe')
    expect(hash).not.toContain('nouveau-mot-de-passe')
    expect(await checkPassword('nouveau-mot-de-passe', hash)).toBe(true)
    expect(await checkPassword('ancien-mot-de-passe', hash)).toBe(false)
  })
})

describe('jwtAuthorizationChecker', () => {
  const action = (token?: string) => ({
    request: { headers: token ? { authorization: `Bearer ${token}` } : {}, url: '/api/agenda' },
    response: {}
  }) as any

  it('autorise une session valide et enregistrée', async () => {
    const token = createToken(user)
    userRepo.findOne.mockResolvedValue({ ...user, token, activity: null })
    expect(await jwtAuthorizationChecker(action(token), [])).toBeTruthy()
    expect(userRepo.findOne).toHaveBeenCalledWith({ where: { token: expect.anything() } })
  })

  it('refuse une session expirée', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-06T10:00:00Z'))
    const token = createToken(user)
    userRepo.findOne.mockResolvedValue({ ...user, token, activity: null })
    vi.setSystemTime(new Date('2027-02-06T10:00:00Z'))
    expect(await jwtAuthorizationChecker(action(token), [])).toBe(false)
  })

  it('refuse un jeton de réinitialisation, même s\'il était enregistré comme session', async () => {
    // Cas des liens envoyés avant la mise à jour, dont le jeton remplaçait la session
    const token = createResetToken(user)
    userRepo.findOne.mockResolvedValue({ ...user, token, activity: null })
    expect(await jwtAuthorizationChecker(action(token), [])).toBe(false)
  })

  it('refuse un jeton qui n\'est plus enregistré (remplacé par une autre session)', async () => {
    userRepo.findOne.mockResolvedValue(null)
    expect(await jwtAuthorizationChecker(action(createToken(user)), [])).toBe(false)
  })

  it('refuse une requête sans en-tête d\'autorisation', async () => {
    expect(await jwtAuthorizationChecker(action(), [])).toBe(false)
  })

})
