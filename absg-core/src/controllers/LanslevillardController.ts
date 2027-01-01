import { Authorized, Body, CurrentUser, Delete, Get, JsonController, Param, Post } from "routing-controllers";
import { checkPreviewAccess } from "../middleware/lanslevillardHelper";
import { lanslevillardService } from "../services";

@Authorized()
@JsonController("/lanslevillard")
export class LanslevillardController {
    /**
     * Récupère les séjours, les mémos et l'inventaire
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
     * Crée ou modifie (si l'id est renseigné) un mémo
     */
    @Post("/memo")
    saveMemo(@Body() body: any, @CurrentUser() user: any) {
        checkPreviewAccess(user);
        return lanslevillardService.saveMemo(body, user);
    }

    /**
     * Supprime un mémo
     */
    @Delete("/memo/:id([0-9]+)")
    deleteMemo(@Param("id") id: number, @CurrentUser() user: any) {
        checkPreviewAccess(user);
        return lanslevillardService.deleteMemo(id, user);
    }

    /**
     * Crée ou modifie (si l'id est renseigné) un élément de l'inventaire
     */
    @Post("/inventory")
    saveInventoryItem(@Body() body: any, @CurrentUser() user: any) {
        checkPreviewAccess(user);
        return lanslevillardService.saveInventoryItem(body, user);
    }

    /**
     * Supprime un élément de l'inventaire
     */
    @Delete("/inventory/:id([0-9]+)")
    deleteInventoryItem(@Param("id") id: number, @CurrentUser() user: any) {
        checkPreviewAccess(user);
        return lanslevillardService.deleteInventoryItem(id, user);
    }
}
