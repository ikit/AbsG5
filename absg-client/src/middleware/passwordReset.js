// Réinitialisation du mot de passe : règles partagées par les pages « mot de passe oublié » et « nouveau mot de passe »

/** Longueur minimale d'un mot de passe (même règle que le serveur) */
export const MIN_PASSWORD_LENGTH = 8;

/** Message du serveur pour un lien de réinitialisation expiré, déjà utilisé ou falsifié */
export const INVALID_RESET_LINK_MESSAGE =
    "Ce lien de réinitialisation n'est plus valable. Fais une nouvelle demande depuis « Mot de passe oublié ».";

/** Clé du jeton du lien de réinitialisation, gardé le temps de l'onglet (hors de l'adresse et de l'historique) */
export const RESET_TOKEN_KEY = 'resetPasswordToken';

/** Garde le jeton du lien de réinitialisation pour la page du nouveau mot de passe */
export function storeResetToken(token) {
    sessionStorage.setItem(RESET_TOKEN_KEY, token);
}

/** Jeton du lien de réinitialisation, ou null */
export function readResetToken() {
    return sessionStorage.getItem(RESET_TOKEN_KEY);
}

/** Oublie le jeton du lien de réinitialisation (utilisé ou expiré) */
export function clearResetToken() {
    sessionStorage.removeItem(RESET_TOKEN_KEY);
}

/** Message renvoyé par le serveur quand un compte sans mot de passe tente de se connecter */
export const RESET_REQUIRED_MESSAGE = 'Réinitialisation du mot de passe requis.';

/** Règles Vuetify du champ email */
export const EMAIL_RULES = [
    v => !!(v && v.trim()) || "L'e-mail est obligatoire",
    v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((v || '').trim()) || "Cette adresse email n'est pas valide",
];

/** Règles Vuetify d'un champ mot de passe */
export const PASSWORD_RULES = [
    v => (!!v && v.length >= MIN_PASSWORD_LENGTH) || `Trop court (au moins ${MIN_PASSWORD_LENGTH} caractères)`,
];

/**
 * Vérifie le nouveau mot de passe et sa confirmation
 * @param {string} pwd le nouveau mot de passe
 * @param {string} confirmation la confirmation
 * @returns {string|null} le message d'erreur, ou null si tout est bon
 */
export function newPasswordError(pwd, confirmation) {
    if (!pwd || pwd.length < MIN_PASSWORD_LENGTH) {
        return `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`;
    }
    if (pwd !== confirmation) {
        return 'Les deux mots de passe ne sont pas identiques.';
    }
    return null;
}

/**
 * Indique si l'erreur d'une connexion signale un compte à réinitialiser
 * @param {*} error l'erreur axios
 */
export function isResetRequiredError(error) {
    return error?.response?.data?.message === RESET_REQUIRED_MESSAGE;
}
