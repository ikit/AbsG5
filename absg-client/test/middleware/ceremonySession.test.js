import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { CeremonySession } from '../../src/middleware/CeremonySession'

const receive = payload => window.dispatchEvent(new CustomEvent('ws-message', { detail: { message: 'ceremonyState', payload } }))

describe('CeremonySession', () => {
  let sent, onState, session
  beforeEach(() => {
    sent = []
    window.$socket = { readyState: WebSocket.OPEN, send: data => sent.push(JSON.parse(data)) }
    onState = vi.fn()
    session = new CeremonySession({ year: 2026, token: 'jeton', onState })
    session.start()
  })
  afterEach(() => {
    session.stop()
    delete window.$socket
  })

  it('rejoint la cérémonie, et de nouveau après une coupure', () => {
    window.dispatchEvent(new CustomEvent('ws-close'))
    expect(session.state.online).toBe(false)
    window.dispatchEvent(new CustomEvent('ws-open'))
    expect(sent.map(m => m.message)).toEqual(['ceremonyJoin', 'ceremonyJoin'])
    expect(sent[1].payload).toEqual({ year: 2026, token: 'jeton', clientId: session.clientId })
    expect(session.clientId).toMatch(/^[\w-]{8,64}$/)
  })

  it('sait si cet appareil pilote', () => {
    receive({ year: 2026, pilot: { clientId: session.clientId }, slide: 3, seq: 1 })
    expect(session.isPilot).toBe(true)
    receive({ year: 2026, pilot: { clientId: 'autre' }, slide: 3, seq: 1 })
    expect(session.isPilot).toBe(false)
    expect(onState).toHaveBeenLastCalledWith(
      expect.objectContaining({ online: true, participants: [] }),
      expect.objectContaining({ pilot: { clientId: session.clientId } })
    )
  })

  it('ignore les autres éditions et les autres messages', () => {
    receive({ year: 2025, pilot: null })
    window.dispatchEvent(new CustomEvent('ws-message', { detail: { message: 'onlineUsers' } }))
    expect(onState).not.toHaveBeenCalled()
  })

  it('confirme la diapo reçue et prévient en partant', () => {
    receive({ year: 2026, pilot: { clientId: 'autre' }, slide: 3, seq: 12 })
    session.ack()
    session.stop()
    expect(sent.slice(1)).toEqual([
      { message: 'ceremonyAck', payload: { seq: 12 } },
      { message: 'ceremonyLeave', payload: {} }
    ])
    receive({ year: 2026, pilot: null })
    expect(onState).toHaveBeenCalledTimes(1)
  })

  it('situe le début de l\'étape à l\'horloge de l\'appareil', () => {
    receive({ year: 2026, pilot: null, stage: 'video', elapsed: 4000 })
    expect(session.state.stage).toBe('video')
    expect(performance.now() - session.state.stageAt).toBeGreaterThanOrEqual(4000)
    expect(performance.now() - session.state.stageAt).toBeLessThan(4500)
  })

  it('lance la cérémonie, change d\'étape et coupe les micros', () => {
    session.launch(true)
    session.sendStage('slides')
    session.sendQuiet(true)
    expect(sent.slice(1)).toEqual([
      { message: 'ceremonyLaunch', payload: { skipVideo: true } },
      { message: 'ceremonyStage', payload: { stage: 'slides' } },
      { message: 'ceremonyQuiet', payload: { quiet: true } }
    ])
  })

  it('n\'envoie rien si la liaison est coupée', () => {
    window.$socket.readyState = WebSocket.CLOSED
    session.take()
    expect(sent).toHaveLength(1)
  })
})
