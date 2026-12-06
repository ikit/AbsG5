// Phrases de Zaffa sur la page d'une édition des archives.
//
// Chaque modèle est une fonction (data) => string | null : elle renvoie null quand une donnée
// manque ou que sa condition n'est pas remplie (le modèle n'est alors pas éligible).
// Les noms et les titres sont entourés de **…** : la bulle (ZaffaBubble) les met en gras.
//
// data = {
//   year, currentYear,
//   stats: { totalPhotos, totalAuthors, totalVoters, totalCategories },
//   bestPhotographer: { username, points }, bestPhoto: { title, username }, bestTitle: { title, username },
//   mostMedalled: { username, medals }, mostDisputed: { title, totalPhotos },
//   leader: { username, points }, runnerUp: { username, points }, pointsGap,
//   newParticipants: [username], myMedals, myParticipated,
//   topScored: { title, username, points }
// }

const b = text => `**${text}**`;
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
const has = value => value !== null && value !== undefined && value !== "";

// « A », « A et B », « A, B et C »
function listNames(names) {
    const bold = names.map(b);
    if (bold.length <= 1) {
        return bold.join("");
    }
    return `${bold.slice(0, -1).join(", ")} et ${bold[bold.length - 1]}`;
}

export const ZAFFA_ARCHIVE_PHRASES = [
    // 1. Meilleur photographe
    d => (d.bestPhotographer && has(d.bestPhotographer.username) && d.bestPhotographer.points > 0
        ? `En ${d.year}, c'est ${b(d.bestPhotographer.username)} qui a tout raflé, avec ${d.bestPhotographer.points} points !`
        : null),

    // 2. Meilleure photo
    d => (d.bestPhoto && has(d.bestPhoto.title) && has(d.bestPhoto.username)
        ? `${d.year} ? L'année où « ${b(d.bestPhoto.title)} » de ${b(d.bestPhoto.username)} a mis tout le monde d'accord.`
        : null),

    // 3. Meilleur titre
    d => (d.bestTitle && has(d.bestTitle.title) && has(d.bestTitle.username)
        ? `Le titre de l'année ${d.year} : « ${b(d.bestTitle.title)} ». Signé ${b(d.bestTitle.username)}, évidemment !`
        : null),

    // 4. Chiffres clés
    d => (d.stats && d.stats.totalPhotos > 0 && d.stats.totalAuthors > 0 && d.stats.totalVoters > 0
        ? `${d.stats.totalPhotos} photos, ${d.stats.totalAuthors} photographes, ${d.stats.totalVoters} votants… Quelle édition !`
        : null),

    // 5. Le plus médaillé
    d => (d.mostMedalled && has(d.mostMedalled.username) && d.mostMedalled.medals > 1
        ? `En ${d.year}, ${b(d.mostMedalled.username)} a décroché ${d.mostMedalled.medals} médailles. Qui dit mieux ?`
        : null),

    // 6. Catégorie la plus disputée
    d => (d.mostDisputed && has(d.mostDisputed.title) && d.mostDisputed.totalPhotos > 0
        ? `La catégorie ${b(d.mostDisputed.title)} a été la plus disputée de ${d.year} : ${d.mostDisputed.totalPhotos} photos en lice !`
        : null),

    // 7. Course serrée en tête (écart ≤ 10 % des points du premier)
    d => (d.leader && d.runnerUp && has(d.pointsGap) && d.leader.points > 0
        && d.pointsGap > 0 && d.pointsGap <= d.leader.points * 0.1
        ? `${b(d.leader.username)} en tête, ${b(d.runnerUp.username)} juste derrière, à ${plural(d.pointsGap, "point", "points")} près… Quel suspense !`
        : null),

    // 8. Nouveaux participants
    d => (Array.isArray(d.newParticipants) && d.newParticipants.length > 0
        ? `Bienvenue à ${listNames(d.newParticipants)} parmi les photographes de ${d.year} !`
        : null),

    // 9. L'utilisateur connecté a été primé
    d => (d.myMedals > 0
        ? `En ${d.year}, vous avez remporté ${plural(d.myMedals, "médaille", "médailles")}. Pas mal du tout !`
        : null),

    // 10. L'utilisateur connecté n'a pas participé
    d => (d.myParticipated === false
        ? `${d.year}… vous n'aviez pas participé. On se rattrape l'an prochain ?`
        : null),

    // 11. Photo la plus votée
    d => (d.topScored && has(d.topScored.title) && d.topScored.points > 0
        ? `Record de l'édition : ${d.topScored.points} points pour « ${b(d.topScored.title)} » !`
        : null),

    // 12. Il y a N ans (pas pour l'édition de l'année en cours)
    d => {
        const years = d.currentYear - d.year;
        if (!(years > 0)) {
            return null;
        }
        return `Il y a ${plural(years, "an", "ans")} déjà… Retour en ${d.year} !`;
    }
];

/**
 * Tire au hasard une phrase parmi les modèles éligibles, en évitant la dernière tirée.
 * @param {object} data les données de l'édition (voir en tête de fichier)
 * @param {number|null} lastIndex l'index du modèle tiré la fois précédente
 * @param {function} random générateur dans [0, 1[ (pour les tests)
 * @returns {{ text: string, index: number } | null}
 */
export function pickPhrase(data, lastIndex = null, random = Math.random) {
    const eligible = [];
    ZAFFA_ARCHIVE_PHRASES.forEach((template, index) => {
        let text = null;
        try {
            text = template(data);
        } catch {
            text = null;
        }
        if (text) {
            eligible.push({ text, index });
        }
    });
    if (eligible.length === 0) {
        return null;
    }
    // On évite de répéter la phrase précédente, s'il y a un autre choix
    const pool = eligible.length > 1 ? eligible.filter(e => e.index !== lastIndex) : eligible;
    return pool[Math.floor(random() * pool.length)] ?? pool[0];
}
