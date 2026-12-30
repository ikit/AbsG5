import axios from "axios";

// Au-delà, on considère que la demande a échoué, et on recommence
const TIMEOUT = 10000;

// Attente avant chaque nouvel essai ; la dernière se répète
const RETRY_DELAYS = [2000, 5000, 15000];

// null : pas de réponse, à redemander. Une session expirée est signalée : inutile d'insister
const load = url => axios.get(url, { timeout: TIMEOUT }).then(r => r?.data ?? null, err => {
    if (err?.response?.status === 401) {
        throw err;
    }
    return null;
});

/**
 * Redemande une information jusqu'à l'obtenir : une coupure passagère ne doit priver personne de la cérémonie.
 * Nouvel essai après 2 s, 5 s, puis toutes les 15 s, et dès que la liaison avec le site revient.
 * @param request fonction qui renvoie (une promesse de) l'information, ou null si elle n'est pas disponible
 * @param onResult callback(information), appelé une seule fois
 * @return { first, stop } : first est tenue après le premier essai, réussi ou non
 */
export function askUntilAnswered(request, onResult) {
    let stopped = false;
    let running = false;
    let attempts = 0;
    let timer = null;
    const attempt = async () => {
        if (running || stopped) {
            return;
        }
        running = true;
        clearTimeout(timer);
        try {
            const result = await request();
            if (stopped) {
                return;
            }
            if (result !== null) {
                stop();
                onResult(result);
            } else {
                timer = setTimeout(attempt, RETRY_DELAYS[Math.min(attempts++, RETRY_DELAYS.length - 1)]);
            }
        } catch {
            stop();
        } finally {
            running = false;
        }
    };
    const stop = () => {
        stopped = true;
        clearTimeout(timer);
        window.removeEventListener("ws-open", attempt);
    };
    window.addEventListener("ws-open", attempt);
    return { first: attempt(), stop };
}

/**
 * Indique si la visio est proposée
 * @return { enabled, open, backupUrl }, ou null si l'information n'est pas disponible
 */
export function fetchCeremonyVisio(year) {
    return load(`/api/agpa/ceremony/${year}/visio`);
}

/**
 * Où en est la cérémonie d'une édition
 * @return { live, openAt, start, offset } : offset est l'écart entre l'horloge du serveur et celle de l'appareil.
 *         null si l'information n'est pas disponible
 */
export async function fetchCeremonyLive(year) {
    const data = await load(`/api/agpa/ceremony/${year}/live`).catch(() => null);
    return typeof data?.start === "number" ? { ...data, offset: data.now - Date.now() } : null;
}

/**
 * L'accès à proposer à la famille
 * @param live le résultat de fetchCeremonyLive
 * @param now l'heure de l'appareil
 * @return "soon" (compte à rebours seul), "open" (salle d'attente ouverte), "started" (heure passée) ou "over"
 */
export function ceremonyAccess(live, now) {
    if (!live?.live) {
        return "over";
    }
    const time = now + live.offset;
    if (time < live.openAt) {
        return "soon";
    }
    return time < live.start ? "open" : "started";
}
