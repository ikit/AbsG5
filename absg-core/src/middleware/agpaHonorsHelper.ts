/**
 * Salle des honneurs : regroupement, pour un participant, de ses photos primées ou nominées
 * par édition, avec leurs récompenses et le détail des votes (votants, plumes, répartition par famille).
 */

/** Ordre de prestige des récompenses (plus grand = plus prestigieux) */
export const HONORS_AWARD_RANK: Record<string, number> = {
    diamond: 6,
    gold: 5,
    sylver: 4,
    bronze: 3,
    nominated: 2,
    honor: 1
};

/** Une ligne récompense (agpa_award), éventuellement liée à une photo */
export interface HonorsAwardRow {
    year: number | string;
    award: string;
    /** Points de palmarès enregistrés à l'attribution (agpa_award.points) */
    points?: number | string | null;
    awardCategoryId: number | string;
    awardCategoryTitle: string;
    photoId: number | string | null;
    title?: string | null;
    filename?: string | null;
    categoryId?: number | string | null;
    categoryTitle?: string | null;
    categoryColor?: string | null;
}

/** Une ligne de votes agrégés par photo et par famille du votant */
export interface HonorsVoteRow {
    photoId: number | string;
    family: string | null;
    votes: number | string | null;
    points: number | string | null;
    feathers: number | string | null;
}

/** Nombre de votants distincts (étoiles ou plumes) par photo */
export interface HonorsVotersRow {
    photoId: number | string;
    voters: number | string | null;
}

export interface HonorsFamilyStats {
    family: string;
    votes: number;
    points: number;
    feathers: number;
}

export interface HonorsPhoto {
    id: number;
    year: number;
    title: string;
    filename: string;
    category: { id: number; title: string; color: string | null };
    awards: { award: string; categoryId: number; categoryTitle: string }[];
    bestAward: string;
    points: number;
    feathers: number;
    voters: number;
    families: HonorsFamilyStats[];
}

export interface HonorsEdition {
    year: number;
    points: number;
    medals: { diamond: number; gold: number; sylver: number; bronze: number; nominated: number };
    photos: HonorsPhoto[];
}

const toInt = (value: unknown) => Number(value) || 0;

/**
 * Construit la Salle des honneurs d'un participant
 * @param awardRows toutes les récompenses du participant (éditions terminées)
 * @param voteRows les votes agrégés par photo et par famille du votant
 * @param votersRows le nombre de votants distincts par photo
 * @param pointsOf le barème du palmarès (récompense, année → points), utilisé seulement
 *        si les points enregistrés à l'attribution manquent
 * @return les éditions, de la plus récente à la plus ancienne ; dans chacune, les photos de la plus primée à la moins primée
 */
export function buildHonors(
    awardRows: HonorsAwardRow[],
    voteRows: HonorsVoteRow[],
    votersRows: HonorsVotersRow[],
    pointsOf: (award: string, year: number) => number
): HonorsEdition[] {
    const editions = new Map<number, HonorsEdition>();
    const photos = new Map<number, HonorsPhoto>();

    for (const row of awardRows) {
        const year = toInt(row.year);
        let edition = editions.get(year);
        if (!edition) {
            edition = {
                year,
                points: 0,
                medals: { diamond: 0, gold: 0, sylver: 0, bronze: 0, nominated: 0 },
                photos: []
            };
            editions.set(year, edition);
        }
        // Points fixés à l'attribution : un changement de barème ne touche pas les éditions passées
        const hasStoredPoints = row.points !== null && row.points !== undefined && row.points !== "";
        edition.points += hasStoredPoints ? toInt(row.points) : pointsOf(row.award, year);
        if (row.award in edition.medals) {
            edition.medals[row.award as keyof HonorsEdition["medals"]] += 1;
        }

        // Le prix du meilleur photographe n'est lié à aucune photo
        if (row.photoId === null || row.photoId === undefined || !row.filename) {
            continue;
        }
        const photoId = toInt(row.photoId);
        let photo = photos.get(photoId);
        if (!photo) {
            photo = {
                id: photoId,
                year,
                title: row.title ?? "",
                filename: row.filename,
                category: {
                    id: toInt(row.categoryId),
                    title: row.categoryTitle ?? "",
                    color: row.categoryColor ?? null
                },
                awards: [],
                bestAward: row.award,
                points: 0,
                feathers: 0,
                voters: 0,
                families: []
            };
            photos.set(photoId, photo);
            edition.photos.push(photo);
        }
        photo.awards.push({
            award: row.award,
            categoryId: toInt(row.awardCategoryId),
            categoryTitle: row.awardCategoryTitle ?? ""
        });
        if ((HONORS_AWARD_RANK[row.award] ?? 0) > (HONORS_AWARD_RANK[photo.bestAward] ?? 0)) {
            photo.bestAward = row.award;
        }
    }

    for (const row of voteRows) {
        const photo = photos.get(toInt(row.photoId));
        if (!photo) continue;
        const stats: HonorsFamilyStats = {
            family: row.family || "autre",
            votes: toInt(row.votes),
            points: toInt(row.points),
            feathers: toInt(row.feathers)
        };
        photo.points += stats.points;
        photo.feathers += stats.feathers;
        photo.families.push(stats);
    }

    for (const row of votersRows) {
        const photo = photos.get(toInt(row.photoId));
        if (photo) photo.voters = toInt(row.voters);
    }

    const result = [...editions.values()].sort((a, b) => b.year - a.year);
    for (const edition of result) {
        edition.photos.sort((a, b) =>
            (HONORS_AWARD_RANK[b.bestAward] ?? 0) - (HONORS_AWARD_RANK[a.bestAward] ?? 0)
            || b.points - a.points
            || a.id - b.id
        );
        for (const photo of edition.photos) {
            photo.awards.sort((a, b) => (HONORS_AWARD_RANK[b.award] ?? 0) - (HONORS_AWARD_RANK[a.award] ?? 0)
                || a.categoryId - b.categoryId);
            photo.families.sort((a, b) => a.family.localeCompare(b.family));
        }
    }
    return result;
}

