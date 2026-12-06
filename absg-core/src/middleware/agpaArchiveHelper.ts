import { AgpaPhoto, User } from "../entities";
import { getRepository } from "./database";
import {
    getMetaData,
    checkValidYear,
    getMaxArchiveEdition
} from "./agpaCommonHelpers";
import { palmaresData } from "./agpaPalmaresHelper";

const MEDALS = ["diamond", "gold", "sylver", "bronze"];
const emptyAwards = () => ({ diamond: 0, gold: 0, sylver: 0, bronze: 0, nominated: 0, honor: 0 });

/**
 * Retourne les informations sur les anciennes éditions
 * @param user l'utilisateur qui demande les informations
 */
export async function archiveSummary(user: User): Promise<any> {
    // Init data
    const maxYear = getMaxArchiveEdition();
    const repo = getRepository(AgpaPhoto);
    const archivesSummary = [];

    // On récupère les meilleures photos de chaque éditions
    // Tri par award: diamond > gold > silver > bronze > nominated
    const photos = new Map<number, AgpaPhoto[]>();
    let sql = `SELECT p.*, a.award, a."categoryId" as "awardCategory", a."userId" from agpa_photo p
        INNER JOIN agpa_award a ON p.id = a."photoId"
        WHERE a."categoryId" = -2 AND p.year <= ${maxYear}
        ORDER BY p.year DESC,
            CASE a.award
                WHEN 'diamond' THEN 1
                WHEN 'gold' THEN 2
                WHEN 'sylver' THEN 3
                WHEN 'bronze' THEN 4
                WHEN 'nominated' THEN 5
                ELSE 6
            END ASC`;
    // On récupère les données
    let result = await repo.query(sql);
    for (const row of result) {
        const p = new AgpaPhoto();
        p.fromJSON(row);
        if (photos.has(p.year)) {
            photos.get(p.year).push(p);
        } else {
            photos.set(p.year, [p]);
        }
    }

    // On récupère les meilleurs photographes
    const authors = new Map<number, any[]>();
    sql = `SELECT a.year, a."userId" as id, u.username as firstname, a.award 
        FROM agpa_award a 
        INNER JOIN "user" u ON u.id = a."userId" 
        WHERE "categoryId"=-1 AND year <= ${maxYear}
        ORDER BY "year" DESC, a."award" DESC `;
    result = await repo.query(sql);
    for (const row of result) {
        if (authors.has(row.year)) {
            authors.get(row.year).push(row);
        } else {
            authors.set(row.year, [row]);
        }
    }

    // On récupère le palmarès de l'utilisateur pour chaque édition
    const palmares = new Map<number, any>();
    sql = `SELECT a.year, a.award, count(*) as total
        FROM agpa_award a
        WHERE a."userId" = ${user.id} AND year <= ${maxYear}
        GROUP BY year, award
        ORDER BY a.year DESC, a.award ASC`;
    result = await repo.query(sql);
    for (const row of result) {
        if (!palmares.has(row.year)) {
            palmares.set(row.year, emptyAwards());
        }
        palmares.get(row.year)[row.award] = +row.total;
    }

    // On récupère le nombre de photos de l'utilisateur par édition (filtre « Mes participations »)
    const myPhotos = new Map<number, number>();
    result = await repo.query(
        `SELECT year, count(*) AS total FROM agpa_photo WHERE "userId" = $1 AND year <= $2 GROUP BY year`,
        [user.id, maxYear]
    );
    for (const row of result) {
        myPhotos.set(row.year, +row.total);
    }

    // On récupère le total de photos et de participants par années
    sql = `SELECT year, count(*) AS photos, count(DISTINCT "userId") AS authors
        FROM agpa_photo WHERE year <= $1 AND "categoryId" > 0
        GROUP BY year ORDER BY year DESC`;
    result = await repo.query(sql, [maxYear]);
    for (const row of result) {
        const yearPhotos = photos.has(row.year) ? photos.get(row.year) : [];
        archivesSummary.push({
            year: row.year,
            totalPhotos: +row.photos,
            totalAuthors: +row.authors,
            myPhotos: myPhotos.get(row.year) ?? 0,
            bestPhoto: yearPhotos[0] ?? null,
            photos: yearPhotos,
            authors: authors.has(row.year) ? authors.get(row.year) : [],
            palmares: palmares.has(row.year) ? palmares.get(row.year) : null
        });
    }

    return archivesSummary;
}

/**
 * Retourne les informations sur une ancienne édition
 * @param year l'année de l'édition
 * @param user l'utilisateur qui demande les informations
 */
export async function archiveEdition(year: number, user: User): Promise<any> {
    // Init data
    const repo = getRepository(AgpaPhoto);
    const edition = await getMetaData(year);

    // On récupère les photos qui ont un award dans leur catégorie ou qui appartiennent à l'utilisateur
    // Tri par niveau d'award (diamond > gold > silver > bronze > nominated)
    let sql = `SELECT * FROM (
            SELECT DISTINCT ON (p.id) p.*, u.username, a.award as cat_award,
                COALESCE(
                    (p."scoreDetails"->'v2026'->>'rankInCategory')::int,
                    CASE a.award
                        WHEN 'diamond' THEN 1
                        WHEN 'gold' THEN 2
                        WHEN 'sylver' THEN 3
                        WHEN 'bronze' THEN 4
                        WHEN 'nominated' THEN 5
                        ELSE 1000
                    END
                ) as sort_rank
            FROM agpa_photo p
            INNER JOIN "user" u ON u.id = p."userId"
            LEFT JOIN agpa_award a ON p.id = a."photoId" AND a."categoryId" = p."categoryId"
            WHERE p.year=${year} AND p."categoryId" > 0 AND (a.award IS NOT NULL AND a.award != 'honor' OR p."userId" = ${user.id})
            ORDER BY p.id
        ) sub ORDER BY sort_rank ASC, sub."scoreV2026" DESC NULLS LAST, sub."scoreV2010" DESC NULLS LAST`;
    let result = await repo.query(sql);

    // On récupère les awards pour ces photos (uniquement awards dans la catégorie de la photo)
    const awardsSql = `SELECT a."photoId", a.award
        FROM agpa_award a
        INNER JOIN agpa_photo p ON p.id = a."photoId"
        WHERE p.year=${year} AND p."categoryId" > 0 AND a."categoryId" = p."categoryId" AND a.award != 'honor'`;
    const awardsResult = await repo.query(awardsSql);
    const awardsMap = new Map<number, string>();
    for (const row of awardsResult) {
        awardsMap.set(row.photoId, row.award);
    }

    // Set pour éviter les doublons
    const addedPhotos = new Set<number>();

    for (const row of result) {
        const p = new AgpaPhoto();
        p.fromJSON(row);

        // On initialise la catégorie si besoin
        if (!Object.hasOwn(edition.categories[p.categoryId], "photos")) {
            edition.categories[p.categoryId].photos = [];
            edition.categories[p.categoryId].userPhotos = [];
        }

        // Ajouter l'award si présent (la Map ne passe pas en JSON : on expose aussi « award »)
        const award = awardsMap.get(p.id);
        if (award) {
            p.awards.set(p.categoryId, award);
        }
        (p as any).award = award ?? null;

        // Ajouter aux photos de la catégorie (si a un award et pas déjà ajouté)
        if (award && !addedPhotos.has(p.id)) {
            edition.categories[p.categoryId].photos.push(p);
            addedPhotos.add(p.id);
        }

        // Ajouter aux photos de l'utilisateur
        if (p.user.id == user.id) {
            edition.categories[p.categoryId].userPhotos.push(p);
        }
    }

    // On récupère les meilleurs photographes
    const authors = [];
    sql = `SELECT a."userId" as id, u.username as firstname, a.award 
        FROM agpa_award a 
        INNER JOIN "user" u ON u.id = a."userId" 
        WHERE "categoryId"=-1 AND year=${year}
        ORDER BY "year" DESC, a."award" DESC `;
    result = await repo.query(sql);
    for (const row of result) {
        authors.push(row);
    }
    edition.authors = authors;

    // On récupère les statistiques sur la participation
    sql = `SELECT "categoryId", count (*) as "totalPhotos", count(distinct("userId")) as "totalUsers"
        FROM agpa_photo
        WHERE year=${year} AND "categoryId" > 0
        GROUP BY "categoryId"`;
    result = await repo.query(sql);
    for (const row of result) {
        edition.categories[row.categoryId].totalPhotos = +row.totalPhotos;
        edition.categories[row.categoryId].totalUsers = +row.totalUsers;
    }

    edition.highlights = await archiveHighlights(year, user, edition, authors);
    return edition;
}

/**
 * Calcule les chiffres clés et les faits marquants d'une édition passée.
 * Tout est lu en base (récompenses et points persistés), rien n'est recalculé.
 */
async function archiveHighlights(year: number, user: User, edition: any, authors: any[]): Promise<any> {
    const repo = getRepository(AgpaPhoto);

    // Chiffres clés
    const [totals] = await repo.query(
        `SELECT count(*) AS photos, count(DISTINCT "userId") AS authors
        FROM agpa_photo WHERE year = $1 AND "categoryId" > 0`,
        [year]
    );
    const [voters] = await repo.query(
        `SELECT count(DISTINCT "userId") AS total FROM agpa_vote WHERE year = $1 AND "categoryId" > 0`,
        [year]
    );
    const stats = {
        totalPhotos: +totals.photos,
        totalAuthors: +totals.authors,
        totalVoters: +voters.total,
        totalCategories: edition.categoriesOrders.length
    };

    // Classement de l'édition (points de palmarès persistés)
    const ranking = await palmaresData(year, year);
    // Pas de points enregistrés pour l'édition (colonne vide) : on n'affiche rien plutôt que « 0 points »
    const pointsOf = (userId: number) => ranking.find(e => e.userId === userId)?.totalPoints || null;

    // Meilleur photographe : le lauréat de la catégorie -1 (authors est trié diamond > gold > …)
    let bestPhotographer = null;
    if (authors.length > 0) {
        bestPhotographer = {
            userId: authors[0].id,
            username: authors[0].firstname,
            award: authors[0].award,
            points: pointsOf(authors[0].id)
        };
    }

    // Les deux premiers au classement, et leur écart
    let leader = null;
    let runnerUp = null;
    let pointsGap = null;
    if (ranking.length >= 2 && ranking[0].totalPoints > 0) {
        leader = { userId: ranking[0].userId, username: ranking[0].username, points: ranking[0].totalPoints };
        runnerUp = { userId: ranking[1].userId, username: ranking[1].username, points: ranking[1].totalPoints };
        pointsGap = leader.points - runnerUp.points;
    }

    // Le photographe le plus médaillé (diamant, or, argent, bronze, toutes catégories)
    const [medalled] = await repo.query(
        `SELECT a."userId", u.username, count(*) AS medals
        FROM agpa_award a
        INNER JOIN "user" u ON u.id = a."userId"
        WHERE a.year = $1 AND a.award IN ('diamond', 'gold', 'sylver', 'bronze')
        GROUP BY a."userId", u.username
        ORDER BY medals DESC, u.username ASC
        LIMIT 1`,
        [year]
    );
    const mostMedalled = medalled ? { userId: medalled.userId, username: medalled.username, medals: +medalled.medals } : null;

    // Meilleure photo (-2) et meilleur titre (-3)
    const specialBest = async (catId: number) => {
        const [row] = await repo.query(
            `SELECT p.id, p.year, p.filename, p.title, p."userId", p."categoryId", u.username, a.award
            FROM agpa_award a
            INNER JOIN agpa_photo p ON p.id = a."photoId"
            INNER JOIN "user" u ON u.id = p."userId"
            WHERE a.year = $1 AND a."categoryId" = $2
            ORDER BY a.award DESC
            LIMIT 1`,
            [year, catId]
        );
        return row ?? null;
    };
    const bestPhoto = await specialBest(-2);
    const bestTitle = await specialBest(-3);

    // La photo qui a récolté le plus de points de votes
    const [top] = await repo.query(
        `SELECT p.id, p.title, p.score, u.username
        FROM agpa_photo p
        INNER JOIN "user" u ON u.id = p."userId"
        WHERE p.year = $1 AND p."categoryId" > 0 AND p.score IS NOT NULL
        ORDER BY p.score DESC
        LIMIT 1`,
        [year]
    );
    const topScored = top && +top.score > 0 ? { id: top.id, title: top.title, username: top.username, points: +top.score } : null;

    // Les photographes dont c'est la première participation (pas de filtre sur les comptes inactifs)
    const newcomers = await repo.query(
        `SELECT f."userId", u.username
        FROM (SELECT "userId", MIN(year) AS first FROM agpa_photo GROUP BY "userId") f
        LEFT JOIN "user" u ON u.id = f."userId"
        WHERE f.first = $1
        ORDER BY u.username ASC`,
        [year]
    );
    const newParticipants = newcomers.filter(r => r.username).map(r => r.username);

    // Palmarès de l'utilisateur connecté
    const mine = await repo.query(
        `SELECT award, count(*) AS total FROM agpa_award WHERE year = $1 AND "userId" = $2 GROUP BY award`,
        [year, user.id]
    );
    let myAwards = null;
    if (mine.length > 0) {
        myAwards = emptyAwards();
        for (const row of mine) {
            myAwards[row.award] = +row.total;
        }
    }
    const [myCount] = await repo.query(
        `SELECT count(*) AS total FROM agpa_photo WHERE year = $1 AND "userId" = $2`,
        [year, user.id]
    );

    return {
        stats,
        bestPhotographer,
        leader,
        runnerUp,
        pointsGap,
        mostMedalled,
        bestPhoto,
        bestTitle,
        topScored,
        newParticipants,
        myAwards,
        myMedals: myAwards ? MEDALS.reduce((sum, m) => sum + myAwards[m], 0) : 0,
        myParticipated: +myCount.total > 0
    };
}

/**
 * Retourne les informations sur une catégorie d'une édition
 * @param year l'année de l'édition
 * @param catId l'id de la catégorie
 * @param user l'utilisateur qui demande les informations
 */
export async function archiveCategory(year: number, catId: number, user: User) {
    // Si l'utilisateur n'est pas admin, il n'a pas le droit de récupérer les archives de l'édition en cours
    if (user.isNot("admin")) {
        year = checkValidYear(year);
    }

    // Init data
    const repo = getRepository(AgpaPhoto);
    const category = await getMetaData(year);
    category.totalPhotos = 0;
    category.totalUsers = 0;
    category.photos = [];
    const users = new Set<number>();
    const photos = new Map<number, AgpaPhoto>();

    // On récupère les photos triées par classement dans la catégorie
    // Priorité de tri:
    // 1. rankInCategory (V2026) si disponible
    // 2. Sinon par niveau d'award (diamond > gold > silver > bronze > nominated)
    // 3. Puis par scoreV2026 ou scoreV2010 en fallback
    const sql = `SELECT p.*, u.username, a.award as cat_award
        FROM agpa_photo p
        INNER JOIN "user" u ON u.id = p."userId"
        LEFT JOIN agpa_award a ON a."photoId" = p.id AND a."categoryId" = p."categoryId"
        WHERE p.year=${year} AND p."categoryId"=${catId}
        ORDER BY
            COALESCE(
                (p."scoreDetails"->'v2026'->>'rankInCategory')::int,
                CASE a.award
                    WHEN 'diamond' THEN 1
                    WHEN 'gold' THEN 2
                    WHEN 'sylver' THEN 3
                    WHEN 'bronze' THEN 4
                    WHEN 'nominated' THEN 5
                    ELSE 1000
                END
            ) ASC,
            p."scoreV2026" DESC NULLS LAST,
            p."scoreV2010" DESC NULLS LAST`;
    const result = await repo.query(sql);

    // On récupère les awards séparément
    const awardsSql = `SELECT a."photoId", a.award, a."categoryId" as "awardCategory"
        FROM agpa_award a
        INNER JOIN agpa_photo p ON p.id = a."photoId"
        WHERE p.year=${year} AND p."categoryId"=${catId}`;
    const awardsResult = await repo.query(awardsSql);
    const awardsMap = new Map<number, Array<{award: string, awardCategory: number}>>();
    for (const row of awardsResult) {
        if (!awardsMap.has(row.photoId)) {
            awardsMap.set(row.photoId, []);
        }
        awardsMap.get(row.photoId).push({ award: row.award, awardCategory: row.awardCategory });
    }

    // On construit la liste des photos dans l'ordre du classement
    for (const row of result) {
        const p = new AgpaPhoto();
        p.fromJSON(row);

        // Ajouter les awards
        const photoAwards = awardsMap.get(p.id) || [];
        for (const award of photoAwards) {
            p.awards.set(award.awardCategory, award.award);
        }

        photos.set(p.id, p);

        if (!users.has(p.user.id)) {
            category.totalUsers += 1;
            users.add(p.user.id);
        }
    }
    category.photos = Array.from(photos.values());
    category.totalPhotos = category.photos.length;

    return category;
}
