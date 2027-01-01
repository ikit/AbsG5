import { JsonController, Post, Body, BadRequestError, Delete, CurrentUser, Get, Authorized } from "routing-controllers";
import { User } from "../entities";
import { logger } from "../middleware/logger";
import { cleanString } from "../middleware/commonHelper";
import { checkPassword, createToken } from "../middleware";
import { userService } from "../services";
import { AppDataSource } from "../data-source";

@JsonController("/auth")
export class AuthController {
    private get userRepo() {
        return AppDataSource.getRepository(User);
    }

    @Post("/login")
    async login(@Body() payload) {
        // On vérifie qu'on a bien reçu tous les champs nécessaires
        const hasMissingField = !payload || ["username", "password"].some(field => !Object.hasOwn(payload, field));

        if (hasMissingField) {
            throw new BadRequestError(`Vous devez fournir un identifiant et un mot de passe pour vous authentifier.`);
        }

        // On recherche l'utilisateur par son email ou par son username
        let user = await this.userRepo.query(
            `SELECT * FROM "user" WHERE "usernameClean" = $1 AND "isActive" = TRUE LIMIT 1`,
            [cleanString(payload.username)]
        );

        user = user[0];
        if (!user) {
            logger.warning(
                `Tentative de connection avec identifiant inconnu: ${payload.username} -> ${cleanString(
                    payload.username
                )}`
            );
            throw new BadRequestError(`Mauvais identifiant`);
        }

        // Si le user n'a pas de mot de passe, on va lui proposer directement d'aller voir ses mails
        if (!user.passwordHash) {
            logger.warning(`Réinitialisation du mot de passe requise pour ${user.username}`);
            await userService.resetPasswordForUser(user.id);
            throw new BadRequestError(`Réinitialisation du mot de passe requis.`);
        }

        // On vérifie le mot de passe envoyé
        try {
            const isPasswordCorrect = await checkPassword(payload.password, user.passwordHash);

            if (!isPasswordCorrect) {
                logger.warning(`Tentative de connection avec un mauvais mot de passe pour ${payload.username}`);
                throw new BadRequestError(`Mauvais mot de passe`);
            }

            // On génère puis stocke un token
            user.token = createToken(user);
            // Enregistré avant de répondre : les requêtes suivantes utilisent aussitôt ce jeton
            await this.userRepo.save({
                id: user.id,
                token: user.token
            });

            // On retourne l'utilisateur avec son token
            delete user.passwordHash;
            logger.info(`Connection de l'utilisateur ${user.username}`);
            return user;
        } catch (err) {
            logger.warning(`Tentative de connection: ${err.message}`);
            throw err;
        }
    }

    @Get("/check")
    check(@CurrentUser() user: User): User {
        return user;
    }

    @Authorized()
    @Delete("/logout")
    async logout(@CurrentUser() user) {
        if (!user) {
            return { success: false };
        }

        await this.userRepo.save({
            id: user.id,
            token: null
        });

        return { success: true };
    }

    /**
     * Demande un lien de réinitialisation du mot de passe (réponse identique que l'adresse soit connue ou non)
     */
    @Post("/ask-new-pwd")
    newPwd(@Body() body: any) {
        return userService.resetPassword(body?.email);
    }

    /**
     * Choisit un nouveau mot de passe avec le jeton du lien reçu par email, et ouvre une session
     */
    @Post("/reset-pwd")
    resetPwd(@Body() body: any) {
        return userService.resetPasswordWithToken(body?.token, body?.pwd);
    }
}
