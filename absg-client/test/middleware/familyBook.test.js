import { describe, it, expect } from 'vitest';
import { toRoman, generationLabel, defaultFamily, familyLabel, familyAbbreviation, lifeYears } from '@/middleware/familyBook';

describe('familyBook', () => {
    it('abrège les familles sans les confondre', () => {
        expect(['gueudelot', 'Guibert', 'GUYOMARD'].map(familyAbbreviation)).toEqual(['Gd', 'Gi', 'Gy']);
        expect(familyAbbreviation('autre')).toBe('Au');
        expect(familyAbbreviation(null)).toBe('');
    });

    it('écrit les chiffres romains', () => {
        expect([1, 2, 3, 4, 5, 9, 14, 40].map(toRoman)).toEqual(['I', 'II', 'III', 'IV', 'V', 'IX', 'XIV', 'XL']);
        expect(toRoman(0)).toBe('');
        expect(toRoman('x')).toBe('');
    });

    it('nomme les générations', () => {
        expect(generationLabel(1)).toBe('Les grands-parents');
        expect(generationLabel(2)).toBe('Les enfants et leurs conjoints');
        expect(generationLabel(3)).toBe('Les petits-enfants');
        expect(generationLabel(4)).toBe('Les arrière-petits-enfants');
        expect(generationLabel(5)).toBe('Génération V');
    });

    it('ouvre la famille de l\'utilisateur, sinon la première', () => {
        expect(defaultFamily('Guibert')).toBe('guibert');
        expect(defaultFamily('letot')).toBe('gueudelot');
        expect(defaultFamily(null)).toBe('gueudelot');
        expect(familyLabel('guyomard')).toBe('Guyomard');
    });

    it('met en forme les années de vie', () => {
        expect(lifeYears({ birthYear: 1946 })).toBe('1946');
        expect(lifeYears({ birthYear: 1950, deathYear: 2019 })).toBe('1950 – 2019');
        expect(lifeYears({ deathYear: 2010 })).toBe('† 2010');
        expect(lifeYears({})).toBe('');
        expect(lifeYears(null)).toBe('');
    });
});
