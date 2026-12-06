/**
 * Calculs des badges d'une personne sur une période glissante de 3 éditions.
 * Fonctions pures : reçoivent l'historique renvoyé par /api/agpa/my-badges-history
 * (badgeHistory[nom] = { years: number[], everObtained, isActive, type }).
 */

export const PERIOD_LENGTH = 3;

/** Le badge a-t-il été obtenu au moins une fois entre from et to (inclus) ? */
export function activeInPeriod(status, from, to) {
    if (!status || !status.everObtained || !Array.isArray(status.years)) return false;
    return status.years.some(y => y >= from && y <= to);
}

/**
 * Borne la dernière année d'une période : la période doit tenir entre firstYear et lastYear.
 * Si moins de 3 éditions existent, la période finit sur lastYear.
 */
export function clampPeriod(to, firstYear, lastYear) {
    const min = Math.min(firstYear + PERIOD_LENGTH - 1, lastYear);
    return Math.max(min, Math.min(lastYear, Math.round(to)));
}

/**
 * Répartit les badges du catalogue pour la période [from, to] :
 * - active : obtenus au moins une fois sur la période (du plus rare au plus commun)
 * - before : obtenus avant la période, mais pas pendant (du plus récent au plus ancien)
 * - later : obtenus seulement après la période (quand on remonte le temps)
 * - locked : jamais obtenus ; lockedByType : leur nombre par type
 * - earned : nombre de badges obtenus au moins une fois, toutes éditions confondues
 */
export function splitBadgesForPeriod(history, metadata, from, to, rarity = {}) {
    const active = [];
    const before = [];
    const later = [];
    const locked = [];
    const lockedByType = { voter: 0, photographer: 0, combo: 0 };

    for (const badge of metadata) {
        const status = history?.[badge.badge];
        if (!status || !status.everObtained || !status.years?.length) {
            locked.push(badge);
            lockedByType[badge.type] = (lockedByType[badge.type] || 0) + 1;
            continue;
        }
        const years = [...status.years].sort((a, b) => a - b);
        const entry = { badge, years };
        if (activeInPeriod(status, from, to)) {
            active.push(entry);
        } else if (years[0] < from) {
            before.push(entry);
        } else {
            later.push(entry);
        }
    }

    const rank = name => rarity[name] ?? Number.MAX_SAFE_INTEGER;
    active.sort((a, b) => rank(a.badge.badge) - rank(b.badge.badge));
    const lastBefore = e => Math.max(...e.years.filter(y => y < from));
    before.sort((a, b) => lastBefore(b) - lastBefore(a) || rank(a.badge.badge) - rank(b.badge.badge));

    return {
        active,
        before,
        later,
        locked,
        lockedByType,
        earned: active.length + before.length + later.length,
        total: metadata.length
    };
}

/**
 * Période glissante qui se termine en `to`
 * @param to dernière édition de la période, ou null pour toutes les éditions
 * @return { from, to }, ou null
 */
export function slidingPeriod(to) {
    return to ? { from: to - PERIOD_LENGTH + 1, to } : null;
}

/**
 * Bornes du curseur de période d'après les obtentions de la galerie des badges
 * @param holders { badge: [{ userId, years }] }
 * @return { min, max } : dernière année de la première et de la dernière période possibles, ou null sans données
 */
export function holdersPeriodBounds(holders) {
    const years = Object.values(holders || {}).flatMap(list => (list || []).flatMap(h => h.years || []));
    if (!years.length) return null;
    const first = Math.min(...years);
    const last = Math.max(...years);
    return { min: clampPeriod(first, first, last), max: last };
}

/**
 * Ne garde, pour chaque badge, que les obtentions de la période : les années hors période
 * sont retirées et les personnes qui n'en ont plus aucune disparaissent
 * @param holders { badge: [{ userId, years }] }
 * @param period { from, to }, ou null pour tout garder
 */
export function holdersInPeriod(holders, period) {
    if (!period) return holders || {};
    const result = {};
    for (const [badge, list] of Object.entries(holders || {})) {
        result[badge] = (list || [])
            .map(h => ({ ...h, years: (h.years || []).filter(y => y >= period.from && y <= period.to) }))
            .filter(h => h.years.length > 0);
    }
    return result;
}
