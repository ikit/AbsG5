import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import axios from 'axios'
import { loadCeremonyData } from '../../src/middleware/CeremonyData'

const ok = data => ({ status: 200, data })
const never = new Promise(() => {})

describe('loadCeremonyData', () => {
  let get, results, retries, request
  const load = () => { request = loadCeremonyData(2026, d => results.push(d), () => retries++) }
  const wait = ms => vi.advanceTimersByTimeAsync(ms)
  beforeEach(() => {
    vi.useFakeTimers()
    sessionStorage.clear()
    results = []
    retries = 0
    get = vi.spyOn(axios, 'get')
  })
  afterEach(() => {
    request.stop()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('insiste tant que le site ne répond pas', async () => {
    // Une erreur 500 arrive ici sous forme de réponse vide
    get.mockResolvedValueOnce(undefined).mockRejectedValueOnce({ response: { status: 429 } }).mockResolvedValue(ok({ year: 2026 }))
    load()
    await wait(0)
    expect([results, retries]).toEqual([[], 1])
    await wait(7000)
    expect(results).toEqual([{ year: 2026 }])
  })

  it('repart de sa copie si la page est rechargée et que le site tarde, ou échoue', async () => {
    get.mockResolvedValueOnce(ok({ year: 2026 }))
    load()
    await wait(0)
    get.mockReturnValueOnce(never)
    load()
    await wait(1400)
    expect(results).toHaveLength(1)
    await wait(200)
    expect(results).toHaveLength(2)
    get.mockRejectedValueOnce(new Error('réseau'))
    load()
    await wait(0)
    expect(results).toEqual(Array(3).fill({ year: 2026 }))
    expect(retries).toBe(0)
    await wait(60000)
    expect(get).toHaveBeenCalledTimes(3)
  })

  it('préfère la réponse du site à sa copie', async () => {
    get.mockResolvedValueOnce(ok({ v: 1 })).mockResolvedValueOnce(ok({ v: 2 }))
    load()
    await wait(0)
    load()
    await wait(2000)
    expect(results).toEqual([{ v: 1 }, { v: 2 }])
  })

  it('n\'insiste pas pour une cérémonie qui n\'existe pas, ni une fois la page fermée', async () => {
    get.mockRejectedValueOnce({ response: { status: 404 } })
    load()
    await wait(0)
    expect(results).toEqual([null])
    get.mockRejectedValue(new Error('réseau'))
    load()
    request.stop()
    await wait(60000)
    expect(get).toHaveBeenCalledTimes(2)
    expect(results).toHaveLength(1)
  })
})
