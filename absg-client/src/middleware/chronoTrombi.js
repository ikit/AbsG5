// Sélection des photos du jeu Chrono Trombi.
// Chaque photo d'une partie doit avoir une clé de tri unique (l'année en mode chrono, l'âge en mode âge),
// sinon l'ordre attendu serait ambigu.

const RANDOM_TRIES = 200;

// Titre au format "Prénom Nom - 2015 - 35 ans" : renvoie l'âge, ou null (bébés en "mois", titre inattendu)
export function parseAge(title) {
    const match = (title || '').match(/(\d+)\s*ans\s*$/);
    return match ? parseInt(match[1], 10) : null;
}

function shuffle(list, random) {
    const result = [...list];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}

// Photos utilisables de chaque personne (au moins 3 photos avec un âge lisible)
function candidatesOf(persons, mode) {
    return persons
        .map(person => ({
            name: person.fullname,
            photos: (person.trombis || [])
                .map(trombi => {
                    const age = parseAge(trombi.title);
                    if (age === null) return null;
                    return {
                        year: trombi.year,
                        age,
                        thumb: trombi.thumb,
                        name: person.fullname,
                        sortKey: mode === 'age' ? age : trombi.year
                    };
                })
                .filter(Boolean)
        }))
        .filter(candidate => candidate.photos.length >= 3);
}

// Une photo par clé de tri, prise au hasard parmi les personnes du groupe
function uniquePhotos(group, random) {
    const byKey = new Map();
    for (const photo of shuffle(group.flatMap(c => c.photos), random)) {
        if (!byKey.has(photo.sortKey)) byKey.set(photo.sortKey, photo);
    }
    return Array.from(byKey.values());
}

// Garde des photos espacées d'au moins minYearGap, si cela en laisse assez
function spacePhotos(pool, config) {
    if (config.minYearGap <= 1 || pool.length <= config.photos) return pool;
    const sorted = [...pool].sort((a, b) => a.sortKey - b.sortKey);
    const spaced = [sorted[0]];
    for (const photo of sorted.slice(1)) {
        if (photo.sortKey - spaced[spaced.length - 1].sortKey >= config.minYearGap) spaced.push(photo);
    }
    return spaced.length >= config.photos ? spaced : pool;
}

function pick(pool, config, random) {
    const photos = shuffle(spacePhotos(pool, config), random).slice(0, config.photos);
    return { photos, people: new Set(photos.map(p => p.name)).size };
}

/**
 * Choisit les photos d'une partie.
 * On tire d'abord config.people personnes au hasard, plusieurs fois, jusqu'à réunir assez de clés distinctes.
 * Si aucun tirage n'y arrive (personnes avec peu de photos ou des années qui se recouvrent),
 * on ajoute des personnes une à une plutôt que d'abandonner.
 * @returns {{ photos: object[], people: number } | null} null si toute la base ne suffit pas
 */
export function selectChronoPhotos(persons, config, mode, random = Math.random) {
    const candidates = candidatesOf(persons, mode);
    if (!candidates.length) return null;

    if (candidates.length >= config.people) {
        for (let i = 0; i < RANDOM_TRIES; i++) {
            const pool = uniquePhotos(shuffle(candidates, random).slice(0, config.people), random);
            if (pool.length >= config.photos) return pick(pool, config, random);
        }
    }

    const group = [];
    for (const candidate of shuffle(candidates, random)) {
        group.push(candidate);
        if (group.length < config.people) continue;
        const pool = uniquePhotos(group, random);
        if (pool.length >= config.photos) return pick(pool, config, random);
    }
    return null;
}
