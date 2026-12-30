import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  buildCeremonySlides, stableShuffle, collectCeremonyAssets, applyLocalAssets, CREDITS_MUSIC_URL, CEREMONY_BACKGROUND_URL
} from '../../src/middleware/CeremonySlidesHelper'
import { buildCustomSlides } from '../../src/middleware/CeremonyCustomSlides'
import { ceremonyAccess } from '../../src/middleware/CeremonyLive'
import { preloadCeremonyAssets, localizeCeremonyAssets } from '../../src/middleware/CeremonyAssetCache'

const photo = (userId, i, award) => ({
  year: 2025, filename: `${userId}-${i}.jpg`, title: `p${userId}-${i}`, username: `U${userId}`, userId, award
})
const data = {
  year: 2025,
  stats: { totalPhotos: [{ total: '10' }], totalAuthors: [{ total: '3' }] },
  categoriesOrders: ['1'],
  categories: {
    1: { title: 'Cat 1', nominated: [photo(1, 0, 'diamond'), photo(2, 0, 'gold'), photo(3, 0, 'bronze')] },
    '-1': { title: 'Meilleur photographe', nominated: [{ userId: 1, username: 'U1', award: 'gold' }] }
  },
  authors: [{ userId: 1 }, { userId: 2 }, { userId: 3 }]
}

describe('buildCeremonySlides', () => {
  it('construit catégories, photos, délibération et récompenses', () => {
    const { slides, credits, music } = buildCeremonySlides(data, null)
    expect(slides.map(s => s.type)).toEqual([
      'title', 'stats', 'category', 'photo', 'photo', 'photo', 'awardWaiting', 'photoAward', 'photoAward',
      'category', 'bestAuthorWaiting', 'bestAuthorAward'
    ])
    expect(credits).toHaveLength(3)
    expect(music).toBeNull()
    expect(slides.every(s => typeof s.hash === 'string')).toBe(true)
    // Les données d'origine ne sont pas modifiées
    expect(data.authors.map(a => a.userId)).toEqual([1, 2, 3])
  })
})

describe('diapos propres à une édition', () => {
  const title = { template: 'title', title: 'Bonjour' }
  const photoSlide = { template: 'photo', steps: true, question: 'Qui ?', photo: '2024/a.jpg', caption: 'A', userId: 7, cup: -3 }
  const types = extras => buildCeremonySlides(data, null, { 2025: extras }).slides.map(s => s.type)

  it('se placent avant la diapo de titre et après le palmarès', () => {
    const usual = types({})
    expect(types({ intro: [title] })).toEqual(['custom', ...usual])
    expect(types({ outro: [title] })).toEqual([...usual, 'custom'])
    expect(types({ intro: [title], outro: [title] })).toEqual(['custom', ...usual, 'custom'])
    // Une autre édition n'est pas concernée
    expect(buildCeremonySlides(data, null, { 2024: { intro: [title] } }).slides.map(s => s.type)).toEqual(usual)
  })

  it('font une diapo par étape, synchronisable et préchargée', () => {
    const built = buildCeremonySlides(data, null, { 2025: { intro: [photoSlide, { ...title }, { ...title }] } })
    const custom = built.slides.filter(s => s.type === 'custom')
    expect(custom.map(s => s.step)).toEqual([0, 1, 0, 0])
    expect(custom.map(s => s.transition)).toEqual(['fade', 'none', 'fade', 'fade'])
    expect(new Set(built.slides.map(s => s.hash)).size).toBe(built.slides.length)
    expect(collectCeremonyAssets(built)).toEqual(expect.arrayContaining([
      '/files/agpa/2024/mini/a.jpg', '/files/avatars/007.png', '/img/agpa/cupesMaxi/c-3.png'
    ]))
  })

  it('n\'ont qu\'une étape sans l\'option steps', () => {
    const items = [{ value: '1', label: 'a' }, { value: '2', label: 'b' }]
    const count = steps => buildCustomSlides(2030, 'intro', { 2030: { intro: [{ template: 'stats', items, steps }] } }).length
    expect(count(false)).toBe(1)
    expect(count(true)).toBe(2)
  })

  it('présentent la rétrospective en 2026 seulement', () => {
    const slides = buildCustomSlides(2026, 'intro')
    expect(slides[0]).toMatchObject({ template: 'title', title: 'Rétrospective' })
    expect(slides.filter(s => s.number).map(s => s.number)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1])
    expect(slides).toHaveLength(32)
    expect(buildCustomSlides(2025, 'intro')).toEqual([])
    expect(buildCustomSlides(2027, 'intro')).toEqual([])
  })
})

describe('ceremonyAccess', () => {
  it('ouvre la salle d\'attente avant l\'heure, à l\'horloge du serveur', () => {
    const live = { live: true, openAt: 1000, start: 2000, offset: 100 }
    expect([800, 900, 1899, 1900].map(now => ceremonyAccess(live, now))).toEqual(['soon', 'open', 'open', 'started'])
    expect(ceremonyAccess({ ...live, live: false }, 1900)).toBe('over')
    expect(ceremonyAccess(null, 0)).toBe('over')
  })
})

describe('ordre des diapos', () => {
  it('est le même sur tous les appareils, quel que soit l\'ordre reçu', () => {
    const other = {
      ...data,
      authors: [...data.authors].reverse(),
      categories: { ...data.categories, 1: { ...data.categories[1] } }
    }
    const a = buildCeremonySlides(data, null)
    const b = buildCeremonySlides(other, null)
    expect(b.slides.map(s => s.hash)).toEqual(a.slides.map(s => s.hash))
    expect(b.credits).toEqual(a.credits)
  })

  it('ne suit pas le classement', () => {
    const items = Array.from({ length: 20 }, (_, i) => i)
    const shuffled = stableShuffle(items, i => i)
    expect(shuffled).not.toEqual(items)
    expect([...shuffled].sort((a, b) => a - b)).toEqual(items)
  })
})

describe('collectCeremonyAssets', () => {
  it('liste tous les médias affichés, sans doublon', () => {
    const urls = collectCeremonyAssets(buildCeremonySlides(data, null))
    expect(urls).toEqual(expect.arrayContaining([
      CEREMONY_BACKGROUND_URL, CREDITS_MUSIC_URL,
      '/img/agpa/cupesMaxi/c1.png', '/img/agpa/cupesMaxi/c-1.png',
      '/files/agpa/2025/mini/1-0.jpg', '/files/agpa/2025/mini/3-0.jpg',
      '/files/avatars/001.png', '/files/avatars/003.png',
      '/img/agpa/cupes/c1-gold.png', '/img/agpa/cupes/cx1-gold.png'
    ]))
    expect(new Set(urls).size).toBe(urls.length)
  })
})

describe('applyLocalAssets', () => {
  it('remplace les url mises en cache et garde les autres', () => {
    const built = buildCeremonySlides(data, null)
    const hashes = built.slides.map(s => s.hash)
    applyLocalAssets(built, new Map([['/files/avatars/001.png', 'blob:a1'], ['/img/agpa/cupesMaxi/c1.png', 'blob:c1']]))
    expect(built.slides[2].cupUrl).toBe('blob:c1')
    expect(built.slides[9].cupUrl).toBe('/img/agpa/cupesMaxi/c-1.png')
    expect(built.credits.find(c => c.userId === 1).avatar).toBe('blob:a1')
    expect(built.slides.find(s => s.type === 'bestAuthorAward').avatar).toBe('blob:a1')
    // La signature des slides (synchronisation entre participants) ne dépend pas des url locales
    expect(built.slides.map(s => s.hash)).toEqual(hashes)
  })
})

describe('preloadCeremonyAssets', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const fakeCaches = () => {
    const stores = new Map()
    return {
      stores,
      keys: async () => [...stores.keys()],
      has: async key => stores.has(key),
      delete: async key => stores.delete(key),
      open: async key => {
        if (!stores.has(key)) stores.set(key, new Map())
        const store = stores.get(key)
        return {
          match: async url => store.get(url),
          put: async (url, response) => { store.set(url, response) }
        }
      }
    }
  }

  it('met en cache, ignore les fichiers absents et ne retélécharge pas', async () => {
    const caches = fakeCaches()
    caches.stores.set('agpa-ceremony-2024', new Map())
    vi.stubGlobal('caches', caches)
    window.caches = caches
    const fetchMock = vi.fn(async url => ({
      ok: !url.includes('missing'),
      status: url.includes('missing') ? 404 : 200,
      blob: async () => new Blob([url])
    }))
    vi.stubGlobal('fetch', fetchMock)

    const progress = []
    const urls = ['/a.png', '/b.png', '/missing.png']
    const result = await preloadCeremonyAssets(2025, urls, p => progress.push(p))
    expect(result.failed).toEqual([])
    expect(progress[progress.length - 1]).toEqual({ done: 3, total: 3, failed: 0 })
    expect(caches.stores.has('agpa-ceremony-2024')).toBe(false)
    expect([...caches.stores.get('agpa-ceremony-2025').keys()].sort()).toEqual(['/a.png', '/b.png'])

    fetchMock.mockClear()
    await preloadCeremonyAssets(2025, urls)
    expect(fetchMock).toHaveBeenCalledTimes(1) // seul le fichier absent est redemandé

    vi.stubGlobal('URL', { ...URL, createObjectURL: blob => `blob:${blob.size}` })
    const local = await localizeCeremonyAssets(2025, urls)
    expect([...local.keys()].sort()).toEqual(['/a.png', '/b.png'])
    delete window.caches
  })
})
