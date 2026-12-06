import { describe, it, expect } from 'vitest';
import { activeInPeriod, clampPeriod, holdersInPeriod, holdersPeriodBounds, slidingPeriod, splitBadgesForPeriod } from '@/middleware/badgesPeriod';

const metadata = [
    { badge: 'A', type: 'voter' },
    { badge: 'B', type: 'photographer' },
    { badge: 'C', type: 'combo' },
    { badge: 'D', type: 'combo' },
    { badge: 'E', type: 'voter' }
];

const history = {
    A: { years: [2024], everObtained: true },
    B: { years: [2015, 2019], everObtained: true },
    C: { years: [2026], everObtained: true },
    E: { years: [2018, 2025], everObtained: true }
};

describe('activeInPeriod', () => {
    it('vérifie la présence d\'une année dans la période', () => {
        expect(activeInPeriod(history.A, 2024, 2026)).toBe(true);
        expect(activeInPeriod(history.B, 2024, 2026)).toBe(false);
        expect(activeInPeriod(undefined, 2024, 2026)).toBe(false);
        expect(activeInPeriod({ years: [2025], everObtained: false }, 2024, 2026)).toBe(false);
    });
});

describe('clampPeriod', () => {
    it('garde la période entre la première et la dernière édition', () => {
        expect(clampPeriod(2030, 2013, 2026)).toBe(2026);
        expect(clampPeriod(2010, 2013, 2026)).toBe(2015);
        expect(clampPeriod(2019.6, 2013, 2026)).toBe(2020);
    });

    it('finit sur la dernière édition s\'il y en a moins de 3', () => {
        expect(clampPeriod(2010, 2025, 2026)).toBe(2026);
    });
});

describe('splitBadgesForPeriod', () => {
    it('répartit actifs, gagnés avant, après et à débloquer', () => {
        const res = splitBadgesForPeriod(history, metadata, 2024, 2026, { C: 1, A: 5, E: 3 });
        expect(res.active.map(e => e.badge.badge)).toEqual(['C', 'E', 'A']);
        expect(res.before.map(e => e.badge.badge)).toEqual(['B']);
        expect(res.locked.map(b => b.badge)).toEqual(['D']);
        expect(res.lockedByType).toEqual({ voter: 0, photographer: 0, combo: 1 });
        expect(res.earned).toBe(4);
        expect(res.total).toBe(5);
    });

    it('classe à part les badges obtenus après une période passée', () => {
        const res = splitBadgesForPeriod(history, metadata, 2016, 2018);
        expect(res.active.map(e => e.badge.badge)).toEqual(['E']);
        expect(res.before.map(e => e.badge.badge)).toEqual(['B']);
        expect(res.later.map(e => e.badge.badge).sort()).toEqual(['A', 'C']);
    });

    it('trie les gagnés avant du plus récent au plus ancien', () => {
        const res = splitBadgesForPeriod(history, metadata, 2026, 2026);
        expect(res.before.map(e => e.badge.badge)).toEqual(['E', 'A', 'B']);
    });
});

describe('galerie des badges : période glissante', () => {
    const holders = {
        Pionnier: [{ userId: 1, years: [2013, 2020, 2024] }, { userId: 2, years: [2014] }],
        Mecene: [{ userId: 3, years: [2025] }],
        Fantome: []
    };

    it('couvre les 3 éditions qui se terminent en `to`', () => {
        expect(slidingPeriod(2025)).toEqual({ from: 2023, to: 2025 });
        expect(slidingPeriod(null)).toBeNull();
    });

    it('borne le curseur de la 3e édition avec badges à la dernière', () => {
        expect(holdersPeriodBounds(holders)).toEqual({ min: 2015, max: 2025 });
        expect(holdersPeriodBounds({})).toBeNull();
        expect(holdersPeriodBounds(null)).toBeNull();
    });

    it('ne garde que les années de la période et les personnes concernées', () => {
        expect(holdersInPeriod(holders, { from: 2023, to: 2025 })).toEqual({
            Pionnier: [{ userId: 1, years: [2024] }],
            Mecene: [{ userId: 3, years: [2025] }],
            Fantome: []
        });
    });

    it('garde tout sans période', () => {
        expect(holdersInPeriod(holders, null)).toBe(holders);
    });
});
