import { describe, it, expect, beforeEach, vi } from 'vitest'

// Logique des pages du parcours « mot de passe oublié », testée sans rendu :
// on appelle les méthodes des composants avec un contexte minimal.

vi.mock('axios', () => ({
    default: {
        post: vi.fn(),
        defaults: { headers: { common: {} } }
    }
}))

const commit = vi.fn()
vi.mock('@/store', () => ({ default: { commit: (...args) => commit(...args), dispatch: vi.fn() } }))
vi.mock('@/stores/helpers', () => ({ default: { commit: (...args) => commit(...args), dispatch: vi.fn() } }))

import axios from 'axios'
import AskNewPassword from '@/views/User/AskNewPassword.vue'
import NewPassword from '@/views/Admin/NewPassword.vue'
import Login from '@/views/User/Login.vue'
import ResetPassword from '@/views/User/ResetPassword.vue'
import { INVALID_RESET_LINK_MESSAGE, readResetToken, RESET_REQUIRED_MESSAGE, storeResetToken } from '@/middleware/passwordReset'

const flush = () => new Promise(resolve => setTimeout(resolve, 0))

beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    axios.defaults.headers.common = {}
})

describe('Mot de passe oublié (AskNewPassword)', () => {
    const makeContext = email => ({ ...AskNewPassword.data(), email })

    it('envoie l\'adresse sans espaces et affiche la confirmation', async () => {
        axios.post.mockResolvedValue({ status: 200, data: { sent: true } })
        const ctx = makeContext('  olive@exemple.fr ')

        AskNewPassword.methods.go.call(ctx)
        await flush()

        expect(axios.post).toHaveBeenCalledWith('/api/auth/ask-new-pwd', { email: 'olive@exemple.fr' })
        expect(ctx.sent).toBe(true)
        expect(ctx.sentTo).toBe('olive@exemple.fr')
        expect(commit).not.toHaveBeenCalled()
    })

    it('ne dit jamais si l\'adresse est inscrite : pas de message « Email inconnu »', async () => {
        axios.post.mockResolvedValue({ status: 200, data: { sent: true } })
        const ctx = makeContext('inconnu@exemple.fr')

        AskNewPassword.methods.go.call(ctx)
        await flush()

        expect(ctx.sent).toBe(true)
        expect(commit).not.toHaveBeenCalledWith('onNotif', expect.anything())
    })

    it('reste sur le formulaire quand l\'intercepteur a déjà affiché une erreur serveur', async () => {
        // L'intercepteur affiche les erreurs 400/500 puis résout la promesse sans réponse
        axios.post.mockResolvedValue(undefined)
        const ctx = makeContext('olive@exemple.fr')

        AskNewPassword.methods.go.call(ctx)
        await flush()

        expect(ctx.sent).toBe(false)
        expect(commit).not.toHaveBeenCalled()
    })
})

describe('Nouveau mot de passe depuis le lien (ResetPassword)', () => {
    const makeContext = (pwd, pwd2 = pwd) => ({
        ...ResetPassword.data(),
        token: 'jeton-du-lien',
        pwd,
        pwd2,
        $router: { push: vi.fn() }
    })

    beforeEach(() => {
        sessionStorage.clear()
        storeResetToken('jeton-du-lien')
    })

    it('lit le jeton gardé par le routeur et ferme une éventuelle session en cours', () => {
        localStorage.setItem('user', JSON.stringify({ id: 9, token: 'session-9' }))
        const ctx = { ...ResetPassword.data() }

        ResetPassword.mounted.call(ctx)

        expect(ctx.token).toBe('jeton-du-lien')
        expect(localStorage.getItem('user')).toBeNull()
    })

    it('enregistre le mot de passe, connecte l\'utilisateur et oublie le jeton', async () => {
        axios.post.mockResolvedValue({ status: 200, data: { id: 4, username: 'olive', token: 'session-4' } })
        const ctx = makeContext('mon-nouveau-mdp')

        await ResetPassword.methods.submit.call(ctx)

        expect(axios.post).toHaveBeenCalledWith(
            '/api/auth/reset-pwd',
            { token: 'jeton-du-lien', pwd: 'mon-nouveau-mdp' },
            { validateStatus: expect.any(Function) }
        )
        expect(JSON.parse(localStorage.getItem('user')).token).toBe('session-4')
        expect(axios.defaults.headers.common['Authorization']).toBe('Bearer session-4')
        expect(readResetToken()).toBeNull()
        expect(commit).toHaveBeenCalledWith('onSnack', expect.stringContaining('modifié'))
        expect(ctx.$router.push).toHaveBeenCalledWith('/')
        expect(ctx.isLoading).toBe(false)
    })

    it('affiche « lien expiré » si le serveur refuse le lien', async () => {
        axios.post.mockResolvedValue({ status: 400, data: { message: INVALID_RESET_LINK_MESSAGE } })
        const ctx = makeContext('mon-nouveau-mdp')

        await ResetPassword.methods.submit.call(ctx)

        expect(ctx.expired).toBe(true)
        expect(readResetToken()).toBeNull()
        expect(localStorage.getItem('user')).toBeNull()
        expect(ctx.$router.push).not.toHaveBeenCalled()
    })

    it('affiche dans la page les autres refus du serveur, en gardant le lien', async () => {
        axios.post.mockResolvedValue({ status: 400, data: { message: 'Le mot de passe doit contenir au moins 8 caractères' } })
        const ctx = makeContext('mon-nouveau-mdp')

        await ResetPassword.methods.submit.call(ctx)

        expect(ctx.error).toBe('Le mot de passe doit contenir au moins 8 caractères')
        expect(ctx.expired).toBe(false)
        expect(readResetToken()).toBe('jeton-du-lien')
    })

    it('vérifie la confirmation avant d\'appeler le serveur', async () => {
        const ctx = makeContext('mon-nouveau-mdp', 'autre-chose-123')

        await ResetPassword.methods.submit.call(ctx)

        expect(axios.post).not.toHaveBeenCalled()
        expect(ctx.error).toBe('Les deux mots de passe ne sont pas identiques.')
    })

    it('signale une erreur réseau', async () => {
        const error = new Error('Network Error')
        axios.post.mockRejectedValue(error)
        const ctx = makeContext('mon-nouveau-mdp')

        await ResetPassword.methods.submit.call(ctx)

        expect(commit).toHaveBeenCalledWith('onError', error)
        expect(ctx.isLoading).toBe(false)
    })
})

describe('Changement de mot de passe d\'un utilisateur connecté (NewPassword)', () => {
    const makeContext = (pwd, pwd2) => ({ ...NewPassword.data(), pwd, pwd2, $router: { push: vi.fn() } })

    it('enregistre la nouvelle session renvoyée par le serveur puis va à l\'accueil', async () => {
        localStorage.setItem('user', JSON.stringify({ id: 4, token: 'ancienne-session-4' }))
        axios.post.mockResolvedValue({ status: 200, data: { id: 4, username: 'olive', token: 'session-4' } })
        const ctx = makeContext('mon-nouveau-mdp', 'mon-nouveau-mdp')

        NewPassword.methods.changePwd.call(ctx)
        await flush()

        expect(axios.post).toHaveBeenCalledWith('/api/users/change-pwd', { pwd: 'mon-nouveau-mdp' })
        // Régression : l'ancien code appelait store.commit('logUser'), qui relançait une connexion
        // vers /api/login, et l'ancienne session (révoquée) restait enregistrée
        expect(commit).not.toHaveBeenCalledWith('logUser', expect.anything())
        expect(JSON.parse(localStorage.getItem('user')).token).toBe('session-4')
        expect(axios.defaults.headers.common['Authorization']).toBe('Bearer session-4')
        expect(commit).toHaveBeenCalledWith('setCurrentUser', expect.objectContaining({ id: 4 }))
        expect(ctx.$router.push).toHaveBeenCalledWith('/')
        expect(ctx.isLoading).toBe(false)
    })

    it('refuse deux mots de passe différents sans appeler le serveur', () => {
        const ctx = makeContext('mon-nouveau-mdp', 'autre-mot-de-passe')
        NewPassword.methods.changePwd.call(ctx)

        expect(axios.post).not.toHaveBeenCalled()
        expect(commit).toHaveBeenCalledWith('onWarning', 'Les deux mots de passe ne sont pas identiques.')
    })

    it('refuse un mot de passe trop court sans appeler le serveur', () => {
        const ctx = makeContext('court', 'court')
        NewPassword.methods.changePwd.call(ctx)

        expect(axios.post).not.toHaveBeenCalled()
        expect(commit).toHaveBeenCalledWith('onWarning', expect.stringMatching(/au moins 8 caractères/))
    })

    it('affiche l\'erreur et reste sur la page si le serveur refuse', async () => {
        const error = new Error('Session expirée')
        axios.post.mockRejectedValue(error)
        const ctx = makeContext('mon-nouveau-mdp', 'mon-nouveau-mdp')

        NewPassword.methods.changePwd.call(ctx)
        await flush()

        expect(commit).toHaveBeenCalledWith('onError', error)
        expect(ctx.$router.push).not.toHaveBeenCalled()
        expect(ctx.isLoading).toBe(false)
    })
})

describe('Connexion d\'un compte sans mot de passe (Login)', () => {
    it('prévient que le lien de réinitialisation a été envoyé', async () => {
        axios.post.mockRejectedValue({ response: { status: 400, data: { message: RESET_REQUIRED_MESSAGE } } })
        const ctx = { ...Login.data(), username: 'mamie', password: 'x', $router: { replace: vi.fn() } }

        Login.methods.login.call(ctx)
        await flush()

        expect(commit).toHaveBeenCalledWith('onNotif', [
            'Réinitialisation de votre mot de passe',
            expect.stringContaining('mamie, un email t\'a été envoyé')
        ])
        expect(ctx.$router.replace).not.toHaveBeenCalled()
    })
})
