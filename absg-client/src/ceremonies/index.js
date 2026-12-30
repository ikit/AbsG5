/**
 * Diapos propres à certaines éditions, ajoutées à la cérémonie habituelle.
 * Pour une nouvelle édition : créer `<année>.js` sur le modèle de `2026.js`, puis la déclarer ici.
 *
 * Chaque édition exporte `{ intro, outro }`, deux listes de diapos facultatives :
 * - intro : tout au début, avant la diapo de titre qui ouvre la cérémonie officielle ;
 * - outro : après le podium du meilleur photographe, avant le générique de fin.
 *
 * Modèles de diapos (`heading`, facultatif, est le titre affiché en haut) :
 * - { template: "title", title, subtitle, url }
 * - { template: "text", heading, paragraphs: [{ lines: ["…"], note, scroll }] } (scroll : sur un parchemin)
 * - { template: "stats", heading, items: [{ value, label }] }
 * - { template: "person", heading, question, note, userId, cup }
 * - { template: "photo", heading, question, note, number, photo: "année/fichier", caption, userId, cup }
 *
 * `steps: true` révèle le contenu pas à pas : paragraphes et chiffres un par un, ou question puis réponse.
 * `userId` affiche l'avatar de la personne, `cup` la coupe d'une catégorie (numéro de la catégorie).
 */
import edition2026 from "./2026";

export const CEREMONY_EXTRAS = {
    2026: edition2026
};
