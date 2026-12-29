import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import axios from 'axios'
import { askUntilAnswered, fetchCeremonyVisio } from '../../src/middleware/CeremonyLive'

describe('askUntilAnswered', () => {
  let get, results, asked
  const ask = () => { asked = askUntilAnswered(() => fetchCeremonyVisio(2026), r => results.push(r)); return asked }
  beforeEach(() => {
    vi.useFakeTimers()
    results = []
    get = vi.spyOn(axios, 'get')
  })
  afterEach(() => {
    asked.stop()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('redemande jusqu\'à obtenir une réponse, puis s\'arrête', async () => {
    get.mockRejectedValueOnce({ response: { status: 429 } }).mockRejectedValueOnce(new Error('réseau')).mockResolvedValue({ data: { open: true } })
    await ask().first
    expect(results).toEqual([])
    await vi.advanceTimersByTimeAsync(5000)
    expect(get).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(15000)
    expect(results).toEqual([{ open: true }])
    await vi.advanceTimersByTimeAsync(60000)
    window.dispatchEvent(new CustomEvent('ws-open'))
    expect(get).toHaveBeenCalledTimes(3)
  })

  it('redemande aussi après une erreur du serveur, que le site transforme en réponse vide', async () => {
    get.mockResolvedValueOnce(undefined).mockResolvedValue({ data: { open: false } })
    await ask().first
    await vi.advanceTimersByTimeAsync(5000)
    expect(results).toEqual([{ open: false }])
  })

  it('réessaie dès le retour de la liaison avec le site', async () => {
    get.mockRejectedValueOnce(new Error('réseau')).mockResolvedValue({ data: { open: true } })
    await ask().first
    window.dispatchEvent(new CustomEvent('ws-open'))
    await vi.advanceTimersByTimeAsync(0)
    expect(results).toHaveLength(1)
  })

  it('n\'insiste pas si la session a expiré, ni une fois la page fermée', async () => {
    get.mockRejectedValue({ response: { status: 401 } })
    await ask().first
    await vi.advanceTimersByTimeAsync(60000)
    expect(get).toHaveBeenCalledTimes(1)
    get.mockRejectedValue(new Error('réseau'))
    await ask().first
    asked.stop()
    await vi.advanceTimersByTimeAsync(60000)
    expect(get).toHaveBeenCalledTimes(2)
  })
})
