import { describe, it, expect } from 'vitest';
import { analyzeVoteProfiles, assignBadges, badgeTitle, badgeTitlesFor, UserData } from '../../src/middleware/agpaVoteProfilesHelper';

const badge = (name: string, score?: number) => ({ badge: name, score });

describe('assignBadges', () => {
    it('donne un badge exceptionnel à une seule personne : le meilleur score', () => {
        const result = assignBadges({
            a: [badge('Le Phénomène', 100), badge('L\'Équilibré')],
            b: [badge('Le Phénomène', 300), badge('L\'Équilibré')],
            c: [badge('Le Phénomène', 200), badge('L\'Équilibré')]
        });
        expect(result.b.badge).toBe('Le Phénomène');
        expect(result.a.badge).toBe('L\'Équilibré');
        expect(result.c.badge).toBe('L\'Équilibré');
        expect(result.b).not.toHaveProperty('score');
    });

    it('limite les autres badges à 3 personnes et passe au badge suivant', () => {
        const people = Object.fromEntries(
            Array.from({ length: 30 }, (_, i) => [`u${i}`, [badge('Le Modéré'), badge(`Perso ${i}`)]])
        );
        const result = assignBadges(people);
        const counts: Record<string, number> = {};
        Object.values(result).forEach(r => counts[r.badge] = (counts[r.badge] || 0) + 1);
        expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(3);
        expect(Object.keys(result)).toHaveLength(30);
    });

    it('attribue en priorité les badges les plus rares', () => {
        const result = assignBadges({
            a: [badge('Commun'), badge('Rare')],
            b: [badge('Commun')],
            c: [badge('Commun')],
            d: [badge('Commun')]
        });
        expect(result.a.badge).toBe('Rare');
    });
});

describe('analyzeVoteProfiles', () => {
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
    const profiles = analyzeVoteProfiles(votes, users, photoCountByUser, photoCountByCategory);

    it('ne donne pas le même badge photographe à tout le monde', () => {
        const badges = Object.values(profiles).map(p => p.photographerProfile?.badge).filter(Boolean);
        expect(badges.filter(b => b === 'Le Phénomène')).toHaveLength(1);
        expect(badges.filter(b => b === 'La Star').length).toBeLessThanOrEqual(1);
    });

    it('réserve Le Phénomène à celui qui reçoit le plus de points', () => {
        const phenomene = Object.entries(profiles).find(([, p]) => p.photographerProfile?.badge === 'Le Phénomène');
        expect(['1', '2', '3']).toContain(phenomene?.[0]);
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
