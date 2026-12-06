// Salle des honneurs : photos primées ou nominées d'un participant, par édition, avec le détail des votes
import axios from 'axios';
import { parseAxiosResponse } from '../middleware/CommonHelper';

/** Libellés des récompenses AGPA */
export const AWARD_LABELS = {
    diamond: 'Diamant',
    gold: 'Or',
    sylver: 'Argent',
    bronze: 'Bronze',
    nominated: 'Nomination',
    honor: 'Mention'
};

/**
 * Participants ayant au moins une récompense dans une édition terminée
 * @returns {Promise<{ id: number, username: string, rootFamily: string|null }[]>}
 */
export async function fetchHonorsParticipants() {
    return parseAxiosResponse(await axios.get('/api/agpa/honors/participants')) || [];
}

/**
 * Salle des honneurs d'un participant
 * @param {number} userId l'identifiant du participant
 * @returns {Promise<{ user: object, editions: object[] }>}
 */
export async function fetchHonors(userId) {
    return parseAxiosResponse(await axios.get(`/api/agpa/honors/${userId}`));
}

/** URL de la photo (format d'affichage) */
export function honorsPhotoUrl(photo) {
    return `/files/agpa/${photo.year}/mini/${photo.filename}`;
}

/** URL de la vignette */
export function honorsThumbUrl(photo) {
    return `/files/agpa/${photo.year}/mini/vignette_${photo.filename}`;
}

/**
 * Libellé d'une récompense : « Or · Portrait » ; le titre seul pour la première place d'un prix spécial
 * (catégories négatives : « Meilleur titre », « Meilleure photo »)
 * @param {{ award: string, categoryId: number, categoryTitle: string }} award
 */
export function honorsAwardLabel(award) {
    if (award.categoryId < 0 && award.award === 'gold') {
        return award.categoryTitle;
    }
    return `${AWARD_LABELS[award.award] || award.award} · ${award.categoryTitle}`;
}
