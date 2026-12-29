const FULL_DATE = /^\d{4}\.\d{2}\.\d{2}$/;

/** Vrai si la date enregistrée est incomplète (YYYY ou YYYY.MM, autorisé par l'annuaire) */
export function isPartialBirthDate(stored) {
    return !!stored && !FULL_DATE.test(stored);
}

/** Convertit la date enregistrée (YYYY.MM.DD) au format d'un champ date (YYYY-MM-DD) */
export function toDateInput(stored) {
    return FULL_DATE.test(stored || '') ? stored.replaceAll('.', '-') : '';
}

/** Convertit la valeur d'un champ date (YYYY-MM-DD) au format enregistré (YYYY.MM.DD) */
export function fromDateInput(value) {
    return value ? value.replaceAll('-', '.') : null;
}

/**
 * Règle de validation du champ : date obligatoire, entre 1900 et aujourd'hui
 * @param {string} value la valeur du champ (YYYY-MM-DD)
 * @param {string} stored la date enregistrée (une date partielle non modifiée est acceptée)
 * @param {string} today la date du jour (YYYY-MM-DD)
 */
export function validateBirthDate(value, stored, today) {
    if (!value) return isPartialBirthDate(stored) || 'La date de naissance est obligatoire';
    if (value < '1900-01-01') return 'Date invalide';
    return value <= today || 'La date ne peut pas être dans le futur';
}
