import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import axios from 'axios'

// Les pages sont chargées à la demande : on les remplace par des composants vides
vi.mock('@/views/User/Login.vue', () => ({ default: { render: () => null } }))
vi.mock('@/views/User/ResetPassword.vue', () => ({ default: { render: () => null } }))
vi.mock('@/views/User/AskNewPassword.vue', () => ({ default: { render: () => null } }))

import { router } from '@/router'
import { readResetToken, RESET_REQUIRED_MESSAGE } from '@/middleware/passwordReset'

beforeEach(async () => {
    setActivePinia(createPinia())
    localStorage.clear()
    sessionStorage.clear()
    delete axios.defaults.headers.common['Authorization']
    await router.replace('/login')
})

describe('Garde du routeur : lien de réinitialisation', () => {
    it('garde le jeton du lien pour la page du nouveau mot de passe et le retire de l\'adresse', async () => {
        await router.push('/resetpwd?session=jeton-du-lien')

        expect(router.currentRoute.value.path).toBe('/resetpwd')
        expect(router.currentRoute.value.query.session).toBeUndefined()
        expect(readResetToken()).toBe('jeton-du-lien')
    })

    it('n\'ouvre aucune session avec le jeton du lien', async () => {
        await router.push('/resetpwd?session=jeton-du-lien')

        expect(localStorage.getItem('user')).toBeNull()
        expect(axios.defaults.headers.common['Authorization']).toBeUndefined()
    })

    it('laisse le reste du site fermé après avoir suivi le lien', async () => {
        await router.push('/resetpwd?session=jeton-du-lien')
        await router.push('/agpa')
        expect(router.currentRoute.value.path).toBe('/login')
    })

    it('ouvre la page du nouveau mot de passe sans être connecté', async () => {
        await router.push('/resetpwd')
        expect(router.currentRoute.value.path).toBe('/resetpwd')
    })

    it('laisse accéder librement à la page « mot de passe oublié »', async () => {
        await router.push('/forgotten')
        expect(router.currentRoute.value.path).toBe('/forgotten')
    })
})

describe('Intercepteur axios : compte sans mot de passe', () => {
    // Le gestionnaire d'erreurs installé par le routeur
    const onError = () => axios.interceptors.response.handlers.filter(Boolean).at(-1).rejected

    it('rejette l\'erreur pour que la page de connexion prévienne l\'utilisateur', async () => {
        const error = { response: { status: 400, data: { message: RESET_REQUIRED_MESSAGE } }, config: { url: '/api/auth/login' } }
        await expect(onError()(error)).rejects.toBe(error)
    })
})
