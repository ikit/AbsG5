import { BadRequestError } from "routing-controllers";

/** Vrai si la valeur est une date réelle au format YYYY.MM.DD, entre 1900 et aujourd'hui */
export function isValidBirthDate(value: string, now: Date = new Date()): boolean {
    const match = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(value);
    if (!match) return false;
    const [year, month, day] = match.slice(1).map(Number);
    const date = new Date(year, month - 1, day);
    // Une date inexistante (31 février) est décalée par Date : on compare avec ce qui a été saisi
    return year >= 1900 && date.getMonth() === month - 1 && date.getDate() === day && date <= now;
}

/**
 * Vérifie la date de naissance (obligatoire) reçue pour un compte utilisateur et retourne la valeur à enregistrer.
 * Une valeur inchangée est toujours acceptée : l'annuaire autorise les dates partielles (YYYY ou YYYY.MM).
 * @param value la date reçue du client
 * @param current la date actuellement enregistrée
 */
export function checkBirthDate(value: unknown, current: string | null = null): string {
    const date = typeof value === "string" ? value.trim() : "";
    if (!date) {
        throw new BadRequestError("La date de naissance est obligatoire");
    }
    if (date !== current && !isValidBirthDate(date)) {
        throw new BadRequestError("La date de naissance est invalide (format attendu : AAAA.MM.JJ)");
    }
    return date;
}
