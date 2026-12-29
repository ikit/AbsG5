import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../../src/entities', () => ({ User: class {} }))
vi.mock('../../src/middleware/agpaCommonHelpers', () => ({ getMetaData: vi.fn() }))
vi.mock('../../src/middleware/database', () => ({ getRepository: vi.fn() }))
vi.mock('../../src/middleware/logger', () => ({ logger: { info: vi.fn(), warning: vi.fn(), error: vi.fn() } }))

import { CeremonyVisioService } from '../../src/services/CeremonyVisioService'
import { logger } from '../../src/middleware/logger'

const START = Date.UTC(2026, 11, 28, 19)
const HOUR = 3600 * 1000

describe('CeremonyVisioService', () => {
  let key: string | undefined, backup: string | undefined, now: number, rooms: Set<string>, calls: any[], down: boolean, refused: string | null
  const answer = (status: number, data: any) => ({ ok: status < 300, status, json: async () => data }) as any
  const fetchMock = async (url: any, init: any) => {
    const path = `${url}`.replace('https://api.daily.co/v1', '')
    const body = init.body && JSON.parse(init.body)
    calls.push({ method: init.method, path, body, auth: init.headers.Authorization })
    if (down) return answer(503, null)
    if (path === '/meeting-tokens') return answer(200, { token: 'jeton' })
    if (init.method === 'GET') {
      const name = path.split('/').pop()!
      return rooms.has(name) ? answer(200, { url: `https://famille.daily.co/${name}` }) : answer(404, { error: 'not-found' })
    }
    if (rooms.has(body.name)) return answer(400, { error: 'invalid-request-error', info: 'already exists' })
    if (refused && refused in (body.properties ?? {})) return answer(400, { info: `property '${refused}' cannot be set to that value with your current plan` })
    rooms.add(body.name)
    return answer(200, { url: `https://famille.daily.co/${body.name}` })
  }
  const service = new CeremonyVisioService({
    apiKey: () => key, backupUrl: () => backup, now: () => now, fetch: fetchMock as any,
    ceremony: async () => ({ year: 2026, start: START }),
    names: async () => ({ 7: 'Jeanne' })
  })
  beforeEach(() => { key = 'cle'; backup = undefined; now = START; rooms = new Set(); calls = []; down = false; refused = null })

  it('n\'est pas proposée sans clé d\'accès, et ne contacte pas Daily', async () => {
    key = undefined
    expect(await service.getStatus(2026, true)).toEqual({ enabled: false, open: false, backupUrl: null })
    expect(await service.join(2026, 7, true)).toBeNull()
    expect(calls).toEqual([])
  })

  it('n\'est ouverte à la famille que le jour de la cérémonie, à tout moment aux admins', async () => {
    const open = async (time: number, admin = false, year = 2026) => { now = time; return (await service.getStatus(year, admin)).open }
    expect(await open(START - 2 * HOUR)).toBe(false)
    expect(await open(START - HOUR / 2 - 1)).toBe(false)
    expect(await open(START - HOUR / 2)).toBe(true)
    expect(await open(START + 3 * HOUR)).toBe(true)
    expect(await open(START + 9 * HOUR)).toBe(false)
    expect(await open(START - 200 * HOUR, true)).toBe(true)
    expect(await open(START, true, 2025)).toBe(false)
  })

  it('sait si la cérémonie est en direct, à venir ou terminée', async () => {
    now = START - 48 * HOUR
    expect(await service.getLive(2026, null)).toEqual({ live: true, openAt: START - HOUR / 2, start: START, now })
    expect((await service.getLive(2025, null)).live).toBe(false)
    now = START + HOUR
    // Un essai mené à son terme la veille ne clôt pas la cérémonie
    expect((await service.getLive(2026, START - 24 * HOUR)).live).toBe(true)
    expect((await service.getLive(2026, START + HOUR / 2)).live).toBe(false)
    now = START + 9 * HOUR
    expect((await service.getLive(2026, null)).live).toBe(false)
  })

  it('crée une salle privée une seule fois, avec un jeton personnel qui expire', async () => {
    const access = await service.join(2026, 7, false)
    expect(access).toEqual({ url: 'https://famille.daily.co/agpa-2026', token: 'jeton', names: { 7: 'Jeanne' } })
    await service.join(2026, 8, false)
    const created = calls.filter(c => c.path === '/rooms')
    expect(created).toHaveLength(1)
    expect(created[0].body.privacy).toBe('private')
    expect(calls.every(c => c.auth === 'Bearer cle')).toBe(true)
    expect(calls.find(c => c.path === '/meeting-tokens').body.properties).toEqual({
      room_name: 'agpa-2026', user_id: '7', exp: (START + 5 * HOUR) / 1000, eject_at_token_exp: true
    })
  })

  it('ne règle pas le nombre de places, que la formule gratuite refuse', async () => {
    refused = 'max_participants'
    expect(await service.join(2026, 7, false)).not.toBeNull()
    expect(calls.filter(c => c.path === '/rooms')).toHaveLength(1)
  })

  it('crée une salle privée sans réglages si la formule en refuse un', async () => {
    refused = 'geo'
    expect((await service.join(2026, 7, false))!.url).toContain('agpa-2026')
    expect(calls.filter(c => c.path === '/rooms').pop().body).toEqual({ name: 'agpa-2026', privacy: 'private' })
  })

  it('ne transmet aucun nom à Daily', async () => {
    await service.join(2026, 7, false)
    expect(JSON.stringify(calls)).not.toContain('Jeanne')
  })

  it('réunit dans la même salle deux personnes arrivées en même temps', async () => {
    const [a, b] = await Promise.all([service.join(2026, 7, false), service.join(2026, 8, false)])
    expect(a!.url).toBe(b!.url)
    expect(rooms.size).toBe(1)
  })

  it('répond null si Daily est en panne, sans écrire la clé dans le journal', async () => {
    down = true
    expect(await service.join(2026, 7, false)).toBeNull()
    expect(vi.mocked(logger.error)).toHaveBeenCalled()
    expect(JSON.stringify(vi.mocked(logger.error).mock.calls)).not.toContain('cle"')
  })

  it('n\'accepte qu\'un lien de secours en https', async () => {
    backup = 'javascript:alert(1)'
    expect((await service.getStatus(2026, false)).backupUrl).toBeNull()
    backup = 'https://exemple.fr/salle'
    expect((await service.getStatus(2026, false)).backupUrl).toBe(backup)
  })
})
