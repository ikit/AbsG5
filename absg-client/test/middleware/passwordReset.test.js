import { describe, it, expect } from 'vitest'
import {
    clearResetToken,
    EMAIL_RULES,
    isResetRequiredError,
    MIN_PASSWORD_LENGTH,
    newPasswordError,
    PASSWORD_RULES,
    readResetToken,
    RESET_REQUIRED_MESSAGE,
    RESET_TOKEN_KEY,
    storeResetToken
} from '@/middleware/passwordReset'

// Une règle Vuetify renvoie true, ou le message d'erreur
const check = (rules, value) => rules.map(rule => rule(value)).find(result => result !== true) ?? true

describe('EMAIL_RULES', () => {
    it('accepte une adresse valide, même entourée d\'espaces', () => {
        expect(check(EMAIL_RULES, 'olive@exemple.fr')).toBe(true)
        expect(check(EMAIL_RULES, '  Olive@Exemple.FR  ')).toBe(true)
    })

    it('exige une adresse', () => {
        expect(check(EMAIL_RULES, '')).toBe("L'e-mail est obligatoire")
        expect(check(EMAIL_RULES, '   ')).toBe("L'e-mail est obligatoire")
        expect(check(EMAIL_RULES, null)).toBe("L'e-mail est obligatoire")
    })

    it('refuse une adresse mal formée', () => {
        for (const value of ['olive', 'olive@exemple', 'olive @exemple.fr', '@exemple.fr']) {
            expect(check(EMAIL_RULES, value)).toBe("Cette adresse email n'est pas valide")
        }
    })
})

describe('PASSWORD_RULES', () => {
    it(`exige au moins ${MIN_PASSWORD_LENGTH} caractères`, () => {
        expect(check(PASSWORD_RULES, '1234567')).toMatch(/Trop court/)
        expect(check(PASSWORD_RULES, '')).toMatch(/Trop court/)
        expect(check(PASSWORD_RULES, undefined)).toMatch(/Trop court/)
        expect(check(PASSWORD_RULES, '12345678')).toBe(true)
    })
})

describe('newPasswordError', () => {
    it('accepte deux mots de passe identiques et assez longs', () => {
        expect(newPasswordError('mon-nouveau-mdp', 'mon-nouveau-mdp')).toBeNull()
    })

    it('refuse un mot de passe trop court', () => {
        expect(newPasswordError('court', 'court')).toMatch(/au moins 8 caractères/)
        expect(newPasswordError('', '')).toMatch(/au moins 8 caractères/)
        expect(newPasswordError(undefined, undefined)).toMatch(/au moins 8 caractères/)
    })

    it('refuse une confirmation différente', () => {
        expect(newPasswordError('mon-nouveau-mdp', 'mon-nouveau-mdP')).toBe('Les deux mots de passe ne sont pas identiques.')
        expect(newPasswordError('mon-nouveau-mdp', '')).toBe('Les deux mots de passe ne sont pas identiques.')
    })
})

describe('isResetRequiredError', () => {
    it('reconnaît le message du serveur pour un compte sans mot de passe', () => {
        expect(isResetRequiredError({ response: { status: 400, data: { message: RESET_REQUIRED_MESSAGE } } })).toBe(true)
    })

    it('ignore les autres erreurs', () => {
        expect(isResetRequiredError({ response: { status: 400, data: { message: 'Mauvais mot de passe' } } })).toBe(false)
        expect(isResetRequiredError({ response: { status: 500 } })).toBe(false)
        expect(isResetRequiredError(new Error('réseau'))).toBe(false)
        expect(isResetRequiredError(undefined)).toBe(false)
    })
})

describe('jeton du lien de réinitialisation', () => {
    it("est gardé le temps de l'onglet, puis oublié", () => {
        sessionStorage.clear()
        expect(readResetToken()).toBeNull()

        storeResetToken('jeton-du-lien')
        expect(readResetToken()).toBe('jeton-du-lien')
        expect(sessionStorage.getItem(RESET_TOKEN_KEY)).toBe('jeton-du-lien')
        // jamais dans le stockage permanent du navigateur
        expect(Object.values(localStorage)).not.toContain('jeton-du-lien')

        clearResetToken()
        expect(readResetToken()).toBeNull()
    })
})
