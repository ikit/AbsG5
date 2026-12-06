import { describe, it, expect } from 'vitest'
import {
  buildResetEmail,
  buildResetLink,
  isValidNewPassword,
  MIN_PASSWORD_LENGTH,
  normalizeEmail,
  passwordStamp,
  RESCUE_SESSION_DURATION_MS
} from '../../src/middleware/passwordResetHelper'

// Jeton JWT typique : trois segments base64url séparés par des points
const TOKEN = 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6MSwicmVzY3VlIjp0cnVlfQ.c2lnbmF0dXJlLV8'

describe('normalizeEmail', () => {
  it('met en minuscules et retire les espaces autour', () => {
    expect(normalizeEmail('  Jean.Dupont@Exemple.FR ')).toBe('jean.dupont@exemple.fr')
  })

  it('refuse ce qui n\'est pas une adresse plausible', () => {
    expect(normalizeEmail('')).toBeNull()
    expect(normalizeEmail('   ')).toBeNull()
    expect(normalizeEmail('jean')).toBeNull()
    expect(normalizeEmail('jean@exemple')).toBeNull()
    expect(normalizeEmail('jean dupont@exemple.fr')).toBeNull()
  })

  it('refuse les valeurs qui ne sont pas des chaînes', () => {
    expect(normalizeEmail(undefined)).toBeNull()
    expect(normalizeEmail(null)).toBeNull()
    expect(normalizeEmail(42)).toBeNull()
    expect(normalizeEmail({ email: 'a@b.fr' })).toBeNull()
    expect(normalizeEmail(['a@b.fr'])).toBeNull()
  })

  it('laisse passer une tentative d\'injection SQL telle quelle (elle sera passée en paramètre)', () => {
    expect(normalizeEmail("x' OR '1'='1")).toBeNull()
    expect(normalizeEmail("a'--@b.fr")).toBe("a'--@b.fr")
  })
})

describe('isValidNewPassword', () => {
  it(`exige au moins ${MIN_PASSWORD_LENGTH} caractères`, () => {
    expect(isValidNewPassword('1234567')).toBe(false)
    expect(isValidNewPassword('12345678')).toBe(true)
    expect(isValidNewPassword('un mot de passe long')).toBe(true)
  })

  it('refuse les valeurs absentes ou qui ne sont pas des chaînes', () => {
    expect(isValidNewPassword(undefined)).toBe(false)
    expect(isValidNewPassword(null)).toBe(false)
    expect(isValidNewPassword('')).toBe(false)
    expect(isValidNewPassword(123456789)).toBe(false)
    expect(isValidNewPassword({ length: 12 })).toBe(false)
  })
})

describe('buildResetLink', () => {
  it('construit le lien vers la page de réinitialisation', () => {
    expect(buildResetLink('https://absolumentg.fr/', TOKEN)).toBe(`https://absolumentg.fr/resetpwd?session=${TOKEN}`)
  })

  it('accepte une adresse du site avec ou sans "/" final', () => {
    expect(buildResetLink('https://absolumentg.fr', TOKEN)).toBe(buildResetLink('https://absolumentg.fr/', TOKEN))
    expect(buildResetLink('https://absolumentg.fr//', TOKEN)).toBe(buildResetLink('https://absolumentg.fr/', TOKEN))
  })

  it('encode les caractères spéciaux du jeton', () => {
    expect(buildResetLink('https://a.fr/', 'a+b/c=d&e')).toBe('https://a.fr/resetpwd?session=a%2Bb%2Fc%3Dd%26e')
  })

  it('retrouve exactement le jeton une fois le lien décodé', () => {
    const url = new URL(buildResetLink('https://absolumentg.fr/', TOKEN))
    expect(url.pathname).toBe('/resetpwd')
    expect(url.searchParams.get('session')).toBe(TOKEN)
  })
})

describe('passwordStamp', () => {
  it('est stable pour un même mot de passe', () => {
    expect(passwordStamp('$2b$10$abc')).toBe(passwordStamp('$2b$10$abc'))
  })

  it('change dès que le mot de passe change (lien à usage unique)', () => {
    expect(passwordStamp('$2b$10$abc')).not.toBe(passwordStamp('$2b$10$abd'))
  })

  it('fonctionne pour un compte sans mot de passe', () => {
    expect(passwordStamp(null)).toBe(passwordStamp(undefined))
    expect(passwordStamp(null)).not.toBe(passwordStamp('$2b$10$abc'))
  })

  it('ne laisse pas deviner l\'empreinte bcrypt', () => {
    const stamp = passwordStamp('$2b$10$abcdefghijklmnopqrstuv')
    expect(stamp).toMatch(/^[0-9a-f]{16}$/)
    expect('$2b$10$abcdefghijklmnopqrstuv').not.toContain(stamp)
  })
})

describe('buildResetEmail : un seul compte', () => {
  const link = buildResetLink('https://absolumentg.fr/', TOKEN)
  const email = buildResetEmail([{ username: 'Olive', link }])

  it('parle de mot de passe dans le sujet', () => {
    expect(email.subject).toMatch(/mot de passe/)
  })

  it('salue l\'utilisateur par son pseudo', () => {
    expect(email.text).toMatch(/^Bonjour Olive,/)
  })

  it('met le lien seul sur sa ligne, sans ponctuation collée', () => {
    const lines = email.text.split('\n')
    expect(lines).toContain(link)
    // Régression : l'ancien email terminait le lien par un point, que les messageries incluaient dans l'adresse
    expect(email.text).not.toContain(`${link}.`)
  })

  it('indique la durée de validité du lien et son usage unique', () => {
    expect(email.text).toContain(`${RESCUE_SESSION_DURATION_MS / 60000} minutes`)
    expect(email.text).toContain('qu\'une fois')
  })
})

describe('buildResetEmail : plusieurs comptes sur la même adresse', () => {
  const accounts = [
    { username: 'Anne', link: 'https://absolumentg.fr/resetpwd?session=a' },
    { username: 'Paul', link: 'https://absolumentg.fr/resetpwd?session=b' }
  ]
  const email = buildResetEmail(accounts)

  it('donne un lien par compte, chacun seul sur sa ligne sous le nom du compte', () => {
    const lines = email.text.split('\n')
    for (const account of accounts) {
      const index = lines.indexOf(account.link)
      expect(index).toBeGreaterThan(0)
      expect(lines[index - 1]).toBe(`Compte « ${account.username} » :`)
    }
  })

  it('ne salue pas un seul des comptes', () => {
    expect(email.text).toMatch(/^Bonjour,/)
  })
})
