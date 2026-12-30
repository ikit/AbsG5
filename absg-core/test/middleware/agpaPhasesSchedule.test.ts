import { describe, it, expect } from 'vitest';
import { buildPhases, parisToDate, resolveSchedule, validateSchedule } from '../../src/middleware/agpaPhasesSchedule';

const schedule = {
    year: 2026,
    phase2: '2026-12-16T01:00',
    phase3: '2026-12-18T01:00',
    phase4: '2026-12-22T01:00',
    ceremony: '2026-12-24T17:30'
};
const legacy = (d1: any, d2: any, d3: any, d4: any, start: any) => [
    { key: 'agpaPhase1Duration', value: d1 },
    { key: 'agpaPhase2Duration', value: d2 },
    { key: 'agpaPhase3Duration', value: d3 },
    { key: 'agpaPhase4Duration', value: d4 },
    { key: 'agpaCeremonyStartTime', value: start }
];

describe('parisToDate', () => {
    it('convertit l\'heure de Paris en hiver, en été et autour des changements d\'heure', () => {
        expect(parisToDate('2026-12-24T17:30').toISOString()).toBe('2026-12-24T16:30:00.000Z');
        expect(parisToDate('2026-10-01T00:00').toISOString()).toBe('2026-09-30T22:00:00.000Z');
        expect(parisToDate('2026-10-25T01:00').toISOString()).toBe('2026-10-24T23:00:00.000Z');
        expect(parisToDate('2026-10-25T04:00').toISOString()).toBe('2026-10-25T03:00:00.000Z');
    });
});

describe('resolveSchedule', () => {
    it('reprend les anciennes durées, enregistrées en texte ou en nombre', () => {
        expect(resolveSchedule(legacy('76', '2', '4', 2, 63000), 2026)).toEqual(schedule);
    });

    it('utilise les dates habituelles sans réglage valide', () => {
        const usual = { ...schedule, ceremony: '2026-12-25T20:00' };
        expect(resolveSchedule([], 2026)).toEqual(usual);
        expect(resolveSchedule(legacy('abc', 2, 4, 3, 72000), 2026)).toEqual(usual);
    });

    it('préfère le calendrier enregistré aux anciennes durées', () => {
        const saved = { ...schedule, phase3: '2026-12-19T02:15' };
        expect(resolveSchedule([...legacy(10, 2, 4, 3, 0), { key: 'agpaPhasesSchedule', value: saved }], 2026)).toEqual(saved);
    });

    it('reporte le calendrier sur une nouvelle édition, cérémonie en janvier comprise', () => {
        const value = { ...schedule, ceremony: '2027-01-02T18:00' };
        const moved = resolveSchedule([{ key: 'agpaPhasesSchedule', value }], 2027);
        expect(moved).toMatchObject({ year: 2027, phase2: '2027-12-16T01:00', ceremony: '2028-01-02T18:00' });
    });
});

describe('validateSchedule', () => {
    it('accepte un calendrier cohérent', () => {
        expect(validateSchedule(schedule)).toBeNull();
        expect(validateSchedule({ ...schedule, ceremony: '2027-01-31T23:59' })).toBeNull();
    });

    it.each([
        ['absent', null],
        ['incomplet', { year: 2026 }],
        ['date inexistante', { ...schedule, phase2: '2026-11-31T01:00' }],
        ['avant le 1er octobre', { ...schedule, phase2: '2026-09-30T01:00' }],
        ['phases dans le désordre', { ...schedule, phase3: '2026-12-15T01:00' }],
        ['phases simultanées', { ...schedule, phase3: schedule.phase2 }],
        ['cérémonie en février', { ...schedule, ceremony: '2027-02-01T00:00' }]
    ])('refuse : %s', (_label, value) => {
        expect(validateSchedule(value)).toEqual(expect.any(String));
    });
});

describe('buildPhases', () => {
    it('enchaîne les 5 phases jusqu\'à fin janvier', () => {
        const phases = buildPhases({ ...schedule, ceremony: '2027-01-02T18:00' });
        expect(phases.map(p => p.id)).toEqual([1, 2, 3, 4, 5]);
        for (let i = 1; i < 5; i++) {
            expect(phases[i].startDate).toEqual(phases[i - 1].endDate);
        }
        expect(phases[3].endDate.toISOString()).toBe('2027-01-02T17:00:00.000Z');
        expect(phases[4].endDate.toISOString()).toBe('2027-01-31T22:59:59.000Z');
    });
});
