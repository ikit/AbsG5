import { describe, it, expect, vi } from 'vitest';

vi.mock('../../src/entities', () => ({
    AgpaPhoto: class {},
    AgpaVote: class {},
    AgpaAwardType: { honor: 'honor', nominated: 'nominated', bronze: 'bronze', sylver: 'sylver', gold: 'gold', diamond: 'diamond' }
}));

// Ni date de naissance ni palmarès antérieur : les requêtes SQL ne renvoient rien
vi.mock('../../src/middleware/database', () => ({
    getRepository: () => ({ query: async () => [] })
}));

import { p4AgpaAttribution } from '../../src/middleware/agpaAlgorithmV2010';

function buildContext(photos: { id: number; categoryId: number; userId: number; gscore: number }[]) {
    const ctx: any = { year: 2020, categories: { 1: { id: 1 }, 2: { id: 2 } }, photos: {} };
    for (const p of photos) {
        ctx.photos[p.id] = { ...p, title: '', year: 2020, username: `u${p.userId}`, votesTitle: 0, awards: null };
    }
    ctx.photosOrder = photos.slice().sort((a, b) => b.gscore - a.gscore).map(p => p.id);
    return ctx;
}

describe('p4AgpaAttribution - meilleur photographe', () => {
    it('additionne les meilleures photos de chacun, pas les premières par id', async () => {
        // 2 catégories : chaque participant est classé sur ses 2 meilleures photos.
        // Le participant 10 a ses deux plus faibles photos en premier (ids 1 et 2) et sa meilleure en dernier.
        const ctx = buildContext([
            { id: 1, categoryId: 1, userId: 10, gscore: 10 },
            { id: 2, categoryId: 2, userId: 10, gscore: 10 },
            { id: 3, categoryId: 1, userId: 11, gscore: 500 },
            { id: 4, categoryId: 2, userId: 11, gscore: 300 },
            { id: 5, categoryId: 1, userId: 12, gscore: 100 },
            { id: 6, categoryId: 2, userId: 12, gscore: 100 },
            { id: 7, categoryId: 1, userId: 10, gscore: 900 }
        ]);

        const res = await p4AgpaAttribution(ctx);

        expect(res.users[10].scoreOf8).toBe(910);
        expect(res.users[11].scoreOf8).toBe(800);
        expect(res.users[10].lower).toBe(10);
        expect(res.usersOrder).toEqual([10, 11, 12]);
        expect(res.users[10].award).toBe('gold');
        expect(res.users[11].award).toBe('sylver');
        expect(res.users[12].award).toBe('bronze');
    });
});
