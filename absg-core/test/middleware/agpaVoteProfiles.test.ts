import { describe, it, expect } from 'vitest';
import { badgeTitle, badgeTitlesFor, collectEditionCandidates, UserData } from '../../src/middleware/agpaVoteProfilesHelper';
import { selectEditionBadges } from '../../src/middleware/agpaBadgeSelectionHelper';

describe('collectEditionCandidates puis selectEditionBadges', () => {
    // 10 participants qui votent tous pour tout le monde, avec beaucoup de points (cas des éditions récentes)
    const ids = Array.from({ length: 10 }, (_, i) => `${i + 1}`);
    const users: Record<string, UserData> = Object.fromEntries(
        ids.map((id, i) => [id, { username: `user${id}`, rootFamily: i % 2 ? 'A' : 'B', sex: i % 3 ? 'male' : 'female' }])
    );
    const votes: Array<[string, string, number, number]> = [];
    ids.forEach(from => ids.forEach(to => {
        if (from !== to) {
            // user1 reçoit le plus, puis user2...
            const weight = +to <= 3 ? 2 : 1;
            for (let k = 0; k < 6; k++) votes.push([from, to, weight, 1 + (k % 4)]);
        }
    }));
    const photoCountByUser = Object.fromEntries(ids.map(id => [id, 8]));
    const photoCountByCategory = { 1: 20, 2: 20, 3: 20, 4: 20 };
    const { candidates, linkGroups } = collectEditionCandidates(votes, users, photoCountByUser, photoCountByCategory);
    const families = Object.fromEntries(ids.map(id => [id, users[id].rootFamily]));
    const selected = selectEditionBadges(candidates, [], families, 2026, linkGroups);
    const holders = (badge: string) => Object.keys(selected).filter(id => selected[id].some(b => b.badge === badge));

    it("ne donne un badge exceptionnel qu'à une seule personne", () => {
        expect(holders('Le Phénomène')).toHaveLength(1);
        expect(holders('La Star').length).toBeLessThanOrEqual(1);
    });

    it('réserve Le Phénomène à celui qui reçoit le plus de points', () => {
        expect(['1', '2', '3']).toContain(holders('Le Phénomène')[0]);
    });

    it('donne à chacun entre 1 et 5 badges', () => {
        for (const id of ids) {
            expect(selected[id].length).toBeGreaterThanOrEqual(1);
            expect(selected[id].length).toBeLessThanOrEqual(5);
        }
    });
});

describe('badgeTitle', () => {
    it('accorde le titre au féminin pour les participantes', () => {
        expect(badgeTitle('Le Radin', 'female')).toBe('La Radine');
        expect(badgeTitle('L\'Influenceur', 'female')).toBe('L\'Influenceuse');
        expect(badgeTitle('Le Radin', 'male')).toBe('Le Radin');
        expect(badgeTitle('Le Radin')).toBe('Le Radin');
    });

    it('garde les titres identiques au féminin', () => {
        expect(badgeTitle('La Star', 'female')).toBe('La Star');
        expect(badgeTitle('Le Clan', 'female')).toBe('Le Clan');
    });
});

describe('badgeTitlesFor', () => {
    it('donne la table des titres au féminin pour les participantes', () => {
        const titles = badgeTitlesFor('female');
        expect(titles['Le Curieux']).toBe('La Curieuse');
        expect(titles['La Star']).toBeUndefined();
    });

    it('est vide pour les participants', () => {
        expect(badgeTitlesFor('male')).toEqual({});
        expect(badgeTitlesFor()).toEqual({});
    });
});
