/**
 * Attribution des badges d'une édition.
 * On part de tous les badges auxquels chacun a droit, puis on les trie pour que chacun en garde
 * quelques-uns, les plus remarquables, et que les badges varient d'une personne et d'une année à l'autre.
 * Fonctions pures (sans accès à la base) pour pouvoir être testées directement.
 */

export type BadgeKind = "voter" | "photographer" | "combo";
export type BadgeTimingKind = "direct" | "progressive";

/** Un badge auquel une personne a droit dans l'édition */
export interface BadgeCandidate {
    badge: string;
    type: BadgeKind;
    timing: BadgeTimingKind;
    /** Départage entre candidats d'un même badge (le plus élevé l'emporte) */
    score?: number;
    icon?: string;
    description?: string;
    color?: string;
    stats?: unknown;
}

/** Un badge attribué lors d'une édition précédente */
export interface HistoryEntry {
    userId: string;
    year: number;
    badge: string;
    /** Famille de la personne (rootFamily), pour la règle « premier de sa famille » */
    family?: string | null;
}

/** Un groupe de personnes qui reçoivent un badge de lien ensemble, ou pas du tout */
export interface LinkGroup {
    badge: string;
    members: string[];
}

export interface SelectedBadge extends BadgeCandidate {
    /** Score qui a fait retenir le badge : sert aussi à choisir le titre de la personne */
    selectionScore: number;
}

/** Nombre de badges par personne et par édition : au moins MIN quand on y a droit, au plus MAX */
export const BADGES_PER_EDITION = { min: 3, max: 5 };

/** Badges exceptionnels : une seule personne par édition, celle qui a le meilleur score */
export const EXCEPTIONAL_BADGES = ["Le Phénomène", "La Star", "Le Phénomène Total", "La Superstar", "Le Poète"];

/** Points de chaque règle d'attribution (les bonus se cumulent) */
export const SELECTION_RULES = {
    /** Personne n'a encore obtenu ce badge dans tout le concours */
    firstEver: 100,
    /** Personne de sa famille ne l'a encore obtenu */
    firstInFamily: 40,
    /** La personne ne l'a encore jamais obtenu */
    firstForPerson: 30,
    /** Badge rare dans l'historique : jusqu'à ce bonus, nul s'il est donné en moyenne `rarityCeiling` fois par édition */
    rarity: 30,
    rarityCeiling: 3,
    /** Badge combo, de lien ou sur 3 éditions : une configuration complexe à réunir */
    complex: 15,
    /** Badge exceptionnel */
    exceptional: 50,
    /** Peu de personnes y ont droit dans l'édition (au plus `fewCandidatesMax`) */
    fewCandidates: 10,
    fewCandidatesMax: 2,
    /** Déjà obtenu l'an dernier, il y a deux ans */
    lastYear: -20,
    twoYearsAgo: -10,
    /** Par personne qui a déjà reçu ce badge dans l'édition (variété) */
    alreadyGivenInEdition: -15,
    /** La personne a déjà un badge du même type dans l'édition (panaché) */
    sameTypeForPerson: -10,
    /** Score minimal du 4e et du 5e badge d'une personne, une fois la variété prise en compte */
    notable: 0
};

/** Règles d'attribution qui ne dépendent pas de ce qui a déjà été attribué dans l'édition */
function makeStaticScore(history: HistoryEntry[], families: Record<string, string | null | undefined>, year: number, candidates: Record<string, BadgeCandidate[]>) {
    const prior = history.filter(h => h.year < year);
    const editions = Math.max(1, new Set(prior.map(h => h.year)).size);
    const timesGiven: Record<string, number> = {};
    const familyHas = new Set<string>();
    const personHas = new Set<string>();
    const personYear = new Set<string>();
    for (const h of prior) {
        timesGiven[h.badge] = (timesGiven[h.badge] || 0) + 1;
        if (h.family) familyHas.add(`${h.family.toLowerCase()}|${h.badge}`);
        personHas.add(`${h.userId}|${h.badge}`);
        personYear.add(`${h.userId}|${h.badge}|${h.year}`);
    }
    const eligible: Record<string, number> = {};
    for (const list of Object.values(candidates)) {
        for (const c of list) eligible[c.badge] = (eligible[c.badge] || 0) + 1;
    }

    const R = SELECTION_RULES;
    return (userId: string, c: BadgeCandidate, isLink: boolean) => {
        let score = 0;
        const family = (families[userId] ?? "").toLowerCase();
        const firstEver = !timesGiven[c.badge];
        const firstInFamily = !!family && !familyHas.has(`${family}|${c.badge}`);
        if (firstEver) score += R.firstEver;
        if (firstInFamily) score += R.firstInFamily;
        if (!personHas.has(`${userId}|${c.badge}`)) score += R.firstForPerson;
        score += R.rarity * Math.max(0, 1 - (timesGiven[c.badge] || 0) / editions / R.rarityCeiling);
        if (c.type === "combo" || c.timing === "progressive" || isLink) score += R.complex;
        if (EXCEPTIONAL_BADGES.includes(c.badge)) score += R.exceptional;
        if ((eligible[c.badge] || 0) <= R.fewCandidatesMax) score += R.fewCandidates;
        if (personYear.has(`${userId}|${c.badge}|${year - 1}`)) score += R.lastYear;
        if (personYear.has(`${userId}|${c.badge}|${year - 2}`)) score += R.twoYearsAgo;
        return { score: Math.round(score * 10) / 10, firstEver, firstInFamily, family };
    };
}

type StaticScore = ReturnType<ReturnType<typeof makeStaticScore>>;

/** Une attribution possible : un badge pour une personne, ou un badge de lien pour tout un groupe */
interface Option {
    badge: string;
    members: string[];
    candidates: BadgeCandidate[];
    base: StaticScore[];
    /** Score propre du candidat, pour départager */
    tie: number;
}

/**
 * Attribue les badges d'une édition
 * - chacun reçoit ses meilleurs badges : au moins BADGES_PER_EDITION.min s'il y a droit, jusqu'à
 *   BADGES_PER_EDITION.max si les suivants restent remarquables, variété comprise (score ≥ SELECTION_RULES.notable) ;
 * - le score suit SELECTION_RULES : premières fois (concours, famille, personne), rareté, complexité,
 *   pas le même badge que les années précédentes, variété dans l'édition et pour la personne ;
 * - un badge exceptionnel ne va qu'au meilleur candidat ;
 * - un badge de lien va à tout son groupe ou à personne.
 * Le résultat est déterministe.
 * @param candidates badges auxquels chacun a droit dans l'édition (par identifiant d'utilisateur)
 * @param history badges attribués lors des éditions précédentes
 * @param families famille de chaque participant
 * @param year l'édition
 * @param linkGroups groupes des badges de lien (les badges de lien absents des groupes ne sont pas attribués)
 */
export function selectEditionBadges(
    candidates: Record<string, BadgeCandidate[]>,
    history: HistoryEntry[],
    families: Record<string, string | null | undefined>,
    year: number,
    linkGroups: LinkGroup[] = []
): Record<string, SelectedBadge[]> {
    const R = SELECTION_RULES;
    const staticScore = makeStaticScore(history, families, year, candidates);
    const linkBadges = new Set(linkGroups.map(g => g.badge));

    // Badges exceptionnels : seul le meilleur candidat reste en lice
    const bestExceptional: Record<string, string> = {};
    for (const [userId, list] of Object.entries(candidates)) {
        for (const c of list) {
            if (!EXCEPTIONAL_BADGES.includes(c.badge)) continue;
            const best = bestExceptional[c.badge];
            const bestScore = best ? candidates[best].find(b => b.badge === c.badge)?.score ?? 0 : -Infinity;
            if (!best || (c.score ?? 0) > bestScore || ((c.score ?? 0) === bestScore && userId < best)) {
                bestExceptional[c.badge] = userId;
            }
        }
    }

    // Les options : un badge pour une personne, ou un badge de lien pour son groupe
    const options: Option[] = [];
    for (const [userId, list] of Object.entries(candidates)) {
        const seen = new Set<string>();
        for (const c of list) {
            if (seen.has(c.badge) || linkBadges.has(c.badge)) continue;
            if (EXCEPTIONAL_BADGES.includes(c.badge) && bestExceptional[c.badge] !== userId) continue;
            seen.add(c.badge);
            options.push({ badge: c.badge, members: [userId], candidates: [c], base: [staticScore(userId, c, false)], tie: c.score ?? 0 });
        }
    }
    for (const group of linkGroups) {
        const members = [...new Set(group.members)].filter(u => candidates[u]?.some(c => c.badge === group.badge)).sort();
        if (members.length === 0) continue;
        const list = members.map(u => candidates[u].find(c => c.badge === group.badge));
        options.push({
            badge: group.badge,
            members,
            candidates: list,
            base: members.map((u, i) => staticScore(u, list[i], true)),
            tie: Math.max(...list.map(c => c.score ?? 0))
        });
    }

    const result: Record<string, SelectedBadge[]> = {};
    Object.keys(candidates).forEach(u => (result[u] = []));
    const givenInEdition: Record<string, number> = {};
    const givenToFamily = new Set<string>();

    // Score propre d'un badge pour une personne : « premier du concours » et « premier de sa famille »
    // ne valent plus dès que le badge a été attribué dans l'édition (à quelqu'un, à sa famille)
    const ownScore = (o: Option, i: number) => {
        const b = o.base[i];
        return b.score
            - (b.firstEver && givenInEdition[o.badge] ? R.firstEver : 0)
            - (b.firstInFamily && b.family && givenToFamily.has(`${b.family}|${o.badge}`) ? R.firstInFamily : 0);
    };
    // Score actuel d'une option pour chacun de ses membres : son score propre, et la variété
    const currentScore = (o: Option, i: number) => {
        const u = o.members[i];
        const sameType = result[u].some(b => b.type === o.candidates[i].type);
        return ownScore(o, i) + R.alreadyGivenInEdition * (givenInEdition[o.badge] || 0) + (sameType ? R.sameTypeForPerson : 0);
    };
    const optionScore = (o: Option) => o.members.reduce((s, _, i) => s + currentScore(o, i), 0) / o.members.length;
    // Une option est possible si chaque membre a encore de la place, et si le badge reste remarquable,
    // variété comprise, pour ceux qui ont déjà leur minimum
    const isPossible = (o: Option) => o.members.every((u, i) =>
        result[u].length < BADGES_PER_EDITION.max
        && (result[u].length < BADGES_PER_EDITION.min || currentScore(o, i) >= R.notable));

    let remaining = options;
    while (remaining.length > 0) {
        remaining = remaining.filter(isPossible);
        if (remaining.length === 0) break;
        let best = remaining[0];
        let bestScore = optionScore(best);
        for (const o of remaining.slice(1)) {
            const score = optionScore(o);
            if (score > bestScore
                || (score === bestScore && (o.tie > best.tie
                    || (o.tie === best.tie && (o.members[0] + o.badge).localeCompare(best.members[0] + best.badge) < 0)))) {
                best = o;
                bestScore = score;
            }
        }
        best.members.forEach((u, i) => {
            const { score: _score, ...badge } = best.candidates[i];
            result[u].push({ ...badge, selectionScore: Math.round(currentScore(best, i) * 10) / 10 });
        });
        givenInEdition[best.badge] = (givenInEdition[best.badge] || 0) + best.members.length;
        best.base.forEach(b => b.family && givenToFamily.add(`${b.family}|${best.badge}`));
        remaining = remaining.filter(o => o !== best);
    }

    // Du plus remarquable au moins remarquable
    Object.values(result).forEach(list => list.sort((a, b) => b.selectionScore - a.selectionScore || a.badge.localeCompare(b.badge)));
    return result;
}
