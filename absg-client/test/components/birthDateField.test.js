import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import { VForm } from 'vuetify/components'
import BirthDateField from '../../src/components/BirthDateField.vue'

const mountForm = date => mount({
  components: { BirthDateField, VForm },
  data: () => ({ date }),
  template: '<v-form ref="form"><BirthDateField v-model="date" /></v-form>'
}, { global: { plugins: [createVuetify()], stubs: {} } })

const isValid = async wrapper => (await wrapper.findComponent({ name: 'VForm' }).vm.validate()).valid

describe('BirthDateField', () => {
  it('est obligatoire et enregistre la date au format de la base', async () => {
    const wrapper = mountForm(null)
    expect(await isValid(wrapper)).toBe(false)
    expect(wrapper.text()).toContain('obligatoire')

    await wrapper.find('input').setValue('1980-05-12')
    expect(wrapper.vm.date).toBe('1980.05.12')
    expect(await isValid(wrapper)).toBe(true)

    await wrapper.find('input').setValue('')
    expect(wrapper.vm.date).toBe(null)
    expect(await isValid(wrapper)).toBe(false)
  })

  it('conserve une date partielle déjà enregistrée', async () => {
    const wrapper = mountForm('1980')
    expect(wrapper.text()).toContain('1980')
    expect(await isValid(wrapper)).toBe(true)
    expect(wrapper.vm.date).toBe('1980')
  })
})
