/**
 * Navigation principale (barre du haut et tiroir mobile) et onglets AGPA.
 * Partagé entre App.vue (barre du haut, tiroir) et Agpa.vue (barre d'onglets).
 */

// Rubriques de la barre du haut, dans l'ordre d'affichage.
export const MAIN_NAV = [
    { id: "home", label: "Accueil", icon: "fas fa-home", url: "/", roles: ["member"], exact: true },
    { id: "citations", label: "Citations", icon: "fas fa-quote-left", url: "/citations", roles: ["member"] },
    { id: "trombi", label: "Trombinoscope", icon: "fas fa-address-book", url: "/trombi", roles: ["member"] },
    { id: "agpa", label: "AGPA", icon: "fas fa-camera", url: "/agpa", roles: ["member"] },
    { id: "lanslevillard", label: "Lanslevillard", icon: "fas fa-mountain", url: "/lanslevillard", roles: ["member"], userIds: [2] }, // TODO : retirer userIds pour ouvrir à tous (et LANSLEVILLARD_PREVIEW_USERS côté serveur)
    { id: "gtheque", label: "Grenier", icon: "fas fa-folder-open", url: "/gtheque", roles: ["member"] },
];

// Lien d'administration, proposé dans le menu utilisateur aux seuls admins.
export const ADMIN_LINK = { label: "Administration", icon: "fas fa-cog", url: "/admin" };

// Sous-onglets de la rubrique AGPA.
export const AGPA_TABS = [
    { id: "edition", label: "Édition", icon: "fas fa-star", url: "/agpa/edition", match: ["/agpa/edition"], exact: true, withYear: true },
    { id: "rules", label: "Règlement", icon: "fas fa-scroll", url: "/agpa/rules", match: ["/agpa/rules"] },
    { id: "archives", label: "Archives", icon: "fas fa-archive", url: "/agpa/archives", match: ["/agpa/archives"] },
    { id: "palmares", label: "Palmarès", icon: "fas fa-trophy", url: "/agpa/palmares", match: ["/agpa/palmares"] },
    { id: "ceremony", label: "Cérémonies", icon: "fas fa-tv", url: "/agpa/ceremony", match: ["/agpa/ceremony"] },
    { id: "admin", label: "Supervision", icon: "fas fa-tachometer-alt", url: "/agpa/admin", match: ["/agpa/admin"], adminOnly: true },
];

/**
 * Indique si un élément de navigation correspond au chemin courant.
 * @param {{url: string, exact?: boolean, match?: string[]}} item
 * @param {string} path chemin courant (route.path)
 */
export function isNavActive(item, path) {
    if (!item || !path) {
        return false;
    }
    if (item.id === "edition" && (path === "/agpa" || path === "/agpa/")) {
        return true;
    }
    const prefixes = item.match || [item.url];
    if (item.exact && !item.match) {
        return path === item.url;
    }
    return prefixes.some(p => path === p || path.startsWith(`${p}/`));
}

/**
 * Vérifie que l'utilisateur possède au moins un des rôles requis.
 * Une rubrique en cours de validation peut être limitée à certains utilisateurs (userIds).
 * @param {{roles?: string[], userIds?: number[]}} item
 * @param {{id?: number, roles?: string[]}} user
 */
export function userHasRole(item, user) {
    if (!item || !Array.isArray(item.roles) || !user || !Array.isArray(user.roles)) {
        return false;
    }
    if (item.userIds && !item.userIds.includes(user.id)) {
        return false;
    }
    return user.roles.some(r => item.roles.includes(r));
}
