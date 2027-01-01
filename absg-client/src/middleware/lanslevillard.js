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
    { value: "letot", label: "Létot", icon: "fas fa-users", color: "#8c9eff" },
    { value: "all", label: "Plusieurs familles", icon: "fas fa-people-roof", color: "#f6dc8e" },
    { value: "friends", label: "Amis", icon: "fas fa-user-friends", color: "#E292FF" },
    { value: "works", label: "Travaux", icon: "fas fa-hammer", color: "#b9bcc2" }
];

// La première est l'icône par défaut
export const MEMO_ICONS = [
    { value: "pen", label: "Crayon", icon: "fas fa-pen" },
    { value: "bulb", label: "Ampoule", icon: "fas fa-lightbulb" },
    { value: "star", label: "Étoile", icon: "fas fa-star" },
    { value: "warning", label: "Attention", icon: "fas fa-triangle-exclamation" },
    { value: "wrench", label: "Clé à molette", icon: "fas fa-wrench" },
    { value: "parcel", label: "Colis", icon: "fas fa-box" },
    { value: "clothing", label: "Vêtement", icon: "fas fa-shirt" },
    { value: "key", label: "Clés", icon: "fas fa-key" },
    { value: "cleaning", label: "Ménage", icon: "fas fa-broom" },
    { value: "shopping", label: "Courses", icon: "fas fa-cart-shopping" }
];

export const INVENTORY_CATEGORIES = [
    { value: "linen", label: "Literie", icon: "fas fa-bed" },
    { value: "winter", label: "Sport d'hiver", icon: "fas fa-person-skiing" },
    { value: "summer", label: "Sport d'été", icon: "fas fa-person-hiking" }
];

export const INVENTORY_LOCATIONS = ["Cuisine", "Chambre", "Salon", "WC", "SdB", "Cave", "Balcon"];

export const INVENTORY_STATES = [
    { value: "good", label: "Bon état" },
    { value: "worn", label: "Usé" },
    { value: "replace", label: "À remplacer" }
];

export const EXPENSE_KINDS = [
    { value: "tax", label: "Impôt foncier" },
    { value: "electricity", label: "Électricité" },
    { value: "charges", label: "Charges" },
    { value: "repair", label: "Travaux" },
    { value: "upkeep", label: "Entretien" },
    { value: "other", label: "Autre" }
];

export const MONTHS = [
    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
];
const SHORT_MONTHS = ["Janv", "Févr", "Mars", "Avr", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"];
export const WEEKDAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export function stayKind(value) {
    return STAY_KINDS.find(k => k.value === value) ?? STAY_KINDS.find(k => k.value === "all");
}

export function memoIcon(value) {
    return MEMO_ICONS.find(i => i.value === value) ?? MEMO_ICONS[0];
}

export function labelOf(list, value) {
    return list.find(e => e.value === value)?.label ?? "";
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

// --- Chevauchements ---------------------------------------------------------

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

// --- Mémos ---------------------------------------------------------------------

/** Mémos datés pendant un séjour (jours d'arrivée et de départ compris) */
export function memosOfStay(memos, stay) {
    return memos.filter(m => m.date >= stay.startDate && m.date <= stay.endDate);
}

/**
 * Regroupe par jour les mémos d'une bande de jours
 * @returns {{index: number, memos: object[]}[]} index = numéro du jour dans la bande, à partir de 0
 */
export function memoMarks(memos, firstDay, length) {
    const marks = new Map();
    for (const memo of memos) {
        const index = toDay(memo.date) - firstDay;
        if (index >= 0 && index < length) {
            marks.set(index, [...(marks.get(index) ?? []), memo]);
        }
    }
    return [...marks].map(([index, list]) => ({ index, memos: list })).sort((a, b) => a.index - b.index);
}

/**
 * Les éléments de l'inventaire par catégorie, sans les catégories vides.
 * Ce qui a été saisi avec une ancienne catégorie reste visible, à la fin, pour être reclassé.
 */
export function inventoryGroups(inventory) {
    const known = INVENTORY_CATEGORIES.map(c => c.value);
    return [...INVENTORY_CATEGORIES, { value: null, label: "À reclasser", icon: "fas fa-box" }]
        .map(group => ({
            ...group,
            items: inventory
                .filter(i => (known.includes(i.category) ? i.category : null) === group.value)
                .sort((a, b) => a.label.localeCompare(b.label, "fr"))
        }))
        .filter(group => group.items.length);
}

/** Tri par date, ce qui n'est pas daté à la fin */
export function sortItems(items) {
    return [...items].sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.id - b.id);
}

// --- Finances (montants en centimes) -------------------------------------------------

/** « 1 234,50 € », sans les centimes quand ils sont nuls */
export function formatEuros(cents) {
    return (cents / 100).toLocaleString("fr-FR", {
        style: "currency", currency: "EUR", minimumFractionDigits: cents % 100 ? 2 : 0
    });
}

/** Lit un montant saisi à la main (« 1 234,50 », « 80€ ») ; null s'il n'est pas valide */
export function parseEuros(text) {
    const clean = String(text ?? "").replace(/[\s€]/g, "").replace(",", ".");
    if (!/^\d+(\.\d{1,2})?$/.test(clean)) {
        return null;
    }
    const cents = Math.round(Number(clean) * 100);
    return cents > 0 && cents <= 100000000 ? cents : null;
}

function sumCents(entries) {
    return entries.reduce((total, e) => total + e.amountCents, 0);
}

/**
 * Les comptes d'une année : ses dépenses (les plus urgentes d'abord) et le pot commun qui les paie.
 * Un versement compte pour l'année de sa date, une dépense pour l'année à laquelle elle est rattachée.
 * Ce qui restait dans le pot à la fin des années précédentes est reporté.
 * @returns {{expenses: object[], total: number, remaining: number, carried: number, balance: number, missing: number, movements: object[]}}
 *          remaining = dépenses pas encore payées ; balance = contenu du pot ; missing = ce qui manque au pot pour tout payer ;
 *          movements = entrées (montant positif) et sorties (négatif) du pot, les plus récentes d'abord
 */
export function yearFinances(expenses, contributions, year) {
    const yearOf = contribution => Number(contribution.date.substring(0, 4));
    const ofYear = sortItems(expenses.filter(e => e.year === year));
    const paid = ofYear.filter(e => e.paid);
    const received = contributions.filter(c => yearOf(c) === year);
    const carried = sumCents(contributions.filter(c => yearOf(c) < year))
        - sumCents(expenses.filter(e => e.paid && e.year < year));
    const total = sumCents(ofYear);
    const remaining = total - sumCents(paid);
    const balance = carried + sumCents(received) - sumCents(paid);
    const movements = [
        ...received.map(c => ({ key: `c${c.id}`, date: c.date, amountCents: c.amountCents, contribution: c })),
        ...paid.map(e => ({ key: `e${e.id}`, date: e.paidDate ?? null, amountCents: -e.amountCents, expense: e }))
    ].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
    return { expenses: ofYear, total, remaining, carried, balance, missing: Math.max(remaining - balance, 0), movements };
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
