import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import axios from 'axios'
import { setActivePinia, createPinia } from 'pinia'
import { useUserStore } from '@/stores/user'

const refused = { status: 204, data: '' }

describe('checkSession', () => {
  let store, get
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    store = useUserStore()
    store.setCurrentUser({ id: 1, roles: ['admin'] })
    axios.defaults.headers.common.Authorization = 'Bearer a'
    get = vi.spyOn(axios, 'get')
  })
  afterEach(() => {
    delete axios.defaults.headers.common.Authorization
    vi.useRealTimers()
    vi.restoreAllMocks()
  })
  const check = async () => {
    const done = store.checkSession()
    await vi.advanceTimersByTimeAsync(2000)
    return done
  }

  it('garde l\'utilisateur si le serveur ne répond pas ou est en erreur', async () => {
    get.mockRejectedValueOnce({ response: { status: 502 } }).mockResolvedValueOnce(undefined)
    expect(await check()).toMatchObject({ id: 1 })
    expect(await check()).toMatchObject({ id: 1 })
  })

  it('oublie l\'utilisateur si la session n\'est plus reconnue, après confirmation', async () => {
    get.mockResolvedValue(refused)
    expect(await check()).toBeNull()
    expect(get).toHaveBeenCalledTimes(2)
  })

  it('ne déconnecte pas quand le jeton vient d\'être créé', async () => {
    get.mockResolvedValueOnce(refused).mockResolvedValue({ status: 200, data: { id: 1, username: 'Marc' } })
    expect(await check()).toMatchObject({ id: 1, username: 'Marc' })
  })

  it('ignore une réponse qui date d\'avant une connexion', async () => {
    get.mockImplementation(async () => {
      axios.defaults.headers.common.Authorization = 'Bearer b'
      return refused
    })
    expect(await check()).toMatchObject({ id: 1 })
  })
})
