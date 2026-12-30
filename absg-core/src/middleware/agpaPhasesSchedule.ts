import { AgpaPhase } from "./model/AgpaPhase";

/**
 * Calendrier d'une édition des AGPA : début de chaque phase réglable, à l'heure de Paris et sans fuseau
 * ("2026-12-24T17:30"). La phase 1 commence toujours le 1er octobre à minuit.
 */
export interface AgpaPhasesSchedule {
    year: number;
    phase2: string;
    phase3: string;
    phase4: string;
    ceremony: string;
}

type ScheduleStep = "phase2" | "phase3" | "phase4" | "ceremony";

/** Clé du calendrier dans la table "parameter" */
export const SCHEDULE_KEY = "agpaPhasesSchedule";

const STEPS: ScheduleStep[] = ["phase2", "phase3", "phase4", "ceremony"];
const LOCAL_FORMAT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const DAY_MS = 24 * 3600 * 1000;

const parisClock = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Paris",
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric"
});

/** Décalage de Paris par rapport à UTC (en ms) à un instant donné */
function parisOffset(time: number): number {
    const parts: Record<string, number> = {};
    for (const { type, value } of parisClock.formatToParts(new Date(time))) {
        parts[type] = Number(value);
    }
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - time;
}

/**
 * Convertit une heure de Paris en instant réel, quel que soit le fuseau du serveur (UTC dans Docker)
 * @param local "YYYY-MM-DDTHH:mm" ou "YYYY-MM-DDTHH:mm:ss"
 */
export function parisToDate(local: string): Date {
    const asUtc = Date.parse(`${local}Z`);
    const guess = asUtc - parisOffset(asUtc);
    return new Date(asUtc - parisOffset(guess));
}

function isLocalDateTime(value: unknown): value is string {
    if (typeof value !== "string" || !LOCAL_FORMAT.test(value)) {
        return false;
    }
    // Refuse les dates inexistantes, comme le 31 novembre
    const time = Date.parse(`${value}Z`);
    return !isNaN(time) && new Date(time).toISOString().substring(0, 16) === value;
}

/**
 * Vérifie un calendrier
 * @return le message d'erreur, null si le calendrier est valide
 */
export function validateSchedule(schedule: any): string | null {
    if (!schedule || !Number.isInteger(schedule.year)) {
        return "Le calendrier des AGPA est incomplet.";
    }
    if (!STEPS.every(step => isLocalDateTime(schedule[step]))) {
        return "Une des dates du calendrier des AGPA est invalide.";
    }
    // Même format partout : l'ordre alphabétique est l'ordre chronologique
    let previous = `${schedule.year}-10-01T00:00`;
    for (const step of STEPS) {
        if (schedule[step] <= previous) {
            return "Chaque phase des AGPA doit commencer après la précédente.";
        }
        previous = schedule[step];
    }
    if (schedule.ceremony >= `${schedule.year + 1}-02-01T00:00`) {
        return "La cérémonie des AGPA doit avoir lieu au plus tard le 31 janvier.";
    }
    return null;
}

/** Calendrier correspondant aux anciens réglages : durées en jours, et heure de la cérémonie en secondes */
function scheduleFromDurations(year: number, durations: number[], ceremonySeconds: number): AgpaPhasesSchedule {
    let day = Date.UTC(year, 9, 1);
    const [phase2, phase3, phase4, ceremony] = durations.map((duration, idx) => {
        day += duration * DAY_MS;
        const seconds = idx === 3 ? ceremonySeconds : 3600; // transitions à 1h du matin
        const time = new Date(day + seconds * 1000);
        return isNaN(time.getTime()) ? null : time.toISOString().substring(0, 16);
    });
    return { year, phase2, phase3, phase4, ceremony };
}

/** Reporte un calendrier sur une autre édition, aux mêmes jours et heures */
function moveToEdition(schedule: AgpaPhasesSchedule, year: number): AgpaPhasesSchedule {
    const move = (local: string) => `${Number(local.substring(0, 4)) + year - schedule.year}${local.substring(4)}`;
    return {
        year,
        phase2: move(schedule.phase2),
        phase3: move(schedule.phase3),
        phase4: move(schedule.phase4),
        ceremony: move(schedule.ceremony)
    };
}

/**
 * Détermine le calendrier d'une édition : celui réglé par les admins, à défaut les anciennes durées,
 * à défaut les dates habituelles (16, 18 et 22 décembre à 1h, cérémonie le 25 à 20h)
 * @param parameters les lignes de la table "parameter"
 */
export function resolveSchedule(parameters: { key: string; value: any }[], year: number): AgpaPhasesSchedule {
    const values = new Map((parameters ?? []).map(p => [p.key, p.value]));

    const saved = values.get(SCHEDULE_KEY);
    if (saved && validateSchedule(saved) === null) {
        return moveToEdition(saved, year);
    }

    const legacy = scheduleFromDurations(
        year,
        [1, 2, 3, 4].map(n => Number(values.get(`agpaPhase${n}Duration`))),
        Number(values.get("agpaCeremonyStartTime"))
    );
    return validateSchedule(legacy) === null ? legacy : scheduleFromDurations(year, [76, 2, 4, 3], 72000);
}

/** Les 5 phases de l'édition, avec leurs instants réels de début et de fin */
export function buildPhases(schedule: AgpaPhasesSchedule): AgpaPhase[] {
    const limits = [
        `${schedule.year}-10-01T00:00`,
        ...STEPS.map(step => schedule[step]),
        // La cérémonie reste à l'honneur jusqu'à fin janvier
        `${schedule.year + 1}-01-31T23:59:59`
    ].map(parisToDate);

    return limits.slice(0, -1).map((startDate, idx) => {
        const phase = new AgpaPhase();
        phase.id = idx + 1;
        phase.startDate = startDate;
        phase.endDate = new Date(limits[idx + 1]);
        return phase;
    });
}
