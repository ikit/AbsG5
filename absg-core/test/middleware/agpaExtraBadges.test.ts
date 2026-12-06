import { describe, it, expect } from 'vitest';
import { buildExtrasContext, photographerExtras, voterExtras, comboExtras, COUPLE_BADGE, coupleBadges, EditionExtras, LINK_BADGES, linkGroups } from '../../src/middleware/agpaExtraBadgesHelper';
import { badgeTitle, buildEditionContext, collectEditionCandidates, pickDistinctBadges, UserData, VoteData } from '../../src/middleware/agpaVoteProfilesHelper';
import { selectEditionBadges } from '../../src/middleware/agpaBadgeSelectionHelper';

const names = (list: { badge: string }[]) => list.map(b => b.badge);

// Édition fictive : 1 et 2 sont en couple et grands-parents de 4 (enfant de 3), 5 vote sans photo
const users: Record<string, UserData> = {
    '1': { username: 'papy', rootFamily: 'A', spouse: '2', children: ['3'], age: 70 },
    '2': { username: 'mamie', rootFamily: 'A', spouse: '1', children: ['3'], age: 68, sex: 'female' },
    '3': { username: 'parent', rootFamily: 'A', children: ['4'], age: 40 },
    '4': { username: 'enfant', rootFamily: 'A', age: 12 },
    '5': { username: 'spectateur', rootFamily: 'B', age: 30 }
};
const photoCountByUser = { '1': 2, '2': 2, '3': 2, '4': 1 };
const extras: EditionExtras = {
    year: 2026,
    photos: [
        { id: 'p1', userId: '1', categoryId: 1, title: 'Soleil', votesTitle: 1, rank: 1, award: 'gold' },
        { id: 'p2', userId: '1', categoryId: 2, title: 'Mer', votesTitle: 0, rank: 4 },
        { id: 'p3', userId: '2', categoryId: 1, title: 'Un beau jardin', votesTitle: 0, rank: 2, award: 'sylver' },
        { id: 'p4', userId: '2', categoryId: 2, title: 'Le chat', votesTitle: 0, rank: 3 },
        { id: 'p5', userId: '3', categoryId: 1, title: 'Brume', votesTitle: 0, rank: 5 },
        { id: 'p6', userId: '3', categoryId: 1, title: 'Nuit', votesTitle: 0, rank: 6 },
        { id: 'p7', userId: '4', categoryId: 2, title: 'Mon vélo', votesTitle: 5, rank: 7 }
    ],
    // 1 participe depuis 2006 sans interruption (21 éditions), 4 participe pour la première fois
    participationYears: {
        '1': Array.from({ length: 21 }, (_, i) => 2006 + i),
        '2': [2020, 2026],
        '3': [2025, 2026],
        '4': [2026]
    },
    awards: []
};
const votes: VoteData[] = [
    { from: '5', to: '1', weight: 2, categoryId: 1, photoId: 'p1' },
    { from: '5', to: '4', weight: 1, categoryId: 2, photoId: 'p7' },
    { from: '3', to: '1', weight: 2, categoryId: 1, photoId: 'p1' },
    { from: '3', to: '2', weight: 1, categoryId: 1, photoId: 'p3' },
    { from: '1', to: '2', weight: 2, categoryId: 1, photoId: 'p3' },
    { from: '2', to: '1', weight: 2, categoryId: 2, photoId: 'p2' }
];
const ctx = buildEditionContext(votes);
const X = buildExtrasContext(votes, users, photoCountByUser, ctx, extras);

describe('badges complémentaires', () => {
    it('repère le spectateur et le défricheur', () => {
        const badges = names(voterExtras('5', X));
        expect(badges).toContain('Le Spectateur');
        expect(badges).toContain('Le Défricheur'); // seul votant de p7
    });

    it('repère le bizut, le semi-marathonien et le spécialiste', () => {
        expect(names(photographerExtras('4', X))).toContain('Le Bizut');
        expect(names(photographerExtras('1', X))).toContain('Le Semi-Marathonien');
        expect(names(photographerExtras('3', X))).toContain('Le Spécialiste');
    });

    it('repère le prodigue (absent les 2 éditions précédentes)', () => {
        expect(names(photographerExtras('2', X))).toContain('Le Prodigue');
    });

    it('repère le patriarche et les complices', () => {
        expect(names(comboExtras('1', X))).toContain('Le Patriarche');
        expect(names(comboExtras('1', X))).toContain('Le Complice');
        expect(names(comboExtras('2', X))).toContain('Le Complice');
    });

    it('accorde les nouveaux titres au féminin', () => {
        expect(badgeTitle('Le Patriarche', 'female')).toBe('La Matriarche');
        expect(badgeTitle('Le Semi-Marathonien', 'female')).toBe('La Semi-Marathonienne');
    });
});

describe('pickDistinctBadges', () => {
    const b = (badge: string) => ({ badge });

    it('évite que deux personnes affichent le même titre', () => {
        // Un couple a tous les deux « L'Inséparable » en premier choix
        const result = pickDistinctBadges({
            seb: [b('L\'Inséparable'), b('L\'Héritier'), b('L\'Iconoclaste')],
            marie: [b('L\'Inséparable'), b('La Star'), b('Le Radin')]
        });
        expect(new Set(Object.values(result).map(r => r.badge)).size).toBe(2);
    });

    it('sert d\'abord ceux qui ont le moins de choix', () => {
        const result = pickDistinctBadges({
            alice: [b('Le Patriarche'), b('Le Curieux')],
            bob: [b('Le Patriarche')]
        });
        expect(result.bob.badge).toBe('Le Patriarche');
        expect(result.alice.badge).toBe('Le Curieux');
    });

    it('garde un doublon seulement s\'il n\'y a pas d\'autre choix', () => {
        const result = pickDistinctBadges({ a: [b('Le Radin')], c: [b('Le Radin')] });
        expect(result.a.badge).toBe('Le Radin');
        expect(result.c.badge).toBe('Le Radin');
    });
});

describe("badges de lien : tout le groupe ou personne", () => {
    const tuples = votes.map(v => [v.from, v.to, v.weight, v.categoryId, v.photoId] as [string, string, number, number, string]);
    const { candidates, linkGroups: groups } = collectEditionCandidates(tuples, users, photoCountByUser, {}, extras);
    const selected = selectEditionBadges(candidates, [], { '1': 'A', '2': 'A', '3': 'A', '4': 'A', '5': 'B' }, 2026, groups);
    const has = (id: string, badge: string) => names(selected[id] ?? []).includes(badge);

    it("repère L'Inséparable quand les deux conjoints reçoivent au moins la médiane des points", () => {
        expect([...coupleBadges(X)].sort()).toEqual(['1', '2']);
    });

    it("réunit les conjoints et les complices en groupes", () => {
        expect(groups).toContainEqual({ badge: COUPLE_BADGE, members: ['1', '2'] });
        expect(groups).toContainEqual({ badge: 'Le Complice', members: ['1', '2'] });
        expect(groups).toContainEqual({ badge: 'Le Patriarche', members: ['1', '2'] });
    });

    it("attribue chaque badge de lien aux deux, ou à aucun", () => {
        for (const badge of LINK_BADGES) {
            expect(has('1', badge)).toBe(has('2', badge));
        }
    });

    it("réunit les conjoints même si un seul a déclaré l'autre", () => {
        const oneSided = { ...users, '2': { ...users['2'], spouse: undefined } };
        const X2 = buildExtrasContext(votes, oneSided, photoCountByUser, buildEditionContext(votes), extras);
        expect([...coupleBadges(X2)].sort()).toEqual(['1', '2']);
        expect(linkGroups({ 'Le Patriarche': ['1', '2'] }, X2)).toEqual([{ badge: 'Le Patriarche', members: ['1', '2'] }]);
    });

    it("n'est donné à personne si l'un des deux n'a pas de photo", () => {
        const counts = { ...photoCountByUser, '2': 0 };
        expect(coupleBadges(buildExtrasContext(votes, users, counts, buildEditionContext(votes), extras)).size).toBe(0);
    });

    it("laisse seul un grand-parent sans conjoint éligible", () => {
        expect(linkGroups({ 'Le Patriarche': ['1', '3'] }, X)).toEqual([
            { badge: 'Le Patriarche', members: ['1'] },
            { badge: 'Le Patriarche', members: ['3'] }
        ]);
    });
});
