import { describe, it, expect } from 'vitest';
import { buildFamilyBook, FamilyPersonInput, hasLeftFamily, honoraryTitleOf, normalizeId, yearOf } from '../../src/middleware/familyBookHelper';

const F = 'gueudelot';

function person(id: number, firstname: string, extra: Partial<FamilyPersonInput> = {}): FamilyPersonInput {
    return { id, firstname, lastname: 'X', rootFamily: F, fatherId: null, motherId: null, spouseId: null, dateOfBirth: null, ...extra };
}

/** Prénoms par génération puis par foyer, pour comparer lisiblement */
function names(book: ReturnType<typeof buildFamilyBook>) {
    return {
        generations: book.generations.map(g => g.households.map(h => h.members.map(m => m.firstname))),
        others: book.others.map(h => h.members.map(m => m.firstname))
    };
}

function allPlacedIds(book: ReturnType<typeof buildFamilyBook>) {
    return [...book.generations.flatMap(g => g.households), ...book.others].flatMap(h => h.members.map(m => m.id));
}

describe('familyBookHelper', () => {
    it('regroupe le couple racine et ses descendants sur 3 générations', () => {
        const persons = [
            person(1, 'Papy', { spouseId: 2, dateOfBirth: '1940.01.01' }),
            person(2, 'Mamie', { spouseId: 1, dateOfBirth: '1942.01.01' }),
            person(3, 'Fils', { fatherId: 1, motherId: 2, dateOfBirth: '1965.05.01', spouseId: 4 }),
            person(4, 'BelleFille', { rootFamily: 'guibert', dateOfBirth: '1966.01.01' }),
            person(5, 'Fille', { fatherId: 1, motherId: 2, dateOfBirth: '1963.02.01' }),
            person(6, 'PetitFils', { fatherId: 3, motherId: 4, dateOfBirth: '1995.01.01' }),
        ];
        const book = buildFamilyBook(persons, F);
        expect(names(book)).toEqual({
            generations: [
                [['Papy', 'Mamie']],
                [['Fille'], ['Fils', 'BelleFille']],
                [['PetitFils']],
            ],
            others: []
        });
        expect(book.generations.map(g => g.index)).toEqual([1, 2, 3]);
    });

    it('ne prend pas un conjoint rapporté de la famille pour une racine', () => {
        // La belle-fille porte le nom de la famille mais n'a pas de parents connus
        const persons = [
            person(1, 'Papy', { spouseId: 2, dateOfBirth: '1940' }),
            person(2, 'Mamie', { dateOfBirth: '1941' }),
            person(3, 'Fils', { fatherId: 1, motherId: 2 }),
            person(4, 'BelleFille', { spouseId: 3 }),
        ];
        expect(names(buildFamilyBook(persons, F)).generations).toEqual([
            [['Papy', 'Mamie']],
            [['Fils', 'BelleFille']],
        ]);
    });

    it('prend le co-parent pour conjoint quand le lien de conjoint manque', () => {
        // Cas réel : la mère de l'enfant est dans la famille, sans parents ni conjoint déclaré
        const persons = [
            person(1, 'Papy', { spouseId: 2, dateOfBirth: '1950' }),
            person(2, 'Mamie', { dateOfBirth: '1951' }),
            person(3, 'Fils', { fatherId: 1, motherId: 2, dateOfBirth: '1980' }),
            person(4, 'Compagne', { dateOfBirth: '1984' }),
            person(5, 'PetitFils', { fatherId: 3, motherId: 4, dateOfBirth: '2013' }),
        ];
        expect(names(buildFamilyBook(persons, F))).toEqual({
            generations: [[['Papy', 'Mamie']], [['Fils', 'Compagne']], [['PetitFils']]],
            others: []
        });
    });

    it('préfère le conjoint déclaré au co-parent d\'une première union', () => {
        const persons = [
            person(1, 'Pere', { spouseId: 3 }),
            person(2, 'ExFemme'),
            person(3, 'NouvelleFemme', { rootFamily: 'autre' }),
            person(4, 'Enfant1', { fatherId: 1, motherId: 2 }),
        ];
        // Le père reste avec la conjointe qu'il a déclarée ; l'ex-femme, de la famille, garde son propre foyer
        expect(names(buildFamilyBook(persons, F))).toEqual({
            generations: [[['ExFemme'], ['Pere', 'NouvelleFemme']], [['Enfant1']]],
            others: []
        });
    });

    it('rattache le conjoint déclaré dans un seul sens', () => {
        const persons = [person(1, 'A'), person(2, 'B', { spouseId: 1, rootFamily: 'guyomard' })];
        expect(names(buildFamilyBook(persons, F)).generations).toEqual([[['A', 'B']]]);
    });

    it('garde les enfants d\'une première union lors d\'un remariage', () => {
        const persons = [
            person(1, 'Pere', { spouseId: 3 }),
            person(2, 'ExFemme', { rootFamily: 'autre' }),
            person(3, 'NouvelleFemme', { rootFamily: 'autre' }),
            person(4, 'Enfant1', { fatherId: 1, motherId: 2, dateOfBirth: '1990' }),
            person(5, 'Enfant2', { fatherId: 1, motherId: 3, dateOfBirth: '2000' }),
            // Enfant de la nouvelle femme seule, hors famille : pas dans le livre
            person(6, 'BeauFils', { motherId: 3, rootFamily: 'autre' }),
        ];
        expect(names(buildFamilyBook(persons, F))).toEqual({
            generations: [[['Pere', 'NouvelleFemme']], [['Enfant1'], ['Enfant2']]],
            others: []
        });
    });

    it('prend les enfants de la lignée même sans rootFamily', () => {
        const persons = [person(1, 'Papy'), person(2, 'Enfant', { fatherId: 1, rootFamily: null })];
        expect(names(buildFamilyBook(persons, F)).generations).toEqual([[['Papy']], [['Enfant']]]);
    });

    it('range dans « others » un membre qu\'on ne peut pas rattacher', () => {
        // Ses parents sont dans la famille, mais forment une boucle sans racine
        const persons = [
            person(1, 'Racine'),
            person(2, 'BoucleA', { fatherId: 3 }),
            person(3, 'BoucleB', { fatherId: 2 }),
        ];
        const book = buildFamilyBook(persons, F);
        expect(names(book)).toEqual({ generations: [[['Racine']]], others: [['BoucleA'], ['BoucleB']] });
    });

    it('ne place jamais une personne deux fois, même avec des données incohérentes', () => {
        const persons = [
            person(1, 'A', { spouseId: 2 }),
            person(2, 'B', { spouseId: 3 }),
            person(3, 'C', { spouseId: 1, fatherId: 1 }),
            person(4, 'D', { fatherId: 1, motherId: 3, spouseId: 4 }),
            person(5, 'E', { fatherId: 5 }),
        ];
        const ids = allPlacedIds(buildFamilyBook(persons, F));
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids.sort()).toEqual([1, 2, 3, 4, 5]);
    });

    it('trie les foyers par naissance, les dates inconnues ou invalides en dernier', () => {
        const persons = [
            person(1, 'Papy'),
            person(2, 'Inconnu', { fatherId: 1 }),
            person(3, 'Invalide', { fatherId: 1, dateOfBirth: 'n/a' }),
            person(4, 'Cadet', { fatherId: 1, dateOfBirth: '1970.12.01' }),
            person(5, 'Aine', { fatherId: 1, dateOfBirth: '1970.03.15' }),
        ];
        expect(names(buildFamilyBook(persons, F)).generations[1]).toEqual([['Aine'], ['Cadet'], ['Inconnu'], ['Invalide']]);
    });

    it('tolère les identifiants en texte et la casse de la famille', () => {
        const persons = [
            person(1, 'Papy', { rootFamily: 'Gueudelot', spouseId: 'null' }),
            person(2, 'Fils', { fatherId: '1', motherId: 'undefined' }),
        ];
        expect(names(buildFamilyBook(persons, 'GUEUDELOT')).generations).toEqual([[['Papy']], [['Fils']]]);
    });

    it('écarte les personnes non retenues sans casser les liens entre générations', () => {
        // Les arrière-grands-parents n'ont pas de compte, la grand-tante non plus
        const persons = [
            person(1, 'Pepere', { spouseId: 2, dateOfBirth: '1903' }),
            person(2, 'Memere', { dateOfBirth: '1911' }),
            person(3, 'Papy', { fatherId: 1, motherId: 2, spouseId: 4, dateOfBirth: '1947' }),
            person(4, 'Mamie', { dateOfBirth: '1946' }),
            person(5, 'GrandTante', { fatherId: 1, motherId: 2, spouseId: 6, dateOfBirth: '1934' }),
            person(6, 'GrandOncle', { dateOfBirth: '1933' }),
            person(7, 'Fils', { fatherId: 3, motherId: 4, dateOfBirth: '1977' }),
            person(8, 'Isole', { fatherId: 99 }),
        ];
        const withAccount = new Set([3, 4, 7]);
        const book = buildFamilyBook(persons, F, p => withAccount.has(p.id));
        expect(names(book)).toEqual({
            generations: [[['Papy', 'Mamie']], [['Fils']]],
            others: []
        });
        expect(book.generations.map(g => g.index)).toEqual([1, 2]);
    });

    it('renvoie un livre vide pour une famille inconnue', () => {
        expect(buildFamilyBook([person(1, 'A')], 'letot')).toEqual({ generations: [], others: [] });
        expect(buildFamilyBook([], F)).toEqual({ generations: [], others: [] });
    });

    it('normalise les identifiants et lit les années', () => {
        expect(normalizeId('12')).toBe(12);
        expect(normalizeId('null')).toBeNull();
        expect(normalizeId(0)).toBeNull();
        expect(yearOf('1965.05.01')).toBe(1965);
        expect(yearOf('2001-02-03')).toBe(2001);
        expect(yearOf('')).toBeNull();
        expect(yearOf(null)).toBeNull();
    });
});

describe("Personnes qui ont quitté la famille", () => {
    it("écarte un compte désactivé de son vivant, pas un défunt ni un compte actif", () => {
        expect(hasLeftFamily({ isActive: false, dateOfDeath: null })).toBe(true);
        expect(hasLeftFamily({ isActive: false, dateOfDeath: '' })).toBe(true);
        expect(hasLeftFamily({ isActive: false, dateOfDeath: '2010.05.12' })).toBe(false);
        expect(hasLeftFamily({ isActive: true, dateOfDeath: null })).toBe(false);
        expect(hasLeftFamily({ isActive: null, dateOfDeath: null })).toBe(false);
    });

    it("garde l'enfant mais n'affiche plus la mère partie comme conjointe du père", () => {
        type P = FamilyPersonInput & { isActive: boolean };
        const persons: P[] = [
            { ...person(1, 'Papy', { spouseId: 2 }), isActive: true },
            { ...person(2, 'Mamie', { rootFamily: 'autre' }), isActive: true },
            { ...person(3, 'Thomas', { fatherId: 1, motherId: 2, dateOfBirth: '1980' }), isActive: true },
            { ...person(4, 'Eugenie', { rootFamily: 'guibert' }), isActive: false },
            { ...person(5, 'Arthur', { fatherId: 3, motherId: 4, dateOfBirth: '2010' }), isActive: true },
        ];
        const book = buildFamilyBook(persons, F, p => !hasLeftFamily(p));
        expect(names(book)).toEqual({
            generations: [[['Papy', 'Mamie']], [['Thomas']], [['Arthur']]],
            others: []
        });
    });
});

describe("Titres d'honneur", () => {
    it("donne à Frédo le titre « Le Chouknouf »", () => {
        expect(honoraryTitleOf(3)?.title).toBe('Le Chouknouf');
        expect(honoraryTitleOf('3')?.title).toBe('Le Chouknouf');
    });

    it("donne à Jo le titre « La Patachnée »", () => {
        expect(honoraryTitleOf(14)?.title).toBe('La Patachnée');
    });

    it("ne donne rien aux autres", () => {
        expect(honoraryTitleOf(7)).toBeNull();
        expect(honoraryTitleOf(null)).toBeNull();
    });
});
