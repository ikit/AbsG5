import { describe, it, expect, beforeEach, vi } from 'vitest'
import axios from 'axios'
import { checkAutentication, logoutUser, logUser } from '@/middleware/AuthHelper'

const makeStore = () => ({ commit: vi.fn() })

beforeEach(() => {
    localStorage.clear()
    delete axios.defaults.headers.common['Authorization']
})

describe('logUser', () => {
    it('enregistre la session : store, navigateur et en-tête des requêtes', () => {
        const store = makeStore()
        const user = { id: 4, username: 'olive', token: 'session-4' }

        expect(logUser(store, user)).toBe(user)

        expect(store.commit).toHaveBeenCalledWith('setCurrentUser', user)
        expect(JSON.parse(localStorage.getItem('user'))).toEqual(user)
        expect(axios.defaults.headers.common['Authorization']).toBe('Bearer session-4')
    })

    it('ouvre la session de secours du lien de réinitialisation', () => {
        logUser(makeStore(), { id: -1, rescue: true, token: 'rescue-4' })
        expect(axios.defaults.headers.common['Authorization']).toBe('Bearer rescue-4')
        expect(JSON.parse(localStorage.getItem('user')).rescue).toBe(true)
    })

    it('remplace la session de secours par la session renvoyée après le changement de mot de passe', () => {
        const store = makeStore()
        logUser(store, { id: -1, rescue: true, token: 'rescue-4' })
        logUser(store, { id: 4, username: 'olive', token: 'session-4' })

        expect(JSON.parse(localStorage.getItem('user'))).toEqual({ id: 4, username: 'olive', token: 'session-4' })
        expect(axios.defaults.headers.common['Authorization']).toBe('Bearer session-4')
    })

    it('ignore un utilisateur sans jeton', () => {
        const store = makeStore()
        expect(logUser(store, null)).toBeNull()
        expect(logUser(store, { id: 4 })).toBeNull()
        expect(store.commit).not.toHaveBeenCalled()
        expect(localStorage.getItem('user')).toBeNull()
    })
})

describe('checkAutentication', () => {
    it('retrouve la session enregistrée dans le navigateur', () => {
        localStorage.setItem('user', JSON.stringify({ id: 4, token: 'session-4' }))
        const store = makeStore()
        expect(checkAutentication(store)).toEqual({ id: 4, token: 'session-4' })
        expect(axios.defaults.headers.common['Authorization']).toBe('Bearer session-4')
    })

    it('ne renvoie rien sans session', () => {
        expect(checkAutentication(makeStore())).toBeNull()
    })
})

describe('logoutUser', () => {
    it('efface la session partout', () => {
        const store = makeStore()
        logUser(store, { id: 4, token: 'session-4' })
        logoutUser(store)

        expect(store.commit).toHaveBeenLastCalledWith('setCurrentUser', null)
        expect(localStorage.getItem('user')).toBeNull()
        expect(axios.defaults.headers.common['Authorization']).toBeUndefined()
    })
})
