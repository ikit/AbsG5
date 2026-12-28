// Livre de famille des badges : familles, libellés des générations, mise en forme des portraits

export const FAMILY_BOOK_FAMILIES = [
    { value: 'gueudelot', label: 'Gueudelot' },
    { value: 'guyomard', label: 'Guyomard' },
    { value: 'guibert', label: 'Guibert' }
];

const GENERATION_LABELS = [
    'Les grands-parents',
    'Les enfants et leurs conjoints',
    'Les petits-enfants',
    'Les arrière-petits-enfants'
];

/** Chiffre romain d'un entier positif (1 → I, 4 → IV, 9 → IX…) */
export function toRoman(n) {
    const num = Math.floor(Number(n));
    if (!Number.isFinite(num) || num < 1) return '';
    const table = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
        [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let rest = num;
    let result = '';
    for (const [value, letters] of table) {
        while (rest >= value) {
            result += letters;
            rest -= value;
        }
    }
    return result;
}

/** Libellé d'une génération (1 = les grands-parents… puis « Génération V ») */
export function generationLabel(index) {
    return GENERATION_LABELS[index - 1] ?? `Génération ${toRoman(index)}`;
}

/** Famille ouverte par défaut : celle de l'utilisateur si elle a un livre, sinon la première */
export function defaultFamily(rootFamily) {
    const key = (rootFamily || '').toLowerCase();
    return FAMILY_BOOK_FAMILIES.some(f => f.value === key) ? key : FAMILY_BOOK_FAMILIES[0].value;
}

/** Nom d'une famille pour l'affichage (« gueudelot » → « Gueudelot ») */
export function familyLabel(family) {
    return FAMILY_BOOK_FAMILIES.find(f => f.value === family)?.label ?? family;
}

const FAMILY_ABBREVIATIONS = { gueudelot: 'Gd', guibert: 'Gi', guyomard: 'Gy' };

/**
 * Abréviation d'une famille en deux lettres (« Gd », « Gi », « Gy ») : les trois noms commencent par « Gu »,
 * leurs premières lettres ne suffisent donc pas à les distinguer. À utiliser partout où un nom est abrégé.
 */
export function familyAbbreviation(family) {
    const key = (family || '').trim().toLowerCase();
    return FAMILY_ABBREVIATIONS[key] ?? key.charAt(0).toUpperCase() + key.charAt(1);
}

/** Années sous le portrait : « 1946 », « 1950 – 2019 », ou rien */
export function lifeYears(person) {
    if (!person?.birthYear) return person?.deathYear ? `† ${person.deathYear}` : '';
    return person.deathYear ? `${person.birthYear} – ${person.deathYear}` : `${person.birthYear}`;
}
