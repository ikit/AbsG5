import { describe, it, expect } from 'vitest';
import { buildHonors, HonorsAwardRow } from '../../src/middleware/agpaHonorsHelper';

const POINTS: Record<string, number> = { diamond: 5, gold: 4, sylver: 3, bronze: 2, nominated: 1 };
const pointsOf = (award: string, year: number) => (award === 'diamond' && year >= 2026 ? 6 : POINTS[award] ?? 0);

const photo = (year: number, photoId: number, award: string, awardCategoryId = 1, extra: Partial<HonorsAwardRow> = {}): HonorsAwardRow => ({
    year,
    award,
    awardCategoryId,
    awardCategoryTitle: awardCategoryId === -3 ? 'Meilleur titre' : 'Portrait',
    photoId,
    title: `Photo ${photoId}`,
    filename: `${photoId}.jpg`,
    categoryId: 1,
    categoryTitle: 'Portrait',
    categoryColor: '#ffaa00',
    ...extra
});

describe('buildHonors', () => {
    it('trie les éditions de la plus récente à la plus ancienne', () => {
        const res = buildHonors([photo(2019, 1, 'gold'), photo(2023, 2, 'bronze'), photo(2021, 3, 'nominated')], [], [], pointsOf);
        expect(res.map(e => e.year)).toEqual([2023, 2021, 2019]);
    });

    it('regroupe les récompenses multiples d\'une même photo', () => {
        const res = buildHonors([photo(2022, 7, 'gold'), photo(2022, 7, 'gold', -3)], [], [], pointsOf);
        expect(res[0].photos).toHaveLength(1);
        expect(res[0].photos[0].awards.map(a => a.categoryId).sort()).toEqual([-3, 1]);
        expect(res[0].points).toBe(8);
        expect(res[0].medals.gold).toBe(2);
    });

    it('compte le prix du meilleur photographe dans l\'édition sans créer de photo', () => {
        const res = buildHonors([
            photo(2022, 7, 'sylver'),
            { year: 2022, award: 'diamond', awardCategoryId: -1, awardCategoryTitle: 'Meilleur photographe', photoId: null }
        ], [], [], pointsOf);
        expect(res[0].points).toBe(8);
        expect(res[0].medals.diamond).toBe(1);
        expect(res[0].photos.map(p => p.id)).toEqual([7]);
    });

    it('trie les photos par récompense puis par points', () => {
        const res = buildHonors([
            photo(2022, 1, 'nominated'),
            photo(2022, 2, 'bronze'),
            photo(2022, 3, 'bronze'),
            photo(2022, 4, 'diamond')
        ], [
            { photoId: 2, family: 'gueudelot', votes: 3, points: 4, feathers: 0 },
            { photoId: 3, family: 'gueudelot', votes: 5, points: 9, feathers: 0 }
        ], [], pointsOf);
        expect(res[0].photos.map(p => p.id)).toEqual([4, 3, 2, 1]);
    });

    it('agrège les votes par famille, les plumes et les votants', () => {
        const res = buildHonors([photo(2022, 5, 'gold')], [
            { photoId: 5, family: 'guyomard', votes: '2', points: '3', feathers: '1' },
            { photoId: 5, family: 'gueudelot', votes: '4', points: '6', feathers: '0' },
            { photoId: 5, family: null, votes: '1', points: '1', feathers: '0' }
        ], [{ photoId: 5, voters: '7' }], pointsOf);
        const p = res[0].photos[0];
        expect(p.points).toBe(10);
        expect(p.feathers).toBe(1);
        expect(p.voters).toBe(7);
        expect(p.families.map(f => f.family)).toEqual(['autre', 'gueudelot', 'guyomard']);
    });

    it("utilise les points enregistrés à l'attribution plutôt que le barème", () => {
        const res = buildHonors([
            photo(2025, 1, 'diamond', 1, { points: 5 }),
            photo(2025, 2, 'gold', 1, { points: '4' })
        ], [], [], () => 99);
        expect(res[0].points).toBe(9);
    });

    it("applique le barème de l'édition quand les points enregistrés manquent", () => {
        const res = buildHonors([
            photo(2026, 1, 'diamond', 1, { points: null }),
            photo(2025, 2, 'diamond')
        ], [], [], pointsOf);
        expect(res.find(e => e.year === 2026).points).toBe(6);
        expect(res.find(e => e.year === 2025).points).toBe(5);
    });
});
