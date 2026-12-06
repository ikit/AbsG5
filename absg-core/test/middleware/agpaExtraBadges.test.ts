import { describe, it, expect } from 'vitest';
import { buildExtrasContext, photographerExtras, voterExtras, comboExtras, COUPLE_BADGE, coupleBadges, EditionExtras, LINK_BADGES } from '../../src/middleware/agpaExtraBadgesHelper';
import { analyzeVoteProfiles, assignBadges, badgeTitle, buildEditionContext, mainBadge, pickDistinctBadges, UserData, VoteData } from '../../src/middleware/agpaVoteProfilesHelper';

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

    it('ne limite pas le nombre de marathoniens', () => {
        const result = assignBadges(Object.fromEntries(
            Array.from({ length: 10 }, (_, i) => [`u${i}`, [{ badge: 'Le Semi-Marathonien' }]])
        ));
        expect(Object.values(result).every(r => r.badge === 'Le Semi-Marathonien')).toBe(true);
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

describe('mainBadge', () => {
    const profile = (badge: string) => ({ badge }) as never;

    it('préfère un badge exceptionnel au combo', () => {
        expect(mainBadge({ voterProfile: null, photographerProfile: profile('Le Phénomène'), comboProfile: profile('L\'Égoïste') })?.badge)
            .toBe('Le Phénomène');
    });

    it('préfère le badge le moins souvent attribué, et met le marathonien en dernier', () => {
        const frequency = { 'Le Radin': 30, 'Le Défricheur': 5, 'Le Marathonien': 1, 'Le Complice': 20 };
        expect(mainBadge({ voterProfile: profile('Le Défricheur'), photographerProfile: profile('Le Marathonien'), comboProfile: profile('Le Complice') }, frequency)?.badge)
            .toBe('Le Défricheur');
        expect(mainBadge({ voterProfile: profile('Le Radin'), photographerProfile: profile('Le Marathonien'), comboProfile: null }, frequency)?.badge)
            .toBe('Le Radin');
    });

    it('alterne d\'une année sur l\'autre quand le même badge revient', () => {
        const flo = { voterProfile: profile('Le Curieux'), photographerProfile: profile('Le Phénomène'), comboProfile: null };
        // Phénomène obtenu 0, 1 puis 2 années de suite juste avant : affiché, puis remplacé, puis de nouveau affiché
        expect(mainBadge(flo, {}, () => 0)?.badge).toBe('Le Phénomène');
        expect(mainBadge(flo, {}, () => 1)?.badge).toBe('Le Curieux');
        expect(mainBadge(flo, {}, () => 2)?.badge).toBe('Le Phénomène');
        // Avec un seul badge, on le garde
        expect(mainBadge({ voterProfile: null, photographerProfile: profile('Le Phénomène'), comboProfile: null }, {}, () => 1)?.badge)
            .toBe('Le Phénomène');
    });

    it('sinon garde l\'ordre combo > photographe > votant', () => {
        expect(mainBadge({ voterProfile: profile('Le Radin'), photographerProfile: profile('Le Discret'), comboProfile: null })?.badge)
            .toBe('Le Discret');
    });
});

describe("L'Inséparable, badge de couple", () => {
    const tuples = votes.map(v => [v.from, v.to, v.weight, v.categoryId, v.photoId] as [string, string, number, number, string]);

    it("revient aux deux conjoints quand chacun reçoit au moins la médiane des points", () => {
        expect([...coupleBadges(X)].sort()).toEqual(['1', '2']);
    });

    it("ne prend pas la place du badge combo : il s'ajoute", () => {
        const profiles = analyzeVoteProfiles(tuples, users, photoCountByUser, {}, extras);
        const links = (id: string) => names(profiles[id].linkProfiles ?? []);
        for (const id of ['1', '2']) {
            expect(links(id)).toContain(COUPLE_BADGE);
            expect(profiles[id].comboProfile?.badge).not.toBe(COUPLE_BADGE);
        }
        expect(links('3')).not.toContain(COUPLE_BADGE);
        expect(names(comboExtras('1', X))).not.toContain(COUPLE_BADGE);
    });

    it("revient aux deux même si un seul a déclaré l'autre comme conjoint", () => {
        const oneSided = { ...users, '2': { ...users['2'], spouse: undefined } };
        const ctx2 = buildEditionContext(votes);
        expect([...coupleBadges(buildExtrasContext(votes, oneSided, photoCountByUser, ctx2, extras))].sort()).toEqual(['1', '2']);
    });

    it("n'est donné à personne si l'un des deux n'a pas de photo", () => {
        const counts = { ...photoCountByUser, '2': 0 };
        const ctx2 = buildEditionContext(votes);
        expect(coupleBadges(buildExtrasContext(votes, users, counts, ctx2, extras)).size).toBe(0);
    });
});

describe("badges de lien : à tous ceux qui y ont droit, en plus des autres", () => {
    const tuples = votes.map(v => [v.from, v.to, v.weight, v.categoryId, v.photoId] as [string, string, number, number, string]);
    const profiles = analyzeVoteProfiles(tuples, users, photoCountByUser, {}, extras);
    const links = (id: string) => names(profiles[id].linkProfiles ?? []);

    it("donne Le Patriarche au grand-père comme à la grand-mère", () => {
        expect(links('1')).toContain('Le Patriarche');
        expect(links('2')).toContain('Le Patriarche');
    });

    it("donne Le Complice aux deux complices", () => {
        expect(links('1')).toContain('Le Complice');
        expect(links('2')).toContain('Le Complice');
    });

    it("ne met jamais un badge de lien à la place du badge combo", () => {
        for (const p of Object.values(profiles)) {
            expect(LINK_BADGES).not.toContain(p.comboProfile?.badge);
        }
    });

    it("ne limite pas le nombre de grands-parents récompensés", () => {
        // 4 couples de grands-parents, chacun avec un enfant et un petit-enfant participants
        const many: Record<string, UserData> = {};
        const counts: Record<string, number> = {};
        const manyVotes: VoteData[] = [];
        for (let i = 0; i < 4; i++) {
            const [gp, gm, child, grandchild] = [`gp${i}`, `gm${i}`, `c${i}`, `g${i}`];
            many[gp] = { username: gp, rootFamily: 'A', spouse: gm, children: [child] };
            many[gm] = { username: gm, rootFamily: 'A', spouse: gp, children: [child], sex: 'female' };
            many[child] = { username: child, rootFamily: 'A', children: [grandchild] };
            many[grandchild] = { username: grandchild, rootFamily: 'A' };
            [gp, gm, child, grandchild].forEach(u => (counts[u] = 1));
            manyVotes.push({ from: child, to: gp, weight: 1, categoryId: 1, photoId: `p${gp}` });
        }
        const result = analyzeVoteProfiles(
            manyVotes.map(v => [v.from, v.to, v.weight, v.categoryId, v.photoId] as [string, string, number, number, string]),
            many, counts, {}, { ...extras, photos: [], participationYears: {} }
        );
        const patriarchs = Object.keys(result).filter(u => names(result[u].linkProfiles ?? []).includes('Le Patriarche'));
        expect(patriarchs.sort()).toEqual(['gm0', 'gm1', 'gm2', 'gm3', 'gp0', 'gp1', 'gp2', 'gp3']);
    });
});
