/**
 * Barème des points de palmarès (règlement, section III).
 * Les points sont fixés au moment de l'attribution et enregistrés dans agpa_award.points :
 * un changement de barème ne s'applique qu'aux éditions suivantes.
 */

// Première édition où l'AGPA de diamant vaut 6 points (5 avant)
export const DIAMOND_SIX_POINTS_FROM = 2026;

const POINTS: Record<string, number> = {
    gold: 4,
    sylver: 3,
    bronze: 2,
    nominated: 1,
    honor: 0
};

/**
 * Points de palmarès d'une récompense, selon le barème de son édition
 * @param award le type de récompense (diamond, gold, sylver, bronze, nominated, honor)
 * @param year l'année de l'édition
 */
export function palmaresPoints(award: string, year: number): number {
    if (award === "diamond") {
        return year >= DIAMOND_SIX_POINTS_FROM ? 6 : 5;
    }
    return POINTS[award] ?? 0;
}

/**
 * Le même barème en expression SQL, pour remplir agpa_award.points
 * @param awardColumn la colonne du type de récompense
 * @param yearColumn la colonne de l'année
 */
export function palmaresPointsSql(awardColumn = "award", yearColumn = "year"): string {
    const cases = Object.entries(POINTS)
        .map(([award, points]) => `WHEN '${award}' THEN ${points}`)
        .join(" ");
    return `CASE ${awardColumn} WHEN 'diamond' THEN (CASE WHEN ${yearColumn} >= ${DIAMOND_SIX_POINTS_FROM} THEN 6 ELSE 5 END) ${cases} ELSE 0 END`;
}
