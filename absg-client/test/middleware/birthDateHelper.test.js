import { describe, it, expect } from 'vitest';
import { fromDateInput, isPartialBirthDate, toDateInput, validateBirthDate } from '../../src/middleware/birthDateHelper';

describe('birthDateHelper', () => {
    it('convertit entre le format enregistré et le champ date', () => {
        expect(toDateInput('1980.05.12')).toBe('1980-05-12');
        expect(toDateInput('1980')).toBe('');
        expect(toDateInput(null)).toBe('');
        expect(fromDateInput('1980-05-12')).toBe('1980.05.12');
        expect(fromDateInput('')).toBeNull();
    });

    it('reconnaît les dates partielles', () => {
        expect(isPartialBirthDate('1980')).toBe(true);
        expect(isPartialBirthDate('1980.05.12')).toBe(false);
        expect(isPartialBirthDate(null)).toBe(false);
    });

    it('exige une date passée, sauf date partielle déjà enregistrée', () => {
        const today = '2026-12-29';
        expect(validateBirthDate('1980-05-12', null, today)).toBe(true);
        expect(validateBirthDate('', '1980', today)).toBe(true);
        expect(validateBirthDate('', null, today)).toMatch(/obligatoire/);
        expect(validateBirthDate('2026-12-30', null, today)).toMatch(/futur/);
        expect(validateBirthDate('0002-01-01', null, today)).toBe('Date invalide');
    });
});
