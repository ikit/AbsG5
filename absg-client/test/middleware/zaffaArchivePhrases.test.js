import { describe, it, expect } from 'vitest'
import { ZAFFA_ARCHIVE_PHRASES, pickPhrase } from '@/components/agpa/zaffaArchivePhrases'

const full = {
  year: 2019,
  currentYear: 2026,
  stats: { totalPhotos: 312, totalAuthors: 24, totalVoters: 30, totalCategories: 8 },
  bestPhotographer: { username: 'Olive', points: 42 },
  bestPhoto: { title: 'Le phare', username: 'Annie' },
  bestTitle: { title: 'Mer calme', username: 'Bruno' },
  mostMedalled: { username: 'Olive', medals: 5 },
  mostDisputed: { title: 'Portrait', totalPhotos: 48 },
  leader: { username: 'Olive', points: 42 },
  runnerUp: { username: 'Annie', points: 40 },
  pointsGap: 2,
  newParticipants: ['Zoé', 'Léo'],
  myMedals: 3,
  myParticipated: true,
  topScored: { title: 'Le phare', username: 'Annie', points: 87 }
}

const phrase = (i, data) => ZAFFA_ARCHIVE_PHRASES[i - 1](data)

describe('phrases de Zaffa des archives', () => {
  it('rend les 12 modèles, avec les noms en gras', () => {
    expect(phrase(1, full)).toBe("En 2019, c'est **Olive** qui a tout raflé, avec 42 points !")
    expect(phrase(2, full)).toContain('« **Le phare** » de **Annie**')
    expect(phrase(7, full)).toBe('**Olive** en tête, **Annie** juste derrière, à 2 points près… Quel suspense !')
    expect(phrase(8, full)).toBe('Bienvenue à **Zoé** et **Léo** parmi les photographes de 2019 !')
    expect(phrase(9, full)).toBe('En 2019, vous avez remporté 3 médailles. Pas mal du tout !')
    expect(phrase(10, full)).toBeNull()
    expect(phrase(12, full)).toBe('Il y a 7 ans déjà… Retour en 2019 !')
  })

  it('écarte les modèles dont les données manquent ou dont la condition échoue', () => {
    const data = { year: 2026, currentYear: 2026, myParticipated: false, newParticipants: [] }
    expect(phrase(1, data)).toBeNull()
    expect(phrase(7, { ...full, pointsGap: 10 })).toBeNull() // > 10 % de 42
    expect(phrase(8, data)).toBeNull()
    expect(phrase(9, data)).toBeNull()
    expect(phrase(10, data)).toBe("2026… vous n'aviez pas participé. On se rattrape l'an prochain ?")
    expect(phrase(12, data)).toBeNull()
  })

  it('accorde au singulier', () => {
    expect(phrase(12, { ...full, year: 2025 })).toBe('Il y a 1 an déjà… Retour en 2025 !')
    expect(phrase(9, { ...full, myMedals: 1 })).toContain('1 médaille.')
  })

  it('ne tire jamais deux fois de suite la même phrase', () => {
    let last = null
    for (let i = 0; i < 200; i++) {
      const picked = pickPhrase(full, last)
      expect(picked).not.toBeNull()
      expect(picked.index).not.toBe(last)
      last = picked.index
    }
  })

  it('garde la seule phrase éligible, et renvoie null sans phrase', () => {
    const only = { year: 2026, currentYear: 2026, myParticipated: false }
    expect(pickPhrase(only, 9).index).toBe(9)
    expect(pickPhrase({ year: 2026, currentYear: 2026 }, null)).toBeNull()
  })
})
