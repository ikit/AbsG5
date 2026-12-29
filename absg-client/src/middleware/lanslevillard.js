/**
 * Planning de l'appartement de Lanslevillard : calculs de dates et mise en place des séjours sur les calendriers.
 * Les jours sont manipulés au format YYYY-MM-DD (comme l'API) ou en numéro de jour, jamais en Date locale :
 * pas de décalage possible avec les fuseaux horaires ou les changements d'heure.
 */

const DAY_MS = 24 * 3600 * 1000;

export const STAY_KINDS = [
    { value: "gueudelot", label: "Gueudelot", icon: "fas fa-users", color: "#29b6f6" },
    { value: "guibert", label: "Guibert", icon: "fas fa-users", color: "#66bb6a" },
    { value: "guyomard", label: "Guyomard", icon: "fas fa-users", color: "#ff8a65" },
    { value: "all", label: "Plusieurs familles", icon: "fas fa-people-roof", color: "#f6dc8e" },
    { value: "friends", label: "Amis", icon: "fas fa-user-friends", color: "#E292FF" },
    { value: "works", label: "Travaux", icon: "fas fa-hammer", color: "#b9bcc2" }
];

export const ITEM_KINDS = [
    { value: "bring", label: "À ramener", icon: "fas fa-box-open" },
    { value: "work", label: "Travaux", icon: "fas fa-hammer" },
    { value: "other", label: "Divers", icon: "fas fa-thumbtack" }
];

export const MONTHS = [
    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
];
const SHORT_MONTHS = ["Janv", "Févr", "Mars", "Avr", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"];
export const WEEKDAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export function stayKind(value) {
    return STAY_KINDS.find(k => k.value === value) ?? STAY_KINDS[3];
}

export function itemKind(value) {
    return ITEM_KINDS.find(k => k.value === value) ?? ITEM_KINDS[2];
}

// --- Dates -------------------------------------------------------------------

/** Numéro de jour (depuis 1970) d'une date YYYY-MM-DD */
export function toDay(iso) {
    return Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY_MS);
}

/** Date YYYY-MM-DD d'un numéro de jour */
export function fromDay(day) {
    return new Date(day * DAY_MS).toISOString().substring(0, 10);
}

/** Numéro du premier jour d'un mois (1 à 12 ; 13 = janvier suivant) */
export function monthStart(year, month) {
    return Math.round(Date.UTC(year, month - 1, 1) / DAY_MS);
}

/** Jour de la semaine : 0 = lundi … 6 = dimanche */
export function weekday(day) {
    return (day + 3) % 7;
}

/** Aujourd'hui (date locale de l'utilisateur) au format YYYY-MM-DD */
export function todayIso(now = new Date()) {
    const pad = v => String(v).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Date en français : « samedi 13 février 2027 »
 * @param {string} iso
 * @param {{weekday?: boolean, year?: boolean}} options
 */
export function formatDay(iso, { weekday: withWeekday = false, year = false } = {}) {
    const [y, m, d] = iso.split("-").map(Number);
    let text = `${d === 1 ? "1er" : d} ${MONTHS[m - 1].toLowerCase()}`;
    if (withWeekday) {
        text = `${WEEKDAYS[weekday(toDay(iso))].toLowerCase()} ${text}`;
    }
    return year ? `${text} ${y}` : text;
}

/** « 13 → 20 février », « 27 février → 6 mars » */
export function formatRange({ startDate, endDate }) {
    if (startDate === endDate) {
        return formatDay(startDate);
    }
    const sameMonth = startDate.substring(0, 7) === endDate.substring(0, 7);
    const day = Number(startDate.substring(8));
    return `${sameMonth ? (day === 1 ? "1er" : day) : formatDay(startDate)} → ${formatDay(endDate)}`;
}

export function nights({ startDate, endDate }) {
    return toDay(endDate) - toDay(startDate);
}

export function formatNights(count) {
    if (count === 0) {
        return "la journée";
    }
    return `${count} nuit${count > 1 ? "s" : ""}`;
}

// --- Chevauchements et périodes libres -----------------------------------------

/** Premier jour où l'appartement est rendu : une occupation d'un seul jour prend la journée entière */
function releaseDay(stay) {
    const start = toDay(stay.startDate);
    return Math.max(toDay(stay.endDate), start + 1);
}

/**
 * Séjours qui se chevauchent avec la période donnée (hors elle-même).
 * Un départ et une arrivée le même jour ne se chevauchent pas. Même règle que côté serveur.
 */
export function findConflicts(stays, period) {
    if (!period.startDate || !period.endDate || period.endDate < period.startDate) {
        return [];
    }
    const start = toDay(period.startDate);
    const end = releaseDay(period);
    return stays.filter(s => s.id !== period.id && toDay(s.startDate) < end && start < releaseDay(s));
}

/**
 * Périodes libres d'une année, à partir d'une date
 * @returns {{startDate: string, endDate: string|null, nights: number|null}[]} endDate null = rien de prévu ensuite
 */
export function freePeriods(stays, year, fromIso) {
    let cursor = Math.max(monthStart(year, 1), toDay(fromIso));
    const yearEnd = monthStart(year + 1, 1);
    const result = [];
    for (const stay of [...stays].sort((a, b) => toDay(a.startDate) - toDay(b.startDate))) {
        const start = toDay(stay.startDate);
        if (start > cursor && cursor < yearEnd) {
            result.push({ startDate: fromDay(cursor), endDate: fromDay(start), nights: start - cursor });
        }
        cursor = Math.max(cursor, releaseDay(stay));
    }
    if (cursor < yearEnd) {
        result.push({ startDate: fromDay(cursor), endDate: null, nights: null });
    }
    return result;
}

// --- Choses à prévoir --------------------------------------------------------------

/** Ce qui est daté pendant un séjour (jours d'arrivée et de départ compris) */
export function itemsOfStay(items, stay) {
    return items.filter(i => i.dueDate && i.dueDate >= stay.startDate && i.dueDate <= stay.endDate);
}

/** Tri par date, ce qui n'est pas daté à la fin */
export function sortItems(items) {
    return [...items].sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.id - b.id);
}

// --- Mise en place sur les calendriers -------------------------------------------

/**
 * Place les séjours sur une bande de jours (un mois de la vue annuelle, une semaine de la vue mensuelle).
 * Un séjour va du milieu du jour d'arrivée au milieu du jour de départ : un départ et une arrivée
 * le même jour se partagent donc la case. Les séjours simultanés sont empilés sur plusieurs lignes.
 * @param {object[]} stays
 * @param {number} firstDay numéro du premier jour de la bande
 * @param {number} length nombre de jours de la bande
 * @returns {{segments: {stay: object, start: number, end: number, lane: number, starts: boolean, ends: boolean}[], lanes: number}}
 *          start et end en jours depuis le début de la bande
 */
export function layoutBand(stays, firstDay, length) {
    const laneEnds = [];
    const segments = stays
        .map(stay => {
            const oneDay = stay.startDate === stay.endDate;
            const from = toDay(stay.startDate) - firstDay + (oneDay ? 0 : 0.5);
            const to = toDay(stay.endDate) - firstDay + (oneDay ? 1 : 0.5);
            return {
                stay,
                start: Math.max(from, 0),
                end: Math.min(to, length),
                starts: from >= 0,
                ends: to <= length
            };
        })
        .filter(s => s.start < s.end)
        .sort((a, b) => a.start - b.start || b.end - a.end);
    for (const segment of segments) {
        let lane = laneEnds.findIndex(end => end <= segment.start);
        if (lane === -1) {
            lane = laneEnds.length;
        }
        laneEnds[lane] = segment.end;
        segment.lane = lane;
    }
    return { segments, lanes: laneEnds.length };
}

/** Les 12 mois d'une année, avec leurs séjours placés */
export function yearBands(stays, year) {
    return MONTHS.map((label, i) => {
        const first = monthStart(year, i + 1);
        const length = monthStart(year, i + 2) - first;
        return { month: i + 1, label, short: SHORT_MONTHS[i], first, length, ...layoutBand(stays, first, length) };
    });
}

/** Les semaines (lundi → dimanche) qui couvrent un mois, avec leurs séjours placés */
export function monthBands(stays, year, month) {
    const first = monthStart(year, month);
    const next = monthStart(year, month + 1);
    const weeks = [];
    for (let monday = first - weekday(first); monday < next; monday += 7) {
        const days = Array.from({ length: 7 }, (_, i) => {
            const day = monday + i;
            return { iso: fromDay(day), number: Number(fromDay(day).substring(8)), inMonth: day >= first && day < next };
        });
        weeks.push({ monday, days, ...layoutBand(stays, monday, 7) });
    }
    return weeks;
}

/** Séjours présents dans un mois, dans l'ordre d'arrivée */
export function staysOfMonth(stays, year, month) {
    const first = monthStart(year, month);
    const next = monthStart(year, month + 1);
    return stays
        .filter(s => toDay(s.startDate) < next && toDay(s.endDate) >= first)
        .sort((a, b) => toDay(a.startDate) - toDay(b.startDate));
}
