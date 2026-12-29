import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { CeremonyNetwork } from '../../src/middleware/CeremonyNetwork'

describe('CeremonyNetwork', () => {
  let network, levels
  beforeEach(() => {
    vi.useFakeTimers()
    levels = []
    network = new CeremonyNetwork(l => levels.push(l))
  })
  afterEach(() => vi.useRealTimers())

  it('ne signale une connexion faible que si elle dure', () => {
    network.quality('bad')
    vi.advanceTimersByTime(5000)
    network.quality('good')
    vi.advanceTimersByTime(60000)
    expect(levels).toEqual([])
    network.quality('bad')
    vi.advanceTimersByTime(6000)
    expect(levels).toEqual(['weak'])
  })

  it.each(['low', 'warning'])('comprend l\'état intermédiaire « %s »', state => {
    network.quality(state)
    vi.advanceTimersByTime(6000)
    expect(levels).toEqual(['medium'])
  })

  it('détecte une connexion qui oscille entre moyenne et mauvaise', () => {
    for (const state of ['low', 'bad', 'low', 'bad']) {
      network.quality(state)
      vi.advanceTimersByTime(2000)
    }
    expect(levels).toEqual(['weak'])
  })

  it('attend une connexion stable avant de la dire rétablie', () => {
    network.quality('bad')
    vi.advanceTimersByTime(6000)
    network.quality('good')
    vi.advanceTimersByTime(20000)
    network.quality('bad')
    network.quality('good')
    vi.advanceTimersByTime(20000)
    expect(levels).toEqual(['weak'])
    vi.advanceTimersByTime(10000)
    expect(levels).toEqual(['weak', 'good'])
  })

  it('juge faible une connexion coupée deux fois en une minute', () => {
    network.connection('interrupted')
    network.connection('connected')
    vi.advanceTimersByTime(20000)
    expect(levels).toEqual([])
    network.connection('interrupted')
    expect(levels).toEqual(['weak'])
  })

  it('ignore les états inconnus, et se tait une fois arrêté', () => {
    network.quality('unknown')
    network.quality(undefined)
    vi.advanceTimersByTime(60000)
    network.quality('bad')
    network.stop()
    vi.advanceTimersByTime(60000)
    expect(levels).toEqual([])
  })
})
