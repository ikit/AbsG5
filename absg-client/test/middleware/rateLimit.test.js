import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import axios from 'axios'

vi.mock('@/views/User/Login.vue', () => ({ default: { render: () => null } }))

import '@/router'
import { useMainStore } from '@/stores/main'
import { rateLimitMessage } from '@/middleware/rateLimit'

const error429 = (headers = {}) => ({
    response: { status: 429, statusText: 'Too Many Requests', headers, data: 'Too many requests' },
    config: { method: 'get', url: '/api/agpa/vote/1/2' }
})

beforeEach(() => {
    setActivePinia(createPinia())
    vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('Message de la limite de requêtes', () => {
    it('indique le temps d\'attente donné par l\'API, arrondi à la minute supérieure', () => {
        expect(rateLimitMessage(error429({ 'retry-after': '290' }))).toContain('réessaie dans 5 minutes.')
        expect(rateLimitMessage(error429({ 'ratelimit-reset': '20' }))).toContain('réessaie dans 1 minute.')
    })

    it('reste vague si l\'API ne donne pas de temps d\'attente', () => {
        expect(rateLimitMessage(error429())).toContain('réessaie dans quelques minutes.')
    })
})

describe('Affichage de l\'erreur 429', () => {
    it('l\'intercepteur affiche le message et rejette l\'erreur', async () => {
        const onRejected = axios.interceptors.response.handlers.filter(Boolean).at(-1).rejected
        const error = error429({ 'retry-after': '60' })
        await expect(onRejected(error)).rejects.toBe(error)

        const store = useMainStore()
        expect(store.warning.displayed).toBe(true)
        expect(store.warning.msg).toBe(rateLimitMessage(error))
    })

    it('une page qui signale aussi l\'erreur n\'ouvre pas la fenêtre technique', () => {
        const store = useMainStore()
        store.onError(error429())
        expect(store.warning.displayed).toBe(true)
        expect(store.error.displayed).toBe(false)
    })

    it('les autres erreurs gardent la fenêtre technique', () => {
        const store = useMainStore()
        store.onError({ response: { status: 500, statusText: 'Erreur' }, message: 'x' })
        expect(store.error.displayed).toBe(true)
        expect(store.warning.displayed).toBe(false)
    })
})
