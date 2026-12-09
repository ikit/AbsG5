import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  buildMusicSlides, layoutMosaic, extractCuePoints, applyCuePoints, checkCuePoints, loadMusicCues, loadMusicCuesWithSource
} from '../../src/middleware/CeremonyMusicHelper'

// Découpage réduit, même schéma que ABSG_FILES/agpa/final.json
const rankSection = (rank, start, end, announceEnd, count) => {
  const step = (end - announceEnd) / count
  return {
    id: `r${rank}`, rank, start_seconds: start, end_seconds: end,
    announcement: { start_seconds: start, end_seconds: announceEnd },
    photo_count: count,
    photos: Array.from({ length: count }, (_, i) => ({
      index: i + 1, start_seconds: announceEnd + i * step, end_seconds: announceEnd + (i + 1) * step
    }))
  }
}
const cues = {
  audio_file: 'final.mp3',
  audio_duration_seconds: 239,
  beats: [18.25, 20.1, 30.0],
  sections: [
    {
      id: 'remerciements', start_seconds: 0, end_seconds: 44,
      subsections: [{ id: 'merci_collectif', start_seconds: 0, end_seconds: 18 }, { id: 'pele_mele', start_seconds: 18, end_seconds: 44 }]
    },
    rankSection(3, 44, 106, 48, 8),
    rankSection(2, 106, 171, 110, 8),
    rankSection(1, 171, 223, 177, 8),
    { id: 'conclusion', start_seconds: 223, end_seconds: 230 },
    { id: 'maintien_final', start_seconds: 230, end_seconds: 238.957 }
  ]
}

const photos = (userId, n) => Array.from({ length: n }, (_, i) => ({ filename: `${userId}-${i}.jpg`, title: `best${i + 1}` }))
const data = {
  year: 2025,
  authors: [{ userId: 1 }, { userId: 2 }, { userId: 3 }, { userId: 4 }],
  bestPhotographers: [
    { rank: 1, userId: 1, username: 'A', award: 'diamond', photos: photos(1, 10) },
    { rank: 2, userId: 2, username: 'B', award: 'gold', photos: photos(2, 4) },
    { rank: 3, userId: 3, username: 'C', award: 'sylver', photos: photos(3, 8) }
  ],
  otherParticipants: [{ userId: 4, username: 'D', photo: { filename: '4-0.jpg' } }]
}

describe('buildMusicSlides', () => {
  const { slides, endTime, audioUrl } = buildMusicSlides(cues, data)

  it('enchaîne remerciements, pêle-mêle, 3e, 2e, 1er puis podium', () => {
    const announces = slides.filter(s => s.type === 'bpAnnounce').map(s => s.rank)
    expect(slides[0].type).toBe('bpThanks')
    expect(slides[1].type).toBe('bpMosaic')
    expect(announces).toEqual([3, 2, 1])
    expect(slides[slides.length - 1].type).toBe('bpPodium')
    expect(endTime).toBe(238.957)
    expect(audioUrl).toBe('/files/agpa/final.mp3')
  })

  it('a des repères croissants calés sur le découpage', () => {
    const times = slides.map(s => s.cue)
    expect(times).toEqual([...times].sort((a, b) => a - b))
    expect(slides.find(s => s.rank === 3 && s.type === 'bpAnnounce').cue).toBe(44)
    expect(slides[slides.length - 1].cue).toBe(223)
  })

  it('montre au plus 8 photos, de la moins bonne à la meilleure', () => {
    const first = slides.filter(s => s.type === 'bpPhoto' && s.rank === 1)
    expect(first).toHaveLength(8)
    expect(first[0].title).toBe('best8')
    expect(first[7].title).toBe('best1')
  })

  it('répartit le temps de la section quand il y a moins de photos', () => {
    const second = slides.filter(s => s.type === 'bpPhoto' && s.rank === 2)
    expect(second.map(s => s.cue)).toEqual([110, 125.25, 140.5, 155.75])
  })

  it('cale les tuiles du pêle-mêle sur les temps forts', () => {
    // Tuile unique, idéalement à 18 + 0.5 * 26 * 0.85 ≈ 29.05 → pas de temps à ±0.3 s
    expect(slides[1].tiles[0].delay).toBeCloseTo(11.05, 2)
  })

  it('empile les tuiles du pêle-mêle dans leur ordre d\'apparition', () => {
    const others = Array.from({ length: 6 }, (_, i) => ({ userId: 10 + i, username: `U${i}`, photo: { filename: `${i}.jpg` } }))
    const { tiles } = buildMusicSlides(cues, { ...data, otherParticipants: others }).slides[1]
    const sorted = [...tiles].sort((a, b) => a.delay - b.delay || a.z - b.z)
    sorted.slice(1).forEach((t, i) => expect(t.z).toBeGreaterThan(sorted[i].z))
    sorted.slice(1).forEach((t, i) => expect(t.delay).toBeGreaterThanOrEqual(sorted[i].delay))
  })
})

describe('extractCuePoints / applyCuePoints', () => {
  const withTransitions = { ...cues, transitions: [{ to: 'pele_mele', at_seconds: 18 }, { to: 'r2', at_seconds: 106 }] }
  const points = extractCuePoints(withTransitions)

  it('liste les repères dans l\'ordre des slides, puis la fin', () => {
    // 2 sous-sections + 3 × (annonce + 8 photos) + conclusion + maintien + fin
    expect(points).toHaveLength(2 + 27 + 3)
    expect(points[0]).toMatchObject({ time: 0, locked: true, slide: true })
    expect(points[1]).toMatchObject({ time: 18, slide: true })
    expect(points[2]).toMatchObject({ label: '3e place – annonce', time: 44 })
    expect(points[3]).toMatchObject({ label: '3e place – photo 1', time: 48, photo: true })
    expect(points.find(p => p.label === 'Podium')).toMatchObject({ time: 223, slide: true })
    expect(points[points.length - 1]).toMatchObject({ key: 'end', time: 238.957 })
  })

  it('reproduit les mêmes repères quand rien ne change', () => {
    const out = applyCuePoints(withTransitions, points.map(p => p.time))
    expect(extractCuePoints(out).map(p => p.time)).toEqual(points.map(p => p.time))
    expect(buildMusicSlides(out, data).slides.map(s => s.cue)).toEqual(buildMusicSlides(cues, data).slides.map(s => s.cue))
  })

  it('recalcule les fins, les annonces et les transitions', () => {
    const times = points.map(p => p.time)
    times[1] = 20 // pêle-mêle
    times[3] = 50 // 1re photo du 3e
    times[11] = 107 // annonce du 2e
    const out = applyCuePoints(withTransitions, times)
    const [thanks, mosaic] = out.sections[0].subsections
    expect(thanks.end_seconds).toBe(20)
    expect(mosaic).toMatchObject({ start_seconds: 20, end_seconds: 44, start_timecode: '00:20.000' })
    expect(out.sections[1].announcement).toMatchObject({ start_seconds: 44, end_seconds: 50 })
    expect(out.sections[1].photos[7].end_seconds).toBe(107)
    expect(out.sections[1].end_seconds).toBe(107)
    expect(out.sections[2]).toMatchObject({ start_seconds: 107 })
    expect(out.sections[2].announcement.start_seconds).toBe(107)
    expect(out.transitions).toEqual([
      { to: 'pele_mele', at_seconds: 20, timecode: '00:20.000' },
      { to: 'r2', at_seconds: 107, timecode: '01:47.000' }
    ])
    // Le découpage d'origine n'est pas modifié
    expect(cues.sections[0].subsections[1].start_seconds).toBe(18)
  })

  it('signale les repères trop proches et les photos trop courtes', () => {
    const times = points.map(p => p.time)
    times[4] = times[3] + 2 // photo 1 du 3e : 2 s
    times[6] = times[5] + 0.5
    const { errors, warnings } = checkCuePoints(points, times)
    expect(errors).toEqual([6])
    expect(warnings).toEqual([3])
  })
})

describe('loadMusicCuesWithSource', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('prend le calage personnalisé, sinon automatique, sinon d\'origine', async () => {
    const available = new Set(['/files/agpa/final.synced.json', '/files/agpa/final.json'])
    vi.stubGlobal('fetch', vi.fn(async url => ({ ok: available.has(url), json: async () => ({ url }) })))
    expect((await loadMusicCuesWithSource()).source.id).toBe('synced')
    available.add('/files/agpa/final.custom.json')
    expect(await loadMusicCues()).toEqual({ url: '/files/agpa/final.custom.json' })
    available.clear()
    expect(await loadMusicCues()).toBeNull()
  })
})

describe('layoutMosaic', () => {
  it.each([1, 5, 17, 30])('place %i tuiles dans le slide, en se chevauchant un peu', (n) => {
    const tiles = layoutMosaic(n)
    expect(tiles).toHaveLength(n)
    for (const t of tiles) {
      expect(t.x).toBeGreaterThanOrEqual(0)
      expect(t.y).toBeGreaterThanOrEqual(0)
      expect(t.x + t.w).toBeLessThanOrEqual(960.001)
      expect(t.y + t.h).toBeLessThanOrEqual(700.001)
      expect(t.w / t.h).toBeGreaterThanOrEqual(1)
      expect(t.w / t.h).toBeLessThanOrEqual(1.5)
    }
  })
})
