import { describe, it, expect, vi, beforeEach } from 'vitest'
import { shallowMount, flushPromises } from '@vue/test-utils'
import axios from 'axios'
import MonitoringScores from '../../src/views/Agpa/Monitoring/components/MonitoringScores.vue'

vi.mock('axios')

const mountScores = () => shallowMount(MonitoringScores, {
  props: { year: 2026, steps: { categories: {}, globalRanking: [] } },
  global: {
    mocks: { $vuetify: { display: { xs: false } } },
    stubs: {
      VBtn: { template: '<button><slot /></button>' },
      VAlert: { props: ['type'], template: '<div class="alert" :data-type="type"><slot /></div>' }
    }
  }
})

describe('MonitoringScores : relance du calcul', () => {
  beforeEach(() => { axios.post = vi.fn() })

  it('recalcule l\'édition affichée puis demande le rechargement', async () => {
    axios.post.mockResolvedValue({ status: 200, data: { year: 2026, photosUpdated: 42 } })
    const wrapper = mountScores()
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(axios.post).toHaveBeenCalledWith('/api/agpa/recalculate/2026')
    expect(wrapper.emitted('refresh')).toHaveLength(1)
    expect(wrapper.find('.alert').text()).toContain('42 photos')
  })

  it('affiche l\'erreur sans recharger', async () => {
    axios.post.mockRejectedValue({ response: { data: { message: 'Accès refusé' } } })
    const wrapper = mountScores()
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('refresh')).toBeUndefined()
    expect(wrapper.find('.alert').attributes('data-type')).toBe('error')
    expect(wrapper.find('.alert').text()).toBe('Accès refusé')
  })
})
