import { JsonController, Post, Body, Get, Authorized, BadRequestError, CurrentUser, Param, QueryParam } from "routing-controllers";
import { citationService, dailyGamesService, homepageService, immtService, userService, eventService } from "../services";
import { subDays, addHours } from "date-fns";
import { Parameter, User } from "../entities";
import { getCurrentEdition, getPhasesSchedule } from "../middleware/agpaCommonHelpers";
import { SCHEDULE_KEY, validateSchedule } from "../middleware/agpaPhasesSchedule";
import { AppDataSource } from "../data-source";

@JsonController("")
export class UserController {
    private get repo() {
        return AppDataSource.getRepository(Parameter);
    }

    /**
     * Récupère l'ensemble des informations de la page d'accueil:
     *  - Une citation aléatoire
     *  - Les 50 dernières notifications
     *  - Les paramètres de configuration du site
     */
    @Authorized()
    @Get("/welcome")
    async welcome(@CurrentUser() user: User) {
        const result = {
            citation: await citationService.random(),
            notifications: await userService.getLastNotifications(user),
            settings: await this.getSettings()
            //formerPassag: await userService.getFormerPass
        };
        return result;
    }

    /**
     * Récupère l'ensemble des éléments nécessaire pour construire la page d'accueil
     *  - La dernière image du moment
     *  - L'historique des passages de la journée
     *  - Les widgets (événements à venir, citation, "ce jour dans l'histoire")
     */
    @Authorized()
    @Get("/homepage")
    async home() {
        const [immt, passag, events, widgets] = await Promise.all([
            immtService.last(),
            userService.getPassag(subDays(addHours(new Date(), 1), 1)),
            eventService.getNextEvents(),
            homepageService.getHomepageWidgets()
        ]);

        return {
            immt,
            passag,
            events,
            ...widgets
        };
    }

    /**
     * Récupère l'historique des passage sur le site des membres sur toute une année
     */
    @Authorized()
    @Get("/passag")
    passagHistory() {
        return userService.getPassagHistory();
    }

    /**
     * Récupère la liste de tout les paramètres du site
     */
    @Authorized()
    @Get("/settings")
    async getSettings() {
        // On récupère les paramètres du site
        let data = await this.repo.query("SELECT * FROM parameter");
        const settings = {};
        for (const e of data) {
            settings[e.key] = e.value;
        }
        // Le calendrier des AGPA est toujours celui de l'édition en cours, même s'il n'a jamais été réglé
        settings[SCHEDULE_KEY] = await getPhasesSchedule();
        // On récupère les infos sur la catégorie spéciale de l'édition en cours
        data = await this.repo.query(`SELECT * FROM agpa_category_variation WHERE year = ${getCurrentEdition()}`);
        if (data.length > 0) {
            settings["agpaSpecialEdition"] = data[0];
        } else {
            settings["agpaSpecialEdition"] = {
                year: getCurrentEdition(),
                title: "",
                description: ""
            };
        }
        return settings;
    }

    /**
     * Met à jour les paramètres du site
     * @param settings
     */
    @Authorized()
    @Post("/settings")
    async saveSettings(@Body() settings: any, @CurrentUser() user: User) {
        if (user && user.is("admin")) {
            const schedule = settings[SCHEDULE_KEY];
            if (schedule !== undefined) {
                const error = validateSchedule(schedule);
                if (error) {
                    throw new BadRequestError(error);
                }
            }
            await this.repo.manager.transaction(async manager => {
                for (const key in settings) {
                    if (key == "agpaSpecialEdition") {
                        const { year, title, description } = settings.agpaSpecialEdition;
                        await manager.query(
                            `INSERT INTO agpa_category_variation (id, year, title, description)
                            VALUES (8, $1, $2, $3)
                            ON CONFLICT (id, year) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description`,
                            [year, title, description]
                        );
                    } else if (key == SCHEDULE_KEY) {
                        const { year, phase2, phase3, phase4, ceremony } = schedule;
                        await manager.query(
                            `INSERT INTO parameter (key, value) VALUES ($1, $2)
                            ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
                            [key, JSON.stringify({ year, phase2, phase3, phase4, ceremony })]
                        );
                    } else {
                        await manager.query("UPDATE parameter SET value = $1 WHERE key = $2", [JSON.stringify(settings[key]), key]);
                    }
                }
            });
            return await this.getSettings();
        }
        return new Error("Vous n'avez pas les droits suffisant pour modifier les paramètres du site");
    }

    /**
     * Récupère les notifications d'un utilisateur
     */
    @Authorized()
    @Get("/admin/notifications")
    nadminNtifications(@CurrentUser() user: User) {
        return userService.getLastNotifications(user, true);
    }

    /**
     * Récupère les notifications d'un utilisateur
     */
    @Authorized()
    @Get("/notifications")
    notifications(@CurrentUser() user: User) {
        return userService.getLastNotifications(user);
    }

    /**
     * Marque comme lu une notification pour l'utilisateur donné
     * @param notifId l'identifiant de la notification
     * @param user l'utilisateur concerné
     */
    @Get("/markAsRead/all")
    markAllAsRead(@CurrentUser() user: User) {
        userService.markAllAsRead(user);
        return true;
    }

    /**
     * Marque comme lu une notification pour l'utilisateur donné
     * @param notifId l'identifiant de la notification
     * @param user l'utilisateur concerné
     */
    @Get("/markAsRead/:notifId([0-9]+)")
    markAsRead(@Param("notifId") notifId: number, @CurrentUser() user: User) {
        userService.markAsRead(notifId, user);
        return true;
    }

    /**
     * Récupère les jeux quotidiens (Sudoku + Mot mystère Wikipedia)
     */
    @Authorized()
    @Get("/daily-games")
    async getDailyGames() {
        const [sudoku, wikiMystery] = await Promise.all([
            dailyGamesService.getDailySudoku(),
            dailyGamesService.getDailyWikiMystery()
        ]);

        return {
            sudoku,
            wikiMystery
        };
    }

    /**
     * Récupère un nouveau mot mystère Wikipedia (pour le bouton renew)
     * @param offset - Décalage pour obtenir un article différent (pour le bouton refresh)
     */
    @Authorized()
    @Get("/daily-games/wiki-mystery")
    async getWikiMystery(@QueryParam("offset") offset?: number) {
        return dailyGamesService.getDailyWikiMystery(offset || 0);
    }

    /**
     * Vérifie une réponse pour le mot mystère Wikipedia
     */
    @Authorized()
    @Post("/daily-games/wiki-mystery/check")
    checkWikiMysteryAnswer(@Body() body: { guess: string; answer: string }) {
        return dailyGamesService.checkWikiMysteryAnswer(body.guess, body.answer);
    }

    /**
     * Enregistre la complétion d'un jeu (Sudoku ou Wiki Mystery)
     */
    @Authorized()
    @Post("/daily-games/complete")
    async recordGameCompletion(
        @Body() body: { gameType: "sudoku" | "wiki_mystery"; attempts?: number; hintsUsed?: number },
        @CurrentUser() user: User
    ) {
        return dailyGamesService.recordGameCompletion(
            user.id,
            body.gameType,
            body.attempts || 1,
            body.hintsUsed || 0
        );
    }

    /**
     * Récupère les stats des jeux quotidiens pour un utilisateur
     */
    @Authorized()
    @Get("/daily-games/stats")
    async getGameStats(@CurrentUser() user: User) {
        return dailyGamesService.getGameStats(user.id);
    }
}
