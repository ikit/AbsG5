const FAMILIES = [
    { key: 'gueudelot', name: 'Gueudelot' },
    { key: 'guibert', name: 'Guibert' },
    { key: 'guyomard', name: 'Guyomard' }
];
const OTHER = { key: 'autre', name: 'Autre' };

function familyKey(rootFamily) {
    const key = (rootFamily || '').trim().toLowerCase();
    return FAMILIES.some(f => f.key === key) ? key : OTHER.key;
}

/**
 * Regroupe les jurés d'une édition par famille mère.
 * Les votants potentiels sont les comptes actifs de la famille, plus les comptes
 * désactivés depuis mais qui ont voté dans l'édition.
 * @param {{ id: number, rootFamily: string|null }[]} voters les jurés ayant voté (leur ordre est conservé)
 * @param {{ id: number, rootFamily: string|null }[]} activeUsers les comptes actifs
 * @returns {{ key: string, name: string, voters: object[], potential: number }[]}
 *          « Autre » n'est présente que si elle a au moins un votant
 */
export function groupVotersByFamily(voters, activeUsers = []) {
    return [...FAMILIES, OTHER]
        .map(({ key, name }) => {
            const inFamily = u => familyKey(u.rootFamily) === key;
            const familyVoters = voters.filter(inFamily);
            const ids = [...activeUsers.filter(inFamily), ...familyVoters].map(u => Number(u.id));
            return { key, name, voters: familyVoters, potential: new Set(ids).size };
        })
        .filter(f => f.key !== OTHER.key || f.voters.length > 0);
}
