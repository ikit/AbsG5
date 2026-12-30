import axios from "axios";
import { parseAxiosResponse } from "./CommonHelper";
import { loadMusicCues } from "./CeremonyMusicHelper";
import { buildCeremonySlides, collectCeremonyAssets, INTRO_VIDEO_URL } from "./CeremonySlidesHelper";
import { fetchCeremonyLive } from "./CeremonyLive";
import { preloadCeremonyAssets } from "./CeremonyAssetCache";

/**
 * Met en cache tous les médias de la cérémonie d'une édition : photos, avatars, coupes, musiques, et la vidéo
 * d'introduction, qui n'est jouée qu'en direct
 * @param year l'édition
 * @param onProgress callback({ done, total, failed })
 * @return { total, failed: [url] }
 */
export async function preloadCeremony(year, onProgress) {
    const [response, cues, live] = await Promise.all([
        axios.get(`/api/agpa/ceremony/${year}`), loadMusicCues(), fetchCeremonyLive(year)
    ]);
    const data = parseAxiosResponse(response);
    const urls = data ? collectCeremonyAssets(buildCeremonySlides(data, cues)) : [];
    // En dernier : le plus gros fichier ne retarde pas les photos
    if (live?.live !== false) {
        urls.push(INTRO_VIDEO_URL);
    }
    return preloadCeremonyAssets(year, urls, onProgress);
}
