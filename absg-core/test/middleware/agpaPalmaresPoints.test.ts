import { describe, it, expect } from 'vitest';
import { palmaresPoints, palmaresPointsSql, DIAMOND_SIX_POINTS_FROM } from '../../src/middleware/agpaPalmaresPoints';

// Barème du règlement (section III. Palmarès)
describe('palmaresPoints', () => {
    it('suit le barème du règlement', () => {
        expect(palmaresPoints('gold', 2026)).toBe(4);
        expect(palmaresPoints('sylver', 2026)).toBe(3);
        expect(palmaresPoints('bronze', 2026)).toBe(2);
        expect(palmaresPoints('nominated', 2026)).toBe(1);
        expect(palmaresPoints('honor', 2026)).toBe(0);
    });

    it('donne 6 points au diamant à partir de 2026 et 5 avant', () => {
        expect(DIAMOND_SIX_POINTS_FROM).toBe(2026);
        expect(palmaresPoints('diamond', 2025)).toBe(5);
        expect(palmaresPoints('diamond', 2026)).toBe(6);
        expect(palmaresPoints('diamond', 2030)).toBe(6);
    });

    it('ne donne rien pour une récompense inconnue', () => {
        expect(palmaresPoints('platinum', 2026)).toBe(0);
    });
});

describe('palmaresPointsSql', () => {
    it('reprend le même barème en SQL', () => {
        expect(palmaresPointsSql('a.award', 'a.year')).toBe(
            "CASE a.award WHEN 'diamond' THEN (CASE WHEN a.year >= 2026 THEN 6 ELSE 5 END) " +
            "WHEN 'gold' THEN 4 WHEN 'sylver' THEN 3 WHEN 'bronze' THEN 2 WHEN 'nominated' THEN 1 WHEN 'honor' THEN 0 ELSE 0 END"
        );
    });
});
