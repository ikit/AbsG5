/**
 * Réinitialisation du mot de passe : règles et mise en forme, sans accès à la base.
 */
import { createHash } from "crypto";

/** Durée de validité du lien de réinitialisation (session de secours) : 10 minutes */
export const RESCUE_SESSION_DURATION_MS = 10 * 60 * 1000;

/** Longueur minimale d'un mot de passe */
export const MIN_PASSWORD_LENGTH = 8;

/**
 * Normalise une adresse email saisie (espaces, majuscules)
 * @param email la saisie de l'utilisateur
 * @return l'adresse en minuscules sans espaces autour, ou null si ce n'est pas une adresse plausible
 */
export function normalizeEmail(email: unknown): string | null {
    if (typeof email !== "string") {
        return null;
    }
    const normalized = email.trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ? normalized : null;
}

/**
 * Indique si un nouveau mot de passe est acceptable
 * @param pwd le mot de passe proposé
 */
export function isValidNewPassword(pwd: unknown): pwd is string {
    return typeof pwd === "string" && pwd.length >= MIN_PASSWORD_LENGTH;
}

/**
 * Construit le lien de réinitialisation envoyé par email
 * @param urlClient l'adresse du site (URL_CLIENT), avec ou sans "/" final
 * @param token le jeton de la session de secours
 */
export function buildResetLink(urlClient: string, token: string): string {
    const base = (urlClient || "").replace(/\/+$/, "");
    return `${base}/resetpwd?session=${encodeURIComponent(token)}`;
}

/** Message d'un lien expiré, déjà utilisé ou falsifié */
export const INVALID_RESET_LINK_MESSAGE =
    "Ce lien de réinitialisation n'est plus valable. Fais une nouvelle demande depuis « Mot de passe oublié ».";

/**
 * Empreinte courte du mot de passe actuel, embarquée dans le jeton de réinitialisation :
 * dès que le mot de passe change, l'empreinte change et le lien ne fonctionne plus (usage unique).
 * @param passwordHash l'empreinte bcrypt enregistrée (null pour un compte sans mot de passe)
 */
export function passwordStamp(passwordHash: string | null | undefined): string {
    return createHash("sha256").update(passwordHash ?? "").digest("hex").slice(0, 16);
}

/** Un compte à réinitialiser et son lien */
export interface ResetAccount {
    username: string;
    link: string;
}

/**
 * Contenu de l'email de réinitialisation : un lien par compte utilisant l'adresse.
 * Chaque lien est seul sur sa ligne, sans ponctuation collée : les messageries l'incluraient dans l'adresse.
 * @param accounts les comptes concernés (en général un seul)
 */
export function buildResetEmail(accounts: ResetAccount[]): { subject: string; text: string } {
    const minutes = Math.round(RESCUE_SESSION_DURATION_MS / 60000);
    const single = accounts.length === 1;
    const intro = single
        ? `Bonjour ${accounts[0].username},

Une demande de réinitialisation de votre mot de passe vient d'être faite sur le site absolumentg.fr.
Le lien ci-dessous est valable ${minutes} minutes et vous permettra de choisir un nouveau mot de passe :`
        : `Bonjour,

Une demande de réinitialisation de mot de passe vient d'être faite sur le site absolumentg.fr.
Plusieurs comptes utilisent cette adresse email : voici un lien pour chacun d'eux, valable ${minutes} minutes.`;
    const links = single
        ? accounts[0].link
        : accounts.map(account => `Compte « ${account.username} » :\n${account.link}`).join("\n\n");

    return {
        subject: "Absolument G - réinitialisation de votre mot de passe",
        text: `${intro}

${links}

Chaque lien ne peut servir qu'une fois. Si vous n'êtes pas à l'origine de cette demande, ignorez simplement ce message : votre mot de passe actuel reste valable.

L'équipe système`
    };
}
