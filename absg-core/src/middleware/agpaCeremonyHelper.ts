import { AgpaPhoto } from "../entities";
import { getRepository } from "./database";
import { photoInCompetitionSql } from "./agpaPhotoDiscussionHelper";
import { getMetaData } from "./agpaCommonHelpers";

/**
 * Récupère les informations pour présenter la cérémony des AGPA en ligne
 * @param year
 */
export async function ceremonyData(year: number) {
    // On récupère les photos
    const repo = getRepository(AgpaPhoto);
    const edition = await getMetaData(year);

    // Init data
    edition.authors = [];
    edition.stats = { totalPhotos: 0, totalAuthors: 0 };

    for (const catId in edition.categories) {
        edition.categories[catId].nominated = [];
    }

    // On récupère les photos de chaque catégories
    let sql = `SELECT p.*, a.award, a."categoryId" as "awardCategory", u.username 
        FROM agpa_award a
        LEFT JOIN agpa_photo p ON p.id = a."photoId"
        INNER JOIN "user" u ON u.id = p."userId" 
        WHERE a.year=${year} 
        ORDER BY a."categoryId" ASC, a.award DESC`;
    // On récupère les données, on ne conserve que les 5 meilleures photos par catégories
    const result = await repo.query(sql);
    for (const p of result) {
        if (p.award === "honor") {
            // La catégorie "AGPA d'honneur" n'existe qu'à partir de 2018, mais des AGPA d'honneur ont été décernés avant
            if (!Object.hasOwn(edition.categories, "-4")) {
                edition.categories[-4] = { id: -4, title: "AGPA d'honneur", nominated: [] };
            }
            edition.categories[-4].nominated.push(p);
        } else {
            edition.categories[p.awardCategory].nominated.push(p);
        }
    }

    // On récupère les meilleurs photographes
    sql = `SELECT a."userId", u.username, a.award
        FROM agpa_award a 
        INNER JOIN "user" u ON u.id = a."userId" 
        WHERE "categoryId"=-1 AND year=${year}
        ORDER BY "year" DESC, a."award" DESC `;
    edition.categories[-1].nominated = await repo.query(sql);

    sql = `SELECT DISTINCT(p."userId"), u.username, pe.sex
        FROM agpa_photo p
        INNER JOIN "user" u ON u.id = p."userId"
        LEFT JOIN person pe ON pe.id = u."personId"
        WHERE p.year=${year}`;
    edition.authors = await repo.query(sql);

    // Séquence musicale du palmarès "Meilleur photographe" : podium + pêle-mêle des autres participants
    sql = `SELECT p.id, p."userId", p.filename, p.title, p."categoryId", u.username
        FROM agpa_photo p
        INNER JOIN "user" u ON u.id = p."userId"
        WHERE p.year=${year} AND ${photoInCompetitionSql("p")}
        ORDER BY p."rankingV2026" ASC NULLS LAST, p."rankingV2010" ASC NULLS LAST,
            p."scoreV2026" DESC NULLS LAST, p."scoreV2010" DESC NULLS LAST`;
    const photosByUser = new Map<number, any[]>();
    for (const p of await repo.query(sql)) {
        if (!photosByUser.has(p.userId)) {
            photosByUser.set(p.userId, []);
        }
        photosByUser.get(p.userId).push(p);
    }
    const podium = edition.categories[-1].nominated.slice(0, 3);
    edition.bestPhotographers = podium.map((a: any, idx: number) => ({
        rank: idx + 1,
        userId: a.userId,
        username: a.username,
        award: a.award,
        // Les meilleures photos, de la meilleure à la moins bonne
        photos: (photosByUser.get(a.userId) ?? []).slice(0, 8)
    }));
    edition.otherParticipants = [...photosByUser.entries()]
        .filter(([userId]) => !podium.some((a: any) => a.userId === userId))
        .map(([userId, photos]) => ({ userId, username: photos[0].username, photo: photos[0] }));

    // On récupère les données
    sql = `SELECT year, COUNT(DISTINCT(id)) AS total FROM agpa_photo GROUP BY year ORDER BY year ASC`;
    edition.stats.totalPhotos = await repo.query(sql);
    sql = `SELECT year, COUNT(DISTINCT("userId")) AS total FROM agpa_photo GROUP BY year ORDER BY year ASC`;
    edition.stats.totalAuthors = await repo.query(sql);

    return edition;
}
