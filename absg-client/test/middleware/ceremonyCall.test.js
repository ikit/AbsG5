import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { CeremonyCall, visibleFaces } from '../../src/middleware/CeremonyCall'

const on = track => ({ state: 'playable', persistentTrack: track })
const off = { state: 'off' }

describe('CeremonyCall', () => {
  let daily, handlers, people, options, state, messages, losses, call, createCallObject
  const access = { url: 'https://x.daily.co/agpa-2026', token: 'jeton', names: { 2: 'Jeanne' } }
  const emit = (event, e) => (handlers[event] ?? []).forEach(fn => fn(e))
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    handlers = {}
    messages = []
    losses = []
    people = { local: { local: true, session_id: 's1', user_id: '1', tracks: { video: on('cam'), audio: off } } }
    daily = {
      on: (event, fn) => { (handlers[event] ??= []).push(fn) },
      join: vi.fn(async () => {}), destroy: vi.fn(async () => {}), participants: () => people,
      setLocalAudio: vi.fn(), setLocalVideo: vi.fn(), setUserData: vi.fn(async () => {}),
      setSubscribeToTracksAutomatically: vi.fn(), updateParticipants: vi.fn(),
      startCustomTrack: vi.fn(async () => 'music'), stopCustomTrack: vi.fn(async () => 'music')
    }
    createCallObject = vi.fn(o => { options = o; return daily })
    call = new CeremonyCall({
      onChange: s => { state = s },
      onDeviceError: m => messages.push(m),
      onLost: cause => losses.push(cause),
      loadDaily: async () => ({ default: { createCallObject } })
    })
  })
  afterEach(() => vi.useRealTimers())

  it('entre avec la caméra demandée et le micro coupé', async () => {
    expect(await call.join(access, true)).toBe(true)
    expect(options).toMatchObject({ startVideoOff: false, startAudioOff: true })
    expect(daily.join).toHaveBeenCalledWith({ url: access.url, token: 'jeton' })
    expect(state).toMatchObject({ status: 'joined', mic: false, cam: true })
    expect(await call.join(access, false)).toBe(true)
    expect(options.startVideoOff).toBe(true)
  })

  it('retrouve les noms à partir des identifiants, et les pistes à jouer', async () => {
    await call.join(access, true)
    people.s2 = { session_id: 's2', user_id: '2', tracks: { video: off, audio: on('voix'), music: on('morceau') } }
    people.s3 = { session_id: 's3', user_id: '99', tracks: {} }
    emit('participant-joined')
    expect(state.people).toEqual([
      expect.objectContaining({ id: 'local', name: 'Vous', video: 'cam', audio: null }),
      expect.objectContaining({ id: 's2', userId: 2, name: 'Jeanne', video: null, audio: 'voix', music: 'morceau' }),
      expect.objectContaining({ name: 'Invité' })
    ])
  })

  it('coupe le micro pendant la musique, puis le rend comme il était', async () => {
    await call.join(access, true)
    call.setMic(true)
    call.setMuted(true)
    expect(state).toMatchObject({ mic: false, muted: true })
    expect(daily.setLocalAudio).toHaveBeenLastCalledWith(false)
    call.setMuted(false)
    expect(daily.setLocalAudio).toHaveBeenLastCalledWith(true)
    call.setMic(false)
    call.setMuted(true)
    call.setMuted(false)
    expect(daily.setLocalAudio).toHaveBeenLastCalledWith(false)
  })

  it('diffuse la musique, même demandée avant d\'être connecté, et une seule fois', async () => {
    await call.shareMusic('piste')
    expect(daily.startCustomTrack).not.toHaveBeenCalled()
    await call.join(access, true)
    await call.shareMusic('piste')
    expect(daily.startCustomTrack).toHaveBeenCalledTimes(1)
    expect(daily.startCustomTrack).toHaveBeenCalledWith(expect.objectContaining({ track: 'piste', trackName: 'music', mode: 'music' }))
    await call.shareMusic(null)
    expect(daily.stopCustomTrack).toHaveBeenCalledWith('music')
  })

  it('reste dans la visio si la caméra est bloquée', async () => {
    await call.join(access, true)
    emit('camera-error', { error: { type: 'permissions', blockedMedia: ['video'] } })
    expect(state).toMatchObject({ status: 'joined', cam: false })
    expect(messages[0]).toContain('bloque')
  })

  it('signale une coupure, et libère la caméra', async () => {
    await call.join(access, true)
    emit('error', { errorMsg: 'x' })
    emit('left-meeting')
    expect(state.status).toBe('lost')
    expect(daily.destroy).toHaveBeenCalledTimes(1)
  })

  it('signale une connexion impossible', async () => {
    daily.join.mockRejectedValue(new Error('refus'))
    expect(await call.join(access, true)).toBe(false)
    expect(state.status).toBe('lost')
  })

  it('ne se connecte pas si on part pendant le chargement', async () => {
    const joining = call.join(access, true)
    call.leave()
    expect(await joining).toBe(false)
    expect(daily.join).not.toHaveBeenCalled()
    expect(state.status).toBe('idle')
  })

  it('attend la fermeture de l\'ancienne visio avant d\'en ouvrir une autre', async () => {
    let closed
    daily.destroy.mockReturnValue(new Promise(resolve => { closed = resolve }))
    await call.join(access, true)
    call.leave()
    const joining = call.join(access, true)
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(createCallObject).toHaveBeenCalledTimes(1)
    closed()
    expect(await joining).toBe(true)
    expect(createCallObject).toHaveBeenCalledTimes(2)
    expect(options.allowMultipleCallInstances).toBe(false)
  })

  it('n\'attend pas indéfiniment la fermeture de l\'ancienne visio', async () => {
    vi.useFakeTimers()
    let closed
    daily.destroy.mockReturnValue(new Promise(resolve => { closed = resolve }))
    await call.join(access, true)
    call.leave()
    const joining = call.join(access, true)
    await vi.advanceTimersByTimeAsync(3000)
    expect(await joining).toBe(true)
    expect(options.allowMultipleCallInstances).toBe(true)
    closed()
    await vi.advanceTimersByTimeAsync(0)
  })

  it('renonce si la visio ne répond pas en 30 s', async () => {
    vi.useFakeTimers()
    daily.join.mockReturnValue(new Promise(() => {}))
    call.join(access, true)
    await vi.advanceTimersByTimeAsync(30000)
    expect(state.status).toBe('lost')
    expect(losses).toEqual(['timeout'])
  })

  it('donne la cause d\'une coupure, mais pas d\'un départ volontaire', async () => {
    await call.join(access, true)
    emit('error', { error: { type: 'connection-error' } })
    expect(losses).toEqual(['connection-error'])
    await call.join(access, true)
    call.leave()
    expect(losses).toHaveLength(1)
  })

  describe('son seul', () => {
    const soundOnly = { setSubscribedTracks: { audio: true, video: false, screenVideo: false, screenAudio: false, custom: true } }
    beforeEach(() => { people.s2 = { session_id: 's2', user_id: '2', tracks: {} } })

    it('coupe toutes les vidéos en gardant les voix et la musique, puis rend la caméra', async () => {
      await call.join(access, true)
      call.setAudioOnly(true)
      expect(state).toMatchObject({ audioOnly: true, cam: false })
      expect(daily.setLocalVideo).toHaveBeenLastCalledWith(false)
      expect(daily.updateParticipants).toHaveBeenLastCalledWith({ s2: soundOnly })
      // Daily refuse les réglages par personne tant que l'abonnement est automatique
      expect(daily.setSubscribeToTracksAutomatically.mock.invocationCallOrder[0]).toBeLessThan(daily.updateParticipants.mock.invocationCallOrder[0])

      call.setAudioOnly(false)
      expect(state).toMatchObject({ audioOnly: false, cam: true })
      expect(daily.setLocalVideo).toHaveBeenLastCalledWith(true)
      expect(daily.updateParticipants.mock.lastCall[0].s2.setSubscribedTracks.video).toBe(true)
      expect(daily.setSubscribeToTracksAutomatically).toHaveBeenLastCalledWith(true)
      expect(daily.updateParticipants.mock.invocationCallOrder[1]).toBeLessThan(daily.setSubscribeToTracksAutomatically.mock.invocationCallOrder[1])
    })

    it('ne rallume pas une caméra qui était coupée', async () => {
      await call.join(access, false)
      call.setAudioOnly(true)
      call.setAudioOnly(false)
      expect(state.cam).toBe(false)
    })

    it('reçoit le son de ceux qui arrivent ensuite', async () => {
      await call.join(access, true)
      emit('participant-joined', { participant: { session_id: 's3' } })
      expect(daily.updateParticipants).not.toHaveBeenCalled()
      call.setAudioOnly(true)
      emit('participant-joined', { participant: { session_id: 's3' } })
      expect(daily.updateParticipants).toHaveBeenLastCalledWith({ s3: soundOnly })
    })

    it('se conserve en revenant après une coupure', async () => {
      await call.join(access, true, true)
      expect(options).toMatchObject({ startVideoOff: true, subscribeToTracksAutomatically: false })
      expect(daily.updateParticipants).toHaveBeenCalledWith({ s2: soundOnly })
      call.setAudioOnly(false)
      expect(state.cam).toBe(true)
    })
  })

  it('partage la qualité de la connexion, seulement quand elle change', async () => {
    vi.useFakeTimers()
    people.s2 = { session_id: 's2', user_id: '2', tracks: {}, userData: { net: 'weak', audioOnly: true } }
    people.s3 = { session_id: 's3', user_id: '3', tracks: {} }
    await call.join(access, true)
    expect(daily.setUserData.mock.calls).toEqual([[{ net: 'good', audioOnly: false }]])
    expect(state.people.slice(1)).toEqual([
      expect.objectContaining({ net: 'weak', audioOnly: true }), expect.objectContaining({ net: 'good', audioOnly: false })
    ])
    emit('network-quality-change', { networkState: 'bad' })
    vi.advanceTimersByTime(6000)
    expect(state.net).toBe('weak')
    expect(daily.setUserData).toHaveBeenCalledTimes(2)
    expect(daily.setUserData).toHaveBeenLastCalledWith({ net: 'weak', audioOnly: false })
  })
})

describe('visibleFaces', () => {
  const p = (id, userId, extra = {}) => ({ id, userId, video: 'v', ...extra })
  const all = [p('local', 1, { local: true }), p('a', 2), p('b', 3, { video: null }), p('c', 4), p('d', 5), p('e', 6)]
  const ids = (...args) => visibleFaces(...args).map(x => x.id)

  it('met l\'animateur en premier et soi-même en dernier', () => {
    expect(ids(all, 5, [], 4)).toEqual(['d', 'a', 'c', 'local'])
  })
  it('montre les derniers à avoir parlé, même sans caméra', () => {
    expect(ids(all, 5, ['b', 'e'], 4)).toEqual(['d', 'b', 'e', 'local'])
  })
  it('gère l\'animateur absent, ou soi-même', () => {
    expect(ids(all, 99, [], 3)).toEqual(['a', 'c', 'local'])
    expect(ids(all, 1, [], 3)).toEqual(['a', 'c', 'local'])
    expect(ids([all[0]], null, [], 4)).toEqual(['local'])
  })
})
