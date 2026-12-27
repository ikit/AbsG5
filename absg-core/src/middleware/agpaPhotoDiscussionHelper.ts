/**
 * Règles d'écriture de la discussion d'une photo AGPA (champ `error` de agpa_photo).
 *
 * - Un admin peut tout modifier (statut et messages).
 * - Un autre membre ne peut qu'ajouter des messages à la suite des existants :
 *   il ne peut ni changer le statut, ni modifier ou supprimer les messages précédents.
 *   Le premier message posté sur une photo sans discussion la passe en vérification.
 *   L'auteur et la date des messages ajoutés sont fixés par le serveur.
 */

export const AGPA_PHOTO_STATUSES = ["accepted", "checking", "refused"];
export const AGPA_MAX_PHOTOS_PER_CATEGORY = 2;
export const AGPA_MESSAGE_MAX_LENGTH = 2000;

export interface DiscussionAuthor {
    id: number;
    username: string;
}

/**
 * Calcule la nouvelle valeur du champ `error` d'une photo à partir de la valeur
 * enregistrée et de celle proposée par le client.
 * @param previous la discussion actuellement enregistrée (ou null)
 * @param incoming la discussion envoyée par le client (déjà décodée)
 * @param author l'utilisateur qui fait la demande
 * @param isAdmin vrai si l'utilisateur est administrateur
 * @param now date à utiliser pour les nouveaux messages
 */
export function mergePhotoDiscussion(previous: any, incoming: any, author: DiscussionAuthor, isAdmin: boolean, now = new Date()): any {
    if (isAdmin) {
        return incoming === undefined ? previous : incoming;
    }

    const prevMessages = previous && Array.isArray(previous.messages) ? previous.messages : [];
    const incomingMessages = incoming && Array.isArray(incoming.messages) ? incoming.messages : [];

    // Seuls les messages au-delà de ceux déjà enregistrés sont pris en compte
    const added = incomingMessages
        .slice(prevMessages.length)
        .map(m => (m && typeof m.msg === "string" ? m.msg.trim() : ""))
        .filter(msg => msg.length > 0)
        .map(msg => ({
            id: author.id,
            author: author.username,
            date: now.toISOString(),
            msg: msg.slice(0, AGPA_MESSAGE_MAX_LENGTH)
        }));

    if (added.length === 0) {
        return previous ?? null;
    }

    return {
        ...(previous || {}),
        status: previous && previous.status ? previous.status : "checking",
        messages: [...prevMessages, ...added]
    };
}

/**
 * Indique si une photo est exclue du concours (votes, calculs, cérémonie).
 * Seule une photo refusée est exclue ; une discussion sans statut (ancien format) vaut refus.
 * @param error le champ `error` de la photo
 */
export function isPhotoExcluded(error: any): boolean {
    if (error === null || error === undefined) {
        return false;
    }
    return (error.status ?? "refused") === "refused";
}

/**
 * Prédicat SQL équivalent à `!isPhotoExcluded(error)` : vrai si la photo est en lice
 * @param alias l'alias de la table agpa_photo dans la requête
 */
export function photoInCompetitionSql(alias = "p"): string {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(alias)) {
        throw new Error(`Alias SQL invalide : ${alias}`);
    }
    return `(${alias}.error IS NULL OR ${alias}.error::text = 'null' OR COALESCE(${alias}.error->>'status', 'refused') <> 'refused')`;
}

/**
 * Ajoute un message automatique (ex : déplacement par l'organisation) sans changer le statut
 * @param error la discussion actuelle (ou null)
 * @param msg le texte du message
 * @param author l'utilisateur à l'origine de l'action
 * @param now date du message
 */
export function appendSystemMessage(error: any, msg: string, author: DiscussionAuthor, now = new Date()): any {
    const hasDiscussion = error !== null && error !== undefined && typeof error === "object";
    const messages = hasDiscussion && Array.isArray(error.messages) ? error.messages : [];
    return {
        ...(hasDiscussion ? error : {}),
        status: hasDiscussion ? error.status : "accepted",
        messages: [...messages, { id: author.id, author: author.username, date: now.toISOString(), msg, system: true }]
    };
}

export interface MovablePhoto {
    id: number;
    userId: number;
    categoryId: number;
}

export interface PhotoMovePlan {
    action: "move" | "replace" | "swap";
    other?: MovablePhoto;
}

/**
 * Détermine l'opération à réaliser pour déplacer une photo dans une autre catégorie.
 * Lève une erreur (message en français) si la demande n'est pas valide.
 * @param photo la photo à déplacer
 * @param targetCategoryId la catégorie de destination
 * @param authorPhotosInTarget les photos du même auteur déjà présentes dans la catégorie de destination
 * @param replacePhotoId la photo de la destination à supprimer pour faire de la place
 * @param swapPhotoId la photo de la destination à échanger avec la photo déplacée
 */
export function planPhotoMove(
    photo: MovablePhoto,
    targetCategoryId: number,
    authorPhotosInTarget: MovablePhoto[],
    replacePhotoId?: number | null,
    swapPhotoId?: number | null
): PhotoMovePlan {
    if (photo.categoryId === targetCategoryId) {
        throw new Error("La photo est déjà dans cette catégorie");
    }
    if (replacePhotoId && swapPhotoId) {
        throw new Error("Choisissez soit de remplacer, soit d'intervertir, pas les deux");
    }
    const otherId = replacePhotoId || swapPhotoId;
    if (otherId) {
        const other = authorPhotosInTarget.find(p => p.id === otherId);
        if (!other || other.userId !== photo.userId || other.categoryId !== targetCategoryId) {
            throw new Error("La photo choisie n'appartient pas au même auteur dans la catégorie de destination");
        }
        return { action: replacePhotoId ? "replace" : "swap", other };
    }
    if (authorPhotosInTarget.length >= AGPA_MAX_PHOTOS_PER_CATEGORY) {
        throw new Error(`L'auteur a déjà ${AGPA_MAX_PHOTOS_PER_CATEGORY} photos dans cette catégorie : choisissez une photo à remplacer ou à intervertir`);
    }
    return { action: "move" };
}
