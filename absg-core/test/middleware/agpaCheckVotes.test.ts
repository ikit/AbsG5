import { describe, it, expect, vi } from 'vitest';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('../../src/entities', () => ({ AgpaPhoto: class {}, AgpaVote: class {}, AgpaAwardType: {} }));
vi.mock('../../src/middleware/database', () => ({ getRepository: () => ({ query }) }));

import { p4CheckVotes } from '../../src/middleware/agpaAlgorithmV2010';

async function judgeBornOn(dateOfBirth: string | null) {
    query.mockResolvedValue([
        { userId: 1, username: 'u1', pUserId: 2, categoryId: 1, pCategoryId: 1, year: 2026, pYear: 2026, score: 2, dateOfBirth }
    ]);
    const ctx = await p4CheckVotes({ year: 2026, categories: { 1: { id: 1, totalPhotos: 4 } } });
    return ctx.categories[1].votes[0];
}

describe('p4CheckVotes - âge du juré', () => {
    it.each([null, ''])('compte les votes quand la date de naissance est inconnue (%s)', async date => {
        const judge = await judgeBornOn(date);
        expect(judge.age).toBeNull();
        expect(judge.valid).toBe(true);
    });

    it('refuse un juré de moins de 12 ans', async () => {
        const judge = await judgeBornOn('2015.01.01');
        expect(judge.age).toBe(11);
        expect(judge.errors.childError).toBe(true);
        expect(judge.valid).toBe(false);
    });

    it('accepte un juré adulte', async () => {
        const judge = await judgeBornOn('1980.05.12');
        expect(judge.age).toBe(46);
        expect(judge.valid).toBe(true);
    });
});
