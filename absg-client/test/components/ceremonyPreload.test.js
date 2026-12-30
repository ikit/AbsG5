import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import axios from 'axios'
import CeremonyPreload from '../../src/components/agpa/CeremonyPreload.vue'
import CeremonyWaiting from '../../src/components/agpa/CeremonyWaiting.vue'
import { preloadMedia } from '../../src/middleware/CeremonyPreload'
import { fetchCeremonyLive } from '../../src/middleware/CeremonyLive'
import { preloadCeremonyAssets } from '../../src/middleware/CeremonyAssetCache'
import { CREDITS_MUSIC_URL, INTRO_VIDEO_URL } from '../../src/middleware/CeremonySlidesHelper'

vi.mock('axios')
vi.mock('../../src/middleware/CeremonyLive', () => ({ fetchCeremonyLive: vi.fn() }))
vi.mock('../../src/middleware/CeremonyAssetCache', () => ({ CONCURRENCY: 6, preloadCeremonyAssets: vi.fn() }))
vi.mock('../../src/middleware/CeremonyMusicHelper', () => ({ loadMusicCues: async () => null, buildMusicSlides: vi.fn() }))

const data = { year: 2025, stats: { totalPhotos: [], totalAuthors: [] }, categoriesOrders: [], categories: {}, authors: [{ userId: 1 }] }
const render = async () => {
  const wrapper = mount(CeremonyPreload, { props: { year: 2025 }, global: { plugins: [createVuetify()], stubs: {} } })
  await flushPromises()
  return wrapper
}

describe('préchargement de la cérémonie', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    axios.get.mockResolvedValue({ status: 200, data })
    fetchCeremonyLive.mockResolvedValue({ live: true })
    preloadCeremonyAssets.mockResolvedValue({ failed: [] })
  })

  it('charge images, musique et vidéo d\'introduction', async () => {
    const wrapper = await render()
    const [slides, video] = preloadCeremonyAssets.mock.calls
    expect(slides[0]).toBe(2025)
    expect(slides[1]).toEqual(expect.arrayContaining(['/files/avatars/001.png', CREDITS_MUSIC_URL]))
    // La vidéo passe après, pour ne pas retarder les photos
    expect(video[1]).toEqual([INTRO_VIDEO_URL])
    expect(wrapper.text()).toContain('Tout est prêt')
  })

  it('ne charge pas la vidéo d\'une cérémonie terminée', async () => {
    fetchCeremonyLive.mockResolvedValue({ live: false })
    await render()
    expect(preloadCeremonyAssets).toHaveBeenCalledTimes(1)
    expect(preloadCeremonyAssets.mock.calls[0][1]).not.toContain(INTRO_VIDEO_URL)
  })

  it('renonce à la vidéo si la cérémonie est lancée pendant le chargement des photos', async () => {
    let waiting = true
    const onSlidesReady = vi.fn(() => { waiting = false })
    const onProgress = vi.fn()
    await preloadMedia(2025, ['/a.jpg'], { video: () => waiting, onSlidesReady, onProgress })
    expect(onSlidesReady).toHaveBeenCalledTimes(1)
    expect(preloadCeremonyAssets).toHaveBeenCalledTimes(1)
    expect(onProgress).toHaveBeenLastCalledWith({ done: 1, total: 1, failed: 0, video: false })
  })

  it('propose de réessayer après un échec', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    axios.get.mockRejectedValueOnce(new Error('réseau'))
    const wrapper = await render()
    expect(wrapper.text()).toContain('n\'ont pas pu être préchargés')
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Tout est prêt')
  })
})

describe('salle d\'attente', () => {
  it('permet de rejoindre la visio, avec ou sans caméra', async () => {
    const wrapper = mount(CeremonyWaiting, { props: { remaining: 60000, progress: { done: 0, total: 0 }, visio: true } })
    const [join, watch] = wrapper.findAll('button')
    await join.trigger('click')
    await watch.trigger('click')
    expect(wrapper.emitted('join')).toEqual([[true], [false]])
    await wrapper.setProps({ visio: false })
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
