import { describe, it, expect } from 'vitest';
import {
    BADGES_PER_EDITION, BadgeCandidate, HistoryEntry, selectEditionBadges
} from '../../src/middleware/agpaBadgeSelectionHelper';

const c = (badge: string, type: BadgeCandidate['type'] = 'voter', extra: Partial<BadgeCandidate> = {}): BadgeCandidate =>
    ({ badge, type, timing: 'direct', ...extra });
const names = (list: { badge: string }[] = []) => list.map(b => b.badge);
const YEAR = 2026;

/** Historique : `badge` attribué à chacune des personnes données, l'année donnée */
const given = (badge: string, year: number, ...people: Array<[string, string]>): HistoryEntry[] =>
    people.map(([userId, family]) => ({ userId, year, badge, family }));

describe('selectEditionBadges : premières fois et rareté', () => {
    it('préfère un badge jamais attribué dans le concours à un badge courant', () => {
        // Le Radin : donné 3 fois par édition, y compris à la personne elle-même
        const history = [2020, 2021, 2022, 2023].flatMap(y => given('Le Radin', y, ['a', 'A'], ['y', 'B'], ['z', 'C']));
        const candidates = { a: [c('Le Radin'), c('Le Curieux'), c('Le Pressé'), c('Le Modéré')] };
        const selected = selectEditionBadges(candidates, [...history, ...given('Le Curieux', 2024, ['x', 'B']), ...given('Le Pressé', 2024, ['x', 'B'])], { a: 'A' }, YEAR);
        expect(names(selected.a)[0]).toBe('Le Modéré');
        expect(names(selected.a).at(-1)).toBe('Le Radin');
    });

    it('préfère le premier de sa famille, puis la première fois pour la personne', () => {
        const history = [
            ...given('Le Curieux', 2024, ['x', 'B']),            // déjà eu dans une autre famille
            ...given('Le Pressé', 2024, ['y', 'A']),             // déjà eu dans sa famille
            ...given('Le Modéré', 2024, ['a', 'A'])              // déjà eu par la personne
        ];
        const selected = selectEditionBadges({ a: [c('Le Modéré'), c('Le Pressé'), c('Le Curieux')] }, history, { a: 'A' }, YEAR);
        expect(names(selected.a)).toEqual(['Le Curieux', 'Le Pressé', 'Le Modéré']);
    });

    it('fait reculer un badge déjà obtenu l\'an dernier', () => {
        const history = [...given('Le Curieux', YEAR - 1, ['a', 'A']), ...given('Le Pressé', YEAR - 3, ['a', 'A'])];
        const selected = selectEditionBadges({ a: [c('Le Curieux'), c('Le Pressé')] }, history, { a: 'A' }, YEAR);
        expect(names(selected.a)).toEqual(['Le Pressé', 'Le Curieux']);
    });

    it('favorise les badges complexes (combo, sur 3 éditions)', () => {
        const selected = selectEditionBadges(
            { a: [c('Le Curieux'), c('Le Clan', 'combo'), c('La Fusée', 'combo', { timing: 'progressive' })] }, [], { a: 'A' }, YEAR);
        expect(names(selected.a).slice(0, 2).sort()).toEqual(['La Fusée', 'Le Clan']);
    });
});

describe('selectEditionBadges : nombre de badges', () => {
    it(`garde au moins ${BADGES_PER_EDITION.min} badges quand on y a droit, et jamais plus de ${BADGES_PER_EDITION.max}`, () => {
        const many = Array.from({ length: 9 }, (_, i) => c(`Badge ${i}`));
        const selected = selectEditionBadges({ a: many, b: [c('Seul')] }, [], { a: 'A', b: 'B' }, YEAR);
        expect(selected.a.length).toBeGreaterThanOrEqual(BADGES_PER_EDITION.min);
        expect(selected.a.length).toBeLessThanOrEqual(BADGES_PER_EDITION.max);
        expect(names(selected.b)).toEqual(['Seul']);
    });

    it('ne donne le 4e badge que s\'il est remarquable', () => {
        // a a déjà eu tous ses badges ces deux dernières années : rien de remarquable au-delà du minimum
        const list = ['B1', 'B2', 'B3', 'B4', 'B5'];
        const history = list.flatMap(b => [...given(b, YEAR - 1, ['a', 'A']), ...given(b, YEAR - 2, ['a', 'A'])]);
        const selected = selectEditionBadges({ a: list.map(b => c(b)) }, history, { a: 'A' }, YEAR);
        expect(selected.a).toHaveLength(BADGES_PER_EDITION.min);
    });

    it('enregistre le score de chaque badge retenu, du plus au moins remarquable', () => {
        const selected = selectEditionBadges({ a: [c('B1'), c('B2', 'combo')] }, [], { a: 'A' }, YEAR);
        const scores = selected.a.map(b => b.selectionScore);
        expect(scores).toEqual([...scores].sort((x, y) => y - x));
        expect(selected.a[0]).not.toHaveProperty('score');
    });
});

describe('selectEditionBadges : variété et badges exceptionnels', () => {
    it('ne donne un badge exceptionnel qu\'au meilleur candidat', () => {
        const selected = selectEditionBadges({
            a: [c('Le Phénomène', 'photographer', { score: 100 }), c('Le Curieux')],
            b: [c('Le Phénomène', 'photographer', { score: 300 }), c('Le Curieux')],
            c: [c('Le Phénomène', 'photographer', { score: 200 }), c('Le Curieux')]
        }, [], { a: 'A', b: 'B', c: 'C' }, YEAR);
        expect(names(selected.b)).toContain('Le Phénomène');
        expect(names(selected.a)).not.toContain('Le Phénomène');
        expect(names(selected.c)).not.toContain('Le Phénomène');
    });

    it('varie les badges : un badge banal ne va pas à tout le monde quand il y a mieux', () => {
        const people = Object.fromEntries(Array.from({ length: 10 }, (_, i) =>
            [`u${i}`, [c('Le Radin'), c(`Perso ${i}`), c(`Autre ${i}`), c(`Encore ${i}`), c(`Dernier ${i}`), c(`Ultime ${i}`)]]));
        const history = [2022, 2023, 2024, 2025].flatMap(y => given('Le Radin', y, ['x', 'B'], ['y', 'B'], ['z', 'B']));
        const selected = selectEditionBadges(people, history, {}, YEAR);
        const radins = Object.values(selected).filter(list => names(list).includes('Le Radin')).length;
        expect(radins).toBeLessThan(10);
    });

    it('est déterministe', () => {
        const people = { a: [c('B1'), c('B2'), c('B3')], b: [c('B1'), c('B2')], d: [c('B3'), c('B4')] };
        expect(selectEditionBadges(people, [], {}, YEAR)).toEqual(selectEditionBadges(people, [], {}, YEAR));
    });
});

describe('selectEditionBadges : badges de lien', () => {
    it('donne un badge de lien aux deux conjoints, ou à aucun', () => {
        const people = {
            a: [c('L\'Inséparable', 'combo'), c('B1'), c('B2')],
            b: [c('L\'Inséparable', 'combo'), c('B3'), c('B4')]
        };
        const selected = selectEditionBadges(people, [], { a: 'A', b: 'A' }, YEAR, [{ badge: 'L\'Inséparable', members: ['a', 'b'] }]);
        expect(names(selected.a)).toContain('L\'Inséparable');
        expect(names(selected.b)).toContain('L\'Inséparable');
    });

    it('ne le donne à aucun si l\'un des deux n\'a plus de place', () => {
        const full = Array.from({ length: 5 }, (_, i) => c(`Rare ${i}`, 'combo'));
        const people = {
            a: [c('Le Patriarche', 'combo'), ...full],
            b: [c('Le Patriarche', 'combo')]
        };
        // a a déjà eu Le Patriarche les deux dernières années : ses 5 badges rares passent avant
        const history = [...given('Le Patriarche', YEAR - 1, ['a', 'A'], ['b', 'A']), ...given('Le Patriarche', YEAR - 2, ['a', 'A'], ['b', 'A'])];
        const selected = selectEditionBadges(people, history, { a: 'A', b: 'A' }, YEAR, [{ badge: 'Le Patriarche', members: ['a', 'b'] }]);
        expect(names(selected.a).includes('Le Patriarche')).toBe(names(selected.b).includes('Le Patriarche'));
    });

    it('n\'attribue pas un badge de lien hors de son groupe', () => {
        const people = { a: [c('Le Complice', 'combo')], b: [c('Le Complice', 'combo')] };
        const selected = selectEditionBadges(people, [], {}, YEAR, [{ badge: 'Le Complice', members: ['a'] }, { badge: 'Le Complice', members: ['b'] }]);
        expect(names(selected.a)).toEqual(['Le Complice']);
        expect(names(selected.b)).toEqual(['Le Complice']);
    });
});
