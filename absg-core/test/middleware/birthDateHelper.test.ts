import { describe, it, expect } from 'vitest';
import { checkBirthDate } from '../../src/middleware/birthDateHelper';

describe('checkBirthDate', () => {
    it('accepte une date complète', () => {
        expect(checkBirthDate(' 1980.02.29 ')).toBe('1980.02.29');
    });

    it.each([null, undefined, '', '  '])('refuse une date vide (%s)', value => {
        expect(() => checkBirthDate(value, '1980.01.01')).toThrow(/obligatoire/);
    });

    it.each(['1981.02.31', '2999.01.01', '1980', '1980-01-01', '0002.01.01'])('refuse %s', value => {
        expect(() => checkBirthDate(value)).toThrow(/invalide/);
    });

    it('accepte une date partielle inchangée', () => {
        expect(checkBirthDate('1980', '1980')).toBe('1980');
    });
});
