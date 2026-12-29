import axios from "axios";

/**
 * Où en est la cérémonie d'une édition
 * @return { live, openAt, start, offset } : offset est l'écart entre l'horloge du serveur et celle de l'appareil.
 *         null si l'information n'est pas disponible
 */
export async function fetchCeremonyLive(year) {
    const response = await axios.get(`/api/agpa/ceremony/${year}/live`).catch(() => null);
    const data = response?.data;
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
