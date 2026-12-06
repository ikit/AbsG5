import { describe, it, expect } from 'vitest';
import { groupBadgesHolders } from '../../src/middleware/agpaBadgesHoldersHelper';

describe('groupBadgesHolders', () => {
    const rows = [
        { userId: '2', year: '2016', badgeName: 'Le Sniper', username: 'Zoé', sex: 'female' },
        { userId: 1, year: 2020, badgeName: 'Le Sniper', username: 'Arthur', sex: 'male' },
        { userId: 2, year: 2019, badgeName: 'Le Sniper', username: 'Zoé', sex: 'female' },
        { userId: 2, year: 2019, badgeName: 'La Star', username: 'Zoé', sex: 'female' },
        { userId: 3, year: 2014, badgeName: 'La Star', username: 'Émile', sex: null }
    ];

    it('regroupe les années par badge et par personne', () => {
        const res = groupBadgesHolders(rows);
        expect(res.holders['Le Sniper']).toEqual([
            { userId: 1, years: [2020] },
            { userId: 2, years: [2016, 2019] }
        ]);
        expect(res.holders['La Star']).toEqual([
            { userId: 2, years: [2019] },
            { userId: 3, years: [2014] }
        ]);
    });

    it('liste les années et les personnes', () => {
        const res = groupBadgesHolders(rows);
        expect(res.years).toEqual([2014, 2016, 2019, 2020]);
        expect(res.users.map(u => u.username)).toEqual(['Arthur', 'Émile', 'Zoé']);
        expect(res.users.find(u => u.userId === 3).sex).toBeNull();
    });

    it('renvoie des listes vides sans badge', () => {
        expect(groupBadgesHolders([])).toEqual({ years: [], users: [], holders: {} });
    });
});
