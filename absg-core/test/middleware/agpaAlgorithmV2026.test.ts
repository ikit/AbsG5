import { describe, it, expect, vi, beforeEach } from 'vitest';

// Photos de l'édition (seule requête SQL de computeScoresV2026 hors palmarès)
const photos = [
    { id: 1, categoryId: 1, userId: 10, title: 'A' },
    { id: 2, categoryId: 1, userId: 11, title: 'B' },
    { id: 3, categoryId: 1, userId: 12, title: 'C' },
    { id: 4, categoryId: 1, userId: 13, title: 'D' }
];

vi.mock('../../src/entities', () => ({
    AgpaPhoto: class {},
    AgpaVote: class {},
    AgpaAwardType: { honor: 'honor', nominated: 'nominated', bronze: 'bronze', sylver: 'sylver', gold: 'gold', diamond: 'diamond' }
}));

vi.mock('../../src/middleware/database', () => ({
    getRepository: () => ({
        query: async (sql: string) => (sql.includes('FROM agpa_photo') ? photos : [])
    })
}));

import { computeScoresV2026, scoreFromAvgRank } from '../../src/middleware/agpaAlgorithmV2026';

function vote(userId: number, photoId: number, score: number, rootFamily: string) {
    return { userId, photoId, score, rootFamily, categoryId: 1 };
}

function judge(userId: number, valid: boolean, rootFamily: string, votes: [number, number][]) {
    return { userId, valid, votes: votes.map(([photoId, score]) => vote(userId, photoId, score, rootFamily)) };
}

function buildContext(judges: any[]) {
    const ctx: any = { year: 2026, categories: { 1: { id: 1, votes: judges } }, photos: {} };
    for (const p of photos) {
        ctx.photos[p.id] = { ...p };
    }
    return ctx;
}

const validJudges = [
    judge(20, true, 'gueudelot', [[1, 2], [2, 1]]),
    judge(21, true, 'guibert', [[2, 2], [1, 1]]),
    judge(22, true, 'guyomard', [[1, 2], [3, 1]])
];

describe('computeScoresV2026', () => {
    let reference: any;

    beforeEach(async () => {
        reference = await computeScoresV2026(buildContext(validJudges));
    });

    it('ignore les votes des jurés non valides (enfant, nombre de points insuffisant)', async () => {
        const child = judge(30, false, 'gueudelot', [[4, 2], [3, 2]]);
        const tooFewPoints = judge(31, false, 'guibert', [[4, 1]]);
        const ctx = await computeScoresV2026(buildContext([...validJudges, child, tooFewPoints]));

        for (const p of photos) {
            expect(ctx.photos[p.id].scoreDetails.v2026.gueudelot).toEqual(reference.photos[p.id].scoreDetails.v2026.gueudelot);
            expect(ctx.photos[p.id].scoreDetails.v2026.guibert).toEqual(reference.photos[p.id].scoreDetails.v2026.guibert);
            expect(ctx.photos[p.id].scoreV2026).toBe(reference.photos[p.id].scoreV2026);
        }
    });

    it('compte, par famille, le même nombre de votes que les jurés valides', () => {
        const d = reference.photos[1].scoreDetails.v2026;
        expect(d.gueudelot.votes + d.guibert.votes + d.guyomard.votes).toBe(3);
        expect(d.gueudelot.points).toBe(2);
        expect(d.guibert.points).toBe(1);
        expect(d.guyomard.points).toBe(2);
    });

    it('ne compte pas les votes meilleur titre dans les points étoiles', async () => {
        const ctx = buildContext(validJudges);
        ctx.categories[-3] = { id: -3, votes: [judge(40, true, 'gueudelot', [[4, 1], [4, 1]])] };
        const res = await computeScoresV2026(ctx);
        expect(res.photos[4].scoreDetails.v2026.gueudelot.points).toBe(0);
    });
});

describe('scoreFromAvgRank', () => {
    it('applique Note = 100 × (1 - (rang moyen - 1) / (nb photos - 1))', () => {
        expect(scoreFromAvgRank(1, 10)).toBe(100);
        expect(scoreFromAvgRank(1.5, 10)).toBe(94);
        expect(scoreFromAvgRank(5, 10)).toBe(56);
        expect(scoreFromAvgRank(10, 10)).toBe(0);
        expect(scoreFromAvgRank(2, 4)).toBe(67);
    });

    it("ne donne 100 qu'à une photo classée 1re par toutes les familles", () => {
        expect(scoreFromAvgRank(4 / 3, 80)).toBe(99);
    });

    it("donne 100 dans une catégorie d'une seule photo", () => {
        expect(scoreFromAvgRank(1, 1)).toBe(100);
    });
});
