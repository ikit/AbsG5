import { describe, it, expect, vi, beforeEach } from 'vitest'

const query = vi.fn(async (_sql: string) => [])
// Les entités TypeORM ne se chargent pas sous Vitest (pas de emitDecoratorMetadata)
vi.mock('../../src/entities', () => Object.fromEntries([
  'AgpaAlgorithmVersion',
  'AgpaAward',
  'AgpaAwardType',
  'AgpaCategory',
  'AgpaCategoryVariation',
  'AgpaPhoto',
  'AgpaUserBadge',
  'AgpaVote',
  'BadgeTiming',
  'BadgeType',
  'Citation',
  'DailyGameScore',
  'EventG',
  'Forum',
  'ForumMessage',
  'ForumTopic',
  'Immt',
  'LegacyForum',
  'LegacyPosts',
  'LegacyTopics',
  'LogModule',
  'LogPassag',
  'LogSeverity',
  'LogSystem',
  'Parameter',
  'PassaG',
  'Person',
  'PersonLocation',
  'Photo',
  'PhotoAlbum',
  'Place',
  'Sex',
  'User',
  'Website'
].map(name => [name, class {}])))
vi.mock('../../src/middleware/database', () => ({ getRepository: () => ({ query }) }))
vi.mock('../../src/middleware/logger', () => ({ logger: { info: vi.fn(), warning: vi.fn(), error: vi.fn() } }))
vi.mock('../../src/wss', () => ({ wss: { on: vi.fn(), clients: new Set() } }))
vi.mock('../../src/middleware/agpaCommonHelpers', async importOriginal => ({
  ...(await importOriginal<object>()),
  getMetaData: vi.fn(async (year: number) => ({ year, categories: {} }))
}))
vi.mock('../../src/middleware/agpaAlgorithmV2010', async importOriginal => ({
  ...(await importOriginal<object>()),
  p4CheckVotes: vi.fn(async (ctx: any) => ctx),
  p4ComputeNotes: vi.fn(async (ctx: any) => ({ ...ctx, photos: { 7: { id: 7, votes: 3, score: 5, gscore: 900 } } }))
}))
vi.mock('../../src/middleware/agpaAlgorithmV2026', async importOriginal => ({
  ...(await importOriginal<object>()),
  computeScoresV2026: vi.fn(async (ctx: any) => {
    Object.assign(ctx.photos[7], { scoreV2026: 88.5, rankingV2026: 2, scoreDetails: { v2026: { avgRank: 1.5 } } })
    return ctx
  })
}))

import { agpaService, withoutScores } from '../../src/services/AgpaService'

describe('recalculateScoresV2026', () => {
  beforeEach(() => {
    agpaService.initService()
    query.mockClear()
  })

  it('n\'enregistre que les colonnes V2026 des photos, sans toucher aux AGPA ni aux badges', async () => {
    expect(await agpaService.recalculateScoresV2026(2026)).toEqual({ year: 2026, photosUpdated: 1 })
    expect(query).toHaveBeenCalledTimes(1)
    const sql = query.mock.calls[0][0]
    const columns = [...sql.split('WHERE')[0].matchAll(/(\S+) = /g)].map(m => m[1])
    expect(sql).toContain('UPDATE agpa_photo')
    expect(columns).toEqual(['"scoreV2026"', '"rankingV2026"', '"scoreDetails"'])
    expect(sql).toContain('88.5')
  })
})

describe('withoutScores', () => {
  it('retire votes, notes et classements, et garde le reste', () => {
    const photo = { id: 1, title: 'A', error: null, votes: 2, votesTitle: 1, score: 3, scoreV2010: 4, rankingV2010: 5, scoreV2026: 6, rankingV2026: 7, scoreDetails: {} }
    expect(withoutScores(photo)).toEqual({ id: 1, title: 'A', error: null })
    expect(photo.scoreV2026).toBe(6)
  })
})
