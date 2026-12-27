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
