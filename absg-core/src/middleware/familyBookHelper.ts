/**
 * Livre de famille : regroupement des personnes d'une famille en générations et en foyers.
 * Fonctions pures (sans dépendance à TypeORM) pour pouvoir être testées directement.
 */

/** Familles qui ont un livre (valeurs de Person.rootFamily) */
export const FAMILY_BOOK_FAMILIES = ["gueudelot", "guyomard", "guibert"];

/** Données minimales d'une personne pour construire le livre */
export interface FamilyPersonInput {
    id: number;
    firstname?: string | null;
    lastname?: string | null;
    dateOfBirth?: string | null;
    dateOfDeath?: string | null;
    rootFamily?: string | null;
    fatherId?: number | string | null;
    motherId?: number | string | null;
    spouseId?: number | string | null;
}

/** Un foyer : la personne de la lignée, suivie de son conjoint s'il y en a un */
export interface Household<T> {
    members: T[];
}

export interface Generation<T> {
    /** Numéro de la génération, à partir de 1 */
    index: number;
    households: Household<T>[];
}

export interface FamilyBook<T> {
    generations: Generation<T>[];
    /** Les membres de la famille qu'on n'a pas pu rattacher à l'arbre */
    others: Household<T>[];
}

/** Identifiant de personne normalisé (les données contiennent parfois "null" ou "undefined" en texte) */
export function normalizeId(id: unknown): number | null {
    if (id === null || id === undefined || id === "" || id === "null" || id === "undefined") return null;
    const n = Number(id);
    return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * Année d'une date au format "YYYY.MM.DD" (ou "YYYY-MM-DD", ou juste "YYYY")
 * @return l'année, ou null si la date est absente ou illisible
 */
export function yearOf(date: unknown): number | null {
    if (typeof date !== "string") return null;
    const match = date.trim().match(/^(\d{4})/);
    return match ? Number(match[1]) : null;
}

/** Clé de tri d'une date de naissance : "YYYYMMDD", les dates inconnues en dernier */
function birthKey(date: unknown): string {
    if (typeof date !== "string") return "99999999";
    const match = date.trim().match(/^(\d{4})(?:[.\-/](\d{1,2}))?(?:[.\-/](\d{1,2}))?/);
    if (!match) return "99999999";
    return match[1] + (match[2] ?? "99").padStart(2, "0") + (match[3] ?? "99").padStart(2, "0");
}

function compareByBirth(a: FamilyPersonInput, b: FamilyPersonInput) {
    return birthKey(a.dateOfBirth).localeCompare(birthKey(b.dateOfBirth))
        || (a.firstname ?? "").localeCompare(b.firstname ?? "")
        || a.id - b.id;
}

/**
 * Construit le livre d'une famille
 * - génération I : les personnes de la famille sans parent connu dans la famille (hors conjoints
 *   rapportés), chacune avec son conjoint ; à défaut de conjoint déclaré, l'autre parent de ses enfants ;
 * - génération N+1 : les enfants des personnes de la lignée de la génération N, chacun avec son conjoint
 *   (même s'il vient d'une autre famille). Les enfants d'un conjoint rapporté ne sont retenus que s'ils
 *   appartiennent à la famille ;
 * - chaque personne n'apparaît qu'une fois, dans la génération la plus haute où on la rencontre ;
 * - les membres de la famille jamais rencontrés sont rangés dans « others ».
 * L'arbre est construit avec tout le monde, puis on ne garde que les personnes retenues par `include` :
 * un ancêtre écarté sert encore de lien entre les générations. Les foyers et générations vidés disparaissent,
 * et les générations restantes sont renumérotées à partir de 1.
 * @param persons toutes les personnes connues (les conjoints peuvent venir d'autres familles)
 * @param family le nom de la famille (comparé à rootFamily sans tenir compte de la casse)
 * @param include les personnes à afficher (par défaut, toutes)
 */
export function buildFamilyBook<T extends FamilyPersonInput>(
    persons: T[],
    family: string,
    include: (p: T) => boolean = () => true
): FamilyBook<T> {
    const familyKey = (family ?? "").trim().toLowerCase();
    const byId = new Map<number, T>();
    for (const p of persons) {
        const id = normalizeId(p?.id);
        if (id !== null && !byId.has(id)) byId.set(id, p);
    }
    const all = Array.from(byId.values());
    const fatherOf = (p: T) => normalizeId(p.fatherId);
    const motherOf = (p: T) => normalizeId(p.motherId);
    const inFamily = (p: T | undefined) => !!p && (p.rootFamily ?? "").trim().toLowerCase() === familyKey;
    const members = all.filter(inFamily);
    const memberIds = new Set(members.map(p => p.id));

    // Index inverses : enfants de chaque parent, et personnes qui déclarent quelqu'un comme conjoint
    const childrenOf = new Map<number, T[]>();
    const declaredSpouses = new Map<number, T[]>();
    for (const p of all) {
        for (const parentId of [fatherOf(p), motherOf(p)]) {
            if (parentId !== null && parentId !== p.id) {
                childrenOf.set(parentId, [...(childrenOf.get(parentId) ?? []), p]);
            }
        }
        const spouseId = normalizeId(p.spouseId);
        if (spouseId !== null && spouseId !== p.id) {
            declaredSpouses.set(spouseId, [...(declaredSpouses.get(spouseId) ?? []), p]);
        }
    }

    const hasFamilyParent = (p: T) =>
        [fatherOf(p), motherOf(p)].some(id => id !== null && id !== p.id && memberIds.has(id));

    /**
     * Conjoints possibles d'une personne : celui qu'elle déclare, puis ceux qui la déclarent,
     * et à défaut l'autre parent de ses enfants (lien de conjoint souvent absent des données)
     */
    const spouseCandidates = (p: T): T[] => {
        const result: T[] = [];
        const add = (s: T | undefined) => s && s.id !== p.id && !result.includes(s) && result.push(s);
        add(byId.get(normalizeId(p.spouseId) ?? -1));
        (declaredSpouses.get(p.id) ?? []).forEach(add);
        for (const child of childrenOf.get(p.id) ?? []) {
            for (const id of [fatherOf(child), motherOf(child)]) {
                const coParent = id !== null ? byId.get(id) : undefined;
                // Un co-parent qui a déclaré un autre conjoint (remariage) reste avec ce dernier
                const coParentSpouse = coParent ? normalizeId(coParent.spouseId) : null;
                if (coParent && (coParentSpouse === null || coParentSpouse === p.id)) add(coParent);
            }
        }
        return result;
    };

    const placed = new Set<number>();
    /** Personnes « de la lignée » : leurs enfants font partie du livre, quelle que soit leur famille */
    const lineage = new Set<number>();

    const makeHousehold = (p: T): Household<T> => {
        placed.add(p.id);
        lineage.add(p.id);
        const household: Household<T> = { members: [p] };
        const spouse = spouseCandidates(p).find(s => !placed.has(s.id));
        if (spouse) {
            placed.add(spouse.id);
            household.members.push(spouse);
        }
        return household;
    };

    // Génération I : sans parent dans la famille, et pas conjoint rapporté d'une personne qui en a un
    const roots = members
        .filter(p => !hasFamilyParent(p) && !spouseCandidates(p).some(s => inFamily(s) && hasFamilyParent(s)))
        .sort(compareByBirth);

    const generations: Generation<T>[] = [];
    let current: Household<T>[] = [];
    for (const root of roots) {
        if (!placed.has(root.id)) current.push(makeHousehold(root));
    }

    while (current.length > 0) {
        generations.push({ index: generations.length + 1, households: current });

        // Enfants des membres de cette génération
        const children: T[] = [];
        for (const household of current) {
            for (const parent of household.members) {
                for (const child of childrenOf.get(parent.id) ?? []) {
                    if (placed.has(child.id) || children.includes(child)) continue;
                    if (lineage.has(parent.id) || inFamily(child)) children.push(child);
                }
            }
        }
        children.sort(compareByBirth);
        current = [];
        for (const child of children) {
            if (!placed.has(child.id)) current.push(makeHousehold(child));
        }
    }

    // Membres de la famille qu'on n'a pas pu rattacher
    const others: Household<T>[] = [];
    for (const p of [...members].sort(compareByBirth)) {
        if (!placed.has(p.id)) others.push(makeHousehold(p));
    }

    const keep = (households: Household<T>[]) => households
        .map(h => ({ members: h.members.filter(include) }))
        .filter(h => h.members.length > 0);
    return {
        generations: generations
            .map(g => keep(g.households))
            .filter(households => households.length > 0)
            .map((households, i) => ({ index: i + 1, households })),
        others: keep(others)
    };
}

/**
 * Indique si une personne a quitté la famille : son compte est désactivé alors qu'elle n'est pas décédée
 * (séparation, divorce). Elle n'apparaît plus dans le livre, même si elle reste le parent d'un membre.
 * @param p la personne, avec l'état de son compte (isActive) et sa date de décès
 */
export function hasLeftFamily(p: { isActive?: boolean | null; dateOfDeath?: string | null }): boolean {
    return p.isActive === false && !yearOf(p.dateOfDeath);
}

/** Titre d'honneur attribué exceptionnellement, à la place d'un titre gagné par les badges */
export interface HonoraryTitle {
    title: string;
    icon: string;
    color: string;
}

/**
 * Titres posthumes, par identifiant d'utilisateur : ils remplacent le titre gagné par les badges
 * (ou en tiennent lieu pour ceux qui n'ont jamais pu en gagner).
 */
export const HONORARY_TITLES: Record<number, HonoraryTitle> = {
    3: { title: "Le Chouknouf", icon: "fa-solid fa-crown", color: "#e2c06b" }, // Frédo
    14: { title: "La Patachnée", icon: "fa-solid fa-crown", color: "#e2c06b" } // Jo
};

/**
 * Titre d'honneur d'un utilisateur, s'il en a un
 * @param userId l'identifiant de l'utilisateur
 */
export function honoraryTitleOf(userId: unknown): HonoraryTitle | null {
    const id = normalizeId(userId);
    return id !== null ? HONORARY_TITLES[id] ?? null : null;
}
