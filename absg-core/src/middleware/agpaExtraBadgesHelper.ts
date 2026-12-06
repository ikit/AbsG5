/**
 * Badges complémentaires : comportements étonnants, petits participants, titres, âge, famille, fidélité.
 * Ils s'ajoutent aux badges historiques (cf. agpaVoteProfilesHelper) et passent par le même tri
 * (cf. agpaBadgeSelectionHelper). Les seuils sont relatifs à l'édition.
 */
import type { EditionContext, UserData, VoteData } from "./agpaVoteProfilesHelper";

export interface PhotoData {
    id: string;
    userId: string;
    categoryId: number;
    title: string;
    votesTitle: number;
    /** Classement général de la photo (1 = meilleure) */
    rank?: number;
    /** Récompense de la photo dans sa catégorie */
    award?: string;
}

export interface AwardData {
    year: number;
    userId: string;
    categoryId: number;
    award: string;
}

/** Données de l'édition nécessaires aux badges complémentaires */
export interface EditionExtras {
    year: number;
    /** Photos de l'édition */
    photos: PhotoData[];
    /** Années où chaque utilisateur a soumis des photos (depuis 2006, jusqu'à l'édition incluse) */
    participationYears: Record<string, number[]>;
    /** Récompenses des catégories (bronze à diamant), toutes années jusqu'à l'édition incluse */
    awards: AwardData[];
}

export interface ExtraBadge {
    badge: string;
    score?: number;
}

export const EXTRA_BADGES: Record<string, { icon: string; description: string; color: string }> = {
    // Votants
    'Le Spectateur': { icon: 'fas fa-eye', description: 'Je ne participe pas, mais je soutiens !', color: '#78909c' },
    'Le Pressé': { icon: 'fas fa-stopwatch', description: 'Deux catégories, et au lit', color: '#8d6e63' },
    'L\'Exigeant': { icon: 'fas fa-gavel', description: 'Les 2 points, ça se mérite', color: '#5d4037' },
    'Le Curieux': { icon: 'fas fa-search', description: 'Un petit point pour tout le monde', color: '#26a69a' },
    'Le Visionnaire': { icon: 'fas fa-binoculars', description: 'Je savais qui allait gagner', color: '#7e57c2' },
    'L\'Iconoclaste': { icon: 'fas fa-random', description: 'J\'aime ce que les autres n\'aiment pas', color: '#ef6c00' },
    'Le Défricheur': { icon: 'fas fa-seedling', description: 'J\'ai vu ce que personne n\'a vu', color: '#66bb6a' },
    'L\'Arbitre': { icon: 'fas fa-balance-scale-left', description: 'Mon vote a fait la médaille', color: '#3949ab' },
    'L\'Obstiné': { icon: 'fas fa-redo', description: 'Mes 2 points vont toujours au même endroit', color: '#6d4c41' },
    'L\'Impartial': { icon: 'fas fa-hand-paper', description: 'Même mon conjoint n\'a pas eu de points', color: '#455a64' },
    'Le Traître': { icon: 'fas fa-mask', description: 'Ma famille ? Connais pas', color: '#b71c1c' },
    // Photographes
    'Le Discret': { icon: 'fas fa-user-secret', description: 'Peu de photos, mais remarquées', color: '#90a4ae' },
    'L\'Efficace': { icon: 'fas fa-bolt', description: 'Peu de photos, beaucoup de points', color: '#fbc02d' },
    'Le Spécialiste': { icon: 'fas fa-crosshairs', description: 'Une seule catégorie, la mienne', color: '#00897b' },
    'La Pépite': { icon: 'fas fa-gem', description: 'Rare mais précieux', color: '#00acc1' },
    'Le Courageux': { icon: 'fas fa-shield-alt', description: 'L\'important, c\'est de participer', color: '#8e24aa' },
    'Le Poète': { icon: 'fas fa-feather-alt', description: 'Le roi des titres', color: '#d81b60' },
    'Le Conteur': { icon: 'fas fa-book-open', description: 'Un titre vaut mille photos', color: '#c2185b' },
    'Le Laconique': { icon: 'fas fa-comment-slash', description: 'Un titre, un mot', color: '#757575' },
    'Le Surdoué': { icon: 'fas fa-child', description: 'Jeune et déjà au sommet', color: '#43a047' },
    'Le Sage': { icon: 'fas fa-hat-wizard', description: 'L\'expérience parle', color: '#6a1b9a' },
    'L\'Héritier': { icon: 'fas fa-baby-carriage', description: 'L\'élève a dépassé le maître', color: '#f57c00' },
    'Le Bizut': { icon: 'fas fa-user-plus', description: 'Bienvenue aux AGPA !', color: '#29b6f6' },
    'Le Prodigue': { icon: 'fas fa-undo', description: 'Le retour tant attendu', color: '#5c6bc0' },
    'Le Semi-Marathonien': { icon: 'fas fa-running', description: '21 éditions sans en rater une', color: '#ff7043' },
    'Le Marathonien': { icon: 'fas fa-medal', description: '42 éditions sans en rater une', color: '#ffd700' },
    'Le Dauphin': { icon: 'fas fa-fish', description: 'Toujours l\'argent, jamais l\'or', color: '#b0bec5' },
    'L\'Éclectique': { icon: 'fas fa-palette', description: 'Récompensé partout', color: '#ab47bc' },
    // Combos
    'Le Complice': { icon: 'fas fa-user-friends', description: 'Tu me votes, je te vote', color: '#ec407a' },
    'L\'Inséparable': { icon: 'fas fa-link', description: 'Un couple de talent', color: '#e91e63' },
    'Le Patriarche': { icon: 'fas fa-tree', description: 'Trois générations sous mon aile', color: '#795548' }
};

/** Badges d'accomplissement : tous ceux qui les remplissent les reçoivent (pas de quota) */
export const UNLIMITED_BADGES = ['Le Semi-Marathonien', 'Le Marathonien'];

const PODIUM = ['bronze', 'sylver', 'gold', 'diamond'];

export function median(values: number[]) {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Vrai si value fait partie de la fraction des meilleures valeurs (au moins la meilleure) */
export function isTop(value: number, sortedDesc: number[], fraction: number) {
    if (sortedDesc.length === 0) return false;
    const idx = Math.max(1, Math.ceil(sortedDesc.length * fraction)) - 1;
    return value >= sortedDesc[idx];
}

const desc = (values: number[]) => [...values].sort((a, b) => b - a);
const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);

export interface ExtrasContext {
    year: number;
    ctx: EditionContext;
    users: Record<string, UserData>;
    photoCountByUser: Record<string, number>;
    photosByUser: Record<string, PhotoData[]>;
    photoPoints: Record<string, number>;
    photoVoters: Record<string, Set<string>>;
    votesByVoter: Record<string, VoteData[]>;
    given: Record<string, number>;
    received: Record<string, number>;
    pointsFromTo: Record<string, Record<string, number>>;
    parentsOf: Record<string, string[]>;
    podiumPhotos: Set<string>;
    /** Avance en points d'une photo médaillée sur la photo suivante de sa catégorie */
    photoMargin: Record<string, number>;
    categoryCount: number;
    totalPhotos: number;
    medianVotesCount: number;
    recipientsCounts: number[];
    avgPerPhoto: number[];
    titleVotes: number[];
    titleRank: Record<string, number>;
    titledCount: number;
    /** Popularité moyenne (pondérée) des photos pour lesquelles chacun a voté, en négatif et triée */
    unpopularity: number[];
    popularityOf: Record<string, number>;
    bestMinor?: string;
    bestSenior?: string;
    participationYears: Record<string, Set<number>>;
    awards: AwardData[];
}

export function buildExtrasContext(
    votes: VoteData[],
    users: Record<string, UserData>,
    photoCountByUser: Record<string, number>,
    ctx: EditionContext,
    extras?: EditionExtras
): ExtrasContext {
    const photos = extras?.photos ?? [];
    const photosByUser: Record<string, PhotoData[]> = {};
    photos.forEach(p => (photosByUser[p.userId] ??= []).push(p));

    const photoPoints: Record<string, number> = {};
    const photoVoters: Record<string, Set<string>> = {};
    const votesByVoter: Record<string, VoteData[]> = {};
    const given: Record<string, number> = {};
    const received: Record<string, number> = {};
    const pointsFromTo: Record<string, Record<string, number>> = {};
    for (const v of votes) {
        (votesByVoter[v.from] ??= []).push(v);
        given[v.from] = (given[v.from] || 0) + v.weight;
        received[v.to] = (received[v.to] || 0) + v.weight;
        (pointsFromTo[v.from] ??= {})[v.to] = (pointsFromTo[v.from][v.to] || 0) + v.weight;
        if (v.photoId) {
            photoPoints[v.photoId] = (photoPoints[v.photoId] || 0) + v.weight;
            (photoVoters[v.photoId] ??= new Set()).add(v.from);
        }
    }

    const parentsOf: Record<string, string[]> = {};
    Object.entries(users).forEach(([id, u]) => (u.children ?? []).forEach(c => (parentsOf[c] ??= []).push(id)));

    // Podium et avance de chaque photo médaillée sur la suivante (en points bruts) dans sa catégorie
    const podiumPhotos = new Set(photos.filter(p => PODIUM.includes(p.award)).map(p => p.id));
    const photoMargin: Record<string, number> = {};
    const byCategory: Record<number, PhotoData[]> = {};
    photos.forEach(p => (byCategory[p.categoryId] ??= []).push(p));
    Object.values(byCategory).forEach(list => {
        const sorted = [...list].sort((a, b) => (photoPoints[b.id] || 0) - (photoPoints[a.id] || 0));
        sorted.forEach((p, i) => {
            if (podiumPhotos.has(p.id) && sorted[i + 1]) {
                photoMargin[p.id] = (photoPoints[p.id] || 0) - (photoPoints[sorted[i + 1].id] || 0);
            }
        });
    });

    const titled = photos.filter(p => p.votesTitle > 0).sort((a, b) => b.votesTitle - a.votesTitle);
    const titleRank: Record<string, number> = {};
    titled.forEach((p, i) => (titleRank[p.id] = i + 1));

    const popularityOf: Record<string, number> = {};
    Object.entries(votesByVoter).forEach(([u, list]) => {
        const withPhoto = list.filter(v => v.photoId);
        const weights = sum(withPhoto.map(v => v.weight));
        if (weights > 0) {
            popularityOf[u] = sum(withPhoto.map(v => v.weight * (photoPoints[v.photoId] || 0))) / weights;
        }
    });

    const photographers = Object.keys(photoCountByUser).filter(u => photoCountByUser[u] > 0 && users[u]);
    const bestBy = (filter: (u: UserData) => boolean) => photographers
        .filter(u => filter(users[u]) && (received[u] || 0) > 0)
        .sort((a, b) => (received[b] || 0) - (received[a] || 0))[0];

    const participationYears: Record<string, Set<number>> = {};
    Object.entries(extras?.participationYears ?? {}).forEach(([u, years]) => (participationYears[u] = new Set(years)));

    return {
        year: extras?.year,
        ctx,
        users,
        photoCountByUser,
        photosByUser,
        photoPoints,
        photoVoters,
        votesByVoter,
        given,
        received,
        pointsFromTo,
        parentsOf,
        podiumPhotos,
        photoMargin,
        categoryCount: Object.keys(byCategory).length,
        totalPhotos: photos.length,
        medianVotesCount: median(Object.values(votesByVoter).map(l => l.length)),
        recipientsCounts: desc(Object.values(pointsFromTo).map(r => Object.keys(r).length)),
        avgPerPhoto: desc(photographers.map(u => (received[u] || 0) / photoCountByUser[u])),
        titleVotes: desc(Object.values(photosByUser).map(l => sum(l.map(p => p.votesTitle || 0))).filter(v => v > 0)),
        titleRank,
        titledCount: titled.length,
        unpopularity: desc(Object.values(popularityOf).map(v => -v)),
        popularityOf,
        bestMinor: bestBy(u => u.age !== undefined && u.age < 18),
        bestSenior: bestBy(u => u.age !== undefined && u.age >= 60),
        participationYears,
        awards: extras?.awards ?? []
    };
}

/** Badges complémentaires de votant */
export function voterExtras(u: string, X: ExtrasContext): ExtraBadge[] {
    const mine = X.votesByVoter[u] ?? [];
    if (mine.length === 0) return [];
    const user = X.users[u];
    const result: ExtraBadge[] = [];
    const twos = mine.filter(v => v.weight === 2);

    if (!X.photoCountByUser[u]) {
        result.push({ badge: 'Le Spectateur' });
    }
    if (new Set(mine.map(v => v.categoryId)).size <= 2 && X.categoryCount >= 4) {
        result.push({ badge: 'Le Pressé' });
    }
    if (twos.length / mine.length <= 0.1 && mine.length >= X.medianVotesCount) {
        result.push({ badge: 'L\'Exigeant' });
    }
    const recipients = Object.keys(X.pointsFromTo[u] ?? {}).length;
    if (isTop(recipients, X.recipientsCounts, 0.25) && (X.given[u] || 0) <= X.ctx.medianGiven) {
        result.push({ badge: 'Le Curieux' });
    }
    const twosWithPhoto = twos.filter(v => v.photoId);
    if (twosWithPhoto.length >= 3) {
        const share = twosWithPhoto.filter(v => X.podiumPhotos.has(v.photoId)).length / twosWithPhoto.length;
        if (share >= 0.5) {
            result.push({ badge: 'Le Visionnaire', score: share });
        }
    }
    if (X.popularityOf[u] !== undefined && isTop(-X.popularityOf[u], X.unpopularity, 0.1)) {
        result.push({ badge: 'L\'Iconoclaste', score: -X.popularityOf[u] });
    }
    if (mine.some(v => v.photoId && X.photoVoters[v.photoId]?.size === 1)) {
        result.push({ badge: 'Le Défricheur' });
    }
    if (mine.some(v => v.photoId && X.photoMargin[v.photoId] !== undefined && v.weight > X.photoMargin[v.photoId])) {
        result.push({ badge: 'L\'Arbitre' });
    }
    // Au moins 40 % des votes à 2 points dans une même catégorie (en moyenne ≈ 12 % sur 8 catégories)
    if (twos.length >= 4) {
        const byCategory: Record<number, number> = {};
        twos.forEach(v => (byCategory[v.categoryId] = (byCategory[v.categoryId] || 0) + 1));
        if (Math.max(...Object.values(byCategory)) >= 0.4 * twos.length) {
            result.push({ badge: 'L\'Obstiné' });
        }
    }
    // Donne à son conjoint moins de la moitié des points par photo qu'il donne en moyenne
    const spouse = user?.spouse;
    if (spouse && X.photoCountByUser[spouse] && X.totalPhotos > 0) {
        const perSpousePhoto = (X.pointsFromTo[u]?.[spouse] || 0) / X.photoCountByUser[spouse];
        const perPhoto = (X.given[u] || 0) / (X.totalPhotos - (X.photoCountByUser[u] || 0));
        if (perSpousePhoto < 0.5 * perPhoto) {
            result.push({ badge: 'L\'Impartial' });
        }
    }
    if (user) {
        const byFamily: Record<string, number> = {};
        mine.forEach(v => {
            const family = X.users[v.to]?.rootFamily || 'autre';
            byFamily[family] = (byFamily[family] || 0) + v.weight;
        });
        const own = byFamily[user.rootFamily] || 0;
        const others = Object.entries(byFamily).filter(([f]) => f !== user.rootFamily).map(([, p]) => p);
        const familyHasPhotographers = Object.keys(X.photoCountByUser)
            .some(id => id !== u && X.users[id]?.rootFamily === user.rootFamily);
        if (familyHasPhotographers && others.length > 0 && Math.max(...others) > own) {
            result.push({ badge: 'Le Traître' });
        }
    }
    return result;
}

function consecutiveYears(years: Set<number>, upTo: number) {
    let count = 0;
    while (years.has(upTo - count)) count++;
    return count;
}

/** Badges complémentaires de photographe */
export function photographerExtras(u: string, X: ExtrasContext): ExtraBadge[] {
    const count = X.photoCountByUser[u] || 0;
    if (count === 0) return [];
    const received = X.received[u] || 0;
    const photos = X.photosByUser[u] ?? [];
    const result: ExtraBadge[] = [];

    if (count <= 2 && received > 0) {
        result.push({ badge: 'Le Discret' });
    }
    const avg = received / count;
    if (count <= 4 && isTop(avg, X.avgPerPhoto, 0.25)) {
        result.push({ badge: 'L\'Efficace', score: avg });
    }
    if (photos.length > 0 && new Set(photos.map(p => p.categoryId)).size === 1 && X.categoryCount >= 2) {
        result.push({ badge: 'Le Spécialiste' });
    }
    if (count <= 4 && photos.some(p => p.rank && p.rank <= 0.25 * X.totalPhotos)) {
        result.push({ badge: 'La Pépite' });
    }
    const titleVotes = sum(photos.map(p => p.votesTitle || 0));
    if (titleVotes > 0 && isTop(titleVotes, X.titleVotes, 0.1)) {
        result.push({ badge: 'Le Poète', score: titleVotes });
    }
    if (photos.some(p => X.titleRank[p.id] && X.titleRank[p.id] <= 0.25 * X.titledCount && p.rank > 0.5 * X.totalPhotos)) {
        result.push({ badge: 'Le Conteur' });
    }
    const oneWord = photos.filter(p => p.title?.trim() && !/\s/.test(p.title.trim())).length;
    if (photos.length >= 2 && oneWord >= photos.length / 2) {
        result.push({ badge: 'Le Laconique' });
    }
    if (u === X.bestMinor) {
        result.push({ badge: 'Le Surdoué' });
    }
    if (u === X.bestSenior) {
        result.push({ badge: 'Le Sage' });
    }
    const parents = (X.parentsOf[u] ?? []).filter(p => X.photoCountByUser[p]);
    if (parents.length > 0 && parents.every(p => received > (X.received[p] || 0))) {
        result.push({ badge: 'L\'Héritier' });
    }

    // Fidélité, à partir de l'historique de participation
    const years = X.participationYears[u];
    if (years && X.year) {
        const previous = [...years].filter(y => y < X.year);
        if (previous.length === 0) {
            result.push({ badge: 'Le Bizut' });
        } else if (!years.has(X.year - 1) && !years.has(X.year - 2)) {
            result.push({ badge: 'Le Prodigue' });
        }
        const streak = consecutiveYears(years, X.year);
        if (streak >= 42) {
            result.push({ badge: 'Le Marathonien', score: streak });
        } else if (streak >= 21) {
            result.push({ badge: 'Le Semi-Marathonien', score: streak });
        }
    }

    // Palmarès de carrière
    const mine = X.awards.filter(a => a.userId === u);
    const thisYear = mine.filter(a => a.year === X.year);
    const isGold = (a: AwardData) => a.award === 'gold' || a.award === 'diamond';
    if (thisYear.filter(a => a.award === 'sylver').length >= 2 && !thisYear.some(isGold)) {
        result.push({ badge: 'Le Dauphin' });
    }
    if (thisYear.length > 0 && new Set(mine.map(a => a.categoryId)).size >= 6) {
        result.push({ badge: 'L\'Éclectique' });
    }

    // Badge de repli : moins de points que la médiane
    if (received < X.ctx.medianReceived) {
        result.push({ badge: 'Le Courageux' });
    }
    return result;
}

/** Badge de couple (cf. coupleBadges) */
export const COUPLE_BADGE = 'L\'Inséparable';

/** Badge de la paire de complices */
export const ACCOMPLICE_BADGE = 'Le Complice';

/**
 * Badges de lien : ils récompensent une relation (couple, paire de complices, grands-parents).
 * Ils sont attribués à tout le groupe (les deux conjoints, les deux complices, le couple de grands-parents)
 * ou à personne : jamais à l'un sans l'autre (cf. linkGroups).
 */
export const LINK_BADGES = [COUPLE_BADGE, 'Le Couple Parfait', ACCOMPLICE_BADGE, 'Le Patriarche'];

/** La personne à qui `id` a donné le plus de points dans l'édition */
export function favoriteOf(id: string, X: ExtrasContext): string | undefined {
    const entries = Object.entries(X.pointsFromTo[id] ?? {});
    return entries.length ? entries.sort((a, b) => b[1] - a[1])[0][0] : undefined;
}

/**
 * Groupes des badges de lien : les personnes qui y ont droit, réunies par leur relation
 * (complices l'un de l'autre pour Le Complice, conjoints, même déclarés d'un seul côté, pour les autres).
 * Une personne sans partenaire éligible forme un groupe à elle seule (ex : grand-parent veuf).
 * @param eligible pour chaque badge de lien, les personnes qui y ont droit
 */
export function linkGroups(eligible: Record<string, string[]>, X: ExtrasContext): Array<{ badge: string; members: string[] }> {
    const groups: Array<{ badge: string; members: string[] }> = [];
    for (const [badge, people] of Object.entries(eligible)) {
        const related = (a: string, b: string) => badge === ACCOMPLICE_BADGE
            ? favoriteOf(a, X) === b && favoriteOf(b, X) === a
            : X.users[a]?.spouse === b || X.users[b]?.spouse === a;
        const placed = new Set<string>();
        for (const u of [...new Set(people)].sort()) {
            if (placed.has(u)) continue;
            const members = [u];
            placed.add(u);
            // Parcours des relations, pour réunir tout le groupe
            for (let i = 0; i < members.length; i++) {
                for (const v of people) {
                    if (!placed.has(v) && related(members[i], v)) {
                        members.push(v);
                        placed.add(v);
                    }
                }
            }
            groups.push({ badge, members: members.sort() });
        }
    }
    return groups;
}

/**
 * Couples de talent de l'édition : les deux conjoints ont envoyé des photos et reçu chacun au moins
 * le nombre médian de points.
 * @return les identifiants des personnes concernées (toujours par paires)
 */
export function coupleBadges(X: ExtrasContext): Set<string> {
    const result = new Set<string>();
    const talented = (id: string) => !!X.photoCountByUser[id] && (X.received[id] || 0) >= X.ctx.medianReceived;
    for (const u of Object.keys(X.users)) {
        const spouse = X.users[u]?.spouse;
        if (spouse && spouse !== u && X.users[spouse] && talented(u) && talented(spouse)) {
            result.add(u);
            result.add(spouse);
        }
    }
    return result;
}

/** Badges complémentaires combinant vote et photos, ou la famille */
export function comboExtras(u: string, X: ExtrasContext): ExtraBadge[] {
    const user = X.users[u];
    const result: ExtraBadge[] = [];
    const fav = favoriteOf(u, X);
    if (fav && fav !== u && favoriteOf(fav, X) === u) {
        result.push({ badge: ACCOMPLICE_BADGE });
    }
    const participatingChildren = (user?.children ?? []).filter(c => X.users[c]);
    if (participatingChildren.some(c => (X.users[c].children ?? []).some(g => X.users[g]))) {
        result.push({ badge: 'Le Patriarche' });
    }
    return result;
}
