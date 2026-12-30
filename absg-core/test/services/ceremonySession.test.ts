import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { WebSocket, WebSocketServer } from 'ws'
import type { AddressInfo } from 'net'

vi.mock('../../src/entities', () => ({ User: class {}, LogPassag: class {}, LogSystem: class {} }))
vi.mock('../../src/middleware/database', () => ({ getRepository: vi.fn() }))
vi.mock('../../src/middleware/userSessionHelpers', () => ({ checkToken: vi.fn() }))
vi.mock('../../src/middleware/logger', () => ({ logger: { info: vi.fn(), warning: vi.fn(), error: vi.fn() } }))

import { CeremonySessionService } from '../../src/services/CeremonySessionService'

const USERS: Record<string, any> = {
  marc: { id: 1, username: 'Marc', admin: true },
  lucie: { id: 2, username: 'Lucie', admin: true },
  jeanne: { id: 3, username: 'Jeanne', admin: false }
}
const authenticate = async (token: string) => {
  const user = USERS[token]
  return user ? { ...user, is: (role: string) => role === 'admin' && user.admin } : null
}

let server: WebSocketServer
let service: CeremonySessionService
let clients: Client[] = []

class Client {
  state: any = null
  received = 0
  constructor(public ws: WebSocket, public clientId: string) {
    ws.on('message', data => { this.received++; this.state = JSON.parse(data.toString()).payload })
    ws.on('error', () => {})
  }
  send(message: string, payload: any = {}) { this.ws.send(JSON.stringify({ message, payload })) }
  slide(slide: number) { this.send('ceremonySlide', { slide, hash: `h${slide}` }) }
}

async function open(token: string, { year = 2026, clientId = `${token}-page-1` } = {}) {
  const ws = new WebSocket(`ws://localhost:${(server.address() as AddressInfo).port}`, { autoPong: token !== 'muet' } as any)
  const client = new Client(ws, clientId)
  clients.push(client)
  await new Promise(resolve => ws.once('open', resolve))
  client.send('ceremonyJoin', { year, clientId, token })
  return client
}
const until = (check: () => unknown) => vi.waitFor(() => { if (!check()) throw new Error('attente') }, { timeout: 1500, interval: 5 })
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

function start(options = {}) {
  service = new CeremonySessionService({ authenticate, pingDelay: 1000, lostDelay: 60, releaseDelay: 5000, broadcastDelay: 5, countdownDelay: 40, ...options })
  server = new WebSocketServer({ port: 0 })
  service.initService(server)
}

describe('CeremonySessionService', () => {
  beforeEach(() => { clients = []; start() })
  afterEach(() => {
    clients.forEach(c => c.ws.terminate())
    service.stop()
    server.close()
  })

  it('ignore les inconnus et les messages invalides', async () => {
    const stranger = await open('inconnu')
    stranger.ws.send('pas du json')
    stranger.ws.send('null')
    stranger.send('ceremonyTake')
    const marc = await open('marc')
    await until(() => marc.state)
    expect(stranger.received).toBe(0)
    expect(marc.state.participants).toHaveLength(1)
  })

  it('n\'a pas de pilote tant qu\'un admin n\'a pas pris la main', async () => {
    const marc = await open('marc')
    const jeanne = await open('jeanne')
    marc.slide(4)
    await until(() => jeanne.state && marc.state?.participants.length === 2)
    await pause(30)
    expect(jeanne.state).toMatchObject({ pilot: null, slide: null })
  })

  it('refuse le pilotage à un non-admin', async () => {
    const marc = await open('marc')
    const jeanne = await open('jeanne')
    await until(() => jeanne.state)
    jeanne.send('ceremonyTake')
    jeanne.slide(3)
    await pause(30)
    expect(marc.state.pilot).toBeNull()
    expect(marc.state.slide).toBeNull()
  })

  it('fait suivre les diapos et compte les appareils à jour, pour les admins seulement', async () => {
    const marc = await open('marc')
    const jeanne = await open('jeanne')
    await until(() => marc.state && jeanne.state)
    marc.send('ceremonyTake')
    marc.slide(5)
    await until(() => jeanne.state?.slide === 5 && marc.state?.slide === 5)
    const synced = () => marc.state.participants.filter((p: any) => p.synced).map((p: any) => p.username)
    expect(synced()).toEqual(['Marc'])
    expect(jeanne.state.participants).toBeUndefined()
    jeanne.send('ceremonyAck', { seq: jeanne.state.seq })
    await until(() => synced().length === 2)
    marc.slide(6)
    await until(() => marc.state.slide === 6)
    expect(synced()).toEqual(['Marc'])
  })

  it('n\'a qu\'un pilote à la fois quand un autre admin prend la main', async () => {
    const marc = await open('marc')
    const lucie = await open('lucie')
    await until(() => lucie.state)
    marc.send('ceremonyTake')
    marc.slide(5)
    await until(() => lucie.state.slide === 5)
    lucie.send('ceremonyTake')
    await until(() => marc.state.pilot.username === 'Lucie')
    expect(marc.state.slide).toBe(5)
    marc.slide(9)
    lucie.slide(6)
    await until(() => marc.state.slide === 6)
    await pause(30)
    expect(lucie.state.slide).toBe(6)
  })

  it('laisse le pilote passer la main, à un admin uniquement', async () => {
    const marc = await open('marc')
    const lucie = await open('lucie')
    const jeanne = await open('jeanne')
    await until(() => lucie.state && jeanne.state)
    marc.send('ceremonyTake')
    marc.send('ceremonyGive', { clientId: jeanne.clientId })
    await pause(30)
    expect(marc.state.pilot.username).toBe('Marc')
    marc.send('ceremonyGive', { clientId: lucie.clientId })
    await until(() => jeanne.state.pilot.username === 'Lucie')
  })

  it('garde la diapo et signale un pilote perdu, qu\'un autre admin peut remplacer', async () => {
    const marc = await open('marc')
    const lucie = await open('lucie')
    const jeanne = await open('jeanne')
    await until(() => lucie.state && jeanne.state)
    marc.send('ceremonyTake')
    marc.slide(7)
    await until(() => jeanne.state.slide === 7)
    marc.ws.terminate()
    await until(() => jeanne.state.lost)
    expect(jeanne.state).toMatchObject({ slide: 7, pilot: { username: 'Marc' } })
    lucie.send('ceremonyTake')
    await until(() => jeanne.state.pilot.username === 'Lucie')
    expect(jeanne.state).toMatchObject({ lost: false, slide: 7 })

    // De retour, l'ancien pilote est un simple participant
    const back = await open('marc', { clientId: 'marc-page-2' })
    await until(() => back.state)
    back.slide(1)
    await pause(30)
    expect(jeanne.state).toMatchObject({ slide: 7, pilot: { username: 'Lucie' } })
  })

  it('rend la main au pilote qui recharge sa page, sans alerte', async () => {
    const marc = await open('marc')
    const jeanne = await open('jeanne')
    await until(() => marc.state && jeanne.state)
    marc.send('ceremonyTake')
    marc.slide(7)
    await until(() => jeanne.state?.slide === 7)
    marc.ws.terminate()
    const back = await open('marc', { clientId: 'marc-page-2' })
    await until(() => back.state?.pilot?.clientId === 'marc-page-2')
    await pause(90)
    expect(jeanne.state).toMatchObject({ lost: false, slide: 7 })
    back.slide(8)
    await until(() => jeanne.state.slide === 8)
  })

  it('rend la main au pilote déjà revenu quand son ancienne connexion est enfin déclarée perdue', async () => {
    const marc = await open('marc')
    const jeanne = await open('jeanne')
    await until(() => marc.state && jeanne.state)
    marc.send('ceremonyTake')
    marc.slide(7)
    await until(() => jeanne.state?.slide === 7)
    // La nouvelle page arrive avant la fermeture de l'ancienne
    const back = await open('marc', { clientId: 'marc-page-2' })
    await until(() => back.state)
    expect(back.state.pilot.clientId).toBe(marc.clientId)
    marc.ws.terminate()
    await until(() => back.state.pilot.clientId === 'marc-page-2')
    expect(jeanne.state).toMatchObject({ lost: false, slide: 7 })
  })

  it('garde le pilotage si le pilote était seul et recharge sa page', async () => {
    const marc = await open('marc')
    await until(() => marc.state)
    marc.send('ceremonyTake')
    marc.slide(7)
    await until(() => marc.state?.slide === 7)
    marc.ws.terminate()
    await pause(20)
    const back = await open('marc', { clientId: 'marc-page-2' })
    await until(() => back.state?.pilot)
    expect(back.state).toMatchObject({ slide: 7, pilot: { clientId: 'marc-page-2' } })
  })

  it('remplace l\'ancienne connexion d\'une même page', async () => {
    const marc = await open('marc')
    const lucie = await open('lucie')
    await until(() => lucie.state)
    marc.send('ceremonyTake')
    await until(() => lucie.state.pilot)
    const again = await open('marc')
    await until(() => again.state)
    await pause(90)
    expect(lucie.state.participants).toHaveLength(2)
    expect(lucie.state).toMatchObject({ lost: false, pilot: { username: 'Marc' } })
  })

  it('ne laisse pas un autre utilisateur reprendre l\'identifiant d\'une page', async () => {
    const marc = await open('marc')
    await until(() => marc.state)
    marc.send('ceremonyTake')
    await until(() => marc.state.pilot)
    const jeanne = await open('jeanne', { clientId: marc.clientId })
    await pause(30)
    expect(jeanne.received).toBe(0)
    expect(marc.ws.readyState).toBe(WebSocket.OPEN)
  })

  it('libère la cérémonie quand le pilote quitte la page', async () => {
    const marc = await open('marc')
    const jeanne = await open('jeanne')
    await until(() => jeanne.state)
    marc.send('ceremonyTake')
    marc.slide(2)
    await until(() => jeanne.state.slide === 2)
    marc.send('ceremonyLeave')
    await until(() => jeanne.state.pilot === null)
    expect(jeanne.state).toMatchObject({ lost: false, slide: null })
  })

  it('sépare les cérémonies par édition', async () => {
    const marc = await open('marc')
    const jeanne = await open('jeanne', { year: 2019 })
    await until(() => jeanne.state)
    marc.send('ceremonyTake')
    marc.slide(3)
    await until(() => marc.state.slide === 3)
    await pause(30)
    expect(jeanne.state).toMatchObject({ year: 2019, pilot: null })
  })

  it('libère la cérémonie si personne ne remplace le pilote', async () => {
    service.stop(); server.close()
    start({ lostDelay: 20, releaseDelay: 40 })
    const marc = await open('marc')
    const jeanne = await open('jeanne')
    await until(() => marc.state && jeanne.state)
    marc.send('ceremonyTake')
    await until(() => jeanne.state?.pilot)
    marc.ws.terminate()
    await until(() => jeanne.state.lost)
    await until(() => jeanne.state.pilot === null)
  })

  describe('en direct', () => {
    const launched = async (stage = 'video') => {
      const marc = await open('marc')
      const lucie = await open('lucie')
      const jeanne = await open('jeanne')
      await until(() => marc.state && lucie.state && jeanne.state)
      marc.send('ceremonyLaunch', { skipVideo: stage === 'slides' })
      await until(() => [marc, lucie, jeanne].every(c => c.state.stage === stage))
      return { marc, lucie, jeanne }
    }

    it('ne démarre que si un admin la lance, avec un décompte puis la vidéo', async () => {
      const marc = await open('marc')
      const jeanne = await open('jeanne')
      await until(() => marc.state && jeanne.state)
      expect(jeanne.state).toMatchObject({ stage: 'waiting', quiet: false })
      jeanne.send('ceremonyLaunch')
      await pause(60)
      expect(marc.state.stage).toBe('waiting')
      marc.send('ceremonyLaunch')
      await until(() => jeanne.state.stage === 'countdown')
      expect(jeanne.state.pilot.username).toBe('Marc')
      await until(() => jeanne.state.stage === 'video')
      // Seul le pilote passe aux diapos
      jeanne.send('ceremonyStage', { stage: 'slides' })
      await pause(20)
      expect(marc.state.stage).toBe('video')
      marc.send('ceremonyStage', { stage: 'slides' })
      await until(() => jeanne.state.stage === 'slides')
    })

    it('peut être lancée sans la vidéo, mais pas à la place de celui qui anime', async () => {
      const marc = await open('marc')
      const lucie = await open('lucie')
      await until(() => marc.state && lucie.state)
      marc.send('ceremonyTake')
      await until(() => lucie.state.pilot)
      lucie.send('ceremonyLaunch')
      await pause(60)
      expect(marc.state.stage).toBe('waiting')
      marc.send('ceremonyLaunch', { skipVideo: true })
      await until(() => lucie.state.stage === 'slides')
    })

    it('indique à un retardataire où en est la vidéo', async () => {
      await launched()
      await pause(60)
      const late = await open('jeanne', { clientId: 'jeanne-page-2' })
      await until(() => late.state)
      expect(late.state.stage).toBe('video')
      expect(late.state.elapsed).toBeGreaterThanOrEqual(50)
    })

    it('coupe les micros à la demande du pilote seulement, et les rend s\'il ne répond plus', async () => {
      const { marc, lucie, jeanne } = await launched('slides')
      lucie.send('ceremonyQuiet', { quiet: true })
      await pause(20)
      expect(jeanne.state.quiet).toBe(false)
      marc.send('ceremonyQuiet', { quiet: true })
      await until(() => jeanne.state.quiet)
      marc.ws.terminate()
      await until(() => jeanne.state.lost)
      expect(jeanne.state.quiet).toBe(false)
    })

    it('rend les micros quand un autre admin prend la main', async () => {
      const { marc, lucie, jeanne } = await launched('slides')
      marc.send('ceremonyQuiet', { quiet: true })
      await until(() => jeanne.state.quiet)
      lucie.send('ceremonyTake')
      await until(() => jeanne.state.pilot.username === 'Lucie')
      expect(jeanne.state.quiet).toBe(false)
    })

    it('reste à sa diapo si le pilote part, puis repart de zéro une fois tout le monde parti', async () => {
      const { marc, lucie, jeanne } = await launched('slides')
      marc.slide(12)
      await until(() => jeanne.state.slide === 12)
      marc.send('ceremonyLeave')
      await until(() => jeanne.state.pilot === null)
      expect(jeanne.state).toMatchObject({ stage: 'slides', slide: 12 })
      lucie.send('ceremonyLeave')
      jeanne.send('ceremonyLeave')
      await pause(20)
      const back = await open('marc', { clientId: 'marc-page-2' })
      await until(() => back.state)
      expect(back.state).toMatchObject({ stage: 'waiting', slide: null, pilot: null })
    })

    it('repart de zéro quand le pilote, seul, quitte la cérémonie', async () => {
      const marc = await open('marc')
      await until(() => marc.state)
      marc.send('ceremonyLaunch', { skipVideo: true })
      await until(() => marc.state.stage === 'slides')
      marc.slide(12)
      await until(() => marc.state.slide === 12)
      marc.send('ceremonyLeave')
      await pause(20)
      const back = await open('marc', { clientId: 'marc-page-2' })
      await until(() => back.state)
      expect(back.state).toMatchObject({ stage: 'waiting', slide: null, pilot: null })
    })

    it('ne perd rien si tout le monde est coupé en même temps', async () => {
      const { marc, lucie, jeanne } = await launched('slides')
      marc.slide(12)
      await until(() => jeanne.state.slide === 12)
      for (const c of [marc, lucie, jeanne]) c.ws.terminate()
      await pause(100)
      const back = await open('marc', { clientId: 'marc-page-2' })
      await until(() => back.state?.pilot)
      expect(back.state).toMatchObject({ stage: 'slides', slide: 12, pilot: { clientId: 'marc-page-2' } })
    })

    it('oublie une cérémonie sans animateur quand le dernier spectateur ferme sa page', async () => {
      service.stop(); server.close()
      start({ emptyDelay: 20 })
      const { marc, lucie, jeanne } = await launched('slides')
      for (const c of [marc, lucie]) c.send('ceremonyLeave')
      await until(() => jeanne.state.pilot === null)
      jeanne.ws.terminate()
      await pause(80)
      const back = await open('jeanne', { clientId: 'jeanne-page-2' })
      await until(() => back.state)
      expect(back.state.stage).toBe('waiting')
    })

    it('retient la fin de la cérémonie, sauf retour à la salle d\'attente', async () => {
      const { marc, jeanne } = await launched('slides')
      expect(service.getFinishedAt(2026)).toBeNull()
      marc.send('ceremonyStage', { stage: 'finished' })
      await until(() => jeanne.state.stage === 'finished')
      expect(service.getFinishedAt(2026)).toBeGreaterThan(0)
      marc.send('ceremonyStage', { stage: 'waiting' })
      await until(() => jeanne.state.stage === 'waiting')
      expect(service.getFinishedAt(2026)).toBeNull()
    })
  })

  it('détecte un pilote muet dont la connexion n\'est pas fermée', async () => {
    USERS.muet = { id: 4, username: 'Muet', admin: true }
    service.stop(); server.close()
    start({ pingDelay: 40, lostDelay: 20 })
    const muet = await open('muet')
    const jeanne = await open('jeanne')
    await until(() => muet.state && jeanne.state)
    muet.send('ceremonyTake')
    await until(() => jeanne.state?.pilot)
    await until(() => jeanne.state.lost)
    expect(jeanne.ws.readyState).toBe(WebSocket.OPEN)
  })
})
