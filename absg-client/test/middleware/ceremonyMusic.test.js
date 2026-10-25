import { describe, it, expect } from 'vitest'
import { buildMusicSlides, layoutMosaic } from '../../src/middleware/CeremonyMusicHelper'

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
