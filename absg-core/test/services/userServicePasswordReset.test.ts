import { describe, it, expect, vi, beforeEach } from 'vitest'
import { BadRequestError } from 'routing-controllers'

// Les vraies entités TypeORM ne se chargent pas sous Vitest (pas de métadonnées de décorateurs)
vi.mock('../../src/entities', () => ({
  User: class User {},
  Person: class Person {},
  LogPassag: class LogPassag {},
  LogModule: { users: 'users', agenda: 'agenda' }
}))

// Un faux query builder qui garde la trace des conditions et paramètres reçus
function makeQueryBuilder(result: { many?: any[]; one?: any }) {
  const calls: { where: [string, any][] } = { where: [] }
  const qb: any = {
    calls,
    leftJoinAndSelect: vi.fn(() => qb),
    where: vi.fn((sql: string, params?: any) => { calls.where.push([sql, params]); return qb }),
    andWhere: vi.fn((sql: string, params?: any) => { calls.where.push([sql, params]); return qb }),
    orderBy: vi.fn(() => qb),
    getMany: vi.fn(async () => result.many ?? []),
    getOne: vi.fn(async () => result.one ?? null)
  }
  return qb
}

const usersRepo: any = { createQueryBuilder: vi.fn(), findOne: vi.fn(), save: vi.fn(async (u: any) => u) }
vi.mock('../../src/middleware/database', async () => {
  const { User } = await import('../../src/entities')
  return { getRepository: (target: unknown) => (target === User ? usersRepo : {}) }
})
vi.mock('../../src/middleware/logger', () => ({
  logger: { notice: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() }
}))
const sendEmail = vi.fn()
vi.mock('../../src/middleware/commonHelper', () => ({
  cleanString: (s: string) => s,
  sendEmail: (...args: any[]) => sendEmail(...args),
  saveImage: vi.fn()
}))

// Jetons factices : le jeton de réinitialisation est un JSON lisible, « expired » simule un jeton périmé
vi.mock('../../src/middleware', async () => {
  const { passwordStamp } = await import('../../src/middleware/passwordResetHelper')
  return {
    hashPassword: vi.fn(async (pwd: string) => `hash(${pwd})`),
    createToken: vi.fn((user: any) => `session-${user.id}`),
    createResetToken: vi.fn((user: any) => JSON.stringify({ id: user.id, rescue: true, stamp: passwordStamp(user.passwordHash) })),
    checkToken: vi.fn((token: string) => {
      if (token === 'expired') throw new Error('jwt expired')
      if (token === 'forged') throw new Error('invalid signature')
      return JSON.parse(token)
    })
  }
})

import { userService } from '../../src/services/UserService'
import { hashPassword, createToken, createResetToken } from '../../src/middleware'
import { INVALID_RESET_LINK_MESSAGE, passwordStamp } from '../../src/middleware/passwordResetHelper'

function makeUser(id: number, email: string | null = `user${id}@exemple.fr`) {
  return {
    id,
    username: `user${id}`,
    passwordHash: 'ancien-hash',
    token: 'session-en-cours',
    isActive: true,
    person: email === null ? null : { email }
  }
}

const resetLinkOf = (user: any) => JSON.stringify({ id: user.id, rescue: true, stamp: passwordStamp(user.passwordHash) })

beforeEach(() => {
  vi.clearAllMocks()
  process.env.URL_CLIENT = 'https://absolumentg.fr/'
  userService.initService()
})

describe('UserService.resetPassword', () => {
  it('envoie un lien de réinitialisation au compte correspondant', async () => {
    const user = makeUser(4, 'olive@exemple.fr')
    usersRepo.createQueryBuilder.mockReturnValue(makeQueryBuilder({ many: [user] }))

    await expect(userService.resetPassword('olive@exemple.fr')).resolves.toEqual({ sent: true })

    expect(createResetToken).toHaveBeenCalledWith(user)
    expect(sendEmail).toHaveBeenCalledTimes(1)
    const [subject, text, to] = sendEmail.mock.calls[0]
    expect(subject).toMatch(/mot de passe/)
    expect(to).toBe('olive@exemple.fr')
    expect(text).toContain(`https://absolumentg.fr/resetpwd?session=${encodeURIComponent(resetLinkOf(user))}\n`)
  })

  it('ne touche pas à la session en cours : les autres appareils restent connectés', async () => {
    const user = makeUser(4)
    usersRepo.createQueryBuilder.mockReturnValue(makeQueryBuilder({ many: [user] }))

    await userService.resetPassword('user4@exemple.fr')

    expect(user.token).toBe('session-en-cours')
    expect(usersRepo.save).not.toHaveBeenCalled()
  })

  it('cherche l\'adresse sans tenir compte de la casse ni des espaces, parmi les comptes actifs', async () => {
    const qb = makeQueryBuilder({ many: [makeUser(4)] })
    usersRepo.createQueryBuilder.mockReturnValue(qb)

    await userService.resetPassword('  Olive@Exemple.FR ')

    expect(qb.calls.where).toEqual([
      ['LOWER(TRIM(p.email)) = :email', { email: 'olive@exemple.fr' }],
      ['u.isActive = :active', { active: true }]
    ])
  })

  it('passe l\'adresse en paramètre, jamais dans le SQL (injection)', async () => {
    const qb = makeQueryBuilder({ many: [] })
    usersRepo.createQueryBuilder.mockReturnValue(qb)
    const malicious = "a'or'1'='1@b.fr"

    await userService.resetPassword(malicious)

    for (const [sql] of qb.calls.where) {
      expect(sql).not.toContain("'")
    }
    expect(qb.calls.where[0][1]).toEqual({ email: malicious })
  })

  it('répond pareil pour une adresse inconnue, sans rien envoyer (pas de liste des inscrits)', async () => {
    usersRepo.createQueryBuilder.mockReturnValue(makeQueryBuilder({ many: [makeUser(4)] }))
    const known = await userService.resetPassword('user4@exemple.fr')

    usersRepo.createQueryBuilder.mockReturnValue(makeQueryBuilder({ many: [] }))
    sendEmail.mockClear()
    const unknown = await userService.resetPassword('inconnu@exemple.fr')

    expect(unknown).toEqual(known)
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it.each([undefined, null, '', '   ', 'pas-une-adresse', 42, { email: 'a@b.fr' }])(
    'répond pareil à une saisie invalide (%s), sans interroger la base',
    async (email) => {
      await expect(userService.resetPassword(email)).resolves.toEqual({ sent: true })
      expect(usersRepo.createQueryBuilder).not.toHaveBeenCalled()
      expect(sendEmail).not.toHaveBeenCalled()
    }
  )

  it('envoie un seul email avec un lien par compte quand plusieurs comptes partagent l\'adresse', async () => {
    const anne = { ...makeUser(1, 'famille@b.fr'), username: 'Anne' }
    const paul = { ...makeUser(2, 'famille@b.fr'), username: 'Paul' }
    usersRepo.createQueryBuilder.mockReturnValue(makeQueryBuilder({ many: [anne, paul] }))

    await expect(userService.resetPassword('famille@b.fr')).resolves.toEqual({ sent: true })

    expect(sendEmail).toHaveBeenCalledTimes(1)
    const [, text, to] = sendEmail.mock.calls[0]
    expect(to).toBe('famille@b.fr')
    expect(text).toContain('Compte « Anne » :')
    expect(text).toContain('Compte « Paul » :')
    expect(text).toContain(encodeURIComponent(resetLinkOf(anne)))
    expect(text).toContain(encodeURIComponent(resetLinkOf(paul)))
  })
})

describe('UserService.resetPasswordForUser', () => {
  it('envoie le lien au compte indiqué (connexion d\'un compte sans mot de passe)', async () => {
    const qb = makeQueryBuilder({ one: makeUser(9, 'neuf@exemple.fr') })
    usersRepo.createQueryBuilder.mockReturnValue(qb)

    await expect(userService.resetPasswordForUser(9)).resolves.toBe(true)

    // Régression : l'ancienne requête comparait l'id de la personne à l'id de l'utilisateur
    expect(qb.calls.where).toEqual([['u.id = :userId', { userId: 9 }]])
    expect(sendEmail).toHaveBeenCalledWith(expect.any(String), expect.stringContaining('resetpwd?session='), 'neuf@exemple.fr')
  })

  it('n\'envoie rien si le compte n\'a pas d\'adresse email', async () => {
    usersRepo.createQueryBuilder.mockReturnValue(makeQueryBuilder({ one: makeUser(9, null) }))
    await expect(userService.resetPasswordForUser(9)).resolves.toBe(false)

    usersRepo.createQueryBuilder.mockReturnValue(makeQueryBuilder({ one: makeUser(9, '') }))
    await expect(userService.resetPasswordForUser(9)).resolves.toBe(false)

    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('n\'envoie rien si le compte n\'existe pas', async () => {
    usersRepo.createQueryBuilder.mockReturnValue(makeQueryBuilder({ one: null }))
    await expect(userService.resetPasswordForUser(404)).resolves.toBe(false)
    expect(sendEmail).not.toHaveBeenCalled()
  })
})

describe('UserService.resetPasswordWithToken', () => {
  it('enregistre le nouveau mot de passe et ouvre une session', async () => {
    const user = makeUser(4)
    usersRepo.findOne.mockResolvedValue(user)

    const result: any = await userService.resetPasswordWithToken(resetLinkOf(user), 'mon-nouveau-mdp')

    expect(usersRepo.findOne).toHaveBeenCalledWith({ where: { id: expect.anything(), isActive: expect.anything() } })
    expect(usersRepo.save).toHaveBeenCalledWith(expect.objectContaining({ id: 4, passwordHash: 'hash(mon-nouveau-mdp)', token: 'session-4' }))
    expect(result.token).toBe('session-4')
    expect(result).not.toHaveProperty('passwordHash')
  })

  it('n\'accepte le lien qu\'une fois : après le changement, l\'empreinte ne correspond plus', async () => {
    const user = makeUser(4)
    const link = resetLinkOf(user)
    usersRepo.findOne.mockResolvedValue(user)

    await userService.resetPasswordWithToken(link, 'mon-nouveau-mdp')
    await expect(userService.resetPasswordWithToken(link, 'encore-un-autre')).rejects.toThrow(INVALID_RESET_LINK_MESSAGE)
    expect(user.passwordHash).toBe('hash(mon-nouveau-mdp)')
  })

  it('fonctionne pour un compte qui n\'avait pas de mot de passe', async () => {
    const user = { ...makeUser(4), passwordHash: null }
    usersRepo.findOne.mockResolvedValue(user)
    await expect(userService.resetPasswordWithToken(resetLinkOf(user), 'mon-nouveau-mdp')).resolves.toMatchObject({ id: 4 })
  })

  it.each([
    ['absent', undefined],
    ['vide', ''],
    ['qui n\'est pas une chaîne', 42],
    ['expiré', 'expired'],
    ['falsifié', 'forged'],
    ['de session normale', JSON.stringify({ id: 4, rescue: false })],
    ['sans compte', JSON.stringify({ rescue: true })]
  ])('refuse un jeton %s', async (_label, token) => {
    usersRepo.findOne.mockResolvedValue(makeUser(4))
    await expect(userService.resetPasswordWithToken(token, 'mon-nouveau-mdp')).rejects.toThrow(INVALID_RESET_LINK_MESSAGE)
    expect(usersRepo.save).not.toHaveBeenCalled()
  })

  it('refuse le lien d\'un compte désactivé ou supprimé', async () => {
    usersRepo.findOne.mockResolvedValue(null)
    await expect(userService.resetPasswordWithToken(resetLinkOf(makeUser(4)), 'mon-nouveau-mdp'))
      .rejects.toThrow(INVALID_RESET_LINK_MESSAGE)
    expect(usersRepo.save).not.toHaveBeenCalled()
  })

  it('refuse un mot de passe trop court, sans consommer le lien', async () => {
    const user = makeUser(4)
    usersRepo.findOne.mockResolvedValue(user)
    const link = resetLinkOf(user)

    await expect(userService.resetPasswordWithToken(link, 'court')).rejects.toThrow(/au moins 8 caractères/)
    expect(user.passwordHash).toBe('ancien-hash')
    await expect(userService.resetPasswordWithToken(link, 'mon-nouveau-mdp')).resolves.toMatchObject({ id: 4 })
  })
})

describe('UserService.changePassword', () => {
  it('enregistre le nouveau mot de passe chiffré et ouvre une nouvelle session', async () => {
    const user = makeUser(4)

    const result: any = await userService.changePassword(user as any, 'mon-nouveau-mdp')

    expect(hashPassword).toHaveBeenCalledWith('mon-nouveau-mdp')
    expect(createToken).toHaveBeenCalledWith(user)
    expect(usersRepo.save).toHaveBeenCalledWith(expect.objectContaining({
      id: 4,
      passwordHash: 'hash(mon-nouveau-mdp)',
      token: 'session-4'
    }))
    expect(result.token).toBe('session-4')
  })

  it('ne renvoie pas l\'empreinte du mot de passe au navigateur', async () => {
    const result: any = await userService.changePassword(makeUser(4) as any, 'mon-nouveau-mdp')
    expect(result).not.toHaveProperty('passwordHash')
    expect(result.id).toBe(4)
    expect(result.username).toBe('user4')
  })

  it.each([undefined, null, '', '1234567', 12345678])(
    'refuse un mot de passe trop court ou invalide (%s) sans rien modifier',
    async (pwd) => {
      const user = makeUser(4)
      await expect(userService.changePassword(user as any, pwd)).rejects.toBeInstanceOf(BadRequestError)
      expect(hashPassword).not.toHaveBeenCalled()
      expect(usersRepo.save).not.toHaveBeenCalled()
      expect(user.passwordHash).toBe('ancien-hash')
    }
  )

  it('refuse sans utilisateur connecté', async () => {
    await expect(userService.changePassword(null as any, 'mon-nouveau-mdp')).rejects.toBeInstanceOf(BadRequestError)
  })
})
