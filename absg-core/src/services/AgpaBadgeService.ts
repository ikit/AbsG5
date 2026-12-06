import { AgpaUserBadge, BadgeType, BadgeTiming, User } from "../entities";
import { getRepository } from "../middleware/database";
import { agpaService } from "./AgpaService";
import { logger } from "../middleware/logger";
import { BADGES_FIRST_YEAR } from "../middleware/agpaVoteProfilesHelper";
import { selectEditionBadges } from "../middleware/agpaBadgeSelectionHelper";
import { getMaxArchiveEdition } from "../middleware/agpaCommonHelpers";

/**
 * Service dédié à la gestion et au calcul des badges AGPA
 */
class AgpaBadgeService {
    private get badgeRepo() {
        return getRepository(AgpaUserBadge);
    }

    private get userRepo() {
        return getRepository(User);
    }

    /**
     * Recalcule les badges d'une édition
     * Supprime les badges existants pour cette année, repère tous les badges auxquels chacun a droit,
     * les trie (cf. selectEditionBadges, qui tient compte des badges des éditions précédentes) et enregistre
     * ceux retenus, avec leur score d'attribution.
     * Les éditions suivantes dépendent de celle-ci : pour en recalculer plusieurs, utiliser computeAllBadges.
     * @param year l'année pour laquelle recalculer les badges
     * @returns statistiques du calcul (nombre de badges créés, utilisateurs traités, etc.)
     */
    async computeBadgesForYear(year: number) {
        logger.info(`[AgpaBadgeService] Début du calcul des badges pour l'année ${year}`);

        const startTime = Date.now();
        let deletedCount = 0;
        let createdCount = 0;
        let processedUsers = 0;
        const errors: string[] = [];

        try {
            // Étape 1 : supprimer les badges existants de l'édition
            const deleteResult = await this.badgeRepo
                .createQueryBuilder()
                .delete()
                .where("year = :year", { year })
                .execute();
            deletedCount = deleteResult.affected || 0;
            logger.info(`[AgpaBadgeService] ${deletedCount} badges supprimés`);

            // Étape 2 : tous les badges auxquels chacun a droit, et l'historique des éditions précédentes
            const { candidates, linkGroups, families } = await agpaService.getBadgeCandidates(year);
            const history = await agpaService.getBadgeHistory(year);

            // Étape 3 : le tri
            const selected = selectEditionBadges(candidates, history, families, year, linkGroups);

            // Étape 4 : enregistrement
            const users = await this.userRepo.find();
            for (const [userId, badges] of Object.entries(selected)) {
                const user = users.find(u => u.id === Number(userId));
                if (!user || badges.length === 0) continue;
                processedUsers++;
                for (const b of badges) {
                    try {
                        await this.createBadge(
                            user,
                            year,
                            b.badge,
                            BadgeType[b.type],
                            b.timing === "progressive" ? BadgeTiming.progressive : BadgeTiming.direct,
                            { ...(b.stats as object ?? {}), selectionScore: b.selectionScore }
                        );
                        createdCount++;
                    } catch (error) {
                        const errorMsg = `Erreur badge ${b.badge} pour ${user.username} (${user.id}) : ${error.message}`;
                        logger.error(`[AgpaBadgeService] ${errorMsg}`);
                        errors.push(errorMsg);
                    }
                }
            }

            const duration = Date.now() - startTime;
            logger.info(`[AgpaBadgeService] Calcul terminé en ${duration}ms: ${createdCount} badges créés pour ${processedUsers} utilisateurs`);

            return {
                success: errors.length === 0,
                year,
                deletedCount,
                createdCount,
                processedUsers,
                duration,
                errors,
                message: `${createdCount} badges créés avec succès pour ${processedUsers} utilisateurs`
            };

        } catch (error) {
            const duration = Date.now() - startTime;
            logger.error(`[AgpaBadgeService] Erreur fatale: ${error.message}`);

            return {
                success: false,
                year,
                deletedCount,
                createdCount,
                processedUsers,
                duration,
                errors: [...errors, error.message],
                message: `Erreur lors du calcul des badges: ${error.message}`
            };
        }
    }

    /**
     * Recalcule les badges de toutes les éditions, de BADGES_FIRST_YEAR à la dernière édition terminée,
     * dans l'ordre (chaque édition tient compte des badges des précédentes).
     * Ne touche qu'aux badges, jamais aux récompenses. Les badges d'une édition en cours sont retirés.
     * @returns le résultat de chaque édition
     */
    async computeAllBadges() {
        // Les badges d'une édition pas encore terminée seront attribués à sa clôture :
        // on retire ceux d'un éventuel calcul anticipé, qui empêcheraient ce calcul
        const lastYear = getMaxArchiveEdition();
        await this.badgeRepo.createQueryBuilder().delete().where("year > :lastYear", { lastYear }).execute();

        const results = [];
        for (let year = BADGES_FIRST_YEAR; year <= lastYear; year++) {
            const result = await this.computeBadgesForYear(year);
            results.push(result);
            if (!result.success) break;
        }
        return {
            success: results.every(r => r.success),
            results,
            createdCount: results.reduce((sum, r) => sum + r.createdCount, 0)
        };
    }

    /**
     * Calcule les badges d'une édition qui vient de se terminer, s'ils ne l'ont pas encore été
     * (à la clôture de l'édition : ils sont ensuite figés)
     * @param year l'année de l'édition
     */
    async computeBadgesIfMissing(year: number) {
        const existing = await this.badgeRepo.count({ where: { year } });
        if (existing === 0) {
            await this.computeBadgesForYear(year);
        }
    }

    /**
     * Crée un badge pour un utilisateur
     * Vérifie d'abord si le badge existe déjà pour éviter les doublons
     * @param user l'utilisateur
     * @param year l'année
     * @param badgeName le nom du badge
     * @param badgeType le type de badge
     * @param badgeTiming le timing du badge
     * @param statsSnapshot les statistiques ayant permis l'obtention du badge
     */
    private async createBadge(
        user: User,
        year: number,
        badgeName: string,
        badgeType: BadgeType,
        badgeTiming: BadgeTiming,
        statsSnapshot: any
    ): Promise<AgpaUserBadge> {
        // Vérifier si le badge existe déjà (même user, année et nom)
        const existing = await this.badgeRepo.findOne({
            where: {
                user: { id: user.id },
                year: year,
                badgeName: badgeName
            }
        });

        if (existing) {
            // Le badge existe déjà, on met à jour ses informations si nécessaire
            // Priorité au badge progressif sur le badge direct
            if (badgeTiming === BadgeTiming.progressive && existing.badgeTiming === BadgeTiming.direct) {
                existing.badgeTiming = badgeTiming;
                existing.statsSnapshot = statsSnapshot;
                return await this.badgeRepo.save(existing);
            }
            // Sinon on garde le badge existant
            return existing;
        }

        // Créer un nouveau badge
        const badge = new AgpaUserBadge();
        badge.user = user;
        badge.year = year;
        badge.badgeName = badgeName;
        badge.badgeType = badgeType;
        badge.badgeTiming = badgeTiming;
        badge.isActive = true;
        badge.statsSnapshot = statsSnapshot;

        return await this.badgeRepo.save(badge);
    }

    /**
     * Récupère tous les badges d'un utilisateur pour une année donnée
     * @param userId l'identifiant de l'utilisateur
     * @param year l'année (optionnel, toutes les années si non spécifié)
     */
    async getBadgesForUser(userId: number, year?: number) {
        const query = this.badgeRepo
            .createQueryBuilder("badge")
            .leftJoinAndSelect("badge.user", "user")
            .where("user.id = :userId", { userId });

        if (year) {
            query.andWhere("badge.year = :year", { year });
        }

        return await query
            .orderBy("badge.year", "DESC")
            .addOrderBy("badge.badgeType", "ASC")
            .getMany();
    }

    /**
     * Récupère l'historique complet des badges d'un utilisateur
     * @param userId l'identifiant de l'utilisateur
     */
    async getBadgeHistory(userId: number) {
        const badges = await this.getBadgesForUser(userId);

        // Organiser les badges par nom
        const badgeHistory: Record<string, {
            badge: string;
            years: number[];
            isActive: boolean;
            everObtained: boolean;
            type: 'voter' | 'photographer' | 'combo';
            timing: 'direct' | 'progressive';
        }> = {};

        for (const badge of badges) {
            if (!badgeHistory[badge.badgeName]) {
                badgeHistory[badge.badgeName] = {
                    badge: badge.badgeName,
                    years: [],
                    isActive: false,
                    everObtained: false,
                    type: badge.badgeType,
                    timing: badge.badgeTiming
                };
            }

            badgeHistory[badge.badgeName].years.push(badge.year);
            badgeHistory[badge.badgeName].everObtained = true;

            if (badge.isActive) {
                badgeHistory[badge.badgeName].isActive = true;
            }
        }

        return {
            badgeHistory,
            totalBadges: badges.length,
            uniqueBadges: Object.keys(badgeHistory).length
        };
    }
}

export const agpaBadgeService = new AgpaBadgeService();
