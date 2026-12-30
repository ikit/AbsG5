import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import axios from 'axios'
import store from '../../src/stores/helpers'
import Settings from '../../src/views/Admin/Settings.vue'

vi.mock('axios')
vi.mock('../../src/stores/helpers', () => ({ default: { commit: vi.fn(), dispatch: vi.fn() } }))

const settings = () => ({
  agpaPhase1Duration: '76',
  agpaSpecialEdition: { year: 2026, title: "L'eau", description: '' },
  agpaPhasesSchedule: {
    year: 2026,
    phase2: '2026-12-16T01:00',
    phase3: '2026-12-18T01:00',
    phase4: '2026-12-22T01:00',
    ceremony: '2026-12-24T17:30'
  }
})

const mountPage = async () => {
  const wrapper = mount(Settings, { global: { plugins: [createVuetify()], stubs: {} } })
  await flushPromises()
  return wrapper
}

describe('Paramètres AGPA', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    axios.get.mockResolvedValue({ status: 200, data: settings() })
    axios.post.mockImplementation((url, data) => Promise.resolve({ status: 200, data }))
  })

  it('décale les phases suivantes, enregistre et recharge les dates des AGPA', async () => {
    const wrapper = await mountPage()
    expect(wrapper.text()).toContain('jeudi 24 décembre 2026 à 17h30')

    await wrapper.findAll('input[type="date"]')[1].setValue('2026-12-19')
    expect(wrapper.text()).toContain('mercredi 16 décembre 2026 à 1h00')
    expect(wrapper.text()).toContain('vendredi 25 décembre 2026 à 17h30')

    await wrapper.findAll('input[type="time"]')[3].setValue('18:30')
    await wrapper.find('button').trigger('click')
    await flushPromises()

    const [, sent] = axios.post.mock.calls[0]
    expect(Object.keys(sent)).toEqual(['agpaSpecialEdition', 'agpaPhasesSchedule'])
    expect(sent.agpaPhasesSchedule).toEqual({
      year: 2026,
      phase2: '2026-12-16T01:00',
      phase3: '2026-12-19T01:00',
      phase4: '2026-12-23T01:00',
      ceremony: '2026-12-25T18:30'
    })
    expect(store.dispatch).toHaveBeenCalledWith('initAGPA', true)
  })

  it('bloque la sauvegarde si une phase commence avant la précédente', async () => {
    const wrapper = await mountPage()
    await wrapper.findAll('input[type="date"]')[1].setValue('2026-12-10')
    expect(wrapper.find('.step__error').text()).toContain('après la phase précédente')
    expect(wrapper.find('button').attributes('disabled')).toBeDefined()
  })
})
