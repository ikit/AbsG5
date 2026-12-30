import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import CeremonyBar from '../../src/components/agpa/CeremonyBar.vue'
import CeremonyFaces from '../../src/components/agpa/CeremonyFaces.vue'
import CeremonyNetworkNotice from '../../src/components/agpa/CeremonyNetworkNotice.vue'

const person = (id, extra = {}) => ({ id, sessionId: id, userId: 1, local: false, name: 'Jeanne', video: null, audio: null, music: null, net: 'good', audioOnly: false, ...extra })
const call = (extra = {}) => ({ status: 'joined', people: [person('local', { local: true }), person('s2', { userId: 2, net: 'weak', audioOnly: true })], speaker: null, mic: false, cam: true, muted: false, net: 'good', audioOnly: false, ...extra })
const stubs = { 'v-dialog': { template: '<div><slot /></div>' }, 'v-card': { template: '<div><slot /></div>' }, 'v-card-text': { template: '<div><slot /></div>' }, 'v-table': { template: '<table><slot /></table>' }, 'v-card-title': true, 'v-card-actions': true, 'v-btn': true, 'v-spacer': true }
const render = (component, props) => mount(component, { props, global: { stubs } })

describe('visio de la cérémonie', () => {
  afterEach(() => vi.useRealTimers())

  it('propose le son seul quand la connexion est faible, et n\'insiste pas après un refus', async () => {
    vi.useFakeTimers()
    const notice = render(CeremonyNetworkNotice, { call: call() })
    expect(notice.find('button').exists()).toBe(false)
    await notice.setProps({ call: call({ net: 'weak' }) })
    const [accept, refuse] = notice.findAll('button')
    await accept.trigger('click')
    expect(notice.emitted('audio-only')).toHaveLength(1)
    await refuse.trigger('click')
    expect(notice.find('button').exists()).toBe(false)
    await vi.advanceTimersByTimeAsync(5 * 60 * 1000)
    expect(notice.find('button').exists()).toBe(true)
    await notice.setProps({ call: call({ net: 'weak', audioOnly: true }) })
    expect(notice.find('button').exists()).toBe(false)
  })

  it('montre à tous les connexions faibles et le son seul', () => {
    const faces = render(CeremonyFaces, { call: call() })
    expect(faces.findAll('[title="Connexion faible"]').length).toBeGreaterThan(0)
    expect(faces.text()).toContain('Son seul')
  })

  it('explique pourquoi les visages sont masqués, et le retour automatique', async () => {
    const faces = render(CeremonyFaces, { call: call({ audioOnly: true }) })
    expect(faces.text()).toContain('Vous êtes en son seul')
    await faces.setProps({ call: call({ status: 'lost' }), reconnecting: true })
    expect(faces.text()).toContain('Nous essayons de vous ramener')
    expect(faces.text()).toContain('Revenir dans la visio')
  })

  it('permet de remettre la vidéo, et détaille les connexions aux admins', async () => {
    const state = { pilot: null, lost: false, online: true, stage: 'slides', participants: [{ clientId: 'c2', userId: 2, username: 'Jeanne', admin: false, synced: true }] }
    const bar = render(CeremonyBar, { state, isAdmin: true, call: call({ audioOnly: true }) })
    await bar.find('[title="Remettre la vidéo"]').trigger('click')
    expect(bar.emitted('audio-only')).toEqual([[false]])
    expect(bar.text()).toContain('Connexion faible, son seul')
  })

  it('ne garde en plein écran que le bouton pour en sortir', async () => {
    const state = { pilot: { clientId: 'c1', userId: 1, username: 'Marc' }, lost: false, online: true, stage: 'slides', participants: [] }
    const bar = render(CeremonyBar, { state, isAdmin: true, isPilot: true, live: true, call: call(), big: true })
    const buttons = bar.findAll('.ceremony-live__bar button')
    expect(buttons.map(b => b.attributes('title'))).toEqual(['Quitter le plein écran'])
    await buttons[0].trigger('click')
    expect(bar.emitted('toggle-big')).toHaveLength(1)
    await bar.setProps({ big: false })
    expect(bar.findAll('.ceremony-live__bar button').length).toBeGreaterThan(3)
  })
})
