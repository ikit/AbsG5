import { AgpaPhoto, Parameter } from "../entities";
import { AgpaContext } from "./model/AgpaContext";
import { getRepository } from "./database";
import { AgpaPhase } from "./model/AgpaPhase";
import { AgpaPhasesSchedule, buildPhases, resolveSchedule } from "./agpaPhasesSchedule";

export const agpaCtx = new AgpaContext();

/**
 * Calcule l'année de l'édition en fonction de la date courante
 * @return l'année de l'édition en cours
 */
export function getCurrentEdition(): number {
    // DEBUG: Si la variable d'environnement AGPA_FORCE_EDITION est définie, on force l'édition
    if (process.env.AGPA_FORCE_EDITION) {
        const forcedEdition = parseInt(process.env.AGPA_FORCE_EDITION, 10);
        if (!isNaN(forcedEdition) && forcedEdition >= 2006) {
            return forcedEdition;
        }
    }

    // Timeline d'une édition:
    // - Phase 1-4: 1er octobre année N → cérémonie (décembre N ou janvier N+1)
    // - Phase 5: Fin cérémonie → fin janvier année N+1
    // - Interlude: Février-Septembre → affichage "prochaine édition année N+1"
    // - Phase 1 nouvelle édition: 1er octobre année N+1

    const date = new Date();
    const currentYear = date.getFullYear();
    const currentMonth = date.getMonth(); // 0-11

    // Si on est entre février et septembre (mois 1-8), on est dans l'interlude
    // On affiche donc l'édition qui démarrera en octobre
    if (currentMonth >= 1 && currentMonth <= 8) {
        return currentYear;
    }

    // Si on est en octobre, novembre, décembre ou janvier
    // On est dans l'édition de l'année où a démarré le 1er octobre
    if (currentMonth >= 9) {
        // Octobre, novembre, décembre de l'année N = édition N
        return currentYear;
    } else {
        // Janvier de l'année N+1 = édition N (phase 5)
        return currentYear - 1;
    }
}

/**
 * Retourne la dernière édition commencée. Une édition démarre le 1er octobre et dure jusqu'à fin septembre
 * de l'année suivante (contrairement à getCurrentEdition, qui annonce la prochaine édition dès février).
 * @param now la date de référence (aujourd'hui par défaut)
 */
export function getLastStartedEdition(now: Date = new Date()): number {
    if (process.env.AGPA_FORCE_EDITION) {
        const forcedEdition = parseInt(process.env.AGPA_FORCE_EDITION, 10);
        if (!isNaN(forcedEdition) && forcedEdition >= 2006) {
            return forcedEdition;
        }
    }
    return now.getMonth() >= 9 ? now.getFullYear() : now.getFullYear() - 1;
}

/**
 * Vérifie que l'année est une année valide pour les AGPA.
 * @param year l'année à tester, retourne l'année de l'édition en cours sinon
 */
export function checkValidYear(year, defaultYear: number = null): number {
    const currentYear = getCurrentEdition();
    if (!Number.isInteger(year) || year < 2006 || year >= currentYear) {
        year = defaultYear ? checkValidYear(defaultYear) : currentYear;
    }
    return year;
}

/**
 * Récupère le calendrier de l'édition courante (à l'heure de Paris), réglé par les admins
 */
export async function getPhasesSchedule(): Promise<AgpaPhasesSchedule> {
    const parameters = await getRepository(Parameter).query(`SELECT * FROM parameter WHERE key LIKE 'agpa%';`);
    return resolveSchedule(parameters, getCurrentEdition());
}

/**
 * Calcule les phases pour l'édition courante
 *   1 : enregistrement des oeuvres
 *   2 : vérification des photos
 *   3 : votes
 *   4 : calculs et préparation de la cérémonie
 *   5 : post cérémonie
 * @return la liste des phases
 */
export async function getPhasesBoundaries(): Promise<AgpaPhase[]> {
    return buildPhases(await getPhasesSchedule());
}

/**
 * initPhotosData
 * Crée le "contexte" pour une édition des agpa, c'est à dire l'ensemble des données concernant l'édition
 *
 * @param date, la date à prendre en compte pour l'édition
 * @return le "contexte"
 */
export async function initAGPAContext(date: Date) {
    return agpaCtx.checkForReset(date.getFullYear());
}

/**
 * getMetaData
 * Récupère toutes les informations concernant une édition
 *
 * @return
 */
export async function getMetaData(year = null, force = false): Promise<any> {
    const repo = getRepository(AgpaPhoto);
    const currentYear = getCurrentEdition();
    year = force ? year : checkValidYear(year);

    const data = {
        year, // L'année de l'édition en cours
        maxYear: currentYear - 1, // L'année max pour les archives
        minYear: 2006,
        boudaries: await getPhasesBoundaries(),
        categoriesOrders: [], // La liste ordonnées des (id des) catégories de l'année en cours
        categories: {}, // Données sur chaques catégories,
        phase: null // La phase en cours
    };

    // On en déduis la phase actuelle pour l'édition en cours
    const date = new Date();
    for (const p of data.boudaries) {
        if (date > p.startDate) {
            data.phase = p.id;
        }
    }

    // On récupère les données des catégories
    let sql = `SELECT c.* , v.title as "vTitle", v.description as "vDescription"
        FROM agpa_category c
        LEFT JOIN agpa_category_variation v ON v.id = c.id AND v.year = ${year}
        WHERE (c.to IS NULL OR c.to >= ${year}) AND c.from <= ${year}
        ORDER BY c."order"`;
    let result = await repo.query(sql);

    for (const row of result) {
        if (row.id > 0) {
            data.categoriesOrders.push(row.id);
        }
        data.categories[row.id] = {
            id: row.id,
            title: row.id === 8 ? row.vTitle : row.title,
            description: row.id === 8 ? row.vDescription : row.description,
            color: row.color,
            totalUsers: 0,
            totalPhotos: 0
        };
    }

    sql = `SELECT "categoryId", count (*) as "totalPhotos", count(distinct("userId")) as "totalUsers"
        FROM agpa_photo
        WHERE year=${year} AND "categoryId" > 0
        GROUP BY "categoryId"`;
    result = await repo.query(sql);
    for (const row of result) {
        data.categories[row.categoryId].totalUsers = row.totalUsers;
        data.categories[row.categoryId].totalPhotos = row.totalPhotos;
    }
    return data;
}
/**
 * Calcule la phase de l'édition en cours
 * @return la phase de l'édition en cours
 */
export function getCurrentPhase(): number {
    agpaCtx.checkForReset();
    return agpaCtx.phase;
}

/**
 * Calcule l'année de la dernière édition publiable dans les archives
 * Tiens compte de la phase de l'édition courante.
 * @return l'année de la dernière édition
 */
export function getMaxArchiveEdition(): number {
    return getCurrentPhase() < 5 ? getCurrentEdition() - 1 : getCurrentEdition();
}
