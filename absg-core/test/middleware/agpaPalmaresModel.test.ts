import { describe, it, expect } from 'vitest';
import { AgpaPalmares } from '../../src/middleware/model/AgpaPalmares';

function award(year: number, award: string, points: number | null, categoryId = 1) {
    return { userId: 7, year, award, points, categoryId, catTitle: 'Portrait', order: 1 };
}

describe('AgpaPalmares', () => {
    it('additionne les points enregistrés, sans recalculer le barème', () => {
        const palmares = new AgpaPalmares(7, 2006, 2030);
        palmares.addAward(award(2020, 'diamond', 5));
        palmares.addAward(award(2026, 'diamond', 6));
        palmares.addAward(award(2026, 'gold', 4, 2));
        palmares.addAward(award(2026, 'nominated', 1, 3));
        palmares.addAward(award(2026, 'honor', 0, 4));

        expect(palmares.totalPoints).toBe(16);
        expect(palmares.awards.diamond).toBe(2);
        expect(palmares.statsByYears.find(y => y.year === 2026).stats[7]).toBe(10);
        expect(palmares.statsByYears.find(y => y.year === 2020).stats[7]).toBe(5);
    });

    it('ignore les récompenses hors de la période', () => {
        const palmares = new AgpaPalmares(7, 2024, 2026);
        palmares.addAward(award(2020, 'gold', 4));
        palmares.addAward(award(2025, 'gold', 4));
        expect(palmares.totalPoints).toBe(4);
    });

    it('compte 0 point pour une récompense sans points enregistrés', () => {
        const palmares = new AgpaPalmares(7, 2006, 2030);
        palmares.addAward(award(2026, 'gold', null));
        expect(palmares.totalPoints).toBe(0);
    });
});
