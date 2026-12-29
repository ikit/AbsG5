import { BadRequestError, ForbiddenError } from "routing-controllers";

/**
 * Rubrique en cours de validation : seuls ces utilisateurs y ont accès, et rien n'est notifié à la famille.
 * TODO : mettre à null pour ouvrir à tous (et retirer userIds dans navigation.js côté client)
 */
export const LANSLEVILLARD_PREVIEW_USERS: number[] | null = [2];

/** Refuse l'accès aux utilisateurs qui ne participent pas à la validation */
export function checkPreviewAccess(user: { id: number }, allowed: number[] | null = LANSLEVILLARD_PREVIEW_USERS) {
    if (allowed && !allowed.includes(user?.id)) {
        throw new ForbiddenError("Cette rubrique n'est pas encore ouverte.");
    }
}

export const STAY_KINDS = ["gueudelot", "guibert", "guyomard", "all", "friends", "works"];
export const ITEM_KINDS = ["bring", "work", "other"];

export interface Period {
    startDate: string;
    endDate: string;
}

const MONTHS = [
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre"
];

/** Vérifie qu'une valeur est une date existante au format YYYY-MM-DD */
export function isIsoDay(value: any): boolean {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }
    const date = new Date(`${value}T00:00:00Z`);
    // Une date impossible (30 février) est soit refusée, soit reportée au mois suivant
    return !Number.isNaN(date.getTime()) && date.toISOString().substring(0, 10) === value;
}

function nextDay(day: string): string {
    const date = new Date(`${day}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + 1);
    return date.toISOString().substring(0, 10);
}

/**
 * Indique si deux périodes se chevauchent. Un départ et une arrivée le même jour ne se chevauchent pas.
 * Une occupation d'une seule journée prend la journée entière.
 */
export function periodsOverlap(a: Period, b: Period): boolean {
    const endA = a.endDate > a.startDate ? a.endDate : nextDay(a.startDate);
    const endB = b.endDate > b.startDate ? b.endDate : nextDay(b.startDate);
    return a.startDate < endB && b.startDate < endA;
}

function cleanText(value: any, max: number, label: string): string | null {
    const text = typeof value === "string" ? value.trim() : "";
    if (text.length > max) {
        throw new BadRequestError(`${label} : ${max} caractères au maximum.`);
    }
    return text || null;
}

function cleanTime(value: any, label: string): string | null {
    if (value === null || value === undefined || value === "") {
        return null;
    }
    if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
        throw new BadRequestError(`${label} : heure invalide.`);
    }
    return value;
}

/** Contrôle et nettoie les données d'un séjour envoyées par le client */
export function parseStay(data: any) {
    const title = cleanText(data?.title, 120, "Qui");
    if (!title) {
        throw new BadRequestError("Il faut indiquer qui occupe l'appartement.");
    }
    if (!STAY_KINDS.includes(data.kind)) {
        throw new BadRequestError("Type d'occupation inconnu.");
    }
    if (!isIsoDay(data.startDate) || !isIsoDay(data.endDate)) {
        throw new BadRequestError("Les dates d'arrivée et de départ sont obligatoires.");
    }
    if (data.endDate < data.startDate) {
        throw new BadRequestError("Le départ ne peut pas être avant l'arrivée.");
    }
    let guests: number | null = null;
    if (data.guests !== null && data.guests !== undefined && data.guests !== "") {
        guests = Number(data.guests);
        if (!Number.isInteger(guests) || guests < 1 || guests > 99) {
            throw new BadRequestError("Nombre de personnes invalide.");
        }
    }
    return {
        title,
        kind: data.kind as string,
        startDate: data.startDate as string,
        endDate: data.endDate as string,
        arrivalTime: cleanTime(data.arrivalTime, "Arrivée"),
        departureTime: cleanTime(data.departureTime, "Départ"),
        guests,
        notes: cleanText(data.notes, 2000, "Informations")
    };
}

/** Contrôle et nettoie les données d'une chose à prévoir envoyées par le client */
export function parseItem(data: any) {
    const label = cleanText(data?.label, 200, "Action");
    if (!label) {
        throw new BadRequestError("Il faut indiquer l'action à faire.");
    }
    if (!ITEM_KINDS.includes(data.kind)) {
        throw new BadRequestError("Type inconnu.");
    }
    if (data.dueDate && !isIsoDay(data.dueDate)) {
        throw new BadRequestError("Date invalide.");
    }
    const ids = data.assigneeIds ?? [];
    if (!Array.isArray(ids) || ids.length > 50 || ids.some(id => !Number.isInteger(id))) {
        throw new BadRequestError("Personnes invalides.");
    }
    return {
        values: {
            label,
            kind: data.kind as string,
            done: data.done === true,
            dueDate: (data.dueDate || null) as string | null
        },
        assigneeIds: [...new Set<number>(ids)]
    };
}

/** « du 14 février au 21 février 2027 », pour les notifications */
export function formatPeriod({ startDate, endDate }: Period): string {
    const format = (day: string, withYear: boolean) => {
        const [y, m, d] = day.split("-").map(Number);
        return `${d === 1 ? "1er" : d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`;
    };
    if (startDate === endDate) {
        return `le ${format(startDate, true)}`;
    }
    const sameYear = startDate.substring(0, 4) === endDate.substring(0, 4);
    return `du ${format(startDate, !sameYear)} au ${format(endDate, true)}`;
}
