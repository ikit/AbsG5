import { Authorized, Body, CurrentUser, Delete, Get, JsonController, Param, Post } from "routing-controllers";
import { checkPreviewAccess } from "../middleware/lanslevillardHelper";
import { lanslevillardService } from "../services";

@Authorized()
@JsonController("/lanslevillard")
export class LanslevillardController {
    /**
     * Récupère les séjours, les choses à prévoir et les personnes qui peuvent s'en charger
     */
    @Get("")
    getPlanning(@CurrentUser() user: any) {
        checkPreviewAccess(user);
        return lanslevillardService.getPlanning();
    }

    /**
     * Crée ou modifie (si l'id est renseigné) un séjour
     * Répond 409 si la période est déjà prise, sauf si allowOverlap = true
     */
    @Post("/stay")
    saveStay(@Body() body: any, @CurrentUser() user: any) {
        checkPreviewAccess(user);
        return lanslevillardService.saveStay(body, user);
    }

    /**
     * Supprime un séjour
     */
    @Delete("/stay/:id([0-9]+)")
    deleteStay(@Param("id") id: number, @CurrentUser() user: any) {
        checkPreviewAccess(user);
        return lanslevillardService.deleteStay(id, user);
    }

    /**
     * Crée ou modifie (si l'id est renseigné) une chose à prévoir
     */
    @Post("/item")
    saveItem(@Body() body: any, @CurrentUser() user: any) {
        checkPreviewAccess(user);
        return lanslevillardService.saveItem(body, user);
    }

    /**
     * Supprime une chose à prévoir
     */
    @Delete("/item/:id([0-9]+)")
    deleteItem(@Param("id") id: number, @CurrentUser() user: any) {
        checkPreviewAccess(user);
        return lanslevillardService.deleteItem(id, user);
    }
}
