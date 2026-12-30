// Mise en cache des médias de la cérémonie (photos, avatars, coupes, musiques) dans le Cache Storage
// du navigateur, pour qu'aucun chargement réseau n'ait lieu pendant la cérémonie.

const CACHE_PREFIX = "agpa-ceremony-";
export const CONCURRENCY = 6;
// Pendant la visio, à qui il faut laisser du débit
export const GENTLE_CONCURRENCY = 2;
const RETRIES = 2;

export const cacheName = year => `${CACHE_PREFIX}${year}`;

const hasCacheStorage = () => typeof window !== "undefined" && "caches" in window;

// Télécharge une url ; renvoie la réponse (ok ou erreur HTTP), ou lève une erreur réseau après plusieurs tentatives
async function fetchWithRetry(url, signal) {
    let lastError;
    for (let attempt = 0; attempt <= RETRIES; attempt++) {
        try {
            const response = await fetch(url, { signal });
            if (response.status < 500) {
                return response;
            }
            // Erreur serveur : on retente
            lastError = new Error(`HTTP ${response.status}`);
        } catch (err) {
            lastError = err;
        }
        // Abandon demandé : inutile d'insister
        if (signal?.aborted) {
            break;
        }
        await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
    }
    throw lastError;
}

/**
 * Met en cache les médias de la cérémonie
 * Les fichiers déjà en cache ne sont pas retéléchargés. Un fichier absent du serveur (4xx) ne bloque pas.
 * @param year l'édition
 * @param urls les médias à mettre en cache
 * @param onProgress callback({ done, total, failed }) appelé à chaque fichier traité
 * @param concurrency nombre de téléchargements simultanés
 * @param signal AbortSignal pour abandonner les téléchargements en cours
 * @return { total, failed: [url] } : failed liste les fichiers qui n'ont pas pu être téléchargés
 */
export async function preloadCeremonyAssets(year, urls, onProgress = () => {}, concurrency = CONCURRENCY, signal = undefined) {
    const total = urls.length;
    const failed = [];
    let done = 0;
    const progress = () => onProgress({ done, total, failed: failed.length });

    let cache = null;
    if (hasCacheStorage()) {
        try {
            // On ne garde que le cache de l'édition en cours
            for (const key of await caches.keys()) {
                if (key.startsWith(CACHE_PREFIX) && key !== cacheName(year)) {
                    await caches.delete(key);
                }
            }
            cache = await caches.open(cacheName(year));
        } catch (err) {
            console.warn("Cache Storage indisponible, on se rabat sur le cache HTTP", err);
            cache = null;
        }
    }

    const processOne = async url => {
        try {
            if (cache && await cache.match(url)) {
                return;
            }
            const response = await fetchWithRetry(url, signal);
            if (!response.ok) {
                // Fichier absent du serveur : il ne s'affichera pas non plus pendant la cérémonie, inutile d'attendre
                console.warn(`Média de la cérémonie introuvable (HTTP ${response.status}) : ${url}`);
            } else if (cache) {
                await cache.put(url, response);
            } else {
                // Sans Cache Storage : on lit la réponse pour qu'elle aille dans le cache HTTP
                await response.blob();
            }
        } catch (err) {
            console.warn(`Préchargement impossible : ${url}`, err);
            failed.push(url);
        } finally {
            done++;
            progress();
        }
    };

    progress();
    const queue = [...urls];
    const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
        while (queue.length > 0) {
            await processOne(queue.shift());
        }
    });
    await Promise.all(workers);
    return { total, failed };
}

/**
 * Crée des url locales (objectURL) pour les médias présents dans le cache de l'édition
 * @param year l'édition
 * @param urls les médias de la cérémonie
 * @return Map url d'origine -> url locale ; les médias absents du cache n'y figurent pas
 */
export async function localizeCeremonyAssets(year, urls) {
    const local = new Map();
    if (!hasCacheStorage()) {
        return local;
    }
    try {
        if (!(await caches.has(cacheName(year)))) {
            return local;
        }
        const cache = await caches.open(cacheName(year));
        await Promise.all(urls.map(async url => {
            const response = await cache.match(url);
            if (response) {
                local.set(url, URL.createObjectURL(await response.blob()));
            }
        }));
    } catch (err) {
        console.warn("Lecture du cache de la cérémonie impossible", err);
    }
    return local;
}

/**
 * Libère les url locales créées par localizeCeremonyAssets
 */
export function revokeLocalAssets(local) {
    for (const url of local?.values() ?? []) {
        URL.revokeObjectURL(url);
    }
}
