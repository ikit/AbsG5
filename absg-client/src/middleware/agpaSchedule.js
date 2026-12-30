import { formatDay, fromDay, toDay } from "./lanslevillard";

// Calendrier des AGPA : début de chaque phase à l'heure de Paris, sans fuseau ("2026-12-24T17:30").
// Les calculs se font sur la date affichée : ni le fuseau du navigateur ni le changement d'heure n'interviennent.

const DAY_MINUTES = 24 * 60;

/** Phases réglables, dans l'ordre chronologique (la phase 1 commence toujours le 1er octobre) */
export const SCHEDULE_STEPS = [
    { key: "phase2", label: "Phase 2 : validation des photos" },
    { key: "phase3", label: "Phase 3 : votes" },
    { key: "phase4", label: "Phase 4 : dépouillement" },
    { key: "ceremony", label: "Cérémonie" }
];

function toMinutes(local) {
    const [hours, minutes] = local.substring(11).split(":").map(Number);
    return toDay(local.substring(0, 10)) * DAY_MINUTES + hours * 60 + minutes;
}

function fromMinutes(total) {
    const pad = v => String(v).padStart(2, "0");
    const day = Math.floor(total / DAY_MINUTES);
    const rest = total - day * DAY_MINUTES;
    return `${fromDay(day)}T${pad(Math.floor(rest / 60))}:${pad(rest % 60)}`;
}

export function editionStart(year) {
    return `${year}-10-01T00:00`;
}

export function editionEnd(year) {
    return `${year + 1}-01-31T23:59`;
}

/**
 * Change la date et l'heure d'une phase, et décale d'autant les phases suivantes.
 * Une saisie incomplète ou en dehors de l'édition est ignorée (calendrier renvoyé tel quel).
 * @param {object} schedule
 * @param {string} key la phase modifiée
 * @param {string} value "YYYY-MM-DDTHH:mm"
 */
export function shiftSchedule(schedule, key, value) {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
        || value < editionStart(schedule.year) || value > editionEnd(schedule.year)) {
        return schedule;
    }
    const delta = toMinutes(value) - toMinutes(schedule[key]);
    const result = { ...schedule };
    const from = SCHEDULE_STEPS.findIndex(s => s.key === key);
    for (const step of SCHEDULE_STEPS.slice(from)) {
        result[step.key] = fromMinutes(toMinutes(schedule[step.key]) + delta);
    }
    return result;
}

/** Erreurs du calendrier, par phase (objet vide si tout va bien) */
export function scheduleErrors(schedule) {
    const errors = {};
    let previous = editionStart(schedule.year);
    for (const { key } of SCHEDULE_STEPS) {
        if (schedule[key] <= previous) {
            errors[key] = "Doit commencer après la phase précédente";
        } else if (schedule[key] > editionEnd(schedule.year)) {
            errors[key] = "Doit commencer au plus tard le 31 janvier";
        }
        previous = schedule[key];
    }
    return errors;
}

/** « jeudi 24 décembre 2026 à 17h30 » */
export function formatDateTime(local) {
    const [hours, minutes] = local.substring(11).split(":");
    return `${formatDay(local.substring(0, 10), { weekday: true, year: true })} à ${Number(hours)}h${minutes}`;
}

/** Durée entre deux dates : « 2 jours », « 2 jours 16h30 », « 5h00 » */
export function formatDuration(from, to) {
    const total = toMinutes(to) - toMinutes(from);
    if (total <= 0) {
        return "";
    }
    const days = Math.floor(total / DAY_MINUTES);
    const rest = total % DAY_MINUTES;
    const parts = [];
    if (days) {
        parts.push(`${days} jour${days > 1 ? "s" : ""}`);
    }
    if (rest) {
        parts.push(`${Math.floor(rest / 60)}h${String(rest % 60).padStart(2, "0")}`);
    }
    return parts.join(" ");
}
