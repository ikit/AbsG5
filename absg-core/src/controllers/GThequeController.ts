import { JsonController, Get, Authorized, CurrentUser, Post, Body } from "routing-controllers";
import { LogModule, User } from "../entities";
import { gthequeService } from "../services";
import { logger } from "../middleware/logger";

@Authorized()
@JsonController("/gtheque")
export class GThequeController {
    /**
     * Retourne l'arbirescence de tout les fichiers présent dans le grenier
     */
    @Get("/grenary")
    getGrenary() {
        const r = gthequeService.getGrenaryFiles();
        return r;
    }

    @Post("/grenary/click-on-media")
    clickOnMedia(@Body() media: any, @CurrentUser() user: User) {
        // On ne log l'info que pour les admins pour les stats d'utilisation du grenier
        logger.info(`${user.username} visualise ${media.url}`, { userId: user.id, module: LogModule.gtheque });
        return true;
    }
}
