import { User, LogModule, AgpaPhoto, AgpaCategory, AgpaAwardType } from "../entities";
import { getMaxArchiveEdition, getCurrentEdition, getMetaData } from "../middleware/agpaCommonHelpers";
import { archiveSummary, archiveEdition, archiveCategory } from "../middleware/agpaArchiveHelper";
import {
    monitoringStats,
    p4AgpaAttribution,
    p4CheckVotes,
    p4ComputeNotes,
    p4DiamondAttribution,
    p4HonorAttribution
} from "../middleware/agpaAlgorithmV2010";
import {
    computeScoresV2026,
    p4AgpaAttributionV2026,
    p4DiamondAttributionV2026,
    p4HonorAttributionV2026,
    monitoringStatsV2026
} from "../middleware/agpaAlgorithmV2026";
import { palmaresData } from "../middleware/agpaPalmaresHelper";
import { palmaresPoints } from "../middleware/agpaPalmaresPoints";
import { buildHonors } from "../middleware/agpaHonorsHelper";
import { ceremonyData } from "../middleware/agpaCeremonyHelper";
import { collectEditionCandidates, slidingCandidates, BADGES_FIRST_YEAR, badgeTitle, badgeTitlesFor, pickDistinctBadges, badgeRarityRank, analyzeSlidingProfiles, StoredBadge, UserData, UserProfiles, YearData } from "../middleware/agpaVoteProfilesHelper";
import { EditionExtras, EXTRA_BADGES } from "../middleware/agpaExtraBadgesHelper";
import { BadgeCandidate, HistoryEntry, LinkGroup } from "../middleware/agpaBadgeSelectionHelper";
import { groupBadgesHolders } from "../middleware/agpaBadgesHoldersHelper";
import { buildFamilyBook, FAMILY_BOOK_FAMILIES, hasLeftFamily, honoraryTitleOf, yearOf } from "../middleware/familyBookHelper";
import { getBadgeMetadata } from "../middleware/agpaBadgesMetadata";
import { BadRequestError, ForbiddenError, NotFoundError } from "routing-controllers";
import {
    mergePhotoDiscussion,
    isPhotoExcluded,
    photoInCompetitionSql,
    appendSystemMessage,
    planPhotoMove,
    AGPA_MAX_PHOTOS_PER_CATEGORY
} from "../middleware/agpaPhotoDiscussionHelper";
import { logger } from "../middleware/logger";
import { Equal } from "typeorm";
import { getRepository } from "../middleware/database";
import { saveImage, shuffleArray } from "../middleware/commonHelper";
import * as path from "path";
import * as fs from "fs";
import { websocketService, WSMessageType } from "./WebsocketService";
import { agpaBadgeService } from "./AgpaBadgeService";

// Petit côté des vignettes AGPA : elles sont affichées en object-fit: cover dans des cases
// d'environ 300px, il faut donc ~600px pour rester nettes sur écran haute densité.
const AGPA_THUMB_MIN_SIDE = 600;

/**
 * Type d'algorithme de calcul des scores AGPA
 * - V2010: Algorithme historique basé sur la "Note G" (gscore)
 * - V2026: Nouvel algorithme basé sur la moyenne des rangs par famille
 */
export type AgpaAlgorithmVersion = "V2010" | "V2026";

// Colonnes du fichier palmares.csv de l'export « Données »
/**
 * Dernière édition attribuée avec l'algorithme V2010 : ses AGPA (et ceux des éditions antérieures)
 * sont figés et ne sont jamais recalculés.
 */
const LAST_V2010_EDITION = 2025;

const PALMARES_EXPORT_COLUMNS = ["year", "userId", "username", "diamond", "gold", "sylver", "bronze", "nominated", "honor", "points"];

/**
 * Retire d'une photo ses votes, notes et classements : ils peuvent être calculés pendant les votes
 * (supervision) et ne doivent pas être visibles des participants avant la cérémonie.
 * @param photo la ligne de la table agpa_photo
 */
export function withoutScores(photo: any) {
    const copy = { ...photo };
    for (const field of ["votes", "votesTitle", "score", "scoreV2010", "rankingV2010", "scoreV2026", "rankingV2026", "scoreDetails"]) {
        delete copy[field];
    }
    return copy;
}

/**
 * Icône, couleur et description d'un badge (badges historiques et badges complémentaires)
 * @param badgeName le nom du badge
 */
function badgeMeta(badgeName: string): { icon: string; color: string; description: string } {
    const meta = getBadgeMetadata(badgeName) ?? EXTRA_BADGES[badgeName];
    return { icon: meta?.icon ?? "fas fa-award", color: meta?.color ?? "#c9a24a", description: meta?.description ?? "" };
}

class AgpaService {
    photoRepo = null;
    catRepo = null;
    /**
     * Initialisation du service
     */
    initService() {
        this.photoRepo = getRepository(AgpaPhoto);
        this.catRepo = getRepository(AgpaCategory);
    }

    /**
     * Retourne la liste des éditions disponibles avec leur statut
     * @returns Liste des éditions avec année, phase, et statistiques de base
     */
    async getEditionsList(): Promise<{
        editions: Array<{
            year: number;
            phase: number | null;
            totalPhotos: number;
            totalVotes: number;
            totalParticipants: number;
            hasAwards: boolean;
        }>;
        currentYear: number;
        maxArchiveYear: number;
    }> {
        const currentYear = getCurrentEdition();
        const maxArchiveYear = getMaxArchiveEdition();

        // Récupérer les statistiques pour chaque année depuis 2006
        const sql = `
            SELECT
                p.year,
                COUNT(DISTINCT p.id) as "totalPhotos",
                COUNT(DISTINCT p."userId") as "totalParticipants",
                COALESCE((SELECT COUNT(*) FROM agpa_vote v WHERE v.year = p.year), 0) as "totalVotes",
                EXISTS(SELECT 1 FROM agpa_award a WHERE a.year = p.year) as "hasAwards"
            FROM agpa_photo p
            WHERE p.year >= 2006
            GROUP BY p.year
            ORDER BY p.year DESC
        `;

        const rawEditions = await this.catRepo.query(sql);

        // Pour l'année courante, calculer la phase
        const currentPhaseData = await getMetaData(currentYear, true);

        const editions = rawEditions.map((e: any) => ({
            year: e.year,
            phase: e.year === currentYear ? currentPhaseData.phase : (e.year <= maxArchiveYear ? 5 : null),
            totalPhotos: parseInt(e.totalPhotos),
            totalVotes: parseInt(e.totalVotes),
            totalParticipants: parseInt(e.totalParticipants),
            hasAwards: e.hasAwards
        }));

        return {
            editions,
            currentYear,
            maxArchiveYear
        };
    }

    /**
     * Retourne les étapes de calcul V2026 pour une édition donnée
     * Permet de visualiser le processus de calcul étape par étape
     * @param year l'année de l'édition
     */
    async getV2026CalculationSteps(year: number): Promise<{
        year: number;
        categories: Record<number, {
            categoryId: number;
            categoryName: string;
            totalPhotos: number;
            photos: Array<{
                photoId: number;
                title: string;
                authorId: number;
                authorName: string;
                authorFamily: string;
                families: {
                    gueudelot: { votes: number; points: number; rank: number };
                    guibert: { votes: number; points: number; rank: number };
                    guyomard: { votes: number; points: number; rank: number };
                };
                avgRank: number;
                scoreV2026: number;
                rankInCategory: number;
                award: string | null;
            }>;
        }>;
        globalRanking: Array<{
            rank: number;
            photoId: number;
            title: string;
            categoryId: number;
            categoryName: string;
            authorId: number;
            authorName: string;
            scoreV2026: number;
            avgRank: number;
            award: string | null;
        }>;
    }> {
        // Récupérer les données des photos avec leurs scoreDetails V2026
        const sql = `
            SELECT
                p.id as "photoId",
                p.title,
                p."categoryId",
                p."userId" as "authorId",
                p."scoreV2026",
                p."scoreDetails",
                p."rankingV2026",
                u.username as "authorName",
                u."rootFamily" as "authorFamily",
                c.title as "categoryName",
                a.award
            FROM agpa_photo p
            INNER JOIN "user" u ON u.id = p."userId"
            INNER JOIN agpa_category c ON c.id = p."categoryId"
            LEFT JOIN agpa_award a ON a."photoId" = p.id AND a.year = p.year AND a."categoryId" = p."categoryId"
            WHERE p.year = $1 AND p."categoryId" > 0 AND ${photoInCompetitionSql("p")}
            ORDER BY p."categoryId", COALESCE((p."scoreDetails"->'v2026'->>'rankInCategory')::int, 999)
        `;

        const photos = await this.catRepo.query(sql, [year]);

        // Récupérer les catégories
        const categoriesQuery = `
            SELECT c.id, c.title
            FROM agpa_category c
            WHERE c.id > 0 AND (c.to IS NULL OR c.to >= $1) AND c.from <= $1
            ORDER BY c."order"
        `;
        const categories = await this.catRepo.query(categoriesQuery, [year]);

        // Construire la structure par catégorie
        const categoriesData: Record<number, any> = {};

        for (const cat of categories) {
            categoriesData[cat.id] = {
                categoryId: cat.id,
                categoryName: cat.title,
                totalPhotos: 0,
                photos: []
            };
        }

        // Remplir les photos par catégorie
        for (const photo of photos) {
            if (!categoriesData[photo.categoryId]) continue;

            const v2026Details = photo.scoreDetails?.v2026 || {
                gueudelot: { votes: 0, points: 0, rank: 0 },
                guibert: { votes: 0, points: 0, rank: 0 },
                guyomard: { votes: 0, points: 0, rank: 0 },
                avgRank: 0,
                rankInCategory: null
            };

            categoriesData[photo.categoryId].photos.push({
                photoId: photo.photoId,
                title: photo.title || "(sans titre)",
                authorId: photo.authorId,
                authorName: photo.authorName,
                authorFamily: photo.authorFamily || "autre",
                families: {
                    gueudelot: v2026Details.gueudelot || { votes: 0, points: 0, rank: 0 },
                    guibert: v2026Details.guibert || { votes: 0, points: 0, rank: 0 },
                    guyomard: v2026Details.guyomard || { votes: 0, points: 0, rank: 0 }
                },
                avgRank: v2026Details.avgRank || 0,
                scoreV2026: photo.scoreV2026 || 0,
                rankInCategory: v2026Details.rankInCategory || null,
                award: photo.award || null
            });

            categoriesData[photo.categoryId].totalPhotos++;
        }

        // Construire le classement global
        const globalRanking = photos
            .filter(p => p.scoreV2026 !== null)
            .sort((a, b) => (a.rankingV2026 || 999) - (b.rankingV2026 || 999))
            .map((photo, index) => ({
                rank: photo.rankingV2026 || index + 1,
                photoId: photo.photoId,
                title: photo.title || "(sans titre)",
                categoryId: photo.categoryId,
                categoryName: photo.categoryName,
                authorId: photo.authorId,
                authorName: photo.authorName,
                scoreV2026: photo.scoreV2026 || 0,
                avgRank: photo.scoreDetails?.v2026?.avgRank || 0,
                award: photo.award || null
            }));

        return {
            year,
            categories: categoriesData,
            globalRanking
        };
    }

    /**
     * Retourne les votes organisés par votant pour une édition
     * @param year l'année de l'édition
     */
    async getVotesByVoter(year: number): Promise<{
        year: number;
        voters: Array<{
            voterId: number;
            voterName: string;
            voterFamily: string;
            totalVotes: number;
            totalPoints: number;
            votesByCategory: Record<number, Array<{
                photoId: number;
                photoTitle: string;
                authorId: number;
                authorName: string;
                authorFamily: string;
                score: number;
            }>>;
            votesForFamily: {
                gueudelot: { votes: number; points: number };
                guibert: { votes: number; points: number };
                guyomard: { votes: number; points: number };
            };
        }>;
    }> {
        const sql = `
            SELECT
                v.id as "voteId",
                v."userId" as "voterId",
                v."photoId",
                v."categoryId",
                v.score,
                voter.username as "voterName",
                voter."rootFamily" as "voterFamily",
                p.title as "photoTitle",
                p."userId" as "authorId",
                author.username as "authorName",
                author."rootFamily" as "authorFamily"
            FROM agpa_vote v
            INNER JOIN "user" voter ON voter.id = v."userId"
            INNER JOIN agpa_photo p ON p.id = v."photoId"
            INNER JOIN "user" author ON author.id = p."userId"
            WHERE v.year = $1 AND v.score > 0
            ORDER BY v."userId", v."categoryId", v.score DESC
        `;

        const votes = await this.catRepo.query(sql, [year]);

        // Grouper par votant
        const votersMap: Map<number, any> = new Map();

        for (const vote of votes) {
            if (!votersMap.has(vote.voterId)) {
                votersMap.set(vote.voterId, {
                    voterId: vote.voterId,
                    voterName: vote.voterName,
                    voterFamily: vote.voterFamily || "autre",
                    totalVotes: 0,
                    totalPoints: 0,
                    votesByCategory: {},
                    votesForFamily: {
                        gueudelot: { votes: 0, points: 0 },
                        guibert: { votes: 0, points: 0 },
                        guyomard: { votes: 0, points: 0 }
                    }
                });
            }

            const voter = votersMap.get(vote.voterId);
            voter.totalVotes++;
            voter.totalPoints += vote.score;

            // Ajouter au vote par catégorie
            if (!voter.votesByCategory[vote.categoryId]) {
                voter.votesByCategory[vote.categoryId] = [];
            }
            voter.votesByCategory[vote.categoryId].push({
                photoId: vote.photoId,
                photoTitle: vote.photoTitle || "(sans titre)",
                authorId: vote.authorId,
                authorName: vote.authorName,
                authorFamily: vote.authorFamily || "autre",
                score: vote.score
            });

            // Compter les votes par famille d'auteur
            const authorFamily = (vote.authorFamily || "").toLowerCase();
            if (authorFamily === "gueudelot" || authorFamily === "guibert" || authorFamily === "guyomard") {
                voter.votesForFamily[authorFamily].votes++;
                voter.votesForFamily[authorFamily].points += vote.score;
            }
        }

        return {
            year,
            voters: Array.from(votersMap.values())
        };
    }

    /**
     * Retourne l'évolution du palmarès glissant sur toutes les fenêtres 3 ans
     */
    async getSlidingPalmaresEvolution(): Promise<{
        windows: Array<{
            windowStart: number;
            windowEnd: number;
            rankings: Array<{
                rank: number;
                userId: number;
                username: string;
                rootFamily: string;
                totalPoints: number;
                golds: number;
                sylvers: number;
                bronzes: number;
                diamonds: number;
                previousRank: number | null;
                rankChange: number | null;
            }>;
        }>;
    }> {
        const maxYear = getMaxArchiveEdition();
        const windows: Array<any> = [];

        // Pour chaque fenêtre de 3 ans (à partir de 2008 = première fenêtre complète 2006-2008)
        for (let endYear = 2008; endYear <= maxYear; endYear++) {
            const startYear = endYear - 2;

            // Récupérer le palmarès de cette fenêtre
            const palmares = await palmaresData(startYear, endYear);

            // Construire le classement avec changement de rang par rapport à la fenêtre précédente
            const previousWindow = windows.length > 0 ? windows[windows.length - 1] : null;
            const previousRankMap = new Map<number, number>();
            if (previousWindow) {
                previousWindow.rankings.forEach((r: any) => {
                    previousRankMap.set(r.userId, r.rank);
                });
            }

            const rankings = palmares.map((entry: any, index: number) => {
                const currentRank = index + 1;
                const previousRank = previousRankMap.get(entry.userId) || null;
                let rankChange: number | null = null;
                if (previousRank !== null) {
                    rankChange = previousRank - currentRank; // positif = montée
                }

                return {
                    rank: currentRank,
                    userId: entry.userId,
                    username: entry.username,
                    rootFamily: entry.rootFamily || "autre",
                    totalPoints: entry.totalPoints || 0,
                    golds: entry.awards?.gold || 0,
                    sylvers: entry.awards?.sylver || 0,
                    bronzes: entry.awards?.bronze || 0,
                    diamonds: entry.awards?.diamond || 0,
                    previousRank,
                    rankChange
                };
            });

            windows.push({
                windowStart: startYear,
                windowEnd: endYear,
                rankings
            });
        }

        return { windows };
    }

    /**
     * Retourne les informations sur les anciennes éditions
     * @param user l'utilisateur qui demande les informations
     */
    getArchiveSummary(user: User) {
        return archiveSummary(user);
    }

    /**
     * Retourne les informations sur une ancienne édition
     * @param year l'année de l'édition
     * @param user l'utilisateur qui demande les informations
     */
    getArchiveEdition(year: number, user: User) {
        if (year >= 2006 && year <= getMaxArchiveEdition()) {
            return archiveEdition(year, user);
        }
        return null;
    }

    /**
     * Retourne les informations sur une catégorie d'une édition
     * @param year l'année de l'édition
     * @param catId l'id de la catégorie
     * @param user l'utilisateur qui demande les informations
     */
    getArchiveCategory(year: number, catId: number, user: User) {
        if (year >= 2006 && year <= getMaxArchiveEdition()) {
            return archiveCategory(year, catId, user);
        }
        return null;
    }

    /**
     * Récupère toutes les statistiques "palmarès" de l'ensemble des éditions
     */
    getPalmaresData() {
        return palmaresData();
    }

    /**
     * Récupère un échantillon aléatoire (10) parmi les meilleures photos (top 50) d'un utilisateur
     * pour le mini-diaporama du palmarès. Top 50 = trié par récompense puis score décroissant.
     */
    async getMyBestPhotos(userId: number, sampleSize: number = 10, poolSize: number = 50) {
        const repo = getRepository(AgpaPhoto);
        const sql = `
            SELECT * FROM (
                SELECT p.year, p.filename, p.title, p.score, a.award, c.title as "catTitle"
                FROM agpa_award a
                INNER JOIN agpa_photo p ON a."photoId" = p.id
                INNER JOIN agpa_category c ON a."categoryId" = c.id
                WHERE a."userId" = $1
                  AND p.filename IS NOT NULL
                  AND a.award IN ('diamond', 'gold', 'sylver', 'bronze', 'nominated')
                ORDER BY
                  CASE a.award
                    WHEN 'diamond' THEN 5
                    WHEN 'gold' THEN 4
                    WHEN 'sylver' THEN 3
                    WHEN 'bronze' THEN 2
                    WHEN 'nominated' THEN 1
                    ELSE 0
                  END DESC,
                  p.score DESC NULLS LAST,
                  p.year DESC
                LIMIT $2
            ) top
            ORDER BY RANDOM()
            LIMIT $3
        `;
        return await repo.query(sql, [userId, poolSize, sampleSize]);
    }

    /**
     * Participants ayant au moins une récompense dans une édition terminée (sélecteur de la Salle des honneurs)
     */
    async getHonorsParticipants() {
        const rows = await this.catRepo.query(`
            SELECT DISTINCT u.id, u.username, u."rootFamily"
            FROM agpa_award a
            INNER JOIN "user" u ON u.id = a."userId"
            WHERE a.year <= $1
            ORDER BY u.username
        `, [getMaxArchiveEdition()]);
        return rows.map((r: any) => ({ id: Number(r.id), username: r.username, rootFamily: r.rootFamily }));
    }

    /**
     * Salle des honneurs : les photos primées ou nominées d'un participant, par édition terminée,
     * avec leurs récompenses et le détail des votes (points, plumes, votants, répartition par famille)
     * @param userId l'identifiant du participant
     */
    async getHonors(userId: number) {
        const user = await this.catRepo.query(`SELECT id, username, "rootFamily" FROM "user" WHERE id = $1`, [userId]);
        if (!user.length) {
            throw new BadRequestError("Participant inconnu");
        }
        const awards = await this.catRepo.query(`
            SELECT a.year, a.award, a.points, a."categoryId" as "awardCategoryId", ac.title as "awardCategoryTitle",
                p.id as "photoId", p.title, p.filename, p."categoryId", c.title as "categoryTitle", c.color as "categoryColor"
            FROM agpa_award a
            INNER JOIN agpa_category ac ON ac.id = a."categoryId"
            LEFT JOIN agpa_photo p ON p.id = a."photoId"
            LEFT JOIN agpa_category c ON c.id = p."categoryId"
            WHERE a."userId" = $1 AND a.year <= $2
        `, [userId, getMaxArchiveEdition()]);
        const photoIds = [...new Set(awards.filter((a: any) => a.photoId).map((a: any) => Number(a.photoId)))];
        let votes = [];
        let voters = [];
        if (photoIds.length > 0) {
            // Étoiles : catégories normales, score > 0 ; plumes : votes "Meilleur titre" (catégorie -3)
            votes = await this.catRepo.query(`
                SELECT v."photoId", u."rootFamily" as family,
                    COUNT(*) FILTER (WHERE v."categoryId" > 0 AND v.score > 0) as votes,
                    COALESCE(SUM(v.score) FILTER (WHERE v."categoryId" > 0 AND v.score > 0), 0) as points,
                    COUNT(*) FILTER (WHERE v."categoryId" = -3) as feathers
                FROM agpa_vote v
                INNER JOIN "user" u ON u.id = v."userId"
                WHERE v."photoId" = ANY($1)
                GROUP BY v."photoId", u."rootFamily"
            `, [photoIds]);
            voters = await this.catRepo.query(`
                SELECT v."photoId", COUNT(DISTINCT v."userId") as voters
                FROM agpa_vote v
                WHERE v."photoId" = ANY($1) AND (v."categoryId" = -3 OR (v."categoryId" > 0 AND v.score > 0))
                GROUP BY v."photoId"
            `, [photoIds]);
        }
        return {
            user: { id: Number(user[0].id), username: user[0].username, rootFamily: user[0].rootFamily },
            editions: buildHonors(awards, votes, voters, palmaresPoints)
        };
    }

    /**
     * Récupère les statistiques "palmarès glissant" pour les 3 dernières éditions
     * avec calcul de la variation du rang par rapport à la période précédente (décalée d'une édition)
     */
    async getSlidingPalmaresData(yearFrom?: number, yearTo?: number) {
        const lastEdition = getMaxArchiveEdition();
        let maxYear = yearTo || lastEdition;
        let fromYear = yearFrom || Math.max(2006, maxYear - 2); // 3 dernières années
        // Une fenêtre qui déborde sur l'édition en cours (pas encore attribuée) est ramenée
        // sur les dernières éditions attribuées, en gardant sa durée
        if (maxYear > lastEdition && fromYear < maxYear) {
            fromYear = Math.max(2006, fromYear - (maxYear - lastEdition));
            maxYear = lastEdition;
        }

        // Palmarès de la période actuelle
        const currentPalmares = await palmaresData(fromYear, maxYear);

        // Palmarès de la période précédente (même fenêtre, décalée d'une édition)
        const prevFromYear = Math.max(2006, fromYear - 1);
        const prevToYear = maxYear - 1;
        const previousPalmares = prevToYear >= 2006 ? await palmaresData(prevFromYear, prevToYear) : [];

        // Créer un mapping userId -> rang pour la période précédente
        const previousRankMap = new Map();
        previousPalmares.forEach((entry, index) => {
            previousRankMap.set(entry.userId, index + 1);
        });

        // Ajouter l'info de variation de rang pour chaque participant
        const palmaresWithRankChange = currentPalmares.map((entry, index) => {
            const currentRank = index + 1;
            const previousRank = previousRankMap.get(entry.userId);

            let rankChange = null;
            if (previousRank !== undefined) {
                // Calcul: négatif = descente, positif = montée
                // Ex: 4ème -> 6ème = +2 (descente de 2 places)
                // Ex: 6ème -> 4ème = -2 (montée de 2 places)
                rankChange = currentRank - previousRank;
            }
            // Si previousRank === undefined, c'est un nouveau participant

            return {
                ...entry,
                rankChange: rankChange
            };
        });

        return {
            palmares: palmaresWithRankChange,
            yearFrom: fromYear,
            yearTo: maxYear,
            previousYearFrom: prevFromYear,
            previousYearTo: prevToYear
        };
    }

    /**
     * Récupère les données pour une cérémonie donnée
     * @param year l'année de la cérémonie
     */
    async getCeremonyData(year: number) {
        if (year >= 2006 && year <= getCurrentEdition()) {
            // On clos la cérémonie par mesure de sécurité
            if (year === getCurrentEdition()) {
                await this.closeEdition();
            }
            const data = await ceremonyData(year);

            // Générique de fin : un titre par participant, le plus remarquable possible,
            // en évitant que deux participants affichent le même. Titres choisis parmi les badges
            // attribués à l'édition, du plus remarquable au moins remarquable (score d'attribution)
            const badges = await this.getStoredBadges({ fromYear: year, toYear: year });
            const frequency = await this.getBadgeFrequency();
            const preferences: Record<string, StoredBadge[]> = Object.fromEntries(data.authors.map(a => [a.userId, badges[a.userId] ?? []]));
            const titles = pickDistinctBadges(preferences, frequency);
            data.authors = data.authors.map(a => {
                const main = titles[a.userId];
                return { ...a, badge: main ? { title: badgeTitle(main.badge, a.sex), color: main.color, icon: main.icon } : null };
            });
            return data;
        }
        logger.warning(`Cérémonie ${year} non disponible`);
        return null;
    }

    /**
     * Enregistre le calage personnalisé de la séquence musicale "Meilleur photographe"
     * (ABSG_FILES/agpa/final.custom.json, prioritaire sur final.synced.json et final.json).
     * Le calage précédent est conservé dans un fichier horodaté.
     * @param cues le découpage complet (même schéma que final.json)
     */
    saveCeremonyCues(cues: any) {
        const sections = cues?.sections;
        if (!Array.isArray(sections) || sections.length === 0 || typeof cues.audio_file !== "string"
            || !/^[\w.-]+$/.test(cues.audio_file)) {
            throw new BadRequestError("Découpage de la musique invalide");
        }
        // Repères numériques, croissants et dans la durée du morceau
        const duration = Number(cues.audio_duration_seconds) || Infinity;
        const times: number[] = [];
        for (const s of sections) {
            times.push(s.start_seconds);
            for (const p of s.photos ?? []) {
                times.push(p.start_seconds);
            }
        }
        times.push(sections[sections.length - 1].end_seconds);
        const valid = times.every((t, i) => typeof t === "number" && Number.isFinite(t) && t >= 0 && t <= duration + 0.001
            && (i === 0 || t >= times[i - 1]));
        if (!valid) {
            throw new BadRequestError("Les repères doivent être croissants et compris dans la durée du morceau");
        }

        const folder = path.join(process.env.PATH_FILES, "agpa");
        const file = path.join(folder, "final.custom.json");
        if (fs.existsSync(file)) {
            const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..*$/, "");
            fs.copyFileSync(file, path.join(folder, `final.custom.${stamp}.json`));
        }
        fs.writeFileSync(file, JSON.stringify(cues, null, 2), "utf-8");
        logger.info(`Calage de la cérémonie enregistré dans ${file}`);
        return { saved: true };
    }

    /**
     * Supprime le calage personnalisé de la séquence musicale (retour au calage automatique)
     */
    resetCeremonyCues() {
        const file = path.join(process.env.PATH_FILES, "agpa", "final.custom.json");
        if (fs.existsSync(file)) {
            const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..*$/, "");
            fs.renameSync(file, path.join(process.env.PATH_FILES, "agpa", `final.custom.${stamp}.json`));
        }
        return { reset: true };
    }

    /**
     * Route appelé par le maitre de cérémonie pour notifier les autres utilisateurs
     * de changer de page automatiquement
     * @param year année de la cérémonie
     * @param slide index de la page à afficher
     * @param hash la signature du slide
     * @param user l'utilisateur qui fait cet appel
     */
    notifyMasterSlide(year: number, slide: number, hash: string, user: User) {
        websocketService.broadcast({
            message: WSMessageType.agpaSynchSlide,
            payload: { year, slide, hash, user }
        });
        return null;
    }

    /**
     * Récupère les données concernant la phase 1 des AGPAS
     * @param user l'utilisateur qui en fait la demande
     */
    async getP1Data(user: User) {
        const year = getCurrentEdition();
        let sql = `SELECT p.*
            FROM agpa_photo p
            INNER JOIN agpa_category c ON p."categoryId" = c.id
            WHERE p.year=${year} AND p."userId"=${user.id}
            ORDER BY c."order" ASC, p.id ASC`;
        const photos = (await this.catRepo.query(sql)).map(e => ({
            ...withoutScores(e),
            thumb: `${process.env.URL_FILES}agpa/${e.year}/mini/vignette_${e.filename}`,
            url: `${process.env.URL_FILES}agpa/${e.year}/mini/${e.filename}`
        }));

        // Get stats
        sql = `SELECT "categoryId", count (*) as "totalPhotos", count(distinct("userId")) as "totalUsers"
            FROM agpa_photo
            WHERE year=${year} AND "categoryId" > 0
            GROUP BY "categoryId"`;

        return {
            photos,
            stats: await this.catRepo.query(sql)
        };
    }

    /**
     * Récupère les données concernant la phase 2 des AGPAS
     * @param user l'utilisateur qui en fait la demande
     */
    async getP2Data(user: User) {
        const year = getCurrentEdition();
        const sql = `SELECT p.*
            FROM agpa_photo p
            INNER JOIN agpa_category c ON p."categoryId" = c.id
            WHERE p.year=${year}
            ORDER BY c."order" ASC, p.id ASC`;
        const photos = (await this.catRepo.query(sql)).map(e => ({
            ...withoutScores(e),
            thumb: `${process.env.URL_FILES}agpa/${e.year}/mini/vignette_${e.filename}`,
            url: `${process.env.URL_FILES}agpa/${e.year}/mini/${e.filename}`
        }));

        const result = {
            categories: [],
            warningPhotos: []
        };

        for (const p of photos) {
            // On ajoute la photo à la liste de la catégorie concernée
            if (!result.categories[p.categoryId]) {
                result.categories[p.categoryId] = {
                    categoryId: p.categoryId,
                    photos: [],
                    userPhotoIds: [],
                    totalPhotos: 0,
                    totalUsers: 0
                };
            }
            result.categories[p.categoryId].photos.push(p);
            if (p.userId === user.id) {
                result.categories[p.categoryId].userPhotoIds.push(p.id);
            }

            // Si la photo à un warning, on l'ajoute à la liste
            if (p.error) {
                result.warningPhotos.push(p);
            }
        }

        // Pour chaque catégories
        for (const c of result.categories) {
            if (c) {
                shuffleArray(c.photos);
                c.totalPhotos = c.photos.length;
                c.totalUsers = new Set(c.photos.map(p => p.userId)).size;
            }
        }

        // L'auteur des photos reste anonyme pour les membres (seuls les admins en ont besoin pour
        // déplacer ou ajouter des photos) : sinon on pourrait regrouper ses photos et l'identifier
        if (!user.is("admin")) {
            for (const p of photos) {
                p.isOwn = p.userId === user.id;
                delete p.userId;
            }
        }
        return result;
    }

    /**
     * Récupère les données concernant la phase 3 des AGPAS
     * @param user l'utilisateur qui en fait la demande
     */
    async getP3Data(user: User) {
        const year = getCurrentEdition();

        // On récupère les votes
        let sql = `SELECT v.*
            FROM agpa_vote v
            WHERE v.year=${year} AND v."userId"=${user.id}`;
        const votes = await this.catRepo.query(sql);

        // On récupère les photos
        sql = `SELECT p.id, p.error, p.filename, p.number, p.title, p."userId", p."categoryId", p.year
            FROM agpa_photo p
            INNER JOIN agpa_category c ON p."categoryId" = c.id
            WHERE p.year=${year}
            ORDER BY c."order" ASC, p.id ASC`;
        const photos = (await this.catRepo.query(sql)).map(e => ({
            ...e,
            thumb: `${process.env.URL_FILES}agpa/${e.year}/mini/vignette_${e.filename}`,
            url: `${process.env.URL_FILES}agpa/${e.year}/mini/${e.filename}`
        }));

        const result = {
            categories: [],
            votes: {
                votes: votes,
                totalTitleVotes: votes.filter(v => v.categoryId === -3).length
            }
        };

        for (const p of photos) {
            // On ajoute la photo à la liste de la catégorie concernée
            if (!result.categories[p.categoryId]) {
                result.categories[p.categoryId] = {
                    categoryId: p.categoryId,
                    photos: [],
                    totalPhotos: 0,
                    totalUsers: 0,
                    maxVotes: 0
                };
            }
            result.categories[p.categoryId].photos.push(p);
        }

        // Pour chaque catégories
        for (const c of result.categories) {
            if (c) {
                if (c.photos[0].number) {
                    // Si les photos ont un numéro, on les tris en fonction de ce numéro*
                    c.photos.sort((a, b) => a.number - b.number);
                } else {
                    // Sinon, on mélange les photos et on leur attribu un numéro
                    shuffleArray(c.photos);
                    for (let idx = 0; idx < c.photos.length; idx++) {
                        c.photos[idx].number = idx + 1;
                    }
                    await this.photoRepo.save(c.photos);
                }
                // Pour chaque photos: on supprime l'info user, et on indique s'il s'agit d'une photo de l'utilsiateur
                for (const p of c.photos) {
                    p.isOwn = p.userId == user.id;
                    p.enableVotes = !p.isOwn && !isPhotoExcluded(p.error);
                    delete p.userId;
                }
                c.totalPhotos = c.photos.length;
                c.totalUsers = new Set(c.photos.map(p => p.userId)).size;
                c.maxVotes = Math.round(c.photos.length / 2);
            }
        }
        return result;
    }

    /**
     * Effectue la série d'action nécessaire (étape par étape) pour calculer les points
     * de chaques de photos et leur attribuer les récompenses en départageant les exaequos
     * Cete méthode permet aussi bien le calcul des résultats d'une édition que sa supervision
     * en controlant que tout se passe bien.
     * @param year l'année de l'édition
     * @param user l'utilisateur qui en fait la demande
     * @param algorithm l'algorithme à utiliser pour le calcul des scores (V2010 ou V2026, défaut: V2026)
     */
    async monitoring(year: number, user: User, algorithm: AgpaAlgorithmVersion = "V2026") {
        let context = null;
        // On récupère le contexte
        context = await getMetaData(year, true);

        // Récupérer les votes et les vérifier (commun aux deux algorithmes)
        context = await p4CheckVotes(context);

        // Comptabiliser les votes correctes et calculer les notes pour chaque photo (V2010)
        // Note: p4ComputeNotes est toujours appelé car il initialise ctx.photos et calcule votes/score brut
        context = await p4ComputeNotes(context);

        // Calcul des scores V2026 (algorithme basé sur les rangs par famille)
        // Note: On calcule toujours les scores V2026 pour les avoir dans scoreDetails
        context = await computeScoresV2026(context);

        // Attributions AGPA selon l'algorithme choisi
        if (algorithm === "V2026") {
            // Utilise scoreV2026 pour l'attribution des AGPA
            context = await p4AgpaAttributionV2026(context);
            context = await p4DiamondAttributionV2026(context);
            context = await p4HonorAttributionV2026(context);
            context = await monitoringStatsV2026(context);
        } else {
            // Utilise gscore (V2010) pour l'attribution des AGPA
            context = await p4AgpaAttribution(context);
            context = await p4DiamondAttribution(context);
            context = await p4HonorAttribution(context);
            context = await monitoringStats(context);
        }

        // Comptes actifs et leur famille : sert à connaître le nombre de votants potentiels
        context.activeUsers = await this.catRepo.query(
            `SELECT id, "rootFamily" FROM "user" WHERE "isActive" = TRUE`
        );

        // Ajouter l'info de l'algorithme utilisé au contexte
        context.algorithmUsed = algorithm;

        // On ajoute aux photos les vignettes et url
        for (const pId of Object.keys(context.photos)) {
            const p = context.photos[pId];
            context.photos[pId].thumb = `${process.env.URL_FILES}agpa/${p.year}/mini/vignette_${p.filename}`;
            context.photos[pId].url = `${process.env.URL_FILES}agpa/${p.year}/mini/${p.filename}`;
        }
        return context;
    }

    /**
     * Clos l'édition en cours si nécessaire
     * @param algorithm l'algorithme à utiliser pour le calcul final des scores (V2010 ou V2026, défaut: V2026)
     */
    async closeEdition(algorithm: AgpaAlgorithmVersion = "V2026") {
        const currentYear = getCurrentEdition();
        // On récupère le contexte
        let context = await getMetaData(currentYear, true);
        let awards = await this.catRepo.query(`SELECT * FROM agpa_award WHERE year = ${context.year}`);
        if (context.phase === 4 && awards.length === 0) {
            // On calcul les awards de l'édition en cours
            context = await getMetaData(context.year, true);
            context = await p4CheckVotes(context);
            context = await p4ComputeNotes(context);
            // Calcul des scores V2026 (toujours calculé pour avoir les détails)
            context = await computeScoresV2026(context);

            // Attributions AGPA selon l'algorithme choisi
            if (algorithm === "V2026") {
                context = await p4AgpaAttributionV2026(context);
                context = await p4DiamondAttributionV2026(context);
                context = await p4HonorAttributionV2026(context);
            } else {
                context = await p4AgpaAttribution(context);
                context = await p4DiamondAttribution(context);
                context = await p4HonorAttribution(context);
            }
            // On récpère des agpas des catégories normales et meilleurs titre
            for (const pid in context.photos) {
                const p = context.photos[pid];
                let a = Array.isArray(p.awards) ? p.awards : [];
                a = a.map(e => ({ ...e, photoId: +pid, userId: p.userId }));
                awards = awards.concat(a);
            }
            // On récupère des meilleurs photographes
            for (const uid in context.users) {
                const u = context.users[uid];
                let a = Array.isArray(u.awards) ? u.awards : [];
                a = a.filter(e => e.categoryId === -1 || e.award === AgpaAwardType.honor);
                a = a.map(e => ({ ...e, userId: u.id }));
                awards = awards.concat(a);
            }

            awards.sort((a, b) => {
                return a.categoryId - b.categoryId;
            });

            // On sauvegarde les awards en base de donnée
            let sql = [];
            for (const a of awards) {
                if (a.categoryId === -1) {
                    sql.push(`(${currentYear}, ${a.categoryId}, ${a.userId}, NULL, '${a.award}', '${algorithm}', ${palmaresPoints(a.award, currentYear)})`);
                } else {
                    sql.push(`(${currentYear}, ${a.categoryId}, ${a.userId}, ${a.photoId}, '${a.award}', '${algorithm}', ${palmaresPoints(a.award, currentYear)})`);
                }
            }
            await this.catRepo.query(
                `INSERT INTO agpa_award (year, "categoryId", "userId", "photoId", award, "algorithmVersion", points) VALUES ${sql.join(",")};`
            );

            // On met à jours les résultats pour les photos de l'édition (V2010 + V2026)
            sql = [];
            for (const pid in context.photos) {
                const p = context.photos[pid];
                const scoreDetailsJson = p.scoreDetails ? `'${JSON.stringify(p.scoreDetails).replace(/'/g, "''")}'` : 'NULL';
                sql.push(`UPDATE agpa_photo SET
                    "rankingV2010"=${context.photosOrder.findIndex(e => e === p.id) + 1},
                    votes=${p.votes},
                    "votesTitle"=${p.votesTitle},
                    score=${p.score},
                    "scoreV2010"=${p.gscore},
                    "scoreV2026"=${p.scoreV2026 ?? 'NULL'},
                    "rankingV2026"=${p.rankingV2026 ?? 'NULL'},
                    "scoreDetails"=${scoreDetailsJson}
                    WHERE id=${p.id}`);
            }
            await this.catRepo.query(sql.join(";"));
        }

        // Les badges de l'édition sont attribués avec les AGPA, puis figés
        if (awards.length > 0) {
            await agpaBadgeService.computeBadgesIfMissing(currentYear);
        }

        return awards;
    }

    /**
     * Met à jour les inforlation d'une photo
     * @param photoData l'entrée du répertoire
     * @param image l'image pour illustrer la personne dans le répertoire
     * @param user l'utilisateur qui fait l'action
     */
    async savePhoto(photoData: any, image: any, user: User) {
        const photoId = Number.parseInt(photoData.id);
        const isAdmin = user.is("admin");
        let photo = new AgpaPhoto();
        let onBehalfOf: User = null;
        if (photoId) {
            photo = await this.photoRepo.findOne({ where: { id: Equal(photoId) }, relations: ["user", "category"] });
            if (!photo) {
                throw new NotFoundError("Photo introuvable");
            }
            // Seuls l'auteur et les admins peuvent modifier la photo elle-même ;
            // les autres membres ne peuvent que participer à sa discussion
            const isOwner = photo.user && photo.user.id === user.id;
            const editsPhoto = !!image || !!photoData.title || !!photoData.catId || (Number.parseInt(photoData.rotation) || 0) !== 0;
            if (editsPhoto && !isOwner && !isAdmin) {
                throw new ForbiddenError("Vous ne pouvez modifier que vos propres photos");
            }
        } else {
            // Ces inbfos ne peuvent pas être modifié une fois que la photo a été "créée"
            photo.year = getCurrentEdition();
            photo.filename = `${new Date().getTime()}.jpg`;
            if (!image) {
                throw new BadRequestError("Aucune image fournie pour la nouvelle photo");
            }

            // Un admin peut enregistrer une photo au nom d'un participant
            const authorId = Number.parseInt(photoData.userId) || user.id;
            if (authorId !== user.id) {
                if (!isAdmin) {
                    throw new ForbiddenError("Vous ne pouvez enregistrer que vos propres photos");
                }
                photo.user = await getRepository(User).findOne({ where: { id: Equal(authorId) } });
                if (!photo.user) {
                    throw new BadRequestError("Participant introuvable");
                }
                onBehalfOf = photo.user;
            }

            // Catégorie de l'édition en cours, dans la limite de photos par participant
            const catId = Number.parseInt(photoData.catId);
            const meta = await getMetaData(photo.year);
            if (!meta.categoriesOrders.includes(catId)) {
                throw new BadRequestError("Catégorie invalide");
            }
            const count = await this.photoRepo.count({
                where: { year: Equal(photo.year), user: { id: Equal(authorId) }, category: { id: Equal(catId) } }
            });
            if (count >= AGPA_MAX_PHOTOS_PER_CATEGORY) {
                throw new BadRequestError(
                    `${onBehalfOf ? onBehalfOf.username + " a" : "Vous avez"} déjà ${AGPA_MAX_PHOTOS_PER_CATEGORY} photos dans la catégorie « ${meta.categories[catId]?.title} »`
                );
            }
        }
        photoData.id = photoId ? photoId : null; // pour éviter les problèmes lors du save en DB
        photo.user = !photo.user ? user : photo.user;
        // Set title, use "(sans titre)" if empty or null
        const titleValue = photoData.title?.trim();
        photo.title = titleValue || photo.title || "(sans titre)";
        photo.categoryId = photoData.catId ? photoData.catId : photo.category.id;
        if (photoData.error !== undefined) {
            let incomingError;
            try {
                incomingError = JSON.parse(photoData.error);
            } catch {
                throw new BadRequestError("Discussion de la photo invalide");
            }
            photo.error = mergePhotoDiscussion(photo.error ?? null, incomingError, user, isAdmin);
        }
        photo.category = await this.catRepo.findOne({ where: { id: photo.categoryId } });

        photo = await this.photoRepo.save(photo);

        // Handle rotation - if rotation is provided without new image, rotate existing files
        const rotation = Number.parseInt(photoData.rotation) || 0;

        if (image) {
            const thumb = path.join(process.env.PATH_FILES, `agpa/${photo.year}/mini/vignette_${photo.filename}`);
            const web = path.join(process.env.PATH_FILES, `agpa/${photo.year}/mini/${photo.filename}`);
            const raw = path.join(process.env.PATH_FILES, `agpa/${photo.year}/${photo.filename}`);
            // express-fileupload with useTempFiles uses 'tempFilePath', otherwise 'data' or 'buffer'
            const imageSource = image.tempFilePath || image.data || image.buffer;
            await saveImage(imageSource, thumb, web, raw, rotation, AGPA_THUMB_MIN_SIDE);
        } else if (rotation !== 0 && photoId) {
            // Rotation without new image: rotate existing files
            const raw = path.join(process.env.PATH_FILES, `agpa/${photo.year}/${photo.filename}`);
            const thumb = path.join(process.env.PATH_FILES, `agpa/${photo.year}/mini/vignette_${photo.filename}`);
            const web = path.join(process.env.PATH_FILES, `agpa/${photo.year}/mini/${photo.filename}`);

            // Read existing original and re-save with rotation
            if (fs.existsSync(raw)) {
                await saveImage(raw, thumb, web, raw, rotation, AGPA_THUMB_MIN_SIDE);
            }
        }

        // Ce log n'est visible que par les admins
        logger.info(
            photoId
                ? `${user.username} a modifié la photo (id: ${photo.id}) des AGPA`
                : `Nouvelle photo (id: ${photo.id}) a été enregistrée pour les AGPA par ${user.username}`
                    + (onBehalfOf ? ` au nom de ${onBehalfOf.username}` : ""),
            {
                userId: user.id,
                module: LogModule.agpa
            }
        );
        return {
            title: photo.title,
            id: photo.id,
            categoryId: photo.categoryId,
            authorId: photo.user.id,
            thumb: `${process.env.URL_FILES}agpa/${photo.year}/mini/vignette_${photo.filename}`,
            url: `${process.env.URL_FILES}agpa/${photo.year}/mini/${photo.filename}`,
            error: photo.error
        };
    }

    /**
     * Supprime la photo du concours
     * @param id l'id de la photo à supprimer
     * @param user l'utilisateur qui en fait la demande
     */
    async deletePhoto(id: number, user: User) {
        // On récupère les données en base
        const photo = await this.photoRepo.findOne({
            where: { id: Equal(id) },
            relations: ["user"]
        });

        // On supprime la photo du server
        if (photo && (user.is("admin") || photo.user.id === user.id)) {
            const thumb = path.join(process.env.PATH_FILES, `agpa/${photo.year}/mini/vignette_${photo.filename}`);
            const web = path.join(process.env.PATH_FILES, `agpa/${photo.year}/mini/${photo.filename}`);
            const raw = path.join(process.env.PATH_FILES, `agpa/${photo.year}/${photo.filename}`);

            // On essaye de supprimer les images (on ignore les erreurs potentiel si fichiers inexistant)
            try {
                fs.unlinkSync(thumb);
            } catch (err) {
                logger.warning(`Suppression photo ${id}/thumb impossible: ${JSON.stringify(err)}`, err);
            }
            try {
                fs.unlinkSync(web);
            } catch (err) {
                logger.warning(`Suppression photo ${id}/web impossible: ${JSON.stringify(err)}`, err);
            }
            try {
                fs.unlinkSync(raw);
            } catch (err) {
                logger.warning(`Suppression photo ${id}/raw impossible: ${JSON.stringify(err)}`, err);
            }

            await this.photoRepo.remove(photo);
        }

        return photo;
    }

    /**
     * Liste des membres actifs pour lesquels un admin peut enregistrer une photo
     * (seulement l'id et le nom : aucune donnée sensible du compte)
     * @param user l'utilisateur qui fait la demande
     */
    async getParticipants(user: User) {
        if (!user.is("admin")) {
            throw new ForbiddenError("Réservé aux administrateurs");
        }
        const users = await getRepository(User).find({
            select: { id: true, username: true },
            where: { isActive: Equal(true) },
            order: { username: "ASC" }
        });
        return users.map(u => ({ id: u.id, username: u.username }));
    }

    /**
     * Déplace une photo de l'édition en cours dans une autre catégorie (admin uniquement).
     * Si l'auteur a déjà le maximum de photos dans la catégorie de destination, il faut désigner
     * l'une d'elles : soit pour la remplacer (elle est supprimée), soit pour l'intervertir.
     * @param photoId la photo à déplacer
     * @param data { categoryId, replacePhotoId?, swapPhotoId? }
     * @param user l'utilisateur qui fait la demande
     */
    async movePhoto(photoId: number, data: any, user: User) {
        if (!user.is("admin")) {
            throw new ForbiddenError("Seuls les administrateurs peuvent déplacer une photo");
        }
        const year = getCurrentEdition();
        const targetCategoryId = Number.parseInt(data?.categoryId);
        const replacePhotoId = Number.parseInt(data?.replacePhotoId) || null;
        const swapPhotoId = Number.parseInt(data?.swapPhotoId) || null;

        const photo = await this.photoRepo.findOne({ where: { id: Equal(photoId) }, relations: ["user", "category"] });
        if (!photo) {
            throw new NotFoundError("Photo introuvable");
        }
        if (photo.year !== year) {
            throw new BadRequestError(`Seules les photos de l'édition ${year} peuvent être déplacées`);
        }
        const meta = await getMetaData(year);
        if (!meta.categoriesOrders.includes(targetCategoryId)) {
            throw new BadRequestError("Catégorie de destination invalide");
        }

        const sourceCategoryId = photo.category.id;
        const targetPhotos = await this.photoRepo.find({
            where: { year: Equal(year), user: { id: Equal(photo.user.id) }, category: { id: Equal(targetCategoryId) } },
            relations: ["user", "category"]
        });

        let plan;
        try {
            plan = planPhotoMove(
                { id: photo.id, userId: photo.user.id, categoryId: sourceCategoryId },
                targetCategoryId,
                targetPhotos.map(p => ({ id: p.id, userId: p.user.id, categoryId: p.category.id })),
                replacePhotoId,
                swapPhotoId
            );
        } catch (err) {
            throw new BadRequestError(err.message);
        }

        const sourceTitle = meta.categories[sourceCategoryId]?.title || `n°${sourceCategoryId}`;
        const targetTitle = meta.categories[targetCategoryId]?.title || `n°${targetCategoryId}`;
        const other = plan.other ? targetPhotos.find(p => p.id === plan.other.id) : null;
        const now = new Date();
        let deletedId = null;

        photo.category = await this.catRepo.findOne({ where: { id: targetCategoryId } });
        // Pas de message lors d'une interversion : deux messages croisés trahiraient un même auteur
        if (plan.action !== "swap") {
            photo.error = appendSystemMessage(photo.error ?? null,
                `Photo déplacée de « ${sourceTitle} » vers « ${targetTitle} » par l'organisation`, user, now);
        }

        const moved = [photo.id];
        if (plan.action === "swap") {
            other.category = await this.catRepo.findOne({ where: { id: sourceCategoryId } });
            await this.photoRepo.manager.transaction(async manager => {
                await manager.save(photo);
                await manager.save(other);
            });
            moved.push(other.id);
        } else {
            await this.photoRepo.save(photo);
        }

        // La photo remplacée n'est supprimée qu'une fois le déplacement enregistré
        if (plan.action === "replace") {
            await this.deletePhoto(other.id, user);
            deletedId = other.id;
        }

        logger.info(
            `${user.username} a déplacé la photo (id: ${photo.id}) des AGPA de la catégorie ${sourceCategoryId} vers ${targetCategoryId}`
                + (plan.action === "replace" ? `, en supprimant la photo ${deletedId}` : "")
                + (plan.action === "swap" ? `, en l'échangeant avec la photo ${other.id}` : ""),
            { userId: user.id, module: LogModule.agpa }
        );

        return { action: plan.action, moved, deletedId };
    }

    /**
     * Met à jour le vote d'un utilisateur pour une photo
     * @param photoId l'identifiant de la photo à modifier (doit être de l'édition en cours)
     * @param vote le vote de l'utilisateur (1, 2 ou -3)
     * @param user l'utilisateur qui fait la demande
     */
    async vote(photoId, vote, user) {
        const year = getCurrentEdition();

        // On récupère la photo
        const photo = await this.photoRepo.findOne({ where: { id: Equal(photoId) }, relations: ["user", "category"] });
        if (!photo) {
            throw Error(`La photo n°${photoId} n'existe pas`);
        }
        if (photo.year != year) {
            throw Error(`Vous ne pouvez voter que pour les photos de l'édition ${year}`);
        }
        if (photo.userId === user.id) {
            throw Error(`Vous ne pouvez pas voter pour vos propres photos`);
        }

        // On récupère l'ensemble des votes de l'utilisateur
        let sql = `SELECT v.*
            FROM agpa_vote v
            WHERE v.year=${year} AND v."userId"=${user.id}`;
        const votes = await this.catRepo.query(sql);

        // On met à jour le vote pour le meilleur titre
        if (vote === -3) {
            const v = votes.find(v => v.photoId === photoId && v.categoryId === -3 && v.userId === user.id);
            if (v) {
                // Si vote meilleur titre existe déjà, alors on le supprime
                sql = `DELETE FROM agpa_vote WHERE id=${v.id};`;
            } else {
                // Si pas de vote déjà en base, on le crée
                sql = `INSERT INTO agpa_vote (year, score, "categoryId", "userId", "photoId") VALUES (${year}, 0, -3, ${user.id}, ${photoId});`;
            }
        }
        // On met à jour le vote pour la photo
        else {
            const v = votes.find(v => v.photoId === photoId && v.categoryId !== -3 && v.userId === user.id);
            if (v) {
                // Si vote existe déjà, alors
                if (v.score === vote) {
                    // On le supprime le vote si même valeur => annulation d'un vote existant
                    sql = `DELETE FROM agpa_vote WHERE id=${v.id};`;
                } else {
                    // sinon on met à jours sa valeur
                    sql = `UPDATE agpa_vote SET score=${v.score === 1 ? 2 : 1} WHERE id=${v.id};`;
                }
            } else {
                // Si pas de vote déjà en base, on le crée
                sql = `INSERT INTO agpa_vote (year, score, "categoryId", "userId", "photoId") VALUES (${year}, ${vote}, ${photo.category.id}, ${user.id}, ${photoId});`;
            }
        }
        // On sauvegarde
        await this.catRepo.query(sql);

        // On récupère l'ensemble des votes de l'utilisateur
        sql = `SELECT v.*
            FROM agpa_vote v
            WHERE v.year=${year} AND v."userId"=${user.id}`;
        const result = await this.catRepo.query(sql);
        return {
            votes: result,
            totalTitleVotes: result.filter(v => v.categoryId === -3).length
        };
    }

    /**
     * Tous les badges auxquels chaque participant a droit pour une édition, sans tri
     * (badges de l'édition et badges sur 3 éditions), avec les groupes des badges de lien
     * et la famille de chacun (cf. selectEditionBadges)
     * @param year l'année de l'édition à analyser
     */
    async getBadgeCandidates(year: number): Promise<{
        candidates: Record<string, BadgeCandidate[]>;
        linkGroups: LinkGroup[];
        families: Record<string, string>;
    }> {
        // Pas de badges avant le nouveau système de points
        if (year < BADGES_FIRST_YEAR) {
            return { candidates: {}, linkGroups: [], families: {} };
        }

        // Récupération des votes de l'année
        const votesQuery = `
            SELECT
                v."userId" as "from",
                p."userId" as "to",
                v.score as weight,
                v."categoryId" as "categoryId",
                v."photoId" as "photoId"
            FROM agpa_vote v
            INNER JOIN agpa_photo p ON v."photoId" = p.id
            WHERE v.year = ${year} AND v."categoryId" > 0
        `;
        const votesData = await this.catRepo.query(votesQuery);

        // Transformation des votes au format attendu par l'helper
        const votes: Array<[string, string, number, number?, string?]> = votesData.map(v => [
            v.from.toString(),
            v.to.toString(),
            v.weight,
            v.categoryId,
            v.photoId.toString()
        ]);

        // Badges complémentaires : photos de l'édition, historique de participation et palmarès
        const extras = await this.getBadgesExtras(year);

        // Récupération du nombre de photos par utilisateur
        const photosQuery = `
            SELECT
                "userId",
                COUNT(*) as "photoCount"
            FROM agpa_photo
            WHERE year = ${year} AND "categoryId" > 0
            GROUP BY "userId"
        `;
        const photosData = await this.catRepo.query(photosQuery);
        const photoCountByUser: Record<string, number> = {};
        photosData.forEach((p: any) => {
            photoCountByUser[p.userId.toString()] = parseInt(p.photoCount);
        });

        // Récupération du nombre de photos par catégorie pour calculer le maximum de points distribuables
        const photosByCategoryQuery = `
            SELECT
                "categoryId",
                COUNT(*) as "photoCount"
            FROM agpa_photo
            WHERE year = ${year} AND "categoryId" > 0
            GROUP BY "categoryId"
        `;
        const photosByCategoryData = await this.catRepo.query(photosByCategoryQuery);
        const photoCountByCategory: Record<number, number> = {};
        photosByCategoryData.forEach((p: any) => {
            photoCountByCategory[p.categoryId] = parseInt(p.photoCount);
        });

        // Récupération des données utilisateurs avec relations familiales
        const usersQuery = `
            SELECT
                u.id,
                u.username,
                u."rootFamily",
                u."personId",
                p.sex,
                p."spouseId",
                p."motherId",
                p."fatherId",
                p."dateOfBirth"
            FROM public."user" u
            LEFT JOIN person p ON u."personId" = p.id
            WHERE u.id IN (
                SELECT DISTINCT "userId" FROM agpa_photo WHERE year = ${year}
                UNION
                SELECT DISTINCT "userId" FROM agpa_vote WHERE year = ${year}
            )
        `;
        const usersData = await this.catRepo.query(usersQuery);

        // Construire un mapping personId -> userId pour résoudre les relations familiales
        const personToUser: Record<number, string> = {};
        usersData.forEach((u: any) => {
            if (u.personId) {
                personToUser[u.personId] = u.id.toString();
            }
        });

        // Transformation des utilisateurs au format attendu par l'helper
        const users: Record<string, UserData> = {};
        usersData.forEach((u: any) => {
            const userId = u.id.toString();

            // Déterminer le spouse (userId du conjoint)
            const spouseUserId = u.spouseId ? personToUser[u.spouseId] : undefined;

            // Déterminer les children (userId des enfants dont motherId ou fatherId = personId de u)
            const children: string[] = [];
            if (u.personId) {
                usersData.forEach((other: any) => {
                    if (other.motherId === u.personId || other.fatherId === u.personId) {
                        children.push(other.id.toString());
                    }
                });
            }

            // Calculer l'âge au 31 décembre de l'année de l'édition
            let age = undefined;
            if (u.dateOfBirth) {
                const birthDate = new Date(u.dateOfBirth);
                const lastDayOfYear = new Date(year, 11, 31);
                age = lastDayOfYear.getFullYear() - birthDate.getFullYear();
                // Ajuster si l'anniversaire n'est pas encore passé au 31 décembre
                const birthdayThisYear = new Date(year, birthDate.getMonth(), birthDate.getDate());
                if (birthdayThisYear > lastDayOfYear) {
                    age--;
                }
            }

            users[userId] = {
                username: u.username,
                rootFamily: u.rootFamily || 'autre',
                sex: u.sex || 'undefined',
                spouse: spouseUserId,
                children: children.length > 0 ? children : undefined,
                age
            };
        });

        // Badges de l'édition, puis badges sur 3 éditions qui se terminent sur celle-ci
        const { candidates, linkGroups } = collectEditionCandidates(votes, users, photoCountByUser, photoCountByCategory, extras);
        const sliding = slidingCandidates(await this.getSlidingBadges(year));
        for (const [userId, list] of Object.entries(sliding)) {
            if (list.length > 0) candidates[userId] = [...(candidates[userId] ?? []), ...list];
        }
        const families = Object.fromEntries(usersData.map((u: any) => [u.id.toString(), u.rootFamily]));
        return { candidates, linkGroups, families };
    }

    /**
     * Badges de toutes les personnes pour une édition (/vote-profiles), lus en base :
     * le plus remarquable de chaque type, et la liste complète
     * @param year l'année de l'édition
     */
    async getVoteProfiles(year: number): Promise<Record<string, UserProfiles>> {
        const badges = await this.getStoredBadges({ fromYear: year, toYear: year });
        const profiles: Record<string, UserProfiles> = {};
        for (const [userId, list] of Object.entries(badges)) {
            const best = (type: string) => list.find(b => b.type === type) ?? null;
            profiles[userId] = { voterProfile: best("voter"), photographerProfile: best("photographer"), comboProfile: best("combo"), badges: list };
        }
        return profiles;
    }

    /**
     * Nombre d'attributions de chaque badge depuis BADGES_FIRST_YEAR (table agpa_user_badge),
     * pour mettre en avant les badges les plus rares
     */
    async getBadgeFrequency(): Promise<Record<string, number>> {
        const rows = await this.catRepo.query(`
            SELECT "badgeName", COUNT(*) as n FROM agpa_user_badge
            WHERE year >= ${BADGES_FIRST_YEAR} GROUP BY "badgeName"
        `);
        return Object.fromEntries(rows.map((r: any) => [r.badgeName, +r.n]));
    }

    /**
     * Qui a obtenu chaque badge, et en quelles années, toutes personnes confondues (table agpa_user_badge).
     * Réservé à la galerie admin des badges.
     */
    async getBadgesHolders() {
        const rows = await this.catRepo.query(`
            SELECT b."userId", b.year, b."badgeName", u.username, p.sex
            FROM agpa_user_badge b
            INNER JOIN public."user" u ON u.id = b."userId"
            LEFT JOIN person p ON u."personId" = p.id
            WHERE b.year >= ${BADGES_FIRST_YEAR}
        `);
        return {
            ...groupBadgesHolders(rows),
            // Titres féminins des badges (nom masculin → titre), pour la recherche et l'affichage
            feminineTitles: badgeTitlesFor("female")
        };
    }

    /**
     * Badges attribués lors des éditions précédant `year` (table agpa_user_badge), avec la famille
     * de chacun : l'historique dont tient compte l'attribution (cf. selectEditionBadges)
     */
    async getBadgeHistory(year: number): Promise<HistoryEntry[]> {
        const rows = await this.catRepo.query(`
            SELECT b."userId", b.year, b."badgeName", u."rootFamily"
            FROM agpa_user_badge b
            INNER JOIN public."user" u ON u.id = b."userId"
            WHERE b.year >= ${BADGES_FIRST_YEAR} AND b.year < $1
        `, [year]);
        return rows.map((r: any) => ({ userId: r.userId.toString(), year: r.year, badge: r.badgeName, family: r.rootFamily }));
    }

    /**
     * Badges enregistrés (table agpa_user_badge), avec leurs métadonnées, par personne,
     * du plus remarquable au moins remarquable au sein d'une édition
     * @param filter années (incluses) et personnes à lire
     * @return userId -> badges, par année décroissante
     */
    async getStoredBadges(filter: { fromYear?: number; toYear?: number; userIds?: number[] } = {}): Promise<Record<string, StoredBadge[]>> {
        const params: any[] = [filter.fromYear ?? BADGES_FIRST_YEAR, filter.toYear ?? 9999];
        let sql = `
            SELECT "userId", year, "badgeName", "badgeType", "badgeTiming", "statsSnapshot"
            FROM agpa_user_badge
            WHERE year >= $1 AND year <= $2`;
        if (filter.userIds) {
            params.push(filter.userIds);
            sql += ` AND "userId" = ANY($3)`;
        }
        const rows: any[] = await this.catRepo.query(sql, params);
        const result: Record<string, StoredBadge[]> = {};
        for (const r of rows) {
            const meta = badgeMeta(r.badgeName);
            (result[r.userId] ??= []).push({
                badge: r.badgeName,
                type: r.badgeType,
                timing: r.badgeTiming,
                year: r.year,
                icon: meta.icon,
                description: meta.description,
                color: meta.color,
                selectionScore: Number(r.statsSnapshot?.selectionScore ?? 0)
            });
        }
        Object.values(result).forEach(list => list.sort((a, b) =>
            b.year - a.year || b.selectionScore - a.selectionScore || a.badge.localeCompare(b.badge)));
        return result;
    }

    /**
     * Rang de mise en avant de chaque badge de l'historique (plus petit = plus remarquable)
     */
    private async getBadgeRarity(badgeNames: string[]): Promise<Record<string, number>> {
        const frequency = await this.getBadgeFrequency();
        return Object.fromEntries(badgeNames.map(name => [name, badgeRarityRank(name, frequency)]));
    }

    /**
     * Données nécessaires aux badges complémentaires d'une édition
     * @param year l'année de l'édition
     */
    private async getBadgesExtras(year: number): Promise<EditionExtras> {
        const photos = await this.catRepo.query(`
            SELECT p.id, p."userId", p."categoryId", p.title, COALESCE(p."votesTitle", 0) as "votesTitle",
                COALESCE(p."rankingV2026", p."rankingV2010") as rank, a.award
            FROM agpa_photo p
            LEFT JOIN agpa_award a ON a."photoId" = p.id AND a."categoryId" = p."categoryId"
            WHERE p.year = ${year} AND p."categoryId" > 0
        `);
        const participation = await this.catRepo.query(`
            SELECT DISTINCT "userId", year FROM agpa_photo WHERE year <= ${year}
        `);
        const awards = await this.catRepo.query(`
            SELECT "userId", year, "categoryId", award FROM agpa_award
            WHERE year <= ${year} AND "categoryId" > 0 AND award IN ('bronze', 'sylver', 'gold', 'diamond')
        `);

        const participationYears: Record<string, number[]> = {};
        participation.forEach((p: any) => (participationYears[p.userId.toString()] ??= []).push(+p.year));
        return {
            year,
            photos: photos.map((p: any) => ({
                id: p.id.toString(),
                userId: p.userId.toString(),
                categoryId: p.categoryId,
                title: p.title,
                votesTitle: +p.votesTitle,
                rank: p.rank ?? undefined,
                award: p.award ?? undefined
            })),
            participationYears,
            awards: awards.map((a: any) => ({ year: +a.year, userId: a.userId.toString(), categoryId: a.categoryId, award: a.award }))
        };
    }

    /**
     * Analyse les badges d'évolution sur les 3 dernières éditions
     * @param endYear l'année de fin (par défaut: dernière édition archivée)
     */
    async getSlidingBadges(endYear: number = null) {
        const maxYear = endYear || getMaxArchiveEdition();
        const years = [maxYear - 2, maxYear - 1, maxYear].filter(y => y >= BADGES_FIRST_YEAR);

        // Si on n'a pas 3 années disponibles, on retourne un objet vide
        if (years.length < 3) {
            return {};
        }

        // Récupérer les données pour chaque année
        const usersYearData: Record<string, YearData[]> = {};

        for (const year of years) {
            // Récupérer les résultats de l'année
            const resultsQuery = `
                SELECT
                    p."userId",
                    p."categoryId",
                    a.award as "awardType",
                    SUM(v.score) as "totalPoints"
                FROM agpa_photo p
                LEFT JOIN agpa_vote v ON v."photoId" = p.id AND v.year = ${year}
                LEFT JOIN agpa_award a ON a."photoId" = p.id AND a.year = ${year}
                WHERE p.year = ${year} AND p."categoryId" > 0
                GROUP BY p."userId", p."categoryId", a.award
            `;
            const resultsData = await this.catRepo.query(resultsQuery);

            // Organiser les données par utilisateur
            const userStats: Record<string, {
                totalPoints: number;
                golds: number;
                sylvers: number;
                bronzes: number;
                diamonds: number;
                nominated: number;
                podiums: number;
                categories: string[];
                categoriesWithAwards: Record<string, string>;
            }> = {};

            resultsData.forEach(row => {
                const userId = row.userId.toString();
                if (!userStats[userId]) {
                    userStats[userId] = {
                        totalPoints: 0,
                        golds: 0,
                        sylvers: 0,
                        bronzes: 0,
                        diamonds: 0,
                        nominated: 0,
                        podiums: 0,
                        categories: [],
                        categoriesWithAwards: {}
                    };
                }

                userStats[userId].totalPoints += parseFloat(row.totalPoints) || 0;

                const categoryId = row.categoryId.toString();

                if (row.awardType === AgpaAwardType.gold) {
                    userStats[userId].golds++;
                    userStats[userId].podiums++;
                    userStats[userId].categories.push(categoryId);
                    userStats[userId].categoriesWithAwards[categoryId] = 'gold';
                } else if (row.awardType === AgpaAwardType.sylver) {
                    userStats[userId].sylvers++;
                    userStats[userId].podiums++;
                    userStats[userId].categoriesWithAwards[categoryId] = 'sylver';
                } else if (row.awardType === AgpaAwardType.bronze) {
                    userStats[userId].bronzes++;
                    userStats[userId].podiums++;
                    userStats[userId].categoriesWithAwards[categoryId] = 'bronze';
                } else if (row.awardType === AgpaAwardType.diamond) {
                    userStats[userId].diamonds++;
                    userStats[userId].categoriesWithAwards[categoryId] = 'diamond';
                } else if (row.awardType === AgpaAwardType.nominated) {
                    userStats[userId].nominated++;
                    userStats[userId].categoriesWithAwards[categoryId] = 'nominated';
                }
            });

            // Ajouter les données de l'année pour chaque utilisateur
            Object.keys(userStats).forEach(userId => {
                if (!usersYearData[userId]) {
                    usersYearData[userId] = [];
                }

                usersYearData[userId].push({
                    year,
                    totalPoints: userStats[userId].totalPoints,
                    golds: userStats[userId].golds,
                    sylvers: userStats[userId].sylvers,
                    bronzes: userStats[userId].bronzes,
                    diamonds: userStats[userId].diamonds,
                    nominated: userStats[userId].nominated,
                    podiums: userStats[userId].podiums,
                    categories: userStats[userId].categories,
                    categoriesWithAwards: userStats[userId].categoriesWithAwards
                });
            });
        }

        // S'assurer que chaque utilisateur a des données pour les 3 années (remplir avec des 0 si absent)
        Object.keys(usersYearData).forEach(userId => {
            const userYears = usersYearData[userId];
            const existingYears = new Set(userYears.map(d => d.year));

            years.forEach(year => {
                if (!existingYears.has(year)) {
                    usersYearData[userId].push({
                        year,
                        totalPoints: 0,
                        golds: 0,
                        sylvers: 0,
                        bronzes: 0,
                        diamonds: 0,
                        nominated: 0,
                        podiums: 0,
                        categories: [],
                        categoriesWithAwards: {}
                    });
                }
            });

            // Trier par année
            usersYearData[userId].sort((a, b) => a.year - b.year);
        });

        // Analyser les badges d'évolution
        const slidingProfiles = analyzeSlidingProfiles(usersYearData);

        return slidingProfiles;
    }

    /**
     * Récupère l'historique complet des badges d'un utilisateur
     * Permet de savoir quels badges ont été obtenus et sur quelles années
     * @param user l'utilisateur concerné
     */
    async getMyBadgesHistory(user: User) {
        return this.getBadgesHistoryForUser(user.id);
    }

    /**
     * Récupère l'historique des badges pour un utilisateur spécifique (version admin)
     * @param userId l'identifiant de l'utilisateur
     */
    async getBadgesHistoryForUser(userId: number) {
        const maxYear = getMaxArchiveEdition();

        // On va chercher les badges pour toutes les années depuis BADGES_FIRST_YEAR
        const allYears = [];
        for (let year = BADGES_FIRST_YEAR; year <= maxYear; year++) {
            allYears.push(year);
        }

        const badgeHistory: Record<string, {
            badge: string;
            years: number[];
            isActive: boolean;
            everObtained: boolean;
            type: 'voter' | 'photographer' | 'combo';
        }> = {};

        const last3Years = [maxYear - 2, maxYear - 1, maxYear].filter(y => y >= 2006);

        // Badges enregistrés de la personne, toutes éditions confondues
        const stored = (await this.getStoredBadges({ toYear: maxYear, userIds: [userId] }))[userId] ?? [];
        for (const { badge: badgeName, type, year } of stored) {
            if (!badgeHistory[badgeName]) {
                badgeHistory[badgeName] = { badge: badgeName, years: [], isActive: false, everObtained: true, type };
            }
            if (!badgeHistory[badgeName].years.includes(year)) badgeHistory[badgeName].years.push(year);
            if (last3Years.includes(year)) badgeHistory[badgeName].isActive = true;
        }
        Object.values(badgeHistory).forEach(h => h.years.sort((a, b) => a - b));

        // Titres des badges accordés au sexe de la personne (ex : « La Curieuse »)
        const owner = await getRepository(User).findOne({ where: { id: Equal(userId) }, relations: ["person"] });

        return {
            badgeHistory,
            badgeTitles: badgeTitlesFor(owner?.person?.sex as unknown as string),
            badgeRarity: await this.getBadgeRarity(Object.keys(badgeHistory)),
            last3Years,
            allYears
        };
    }

    /**
     * Badges des membres actifs d'une famille, et le badge principal de chacun
     * Un membre est retenu s'il a participé aux AGPA ces 3 dernières années, même si son compte est inactif
     * Le badge principal est le badge le plus rare obtenu récemment, distinct au sein de la famille autant que possible
     * @param family le nom de la famille (gueudelot, guyomard, guibert)
     */
    private async computeFamilyMainBadges(family: string) {
        const maxYear = getMaxArchiveEdition();
        const last3Years = [maxYear - 2, maxYear - 1, maxYear].filter(y => y >= 2006);

        // Récupérer tous les utilisateurs de la famille, comptes inactifs compris :
        // une personne décédée ou partie de la famille garde son historique AGPA
        const userRepo = getRepository(User);
        const users = await userRepo
            .createQueryBuilder('user')
            .innerJoin('user.person', 'person')
            .where('LOWER(person.rootFamily) = LOWER(:family)', { family })
            .select(['user.id', 'user.username', 'person.rootFamily', 'person.sex'])
            .getMany();

        // Badges enregistrés des 3 dernières éditions, pour toute la famille
        const familyMembersData = [];
        const frequency = await this.getBadgeFrequency();
        const stored = users.length > 0
            ? await this.getStoredBadges({ fromYear: last3Years[0], toYear: maxYear, userIds: users.map(u => u.id) })
            : {};

        for (const user of users) {
            const sex = user.person?.sex as unknown as string;
            const allBadges = (stored[user.id] ?? []).map(b => ({ ...b, title: badgeTitle(b.badge, sex) }));

            // Si l'utilisateur a des badges récents, l'ajouter à la liste avec TOUS ses badges
            if (allBadges.length > 0) {
                // Du plus remarquable (score d'attribution) au moins remarquable, puis le plus rare, puis le plus récent
                allBadges.sort((a, b) => b.selectionScore - a.selectionScore
                    || badgeRarityRank(a.badge, frequency) - badgeRarityRank(b.badge, frequency) || b.year - a.year);

                // Dédupliquer les badges : garder seulement la version la plus remarquable de chaque badge
                const uniqueBadgesMap = new Map<string, any>();
                for (const badge of allBadges) {
                    const badgeKey = `${badge.badge}_${badge.type}`; // Clé unique par nom + type
                    if (!uniqueBadgesMap.has(badgeKey)) {
                        uniqueBadgesMap.set(badgeKey, badge); // Garde le premier (le plus remarquable grâce au tri)
                    }
                }
                const uniqueBadges = Array.from(uniqueBadgesMap.values());

                familyMembersData.push({
                    userId: user.id,
                    username: user.username,
                    allBadges: uniqueBadges, // Badges uniques pour l'affichage
                    totalBadges: uniqueBadges.length
                });
            }
        }

        // Tri par nombre de badges décroissant, puis par nom
        familyMembersData.sort((a, b) => {
            if (b.totalBadges !== a.totalBadges) {
                return b.totalBadges - a.totalBadges;
            }
            return a.username.localeCompare(b.username);
        });

        // Attribution intelligente des badges pour garantir la diversité
        // Chaque membre doit avoir un badge différent au sein de la famille
        // Note: les badges sont déjà uniques par membre (pas de doublons d'années)
        const usedBadges = new Set<string>();
        const familyMembers = [];

        for (const memberData of familyMembersData) {
            // Chercher le badge le plus prioritaire qui n'est pas déjà utilisé
            let selectedBadge = null;

            for (const badge of memberData.allBadges) {
                const badgeKey = `${badge.badge}_${badge.type}`; // Clé sans année (déjà unique)
                if (!usedBadges.has(badgeKey)) {
                    selectedBadge = badge;
                    usedBadges.add(badgeKey);
                    break;
                }
            }

            // Si tous les badges sont déjà pris, prendre le premier quand même
            // (cas très rare où il y a plus de membres que de badges uniques)
            if (!selectedBadge && memberData.allBadges.length > 0) {
                selectedBadge = memberData.allBadges[0];
            }

            familyMembers.push({
                userId: memberData.userId,
                username: memberData.username,
                mainBadge: selectedBadge,
                totalBadges: memberData.totalBadges,
                allBadges: memberData.allBadges // Inclure TOUS les badges pour l'affichage détaillé
            });
        }

        return { last3Years, members: familyMembers };
    }

    /**
     * Récupère les membres actifs d'une famille avec leurs badges principaux (cf. computeFamilyMainBadges)
     * @param family le nom de la famille (gueudelot, guyomard, guibert)
     */
    async getFamilyBadges(family: string) {
        try {
            const { last3Years, members } = await this.computeFamilyMainBadges(family);
            return {
                success: true,
                family,
                members,
                last3Years
            };
        } catch (error) {
            logger.error('Error in getFamilyBadges:', error);
            return {
                success: false,
                error: error.message,
                members: []
            };
        }
    }

    /**
     * Livre de famille : les personnes d'une famille regroupées en générations et en foyers,
     * chacune avec sa photo et son titre principal (cf. computeFamilyMainBadges) ; pour les anciens participants
     * sans badge sur les 3 dernières éditions, le plus rare de leur dernière édition avec badge
     * @param family le nom de la famille (gueudelot, guyomard, guibert)
     */
    async getFamilyBook(family: string) {
        const familyKey = (family ?? "").toLowerCase();
        if (!FAMILY_BOOK_FAMILIES.includes(familyKey)) {
            throw new BadRequestError(`Famille inconnue : ${family}`);
        }

        const rows: any[] = await this.catRepo.query(`
            SELECT p.id, p.firstname, p.lastname, p.sex, p."dateOfBirth", p."dateOfDeath", p."rootFamily",
                p."fatherId", p."motherId", p."spouseId", p.trombis, u.id as "userId", u."isActive"
            FROM person p
            LEFT JOIN public."user" u ON u."personId" = p.id
            ORDER BY p.id, u."isActive" DESC, u.id
        `);
        // Une personne peut être liée à plusieurs comptes : on garde le premier (actif de préférence)
        const persons = new Map<number, any>();
        rows.forEach(row => persons.has(row.id) || persons.set(row.id, row));

        // Seules les personnes qui ont un compte figurent dans le livre (les ancêtres sans compte
        // n'ont jamais participé aux AGPA, mais servent de lien entre les générations).
        // Ceux qui ont quitté la famille (compte désactivé de leur vivant) n'y figurent plus.
        const book = buildFamilyBook(Array.from(persons.values()), familyKey, p => !!p.userId && !hasLeftFamily(p));
        const households = [...book.generations.flatMap(g => g.households), ...book.others];

        // Titres principaux : chaque personne reçoit celui calculé dans sa propre famille
        const placedFamilies = new Set<string>([familyKey]);
        households.forEach(h => h.members.forEach(m => {
            const f = (m.rootFamily ?? "").toLowerCase();
            if (m.userId && FAMILY_BOOK_FAMILIES.includes(f)) placedFamilies.add(f);
        }));
        const titles = new Map<number, any>();
        let last3Years: number[] = [];
        for (const f of placedFamilies) {
            const result = await this.computeFamilyMainBadges(f);
            if (f === familyKey) last3Years = result.last3Years;
            result.members.forEach(m => m.mainBadge && !titles.has(m.userId) && titles.set(m.userId, m.mainBadge));
        }

        // Anciens participants (décédés, partis…) sans badge sur les 3 dernières éditions : leur dernier titre
        const sexByUser = new Map<number, string>();
        households.forEach(h => h.members.forEach(m => m.userId && sexByUser.set(m.userId, m.sex)));
        const withoutTitle = Array.from(sexByUser.keys()).filter(userId => !titles.has(userId));
        if (withoutTitle.length > 0) {
            const frequency = await this.getBadgeFrequency();
            const rows: any[] = await this.catRepo.query(`
                SELECT "userId", year, "badgeName", "badgeType" FROM agpa_user_badge
                WHERE year >= ${BADGES_FIRST_YEAR} AND "userId" = ANY($1)
            `, [withoutTitle]);
            const lastBadges = new Map<number, any[]>();
            rows.forEach(row => {
                const current = lastBadges.get(row.userId);
                if (!current || row.year > current[0].year) lastBadges.set(row.userId, [row]);
                else if (row.year === current[0].year) current.push(row);
            });
            lastBadges.forEach((badges, userId) => {
                const best = badges.sort((a, b) => badgeRarityRank(a.badgeName, frequency) - badgeRarityRank(b.badgeName, frequency))[0];
                const meta = getBadgeMetadata(best.badgeName);
                titles.set(userId, {
                    badge: best.badgeName,
                    title: badgeTitle(best.badgeName, sexByUser.get(userId)),
                    type: best.badgeType,
                    icon: meta?.icon ?? "fas fa-award",
                    color: meta?.color ?? "#c9a24a",
                    year: best.year
                });
            });
        }

        // Titres d'honneur (comptes désactivés avant la création des badges)
        sexByUser.forEach((_, userId) => {
            const honor = honoraryTitleOf(userId);
            if (honor) titles.set(userId, { badge: null, type: "honor", year: null, ...honor });
        });

        const urlFiles = process.env.URL_FILES ?? "/files/";
        const toPortrait = (p: any) => {
            const trombis = Array.isArray(p.trombis) ? p.trombis.filter((t: any) => Number.isInteger(+t?.year)) : [];
            const lastTrombi = trombis.length > 0 ? trombis.reduce((a: any, b: any) => (+b.year > +a.year ? b : a)) : null;
            const badge = p.userId ? titles.get(p.userId) : null;
            return {
                id: p.id,
                firstname: p.firstname,
                lastname: p.lastname,
                sex: p.sex,
                birthYear: yearOf(p.dateOfBirth),
                deathYear: yearOf(p.dateOfDeath),
                photo: lastTrombi
                    ? `${urlFiles}trombi/mini/${p.id}_${lastTrombi.year}.jpg`
                    : p.userId ? `${urlFiles}avatars/${String(p.userId).padStart(3, "0")}.png` : null,
                userId: p.userId ?? null,
                title: badge
                    ? { badge: badge.badge, title: badge.title, type: badge.type, icon: badge.icon, color: badge.color, year: badge.year }
                    : null
            };
        };
        const toHousehold = (h: { members: any[] }) => ({ members: h.members.map(toPortrait) });

        return {
            family: familyKey,
            last3Years,
            generations: book.generations.map(g => ({ index: g.index, households: g.households.map(toHousehold) })),
            others: book.others.map(toHousehold)
        };
    }

    /**
     * Calcule et enregistre les scores et classements V2026 des photos d'une édition.
     * Ni les colonnes V2010, ni les AGPA, ni les badges ne sont modifiés.
     * @param context le contexte de l'édition (cf. getMetaData)
     */
    private async computeAndSaveScoresV2026(context: any) {
        // Vérifier les votes
        context = await p4CheckVotes(context);

        // Initialise ctx.photos et le nombre de votes valides (en mémoire uniquement : rien n'est écrit en V2010)
        context = await p4ComputeNotes(context);

        // Calculer les scores V2026
        context = await computeScoresV2026(context);

        // Sauvegarder uniquement les colonnes V2026 des photos
        const updateQueries: string[] = [];
        for (const photoId in context.photos) {
            const photo = context.photos[photoId];
            const scoreDetailsJson = photo.scoreDetails
                ? `'${JSON.stringify(photo.scoreDetails).replace(/'/g, "''")}'`
                : "NULL";
            updateQueries.push(`
                UPDATE agpa_photo SET
                    "scoreV2026" = ${photo.scoreV2026 ?? "NULL"},
                    "rankingV2026" = ${photo.rankingV2026 ?? "NULL"},
                    "scoreDetails" = ${scoreDetailsJson}
                WHERE id = ${photo.id}
            `);
        }
        if (updateQueries.length > 0) {
            await this.photoRepo.query(updateQueries.join(";"));
        }
        return { context, photosUpdated: updateQueries.length };
    }

    /**
     * Relance le calcul V2026 (scores et classements des photos) d'une seule édition, à partir des votes en base.
     * Les AGPA et les badges déjà attribués ne changent pas.
     * @param year l'année de l'édition
     */
    async recalculateScoresV2026(year: number) {
        const { context, photosUpdated } = await this.computeAndSaveScoresV2026(await getMetaData(year, true));
        logger.info(`Calcul V2026 relancé pour l'année ${context.year}: ${photosUpdated} photos`);
        return { year: context.year, photosUpdated };
    }

    /**
     * Recalcule le palmarès V2026 de toutes les éditions (algorithme V2026 uniquement).
     *
     * Pour chaque année :
     * - les scores et classements V2026 des photos (scoreV2026, rankingV2026, scoreDetails) sont recalculés ;
     * - les colonnes V2010 des photos (votes, score, scoreV2010, rankingV2010...) ne sont JAMAIS modifiées ;
     * - les AGPA et badges ne sont recalculés que pour les éditions attribuées en V2026
     *   (postérieures à LAST_V2010_EDITION et dont tous les AGPA en base sont en V2026).
     *   Les AGPA V2010 (2006-2025) ne sont jamais supprimés ni recréés.
     *
     * @param fromYear année de début (défaut: 2006)
     * @param toYear année de fin (défaut: année courante)
     * @returns un résumé du recalcul pour chaque année
     */
    async recalculateAllEditions(
        fromYear: number = 2006,
        toYear: number = new Date().getFullYear()
    ) {
        const results: Array<{
            year: number;
            success: boolean;
            photosUpdated: number;
            awardsStatus?: "recalculated" | "protected" | "none";
            awardsDeleted?: number;
            awardsCreated?: number;
            badgesCreated?: number;
            badgeError?: string;
            error?: string;
        }> = [];

        logger.info(`Début du recalcul V2026 pour les éditions ${fromYear} à ${toYear}`);

        for (let year = fromYear; year <= toYear; year++) {
            try {
                logger.info(`Recalcul V2026 pour l'année ${year}...`);

                // Récupérer le contexte de l'année
                let context = await getMetaData(year, true);

                // Vérifier qu'il y a des photos pour cette année
                if (!context.categories || Object.keys(context.categories).length === 0) {
                    results.push({
                        year,
                        success: false,
                        photosUpdated: 0,
                        error: "Pas de catégories pour cette année"
                    });
                    continue;
                }

                // Calculer et enregistrer les scores V2026
                const computed = await this.computeAndSaveScoresV2026(context);
                context = computed.context;
                const photosUpdated = computed.photosUpdated;

                // Les AGPA ne sont recalculés que pour les éditions attribuées en V2026
                const existing = await this.catRepo.query(
                    `SELECT "algorithmVersion", COUNT(*)::int AS count FROM agpa_award WHERE year = $1 GROUP BY "algorithmVersion"`,
                    [year]
                );
                const hasV2010Awards = existing.some(r => r.algorithmVersion !== "V2026");
                const hasV2026Awards = existing.some(r => r.algorithmVersion === "V2026");

                if (year <= LAST_V2010_EDITION || hasV2010Awards || !hasV2026Awards) {
                    const awardsStatus = year <= LAST_V2010_EDITION || hasV2010Awards ? "protected" : "none";
                    results.push({ year, success: true, photosUpdated, awardsStatus });
                    logger.info(`Année ${year}: ${photosUpdated} photos (scores V2026), AGPA ${awardsStatus === "protected" ? "protégés (V2010)" : "non attribués"}`);
                    continue;
                }

                context = await p4AgpaAttributionV2026(context);
                context = await p4DiamondAttributionV2026(context);
                context = await p4HonorAttributionV2026(context);

                // Supprimer les awards V2026 existants pour cette année
                const deleteResult = await this.catRepo.query(
                    `DELETE FROM agpa_award WHERE year = $1 AND "algorithmVersion" = 'V2026'`,
                    [year]
                );
                const awardsDeleted = deleteResult?.[1] ?? deleteResult?.rowCount ?? 0;
                logger.info(`${awardsDeleted} awards V2026 supprimés pour ${year}`);

                // Collecter les nouveaux awards
                let awards = [];

                // Awards des photos (catégories normales et meilleur titre)
                for (const pid in context.photos) {
                    const p = context.photos[pid];
                    let a = Array.isArray(p.awards) ? p.awards : [];
                    a = a.map(e => ({ ...e, photoId: +pid, userId: p.userId }));
                    awards = awards.concat(a);
                }

                // Awards des photographes (meilleur photographe et honneur)
                for (const uid in context.users) {
                    const u = context.users[uid];
                    let a = Array.isArray(u.awards) ? u.awards : [];
                    a = a.filter(e => e.categoryId === -1 || e.award === AgpaAwardType.honor);
                    a = a.map(e => ({ ...e, userId: u.id }));
                    awards = awards.concat(a);
                }

                awards.sort((a, b) => a.categoryId - b.categoryId);

                // Sauvegarder les nouveaux awards
                let awardsCreated = 0;
                if (awards.length > 0) {
                    const sqlValues = [];
                    for (const a of awards) {
                        if (a.categoryId === -1) {
                            sqlValues.push(`(${year}, ${a.categoryId}, ${a.userId}, NULL, '${a.award}', 'V2026', ${palmaresPoints(a.award, year)})`);
                        } else {
                            sqlValues.push(`(${year}, ${a.categoryId}, ${a.userId}, ${a.photoId}, '${a.award}', 'V2026', ${palmaresPoints(a.award, year)})`);
                        }
                    }
                    await this.catRepo.query(
                        `INSERT INTO agpa_award (year, "categoryId", "userId", "photoId", award, "algorithmVersion", points) VALUES ${sqlValues.join(",")};`
                    );
                    awardsCreated = awards.length;
                    logger.info(`${awardsCreated} awards V2026 créés pour ${year}`);
                }

                // Recalculer les badges pour cette année
                let badgesCreated = 0;
                let badgeError: string | undefined;
                try {
                    logger.info(`Recalcul des badges pour l'année ${year}...`);
                    const badgeResult = await agpaBadgeService.computeBadgesForYear(year);
                    badgesCreated = badgeResult.createdCount;
                    if (!badgeResult.success) {
                        badgeError = badgeResult.message;
                    }
                    logger.info(`Année ${year}: ${badgesCreated} badges créés`);
                } catch (badgeErr) {
                    badgeError = badgeErr.message || String(badgeErr);
                    logger.error(`Erreur lors du calcul des badges pour l'année ${year}:`, badgeErr);
                }

                results.push({
                    year,
                    success: true,
                    photosUpdated,
                    awardsStatus: "recalculated",
                    awardsDeleted,
                    awardsCreated,
                    badgesCreated,
                    badgeError
                });

                logger.info(`Année ${year}: ${photosUpdated} photos, ${awardsCreated} awards, ${badgesCreated} badges`);

            } catch (error) {
                logger.error(`Erreur lors du recalcul V2026 pour l'année ${year}:`, error);
                results.push({
                    year,
                    success: false,
                    photosUpdated: 0,
                    error: error.message || String(error)
                });
            }
        }

        // Résumé
        const successCount = results.filter(r => r.success).length;
        const totalPhotos = results.reduce((sum, r) => sum + r.photosUpdated, 0);
        const totalAwardsDeleted = results.reduce((sum, r) => sum + (r.awardsDeleted || 0), 0);
        const totalAwardsCreated = results.reduce((sum, r) => sum + (r.awardsCreated || 0), 0);
        const totalBadges = results.reduce((sum, r) => sum + (r.badgesCreated || 0), 0);

        logger.info(`Recalcul V2026 terminé: ${successCount}/${results.length} années, ${totalPhotos} photos, ${totalAwardsCreated} awards, ${totalBadges} badges`);

        return {
            summary: {
                algorithm: "V2026",
                yearsProcessed: results.length,
                yearsSuccess: successCount,
                yearsFailed: results.length - successCount,
                totalPhotosUpdated: totalPhotos,
                totalAwardsDeleted,
                totalAwardsCreated,
                totalBadgesCreated: totalBadges
            },
            details: results
        };
    }

    /**
     * Génère les données d'export CSV pour une édition AGPA
     * @param year l'année de l'édition à exporter
     * @returns un objet contenant les données CSV pour photos, users, votes, categories, awards et badges
     */
    /**
     * Palmarès par participant et par édition, à partir des points enregistrés dans agpa_award
     * @param year l'édition à exporter (toutes si absente)
     */
    private async getPalmaresExportRows(year?: number) {
        return this.catRepo.query(`
            SELECT a.year, a."userId", u.username,
                COUNT(*) FILTER (WHERE a.award = 'diamond') as diamond,
                COUNT(*) FILTER (WHERE a.award = 'gold') as gold,
                COUNT(*) FILTER (WHERE a.award = 'sylver') as sylver,
                COUNT(*) FILTER (WHERE a.award = 'bronze') as bronze,
                COUNT(*) FILTER (WHERE a.award = 'nominated') as nominated,
                COUNT(*) FILTER (WHERE a.award = 'honor') as honor,
                COALESCE(SUM(a.points), 0) as points
            FROM agpa_award a
            LEFT JOIN "user" u ON a."userId" = u.id
            ${year ? "WHERE a.year = $1" : ""}
            GROUP BY a.year, a."userId", u.username
            ORDER BY a.year DESC, points DESC, u.username
        `, year ? [year] : []);
    }

    async getExportData(year: number): Promise<{
        photos: string;
        users: string;
        votes: string;
        categories: string;
        awards: string;
        palmares: string;
        badges: string;
    }> {
        // Photos de l'édition
        const photosQuery = `
            SELECT
                p.id, p.year, p.title, p.filename, p.votes, p."votesTitle",
                p.score, p."scoreV2010", p."scoreV2026", p."rankingV2010", p."rankingV2026",
                p."categoryId", p."userId",
                u.username as "authorUsername"
            FROM agpa_photo p
            LEFT JOIN "user" u ON p."userId" = u.id
            WHERE p.year = $1
            ORDER BY p."categoryId", p."rankingV2026" NULLS LAST
        `;
        const photos = await this.catRepo.query(photosQuery, [year]);

        // Utilisateurs ayant participé
        const usersQuery = `
            SELECT DISTINCT
                u.id, u.username, u."rootFamily",
                per.firstname, per.lastname, per.sex
            FROM "user" u
            LEFT JOIN person per ON u."personId" = per.id
            WHERE u.id IN (
                SELECT DISTINCT "userId" FROM agpa_photo WHERE year = $1
                UNION
                SELECT DISTINCT "userId" FROM agpa_vote WHERE year = $1
            )
            ORDER BY u.username
        `;
        const users = await this.catRepo.query(usersQuery, [year]);

        // Votes de l'édition
        const votesQuery = `
            SELECT
                v.id, v.year, v."userId", v."photoId", v."categoryId", v.score
            FROM agpa_vote v
            WHERE v.year = $1
            ORDER BY v."userId", v."categoryId", v."photoId"
        `;
        const votes = await this.catRepo.query(votesQuery, [year]);

        // Catégories de l'édition
        const categoriesQuery = `
            SELECT DISTINCT
                c.id, c.title, c.description, c."order",
                (SELECT COUNT(*) FROM agpa_photo p WHERE p."categoryId" = c.id AND p.year = $1) as "photoCount",
                (SELECT COUNT(DISTINCT "userId") FROM agpa_photo p WHERE p."categoryId" = c.id AND p.year = $1) as "userCount"
            FROM agpa_category c
            WHERE c.id IN (SELECT DISTINCT "categoryId" FROM agpa_photo WHERE year = $1)
               OR c.id < 0
            ORDER BY c."order"
        `;
        const categories = await this.catRepo.query(categoriesQuery, [year]);

        // Awards de l'édition
        const awardsQuery = `
            SELECT
                a.id, a.year, a."categoryId", a."userId", a."photoId", a.award, a.points, a."algorithmVersion",
                u.username as "winnerUsername",
                p.title as "photoTitle"
            FROM agpa_award a
            LEFT JOIN "user" u ON a."userId" = u.id
            LEFT JOIN agpa_photo p ON a."photoId" = p.id
            WHERE a.year = $1
            ORDER BY a."categoryId", a.award
        `;
        const awards = await this.catRepo.query(awardsQuery, [year]);

        // Badges de l'édition
        const badgesQuery = `
            SELECT
                b.id, b.year, b."userId", b."badgeName", b."badgeType", b."badgeTiming", b."isActive",
                u.username
            FROM agpa_user_badge b
            LEFT JOIN "user" u ON b."userId" = u.id
            WHERE b.year = $1
            ORDER BY u.username, b."badgeType"
        `;
        const badges = await this.catRepo.query(badgesQuery, [year]);

        // Convertir en CSV
        const toCsv = (data: any[], columns: string[]): string => {
            if (data.length === 0) return columns.join(";") + "\n";
            const header = columns.join(";");
            const rows = data.map(row =>
                columns.map(col => {
                    const val = row[col];
                    if (val === null || val === undefined) return "";
                    if (typeof val === "string" && (val.includes(";") || val.includes('"') || val.includes("\n"))) {
                        return `"${val.replace(/"/g, '""')}"`;
                    }
                    return String(val);
                }).join(";")
            );
            return [header, ...rows].join("\n");
        };

        return {
            photos: toCsv(photos, ["id", "year", "title", "filename", "votes", "votesTitle", "score", "scoreV2010", "scoreV2026", "rankingV2010", "rankingV2026", "categoryId", "userId", "authorUsername"]),
            users: toCsv(users, ["id", "username", "rootFamily", "firstname", "lastname", "sex"]),
            votes: toCsv(votes, ["id", "year", "userId", "photoId", "categoryId", "score"]),
            categories: toCsv(categories, ["id", "title", "description", "order", "photoCount", "userCount"]),
            awards: toCsv(awards, ["id", "year", "categoryId", "userId", "photoId", "award", "points", "algorithmVersion", "winnerUsername", "photoTitle"]),
            palmares: toCsv(await this.getPalmaresExportRows(year), PALMARES_EXPORT_COLUMNS),
            badges: toCsv(badges, ["id", "year", "userId", "badgeName", "badgeType", "badgeTiming", "isActive", "username"])
        };
    }

    /**
     * Génère les données d'export CSV pour toutes les éditions AGPA
     * @returns un objet contenant les données CSV pour photos, users, votes, categories, awards et badges
     */
    async getAllExportData(): Promise<{
        photos: string;
        users: string;
        votes: string;
        categories: string;
        awards: string;
        palmares: string;
        badges: string;
    }> {
        const photos = await this.catRepo.query(`
            SELECT p.id, p.year, p.title, p.filename, p.votes, p."votesTitle",
                   p.score, p."scoreV2010", p."scoreV2026", p."rankingV2010", p."rankingV2026",
                   p."categoryId", p."userId", u.username as "authorUsername"
            FROM agpa_photo p
            LEFT JOIN "user" u ON p."userId" = u.id
            ORDER BY p.year DESC, p."categoryId", p."rankingV2026" NULLS LAST
        `);

        const users = await this.catRepo.query(`
            SELECT DISTINCT u.id, u.username, u."rootFamily", per.firstname, per.lastname, per.sex
            FROM "user" u
            LEFT JOIN person per ON u."personId" = per.id
            WHERE u.id IN (
                SELECT DISTINCT "userId" FROM agpa_photo
                UNION
                SELECT DISTINCT "userId" FROM agpa_vote
            )
            ORDER BY u.username
        `);

        const votes = await this.catRepo.query(`
            SELECT v.id, v.year, v."userId", v."photoId", v."categoryId", v.score
            FROM agpa_vote v
            ORDER BY v.year DESC, v."userId", v."categoryId", v."photoId"
        `);

        const categories = await this.catRepo.query(`
            SELECT c.id, c.title, c.description, c."order", c.color, c."from", c."to"
            FROM agpa_category c
            ORDER BY c."order"
        `);

        const awards = await this.catRepo.query(`
            SELECT a.id, a.year, a."categoryId", a."userId", a."photoId", a.award, a.points, a."algorithmVersion",
                   u.username as "winnerUsername", p.title as "photoTitle"
            FROM agpa_award a
            LEFT JOIN "user" u ON a."userId" = u.id
            LEFT JOIN agpa_photo p ON a."photoId" = p.id
            ORDER BY a.year DESC, a."categoryId", a.award
        `);

        const badges = await this.catRepo.query(`
            SELECT b.id, b.year, b."userId", b."badgeName", b."badgeType", b."badgeTiming", b."isActive",
                   u.username
            FROM agpa_user_badge b
            LEFT JOIN "user" u ON b."userId" = u.id
            ORDER BY b.year DESC, u.username, b."badgeType"
        `);

        const toCsv = (data: any[], columns: string[]): string => {
            if (data.length === 0) return columns.join(";") + "\n";
            const header = columns.join(";");
            const rows = data.map(row =>
                columns.map(col => {
                    const val = row[col];
                    if (val === null || val === undefined) return "";
                    if (typeof val === "string" && (val.includes(";") || val.includes('"') || val.includes("\n"))) {
                        return `"${val.replace(/"/g, '""')}"`;
                    }
                    return String(val);
                }).join(";")
            );
            return [header, ...rows].join("\n");
        };

        return {
            photos: toCsv(photos, ["id", "year", "title", "filename", "votes", "votesTitle", "score", "scoreV2010", "scoreV2026", "rankingV2010", "rankingV2026", "categoryId", "userId", "authorUsername"]),
            users: toCsv(users, ["id", "username", "rootFamily", "firstname", "lastname", "sex"]),
            votes: toCsv(votes, ["id", "year", "userId", "photoId", "categoryId", "score"]),
            categories: toCsv(categories, ["id", "title", "description", "order", "color", "from", "to"]),
            awards: toCsv(awards, ["id", "year", "categoryId", "userId", "photoId", "award", "points", "algorithmVersion", "winnerUsername", "photoTitle"]),
            palmares: toCsv(await this.getPalmaresExportRows(), PALMARES_EXPORT_COLUMNS),
            badges: toCsv(badges, ["id", "year", "userId", "badgeName", "badgeType", "badgeTiming", "isActive", "username"])
        };
    }
}

export const agpaService = new AgpaService();
