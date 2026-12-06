import { describe, it, expect } from 'vitest';
import { parseAge, selectChronoPhotos } from '../../src/middleware/chronoTrombi';

// Générateur pseudo-aléatoire déterministe
function seeded(seed) {
    let s = seed;
    return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

function person(name, birth, years) {
    return {
        fullname: name,
        trombis: years.map(year => ({ year, title: `${name} - ${year} - ${year - birth} ans`, thumb: `${name}_${year}.jpg` }))
    };
}

const LEVEL_1 = { photos: 10, people: 2, time: 180, minYearGap: 3 };
const LEVEL_7 = { photos: 24, people: 8, time: 120, minYearGap: 1 };

// Comme en prod : beaucoup de personnes avec 3 à 5 photos, sur des années qui se recouvrent (~50 photos)
const family = Array.from({ length: 12 }, (_, i) =>
    person(`P${i}`, 1950 + i * 5, Array.from({ length: 3 + (i % 3) }, (_, k) => 2008 + ((i + k * 3) % 16)))
);

function keysAreUnique(photos) {
    return new Set(photos.map(p => p.sortKey)).size === photos.length;
}

describe('parseAge', () => {
    it('lit l\'âge en fin de titre', () => {
        expect(parseAge('Jean Dupont - 2015 - 35 ans')).toBe(35);
    });

    it('ignore les âges en mois et les titres vides', () => {
        expect(parseAge('Bébé - 2024 - 8 mois')).toBeNull();
        expect(parseAge(undefined)).toBeNull();
    });
});

describe('selectChronoPhotos', () => {
    it('trouve une partie de niveau 1 alors que 2 personnes ne suffisent pas', () => {
        const selection = selectChronoPhotos(family, LEVEL_1, 'chrono', seeded(42));
        expect(selection).not.toBeNull();
        expect(selection.photos).toHaveLength(10);
        expect(keysAreUnique(selection.photos)).toBe(true);
        expect(selection.people).toBeGreaterThanOrEqual(2);
    });

    it('fonctionne en mode âge', () => {
        const selection = selectChronoPhotos(family, LEVEL_1, 'age', seeded(7));
        expect(selection.photos).toHaveLength(10);
        expect(selection.photos.every(p => p.sortKey === p.age)).toBe(true);
        expect(keysAreUnique(selection.photos)).toBe(true);
    });

    it('garde 2 personnes quand elles ont assez d\'années distinctes', () => {
        const persons = [
            person('A', 1980, [2000, 2002, 2004, 2006, 2008, 2010]),
            person('B', 1985, [2001, 2003, 2005, 2007, 2009, 2011])
        ];
        const selection = selectChronoPhotos(persons, { ...LEVEL_1, minYearGap: 1 }, 'chrono', seeded(3));
        expect(selection.photos).toHaveLength(10);
        expect(selection.people).toBe(2);
    });

    it('renvoie null quand toute la base ne suffit pas', () => {
        expect(selectChronoPhotos(family, { ...LEVEL_7, photos: 40 }, 'chrono', seeded(1))).toBeNull();
        expect(selectChronoPhotos([], LEVEL_1, 'chrono')).toBeNull();
    });

    it('ignore les personnes avec moins de 3 photos lisibles', () => {
        const persons = [person('A', 1980, [2000, 2001]), person('B', 1985, [2002, 2003])];
        expect(selectChronoPhotos(persons, { photos: 4, people: 2, minYearGap: 1 }, 'chrono')).toBeNull();
    });
});
