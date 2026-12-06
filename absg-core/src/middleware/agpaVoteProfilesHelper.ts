/**
 * Helper pour analyser les profils de votes et attribuer des badges amusants aux photographes
 */
import {
    buildExtrasContext, comboExtras, COUPLE_BADGE, coupleBadges, EditionExtras, LINK_BADGES, EXTRA_BADGES, ExtraBadge, isTop, median,
    photographerExtras, UNLIMITED_BADGES, voterExtras
} from "./agpaExtraBadgesHelper";

export interface VoteData {
    from: string;
    to: string;
    weight: number;
    categoryId?: number;
    photoId?: string;
}

export interface UserData {
    username: string;
    rootFamily: string;
    sex?: string;
    spouse?: string;
    children?: string[];
    age?: number;
}

export interface VoterProfile {
    username: string;
    /** Départage entre candidats d'un même badge (le plus élevé l'emporte) */
    score?: number;
    badge: string;
    icon: string;
    description: string;
    color: string;
    stats: {
        totalPoints: number;
        totalVotes: number;
        recipients: number;
        ownFamilyPercent: number;
        spousePercent: number;
        childrenPercent: number;
        femaleVotesPercent: number;
        top2Percent: number;
        top1Percent: number;
        familyBalance: number;
        uniqueFamilies: number;
    };
}

export interface PhotographerProfile {
    username: string;
    /** Départage entre candidats d'un même badge (le plus élevé l'emporte) */
    score?: number;
    badge: string;
    icon: string;
    description: string;
    color: string;
    stats: {
        totalPoints: number;
        voterCount: number;
        ownFamilyPercent: number;
        femaleVotesPercent: number;
        spousePercent: number;
        familyBalance: number;
        uniqueFamilies: number;
    };
}

export interface ComboProfile {
    username: string;
    /** Départage entre candidats d'un même badge (le plus élevé l'emporte) */
    score?: number;
    badge: string;
    icon: string;
    description: string;
    color: string;
    stats: {
        pointsGiven: number;
        pointsReceived: number;
        voterCount: number;
        requiredBadges?: string[];
    };
}

export interface SlidingProfile {
    username: string;
    badge: string;
    icon: string;
    description: string;
    color: string;
    stats: {
        years: number[];
        condition: string;
    };
}

/**
 * Repères statistiques d'une édition.
 * Les seuils des badges sont relatifs à l'édition : depuis 2013 le nombre de points distribués a triplé
 * (médiane ≈ 40 → ≈ 120), des seuils fixes finissaient par être atteints par tout le monde.
 * Les anciens seuils fixes ont été convertis en multiples de la médiane de l'époque (≈ 40 points).
 */
export interface EditionContext {
    /** Nombre de votants de l'édition */
    voters: number;
    medianGiven: number;
    medianReceived: number;
    /** Points donnés par votant, triés par ordre décroissant */
    given: number[];
    /** Points reçus par photographe, triés par ordre décroissant */
    received: number[];
    /** Nombre de votants distincts par photographe, trié par ordre décroissant */
    voterCounts: number[];
}

export function buildEditionContext(votes: VoteData[]): EditionContext {
    const given: Record<string, number> = {};
    const received: Record<string, number> = {};
    const votersOf: Record<string, Set<string>> = {};
    for (const v of votes) {
        given[v.from] = (given[v.from] || 0) + v.weight;
        received[v.to] = (received[v.to] || 0) + v.weight;
        (votersOf[v.to] ??= new Set()).add(v.from);
    }
    const desc = (values: number[]) => values.sort((a, b) => b - a);
    return {
        voters: Object.keys(given).length,
        medianGiven: median(Object.values(given)),
        medianReceived: median(Object.values(received)),
        given: desc(Object.values(given)),
        received: desc(Object.values(received)),
        voterCounts: desc(Object.values(votersOf).map(s => s.size))
    };
}

/**
 * Première édition avec badges : celle du nouveau système de points (2013).
 * Avant, les votes n'étaient pas sur la même échelle et les badges n'auraient pas de sens.
 */
export const BADGES_FIRST_YEAR = 2013;

/**
 * Forme féminine des titres (les titres absents de la liste sont identiques au féminin :
 * La Star, L'Égoïste, Le Clan, Le Triplé...)
 */
const FEMININE_BADGES: Record<string, string> = {
    'Le Patriote': 'La Patriote',
    'L\'Amoureux Transi': 'L\'Amoureuse Transie',
    'Le Parent Fier': 'La Mère Fière',
    'Le Sniper': 'La Sniper',
    'Féministe Convaincu': 'Féministe Convaincue',
    'Le Philanthrope': 'La Philanthrope',
    'Le Diplomate': 'La Diplomate',
    'Le Radin': 'La Radine',
    'Le Mécène': 'La Mécène',
    'Le Modéré': 'La Modérée',
    'Le Phénomène': 'La Phénomène',
    'Le Chéri(e) de Mon Cœur': 'La Chérie de Mon Cœur',
    'Le Chouchou de Famille': 'La Chouchoute de Famille',
    'Le Transfuge': 'La Transfuge',
    'Le Protégé': 'La Protégée',
    'L\'Équilibré': 'L\'Équilibrée',
    'L\'Inconnu': 'L\'Inconnue',
    'Le Solitaire': 'La Solitaire',
    'Le Robin des Bois': 'La Robine des Bois',
    'L\'Influenceur': 'L\'Influenceuse',
    'Le Rebelle': 'La Rebelle',
    'Le Politique': 'La Femme Politique',
    'Le Phénomène Total': 'La Phénomène Totale',
    'L\'Incompris': 'L\'Incomprise',
    'Le Revenant': 'La Revenante',
    'Le Régulier': 'La Régulière',
    'Le Dinosaure': 'La Dinosaure',
    'Le Vétéran': 'La Vétérane',
    'Le Sniper Temporel': 'La Sniper Temporelle',
    'Le Fidèle': 'La Fidèle',
    'Le Podium Addict': 'La Podium Addict',
    'Le Collectionneur': 'La Collectionneuse',
    'Le Perfectionniste': 'La Perfectionniste',
    'Le Constant': 'La Constante',
    'Le Symétrique': 'La Symétrique',
    // Badges complémentaires
    'Le Spectateur': 'La Spectatrice',
    'Le Pressé': 'La Pressée',
    'L\'Exigeant': 'L\'Exigeante',
    'Le Curieux': 'La Curieuse',
    'Le Visionnaire': 'La Visionnaire',
    'Le Défricheur': 'La Défricheuse',
    'L\'Obstiné': 'L\'Obstinée',
    'L\'Impartial': 'L\'Impartiale',
    'Le Traître': 'La Traîtresse',
    'Le Discret': 'La Discrète',
    'Le Spécialiste': 'La Spécialiste',
    'Le Courageux': 'La Courageuse',
    'Le Poète': 'La Poétesse',
    'Le Conteur': 'La Conteuse',
    'Le Laconique': 'La Laconique',
    'Le Surdoué': 'La Surdouée',
    'Le Sage': 'La Sage',
    'L\'Héritier': 'L\'Héritière',
    'Le Bizut': 'La Bizute',
    'Le Prodigue': 'La Prodigue',
    'Le Semi-Marathonien': 'La Semi-Marathonienne',
    'Le Marathonien': 'La Marathonienne',
    'Le Dauphin': 'La Dauphine',
    'Le Complice': 'La Complice',
    'Le Patriarche': 'La Matriarche'
};

/**
 * Titre d'un badge accordé au sexe de la personne
 * @param badge nom du badge (forme masculine, qui sert d'identifiant)
 * @param sex sexe de la personne ('female' pour le féminin)
 */
export function badgeTitle(badge: string, sex?: string) {
    return sex === 'female' ? FEMININE_BADGES[badge] ?? badge : badge;
}

/**
 * Table des titres de badges accordés au sexe de la personne (nom masculin → titre affiché).
 * Les badges absents de la table s'affichent tels quels.
 * @param sex sexe de la personne ('female' pour le féminin)
 */
export function badgeTitlesFor(sex?: string): Record<string, string> {
    return sex === 'female' ? { ...FEMININE_BADGES } : {};
}

/** Badges exceptionnels : une seule personne par édition */
const EXCEPTIONAL_BADGES = ['Le Phénomène', 'La Star', 'Le Phénomène Total', 'La Superstar', 'Le Poète'];

/**
 * Rang de mise en avant d'un badge (plus petit = plus remarquable) :
 * les badges exceptionnels d'abord, puis les moins souvent attribués,
 * et en dernier les badges sans quota (marathoniens), que plusieurs personnes obtiennent normalement
 * @param badge nom du badge
 * @param frequency nombre d'attributions de chaque badge depuis BADGES_FIRST_YEAR
 */
export function badgeRarityRank(badge: string, frequency: Record<string, number> = {}) {
    const tier = EXCEPTIONAL_BADGES.includes(badge) ? 0 : UNLIMITED_BADGES.includes(badge) ? 2 : 1;
    return tier * 1e6 + (frequency[badge] ?? 0);
}

/**
 * Badges d'une personne dans l'ordre de préférence pour l'affichage (générique de la cérémonie) :
 * du plus remarquable au plus commun, à égalité combo > photographe > votant.
 * Rotation : si le premier badge était déjà obtenu les années précédentes, on alterne d'une année sur l'autre
 * avec le deuxième (pour que le même titre ne revienne pas tous les ans).
 * @param p badges de la personne pour l'édition
 * @param frequency nombre d'attributions de chaque badge (cf. badgeRarityRank)
 * @param previousStreak nombre d'années consécutives, juste avant l'édition, où la personne avait ce badge
 */
export function rankedBadges(
    p: UserProfiles | undefined,
    frequency: Record<string, number> = {},
    previousStreak: (badge: string) => number = () => 0
) {
    if (!p) return [];
    // Tri stable : à rang égal, l'ordre combo > photographe > votant est conservé
    const ranked = profileBadges(p).map(b => b.profile)
        .sort((a, b) => badgeRarityRank(a.badge, frequency) - badgeRarityRank(b.badge, frequency));
    if (ranked.length > 1 && previousStreak(ranked[0].badge) % 2 === 1) {
        [ranked[0], ranked[1]] = [ranked[1], ranked[0]];
    }
    return ranked;
}

/** Titre principal d'une personne, sans tenir compte des autres (cf. rankedBadges) */
export function mainBadge(
    p: UserProfiles | undefined,
    frequency: Record<string, number> = {},
    previousStreak: (badge: string) => number = () => 0
) {
    return rankedBadges(p, frequency, previousStreak)[0] ?? null;
}

/**
 * Choisit un titre par personne en évitant au maximum que deux personnes affichent le même titre
 * (générique de la cérémonie). Chacun prend le premier badge de sa liste de préférence qui n'est pas
 * déjà affiché ; s'ils le sont tous, celui qui l'est le moins. Les personnes qui ont le moins de choix
 * passent en premier, puis celles dont le premier choix est le plus remarquable.
 * @param preferences badges de chaque personne, dans l'ordre de préférence (cf. rankedBadges)
 * @param frequency nombre d'attributions de chaque badge (cf. badgeRarityRank)
 * @return le badge affiché pour chaque personne qui en a au moins un
 */
export function pickDistinctBadges<T extends { badge: string }>(
    preferences: Record<string, T[]>,
    frequency: Record<string, number> = {}
): Record<string, T> {
    const people = Object.keys(preferences).filter(u => preferences[u].length > 0);
    people.sort((a, b) =>
        preferences[a].length - preferences[b].length
        || badgeRarityRank(preferences[a][0].badge, frequency) - badgeRarityRank(preferences[b][0].badge, frequency)
        || a.localeCompare(b));

    const used: Record<string, number> = {};
    const result: Record<string, T> = {};
    for (const u of people) {
        const options = preferences[u];
        const pick = options.find(b => !used[b.badge])
            ?? options.reduce((best, b) => ((used[b.badge] || 0) < (used[best.badge] || 0) ? b : best));
        result[u] = pick;
        used[pick.badge] = (used[pick.badge] || 0) + 1;
    }
    return result;
}

export interface UserProfiles {
    voterProfile: VoterProfile | null;
    photographerProfile: PhotographerProfile | null;
    comboProfile: ComboProfile | null;
    /** Badges de lien (cf. LINK_BADGES), donnés à tous ceux qui y ont droit, en plus des autres */
    linkProfiles?: ComboProfile[];
}

/**
 * Tous les badges d'une personne pour une édition, avec leur type
 * (dans l'ordre combo, photographe, votant, puis badges de lien)
 */
export function profileBadges(p: UserProfiles | undefined): Array<{ profile: VoterProfile | PhotographerProfile | ComboProfile; type: 'voter' | 'photographer' | 'combo' }> {
    if (!p) return [];
    return [
        { profile: p.comboProfile, type: 'combo' as const },
        { profile: p.photographerProfile, type: 'photographer' as const },
        { profile: p.voterProfile, type: 'voter' as const },
        ...(p.linkProfiles ?? []).map(profile => ({ profile, type: 'combo' as const }))
    ].filter(b => !!b.profile);
}

export interface YearData {
    year: number;
    totalPoints: number;
    golds: number;
    sylvers: number;
    bronzes: number;
    diamonds: number;
    nominated: number;
    podiums: number;
    categories: string[];
    categoriesWithAwards: Record<string, string>; // categoryId -> awardType mapping for progression tracking
}

/**
 * Analyse le profil de votant d'un utilisateur
 * @param username nom de l'utilisateur
 * @param votes tous les votes de l'édition
 * @param users tous les utilisateurs participants
 * @param photoCountByUser nombre de photos par utilisateur
 * @param photoCountByCategory nombre de photos par catégorie
 */
function analyzeVoterProfile(
    username: string,
    votes: VoteData[],
    users: Record<string, UserData>,
    photoCountByUser: Record<string, number>,
    photoCountByCategory: Record<number, number>,
    ctx: EditionContext
): VoterProfile[] {
    const userVotes = votes.filter(v => v.from === username);
    const candidates: VoterProfile[] = [];

    if (userVotes.length === 0) return candidates;

    const user = users[username];
    if (!user) return candidates;

    // Calculs statistiques
    const totalPoints = userVotes.reduce((sum, v) => sum + v.weight, 0);
    const votesByFamily: Record<string, number> = {};
    const votesByPerson: Record<string, number> = {};
    const recipients = new Set<string>();
    let votesForFemales = 0;

    userVotes.forEach(vote => {
        const recipient = users[vote.to];
        if (recipient) {
            // Par famille
            const family = recipient.rootFamily || 'autre';
            votesByFamily[family] = (votesByFamily[family] || 0) + vote.weight;

            // Par personne
            votesByPerson[vote.to] = (votesByPerson[vote.to] || 0) + vote.weight;
            recipients.add(vote.to);

            // Par sexe
            if (recipient.sex === 'female') {
                votesForFemales += vote.weight;
            }
        }
    });

    // Calcul des pourcentages
    const ownFamilyPercent = (votesByFamily[user.rootFamily] || 0) / totalPoints * 100;
    const spousePercent = user.spouse ? (votesByPerson[user.spouse] || 0) / totalPoints * 100 : 0;
    const childrenPercent = user.children
        ? user.children.reduce((sum, child) => sum + (votesByPerson[child] || 0), 0) / totalPoints * 100
        : 0;
    const femaleVotesPercent = (votesForFemales / totalPoints) * 100;

    // Calcul de la concentration des votes
    const sortedVotes = Object.values(votesByPerson).sort((a, b) => b - a);
    const top2Percent = sortedVotes.slice(0, 2).reduce((sum, v) => sum + v, 0) / totalPoints * 100;
    const top1Percent = (sortedVotes[0] || 0) / totalPoints * 100;

    // Équilibre entre familles
    const familyValues = Object.values(votesByFamily);
    const avgFamily = familyValues.reduce((sum, v) => sum + v, 0) / familyValues.length;
    const variance = familyValues.reduce((sum, v) => sum + Math.pow(v - avgFamily, 2), 0) / familyValues.length;
    const isBalanced = Math.sqrt(variance) / avgFamily < 0.3; // Coefficient de variation < 30%

    // Construire l'objet stats une seule fois pour tous les badges
    const stats = {
        totalPoints,
        totalVotes: userVotes.length,
        recipients: recipients.size,
        ownFamilyPercent,
        spousePercent,
        childrenPercent,
        femaleVotesPercent,
        top2Percent,
        top1Percent,
        familyBalance: variance,
        uniqueFamilies: Object.keys(votesByFamily).length
    };

    // Détermination du profil

    // 1. Le Patriote 🏰
    if (ownFamilyPercent > 70) {
        candidates.push({
            username,
            badge: 'Le Patriote',
            icon: 'fas fa-fort-awesome',
            description: 'Ma famille d\'abord !',
            color: '#3f51b5',
            stats
        });
    }

    // 2. L'Amoureux Transi 💕
    // Vérifier que l'utilisateur a voté 2 points pour TOUTES les photos de son conjoint
    let hasAmoureuxTransi = false;
    if (user.spouse && photoCountByUser[user.spouse]) {
        const spousePhotoCount = photoCountByUser[user.spouse];
        const votesForSpouse = userVotes.filter(v => v.to === user.spouse);
        const votesAt2Points = votesForSpouse.filter(v => v.weight === 2);

        // L'utilisateur doit avoir voté 2 points pour exactement toutes les photos du conjoint
        hasAmoureuxTransi = votesAt2Points.length === spousePhotoCount;
    }

    if (hasAmoureuxTransi) {
        candidates.push({
            username,
            badge: 'L\'Amoureux Transi',
            icon: 'fas fa-heart',
            description: 'Mon amour mérite tous les trophées',
            color: '#e91e63',
            stats
        });
    }

    // 3. Le Parent Fier 👨‍👧‍👦
    if (childrenPercent > 50) {
        candidates.push({
            username,
            badge: 'Le Parent Fier',
            icon: 'fas fa-baby',
            description: 'Ce sont les plus doués, c\'est normal',
            color: '#ff9800',
            stats
        });
    }

    // 4. Le Sniper 🎯
    if (top2Percent > 60) {
        candidates.push({
            username,
            badge: 'Le Sniper',
            icon: 'fas fa-bullseye',
            description: 'J\'ai mes favoris et je m\'y tiens',
            color: '#f44336',
            stats
        });
    }

    // 5. Féministe Convaincu 💪
    if (femaleVotesPercent >= 70 && totalPoints > 0.55 * ctx.medianGiven) {
        candidates.push({
            username,
            badge: 'Féministe Convaincu',
            icon: 'fas fa-fist-raised',
            description: 'Les femmes d\'abord !',
            color: '#9c27b0',
            stats
        });
    }

    // 6. Le Philanthrope 🌈
    // Compter les photographes de plus de 12 ans (ayant soumis des photos)
    const photographersOver12 = Object.keys(photoCountByUser).filter(userId => {
        const photographer = users[userId];
        return photographer && photographer.age !== undefined && photographer.age > 12;
    });

    // Vérifier que l'utilisateur a voté pour TOUS les photographes de plus de 12 ans
    const hasPhilanthrope = photographersOver12.length > 0 &&
        photographersOver12.every(photographerId => recipients.has(photographerId));

    if (hasPhilanthrope) {
        candidates.push({
            username,
            badge: 'Le Philanthrope',
            icon: 'fas fa-hand-holding-heart',
            description: 'Il y a du talent partout !',
            color: '#9c27b0',
            stats
        });
    }

    // 7. L'Anticonformiste 🦄
    if (ownFamilyPercent < 30 && totalPoints > 0.55 * ctx.medianGiven) {
        candidates.push({
            username,
            badge: 'L\'Anticonformiste',
            icon: 'fas fa-star-of-life',
            description: 'L\'herbe est plus verte ailleurs',
            color: '#00bcd4',
            stats
        });
    }

    // 8. Le Diplomate 🤝
    if (isBalanced && recipients.size >= 5) {
        candidates.push({
            username,
            badge: 'Le Diplomate',
            icon: 'fas fa-handshake',
            description: 'Un vote pour chacun, équité pour tous',
            color: '#4caf50',
            stats
        });
    }

    // 9. Le Radin 🤏
    if (totalPoints < 0.8 * ctx.medianGiven) {
        candidates.push({
            username,
            badge: 'Le Radin',
            icon: 'fas fa-piggy-bank',
            description: 'Faut le mériter !',
            color: '#795548',
            stats
        });
    }

    // 10. Le Mécène 🎁
    // Vérifier que l'utilisateur donne TOUS ses points disponibles
    // avec maximum un vote à 2 points par catégorie
    const votesAt2Points = userVotes.filter(v => v.weight === 2);

    // Compter les votes à 2 points par catégorie
    const twoPointVotesByCategory: Record<number, number> = {};
    votesAt2Points.forEach(v => {
        if (v.categoryId !== undefined) {
            twoPointVotesByCategory[v.categoryId] = (twoPointVotesByCategory[v.categoryId] || 0) + 1;
        }
    });

    // Calculer le maximum de points théoriquement distribuables
    // Règle: pour chaque catégorie, max = round(nbPhotos / 2)
    let maxPointsAvailable = 0;
    Object.entries(photoCountByCategory).forEach(([, photoCount]) => {
        maxPointsAvailable += Math.round(photoCount / 2);
    });

    // Vérifier que chaque catégorie a au plus un vote à 2 points
    const maxTwoPointsPerCategory = Math.max(0, ...Object.values(twoPointVotesByCategory));

    // Le Mécène: a distribué TOUS ses points disponibles
    // et au maximum un vote à 2 points par catégorie
    const hasMecene = totalPoints === maxPointsAvailable &&
                      maxTwoPointsPerCategory <= 1 &&
                      maxPointsAvailable >= 80; // Minimum 80 points disponibles pour éviter les petites éditions

    if (hasMecene) {
        candidates.push({
            username,
            badge: 'Le Mécène',
            icon: 'fas fa-gift',
            description: 'Tout le monde est talentueux !',
            color: '#ffd700',
            stats
        });
    }

    // 11. Le Modéré ⚖️
    // Vérifier que l'utilisateur distribue une valeur moyenne par catégorie
    // avec au maximum 50% de votes à 2 points par catégorie

    // Calculer les points distribués par catégorie
    const pointsByCategory: Record<number, number> = {};
    const twoPointCountByCategory: Record<number, number> = {};
    const totalVotesByCategory: Record<number, number> = {};

    userVotes.forEach(v => {
        if (v.categoryId !== undefined) {
            pointsByCategory[v.categoryId] = (pointsByCategory[v.categoryId] || 0) + v.weight;
            totalVotesByCategory[v.categoryId] = (totalVotesByCategory[v.categoryId] || 0) + 1;
            if (v.weight === 2) {
                twoPointCountByCategory[v.categoryId] = (twoPointCountByCategory[v.categoryId] || 0) + 1;
            }
        }
    });

    // Vérifier les conditions pour chaque catégorie
    let isModere = true;
    let categoriesChecked = 0;

    Object.entries(photoCountByCategory).forEach(([categoryId, photoCount]) => {
        const catId = parseInt(categoryId);
        const pointsInCategory = pointsByCategory[catId] || 0;

        // Si l'utilisateur a voté dans cette catégorie
        if (pointsInCategory > 0) {
            categoriesChecked++;

            // Calcul des bornes pour la catégorie
            const maxForCategory = Math.round(photoCount / 2);
            const minForCategory = Math.round(maxForCategory / 2);
            const avgForCategory = (maxForCategory + minForCategory) / 2;

            // Vérifier que les points sont dans la moyenne ±5 points
            if (Math.abs(pointsInCategory - avgForCategory) > 5) {
                isModere = false;
            }

            // Vérifier que max 50% de votes à 2 points dans cette catégorie
            const totalVotesInCat = totalVotesByCategory[catId] || 0;
            const twoPointVotesInCat = twoPointCountByCategory[catId] || 0;
            const twoPointPercent = totalVotesInCat > 0 ? (twoPointVotesInCat / totalVotesInCat) * 100 : 0;

            if (twoPointPercent > 50) {
                isModere = false;
            }
        }
    });

    // Le Modéré: doit avoir voté dans au moins 3 catégories et respecter les règles
    if (isModere && categoriesChecked >= 3) {
        candidates.push({
            username,
            badge: 'Le Modéré',
            icon: 'fas fa-balance-scale',
            description: 'Ni trop, ni trop peu',
            color: '#607d8b',
            stats
        });
    }

    return candidates;
}

/**
 * Analyse le profil de photographe d'un utilisateur
 * @param username nom de l'utilisateur
 * @param votes tous les votes de l'édition
 * @param users tous les utilisateurs participants
 * @param photoCountByUser nombre de photos par utilisateur
 */
function analyzePhotographerProfile(
    username: string,
    votes: VoteData[],
    users: Record<string, UserData>,
    photoCountByUser: Record<string, number>,
    ctx: EditionContext
): PhotographerProfile[] {
    const receivedVotes = votes.filter(v => v.to === username);
    const candidates: PhotographerProfile[] = [];

    if (receivedVotes.length === 0) return candidates;

    const user = users[username];
    if (!user) return candidates;

    // Calculs statistiques
    const totalPoints = receivedVotes.reduce((sum, v) => sum + v.weight, 0);
    const votesByFamily: Record<string, number> = {};
    const voters = new Set<string>();
    let votesFromFemales = 0;

    receivedVotes.forEach(vote => {
        const voter = users[vote.from];
        if (voter) {
            const family = voter.rootFamily || 'autre';
            votesByFamily[family] = (votesByFamily[family] || 0) + vote.weight;
            voters.add(vote.from);

            // Comptabiliser les votes des femmes
            if (voter.sex === 'female') {
                votesFromFemales += vote.weight;
            }
        }
    });

    const ownFamilyPercent = (votesByFamily[user.rootFamily] || 0) / totalPoints * 100;
    const voterCount = voters.size;
    const femaleVotesPercent = (votesFromFemales / totalPoints) * 100;

    // Calculer le spouse percent
    let spousePercent = 0;
    if (user.spouse) {
        const spouseVotes = receivedVotes.filter(v => v.from === user.spouse);
        const spouseTotal = spouseVotes.reduce((sum, v) => sum + v.weight, 0);
        spousePercent = (spouseTotal / totalPoints) * 100;
    }

    // Calculer variance (family balance)
    const familyVals = Object.values(votesByFamily);
    const avgFamily = familyVals.reduce((sum, v) => sum + v, 0) / familyVals.length;
    const variance = familyVals.reduce((sum, v) => sum + Math.pow(v - avgFamily, 2), 0) / familyVals.length;

    // Construire l'objet stats une seule fois pour tous les badges
    const stats = {
        totalPoints,
        voterCount,
        ownFamilyPercent,
        femaleVotesPercent,
        spousePercent,
        familyBalance: variance,
        uniqueFamilies: Object.keys(votesByFamily).length
    };

    // Détermination du profil

    // 1. Le Phénomène 🚀
    if (isTop(totalPoints, ctx.received, 0.1) && voterCount >= ctx.voters / 2) {
        candidates.push({
            username,
            score: totalPoints,
            badge: 'Le Phénomène',
            icon: 'fas fa-rocket',
            description: 'La légende vivante',
            color: '#ffd700',
            stats
        });
    }

    // 2. La Star ⭐
    if (isTop(voterCount, ctx.voterCounts, 0.25)) {
        candidates.push({
            username,
            score: voterCount * 1000 + totalPoints,
            badge: 'La Star',
            icon: 'fas fa-star',
            description: 'Tout le monde m\'aime',
            color: '#ff9800',
            stats
        });
    }

    // 3. Le Chéri(e) de Mon Cœur 💝
    // Vérifier que le conjoint a voté 2 points pour TOUTES les photos de l'utilisateur
    let hasCheriDeMonCoeur = false;
    if (user.spouse && photoCountByUser[username]) {
        const userPhotoCount = photoCountByUser[username];
        const votesFromSpouse = receivedVotes.filter(v => v.from === user.spouse);
        const votesAt2Points = votesFromSpouse.filter(v => v.weight === 2);

        // Le conjoint doit avoir voté 2 points pour exactement toutes les photos de l'utilisateur
        hasCheriDeMonCoeur = votesAt2Points.length === userPhotoCount;
    }

    if (hasCheriDeMonCoeur) {
        candidates.push({
            username,
            badge: 'Le Chéri(e) de Mon Cœur',
            icon: 'fas fa-heart-pulse',
            description: 'Mon conjoint me soutient inconditionnellement',
            color: '#e91e63',
            stats
        });
    }

    // 4. Le Chouchou de Famille 🏠
    if (ownFamilyPercent > 70 && totalPoints > 0.5 * ctx.medianReceived) {
        candidates.push({
            username,
            badge: 'Le Chouchou de Famille',
            icon: 'fas fa-home',
            description: 'Ma famille croit en moi',
            color: '#3f51b5',
            stats
        });
    }

    // 5. Le Transfuge 🌍
    if (ownFamilyPercent < 30 && totalPoints > 0.75 * ctx.medianReceived) {
        candidates.push({
            username,
            badge: 'Le Transfuge',
            icon: 'fas fa-globe',
            description: 'Je plais aux voisins',
            color: '#00bcd4',
            stats
        });
    }

    // 6. Le Protégé 👑
    if (voterCount <= Math.max(3, ctx.voters * 0.15) && totalPoints > 0.75 * ctx.medianReceived) {
        candidates.push({
            username,
            badge: 'Le Protégé',
            icon: 'fas fa-crown',
            description: 'J\'ai mes champions',
            color: '#e91e63',
            stats
        });
    }

    // 7. La Coqueluche des Dames 💃
    if (femaleVotesPercent >= 70 && totalPoints > 0.5 * ctx.medianReceived) {
        candidates.push({
            username,
            badge: 'La Coqueluche des Dames',
            icon: 'fas fa-heart',
            description: 'Apprécié par les femmes',
            color: '#e91e63',
            stats
        });
    }

    // 8. L'Équilibré ⚖️
    const familyValues = Object.values(votesByFamily);
    if (familyValues.length >= 3) {
        const avgFam = familyValues.reduce((sum, v) => sum + v, 0) / familyValues.length;
        const vari = familyValues.reduce((sum, v) => sum + Math.pow(v - avgFam, 2), 0) / familyValues.length;
        const isBalanced = Math.sqrt(vari) / avgFam < 0.4;

        if (isBalanced) {
            candidates.push({
                username,
                badge: 'L\'Équilibré',
                icon: 'fas fa-balance-scale',
                description: 'Je plais à tout le monde modérément',
                color: '#4caf50',
                stats
            });
        }
    }

    // 9. L'Inconnu 👻
    if (totalPoints < 0.35 * ctx.medianReceived) {
        candidates.push({
            username,
            badge: 'L\'Inconnu',
            icon: 'fas fa-ghost',
            description: 'Qui suis-je ?',
            color: '#9e9e9e',
            stats
        });
    }

    return candidates;
}

/**
 * Analyse les combos spéciaux (combinaison des profils votant + photographe)
 * @param username nom de l'utilisateur
 * @param voterProfile profil de votant
 * @param photographerProfile profil de photographe
 * @param votes tous les votes de l'édition
 */
function analyzeComboProfile(
    username: string,
    voterProfiles: VoterProfile[],
    photographerProfiles: PhotographerProfile[],
    votes: VoteData[],
    ctx: EditionContext
): ComboProfile[] {
    const candidates: ComboProfile[] = [];
    if (voterProfiles.length === 0 || photographerProfiles.length === 0) return candidates;
    const voterBadges = new Set(voterProfiles.map(p => p.badge));
    const photoBadges = new Set(photographerProfiles.map(p => p.badge));

    const userVotes = votes.filter(v => v.from === username);
    const receivedVotes = votes.filter(v => v.to === username);
    const totalGiven = userVotes.reduce((sum, v) => sum + v.weight, 0);
    const totalReceived = receivedVotes.reduce((sum, v) => sum + v.weight, 0);
    const voterCount = new Set(receivedVotes.map(v => v.from)).size;

    // Construire l'objet stats pour les badges combo
    const stats = {
        pointsGiven: totalGiven,
        pointsReceived: totalReceived,
        voterCount,
        requiredBadges: [...voterBadges, ...photoBadges]
    };

    // 1. Le Solitaire 🏝️ - Peu de votes donnés ET peu de votes reçus
    if (totalGiven < 0.55 * ctx.medianGiven && totalReceived < 0.5 * ctx.medianReceived) {
        candidates.push({
            username,
            badge: 'Le Solitaire',
            icon: 'fas fa-umbrella-beach',
            description: 'Discret en tout point',
            color: '#607d8b',
            stats
        });
    }

    // 2. L'Égoïste 😤 - Radin (peu donné) MAIS beaucoup reçu
    if (voterBadges.has('Le Radin') && totalReceived > 1.25 * ctx.medianReceived) {
        candidates.push({
            username,
            badge: 'L\'Égoïste',
            icon: 'fas fa-sack-dollar',
            description: 'Je reçois plus que je ne donne',
            color: '#9c27b0',
            stats
        });
    }

    // 3. Le Robin des Bois 🏹 - Donne beaucoup MAIS reçoit peu
    if (isTop(totalGiven, ctx.given, 0.25) && totalReceived < 0.75 * ctx.medianReceived) {
        candidates.push({
            username,
            badge: 'Le Robin des Bois',
            icon: 'fas fa-hand-holding-dollar',
            description: 'Généreux malgré l\'oubli',
            color: '#4caf50',
            stats
        });
    }

    // 4. L'Influenceur ⭐ - Star qui vote aussi beaucoup
    if (photoBadges.has('La Star') && isTop(totalGiven, ctx.given, 0.5)) {
        candidates.push({
            username,
            badge: 'L\'Influenceur',
            icon: 'fas fa-bullhorn',
            description: 'Populaire et généreux',
            color: '#ff9800',
            stats
        });
    }

    // 5. Le Clan 🏰 - Patriote votant ET Chouchou de famille photographe
    if ((voterBadges.has('Le Patriote')) &&
        (photoBadges.has('Le Chouchou de Famille'))) {
        candidates.push({
            username,
            badge: 'Le Clan',
            icon: 'fas fa-users',
            description: 'Ma famille et moi, c\'est pour la vie',
            color: '#3f51b5',
            stats
        });
    }

    // 6. Le Rebelle 🦅 - Anticonformiste votant ET Transfuge photographe
    if ((voterBadges.has('L\'Anticonformiste')) &&
        (photoBadges.has('Le Transfuge'))) {
        candidates.push({
            username,
            badge: 'Le Rebelle',
            icon: 'fas fa-dragon',
            description: 'Loin de ma famille, dans les deux sens',
            color: '#00bcd4',
            stats
        });
    }

    // 7. Le Fan Club 👑 - Sniper votant ET Protégé photographe
    if ((voterBadges.has('Le Sniper')) &&
        (photoBadges.has('Le Protégé'))) {
        candidates.push({
            username,
            badge: 'Le Fan Club',
            icon: 'fas fa-crown',
            description: 'J\'ai mes favoris et ils me le rendent',
            color: '#e91e63',
            stats
        });
    }

    // 8. Le Politique 🎭 - Diplomate votant ET Équilibré photographe
    if ((voterBadges.has('Le Diplomate')) &&
        (photoBadges.has('L\'Équilibré'))) {
        candidates.push({
            username,
            badge: 'Le Politique',
            icon: 'fas fa-balance-scale-right',
            description: 'Équilibre parfait donné/reçu',
            color: '#4caf50',
            stats
        });
    }

    // 9. Le Phénomène Total 🚀 - Mécène votant ET Phénomène photographe
    if ((voterBadges.has('Le Mécène') || isTop(totalGiven, ctx.given, 0.25)) &&
        (photoBadges.has('Le Phénomène'))) {
        candidates.push({
            username,
            score: totalGiven + totalReceived,
            badge: 'Le Phénomène Total',
            icon: 'fas fa-meteor',
            description: 'La légende absolue des AGPA',
            color: '#ffd700',
            stats
        });
    }

    // 10. Le Couple Parfait 💑 - Amoureux Transi votant ET Chéri(e) de Mon Cœur photographe
    if (voterBadges.has('L\'Amoureux Transi') &&
        photoBadges.has('Le Chéri(e) de Mon Cœur')) {
        candidates.push({
            username,
            badge: 'Le Couple Parfait',
            icon: 'fas fa-ring',
            description: 'Amour inconditionnel et réciproque',
            color: '#e91e63',
            stats
        });
    }

    // 11. L'Incompris 😢 - Philanthrope votant MAIS Inconnu photographe
    if ((voterBadges.has('Le Philanthrope')) &&
        (photoBadges.has('L\'Inconnu') || totalReceived < 0.35 * ctx.medianReceived)) {
        candidates.push({
            username,
            badge: 'L\'Incompris',
            icon: 'fas fa-sad-tear',
            description: 'Je donne à tous mais personne ne me voit',
            color: '#9e9e9e',
            stats
        });
    }

    // 12. Le Revenant 👻 - Peu participé mais gros impact
    if (totalGiven < 0.35 * ctx.medianGiven && totalReceived > ctx.medianReceived) {
        candidates.push({
            username,
            badge: 'Le Revenant',
            icon: 'fas fa-ghost',
            description: 'Peu présent mais marquant',
            color: '#673ab7',
            stats
        });
    }

    // 13. La Superstar 🌟 - Ratios exceptionnels dans les deux sens
    if (isTop(totalGiven, ctx.given, 0.25) && isTop(totalReceived, ctx.received, 0.25)) {
        candidates.push({
            username,
            score: totalGiven + totalReceived,
            badge: 'La Superstar',
            icon: 'fas fa-wand-magic-sparkles',
            description: 'Excellence en tout point',
            color: '#ff6f00',
            stats
        });
    }

    // 14. Girl Power 💪💃 - Féministe Convaincu + La Coqueluche des Dames
    if (voterBadges.has('Féministe Convaincu') && photoBadges.has('La Coqueluche des Dames')) {
        candidates.push({
            username,
            badge: 'Girl Power',
            icon: 'fas fa-venus',
            description: 'Engagement féministe total',
            color: '#9c27b0',
            stats
        });
    }

    return candidates;
}

/**
 * Analyse l'évolution d'un utilisateur sur les 3 dernières années
 * @param username nom de l'utilisateur
 * @param yearDataList données des 3 dernières années triées par année (du plus ancien au plus récent)
 */
function analyzeSlidingProfile(
    username: string,
    yearDataList: YearData[]
): SlidingProfile[] {
    const badges: SlidingProfile[] = [];

    // Vérifier qu'on a bien 3 années de données
    if (yearDataList.length < 3) return badges;

    const [year1, year2, year3] = yearDataList;
    const years = yearDataList.map(y => y.year);

    // 1. L'Alpiniste 🧗 - Bronze → Argent → Or dans la même catégorie sur 3 ans
    // (Ce badge sera ajouté plus bas dans la section PROGRESSION)

    // 2. La Fusée 🚀 - Progression x3 minimum
    if (year1.totalPoints > 0 && year3.totalPoints >= year1.totalPoints * 3) {
        badges.push({
            username,
            badge: 'La Fusée',
            icon: 'fas fa-shuttle-space',
            description: 'Décollage spectaculaire (x3)',
            color: '#ff5722',
            stats: {
                years,
                condition: `Progression x3: ${year1.totalPoints} → ${year3.totalPoints} pts`
            }
        });
    }

    // 3. Le Régulier 🎯 - Performance constante (variance faible)
    const avgPoints = (year1.totalPoints + year2.totalPoints + year3.totalPoints) / 3;
    if (avgPoints >= 30) {
        const variance = [year1, year2, year3]
            .reduce((sum, y) => sum + Math.pow(y.totalPoints - avgPoints, 2), 0) / 3;
        const stdDev = Math.sqrt(variance);
        const coeffVar = stdDev / avgPoints;

        if (coeffVar < 0.15) { // Variation < 15%
            badges.push({
                username,
                badge: 'Le Régulier',
                icon: 'fas fa-chart-line',
                description: 'Performance stable et constante',
                color: '#4caf50',
                stats: {
                    years,
                    condition: `Moyenne ${avgPoints.toFixed(1)} pts, variance ${(coeffVar * 100).toFixed(1)}%`
                }
            });
        }
    }

    // 4. Le Dinosaure 🦕 - Régression continue
    if (year1.totalPoints > year2.totalPoints &&
        year2.totalPoints > year3.totalPoints &&
        year1.totalPoints >= 40) {
        badges.push({
            username,
            badge: 'Le Dinosaure',
            icon: 'fas fa-dragon',
            description: 'Les beaux jours sont derrière',
            color: '#795548',
            stats: {
                years,
                condition: `Régression: ${year1.totalPoints} → ${year2.totalPoints} → ${year3.totalPoints} pts`
            }
        });
    }

    // 5. Le Yoyo 🪀 - Alternance haut/bas
    if ((year1.totalPoints > year2.totalPoints && year2.totalPoints < year3.totalPoints &&
         year3.totalPoints > year2.totalPoints * 1.5) ||
        (year1.totalPoints < year2.totalPoints && year2.totalPoints > year3.totalPoints &&
         year2.totalPoints > year1.totalPoints * 1.5)) {
        badges.push({
            username,
            badge: 'Le Yoyo',
            icon: 'fas fa-arrows-up-down',
            description: 'Performance en montagnes russes',
            color: '#ff9800',
            stats: {
                years,
                condition: `${year1.totalPoints} → ${year2.totalPoints} → ${year3.totalPoints} pts`
            }
        });
    }

    // 6. Badge supprimé (L'Incendie était redondant avec Le Triplé)

    // 7. La Révélation 💫 - 0 points année 1, forte progression
    if (year1.totalPoints === 0 && year2.totalPoints > 20 && year3.totalPoints > year2.totalPoints) {
        badges.push({
            username,
            badge: 'La Révélation',
            icon: 'fas fa-sun',
            description: 'De l\'ombre à la lumière',
            color: '#9c27b0',
            stats: {
                years,
                condition: `0 → ${year2.totalPoints} → ${year3.totalPoints} pts`
            }
        });
    }

    // 8. Le Vétéran 🎖️ - Sur le podium chaque année
    if (year1.podiums > 0 && year2.podiums > 0 && year3.podiums > 0) {
        badges.push({
            username,
            badge: 'Le Vétéran',
            icon: 'fas fa-medal',
            description: 'Sur le podium tous les ans',
            color: '#ff6f00',
            stats: {
                years,
                condition: `${year1.podiums} + ${year2.podiums} + ${year3.podiums} podiums`
            }
        });
    }

    // 9. Le Sniper Temporel 🎯 - Même catégorie gagnée 2-3 fois
    const allCategories = [...year1.categories, ...year2.categories, ...year3.categories];
    const categoryCount: Record<string, number> = {};
    allCategories.forEach(cat => {
        categoryCount[cat] = (categoryCount[cat] || 0) + 1;
    });
    const maxCategoryWins = Math.max(...Object.values(categoryCount));
    if (maxCategoryWins >= 2) {
        badges.push({
            username,
            badge: 'Le Sniper Temporel',
            icon: 'fas fa-bullseye',
            description: 'Spécialiste d\'une catégorie',
            color: '#f44336',
            stats: {
                years,
                condition: `${maxCategoryWins} victoires dans même catégorie`
            }
        });
    }

    // 10. Le Phoenix 🐦‍🔥 - Chute puis renaissance
    if (year1.totalPoints >= 30 &&
        year2.totalPoints < year1.totalPoints * 0.5 &&
        year3.totalPoints >= year1.totalPoints * 1.2) {
        badges.push({
            username,
            badge: 'Le Phoenix',
            icon: 'fab fa-phoenix-squadron',
            description: 'Renaît de ses cendres',
            color: '#e91e63',
            stats: {
                years,
                condition: `${year1.totalPoints} → ${year2.totalPoints} → ${year3.totalPoints} pts`
            }
        });
    }

    // 11. Le Tsunami 🌊 - Jamais participé avant, puis 2+ ors
    if (year1.totalPoints === 0 && year2.golds >= 2) {
        badges.push({
            username,
            badge: 'Le Tsunami',
            icon: 'fas fa-water',
            description: 'Arrivée fracassante',
            color: '#00bcd4',
            stats: {
                years,
                condition: `${year2.golds} ors en année 2`
            }
        });
    }

    // 12. Le Fidèle 🤝 - Présent les 3 ans avec 15+ pts/an
    if (year1.totalPoints >= 15 && year2.totalPoints >= 15 && year3.totalPoints >= 15) {
        badges.push({
            username,
            badge: 'Le Fidèle',
            icon: 'fas fa-handshake',
            description: 'Toujours présent, toujours actif',
            color: '#607d8b',
            stats: {
                years,
                condition: `${year1.totalPoints} + ${year2.totalPoints} + ${year3.totalPoints} pts`
            }
        });
    }

    // 13. Le Podium Addict 🏆 - 5+ podiums sur 3 ans
    const totalPodiums = year1.podiums + year2.podiums + year3.podiums;
    if (totalPodiums >= 5) {
        badges.push({
            username,
            badge: 'Le Podium Addict',
            icon: 'fas fa-trophy',
            description: '5+ podiums sur 3 ans',
            color: '#cddc39',
            stats: {
                years,
                condition: `${totalPodiums} podiums total`
            }
        });
    }

    // 14. L'Éclair ⚡ - Absent 2 ans, retour en force
    if (year1.totalPoints === 0 &&
        year2.totalPoints === 0 &&
        year3.totalPoints >= 40) {
        badges.push({
            username,
            badge: 'L\'Éclair',
            icon: 'fas fa-bolt',
            description: 'Retour fracassant',
            color: '#ffeb3b',
            stats: {
                years,
                condition: `${year3.totalPoints} pts année 3`
            }
        });
    }

    // === BADGES DE COLLECTION ===
    // Ces badges vérifient les combinaisons d'awards sur chaque année individuellement

    yearDataList.forEach((year: YearData) => {
        // 15. Le Collectionneur 🎖️ - Exactement 1 Or + 1 Argent + 1 Bronze en 1 édition
        if (year.golds === 1 && year.sylvers === 1 && year.bronzes === 1) {
            badges.push({
                username,
                badge: 'Le Collectionneur',
                icon: 'fas fa-medal',
                description: `Collection complète (${year.year})`,
                color: '#9c27b0',
                stats: {
                    years: [year.year],
                    condition: '1 Or + 1 Argent + 1 Bronze'
                }
            });
        }

        // 16. Le Perfectionniste 🏆 - Uniquement des Ors (≥2) sans autre récompense en 1 édition
        if (year.golds >= 2 && year.sylvers === 0 && year.bronzes === 0 && year.diamonds === 0 && year.nominated === 0) {
            badges.push({
                username,
                badge: 'Le Perfectionniste',
                icon: 'fas fa-crown',
                description: `${year.golds} Ors purs (${year.year})`,
                color: '#ffd700',
                stats: {
                    years: [year.year],
                    condition: `${year.golds} Ors uniquement`
                }
            });
        }

        // 17. Le Monopole 👑 - Au moins 6 Ors sur les 8 catégories normales en 1 édition
        if (year.golds >= 6) {
            badges.push({
                username,
                badge: 'Le Monopole',
                icon: 'fas fa-chess-king',
                description: `${year.golds} Ors - Quasi monopole (${year.year})`,
                color: '#ff6f00',
                stats: {
                    years: [year.year],
                    condition: `${year.golds} Ors / 8 catégories`
                }
            });
        }

        // 18. La Razzia 🎯 - Au moins 1 AGPA dans toutes les catégories d'une édition
        // Note: categories[] contient uniquement les catégories avec un Or
        // Pour une vraie razzia, il faudrait vérifier toutes les catégories
        // On considère que 4+ catégories gagnées = razzia
        if (year.categories.length >= 4) {
            badges.push({
                username,
                badge: 'La Razzia',
                icon: 'fas fa-bullseye',
                description: `${year.categories.length} catégories dominées (${year.year})`,
                color: '#e91e63',
                stats: {
                    years: [year.year],
                    condition: `${year.categories.length} catégories gagnées`
                }
            });
        }

        // === BADGES DE DOMINATION ===
        // 19. Le Triplé 🥇 - 3+ Ors en 1 édition
        if (year.golds >= 3) {
            badges.push({
                username,
                badge: 'Le Triplé',
                icon: 'fas fa-fire',
                description: `${year.golds} Ors (${year.year})`,
                color: '#ff9800',
                stats: {
                    years: [year.year],
                    condition: `${year.golds} médailles d'or`
                }
            });
        }

        // 20. Le Doublé 🥈 - Exactement 2 Argents en 1 édition
        if (year.sylvers === 2) {
            badges.push({
                username,
                badge: 'Le Doublé',
                icon: 'fas fa-gem',
                description: `Double argent (${year.year})`,
                color: '#c0c0c0',
                stats: {
                    years: [year.year],
                    condition: '2 médailles d\'argent'
                }
            });
        }

        // 21. Le Balayage Bronze 🥉 - 4+ Bronzes en 1 édition
        if (year.bronzes >= 4) {
            badges.push({
                username,
                badge: 'Le Balayage Bronze',
                icon: 'fas fa-broom',
                description: `${year.bronzes} Bronzes (${year.year})`,
                color: '#cd7f32',
                stats: {
                    years: [year.year],
                    condition: `${year.bronzes} médailles de bronze`
                }
            });
        }

        // 22. L'Arc-en-ciel 🌈 - ≥2 de chaque type (2 Or + 2 Argent + 2 Bronze) en 1 édition
        if (year.golds >= 2 && year.sylvers >= 2 && year.bronzes >= 2) {
            badges.push({
                username,
                badge: 'L\'Arc-en-ciel',
                icon: 'fas fa-rainbow',
                description: `Palette complète (${year.year})`,
                color: '#00bcd4',
                stats: {
                    years: [year.year],
                    condition: `${year.golds}Or + ${year.sylvers}Ag + ${year.bronzes}Br`
                }
            });
        }
    });

    // === BADGES DE PROGRESSION ===
    // Ces badges vérifient la progression sur plusieurs années

    // 23. L'Alpiniste 🧗 - Bronze → Argent → Or dans la même catégorie sur 3 ans
    // Vérifier si une catégorie a progressé bronze->sylver->gold
    const categoryProgression: Record<string, string[]> = {}; // categoryId -> [award1, award2, award3]

    yearDataList.forEach((year: YearData, index: number) => {
        Object.entries(year.categoriesWithAwards).forEach(([categoryId, awardType]) => {
            if (!categoryProgression[categoryId]) {
                categoryProgression[categoryId] = ['', '', ''];
            }
            categoryProgression[categoryId][index] = awardType;
        });
    });

    // Vérifier si une catégorie a la progression bronze -> sylver -> gold
    const hasAlpiniste = Object.values(categoryProgression).some(
        progression => progression[0] === 'bronze' && progression[1] === 'sylver' && progression[2] === 'gold'
    );

    if (hasAlpiniste) {
        badges.push({
            username,
            badge: 'L\'Alpiniste',
            icon: 'fas fa-mountain',
            description: 'Bronze → Argent → Or même catégorie',
            color: '#2196f3',
            stats: {
                years,
                condition: 'Bronze → Argent → Or dans même catégorie'
            }
        });
    }

    // 24. Le Constant 🎖️ - Même nombre d'AGPA (au moins 1) chaque année sur 3 ans
    const awardsCount1 = year1.golds + year1.sylvers + year1.bronzes + year1.diamonds + year1.nominated;
    const awardsCount2 = year2.golds + year2.sylvers + year2.bronzes + year2.diamonds + year2.nominated;
    const awardsCount3 = year3.golds + year3.sylvers + year3.bronzes + year3.diamonds + year3.nominated;

    if (awardsCount1 > 0 && awardsCount1 === awardsCount2 && awardsCount2 === awardsCount3) {
        badges.push({
            username,
            badge: 'Le Constant',
            icon: 'fas fa-check-double',
            description: `${awardsCount1} AGPA chaque année`,
            color: '#4caf50',
            stats: {
                years,
                condition: `${awardsCount1} AGPA par an sur 3 ans`
            }
        });
    }

    // 25. La Rédemption 🔄 - 0 AGPA année N, puis Or année N+1 dans la même catégorie
    // Vérifier si une catégorie passe de rien à gold
    const hasRedemption = Object.values(categoryProgression).some(
        progression => (progression[0] === '' && progression[1] === 'gold') ||
                      (progression[1] === '' && progression[2] === 'gold')
    );

    if (hasRedemption) {
        badges.push({
            username,
            badge: 'La Rédemption',
            icon: 'fas fa-redo',
            description: 'De rien à Or dans même catégorie',
            color: '#ff5722',
            stats: {
                years,
                condition: 'Rien → Or dans même catégorie'
            }
        });
    }

    // === BADGES DE PATTERNS SPÉCIAUX ===
    // Ces badges vérifient des patterns spécifiques sur une année

    yearDataList.forEach((year: YearData) => {
        // 26. La Pyramide 🔺 - 1 Or + 2 Argents + 3 Bronzes
        if (year.golds === 1 && year.sylvers === 2 && year.bronzes === 3) {
            badges.push({
                username,
                badge: 'La Pyramide',
                icon: 'fas fa-caret-up',
                description: `1-2-3 parfait (${year.year})`,
                color: '#607d8b',
                stats: {
                    years: [year.year],
                    condition: '1 Or + 2 Argent + 3 Bronze'
                }
            });
        }

        // 27. La Pyramide Inversée 🔻 - 3 Ors + 2 Argents + 1 Bronze
        if (year.golds === 3 && year.sylvers === 2 && year.bronzes === 1) {
            badges.push({
                username,
                badge: 'La Pyramide Inversée',
                icon: 'fas fa-caret-down',
                description: `3-2-1 renversant (${year.year})`,
                color: '#3f51b5',
                stats: {
                    years: [year.year],
                    condition: '3 Or + 2 Argent + 1 Bronze'
                }
            });
        }

        // 28. Le Symétrique ⚖️ - Même nombre d'Ors, Argents et Bronzes
        if (year.golds > 0 && year.golds === year.sylvers && year.sylvers === year.bronzes) {
            badges.push({
                username,
                badge: 'Le Symétrique',
                icon: 'fas fa-balance-scale',
                description: `${year.golds}-${year.sylvers}-${year.bronzes} équilibré (${year.year})`,
                color: '#009688',
                stats: {
                    years: [year.year],
                    condition: `${year.golds}Or = ${year.sylvers}Ag = ${year.bronzes}Br`
                }
            });
        }
    });

    return badges;
}

/**
 * Analyse les profils de tous les utilisateurs
 * @param votes liste de tous les votes [from, to, weight, categoryId]
 * @param users dictionnaire des utilisateurs avec leurs infos (famille, conjoint, enfants)
 * @param photoCountByUser nombre de photos par utilisateur
 * @param photoCountByCategory nombre de photos par catégorie
 * @param extras photos, historique de participation et palmarès (pour les badges complémentaires)
 */
export function analyzeVoteProfiles(
    votes: Array<[string, string, number, number?, string?]>,
    users: Record<string, UserData>,
    photoCountByUser: Record<string, number>,
    photoCountByCategory: Record<number, number>,
    extras?: EditionExtras
): Record<string, UserProfiles> {
    const voteData: VoteData[] = votes.map(([from, to, weight, categoryId, photoId]) => ({ from, to, weight, categoryId, photoId }));
    const ctx = buildEditionContext(voteData);
    const X = buildExtrasContext(voteData, users, photoCountByUser, ctx, extras);
    const toProfiles = <T>(username: string, list: ExtraBadge[]) => list.map(b => ({
        username,
        ...b,
        ...EXTRA_BADGES[b.badge],
        stats: { pointsGiven: X.given[username] || 0, pointsReceived: X.received[username] || 0 }
    }) as unknown as T);

    // 1. Tous les badges auxquels chacun a droit (dans l'ordre de priorité historique)
    const voterCandidates: Record<string, VoterProfile[]> = {};
    const photoCandidates: Record<string, PhotographerProfile[]> = {};
    const comboCandidates: Record<string, ComboProfile[]> = {};
    Object.keys(users).forEach(username => {
        voterCandidates[username] = analyzeVoterProfile(username, voteData, users, photoCountByUser, photoCountByCategory, ctx);
        photoCandidates[username] = analyzePhotographerProfile(username, voteData, users, photoCountByUser, ctx);
        comboCandidates[username] = analyzeComboProfile(username, voterCandidates[username], photoCandidates[username], voteData, ctx);
        voterCandidates[username].push(...toProfiles<VoterProfile>(username, voterExtras(username, X)));
        photoCandidates[username].push(...toProfiles<PhotographerProfile>(username, photographerExtras(username, X)));
        comboCandidates[username].push(...toProfiles<ComboProfile>(username, comboExtras(username, X)));
    });

    // Les badges de lien sortent de la compétition : chacun reçoit tous ceux auxquels il a droit (étape 4)
    const links: Record<string, ComboProfile[]> = {};
    Object.keys(users).forEach(username => {
        links[username] = comboCandidates[username]
            .filter(c => LINK_BADGES.includes(c.badge))
            .map(({ score: _score, ...badge }) => badge as ComboProfile);
        comboCandidates[username] = comboCandidates[username].filter(c => !LINK_BADGES.includes(c.badge));
    });
    for (const username of coupleBadges(X)) {
        links[username].push(...toProfiles<ComboProfile>(username, [{ badge: COUPLE_BADGE }]));
    }

    // 2. Attribution d'un badge par personne et par type, en limitant le nombre de lauréats par badge
    const voters = assignBadges(voterCandidates);
    const photographers = assignBadges(photoCandidates);
    const combos = assignBadges(comboCandidates);

    // 3. Rattrapage : une personne qui a droit à des badges mais n'en a reçu aucun (quotas complets)
    // reçoit, hors quota, celui de ses badges possibles le moins attribué (jamais un badge exceptionnel)
    const holders: Record<string, number> = {};
    for (const p of [voters, photographers, combos].flatMap(r => Object.values(r))) {
        holders[p.badge] = (holders[p.badge] || 0) + 1;
    }
    Object.keys(users).forEach(username => {
        if (voters[username] || photographers[username] || combos[username] || links[username].length) return;
        const options = [
            ...comboCandidates[username].map(c => ({ c, target: combos })),
            ...photoCandidates[username].map(c => ({ c, target: photographers })),
            ...voterCandidates[username].map(c => ({ c, target: voters }))
        ].filter(o => !EXCEPTIONAL_BADGES.includes(o.c.badge));
        if (options.length === 0) return;
        const best = options.reduce((a, b) => ((holders[b.c.badge] || 0) < (holders[a.c.badge] || 0) ? b : a));
        const { score: _score, ...badge } = best.c;
        (best.target as Record<string, unknown>)[username] = badge;
        holders[best.c.badge] = (holders[best.c.badge] || 0) + 1;
    });

    // 4. Badges de lien : en plus du reste, ils ne prennent la place d'aucun badge
    const profiles: Record<string, UserProfiles> = {};
    Object.keys(users).forEach(username => {
        profiles[username] = {
            voterProfile: voters[username] ?? null,
            photographerProfile: photographers[username] ?? null,
            comboProfile: combos[username] ?? null,
            linkProfiles: links[username]
        };
    });
    return profiles;
}

/**
 * Attribue au plus un badge par personne pour éviter que tout le monde ait le même :
 * - les badges exceptionnels sont attribués d'abord, au meilleur score ;
 * - puis les badges les plus rares (le moins de personnes y ont droit) ;
 * - à rareté égale, on suit l'ordre de priorité du badge pour la personne, puis le score ;
 * - chaque badge a un quota : 1 pour les badges exceptionnels, ~15 % des candidats (entre 2 et 3) sinon.
 * Une personne dont tous les badges sont complets n'en reçoit pas ici (cf. rattrapage dans analyzeVoteProfiles).
 * Le résultat est déterministe.
 * @param candidates badges possibles par personne, dans l'ordre de priorité
 * @return le badge attribué à chaque personne
 */
export function assignBadges<T extends { badge: string; score?: number }>(
    candidates: Record<string, T[]>
): Record<string, T> {
    const people = Object.keys(candidates).filter(u => candidates[u].length > 0);
    const quota = Math.min(3, Math.max(2, Math.round(people.length * 0.15)));
    const eligible: Record<string, number> = {};
    for (const u of people) {
        for (const c of candidates[u]) {
            eligible[c.badge] = (eligible[c.badge] || 0) + 1;
        }
    }

    const exceptional = (c: T) => (EXCEPTIONAL_BADGES.includes(c.badge) ? 0 : 1);
    const pairs = people.flatMap(u => candidates[u].map((c, priority) => ({ u, c, priority })));
    pairs.sort((a, b) =>
        exceptional(a.c) - exceptional(b.c)
        || (exceptional(a.c) === 0 ? (b.c.score ?? 0) - (a.c.score ?? 0) : 0)
        || eligible[a.c.badge] - eligible[b.c.badge]
        || a.priority - b.priority
        || (b.c.score ?? 0) - (a.c.score ?? 0)
        || a.u.localeCompare(b.u));

    const result: Record<string, T> = {};
    const given: Record<string, number> = {};
    for (const { u, c } of pairs) {
        const max = EXCEPTIONAL_BADGES.includes(c.badge) ? 1 : UNLIMITED_BADGES.includes(c.badge) ? Infinity : quota;
        if (!result[u] && (given[c.badge] || 0) < max) {
            const { score: _score, ...badge } = c;
            result[u] = badge as T;
            given[c.badge] = (given[c.badge] || 0) + 1;
        }
    }
    return result;
}

/**
 * Analyse les badges d'évolution pour tous les utilisateurs sur 3 ans
 * @param usersYearData dictionnaire des données par utilisateur sur 3 ans
 */
export function analyzeSlidingProfiles(
    usersYearData: Record<string, YearData[]>
): Record<string, SlidingProfile[]> {
    const slidingProfiles: Record<string, SlidingProfile[]> = {};

    Object.keys(usersYearData).forEach(username => {
        slidingProfiles[username] = analyzeSlidingProfile(username, usersYearData[username]);
    });

    return slidingProfiles;
}
