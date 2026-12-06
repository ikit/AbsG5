/**
 * Regroupement des badges attribués (table agpa_user_badge) par badge, pour la galerie admin :
 * qui a obtenu chaque badge, et en quelles années.
 */

export interface BadgeHolderRow {
    userId: number | string;
    year: number | string;
    badgeName: string;
    username: string;
    sex?: string | null;
}

export interface BadgesHolders {
    /** Années pour lesquelles au moins un badge est enregistré, triées */
    years: number[];
    /** Personnes ayant obtenu au moins un badge, triées par nom */
    users: { userId: number; username: string; sex: string | null }[];
    /** Nom du badge → personnes qui l'ont obtenu, avec leurs années (triées) */
    holders: Record<string, { userId: number; years: number[] }[]>;
}

export function groupBadgesHolders(rows: BadgeHolderRow[]): BadgesHolders {
    const years = new Set<number>();
    const users = new Map<number, { userId: number; username: string; sex: string | null }>();
    const byBadge = new Map<string, Map<number, Set<number>>>();

    for (const row of rows) {
        const userId = Number(row.userId);
        const year = Number(row.year);
        years.add(year);
        if (!users.has(userId)) {
            users.set(userId, { userId, username: row.username, sex: row.sex ?? null });
        }
        if (!byBadge.has(row.badgeName)) byBadge.set(row.badgeName, new Map());
        const badgeUsers = byBadge.get(row.badgeName);
        if (!badgeUsers.has(userId)) badgeUsers.set(userId, new Set());
        badgeUsers.get(userId).add(year);
    }

    const holders: BadgesHolders["holders"] = {};
    for (const [badgeName, badgeUsers] of byBadge) {
        holders[badgeName] = [...badgeUsers.entries()]
            .map(([userId, ys]) => ({ userId, years: [...ys].sort((a, b) => a - b) }))
            // Les plus récents d'abord, puis par nombre d'obtentions
            .sort((a, b) => b.years[b.years.length - 1] - a.years[a.years.length - 1] || b.years.length - a.years.length);
    }

    return {
        years: [...years].sort((a, b) => a - b),
        users: [...users.values()].sort((a, b) => a.username.localeCompare(b.username, "fr")),
        holders
    };
}
